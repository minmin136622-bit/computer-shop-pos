import type { Entry, EntryType, ReceiptSettings } from '@/types';

export const RECEIPT_COLORS: Record<ReceiptSettings['color'], string> = { black: '#18243a', blue: '#345cf4', green: '#13805f', purple: '#7c3aed' };
export const DEFAULT_RECEIPT_SETTINGS: ReceiptSettings = { shopName: 'ဆိုင်စာရင်း', addressPhone: '', color: 'black', footerText: 'ဝယ်ယူအားပေးမှုအတွက် ကျေးဇူးတင်ပါသည်' };
export const ENGLISH_MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export type MonthTotals = { sale: number; purchase: number; expense: number };

export function todayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function monthKey(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, '0')}`;
}

export function totalsFor(list: Entry[]): MonthTotals {
  return list.reduce((t, e) => {
    t[e.type] += Number(e.amount);
    return t;
  }, { sale: 0, purchase: 0, expense: 0 });
}

export function isValidEntry(x: unknown): x is Entry {
  if (!x || typeof x !== 'object') return false;
  const e = x as Record<string, unknown>;
  return (
    ['sale', 'purchase', 'expense'].includes(String(e.type)) &&
    typeof e.date === 'string' &&
    typeof e.description === 'string' &&
    Number.isFinite(Number(e.amount)) && Number(e.amount) > 0 &&
    Number.isFinite(Number(e.quantity)) && Number(e.quantity) > 0
  );
}

export function entryKey(e: Entry): string {
  return [e.date, e.type, e.description, e.quantity, e.amount].join('|');
}

export function escapeHtml(s: string): string {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);
}
