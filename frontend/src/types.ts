export type Kind = 'income' | 'expense' | 'adjustment';

export interface Transaction {
  id: string;
  kind: Kind;
  amount: number;
  signed_amount: number;
  title: string;
  category: string;
  note: string;
  occurred_at: string;
  created_at: string;
  updated_at: string;
  revision: number;
}

export interface Daily {
  day: string;
  income: number;
  expense: number;
  adjustment: number;
  balance: number;
  count: number;
}

export interface Dashboard {
  month: string;
  current_balance: number;
  opening_balance: number;
  closing_balance: number;
  income: number;
  expense: number;
  adjustment: number;
  transaction_count: number;
  total_count: number;
  daily_average: number;
  daily_median: number;
  categories: { category: string; amount: number; count: number }[];
  daily: Daily[];
  today: string;
}

export interface TransactionPage {
  items: Transaction[];
  total: number;
  page: number;
  page_size: number;
}

export interface Meta {
  categories: Record<Kind, string[]>;
  now: string;
  timezone: string;
  amount_limit: number;
}
