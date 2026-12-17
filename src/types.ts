export type EntryType = 'sale' | 'purchase' | 'expense';

export interface Entry {
  id?: string;
  date: string;
  description: string;
  quantity: number;
  unitPrice: number | null;
  amount: number;
  note: string;
  type: EntryType;
  createdAt?: number;
}

export interface ReceiptSettings {
  shopName: string;
  addressPhone: string;
  color: 'black' | 'blue' | 'green' | 'purple';
  footerText: string;
}
