import { ArrowUpRight } from 'lucide-react';
import { rupiah } from './api';
import type { Dashboard } from './types';

export default function ExpenseBreakdown({ data }: { data: Dashboard }) {
  const categories = [...data.categories].sort((a, b) => b.amount - a.amount);
  return <aside className="expense-breakdown" aria-labelledby="expense-title">
    <div className="section-heading"><div><span className="section-index">02 / Pengeluaran</span><h2 id="expense-title">Ke mana uang pergi?</h2></div></div>
    <div className="expense-total"><span>Total periode ini</span><strong>{rupiah(data.expense)}</strong></div>
    {categories.length ? <ol className="expense-ranking">{categories.map((entry, index) => {
      const percentage = data.expense > 0 ? entry.amount / data.expense * 100 : 0;
      return <li key={entry.category}>
        <span className="expense-rank">{String(index + 1).padStart(2, '0')}</span>
        <div className="expense-category"><div><strong>{entry.category}</strong><span>{percentage.toFixed(1).replace('.', ',')}%</span></div>
          <div className="expense-bar" aria-hidden="true"><span style={{ width: `${percentage}%` }} /></div>
          <div className="expense-category-meta"><span>{entry.count} transaksi</span><span>{rupiah(entry.amount)}</span></div>
        </div>
      </li>;
    })}</ol> : <div className="empty-categories"><ArrowUpRight size={28} /><p>Belum ada pengeluaran.</p><span>Pengeluaran yang Anda catat akan dikelompokkan di sini.</span></div>}
    <div className="daily-average">
      <div><span>Rata-rata pengeluaran</span><p><strong>{rupiah(data.daily_average)}</strong><span> / hari</span></p></div>
      <div><span>Median pengeluaran</span><p><strong>{rupiah(data.daily_median)}</strong><span> / hari</span></p></div>
      <small>{data.month === data.today.slice(0, 7) ? 'Dihitung dari hari yang sudah berjalan.' : 'Dihitung dari seluruh hari pada bulan ini.'}</small>
    </div>
  </aside>;
}
