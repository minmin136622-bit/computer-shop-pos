import { useCallback, useEffect, useState } from 'react';
import AuthScreen from '@/components/AuthScreen';
import DailyPage from '@/components/DailyPage';
import LanguageSwitcher from '@/components/LanguageSwitcher';
import NotesPage from '@/components/NotesPage';
import ReportsPage from '@/components/ReportsPage';
import ReceiptSettingsPage from '@/components/ReceiptSettingsPage';
import Toast from '@/components/Toast';
import { fetchEntries, type EntriesState } from '@/lib/store';
import { DEFAULT_RECEIPT_SETTINGS } from '@/lib/format';
import { setGlobalReceiptSettings } from '@/lib/useReceiptSettings';
import { supabase } from '@/lib/supabase';
import { loadLang, saveLang, todayLabel as todayLabelL, tr, type Lang } from '@/lib/i18n';
import type { Entry, ReceiptSettings } from '@/types';

type Page = 'daily' | 'reports' | 'settings' | 'notes';

export default function App() {
  const [session, setSession] = useState<{ userId: string; email: string } | null>(null);
  const [checking, setChecking] = useState(true);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [page, setPage] = useState<Page>('daily');
  const [toast, setToast] = useState('');
  const [receiptSettings, setReceiptSettings] = useState<ReceiptSettings>(DEFAULT_RECEIPT_SETTINGS);
  const [lang, setLang] = useState<Lang>(() => loadLang());

  const notify = useCallback((msg: string) => setToast(msg), []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      const user = data.session?.user;
      if (user?.email) setSession({ userId: user.id, email: user.email });
      setChecking(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => {
      const user = s?.user;
      if (user?.email) setSession({ userId: user.id, email: user.email });
      else setSession(null);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) return;
    setLoadingData(true);
    (async () => {
      const { entries: rows, error } = await fetchEntries(session.userId, lang);
      if (error) notify(error);
      
      setEntries(rows);
      const { data: settingsRow } = await supabase.from('receipt_settings').select('*').eq('user_id', session.userId).maybeSingle();
      if (settingsRow) {
        const next: ReceiptSettings = {
          shopName: settingsRow.shop_name || DEFAULT_RECEIPT_SETTINGS.shopName,
          addressPhone: settingsRow.address_phone || '',
          color: settingsRow.color || 'black',
          footerText: settingsRow.footer_text || DEFAULT_RECEIPT_SETTINGS.footerText,
        };
        setReceiptSettings(next);
        setGlobalReceiptSettings(next);
      }
      setLoadingData(false);
    })();
  }, [session, notify, lang]);

  async function handleSignOut() {
    await supabase.auth.signOut();
    setEntries([]);
    setPage('daily');
    setReceiptSettings(DEFAULT_RECEIPT_SETTINGS);
  }

  if (checking) {
    return <div className="auth-body"><p style={{ color: '#78849a' }}>{tr(lang, 'loading')}</p></div>;
  }

  if (!session) {
    return (
      <>
        <AuthScreen lang={lang} onSignedIn={() => {}} notify={notify} />
        <div style={{ position: 'fixed', top: 16, right: 16 }}>
          <LanguageSwitcher lang={lang} onChange={l => { setLang(l); saveLang(l); }} />
        </div>
      </>
    );
  }

  const entriesState: EntriesState = { entries, setEntries, userId: session.userId };
  const titles: Record<Page, { title: string; eyebrow: string }> = {
    daily: { title: tr(lang, 'titleDaily'), eyebrow: tr(lang, 'eyebrowDaily') },
    reports: { title: tr(lang, 'titleReports'), eyebrow: tr(lang, 'eyebrowReports') },
    settings: { title: tr(lang, 'titleSettings'), eyebrow: tr(lang, 'eyebrowSettings') },
    notes: { title: tr(lang, 'titleNotes'), eyebrow: tr(lang, 'eyebrowNotes') },
  };

  function updateTodayLabel() {
    return todayLabelL(lang);
  }

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand"><div className="brandmark">⌘</div><div><strong>{tr(lang, 'appName')}</strong><small>{tr(lang, 'appSubtitle')}</small></div></div>
        <nav className="nav">
          <div className="navlabel">{tr(lang, 'menu')}</div>
          <button className={`navitem ${page === 'daily' ? 'active' : ''}`} onClick={() => setPage('daily')} type="button"><span className="navicon">▦</span>{tr(lang, 'navDaily')}</button>
          <button className={`navitem ${page === 'reports' ? 'active' : ''}`} onClick={() => setPage('reports')} type="button"><span className="navicon">◷</span>{tr(lang, 'navReports')}</button>
          <button className={`navitem ${page === 'settings' ? 'active' : ''}`} onClick={() => setPage('settings')} type="button"><span className="navicon">⚙</span>{tr(lang, 'navSettings')}</button>
          <button className={`navitem ${page === 'notes' ? 'active' : ''}`} onClick={() => setPage('notes')} type="button"><span className="navicon">✎</span>{tr(lang, 'navNotes')}</button>
        </nav>
        <div className="sidefoot">
          <span>{tr(lang, 'sidefootCurrency')}</span>
          {tr(lang, 'sidefootTagline')}
          <LanguageSwitcher lang={lang} onChange={l => { setLang(l); saveLang(l); }} />
          <button className="action" style={{ marginTop: 10, width: '100%' }} onClick={handleSignOut} type="button">{tr(lang, 'signOut')}</button>
        </div>
      </aside>
      <main className="main">
        <header className="topbar">
          <div>
            <div className="eyebrow">{titles[page].eyebrow}</div>
            <h1>{titles[page].title}</h1>
          </div>
          <div style={{ display: 'flex', gap: 9, alignItems: 'center' }}>
            <LanguageSwitcher lang={lang} onChange={l => { setLang(l); saveLang(l); }} />
            <div className="today"><i></i><span>{updateTodayLabel()}</span></div>
          </div>
        </header>
        {loadingData ? (
          <p style={{ color: '#78849a' }}>{tr(lang, 'loadingEntries')}</p>
        ) : (
          <>
            {page === 'daily' && <DailyPage entriesState={entriesState} lang={lang} notify={notify} />}
            {page === 'reports' && <ReportsPage entries={entries} lang={lang} notify={notify} />}
            {page === 'settings' && (
              <ReceiptSettingsPage userId={session.userId} settings={receiptSettings} lang={lang} onSaved={setReceiptSettings} notify={notify} />
            )}
            {page === 'notes' && <NotesPage userId={session.userId} lang={lang} notify={notify} />}
          </>
        )}
      </main>
      <Toast message={toast} onDone={() => setToast('')} />
    </div>
  );
}
