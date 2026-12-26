import { useEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';

export default function Modal({ title, subtitle, children, onClose, busy = false, variant = 'dialog' }: {
  title: string; subtitle?: string; children: ReactNode; onClose: () => void; busy?: boolean;
  variant?: 'dialog' | 'sheet';
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);
  return <dialog ref={dialog} className={`modal ${variant === 'sheet' ? 'modal-sheet' : ''}`} aria-labelledby="modal-title"
    onCancel={(event) => { event.preventDefault(); if (!busy) onClose(); }}
    onClick={(event) => {
      const bounds = event.currentTarget.getBoundingClientRect();
      const outside = event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom;
      if (event.target === event.currentTarget && outside && !busy) onClose();
    }}>
    <div className="modal-heading">
      <div><h2 id="modal-title">{title}</h2>
        {subtitle && <p className="muted">{subtitle}</p>}</div>
      <button type="button" className="icon-button" aria-label="Tutup dialog" onClick={onClose} disabled={busy}><X size={20} /></button>
    </div>
    {children}
  </dialog>;
}
