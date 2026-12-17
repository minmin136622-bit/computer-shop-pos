import { useEffect, useMemo, useState } from 'react';
import { NOTES_PER_PAGE } from '@/lib/pagination';
import { supabase } from '@/lib/supabase';
import { localDateL, toNum, tr, type Lang } from '@/lib/i18n';

export interface ShopNote {
  id: string;
  title: string;
  details: string;
  created_at: string;
  updated_at: string;
}

interface Props {
  userId: string;
  lang: Lang;
  notify: (msg: string) => void;
}

const NOTE_STYLE = { background: '#fff', border: '1px solid var(--line)', borderRadius: 14, padding: '14px 16px', boxShadow: '0 4px 18px #1a315108' } as const;

export default function NotesPage({ userId, lang, notify }: Props) {
  const [notes, setNotes] = useState<ShopNote[]>([]);
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState('');
  const [details, setDetails] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');

  useEffect(() => {
    (async () => {
      const { data, error } = await supabase
        .from('shop_notes')
        .select('*')
        .eq('user_id', userId)
        .order('updated_at', { ascending: false });
      if (error) notify('Note load failed');
      setNotes((data || []) as ShopNote[]);
      setLoading(false);
    })();
  }, [userId, notify]);

  const filtered = useMemo(() => {
    const q = search.trim().toLocaleLowerCase();
    if (!q) return notes;
    return notes.filter(n => n.title.toLocaleLowerCase().includes(q) || n.details.toLocaleLowerCase().includes(q));
  }, [notes, search]);

  const totalNotePages = Math.max(1, Math.ceil(filtered.length / NOTES_PER_PAGE));
  const [notePage, setNotePage] = useState(1);
  const safeNotePage = Math.min(notePage, totalNotePages);
  const pagedNotes = filtered.slice((safeNotePage - 1) * NOTES_PER_PAGE, safeNotePage * NOTES_PER_PAGE);

  useEffect(() => {
    setNotePage(1);
  }, [search, notes.length]);

  function resetForm() {
    setEditingId(null);
    setTitle('');
    setDetails('');
  }

  async function handleSubmit(ev: React.FormEvent) {
    ev.preventDefault();
    const t = title.trim();
    const d = details.trim();
    if (!t || !d) return notify(tr(lang, 'noteFill'));
    setSaving(true);
    let error: string | null = null;
    if (editingId) {
      const { error: e } = await supabase.from('shop_notes').update({ title: t, details: d, updated_at: new Date().toISOString() }).eq('id', editingId).eq('user_id', userId);
      error = e?.message || null;
      if (!error) {
        setNotes(prev => prev.map(n => (n.id === editingId ? { ...n, title: t, details: d, updated_at: new Date().toISOString() } : n)));
        notify(tr(lang, 'noteUpdated'));
      }
    } else {
      const { data, error: e } = await supabase.from('shop_notes').insert({ title: t, details: d }).select();
      error = e?.message || null;
      if (!error && data?.length) {
        setNotes(prev => [data[0] as ShopNote, ...prev]);
        notify(tr(lang, 'noteSaved'));
      }
    }
    setSaving(false);
    if (error) return notify(tr(lang, 'dbGeneric'));
    resetForm();
  }

  function startEdit(n: ShopNote) {
    setEditingId(n.id);
    setTitle(n.title);
    setDetails(n.details);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleDelete(n: ShopNote) {
    if (!confirm(tr(lang, 'noteDeleteConfirm', { d: n.title }))) return;
    const { error } = await supabase.from('shop_notes').delete().eq('id', n.id).eq('user_id', userId);
    if (error) return notify(tr(lang, 'dbGeneric'));
    setNotes(prev => prev.filter(x => x.id !== n.id));
    if (editingId === n.id) resetForm();
    notify(tr(lang, 'noteDeleted'));
  }

  function fmtDate(iso: string): string {
    try {
      return new Intl.DateTimeFormat(lang === 'my' ? 'my-MM' : lang === 'th' ? 'th-TH' : 'en-US', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso));
    } catch {
      return iso;
    }
  }

  return (
    <div className="content-grid" style={{ gridTemplateColumns: 'minmax(310px, .83fr) minmax(420px, 1.57fr)' }}>
      <section className="panel form-panel">
        <div className="panel-heading">
          <h2 className="panel-title">{editingId ? tr(lang, 'noteEditTitle') : tr(lang, 'noteNewTitle')}</h2>
          <p className="panel-desc">{tr(lang, 'eyebrowNotes')}</p>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="noteTitle">{tr(lang, 'noteTitleLabel')}</label>
            <input id="noteTitle" type="text" maxLength={120} value={title} onChange={e => setTitle(e.target.value)} placeholder={tr(lang, 'noteTitlePh')} required />
          </div>
          <div className="field">
            <label htmlFor="noteDetails">{tr(lang, 'noteDetailsLabel')}</label>
            <textarea
              id="noteDetails"
              rows={6}
              maxLength={2000}
              value={details}
              onChange={e => setDetails(e.target.value)}
              placeholder={tr(lang, 'noteDetailsPh')}
              style={{ display: 'block', width: '100%', resize: 'vertical', minHeight: 120, border: '1px solid #e1e7ef', background: '#fff', borderRadius: 10, padding: '10px 11px', color: 'var(--ink)', outline: 'none', font: 'inherit', fontSize: 13, transition: '.15s' }}
              required
            />
          </div>
          <button className="submit" type="submit" disabled={saving} style={saving ? { opacity: 0.7 } : undefined}>{saving ? tr(lang, 'saving') : tr(lang, 'noteSave')}</button>
          {editingId && <button className="cancel-edit visible" type="button" onClick={resetForm}>{tr(lang, 'noteCancelEdit')}</button>}
        </form>
      </section>
      <section className="panel list-panel">
        <div className="list-head">
          <div>
            <h2 className="panel-title">{tr(lang, 'titleNotes')} <span className="count">{tr(lang, 'noteCount', { n: toNum(notes.length, lang) })}</span></h2>
            <p className="panel-desc">{tr(lang, 'noteDetailsLabel')}</p>
          </div>
        </div>
        <div className="tools-row">
          <div className="search"><input type="search" placeholder={tr(lang, 'noteSearchPh')} aria-label={tr(lang, 'noteSearchPh')} value={search} onChange={e => setSearch(e.target.value)} /></div>
        </div>
        <div style={{ padding: '0 20px 20px', display: 'grid', gap: 12 }}>
          {loading && <p style={{ color: '#78849a', fontSize: 12 }}>{tr(lang, 'loadingEntries')}</p>}
          {!loading && filtered.length === 0 && <div className="empty"><div className="empty-icon">✎</div>{tr(lang, 'noteEmpty')}</div>}
          {pagedNotes.map(n => (
            <article key={n.id} style={NOTE_STYLE}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                <div style={{ minWidth: 0 }}>
                  <h3 style={{ margin: 0, fontSize: 14, fontWeight: 700, color: '#253149' }}>{n.title}</h3>
                  <div className="entry-date" style={{ marginTop: 2 }}>{fmtDate(n.updated_at)}</div>
                </div>
                <div className="row-actions">
                  <button type="button" className="icon-btn" onClick={() => startEdit(n)} title={tr(lang, 'noteEdit')} aria-label={tr(lang, 'noteEdit')}>✎</button>
                  <button type="button" className="icon-btn" onClick={() => handleDelete(n)} title={tr(lang, 'noteDelete')} aria-label={tr(lang, 'noteDelete')}>×</button>
                </div>
              </div>
              <p style={{ margin: '8px 0 0', fontSize: 12.5, color: '#59677e', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', lineHeight: 1.6 }}>{n.details}</p>
            </article>
          ))}
        </div>
        {!loading && filtered.length > 0 && (
          <div className="table-foot" style={{ flexWrap: 'wrap', gap: 8 }}>
            <span>{tr(lang, 'showing', { n: toNum(filtered.length, lang) })}</span>
            <span style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <button className="action" type="button" disabled={safeNotePage <= 1} onClick={() => setNotePage(safeNotePage - 1)} style={safeNotePage <= 1 ? { opacity: 0.45, cursor: 'default' } : undefined}>{tr(lang, 'prevPage')}</button>
              <span style={{ whiteSpace: 'nowrap' }}>{tr(lang, 'pageInfo', { page: toNum(safeNotePage, lang), pages: toNum(totalNotePages, lang) })}</span>
              <button className="action" type="button" disabled={safeNotePage >= totalNotePages} onClick={() => setNotePage(safeNotePage + 1)} style={safeNotePage >= totalNotePages ? { opacity: 0.45, cursor: 'default' } : undefined}>{tr(lang, 'nextPage')}</button>
            </span>
          </div>
        )}
      </section>
    </div>
  );
}
