import { useRef, useState, type FormEvent } from 'react';
import { ArrowRight, LoaderCircle } from 'lucide-react';
import { api, ApiError, rupiah } from './api';
import Modal from './Modal';

export default function BalanceForm({ balance, limit, onClose, onSaved, onRefresh }: {
  balance: number; limit: number; onClose: () => void;
  onSaved: (message: string) => void; onRefresh: () => void;
}) {
  const [expected] = useState(balance);
  const [amount, setAmount] = useState(String(balance));
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [conflict, setConflict] = useState(false);
  const pending = useRef(false);
  const retry = useRef({ body: '', id: crypto.randomUUID() });

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (pending.current || conflict) return;
    setError('');
    if (!/^-?\d+$/.test(amount) || !Number.isSafeInteger(Number(amount)) || Math.abs(Number(amount)) > limit) {
      setError('Isi saldo berupa Rupiah bulat, maksimal ±Rp999.999.999.999.'); return;
    }
    if (Number(amount) === expected) { setError('Saldo baru masih sama dengan saldo saat ini.'); return; }
    const payload = { target_balance: Number(amount), expected_balance: expected, note: note.trim() };
    const body = JSON.stringify(payload);
    if (retry.current.body !== body) retry.current = { body, id: crypto.randomUUID() };
    pending.current = true;
    setBusy(true);
    try {
      await api('/balance', { method: 'POST', body: JSON.stringify({ ...payload, request_id: retry.current.id }) });
      onSaved('Saldo disesuaikan. Riwayat koreksi tersimpan.');
    } catch (failure) {
      setError((failure as Error).message);
      if (failure instanceof ApiError && failure.status === 409) setConflict(true);
    } finally { pending.current = false; setBusy(false); }
  }

  return <Modal title="Sesuaikan saldo" subtitle="Samakan catatan dengan uang yang benar-benar Anda miliki." onClose={onClose} busy={busy} variant="sheet">
    <form onSubmit={submit}>
      <fieldset className="form-fields" disabled={busy || conflict}>
        <legend className="sr-only">Penyesuaian saldo</legend>
        <div className="info-box">Saldo sekarang <strong>{rupiah(expected)}</strong><p>Selisihnya dicatat sebagai penyesuaian pada waktu saat ini. Transaksi lama tetap utuh.</p></div>
        <label>Saldo sebenarnya <span>Rupiah</span><div className="amount-input"><span>Rp</span>
          <input autoFocus aria-label="Saldo sebenarnya" required inputMode="text" value={amount} maxLength={14}
            onChange={(event) => setAmount(event.target.value.replace(/[^\d-]/g, ''))} /></div></label>
        {amount && Number.isSafeInteger(Number(amount)) && <div className="balance-preview">{rupiah(expected)}<ArrowRight size={16} />{rupiah(Number(amount))}</div>}
        <label>Alasan penyesuaian <span>opsional</span><textarea rows={3} value={note} maxLength={1000} placeholder="Misalnya, saldo awal tabungan" onChange={(event) => setNote(event.target.value)} /></label>
      </fieldset>
      {error && <div role="alert" className="form-error">{error}{conflict && <button type="button" onClick={() => { onRefresh(); onClose(); }}>Tutup & muat ulang</button>}</div>}
      <div className="modal-footer"><button type="button" className="button secondary" disabled={busy} onClick={onClose}>Batal</button>
        <button className="button primary" disabled={busy || conflict}>{busy && <LoaderCircle size={16} className="spin" />}Simpan saldo</button></div>
    </form>
  </Modal>;
}
