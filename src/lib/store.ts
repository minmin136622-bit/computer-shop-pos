import { supabase } from './supabase';
import { downloadFile } from './csv';
import { entryKey, todayISO } from './format';
import { tr, type Lang } from './i18n';
import type { Entry, EntryType } from '@/types';

export interface EntriesState {
  entries: Entry[];
  setEntries: React.Dispatch<React.SetStateAction<Entry[]>>;
  userId: string;
}

interface DbEntry {
  id: string;
  entry_date: string;
  entry_type: EntryType;
  description: string;
  quantity: string | number;
  unit_price: string | number | null;
  amount: string | number;
  note: string | null;
  created_at: string;
}

export function dbToEntry(r: DbEntry): Entry {
  return {
    id: r.id,
    date: r.entry_date,
    type: r.entry_type,
    description: r.description,
    quantity: Number(r.quantity),
    unitPrice: r.unit_price == null ? null : Number(r.unit_price),
    amount: Number(r.amount),
    note: r.note || '',
    createdAt: new Date(r.created_at).getTime(),
  };
}

export async function fetchEntries(userId: string, lang: Lang): Promise<{ entries: Entry[]; error?: string }> {
  const { data, error } = await supabase
    .from('ledger_entries')
    .select('*')
    .eq('user_id', userId)
    .order('entry_date', { ascending: false })
    .order('created_at', { ascending: false })
    .range(0, 9999);
  if (error) return { entries: [], error: mapDbError(error.message, lang) };
  return { entries: ((data || []) as DbEntry[]).map(dbToEntry) };
}

function payload(item: Omit<Entry, 'id'>) {
  return {
    entry_date: item.date,
    entry_type: item.type,
    description: item.description,
    quantity: item.quantity,
    unit_price: item.unitPrice,
    amount: item.amount,
    note: item.note || null,
  };
}

async function findExisting(userId: string, id: string): Promise<DbEntry | null> {
  const { data } = await supabase.from('ledger_entries').select('*').eq('id', id).eq('user_id', userId).maybeSingle();
  return (data as DbEntry) || null;
}

export async function saveEntry(
  userId: string,
  editingId: string | null,
  item: Omit<Entry, 'id'>,
  editCalculationDirty: boolean,
  setEntries: React.Dispatch<React.SetStateAction<Entry[]>>,
  lang: Lang,
): Promise<string | undefined> {
  if (editingId) {
    const existing = await findExisting(userId, editingId);
    const keepOld = existing && !editCalculationDirty;
    const body = keepOld
      ? { entry_date: item.date, entry_type: item.type, description: item.description, quantity: item.quantity, unit_price: existing.unit_price, amount: existing.amount, note: item.note || null }
      : payload(item);
    const { data, error } = await supabase.from('ledger_entries').update(body).eq('id', editingId).eq('user_id', userId).select();
    if (error) return mapDbError(error.message, lang);
    const updated = ((data || []) as DbEntry[]).map(dbToEntry);
    if (!updated.length) return mapDbError(undefined, lang);
    setEntries(prev => prev.map(e => (e.id === editingId ? updated[0] : e)));
    return;
  }
  const { data, error } = await supabase.from('ledger_entries').insert(payload(item)).select();
  if (error) return mapDbError(error.message, lang);
  const inserted = ((data || []) as DbEntry[]).map(dbToEntry);
  if (!inserted.length) return mapDbError(undefined, lang);
  setEntries(prev => [inserted[0], ...prev]);
}

export async function deleteEntry(userId: string, id: string, setEntries: React.Dispatch<React.SetStateAction<Entry[]>>, lang: Lang): Promise<string | undefined> {
  const { error } = await supabase.from('ledger_entries').delete().eq('id', id).eq('user_id', userId);
  if (error) return mapDbError(error.message, lang);
  setEntries(prev => prev.filter(e => e.id !== id));
}

export async function importEntries(
  userId: string,
  incoming: Entry[],
  setEntries: React.Dispatch<React.SetStateAction<Entry[]>>,
  lang: Lang,
): Promise<{ added: number; err?: string }> {
  const { entries } = await fetchEntries(userId, lang);
  const seen = new Set(entries.map(entryKey));
  const rows: Omit<Entry, 'id'>[] = [];
  for (const e of incoming) {
    const key = entryKey(e);
    if (seen.has(key)) continue;
    seen.add(key);
    rows.push({ date: e.date, type: e.type, description: e.description, quantity: Number(e.quantity), unitPrice: e.unitPrice == null ? null : Number(e.unitPrice), amount: Number(e.amount), note: e.note || '' });
  }
  const { data, error } = await supabase.from('ledger_entries').insert(rows.map(payload)).select();
  if (error) return { added: 0, err: mapDbError(error.message, lang) };
  const inserted = ((data || []) as DbEntry[]).map(dbToEntry);
  setEntries(prev => [...inserted, ...prev]);
  return { added: inserted.length };
}

export function backupJson(entries: Entry[]): void {
  downloadFile(new Blob([JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), entries }, null, 2)], { type: 'application/json' }), `computer-shop-backup-${todayISO()}.json`);
}

export function mapDbError(message: string | undefined, lang: Lang): string {
  const m = message || '';
  if (/failed to fetch|networkerror/i.test(m)) return tr(lang, 'dbNetwork');
  if (/row-level security|permission|42501/i.test(m)) return tr(lang, 'dbPermission');
  if (/duplicate key/i.test(m)) return tr(lang, 'dbDuplicate');
  return tr(lang, 'dbGeneric');
}
