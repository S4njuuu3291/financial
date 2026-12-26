// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';
import type { Dashboard, Transaction } from './types';

let records: Transaction[];
let readError = false;
let saveConflict = false;
const month = '2026-11';
const response = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

function dashboard(period = month): Dashboard {
  const monthly = records.filter((r) => r.occurred_at.startsWith(period));
  const income = monthly.filter((r) => r.kind === 'income').reduce((sum, r) => sum + r.amount, 0);
  const expense = monthly.filter((r) => r.kind === 'expense').reduce((sum, r) => sum + r.amount, 0);
  return {
    month: period, today: '2026-11-08', current_balance: records.reduce((sum, r) => sum + r.signed_amount, 0), opening_balance: 0,
    closing_balance: income - expense, income, expense, adjustment: 0,
    transaction_count: monthly.length, total_count: records.length, daily_average: Math.round(expense / 8), daily_median: 0,
    categories: expense ? [{ category: 'Makan & minum', amount: expense, count: records.filter((r) => r.kind === 'expense').length }] : [],
    daily: Array.from({ length: 8 }, (_, index) => ({
      day: `${period}-${String(index + 1).padStart(2, '0')}`, income: index === 0 ? income : 0,
      expense: index === 0 ? expense : 0, adjustment: 0, balance: income - expense, count: index === 0 ? records.length : 0,
    })),
  };
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-08T05:00:00Z'));
  readError = false; saveConflict = false;
  records = Array.from({ length: 13 }, (_, i) => ({
    id: `fixture-${i}`, kind: i === 0 ? 'income' : 'expense', amount: i === 0 ? 1_000_000 : 10_000,
    signed_amount: i === 0 ? 1_000_000 : -10_000, title: i === 0 ? 'Pemasukan uji' : `Pengeluaran uji ${i}`,
    category: i === 0 ? 'Gaji' : 'Makan & minum', note: 'Fixture pengujian',
    occurred_at: `${month}-01T02:00:00Z`, created_at: `${month}-01T02:00:00Z`, updated_at: `${month}-01T02:00:00Z`, revision: 1,
  }));
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };
  Element.prototype.scrollIntoView = vi.fn();
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: false })));
  vi.stubGlobal('fetch', vi.fn(async (path: string, options: RequestInit = {}) => {
    const url = new URL(path, 'http://localhost');
    if (url.pathname === '/api/meta') return response({ categories: { income: ['Gaji'], expense: ['Makan & minum', 'Belanja'], adjustment: ['Penyesuaian saldo'] }, amount_limit: 999_999_999_999, now: '2026-11-08T05:00:00Z', timezone: 'Asia/Jakarta' });
    if (url.pathname === '/api/dashboard') return readError ? response({ detail: 'Server uji tidak tersedia.' }, 503) : response(dashboard(url.searchParams.get('month') || month));
    if (url.pathname === '/api/transactions' && (!options.method || options.method === 'GET')) {
      let items = records.filter((r) => r.occurred_at.startsWith(url.searchParams.get('month') || month)
        && (!url.searchParams.get('kind') || r.kind === url.searchParams.get('kind'))
        && (!url.searchParams.get('search') || `${r.title} ${r.category} ${r.note}`.toLowerCase().includes(url.searchParams.get('search')!.toLowerCase()))
        && (!url.searchParams.get('day') || r.occurred_at.startsWith(url.searchParams.get('day')!)));
      const total = items.length;
      const page = Number(url.searchParams.get('page') || 1);
      items = items.slice((page - 1) * 10, page * 10);
      return response({ items, total, page, page_size: 10 });
    }
    if (options.method === 'PUT') {
      if (saveConflict) return response({ detail: 'Transaksi telah berubah. Muat ulang catatan.' }, 409);
      const index = records.findIndex((r) => url.pathname.endsWith(r.id));
      const body = JSON.parse(String(options.body));
      records[index] = { ...records[index], ...body, signed_amount: body.kind === 'expense' ? -body.amount : body.amount, revision: records[index].revision + 1 };
      return response(records[index]);
    }
    if (options.method === 'DELETE') {
      records = records.filter((r) => !url.pathname.endsWith(r.id));
      return new Response(null, { status: 204 });
    }
    if (url.pathname === '/api/transactions' && options.method === 'POST') {
      const body = JSON.parse(String(options.body));
      const created = { ...body, id: 'fixture-new', signed_amount: body.kind === 'expense' ? -body.amount : body.amount, revision: 1 };
      records.unshift(created);
      return response(created, 201);
    }
    throw new Error(`Unexpected API call: ${options.method || 'GET'} ${url.pathname}`);
  }));
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.useRealTimers(); });

async function ready() {
  render(<App />);
  await screen.findByRole('button', { name: /Detail Pemasukan uji/ });
}

