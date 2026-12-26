import type { RefObject } from 'react';
import { ArrowDownLeft, ArrowDownToLine, ArrowUpRight, BookOpen, ChevronLeft, ChevronRight, Equal, Search, X } from 'lucide-react';
import { dateLabel, kindLabels, monthName, rupiah } from './api';
import type { Transaction, TransactionPage } from './types';

type Props = {
  ledger: TransactionPage | null; month: string; kind: string; search: string; day: string;
  page: number; disabled: boolean; filtersActive: boolean; exportQuery: string;
  searchRef: RefObject<HTMLInputElement | null>; fullView: boolean;
  onSearch: (value: string) => void; onKind: (value: string) => void; onDay: (value: string) => void;
  onPage: (value: number) => void; onReset: () => void; onNew: () => void;
  onOpen: (transaction: Transaction) => void;
};

export default function Ledger(props: Props) {
  const { ledger, month, kind, search, day, page, disabled, filtersActive, exportQuery, searchRef, fullView,
    onSearch, onKind, onDay, onPage, onReset, onNew, onOpen } = props;
  const lastDay = new Date(Number(month.slice(0, 4)), Number(month.slice(5)), 0).getDate();
  return <section id="ledger" className="ledger" aria-labelledby="ledger-title">
    <div className="section-heading"><div><span className="section-index">01 / Buku kas</span><h2 id="ledger-title">{fullView ? 'Semua transaksi' : 'Catatan transaksi'}<span className="record-count">{ledger?.total ?? 0}</span></h2></div>
      <a className="subtle-button" href={`/api/export.csv?${exportQuery}`} download><ArrowDownToLine size={17} /><span>Ekspor CSV</span></a></div>
    <div className="ledger-toolbar">
      <label className="ledger-search"><span className="field-label">Cari transaksi</span><span className="search-control"><Search size={18} /><input ref={searchRef} type="search" maxLength={100} placeholder="Nama, kategori, catatan…" value={search} onChange={(event) => onSearch(event.target.value)} /><kbd>/</kbd></span></label>
      <label className="ledger-date"><span className="field-label">Tanggal</span><input type="date" value={day} min={`${month}-01`} max={`${month}-${lastDay}`} onChange={(event) => { if (!event.target.value || event.target.value.startsWith(`${month}-`)) onDay(event.target.value); }} /></label>
    </div>
    <div className="ledger-filterbar"><div className="filter-tabs" aria-label="Jenis transaksi">
      {[['', 'Semua'], ...Object.entries(kindLabels)].map(([value, label]) => <button key={value} aria-pressed={kind === value} className={kind === value ? 'selected' : ''} onClick={() => onKind(value)}>{label}</button>)}
    </div>{filtersActive && <button className="reset-button" onClick={onReset}><X size={14} />Reset filter</button>}</div>
    {day && <div className="selected-date"><span>Transaksi {dateLabel(`${day}T00:00:00+07:00`, { day: 'numeric', month: 'long', year: 'numeric' })}</span><button className="icon-button" aria-label="Hapus filter tanggal" onClick={() => onDay('')}><X size={16} /></button></div>}
    <div className="ledger-column-labels" aria-hidden="true"><span>Transaksi</span><span>Waktu · WIB</span><span>Nominal</span><span /></div>
    <ul className="transaction-list">{ledger?.items.map((transaction) => {
      const Icon = transaction.kind === 'income' ? ArrowDownLeft : transaction.kind === 'expense' ? ArrowUpRight : Equal;
      return <li key={transaction.id}><button className="transaction-row" onClick={() => onOpen(transaction)} disabled={disabled} aria-label={`Detail ${transaction.title}, ${rupiah(transaction.signed_amount)}`}>
        <span className={`transaction-symbol ${transaction.kind}`}><Icon size={20} strokeWidth={1.5} /></span>
        <span className="transaction-description"><strong>{transaction.title}</strong><span>{transaction.category}{transaction.note ? <><span className="metadata-divider">·</span>{transaction.note}</> : null}</span></span>
        <span className="transaction-date"><span>{dateLabel(transaction.occurred_at, { day: 'numeric', month: 'short' })}</span><small>{dateLabel(transaction.occurred_at, { hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).replaceAll('.', ':')}</small></span>
        <span className={`transaction-value ${transaction.kind}`}><strong>{transaction.signed_amount > 0 ? '+' : '−'}{rupiah(Math.abs(transaction.signed_amount))}</strong><small>{kindLabels[transaction.kind]}</small></span>
        <ChevronRight size={16} className="transaction-chevron" />
      </button></li>;
    })}</ul>
    {ledger?.items.length === 0 && <div className="ledger-empty"><BookOpen size={30} strokeWidth={1.3} /><h3>{filtersActive ? 'Belum ada yang cocok.' : 'Buku kas bulan ini masih kosong.'}</h3><p>{filtersActive ? 'Coba kata kunci lain atau tampilkan semua transaksi.' : `Mulai dengan satu transaksi di ${monthName(month).toLowerCase()}.`}</p><button className="button secondary" disabled={disabled} onClick={filtersActive ? onReset : onNew}>{filtersActive ? 'Bersihkan filter' : 'Catat transaksi'}</button></div>}
    <div className="ledger-footer"><span>{ledger?.total ? `${(page - 1) * 10 + 1}–${Math.min(page * 10, ledger.total)} dari ${ledger.total} transaksi` : '0 transaksi'}</span><div className="pagination"><button className="icon-button" aria-label="Halaman sebelumnya" disabled={disabled || page === 1} onClick={() => onPage(page - 1)}><ChevronLeft size={17} /></button><span>{page}<span> / {Math.max(1, Math.ceil((ledger?.total ?? 0) / 10))}</span></span><button className="icon-button" aria-label="Halaman berikutnya" disabled={disabled || page * 10 >= (ledger?.total ?? 0)} onClick={() => onPage(page + 1)}><ChevronRight size={17} /></button></div></div>
  </section>;
}
