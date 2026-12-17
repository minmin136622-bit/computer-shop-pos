import { LANG_OPTIONS, type Lang } from '@/lib/i18n';

interface Props {
  lang: Lang;
  onChange: (lang: Lang) => void;
}

export default function LanguageSwitcher({ lang, onChange }: Props) {
  return (
    <select
      aria-label="Language"
      title="Language"
      value={lang}
      onChange={e => onChange(e.target.value as Lang)}
      style={{
        height: 38,
        border: '1px solid var(--line)',
        borderRadius: 12,
        background: '#fff',
        color: '#536178',
        padding: '0 10px',
        fontSize: 12,
        cursor: 'pointer',
      }}
    >
      {LANG_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}
