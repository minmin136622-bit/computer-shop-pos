import type { Entry, ReceiptSettings } from '@/types';
import { RECEIPT_COLORS, escapeHtml } from './format';
import { localDateL, moneyL, toNum, tr, type Lang } from './i18n';

export function printReceipt(e: Entry, settings: ReceiptSettings, lang: Lang): void {
  const receipt = window.open('', '_blank', 'width=380,height=640');
  if (!receipt) {
    alert(tr(lang, 'popupError'));
    return;
  }
  const unitPrice = Number(e.unitPrice ?? Number(e.amount) / Number(e.quantity));
  const accent = RECEIPT_COLORS[settings.color] || RECEIPT_COLORS.black;
  const shopName = escapeHtml(settings.shopName || tr(lang, 'appName'));
  const contact = settings.addressPhone.trim() ? '<p class="contact">' + escapeHtml(settings.addressPhone).replace(/\n/g, '<br>') + '</p>' : '';
  const footer = settings.footerText.trim() ? '<footer class="thanks">' + escapeHtml(settings.footerText).replace(/\n/g, '<br>') + '</footer>' : '';
  const note = e.note ? '<div class="note"><b>' + escapeHtml(tr(lang, 'receiptNote')) + '</b><br>' + escapeHtml(e.note) + '</div>' : '';
  const labels = {
    word: escapeHtml(tr(lang, 'receiptWord')),
    date: escapeHtml(tr(lang, 'receiptDate')),
    qty: escapeHtml(tr(lang, 'receiptQty')),
    unit: escapeHtml(tr(lang, 'receiptUnit')),
    total: escapeHtml(tr(lang, 'receiptTotal')),
  };
  receipt.document.write(RECEIPT_TEMPLATE
    .replace(/@@ACCENT@@/g, accent)
    .replace('@@LANGWORD@@', labels.word)
    .replace('@@SHOPNAME@@', shopName)
    .replace('@@CONTACT@@', contact)
    .replace('@@DATELABEL@@', labels.date)
    .replace('@@DATE@@', escapeHtml(localDateL(e.date, lang)))
    .replace('@@DESC@@', escapeHtml(e.description))
    .replace('@@QTYLABEL@@', labels.qty)
    .replace('@@QTY@@', escapeHtml(toNum(e.quantity, lang)))
    .replace('@@UNITLABEL@@', labels.unit)
    .replace('@@UNIT@@', escapeHtml(moneyL(unitPrice, lang)))
    .replace('@@TOTALLABEL@@', labels.total)
    .replace('@@TOTAL@@', escapeHtml(moneyL(e.amount, lang)))
    .replace('@@NOTE@@', note)
    .replace('@@FOOTER@@', footer));
  receipt.document.close();
}

const RECEIPT_TEMPLATE = '<!doctype html><html><head><meta charset="utf-8"><title>@@LANGWORD@@</title><style>@page{size:80mm auto;margin:5mm}*{box-sizing:border-box}body{font-family:Arial,"Noto Sans Myanmar","Myanmar Text",system-ui,sans-serif;color:#172033;width:70mm;margin:0 auto;padding:10px;font-size:12px}.brand{text-align:center;border-bottom:1px dashed @@ACCENT@@;padding-bottom:12px;margin-bottom:12px}.brand h1{font-size:18px;margin:0 0 4px;color:@@ACCENT@@}.brand p{margin:3px 0;color:#667085}.contact{margin:4px 0;color:#475467;white-space:normal;overflow-wrap:anywhere}.meta{display:flex;justify-content:space-between;margin:5px 0;color:#475467}.item{padding:12px 0;border-top:1px solid @@ACCENT@@;border-bottom:1px solid @@ACCENT@@;margin-top:10px}.item-name{font-size:14px;font-weight:bold;margin-bottom:7px}.line{display:flex;justify-content:space-between;margin:5px 0}.total{display:flex;justify-content:space-between;font-size:16px;font-weight:bold;margin:12px 0;color:@@ACCENT@@}.note{padding:9px;background:#f3f4f6;border-radius:5px;white-space:pre-wrap;overflow-wrap:anywhere}.thanks{text-align:center;border-top:1px dashed @@ACCENT@@;padding-top:12px;margin-top:14px;color:@@ACCENT@@;white-space:pre-wrap;overflow-wrap:anywhere}@media print{body{width:auto;padding:0}}</style></head><body><header class="brand"><h1>@@SHOPNAME@@</h1><p>@@LANGWORD@@</p>@@CONTACT@@</header><div class="meta"><span>@@DATELABEL@@</span><span>@@DATE@@</span></div><section class="item"><div class="item-name">@@DESC@@</div><div class="line"><span>@@QTYLABEL@@</span><span>@@QTY@@</span></div><div class="line"><span>@@UNITLABEL@@</span><span>@@UNIT@@</span></div></section><div class="total"><span>@@TOTALLABEL@@</span><span>@@TOTAL@@</span></div>@@NOTE@@ @@FOOTER@@<scr' + 'ipt>window.onload=()=>setTimeout(()=>window.print(),250)</scr' + 'ipt></body></html>';
