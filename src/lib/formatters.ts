import { Language } from '../types/vrd';

/**
 * Format number in Moroccan standard: space thousands separator, comma decimal, 2 decimals
 * e.g., 1 234 567,89
 */
export function formatMoroccanNumber(value: number, decimals = 2): string {
  if (!Number.isFinite(value)) return '0,00';
  const fixed = value.toFixed(decimals);
  const [intPart, decPart] = fixed.split('.');
  const isNeg = intPart.startsWith('-');
  const absInt = isNeg ? intPart.slice(1) : intPart;
  const spaced = absInt.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const sign = isNeg ? '-' : '';
  return decimals > 0 ? `${sign}${spaced},${decPart}` : `${sign}${spaced}`;
}

/**
 * Format currency in Moroccan Dirhams (DH)
 */
export function formatCurrencyDH(value: number, decimals = 2): string {
  return `${formatMoroccanNumber(value, decimals)} DH`;
}

/**
 * Format ISO date (YYYY-MM-DD) as dd/mm/yyyy
 */
export function formatDateDMY(isoDate?: string): string {
  if (!isoDate) return '—';
  const parts = isoDate.slice(0, 10).split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

/**
 * Format percentage with 1 decimal (e.g., 24,5 %)
 */
export function formatPercent(value: number, decimals = 1): string {
  return `${formatMoroccanNumber(value, decimals)} %`;
}

/**
 * Add days to an ISO date string (YYYY-MM-DD) safely in UTC
 */
export function addDaysISO(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

/**
 * Add months to an ISO date string (YYYY-MM-DD) safely
 */
export function addMonthsISO(isoDate: string, months: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1 + months, d || 1));
  return dt.toISOString().slice(0, 10);
}

/**
 * Difference in days between two ISO dates (end - start)
 */
export function diffDaysISO(startISO: string, endISO: string): number {
  const [y1, m1, d1] = startISO.split('-').map(Number);
  const [y2, m2, d2] = endISO.split('-').map(Number);
  const t1 = Date.UTC(y1, (m1 || 1) - 1, d1 || 1);
  const t2 = Date.UTC(y2, (m2 || 1) - 1, d2 || 1);
  return Math.round((t2 - t1) / 86400000);
}

export function getTodayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

export function getLocalizedText(lang: Language, fr: string, ar: string): string {
  return lang === 'ar' ? ar : fr;
}
