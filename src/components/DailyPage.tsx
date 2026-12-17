import { useEffect, useMemo, useRef, useState } from 'react';
import { backupJson, deleteEntry, importEntries, saveEntry, type EntriesState } from '@/lib/store';
import { exportCsv } from '@/lib/csv';
import { isValidEntry, todayISO } from '@/lib/format';
import { localDateL, moneyL, signedMoneyL, toNum, tr, typeName, type Lang } from '@/lib/i18n';
import { printReceipt } from '@/lib/receipt';
import { useReceiptSettings } from '@/lib/useReceiptSettings';
import type { Entry, EntryType } from '@/types';

interface Props {
  entriesState: EntriesState;
  lang: Lang;
  notify: (msg: string) => void;
}

type FormEntry = Omit<Entry, 'id'>;

const blankForm = (date: string): FormEntry => ({ date, description: '', quantity: 1, unitPrice: null, amount: 0, note: '', type: 'sale' });

export default function DailyPage({ entriesState, lang, notify }: Props) {
  const { entries, setEntries, userId } = entriesState;
  const [form, setForm] = useState<FormEntry>(() => blankForm(todayISO()));
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editCalculationDirty, setEditCalculationDirty] = useState(false);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | EntryType>('all');
  const [dateFilter, setDateFilter] = useState(todayISO());
  const [saving, setSaving] = useState(false);
  const [pageNum, setPageNum] = useState(1);
  const PAGE_SIZE = 10;
  const fileRef = useRef<HTMLInputElement>(null);
  const receiptSettings = useReceiptSettings();

  const todayEntries = useMemo(() => entries.filter(e => e.date === todayISO()), [entries]);
  const sales = todayEntries.filter(e => e.type === 'sale').reduce((a, e) => a + Number(e.amount), 0);
  const out = todayEntries.filter(e => e.type !== 'sale').reduce((a, e) => a + Number(e.amount), 0);
  const net = sales - out;

  const filtered = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return entries
      .filter(e => (typeFilter === 'all' || e.type === typeFilter) && (!dateFilter || e.date === dateFilter) && (!query || e.description.toLocaleLowerCase().includes(query)))
      .sort((a, b) => b.date.localeCompare(a.date) || Number(b.createdAt || 0) - Number(a.createdAt || 0));
  }, [entries, search, typeFilter, dateFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(pageNum, totalPages);
  const paged = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const filteredTotal = useMemo(() => {
    const sum = (t: EntryType) => filtered.filter(e => e.type === t).reduce((a, e) => a + Number(e.amount), 0);
    if (typeFilter === 'sale' || typeFilter === 'purchase' || typeFilter === 'expense') return sum(typeFilter);
    return sum('sale') - sum('purchase') - sum('expense');
  }, [filtered, typeFilter]);

  useEffect(() => {
    setPageNum(1);
  }, [search, typeFilter, dateFilter, entries.length]);

  function setType(type: EntryType) {
    setForm(prev => ({ ...prev, type }));
  }

  function startEdit(id: string) {
    const e = entries.find(x => x.id === id);
    if (!e) return;
    setEditingId(e.id!);
    setEditCalculationDirty(false);
    setForm({ date: e.date, description: e.description, quantity: e.quantity, unitPrice: e.unitPrice ?? Number(e.amount) / Number(e.quantity), amount: e.amount, note: e.note || '', type: e.type });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function resetForm() {
    setEditingId(null);
    setEditCalculationDirty(false);
    setForm(blankForm(todayISO()));
  }

  async function handleSubmit(ev: React.FormEvent) {
    ev.preventDefault();
    const item: FormEntry = {
      date: form.date,
      description: form.description.trim(),
      quantity: Number(form.quantity),
      unitPrice: Number(form.unitPrice),
      amount: Number(form.amount),
      note: form.note.trim(),
      type: form.type,
    };
    if (!item.description || !item.date || item.quantity <= 0 || !Number.isFinite(item.unitPrice) || (item.unitPrice ?? 0) <= 0 || item.amount <= 0) {
      notify(tr(lang, 'toastFillValid'));
      return;
    }
    setSaving(true);
    const err = await saveEntry(userId, editingId, item, editCalculationDirty, setEntries, lang);
    setSaving(false);
    if (err) {
      notify(err);
      return;
    }
    notify(editingId ? tr(lang, 'toastUpdated') : tr(lang, 'toastSaved'));
    resetForm();
  }

  async function handleDelete(id: string) {
    const e = entries.find(x => x.id === id);
    if (!e) return;
    if (!confirm(tr(lang, 'deleteConfirm', { d: e.description }))) return;
    const err = await deleteEntry(userId, id, setEntries, lang);
    if (err) return notify(err);
    notify(tr(lang, 'toastDeleted'));
  }

  function exportAll() {
    if (!entries.length) return notify(tr(lang, 'toastNoExport'));
    const headers = [tr(lang, 'csvDate'), tr(lang, 'csvType'), tr(lang, 'csvDesc'), tr(lang, 'csvQty'), tr(lang, 'csvUnit'), tr(lang, 'csvAmount'), tr(lang, 'csvNote')];
    const rows = entries.slice().sort((a, b) => a.date.localeCompare(b.date)).map(e => [e.date, typeName(e.type, lang), e.description, e.quantity, e.unitPrice ?? '', e.amount, e.note || '']);
    exportCsv(headers, rows, `ShopLedger_THB_${new Date().toLocaleDateString('en-CA')}.csv`);
    notify(tr(lang, 'toastCsvAll'));
  }

  function exportDay() {
    const exportDate = dateFilter || todayISO();
    const dayEntries = entries.filter(e => e.date === exportDate).sort((a, b) => a.date.localeCompare(b.date) || Number(a.createdAt || 0) - Number(b.createdAt || 0));
    if (!dayEntries.length) return notify(tr(lang, 'toastNoDay', { d: localDateL(exportDate, lang) }));
    const headers = [tr(lang, 'csvDate'), tr(lang, 'csvType'), tr(lang, 'csvDesc'), tr(lang, 'csvQty'), tr(lang, 'csvUnit'), tr(lang, 'csvAmount'), tr(lang, 'csvNote')];
    const rows = dayEntries.map(e => [e.date, typeName(e.type, lang), e.description, e.quantity, e.unitPrice ?? '', e.amount, e.note || '']);
    exportCsv(headers, rows, `Sales_${exportDate}.csv`);
    notify(tr(lang, 'toastCsvDay', { d: localDateL(exportDate, lang) }));
  }

  function doBackup() {
    if (!entries.length) return notify(tr(lang, 'toastNoBackup'));
    backupJson(entries);
    notify(tr(lang, 'toastBackupDone'));
  }

  async function handleImport(ev: React.ChangeEvent<HTMLInputElement>) {
    const file = ev.target.files?.[0];
    ev.target.value = '';
    if (!file) return;
    try {
      const parsed: unknown = JSON.parse(await file.text());
      const raw = Array.isArray(parsed) ? parsed : (parsed as { entries?: unknown[] })?.entries;
      if (!Array.isArray(raw) || !raw.every(isValidEntry)) throw new Error('bad');
      const incoming = raw as Entry[];
      if (!confirm(tr(lang, 'importConfirm', { n: toNum(incoming.length, lang) }))) return;
      const { added, err } = await importEntries(userId, incoming, setEntries, lang);
      if (err) return notify(err);
      notify(tr(lang, 'toastImported', { n: toNum(added, lang) }));
    } catch {
      notify(tr(lang, 'toastBadJson'));
    }
  }

  return (
    <div>
      <section className="summary" aria-label="စာရင်းအကျဉ်း">
        <article className="card">
          <div className="metric-head"><span>{tr(lang, 'todaySales')}</span><span className="metric-icon blue">↗</span></div>
          <div className="metric-value">{moneyL(sales, lang)}</div>
          <div className="metric-sub">{tr(lang, 'todaySalesSub')}</div>
        </article>
        <article className="card">
          <div className="metric-head"><span>{tr(lang, 'todayOut')}</span><span className="metric-icon rose">↙</span></div>
          <div className="metric-value">{moneyL(out, lang)}</div>
          <div className="metric-sub">{tr(lang, 'todayOutSub')}</div>
        </article>
        <article className="card">
          <div className="metric-head"><span>{tr(lang, 'todayNet')}</span><span className="metric-icon mint">✳</span></div>
          <div className={`metric-value ${net < 0 ? 'neg' : 'pos'}`}>{net < 0 ? '−' : ''}{moneyL(Math.abs(net), lang)}</div>
          <div className="metric-sub">{tr(lang, 'todayNetSub')}</div>
        </article>
      </section>
      <div className="content-grid">
        <section className="panel form-panel">
          <div className="panel-heading">
            <h2 className="panel-title">{editingId ? tr(lang, 'formEditTitle') : tr(lang, 'formNewTitle')}</h2>
            <p className="panel-desc">{tr(lang, 'formDesc')}</p>
          </div>
          <div className="type-tabs" role="group" aria-label="စာရင်းအမျိုးအစား">
            {(['sale', 'purchase', 'expense'] as EntryType[]).map(t => (
              <button key={t} type="button" className={`type-tab ${form.type === t ? 'selected' : ''}`} onClick={() => setType(t)}>{typeName(t, lang)}</button>
            ))}
          </div>
          <form onSubmit={handleSubmit}>
            <div className="field">
              <label htmlFor="date">{tr(lang, 'fieldDate')}</label>
              <input type="date" id="date" value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} required />
            </div>
            <div className="field">
              <label htmlFor="description">{form.type === 'expense' ? tr(lang, 'fieldDescExpense') : tr(lang, 'fieldDescItem')}</label>
              <input id="description" type="text" maxLength={120} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} placeholder={form.type === 'expense' ? 'ဥပမာ - မီးဖိုး / သယ်ယူစရိတ်' : 'ဥပမာ - Laptop / Mouse'} required />
            </div>
            <div className="two-fields">
              <div className="field">
                <label htmlFor="quantity">{tr(lang, 'fieldQuantity')}</label>
                <input id="quantity" type="number" min={0.01} step="any" value={form.quantity} onChange={e => { const q = Number(e.target.value), p = Number(form.unitPrice); setEditCalculationDirty(true); setForm({ ...form, quantity: q, amount: q > 0 && p > 0 ? Number((Math.round(q * p * 100) / 100).toFixed(2)) : form.amount }); }} required />
              </div>
              <div className="field">
                <label htmlFor="unitPrice">{tr(lang, 'fieldUnitPrice')}</label>
                <div className="amount-wrap">
                  <input id="unitPrice" type="number" min={0.01} step="any" placeholder="0.00" value={form.unitPrice ?? ''} onChange={e => { const q = Number(form.quantity), p = Number(e.target.value); setEditCalculationDirty(true); setForm({ ...form, unitPrice: p, amount: q > 0 && p > 0 ? Number((Math.round(q * p * 100) / 100).toFixed(2)) : 0 }); }} required />
                  <span className="currency">{tr(lang, 'currencyUnit')}</span>
                </div>
              </div>
            </div>
            <div className="field">
              <label htmlFor="amount">{tr(lang, 'fieldAmount')}</label>
              <div className="amount-wrap">
                <input id="amount" type="number" min={0.01} step="0.01" placeholder="0.00" value={form.amount || ''} onChange={e => { setEditCalculationDirty(true); setForm({ ...form, amount: Number(e.target.value) }); }} required />
                <span className="currency">{tr(lang, 'currencyTotal')}</span>
              </div>
            </div>
            <div className="field">
              <label htmlFor="note">{tr(lang, 'fieldNote')}</label>
              <input id="note" type="text" maxLength={240} value={form.note} onChange={e => setForm({ ...form, note: e.target.value })} placeholder={tr(lang, 'phNote')} />
            </div>
            <button className="submit" type="submit" disabled={saving} style={saving ? { opacity: 0.7 } : undefined}>{saving ? tr(lang, 'saving') : editingId ? tr(lang, 'submitEdit') : tr(lang, 'submitNew')}</button>
            {editingId && <button className="cancel-edit visible" type="button" onClick={resetForm}>{tr(lang, 'cancelEdit')}</button>}
          </form>
        </section>
        <section className="panel list-panel">
          <div className="list-head">
            <div>
              <h2 className="panel-title">{tr(lang, 'listTitle')} <span className="count">{tr(lang, 'itemCount', { n: toNum(entries.length, lang) })}</span></h2>
              <p className="panel-desc">{tr(lang, 'listDesc')}</p>
            </div>
            <div className="actions">
              <button className="action" onClick={doBackup} title="စာရင်းအားလုံးကို JSON backup သိမ်းရန်">↧ Backup</button>
              <button className="action" onClick={() => fileRef.current?.click()} title="Backup JSON">{tr(lang, 'importBtn')}</button>
              <button className="action" onClick={exportAll}>{tr(lang, 'exportAllBtn')}</button>
              <button className="action primary" onClick={exportDay}>{tr(lang, 'exportDayBtn')}</button>
              <input ref={fileRef} type="file" accept=".json,application/json" style={{ display: 'none' }} onChange={handleImport} />
            </div>
          </div>
          <div className="tools-row">
            <div className="search"><input type="search" placeholder={tr(lang, 'searchPh')} aria-label={tr(lang, 'searchPh')} value={search} onChange={e => setSearch(e.target.value)} /></div>
            <div className="date-tools">
              <input type="date" aria-label="ရက်စွဲဖြင့် စစ်ထုတ်ရန်" title="ရက်စွဲဖြင့် စစ်ထုတ်ရန်" value={dateFilter} onChange={e => setDateFilter(e.target.value)} />
              <button className="action" onClick={() => setDateFilter('')}>{tr(lang, 'showAllBtn')}</button>
            </div>
            <select className="filter" aria-label="အမျိုးအစား စစ်ထုတ်ရန်" value={typeFilter} onChange={e => setTypeFilter(e.target.value as 'all' | EntryType)}>
              <option value="all">{tr(lang, 'filterAll')}</option>
              <option value="sale">{tr(lang, 'typeSale')}</option>
              <option value="purchase">{tr(lang, 'typePurchase')}</option>
              <option value="expense">{tr(lang, 'typeExpense')}</option>
            </select>
          </div>
          <div className="table-wrap">
            <table>
              <thead><tr><th>{tr(lang, 'thDateDesc')}</th><th>{tr(lang, 'thType')}</th><th>{tr(lang, 'thQty')}</th><th>{tr(lang, 'thAmount')}</th><th></th></tr></thead>
              <tbody>
                {paged.map(e => (
                  <tr key={e.id}>
                    <td>
                      <div className="entry-title" title={e.description}>{e.description}</div>
                      <div className="entry-date">{localDateL(e.date, lang)}</div>
                      {e.note ? <div className="entry-date note-text">{tr(lang, 'notePrefix')}: {e.note}</div> : null}
                    </td>
                    <td><span className={`badge ${e.type}`}>{typeName(e.type, lang)}</span></td>
                    <td className="qty">{toNum(e.quantity, lang)}</td>
                    <td className="money">{moneyL(e.amount, lang)}{e.unitPrice != null ? <div className="entry-date">{tr(lang, 'unitPriceLine')} {moneyL(e.unitPrice, lang)}</div> : null}</td>
                    <td>
                      <div className="row-actions">
                        <button type="button" className="icon-btn" onClick={() => printReceipt(e, receiptSettings, lang)} title={tr(lang, 'printBtn')} aria-label={tr(lang, 'printBtn')}>▤</button>
                        <button type="button" className="icon-btn" onClick={() => startEdit(e.id!)} title={tr(lang, 'editBtn')} aria-label={tr(lang, 'editBtn')}>✎</button>
                        <button type="button" className="icon-btn" onClick={() => handleDelete(e.id!)} title={tr(lang, 'deleteBtn')} aria-label={tr(lang, 'deleteBtn')}>×</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filtered.length === 0 && <div className="empty"><div className="empty-icon">▤</div>{tr(lang, 'emptyState')}</div>}
          </div>
          <div className="table-foot" style={{ flexWrap: 'wrap', gap: 8 }}>
            <span>{tr(lang, 'showing', { n: toNum(filtered.length, lang) })}</span>
            <span
              style={{
                fontWeight: 700,
                fontSize: 11,
                padding: '3px 10px',
                borderRadius: 20,
                background: filteredTotal < 0 ? '#fff0ef' : '#eaf8f3',
                color: filteredTotal < 0 ? '#d55f61' : '#148b6c',
                whiteSpace: 'nowrap',
              }}
            >
              {tr(lang, typeFilter === 'all' ? 'filteredTotalAll' : 'filteredTotalOne')}: {signedMoneyL(filteredTotal, lang)}
            </span>
            <span style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <button className="action" type="button" disabled={safePage <= 1} onClick={() => setPageNum(safePage - 1)} style={safePage <= 1 ? { opacity: 0.45, cursor: 'default' } : undefined}>{tr(lang, 'prevPage')}</button>
              <span style={{ whiteSpace: 'nowrap' }}>{tr(lang, 'pageInfo', { page: toNum(safePage, lang), pages: toNum(totalPages, lang) })}</span>
              <button className="action" type="button" disabled={safePage >= totalPages} onClick={() => setPageNum(safePage + 1)} style={safePage >= totalPages ? { opacity: 0.45, cursor: 'default' } : undefined}>{tr(lang, 'nextPage')}</button>
            </span>
          </div>
        </section>
      </div>
    </div>
  );
}