import { useEffect, useState } from 'react';
import { exportCsv } from '@/lib/csv';
import { monthKey, totalsFor } from '@/lib/format';
import { ENGLISH_MONTH_NAMES, MONTHS, moneyL, signedMoneyL, tr, typeName, yearLabel, type Lang } from '@/lib/i18n';
import type { Entry } from '@/types';

interface Props {
  entries: Entry[];
  lang: Lang;
  notify: (msg: string) => void;
}

export default function ReportsPage({ entries, lang, notify }: Props) {
  const now = new Date();
  const years = Array.from(new Set([now.getFullYear(), ...entries.map(e => Number(e.date.slice(0, 4))).filter(Number.isFinite)])).sort((a, b) => b - a);
  const [year, setYear] = useState(String(now.getFullYear()));
  const [month, setMonth] = useState(String(now.getMonth() + 1));

  useEffect(() => {
    if (!years.includes(Number(year))) setYear(String(years[0]));
  });

  const y = Number(year);
  const m = Number(month);
  const monthly = totalsFor(entries.filter(e => e.date.startsWith(monthKey(y, m))));
  const monthlyNet = monthly.sale - monthly.purchase - monthly.expense;

  let yearSale = 0;
  let yearOut = 0;
  const yearRows: Array<{ month: number; sale: number; out: number; net: number }> = [];
  for (let mm = 1; mm <= 12; mm++) {
    const t = totalsFor(entries.filter(e => e.date.startsWith(monthKey(y, mm))));
    const out = t.purchase + t.expense;
    const net = t.sale - out;
    yearSale += t.sale;
    yearOut += out;
    yearRows.push({ month: mm, sale: t.sale, out, net });
  }
  const yearNet = yearSale - yearOut;

  function exportMonthly() {
    if (!y || !m) return;
    const prefix = monthKey(y, m);
    const monthlyEntries = entries.filter(e => e.date.startsWith(prefix)).sort((a, b) => a.date.localeCompare(b.date) || Number(a.createdAt || 0) - Number(b.createdAt || 0));
    if (!monthlyEntries.length) return notify(tr(lang, 'toastNoMonthly'));
    const headers = [tr(lang, 'csvDate'), tr(lang, 'csvType'), tr(lang, 'csvDescItem'), tr(lang, 'csvQty'), tr(lang, 'csvUnit'), tr(lang, 'csvAmountTotal'), tr(lang, 'csvNote')];
    const rows = monthlyEntries.map(e => [e.date, typeName(e.type, lang), e.description, e.quantity, e.unitPrice ?? Number(e.amount) / Number(e.quantity), e.amount, e.note || '']);
    exportCsv(headers, rows, `Sales_${y}_${ENGLISH_MONTH_NAMES[m - 1]}.csv`);
    notify(tr(lang, 'toastMonthlyCsv', { m: MONTHS[lang][m - 1], y }));
  }

  return (
    <section>
      <div className="report-toolbar">
        <p className="panel-desc">{tr(lang, 'reportsToolbar')}</p>
        <div className="report-selectors">
          <select aria-label={tr(lang, 'selectYear')} value={year} onChange={e => setYear(e.target.value)}>
            {years.map(yy => <option key={yy} value={String(yy)}>{yearLabel(yy, lang)}</option>)}
          </select>
          <select aria-label={tr(lang, 'selectMonth')} value={month} onChange={e => setMonth(e.target.value)}>
            {MONTHS[lang].map((name, i) => <option key={name} value={String(i + 1)}>{name}</option>)}
          </select>
        </div>
      </div>
      <section className="panel report-block">
        <div className="report-block-head">
          <div>
            <h2 className="panel-title">{tr(lang, 'monthlyTitle')}</h2>
            <p className="panel-desc">{tr(lang, 'monthYear', { m: MONTHS[lang][m - 1], y: yearLabel(y, lang) })}</p>
          </div>
          <div className="report-head-actions">
            <button className="action primary" onClick={exportMonthly}>{tr(lang, 'monthlyCsvBtn')}</button>
            <span className="metric-icon blue">◷</span>
          </div>
        </div>
        <div className="table-wrap">
          <table className="report-table">
            <thead><tr><th>{tr(lang, 'thType')}</th><th className="number">{tr(lang, 'fieldAmount')}</th></tr></thead>
            <tbody>
              <tr><td>{tr(lang, 'rowSale')}</td><td className="number highlight">{moneyL(monthly.sale, lang)}</td></tr>
              <tr><td>{tr(lang, 'rowPurchase')}</td><td className="number">{moneyL(monthly.purchase, lang)}</td></tr>
              <tr><td>{tr(lang, 'rowExpense')}</td><td className="number">{moneyL(monthly.expense, lang)}</td></tr>
              <tr><td>{tr(lang, 'rowOut')}</td><td className="number">{moneyL(monthly.purchase + monthly.expense, lang)}</td></tr>
            </tbody>
          </table>
        </div>
        <div className="report-total">
          <span>{tr(lang, 'netLabel')}</span>
          <span className="value" style={{ color: monthlyNet < 0 ? 'var(--red)' : 'var(--green)' }}>{signedMoneyL(monthlyNet, lang)}</span>
        </div>
      </section>
      <section className="panel report-block">
        <div className="report-block-head">
          <div>
            <h2 className="panel-title">{tr(lang, 'yearlyTitle')}</h2>
            <p className="panel-desc">{tr(lang, 'yearSpan', { y: yearLabel(y, lang) })}</p>
          </div>
          <span className="metric-icon mint">▦</span>
        </div>
        <div className="table-wrap">
          <table className="report-table">
            <thead><tr><th>{tr(lang, 'monthCol')}</th><th className="number">{tr(lang, 'typeSale')}</th><th className="number">{tr(lang, 'outCol')}</th><th className="number">{tr(lang, 'netLabel')}</th></tr></thead>
            <tbody>
              {yearRows.map(r => (
                <tr key={r.month}>
                  <td className="month-name">{MONTHS[lang][r.month - 1]}</td>
                  <td className="number">{moneyL(r.sale, lang)}</td>
                  <td className="number">{moneyL(r.out, lang)}</td>
                  <td className={`number ${r.net < 0 ? 'month-empty' : 'highlight'}`} style={r.net < 0 ? { color: 'var(--red)' } : undefined}>{signedMoneyL(r.net, lang)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="report-total year-total">
          <span>{tr(lang, 'yearNetLabel')}</span>
          <span className="value" style={{ color: yearNet < 0 ? 'var(--red)' : 'var(--green)' }}>{signedMoneyL(yearNet, lang)}</span>
        </div>
      </section>
    </section>
  );
}
