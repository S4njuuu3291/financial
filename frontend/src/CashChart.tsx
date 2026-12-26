import { useId, useState, type PointerEvent } from 'react';
import { ArrowDownLeft } from 'lucide-react';
import { dateLabel, rupiah } from './api';
import type { Dashboard } from './types';

function compact(value: number) {
  const absolute = Math.abs(value);
  return `${value < 0 ? '−' : ''}${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 }).format(
    absolute >= 1_000_000 ? absolute / 1_000_000 : absolute >= 1_000 ? absolute / 1_000 : absolute,
  )}${absolute >= 1_000_000 ? ' jt' : absolute >= 1_000 ? ' rb' : ''}`;
}

export default function CashChart({ data, selectedDay, onSelect, disabled = false }: {
  data: Dashboard; selectedDay: string; onSelect: (day: string) => void; disabled?: boolean;
}) {
  const [mode, setMode] = useState<'balance' | 'expense'>('balance');
  const [inspected, setInspected] = useState<number | null>(null);
  const descriptionId = useId();
  const fillId = useId();
  const visible = data.daily.filter((entry) => data.month !== data.today.slice(0, 7) || entry.day <= data.today);
  const selectedIndex = visible.findIndex((entry) => entry.day === selectedDay);
  const activeIndex = Math.min(visible.length - 1, inspected ?? (selectedIndex >= 0 ? selectedIndex : visible.length - 1));
  const active = visible[activeIndex];
  const hasData = mode === 'expense' ? data.expense > 0 : data.total_count > 0;
  const values = visible.map((entry) => entry[mode]);
  const lower = Math.min(0, ...values);
  const upper = Math.max(1, ...values);
  const spread = upper - lower;
  const width = 800;
  const height = 230;
  const x = (index: number) => 12 + (visible.length > 1 ? index / (visible.length - 1) : .5) * (width - 24);
  const y = (value: number) => 18 + (height - 36) * (1 - (value - lower) / spread);
  const points = visible.map((entry, index) => `${x(index)},${y(entry[mode])}`).join(' ');
  const baseline = y(0);
  const highlighted = inspected !== null || selectedIndex >= 0;
  const dayLabel = (day: string) => dateLabel(`${day}T00:00:00+07:00`, { day: 'numeric', month: 'short' });
  function indexAt(clientX: number, element: HTMLElement) {
    const rect = element.getBoundingClientRect();
    const fraction = Math.max(0, Math.min(1, ((clientX - rect.left) / rect.width * width - 12) / (width - 24)));
    return Math.round(fraction * (visible.length - 1));
  }
  function inspect(event: PointerEvent<HTMLButtonElement>) { setInspected(indexAt(event.clientX, event.currentTarget)); }

  return <section className="cash-chart-section" aria-labelledby="chart-title">
    <div className="chart-heading"><h2 id="chart-title">Pergerakan uang</h2><div className="chart-modes" aria-label="Tampilan grafik">
      <button aria-pressed={mode === 'balance'} className={mode === 'balance' ? 'active' : ''} onClick={() => setMode('balance')}>Saldo</button>
      <button aria-pressed={mode === 'expense'} className={mode === 'expense' ? 'active' : ''} onClick={() => setMode('expense')}>Pengeluaran</button>
    </div></div>
    <div className="chart-reading"><span>{active && highlighted ? `${dayLabel(active.day)} · ${active.count} transaksi` : mode === 'balance' ? 'Saldo akhir periode' : 'Total pengeluaran periode ini'}</span><strong>{rupiah(active && highlighted ? active[mode] : mode === 'balance' ? data.closing_balance : data.expense)}</strong></div>
    {hasData && visible.length ? <>
      <div className="chart-canvas"><div className="chart-y-axis" aria-hidden="true"><span>{compact(upper)}</span><span>{compact(lower + spread / 2)}</span><span>{compact(lower)}</span></div>
        <button className="chart-plot" disabled={disabled} aria-label={active ? `Lihat transaksi ${dayLabel(active.day)}, ${rupiah(active[mode])}` : 'Grafik harian'} aria-describedby={descriptionId}
          onPointerMove={inspect} onPointerDown={inspect} onPointerLeave={() => setInspected(null)}
          onFocus={() => setInspected(activeIndex)} onBlur={() => setInspected(null)}
          onKeyDown={(event) => {
            if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
              event.preventDefault(); setInspected(Math.max(0, Math.min(visible.length - 1, activeIndex + (event.key === 'ArrowLeft' ? -1 : 1))));
            }
          }}
          onClick={(event) => { const index = event.detail > 0 ? indexAt(event.clientX, event.currentTarget) : activeIndex; if (visible[index]) onSelect(visible[index].day); }}>
          <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" aria-hidden="true">
            <defs><linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--accent)" stopOpacity=".14" /><stop offset="100%" stopColor="var(--accent)" stopOpacity="0" /></linearGradient></defs>
            {[lower, lower + spread / 2, upper].map((value, index) => <line key={index} x1="0" x2={width} y1={y(value)} y2={y(value)} className="chart-rule" vectorEffect="non-scaling-stroke" />)}
            {mode === 'balance' && <><polygon points={`${x(0)},${baseline} ${points} ${x(visible.length - 1)},${baseline}`} fill={`url(#${fillId})`} /><polyline points={points} fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" /></>}
            {mode === 'expense' && visible.map((entry, index) => <rect key={entry.day} x={x(index) - Math.min(10, width / visible.length / 4)} y={y(entry.expense)} width={Math.min(20, width / visible.length / 2)} height={Math.max(0, baseline - y(entry.expense))} rx="2" fill="var(--accent)" opacity={highlighted && activeIndex !== index ? .5 : 1} />)}
            {highlighted && active && <line x1={x(activeIndex)} x2={x(activeIndex)} y1="5" y2={height} stroke="var(--muted)" strokeDasharray="3 5" vectorEffect="non-scaling-stroke" />}
          </svg>
          {mode === 'balance' && active && <span className={`chart-point ${highlighted ? 'highlighted' : ''}`} style={{ left: `${x(activeIndex) / width * 100}%`, top: `${y(active.balance) / height * 100}%` }} />}
        </button>
      </div>
      <div className="chart-x-axis" aria-hidden="true"><span>{dayLabel(visible[0].day)}</span>{visible.length > 6 && <span>{dayLabel(visible[Math.floor(visible.length / 2)].day)}</span>}<span>{visible.length > 1 ? dayLabel(visible[visible.length - 1].day) : ''}</span></div>
      <p id={descriptionId} className="chart-instruction">Pilih titik untuk melihat transaksi.<span>Gunakan tombol panah saat grafik terfokus.</span></p>
    </> : <div className="chart-empty"><ArrowDownLeft size={26} strokeWidth={1.3} /><p>{mode === 'expense' ? 'Belum ada pengeluaran pada periode ini.' : 'Grafik dimulai dari catatan pertama Anda.'}</p><span>Catat transaksi untuk melihat pergerakannya di sini.</span></div>}
  </section>;
}
