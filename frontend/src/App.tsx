import { useCallback, useEffect, useRef, useState } from 'react';
import { BookOpen, Check, ChevronLeft, ChevronRight, CircleHelp, Download,
  LoaderCircle, Pencil, Plus, RefreshCw, X } from 'lucide-react';
import { api, ApiError, localTimestamp, monthName, rupiah } from './api';
import BalanceForm from './BalanceForm';
import CashChart from './CashChart';
import ExpenseBreakdown from './ExpenseBreakdown';
import Ledger from './Ledger';
import Modal from './Modal';
import MonthStatement from './MonthStatement';
import TransactionDetails from './TransactionDetails';
import TransactionForm from './TransactionForm';
import type { Dashboard, Meta, Transaction, TransactionPage } from './types';

type DialogState = { type: 'transaction'; transaction?: Transaction } | { type: 'balance' }
  | { type: 'detail'; transaction: Transaction } | { type: 'delete'; transaction: Transaction }
  | { type: 'demo' } | { type: 'help' } | null;

export default function App() {
  const todayMonth = localTimestamp().slice(0, 7);
  const [month, setMonth] = useState(todayMonth);
  const [view, setView] = useState<'dashboard' | 'transactions'>('dashboard');
  const [kind, setKind] = useState('');
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [day, setDay] = useState('');
  const [page, setPage] = useState(1);
  const [reload, setReload] = useState(0);
  const [data, setData] = useState<Dashboard | null>(null);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [ledger, setLedger] = useState<TransactionPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [dialog, setDialog] = useState<DialogState>(null);
  const [busy, setBusy] = useState(false);
  const [dialogError, setDialogError] = useState('');
  const [toast, setToast] = useState('');
  const pending = useRef(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const refresh = useCallback(() => setReload((value) => value + 1), []);
  const unavailable = loading || Boolean(error);

  useEffect(() => {
    const timer = window.setTimeout(() => { setQuery(search.trim()); setPage(1); }, 250);
    return () => window.clearTimeout(timer);
  }, [search]);
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(''), 5000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError('');
    const params = new URLSearchParams({ month, page: String(page), page_size: '10' });
    if (kind) params.set('kind', kind);
    if (query) params.set('search', query);
    if (day) params.set('day', day);
    Promise.all([
      api<Dashboard>(`/dashboard?month=${month}`, { signal: controller.signal }),
      api<Meta>('/meta', { signal: controller.signal }),
      api<TransactionPage>(`/transactions?${params}`, { signal: controller.signal }),
    ]).then(([dashboard, metadata, transactions]) => {
      if (controller.signal.aborted) return;
      if (page > 1 && !transactions.items.length) { setPage(Math.max(1, Math.ceil(transactions.total / 10))); return; }
      setData(dashboard); setMeta(metadata); setLedger(transactions);
    }).catch((failure: Error) => {
      if (!controller.signal.aborted) setError(failure.message);
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [month, page, kind, query, day, reload]);

  useEffect(() => {
    const onFocus = () => { if (!pending.current) refresh(); };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [refresh]);

  useEffect(() => {
    const shortcut = (event: KeyboardEvent) => {
      if (dialog || event.metaKey || event.ctrlKey || event.altKey || event.isComposing) return;
      if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable="true"]')) return;
      if (event.key === '/') { event.preventDefault(); searchRef.current?.focus(); }
      if (event.key.toLowerCase() === 'n' && meta && !unavailable) {
        event.preventDefault(); setDialogError(''); setDialog({ type: 'transaction' });
      }
    };
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  }, [dialog, meta, unavailable]);

  function changeMonth(next: string) {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(next) || next < '1970-01' || next > todayMonth) return;
    setMonth(next); setDay(''); setPage(1);
  }
  function moveMonth(delta: number) {
    const instant = new Date(`${month}-15T00:00:00Z`);
    instant.setUTCMonth(instant.getUTCMonth() + delta);
    changeMonth(instant.toISOString().slice(0, 7));
  }
  function open(next: DialogState) { setDialogError(''); setDialog(next); }
  function saved(message: string) { setDialog(null); setToast(message); refresh(); }
  function selectDay(next: string) {
    if (unavailable || !next.startsWith(`${month}-`)) return;
    setDay((previous) => previous === next ? '' : next); setPage(1);
    document.getElementById('ledger')?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  }
  function resetFilters() { setKind(''); setSearch(''); setQuery(''); setDay(''); setPage(1); }
  function changeView(next: 'dashboard' | 'transactions') { setView(next); window.scrollTo(0, 0); }
  async function confirmAction() {
    if (pending.current || !dialog || !['delete', 'demo'].includes(dialog.type)) return;
    pending.current = true; setBusy(true); setDialogError('');
    try {
      if (dialog.type === 'delete') {
        await api(`/transactions/${dialog.transaction.id}?revision=${dialog.transaction.revision}`, { method: 'DELETE' });
        saved('Transaksi dihapus. Saldo telah dihitung ulang.');
      } else {
        await api('/demo', { method: 'POST' }); changeMonth(todayMonth);
        saved('Data contoh ditambahkan ke buku kas.');
      }
    } catch (failure) {
      setDialogError((failure as Error).message);
      if (failure instanceof ApiError && [404, 409].includes(failure.status)) refresh();
    } finally { pending.current = false; setBusy(false); }
  }

  const filtersActive = Boolean(kind || query || day);
  const exportParams = new URLSearchParams({ month });
  if (kind) exportParams.set('kind', kind);
  if (query) exportParams.set('search', query);
  if (day) exportParams.set('day', day);
  const periodReady = data?.month === month;

  return <div className="app-shell">
    <a className="skip-link" href="#main">Langsung ke konten</a>
    <header className="site-header"><div className="header-inner">
      <a className="wordmark" href="/" aria-label="Laras beranda">laras<span>.</span></a>
      <span className="brand-caption">Buku kas<br />pribadi Anda.</span>
      <nav className="main-nav" aria-label="Navigasi utama">
        <button className={view === 'dashboard' ? 'active' : ''} aria-current={view === 'dashboard' ? 'page' : undefined} onClick={() => changeView('dashboard')}>Ringkasan</button>
        <button className={view === 'transactions' ? 'active' : ''} aria-current={view === 'transactions' ? 'page' : undefined} onClick={() => changeView('transactions')}>Transaksi</button>
      </nav>
      <div className="header-tools"><button className="icon-button" aria-label="Tentang Laras" onClick={() => open({ type: 'help' })}><CircleHelp size={19} strokeWidth={1.6} /></button><a className="backup-link" href="/api/backup" download><Download size={17} /><span>Cadangkan</span></a></div>
    </div></header>
    <main id="main">
      <div className="page-heading"><div><p className="page-context">Buku kas pribadi <span>/</span> {view === 'dashboard' ? 'Ringkasan' : 'Transaksi'}</p><h1>{view === 'dashboard' ? <>Keuangan <em>Anda.</em></> : <>Setiap <em>transaksi.</em></>}</h1></div>
        <button className="button primary new-transaction" disabled={!meta || unavailable} onClick={() => open({ type: 'transaction' })}><Plus size={19} />Catat transaksi<kbd>N</kbd></button>
      </div>
      <div className="period-toolbar"><div className="month-navigation">
        <button className="icon-button" aria-label="Bulan sebelumnya" disabled={month === '1970-01'} onClick={() => moveMonth(-1)}><ChevronLeft size={17} /></button>
        <label className="month-picker"><span>{monthName(month)}</span><input aria-label="Pilih bulan" type="month" min="1970-01" max={todayMonth} value={month} onChange={(event) => changeMonth(event.target.value)} /></label>
        <button className="icon-button" aria-label="Bulan berikutnya" disabled={month >= todayMonth} onClick={() => moveMonth(1)}><ChevronRight size={17} /></button>
        {month !== todayMonth && <button className="text-button this-month" onClick={() => changeMonth(todayMonth)}>Bulan ini</button>}
      </div><span className="period-note">IDR <span>·</span> Waktu Indonesia Barat</span></div>
      <div className="live-status" role="status">{loading && data && <><LoaderCircle size={13} className="spin" />Memperbarui catatan…</>}</div>
      {error && <div className="error-banner" role="alert"><div><strong>Catatan belum dapat dimuat.</strong><p>{error}</p></div><button className="button secondary" onClick={refresh}><RefreshCw size={16} />Coba lagi</button></div>}
      {!periodReady && loading && <div className="loading-state" role="status"><BookOpen size={30} strokeWidth={1.2} /><h2>Membuka buku kas…</h2><p>Menyiapkan saldo dan catatan bulan ini.</p></div>}
      {data && periodReady && <div className={`page-content ${loading ? 'is-updating' : ''}`} key={view} aria-busy={loading}>
        {view === 'dashboard' && <>
          <div className="overview-layout">
            <section className="balance-stage" aria-labelledby="balance-title">
              <div className="balance-heading"><h2 id="balance-title">Saldo saat ini</h2><button className="subtle-button" disabled={unavailable} onClick={() => open({ type: 'balance' })}><Pencil size={14} />Sesuaikan saldo</button></div>
              <div className={`hero-balance ${data.current_balance < 0 ? 'negative' : ''}`} aria-label={rupiah(data.current_balance)}><span aria-hidden="true" className="currency-prefix">Rp</span><span aria-hidden="true" className={String(Math.abs(data.current_balance)).length > 10 ? 'long-balance' : ''}>{new Intl.NumberFormat('id-ID').format(data.current_balance)}</span></div>
              <p className="balance-context"><span>Dari seluruh catatan Anda.</span><span>{data.total_count} transaksi tersimpan</span></p>
              <CashChart key={data.month} data={data} selectedDay={day} onSelect={selectDay} disabled={unavailable} />
            </section>
            <MonthStatement data={data} />
          </div>
          {data.total_count === 0 && <section className="welcome-banner"><BookOpen size={24} strokeWidth={1.4} /><div><h2>Mulai dari saldo yang Anda punya.</h2><p>Isi saldo awal, lalu catat pemasukan dan pengeluaran Anda.</p></div><div><button className="button secondary" disabled={unavailable} onClick={() => open({ type: 'balance' })}>Isi saldo awal</button><button className="text-button" disabled={unavailable} onClick={() => open({ type: 'demo' })}>Coba data contoh</button></div></section>}
        </>}
        {view === 'transactions' && <div className="transaction-view-summary"><span>{data.transaction_count} transaksi pada periode ini</span><span>Pemasukan <strong>{rupiah(data.income)}</strong></span><span>Pengeluaran <strong>{rupiah(data.expense)}</strong></span></div>}
        <div className={view === 'dashboard' ? 'records-layout' : 'records-layout full-ledger'}>
          <Ledger ledger={ledger} month={month} kind={kind} search={search} day={day} page={page} disabled={unavailable} filtersActive={filtersActive} exportQuery={exportParams.toString()} searchRef={searchRef} fullView={view === 'transactions'}
            onSearch={setSearch} onKind={(value) => { setKind(value); setPage(1); }} onDay={(value) => { setDay(value); setPage(1); }} onPage={setPage} onReset={resetFilters} onNew={() => open({ type: 'transaction' })} onOpen={(transaction) => open({ type: 'detail', transaction })} />
          {view === 'dashboard' && <ExpenseBreakdown data={data} />}
        </div>
      </div>}
      <footer className="site-footer"><div><a className="footer-wordmark" href="/">laras.</a><span>Ruang untuk lebih tertata.</span></div><span>Lokal di perangkat Anda.<span className="footer-divider">/</span>Tanpa sinkronisasi cloud.</span></footer>
    </main>
    {toast && <div className="toast" role="status"><Check size={18} /><span>{toast}</span><button className="icon-button" aria-label="Tutup notifikasi" onClick={() => setToast('')}><X size={16} /></button></div>}
    {dialog?.type === 'detail' && <TransactionDetails transaction={dialog.transaction} onClose={() => setDialog(null)} onEdit={() => open({ type: 'transaction', transaction: dialog.transaction })} onDelete={() => open({ type: 'delete', transaction: dialog.transaction })} disabled={unavailable} />}
    {dialog?.type === 'transaction' && meta && <TransactionForm meta={meta} transaction={dialog.transaction} onClose={() => setDialog(null)} onSaved={saved} onRefresh={refresh} />}
    {dialog?.type === 'balance' && data && meta && <BalanceForm balance={data.current_balance} limit={meta.amount_limit} onClose={() => setDialog(null)} onSaved={saved} onRefresh={refresh} />}
    {(dialog?.type === 'delete' || dialog?.type === 'demo') && <Modal title={dialog.type === 'delete' ? 'Hapus catatan ini?' : 'Coba buku kas contoh?'} onClose={() => setDialog(null)} busy={busy}>
      <div className="confirm-content">{dialog.type === 'delete' ? <><p><strong>{dialog.transaction.title}</strong> · {rupiah(dialog.transaction.amount)}</p><p>Transaksi dihapus permanen. Saldo dan laporan bulan terkait akan dihitung ulang. Cadangkan data jika diperlukan.</p></> : <><p>Saldo awal, gaji, dan beberapa pengeluaran contoh akan ditambahkan ke buku kas kosong Anda.</p><p><strong>Ini data contoh, bukan uang sungguhan.</strong> Catatan contoh bisa diubah atau dihapus. Gunakan database terpisah untuk mencoba tanpa mencampur data pribadi.</p></>}</div>
      {dialogError && <div className="form-error" role="alert">{dialogError}</div>}
      <div className="modal-footer"><button className="button secondary" disabled={busy} onClick={() => setDialog(null)}>Batal</button><button className={`button ${dialog.type === 'delete' ? 'danger' : 'primary'}`} disabled={busy} onClick={confirmAction}>{busy && <LoaderCircle size={16} className="spin" />}{dialog.type === 'delete' ? 'Hapus transaksi' : 'Tambahkan data contoh'}</button></div>
    </Modal>}
    {dialog?.type === 'help' && <Modal title="Tentang buku kas Anda." subtitle="Laras mencatat uang Anda dalam Rupiah." onClose={() => setDialog(null)}>
      <div className="help-content"><h3>Saldo berjalan, bulan berganti.</h3><p>Saldo saat ini berasal dari seluruh pemasukan, pengeluaran, dan penyesuaian. Saldo awal bulan berasal dari transaksi sebelum periode tersebut. Mengubah catatan lama juga memperbarui laporan bulan berikutnya.</p><h3>Catatan yang bisa ditelusuri.</h3><p>Pilih transaksi untuk membuka detail, mengubah, atau menghapusnya. Pilih titik di grafik untuk menyaring transaksi pada tanggal itu. Waktu input dan laporan menggunakan WIB, sampai detik.</p><h3>Simpan salinan Anda.</h3><p>Cadangkan mengunduh seluruh buku kas sebagai SQLite. Ekspor CSV mengikuti periode dan filter yang sedang aktif. Data tersimpan lokal tanpa sinkronisasi cloud. Panduan pemulihan ada di README proyek.</p><div className="shortcut-guide"><span><kbd>N</kbd>Catat transaksi</span><span><kbd>/</kbd>Cari transaksi</span><span><kbd>Esc</kbd>Tutup panel</span></div></div>
      <div className="modal-footer"><button className="button primary" onClick={() => setDialog(null)}>Mengerti</button></div>
    </Modal>}
  </div>;
}