describe('Redesigned cash ledger', () => {
  it('opens a record, edits it in the sheet, saves and refreshes the ledger', async () => {
    const user = userEvent.setup(); await ready();
    await user.click(screen.getByRole('button', { name: /Detail Pengeluaran uji 1,/ }));
    let dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('Fixture pengujian')).toBeTruthy();
    await user.click(within(dialog).getByRole('button', { name: 'Ubah transaksi' }));
    dialog = screen.getByRole('dialog');
    const title = within(dialog).getByRole('textbox', { name: 'Nama transaksi' });
    await user.clear(title); await user.type(title, 'Pengeluaran uji diperbarui');
    await user.click(within(dialog).getByRole('button', { name: 'Simpan transaksi' }));
    await screen.findByText('Perubahan transaksi disimpan.');
    expect(await screen.findByRole('button', { name: /Detail Pengeluaran uji diperbarui/ })).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('supports search, kind filters, empty results, reset and pagination', async () => {
    const user = userEvent.setup(); await ready();
    await user.click(screen.getByRole('button', { name: 'Halaman berikutnya' }));
    await screen.findByText('11–13 dari 13 transaksi');
    await user.click(screen.getByRole('button', { name: 'Pemasukan' }));
    await screen.findByText('1–1 dari 1 transaksi');
    const search = screen.getByRole('searchbox');
    await user.type(search, 'tidak-ada-fixture');
    await screen.findByRole('heading', { name: 'Belum ada yang cocok.' });
    await user.click(screen.getByRole('button', { name: 'Bersihkan filter' }));
    await screen.findByText('1–10 dari 13 transaksi');
    expect((search as HTMLInputElement).value).toBe('');
  });

  it('uses N and slash shortcuts without intercepting typing in a field', async () => {
    const user = userEvent.setup(); await ready();
    await user.keyboard('/');
    expect(document.activeElement).toBe(screen.getByRole('searchbox'));
    await user.keyboard('n');
    expect(screen.queryByRole('dialog')).toBeNull();
    await user.clear(screen.getByRole('searchbox'));
    await waitFor(() => expect((screen.getByRole('button', { name: /Catat transaksi/ }) as HTMLButtonElement).disabled).toBe(false));
    (document.activeElement as HTMLElement).blur();
    await user.keyboard('n');
    expect(screen.getByRole('dialog')).toBeTruthy();
    fireEvent(screen.getByRole('dialog'), new Event('cancel', { bubbles: false, cancelable: true }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('filters transactions from keyboard navigation on the chart', async () => {
    const user = userEvent.setup(); await ready();
    const chart = screen.getByRole('button', { name: /Lihat transaksi 8 Nov/ });
    chart.focus();
    await user.keyboard('{ArrowLeft}{Enter}');
    await screen.findByText('Transaksi 7 November 2026');
    expect((screen.getByLabelText('Tanggal') as HTMLInputElement).value).toBe('2026-11-07');
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
  });

  it('requires the explicit delete confirmation after the detail sheet', async () => {
    const user = userEvent.setup(); await ready();
    await user.click(screen.getByRole('button', { name: /Detail Pengeluaran uji 1,/ }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Hapus' }));
    expect(records).toHaveLength(13);
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Hapus transaksi' }));
    await screen.findByText('Transaksi dihapus. Saldo telah dihitung ulang.');
    expect(records).toHaveLength(12);
    expect(screen.queryByRole('button', { name: /Detail Pengeluaran uji 1,/ })).toBeNull();
  });

  it('keeps edit conflicts visible and prevents a second save', async () => {
    const user = userEvent.setup(); await ready(); saveConflict = true;
    await user.click(screen.getByRole('button', { name: /Detail Pengeluaran uji 1,/ }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Ubah transaksi' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Simpan transaksi' }));
    await screen.findByRole('alert');
    expect((within(screen.getByRole('dialog')).getByRole('button', { name: 'Simpan transaksi' }) as HTMLButtonElement).disabled).toBe(true);
    await user.click(screen.getByRole('button', { name: 'Tutup & muat ulang' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('recovers from an API failure and switches to the full ledger', async () => {
    readError = true;
    const user = userEvent.setup(); render(<App />);
    await screen.findByRole('alert');
    expect((screen.getByRole('button', { name: /Catat transaksi/ }) as HTMLButtonElement).disabled).toBe(true);
    readError = false;
    await user.click(screen.getByRole('button', { name: 'Coba lagi' }));
    await screen.findByRole('button', { name: /Detail Pemasukan uji/ });
    await user.click(screen.getByRole('button', { name: 'Transaksi' }));
    expect(screen.getByRole('heading', { name: 'Setiap transaksi.' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'November' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Ekspor CSV' }).getAttribute('href')).toContain('month=2026-11');
  });

  it('creates a transaction from the new sheet and returns to its updated record', async () => {
    const user = userEvent.setup(); await ready();
    await user.click(screen.getByRole('button', { name: /Catat transaksi/ }));
    const dialog = screen.getByRole('dialog');
    await user.type(within(dialog).getByRole('textbox', { name: 'Nominal Rupiah' }), '25000');
    await user.type(within(dialog).getByRole('textbox', { name: 'Nama transaksi' }), 'Catatan uji baru');
    await user.click(within(dialog).getByRole('button', { name: 'Simpan transaksi' }));
    await screen.findByText('Transaksi berhasil dicatat.');
    expect(await screen.findByRole('button', { name: /Detail Catatan uji baru/ })).toBeTruthy();
    expect(records).toHaveLength(14);
  });

  it('changes the report period, renders the empty month, and returns to this month', async () => {
    const user = userEvent.setup(); await ready();
    await user.click(screen.getByRole('button', { name: 'Bulan sebelumnya' }));
    await screen.findByRole('heading', { name: 'Oktober' });
    await screen.findByRole('heading', { name: 'Buku kas bulan ini masih kosong.' });
    expect((screen.getByLabelText('Pilih bulan') as HTMLInputElement).value).toBe('2026-10');
    await user.click(screen.getByRole('button', { name: 'Bulan ini' }));
    await screen.findByRole('button', { name: /Detail Pemasukan uji/ });
    expect((screen.getByRole('button', { name: 'Bulan berikutnya' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('shows the first-use actions and prevents saving an unchanged balance', async () => {
    records = [];
    const user = userEvent.setup(); render(<App />);
    await screen.findByRole('heading', { name: 'Mulai dari saldo yang Anda punya.' });
    expect(screen.getByText('Grafik dimulai dari catatan pertama Anda.')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Isi saldo awal' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Simpan saldo' }));
    expect(screen.getByRole('alert').textContent).toContain('Saldo baru masih sama');
    expect(records).toHaveLength(0);
  });
});
