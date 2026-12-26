import { ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { monthName, rupiah } from './api';
import type { Dashboard } from './types';

export default function MonthStatement({ data }: { data: Dashboard }) {
  const net = data.income - data.expense;
  const [name, year] = monthName(data.month).split(' ');
  return <aside className="month-statement" aria-labelledby="statement-title">
    <div className="statement-topline"><span>Laporan bulanan</span><span>{year}</span></div>
    <h2 id="statement-title">{name}<span aria-hidden="true">.</span></h2>
    <p className="statement-subtitle">{data.month === data.today.slice(0, 7) ? 'Bulan yang sedang berjalan' : 'Catatan bulan sebelumnya'}</p>
    <dl className="statement-flows">
      <div><dt><ArrowDownLeft size={18} />Pemasukan</dt><dd>{rupiah(data.income)}</dd></div>
      <div><dt><ArrowUpRight size={18} />Pengeluaran</dt><dd>{rupiah(data.expense)}</dd></div>
    </dl>
    <div className="statement-net"><span>Arus kas bersih</span><strong>{net > 0 ? '+' : ''}{rupiah(net)}</strong><p>Pemasukan dikurangi pengeluaran</p></div>
    <dl className="statement-reconciliation">
      <div><dt>Saldo awal bulan</dt><dd>{rupiah(data.opening_balance)}</dd></div>
      <div><dt>Penyesuaian</dt><dd>{rupiah(data.adjustment)}</dd></div>
      <div className="statement-closing"><dt>Saldo akhir periode</dt><dd>{rupiah(data.closing_balance)}</dd></div>
    </dl>
    <div className="statement-footer"><span>{data.transaction_count} transaksi tercatat</span><span>IDR</span></div>
  </aside>;
}
