import React, { useEffect, useRef, useState } from 'react';
import { Camera, Check, Loader2, RotateCcw, ScanLine, Upload, X } from 'lucide-react';
import { CURRENCY_MAP } from '../data/currencies';
import { EXPENSE_CATEGORIES } from '../data/defaults';
import { CategoryId, CurrencyCode, ExpenseCategoryId } from '../types/budget';
import { getTodayDateStr } from '../utils/budgetMath';
import { CategoryIcon } from './CategoryIcon';

interface ReceiptScannerModalProps {
  isOpen: boolean;
  currency: CurrencyCode;
  onClose: () => void;
  onSaveScannedExpense: (payload: {
    amount: number;
    category: CategoryId;
    label: string;
    date: string;
    makeRecurring: boolean;
  }) => void;
}

interface OcrResult {
  amount: number | null;
  date: string | null;
  merchant: string;
  suggestedCategory: ExpenseCategoryId;
  currencyDetected: string | null;
  confidence: 'high' | 'medium' | 'low';
}

async function compressImageToBase64(file: File): Promise<{
  dataUrl: string;
  base64: string;
  mimeType: string;
}> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Impossible de lire le fichier image.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Format d’image non reconnu.'));
      img.onload = () => {
        const maxDim = 1400;
        let width = img.width;
        let height = img.height;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Erreur de traitement d’image.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        const base64 = dataUrl.replace(/^data:image\/jpeg;base64,/, '');
        resolve({ dataUrl, base64, mimeType: 'image/jpeg' });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function ReceiptScannerModal({
  isOpen,
  currency,
  onClose,
  onSaveScannedExpense,
}: ReceiptScannerModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [scanError, setScanError] = useState('');
  const [ocrResult, setOcrResult] = useState<OcrResult | null>(null);

  // Editable extracted fields
  const [amountStr, setAmountStr] = useState('');
  const [dateStr, setDateStr] = useState(getTodayDateStr());
  const [labelStr, setLabelStr] = useState('');
  const [category, setCategory] = useState<ExpenseCategoryId>('alimentation');
  const [makeRecurring, setMakeRecurring] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setPreviewUrl(null);
    setIsScanning(false);
    setScanError('');
    setOcrResult(null);
    setAmountStr('');
    setDateStr(getTodayDateStr());
    setLabelStr('');
    setCategory('alimentation');
    setMakeRecurring(false);
    setFormError('');
  }, [isOpen]);

  if (!isOpen) return null;

  const currencyInfo = CURRENCY_MAP[currency];

  const processFile = async (file: File) => {
    setScanError('');
    setFormError('');
    setOcrResult(null);
    setIsScanning(true);

    try {
      const { dataUrl, base64, mimeType } = await compressImageToBase64(file);
      setPreviewUrl(dataUrl);

      const response = await fetch('/api/scan-receipt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: base64,
          mimeType,
          currencyHint: currency,
        }),
      });

      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new Error(
          'Le scanner OCR nécessite un serveur backend actif (non disponible sur un hébergement statique comme GitHub Pages). Tu peux saisir les champs ci-dessous.'
        );
      }

      const data = (await response.json()) as OcrResult & { error?: string };

      if (!response.ok) {
        throw new Error(data.error || 'Échec de l’analyse OCR du reçu.');
      }

      setOcrResult(data);
      setAmountStr(data.amount !== null ? String(data.amount) : '');
      setDateStr(data.date ?? getTodayDateStr());
      setLabelStr(data.merchant || 'Reçu scanné');
      setCategory(data.suggestedCategory || 'autres_depenses');
    } catch (err) {
      setScanError(
        err instanceof Error
          ? err.message
          : 'Impossible de lire ce reçu. Tu peux saisir les champs manuellement.'
      );
    } finally {
      setIsScanning(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void processFile(file);
    }
    e.target.value = '';
  };

  const handleResetScan = () => {
    setPreviewUrl(null);
    setOcrResult(null);
    setScanError('');
    setFormError('');
    setAmountStr('');
    setLabelStr('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number(amountStr.replace(',', '.').replace(/\s+/g, ''));
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setFormError('Vérifie le montant extrait (doit être supérieur à 0).');
      return;
    }

    const catLabel = EXPENSE_CATEGORIES.find((c) => c.id === category)?.label ?? 'Dépense';
    onSaveScannedExpense({
      amount: parsed,
      category,
      label: labelStr.trim() || catLabel,
      date: dateStr || getTodayDateStr(),
      makeRecurring,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Scanner un reçu par OCR"
    >
      <div className="w-full sm:max-w-xl bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 shadow-2xl max-h-[92vh] flex flex-col">
        <div className="sm:hidden w-10 h-1.5 bg-slate-300 rounded-full mx-auto mt-3 shrink-0" />

        <div className="flex items-center justify-between px-5 pt-4 pb-3 border-b border-slate-100 shrink-0">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 flex items-center gap-2">
              <ScanLine className="w-5 h-5 text-emerald-700" />
              <span>Scanner un reçu (OCR)</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Extrait automatiquement le montant, la date et suggère la catégorie
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5 pb-safe">
          {/* Hidden file inputs */}
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleFileChange}
            className="hidden"
          />
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />

          {/* Step 1: Capture / Upload Box */}
          {!previewUrl && (
            <div className="border-2 border-dashed border-slate-300 rounded-2xl p-6 text-center bg-slate-50/70 space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-white border border-slate-200 flex items-center justify-center mx-auto text-slate-700 shadow-xs">
                <Camera className="w-6 h-6" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  Prends ton ticket de caisse en photo ou importe une image
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  L’OCR lit le total payé, la date et le commerçant automatiquement.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className="min-h-[46px] px-4 rounded-xl bg-slate-950 hover:bg-slate-800 text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <Camera className="w-4 h-4" />
                  <span>Prendre une photo</span>
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="min-h-[46px] px-4 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <Upload className="w-4 h-4" />
                  <span>Importer une image</span>
                </button>
              </div>
            </div>
          )}

          {/* Step 2 / 3: Preview + OCR Form */}
          {previewUrl && (
            <div className="space-y-4">
              <div className="flex items-center gap-4 p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                <img
                  src={previewUrl}
                  alt="Aperçu du reçu scanné"
                  className="w-16 h-20 object-cover rounded-lg border border-slate-200 shrink-0 bg-white"
                />
                <div className="min-w-0 flex-1">
                  {isScanning ? (
                    <div className="flex items-center gap-2 text-sm font-medium text-slate-800">
                      <Loader2 className="w-4 h-4 animate-spin text-emerald-700 shrink-0" />
                      <span>Lecture OCR du reçu en cours...</span>
                    </div>
                  ) : scanError ? (
                    <div className="text-xs font-medium text-rose-700">{scanError}</div>
                  ) : ocrResult ? (
                    <div className="space-y-0.5">
                      <div className="text-sm font-semibold text-emerald-800 flex items-center gap-1.5">
                        <Check className="w-4 h-4 shrink-0" />
                        <span>Reçu analysé</span>
                      </div>
                      <p className="text-xs text-slate-600">
                        Vérifie les champs extraits et choisis la catégorie ci-dessous.
                        {ocrResult.currencyDetected &&
                          ocrResult.currencyDetected !== currency && (
                            <span className="text-amber-700 font-medium">
                              {' '}
                              · Devise détectée : {ocrResult.currencyDetected} (app en {currency})
                            </span>
                          )}
                      </p>
                    </div>
                  ) : null}
                </div>
                <button
                  type="button"
                  onClick={handleResetScan}
                  aria-label="Scanner un autre reçu"
                  className="min-h-[40px] px-2.5 rounded-lg text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 inline-flex items-center gap-1 shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Autre photo</span>
                </button>
              </div>

              {!isScanning && (
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label
                        htmlFor="ocr-amount"
                        className="block text-xs font-medium text-slate-600 mb-1.5"
                      >
                        Montant extrait ({currencyInfo.symbol})
                      </label>
                      <input
                        id="ocr-amount"
                        type="number"
                        inputMode="decimal"
                        step={currencyInfo.decimals === 0 ? '1' : '0.01'}
                        min="0"
                        value={amountStr}
                        onChange={(e) => setAmountStr(e.target.value)}
                        placeholder="Ex : 4500"
                        className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-base font-bold tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="ocr-date"
                        className="block text-xs font-medium text-slate-600 mb-1.5"
                      >
                        Date extraite
                      </label>
                      <input
                        id="ocr-date"
                        type="date"
                        value={dateStr}
                        onChange={(e) => setDateStr(e.target.value)}
                        className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="ocr-label"
                      className="block text-xs font-medium text-slate-600 mb-1.5"
                    >
                      Commerçant / Libellé
                    </label>
                    <input
                      id="ocr-label"
                      type="text"
                      value={labelStr}
                      onChange={(e) => setLabelStr(e.target.value)}
                      placeholder="Ex : Supermarché, Pharmacie..."
                      className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-medium text-slate-600">
                        Catégoriser cette dépense
                      </span>
                      {ocrResult && (
                        <span className="text-xs font-medium text-emerald-700">
                          Suggestion OCR :{' '}
                          {
                            EXPENSE_CATEGORIES.find((c) => c.id === ocrResult.suggestedCategory)
                              ?.label
                          }
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {EXPENSE_CATEGORIES.map((cat) => {
                        const catId = cat.id as ExpenseCategoryId;
                        const selected = category === catId;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => setCategory(catId)}
                            className={`min-h-[44px] px-2.5 py-2 rounded-xl border text-xs font-medium flex flex-col items-center justify-center gap-1 transition-all ${
                              selected
                                ? 'border-slate-950 bg-slate-950 text-white'
                                : 'border-slate-200 bg-slate-50/70 text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            <CategoryIcon category={cat.id} className="w-4 h-4 shrink-0" />
                            <span className="truncate max-w-full">{cat.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <label className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200/80 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={makeRecurring}
                      onChange={(e) => setMakeRecurring(e.target.checked)}
                      className="w-4 h-4 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
                    />
                    <span className="text-sm text-slate-700">
                      Répéter automatiquement chaque mois
                    </span>
                  </label>

                  {formError && <p className="text-sm text-rose-600 font-medium">{formError}</p>}

                  <div className="flex items-center gap-3 pt-1">
                    <button
                      type="button"
                      onClick={onClose}
                      className="flex-1 min-h-[46px] px-4 rounded-xl border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
                    >
                      Annuler
                    </button>
                    <button
                      type="submit"
                      className="flex-1 min-h-[46px] px-4 rounded-xl bg-slate-950 hover:bg-slate-800 text-white text-sm font-medium transition-colors"
                    >
                      Enregistrer la dépense
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
