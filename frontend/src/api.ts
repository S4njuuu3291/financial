export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      ...options,
      signal: options.signal
        ? AbortSignal.any([options.signal, AbortSignal.timeout(15_000)])
        : AbortSignal.timeout(15_000),
      headers: { 'Content-Type': 'application/json', ...options.headers },
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    if (error instanceof DOMException && error.name === 'TimeoutError') {
      throw new ApiError('Server terlalu lama merespons. Coba lagi. Jika sedang menyimpan, ulangi tanpa mengubah formulir; transaksi baru tidak akan digandakan.', 0);
    }
    throw new ApiError('Tidak terhubung ke server. Pastikan Laras berjalan, lalu coba lagi.', 0);
  }
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    const details = body.errors?.map((entry: { field: string; message: string }) =>
      `${entry.field}: ${entry.message}`).join(' · ');
    throw new ApiError(details || body.detail || 'Permintaan gagal. Silakan coba lagi.', response.status);
  }
  return response.status === 204 ? undefined as T : response.json();
}

export const rupiah = (value: number) => new Intl.NumberFormat('id-ID', {
  style: 'currency', currency: 'IDR', maximumFractionDigits: 0,
}).format(value);

export const monthName = (value: string) => new Intl.DateTimeFormat('id-ID', {
  month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta',
}).format(new Date(`${value}-01T00:00:00+07:00`));

export const localTimestamp = (value = new Date().toISOString()) => {
  const instant = new Date(value);
  return new Date(instant.getTime() + 7 * 60 * 60 * 1000).toISOString().slice(0, 19);
};

export const dateLabel = (value: string, options: Intl.DateTimeFormatOptions = {}) =>
  new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', ...options }).format(new Date(value));

export const kindLabels = { income: 'Pemasukan', expense: 'Pengeluaran', adjustment: 'Penyesuaian' };
