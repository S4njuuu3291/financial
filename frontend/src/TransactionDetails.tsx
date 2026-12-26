import { ArrowDownLeft, ArrowUpRight, Equal, Pencil, Trash2 } from 'lucide-react';
import { dateLabel, kindLabels, rupiah } from './api';
import Modal from './Modal';
import type { Transaction } from './types';

export default function TransactionDetails({ transaction, onClose, onEdit, onDelete, disabled }: {
  transaction: Transaction; onClose: () => void; onEdit: () => void; onDelete: () => void; disabled: boolean;
}) {
  const Icon = transaction.kind === 'income' ? ArrowDownLeft : transaction.kind === 'expense' ? ArrowUpRight : Equal;
  return <Modal title="Detail transaksi" subtitle="Satu catatan dalam buku kas Anda." onClose={onClose} variant="sheet">
    <div className="transaction-detail">
      <span className={`detail-symbol ${transaction.kind}`}><Icon size={28} strokeWidth={1.4} /></span>
      <p>{kindLabels[transaction.kind]}</p>
      <h3>{transaction.title}</h3>
      <strong className="detail-amount">{transaction.signed_amount > 0 ? '+' : '−'}{rupiah(Math.abs(transaction.signed_amount))}</strong>
      <dl><div><dt>Kategori</dt><dd>{transaction.category}</dd></div><div><dt>Tanggal</dt><dd>{dateLabel(transaction.occurred_at, { day: 'numeric', month: 'long', year: 'numeric' })}</dd></div><div><dt>Waktu</dt><dd>{dateLabel(transaction.occurred_at, { hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).replaceAll('.', ':')} WIB</dd></div></dl>
      <div className="detail-note"><h4>Catatan</h4><p>{transaction.note || 'Tidak ada catatan tambahan.'}</p></div>
    </div>
    <div className="modal-footer detail-actions"><button className="button danger-outline" disabled={disabled} onClick={onDelete}><Trash2 size={16} />Hapus</button><button className="button primary" disabled={disabled} onClick={onEdit}><Pencil size={16} />Ubah transaksi</button></div>
  </Modal>;
}
