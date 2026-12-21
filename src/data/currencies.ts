import { CurrencyCode, CurrencyInfo } from '../types/budget';

export const CURRENCIES: CurrencyInfo[] = [
  { code: 'XOF', name: 'Franc CFA (BCEAO)', symbol: 'FCFA', decimals: 0, approxPerEur: 655.957 },
  { code: 'XAF', name: 'Franc CFA (BEAC)', symbol: 'FCFA', decimals: 0, approxPerEur: 655.957 },
  { code: 'EUR', name: 'Euro', symbol: '€', decimals: 2, approxPerEur: 1 },
  { code: 'USD', name: 'Dollar américain', symbol: '$', decimals: 2, approxPerEur: 1.08 },
  { code: 'NGN', name: 'Naira nigérian', symbol: '₦', decimals: 0, approxPerEur: 1720 },
  { code: 'MAD', name: 'Dirham marocain', symbol: 'DH', decimals: 2, approxPerEur: 10.75 },
  { code: 'DZD', name: 'Dinar algérien', symbol: 'DA', decimals: 0, approxPerEur: 145 },
  { code: 'TND', name: 'Dinar tunisien', symbol: 'DT', decimals: 2, approxPerEur: 3.38 },
  { code: 'CAD', name: 'Dollar canadien', symbol: '$CA', decimals: 2, approxPerEur: 1.52 },
  { code: 'GBP', name: 'Livre sterling', symbol: '£', decimals: 2, approxPerEur: 0.84 },
  { code: 'CHF', name: 'Franc suisse', symbol: 'CHF', decimals: 2, approxPerEur: 0.94 },
  { code: 'GHS', name: 'Cedi ghanéen', symbol: '₵', decimals: 2, approxPerEur: 16.5 },
  { code: 'GNF', name: 'Franc guinéen', symbol: 'FG', decimals: 0, approxPerEur: 9300 },
  { code: 'MGA', name: 'Ariary malgache', symbol: 'Ar', decimals: 0, approxPerEur: 4950 },
  { code: 'CDF', name: 'Franc congolais', symbol: 'FC', decimals: 0, approxPerEur: 3050 },
  { code: 'JPY', name: 'Yen japonais', symbol: '¥', decimals: 0, approxPerEur: 163 },
];

export const CURRENCY_MAP: Record<CurrencyCode, CurrencyInfo> = CURRENCIES.reduce(
  (acc, item) => {
    acc[item.code] = item;
    return acc;
  },
  {} as Record<CurrencyCode, CurrencyInfo>
);

export function getSuggestedRate(from: CurrencyCode, to: CurrencyCode): number {
  if (from === to) return 1;
  const fromInfo = CURRENCY_MAP[from];
  const toInfo = CURRENCY_MAP[to];
  if (!fromInfo || !toInfo) return 1;
  const raw = toInfo.approxPerEur / fromInfo.approxPerEur;
  if (raw >= 100) return Math.round(raw * 100) / 100;
  if (raw >= 1) return Math.round(raw * 1000) / 1000;
  return Math.round(raw * 100000) / 100000;
}
