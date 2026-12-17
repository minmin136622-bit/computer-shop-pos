import { useEffect, useState } from 'react';
import { DEFAULT_RECEIPT_SETTINGS } from './format';
import type { ReceiptSettings } from '@/types';

let cached: ReceiptSettings | null = null;
const listeners = new Set<(s: ReceiptSettings) => void>();

export function setGlobalReceiptSettings(s: ReceiptSettings): void {
  cached = s;
  listeners.forEach(fn => fn(s));
}

export function useReceiptSettings(): ReceiptSettings {
  const [settings, setSettings] = useState<ReceiptSettings>(cached || DEFAULT_RECEIPT_SETTINGS);
  useEffect(() => {
    listeners.add(setSettings);
    return () => { listeners.delete(setSettings); };
  }, []);
  return settings;
}
