import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { tr, type Lang } from '@/lib/i18n';
import type { ReceiptSettings } from '@/types';

interface Props {
  userId: string;
  settings: ReceiptSettings;
  lang: Lang;
  onSaved: (next: ReceiptSettings) => void;
  notify: (msg: string) => void;
}

export default function ReceiptSettingsPage({ userId, settings, lang, onSaved, notify }: Props) {
  const [form, setForm] = useState<ReceiptSettings>(settings);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  async function handleSubmit(ev: React.FormEvent) {
    ev.preventDefault();
    const next: ReceiptSettings = {
      shopName: form.shopName.trim(),
      addressPhone: form.addressPhone.trim(),
      color: form.color,
      footerText: form.footerText.trim(),
    };
    if (!next.shopName) return notify(tr(lang, 'toastShopNameRequired'));
    setSaving(true);
    const { error } = await supabase
      .from('receipt_settings')
      .upsert({ user_id: userId, shop_name: next.shopName, address_phone: next.addressPhone, color: next.color, footer_text: next.footerText, updated_at: new Date().toISOString() })
      .eq('user_id', userId);
    setSaving(false);
    if (error) return notify(tr(lang, 'toastSettingsFail'));
    onSaved(next);
    notify(tr(lang, 'toastSettingsSaved'));
  }

  return (
    <section>
      <section className="panel settings-panel">
        <div className="panel-heading">
          <h2 className="panel-title">{tr(lang, 'titleSettings')}</h2>
          <p className="panel-desc">{tr(lang, 'settingsDesc')}</p>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="shopNameInput">{tr(lang, 'shopNameLabel')}</label>
            <input id="shopNameInput" type="text" maxLength={100} value={form.shopName} onChange={e => setForm({ ...form, shopName: e.target.value })} placeholder={tr(lang, 'shopNamePh')} required />
          </div>
          <div className="field">
            <label htmlFor="shopContactInput">{tr(lang, 'contactLabel')}</label>
            <textarea id="shopContactInput" rows={3} maxLength={300} value={form.addressPhone} onChange={e => setForm({ ...form, addressPhone: e.target.value })} placeholder={tr(lang, 'contactPh')} />
          </div>
          <div className="field">
            <label htmlFor="receiptColorInput">{tr(lang, 'colorLabel')}</label>
            <select id="receiptColorInput" value={form.color} onChange={e => setForm({ ...form, color: e.target.value as ReceiptSettings['color'] })} required>
              <option value="black">{tr(lang, 'colorBlack')}</option>
              <option value="blue">{tr(lang, 'colorBlue')}</option>
              <option value="green">{tr(lang, 'colorGreen')}</option>
              <option value="purple">{tr(lang, 'colorPurple')}</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="receiptFooterInput">{tr(lang, 'footerLabel')}</label>
            <textarea id="receiptFooterInput" rows={3} maxLength={300} value={form.footerText} onChange={e => setForm({ ...form, footerText: e.target.value })} placeholder={tr(lang, 'footerPh')} />
          </div>
          <button className="submit" type="submit" disabled={saving} style={saving ? { opacity: 0.7 } : undefined}>{saving ? tr(lang, 'saving') : tr(lang, 'saveSettings')}</button>
        </form>
      </section>
    </section>
  );
}
