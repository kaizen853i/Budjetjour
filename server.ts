import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
]);

const VALID_EXPENSE_CATEGORIES = new Set([
  'alimentation',
  'logement',
  'transport',
  'factures',
  'sante',
  'loisirs',
  'shopping',
  'education',
  'autres_depenses',
]);

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  const port = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '12mb' }));

  app.post('/api/scan-receipt', async (req: Request, res: Response) => {
    try {
      const body = req.body as {
        imageBase64?: unknown;
        mimeType?: unknown;
        currencyHint?: unknown;
      };

      if (typeof body?.imageBase64 !== 'string' || body.imageBase64.length < 32) {
        res.status(400).json({ error: 'Image du reçu manquante ou invalide.' });
        return;
      }

      if (body.imageBase64.length > 10 * 1024 * 1024) {
        res.status(413).json({ error: 'Image trop volumineuse (max 10 Mo).' });
        return;
      }

      const rawMime =
        typeof body.mimeType === 'string' ? body.mimeType.toLowerCase().trim() : 'image/jpeg';
      const mimeType = ALLOWED_MIME_TYPES.has(rawMime) ? rawMime : 'image/jpeg';
      const currencyHint =
        typeof body.currencyHint === 'string' && body.currencyHint.length <= 10
          ? body.currencyHint
          : 'XOF';

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error:
            'Clé API Gemini non configurée côté serveur. Ajoute GEMINI_API_KEY dans les secrets.',
        });
        return;
      }

      const cleanBase64 = body.imageBase64.replace(/^data:image\/[a-zA-Z+]+;base64,/, '');

      const prompt = [
        'Analyse ce reçu ou ticket de caisse par OCR et extrais les informations de dépense.',
        `Devise habituelle de l'utilisateur : ${currencyHint}.`,
        'Règles :',
        '1. amount : le montant TOTAL final payé (TTC / Net à payer), en nombre positif (ex: 4500 ou 23.50). Mets null si totalement illisible.',
        '2. date : la date d’achat au format strict YYYY-MM-DD (ex: 2026-12-07). Mets null si aucune date lisible.',
        '3. merchant : le nom court du commerçant ou une description brève en français (max 40 caractères).',
        '4. suggestedCategory : choisis STRICTEMENT une des valeurs suivantes : alimentation, logement, transport, factures, sante, loisirs, shopping, education, autres_depenses.',
        '5. confidence : "high" si montant et date sont clairement lus, "medium" si partiel, "low" si flou.',
        '6. currencyDetected : code devise détecté sur le ticket si visible (ex: EUR, XOF, USD, MAD), sinon null.',
      ].join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: cleanBase64,
              },
            },
            { text: prompt },
          ],
        },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              amount: {
                type: Type.NUMBER,
                nullable: true,
                description: 'Total paid amount extracted from receipt',
              },
              date: {
                type: Type.STRING,
                nullable: true,
                description: 'Purchase date in YYYY-MM-DD format',
              },
              merchant: {
                type: Type.STRING,
                description: 'Merchant name or concise French expense label',
              },
              suggestedCategory: {
                type: Type.STRING,
                description:
                  'One of: alimentation, logement, transport, factures, sante, loisirs, shopping, education, autres_depenses',
              },
              currencyDetected: {
                type: Type.STRING,
                nullable: true,
                description: 'Detected currency code if printed on the receipt',
              },
              confidence: {
                type: Type.STRING,
                description: 'high, medium, or low',
              },
            },
            required: ['merchant', 'suggestedCategory', 'confidence'],
          },
        },
      });

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText) as {
        amount?: number | null;
        date?: string | null;
        merchant?: string;
        suggestedCategory?: string;
        currencyDetected?: string | null;
        confidence?: string;
      };

      const safeAmount =
        typeof parsed.amount === 'number' && Number.isFinite(parsed.amount) && parsed.amount > 0
          ? parsed.amount
          : null;

      const safeDate =
        typeof parsed.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(parsed.date)
          ? parsed.date
          : null;

      const safeCategory =
        typeof parsed.suggestedCategory === 'string' &&
        VALID_EXPENSE_CATEGORIES.has(parsed.suggestedCategory)
          ? parsed.suggestedCategory
          : 'autres_depenses';

      const safeConfidence =
        parsed.confidence === 'high' ||
        parsed.confidence === 'medium' ||
        parsed.confidence === 'low'
          ? parsed.confidence
          : 'medium';

      res.json({
        amount: safeAmount,
        date: safeDate,
        merchant:
          typeof parsed.merchant === 'string' && parsed.merchant.trim()
            ? parsed.merchant.trim().slice(0, 60)
            : 'Reçu scanné',
        suggestedCategory: safeCategory,
        currencyDetected:
          typeof parsed.currencyDetected === 'string' && parsed.currencyDetected.trim()
            ? parsed.currencyDetected.trim().toUpperCase().slice(0, 8)
            : null,
        confidence: safeConfidence,
      });
    } catch (err) {
      console.error('OCR receipt scan error:', err);
      const message =
        err instanceof Error ? err.message : 'Erreur lors de l’analyse du reçu.';
      res.status(500).json({
        error: `Impossible d’analyser ce reçu : ${message}`,
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req: Request, res: Response) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build files not found.');
      }
    });
  }

  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`BudgetJour server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
