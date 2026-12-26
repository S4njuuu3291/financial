import { useRef, useState, type FormEvent } from 'react';
import { ArrowDownLeft, ArrowUpRight, Equal, LoaderCircle } from 'lucide-react';
import { api, ApiError, kindLabels, localTimestamp, rupiah } from './api';
import Modal from './Modal';
import type { Kind, Meta, Transaction } from './types';

export default function TransactionForm({ meta, transaction, onClose, onSaved, onRefresh }: {
  meta: Meta; transaction?: Transaction; onClose: () => void;
  onSaved: (message: string) => void; onRefresh: () => void;
}) {
  const [kind, setKind] = useState<Kind>(transaction?.kind || 'expense');
  const [amount, setAmount] = useState(transaction ? String(transaction.amount) : '');
  const [title, setTitle] = useState(transaction?.title || '');
  const [category, setCategory] = useState(transaction?.category || meta.categories.expense[0]);
  const [timestamp, setTimestamp] = useState(localTimestamp(transaction?.occurred_at));
  const [note, setNote] = useState(transaction?.note || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [conflict, setConflict] = useState(false);
  const pending = useRef(false);
  const retry = useRef({ body: '', id: crypto.randomUUID() });
  const [initial] = useState(JSON.stringify({ kind, amount, title, category, timestamp, note }));
  const close = () => {
    const dirty = initial !== JSON.stringify({ kind, amount, title, category, timestamp, note });
    if (!dirty || window.confirm('Perubahan belum disimpan. Tutup formulir?')) onClose();
  };

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (pending.current || conflict) return;
    setError('');
    if (!/^-?\d+$/.test(amount) || !Number.isSafeInteger(Number(amount)) || Number(amount) === 0
      || Math.abs(Number(amount)) > meta.amount_limit || (kind !== 'adjustment' && Number(amount) < 0)) {
      setError('Isi nominal Rupiah bulat, bukan nol, maksimal Rp999.999.999.999.');
      return;
    }
    if (!title.trim()) { setError('Nama transaksi wajib diisi.'); return; }
    const occurredAt = new Date(`${timestamp}+07:00`);
    if (!timestamp || Number.isNaN(occurredAt.getTime()) || occurredAt.getTime() > Date.now()) {
      setError('Waktu transaksi wajib valid dan tidak boleh di masa depan.'); return;
    }
    const payload = { kind, amount: Number(amount), title: title.trim(), category,
      note: note.trim(), occurred_at: occurredAt.toISOString().replace('.000Z', 'Z') };
    const body = JSON.stringify(payload);
    if (retry.current.body !== body) retry.current = { body, id: crypto.randomUUID() };
    pending.current = true;
    setBusy(true);
    try {
      await api(transaction ? `/transactions/${transaction.id}` : '/transactions', {
        method: transaction ? 'PUT' : 'POST',
        body: JSON.stringify({ ...payload, ...(transaction ? { revision: transaction.revision }
          : { request_id: retry.current.id }) }),
      });
      onSaved(transaction ? 'Perubahan transaksi disimpan.' : 'Transaksi berhasil dicatat.');
    } catch (failure) {
      setError((failure as Error).message);
      if (failure instanceof ApiError && [404, 409].includes(failure.status)) setConflict(true);
    } finally { pending.current = false; setBusy(false); }
  }

  return <Modal title={transaction ? 'Ubah transaksi' : 'Catat transaksi'}
    subtitle="Isi nominal dan detail transaksi dalam Rupiah." onClose={close} busy={busy} variant="sheet">
    <form onSubmit={submit}>
      <fieldset disabled={busy || conflict} className="form-fields">
        <legend className="sr-only">Detail transaksi</legend>
        <div className="kind-picker">{(['expense', 'income', 'adjustment'] as Kind[]).map((value) => {
          const Icon = value === 'expense' ? ArrowUpRight : value === 'income' ? ArrowDownLeft : Equal;
          return <button key={value} type="button" className={kind === value ? `selected ${value}` : ''}
            aria-pressed={kind === value} onClick={() => { setKind(value); setCategory(meta.categories[value][0]); }}>
            <Icon size={16} />{kindLabels[value]}</button>;
        })}</div>
        <label>Nominal <span>Rupiah, tanpa desimal</span>
          <div className="amount-input"><span>Rp</span><input autoFocus required name="amount" aria-label="Nominal Rupiah"
            inputMode={kind === 'adjustment' ? 'text' : 'numeric'} placeholder="0" value={amount}
            onChange={(event) => setAmount(event.target.value.replace(/[^\d-]/g, ''))} maxLength={14} /></div>
        </label>
        {amount && Number.isFinite(Number(amount)) && <p className="field-hint">{rupiah(Number(amount))}{kind === 'adjustment' && ' · negatif untuk mengurangi saldo'}</p>}
        <label>Nama transaksi<input required name="title" placeholder="Misalnya, makan siang di warung" maxLength={100} value={title} onChange={(event) => setTitle(event.target.value)} /></label>
        <div className="form-grid">
          <label>Kategori<select value={category} onChange={(event) => setCategory(event.target.value)}>
            {meta.categories[kind].map((value) => <option key={value}>{value}</option>)}</select></label>
          <label>Waktu transaksi <span>WIB</span><input aria-label="Waktu transaksi WIB" type="datetime-local" step="1" required
            min="1970-01-01T07:00:00" max={localTimestamp()} value={timestamp}
            onChange={(event) => setTimestamp(event.target.value)} /></label>
        </div>
        <label>Catatan <span>opsional</span><textarea rows={3} maxLength={1000} placeholder="Detail tambahan untuk transaksi ini" value={note} onChange={(event) => setNote(event.target.value)} /></label>
      </fieldset>
      {error && <div className="form-error" role="alert">{error}{conflict && <button type="button" onClick={() => { onRefresh(); onClose(); }}>Tutup & muat ulang</button>}</div>}
      <div className="modal-footer"><button type="button" className="button secondary" onClick={close} disabled={busy}>Batal</button>
        <button className="button primary" disabled={busy || conflict}>{busy && <LoaderCircle size={16} className="spin" />}{busy ? 'Menyimpan…' : 'Simpan transaksi'}</button></div>
    </form>
  </Modal>;
}
