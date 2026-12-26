"""Local personal ledger API and production React frontend."""
import calendar
import csv
import hashlib
import io
import json
import os
import re
import sqlite3
import statistics
from contextlib import asynccontextmanager, closing
from datetime import datetime, timedelta, timezone
from pathlib import Path
from tempfile import TemporaryDirectory
from uuid import UUID, uuid4
from zoneinfo import ZoneInfo

from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, JSONResponse, Response
from fastapi.staticfiles import StaticFiles

from .db import connection, initialize
from .models import BalanceInput, CATEGORIES, LIMIT, TransactionCreate, TransactionUpdate

ROOT = Path(__file__).resolve().parent.parent
WIB = ZoneInfo('Asia/Jakarta')
SIGNED = "CASE WHEN kind = 'expense' THEN -amount ELSE amount END"


def now():
    return datetime.now(timezone.utc).replace(microsecond=0)


def stamp(value):
    return value.astimezone(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')


def bounds(month):
    if not re.fullmatch(r'\d{4}-(0[1-9]|1[0-2])', month) or not 1970 <= int(month[:4]) <= 2100:
        raise HTTPException(422, 'Bulan harus berformat YYYY-MM, tahun 1970–2100.')
    year, number = map(int, month.split('-'))
    start = datetime(year, number, 1, tzinfo=WIB)
    end = datetime(year + (number == 12), number % 12 + 1, 1, tzinfo=WIB)
    return start, end


def balance(db, before=None):
    where, args = (' WHERE occurred_at < ?', [before]) if before else ('', [])
    return db.execute(f'SELECT COALESCE(SUM({SIGNED}), 0) FROM transactions{where}', args).fetchone()[0]


def serialize(row):
    result = dict(row)
    result['signed_amount'] = -result['amount'] if result['kind'] == 'expense' else result['amount']
    return result


def insert(db, values):
    timestamp = stamp(now())
    record = dict(id=str(uuid4()), kind=values['kind'], amount=values['amount'],
                  title=values['title'], category=values['category'], note=values.get('note', ''),
                  occurred_at=stamp(values['occurred_at']), created_at=timestamp,
                  updated_at=timestamp, revision=1)
    db.execute('INSERT INTO transactions VALUES (:id,:kind,:amount,:title,:category,:note,'
               ':occurred_at,:created_at,:updated_at,:revision)', record)
    return serialize(record)


def replay(db, payload):
    raw = payload.model_dump(mode='json')
    digest = hashlib.sha256(json.dumps(raw, sort_keys=True).encode()).hexdigest()
    old = db.execute('SELECT * FROM requests WHERE request_id = ?', [str(payload.request_id)]).fetchone()
    if old:
        if old['payload_hash'] != digest:
            raise HTTPException(409, 'Permintaan ini pernah digunakan dengan isi berbeda.')
        return digest, json.loads(old['response'])
    return digest, None


def remember(db, payload, digest, result):
    db.execute('INSERT INTO requests VALUES (?, ?, ?)',
               [str(payload.request_id), digest, json.dumps(result)])


def create_app(db_path=None, static_dir=None):
    path = str(db_path or os.environ.get('LARAS_DB', ROOT / 'data' / 'laras.sqlite3'))
    dist = Path(static_dir or ROOT / 'frontend' / 'dist')

    @asynccontextmanager
    async def lifespan(app):
        initialize(path)
        yield

    app = FastAPI(title='Laras — Buku kas pribadi', version='1.0.0', lifespan=lifespan)
    app.state.db_path = path

    @app.middleware('http')
    async def local_only(request: Request, call_next):
        # Reject DNS rebinding and cross-origin writes to this unauthenticated local service.
        host = request.url.hostname
        if host not in ('127.0.0.1', 'localhost', '::1', 'testserver'):
            return JSONResponse({'detail': 'Aplikasi hanya dapat diakses melalui localhost.'}, 403)
        if request.method in ('POST', 'PUT', 'DELETE', 'PATCH'):
            if request.headers.get('sec-fetch-site') == 'cross-site':
                return JSONResponse({'detail': 'Asal permintaan tidak diizinkan.'}, 403)
            origin = request.headers.get('origin')
            if origin and origin != f'{request.url.scheme}://{request.headers.get("host")}':
                # Vite dev proxy retains browser Origin on port 5173.
                allowed_dev = (os.environ.get('LARAS_DEV') == '1'
                               and origin in ('http://127.0.0.1:5173', 'http://localhost:5173'))
                if not allowed_dev:
                    return JSONResponse({'detail': 'Asal permintaan tidak diizinkan.'}, 403)
        response = await call_next(request)
        response.headers['X-Content-Type-Options'] = 'nosniff'
        if request.url.path.startswith('/api/'):
            response.headers['Cache-Control'] = 'no-store'
        return response

    @app.exception_handler(RequestValidationError)
    async def validation_error(request, exc):
        errors = []
        for error in exc.errors():
            errors.append({'field': '.'.join(map(str, error['loc'][1:])), 'message': error['msg']})
        return JSONResponse(status_code=422, content={'detail': 'Data belum valid.', 'errors': errors})

    @app.exception_handler(sqlite3.OperationalError)
    async def database_error(request, exc):
        # Do not expose database paths. A failed write is rolled back by connection().
        return JSONResponse({'detail': 'Database belum dapat diakses. Coba lagi sesaat.'}, 503)

    @app.get('/api/health')
    def health():
        with connection(path) as db:
            db.execute('SELECT 1').fetchone()
        return {'status': 'ok', 'timezone': 'Asia/Jakarta', 'currency': 'IDR'}

    @app.get('/api/meta')
    def meta():
        return {'categories': CATEGORIES, 'now': stamp(now()), 'timezone': 'Asia/Jakarta',
                'currency': 'IDR', 'amount_limit': LIMIT}

    @app.get('/api/dashboard')
    def dashboard(month: str = Query(...)):
        start, end = bounds(month)
        lo, hi = stamp(start), stamp(end)
        with connection(path) as db:
            opening = balance(db, lo)
            current = balance(db)
            totals = {row['kind']: row['total'] for row in db.execute(
                'SELECT kind, SUM(amount) total FROM transactions WHERE occurred_at >= ? '
                'AND occurred_at < ? GROUP BY kind', [lo, hi])}
            rows = db.execute(
                "SELECT substr(datetime(occurred_at, '+7 hours'), 1, 10) day, "
                "SUM(CASE WHEN kind='income' THEN amount ELSE 0 END) income, "
                "SUM(CASE WHEN kind='expense' THEN amount ELSE 0 END) expense, "
                "SUM(CASE WHEN kind='adjustment' THEN amount ELSE 0 END) adjustment, COUNT(*) count "
                'FROM transactions WHERE occurred_at >= ? AND occurred_at < ? GROUP BY day', [lo, hi]
            ).fetchall()
            categories = [dict(row) for row in db.execute(
                "SELECT category, SUM(amount) amount, COUNT(*) count FROM transactions "
                "WHERE kind='expense' AND occurred_at >= ? AND occurred_at < ? "
                'GROUP BY category ORDER BY amount DESC, category', [lo, hi])]
            total_count = db.execute('SELECT COUNT(*) FROM transactions').fetchone()[0]
            first = db.execute('SELECT MIN(occurred_at) FROM transactions').fetchone()[0]
        by_day = {row['day']: dict(row) for row in rows}
        daily, running = [], opening
        for day in range(1, calendar.monthrange(start.year, start.month)[1] + 1):
            key = f'{month}-{day:02d}'
            item = by_day.get(key, dict(day=key, income=0, expense=0, adjustment=0, count=0))
            running += item['income'] - item['expense'] + item['adjustment']
            item['balance'] = running
            daily.append(item)
        today = now().astimezone(WIB)
        elapsed = min(len(daily), today.day) if today.strftime('%Y-%m') == month else len(daily)
        return dict(month=month, current_balance=current, opening_balance=opening,
                    closing_balance=running, income=totals.get('income', 0),
                    expense=totals.get('expense', 0), adjustment=totals.get('adjustment', 0),
                    transaction_count=sum(d['count'] for d in daily), total_count=total_count,
                    daily_average=round(totals.get('expense', 0) / elapsed),
                    daily_median=round(statistics.median(d['expense'] for d in daily[:elapsed])),
                    categories=categories, daily=daily, first_transaction=first,
                    today=today.strftime('%Y-%m-%d'))

    def filtered(month, kind, search, day):
        lo, hi = bounds(month)
        clauses, args = ['occurred_at >= ?', 'occurred_at < ?'], [stamp(lo), stamp(hi)]
        if kind:
            if kind not in CATEGORIES:
                raise HTTPException(422, 'Jenis transaksi tidak valid.')
            clauses.append('kind = ?')
            args.append(kind)
        if search:
            clauses.append('(instr(lower(title), lower(?)) > 0 OR instr(lower(note), lower(?)) > 0 '
                           'OR instr(lower(category), lower(?)) > 0)')
            args.extend([search] * 3)
        if day:
            try:
                date = datetime.strptime(day, '%Y-%m-%d').replace(tzinfo=WIB)
            except ValueError:
                raise HTTPException(422, 'Tanggal tidak valid.')
            if date.strftime('%Y-%m-%d') != day or not day.startswith(month + '-'):
                raise HTTPException(422, 'Tanggal harus berada dalam bulan terpilih.')
            clauses.extend(['occurred_at >= ?', 'occurred_at < ?'])
            args.extend([stamp(date), stamp(date + timedelta(days=1))])
        return ' AND '.join(clauses), args

    @app.get('/api/transactions')
    def transactions(month: str, kind: str | None = None, search: str = Query('', max_length=100),
                     day: str | None = None, page: int = Query(1, ge=1),
                     page_size: int = Query(20, ge=1, le=100)):
        where, args = filtered(month, kind, search, day)
        with connection(path) as db:
            count = db.execute(f'SELECT COUNT(*) FROM transactions WHERE {where}', args).fetchone()[0]
            rows = db.execute(f'SELECT * FROM transactions WHERE {where} '
                              'ORDER BY occurred_at DESC, created_at DESC, id DESC LIMIT ? OFFSET ?',
                              args + [page_size, (page - 1) * page_size]).fetchall()
        return {'items': [serialize(row) for row in rows], 'total': count,
                'page': page, 'page_size': page_size}

    @app.post('/api/transactions', status_code=201)
    def add_transaction(payload: TransactionCreate):
        with connection(path, write=True) as db:
            digest, old = replay(db, payload)
            if old is not None:
                return old
            result = insert(db, payload.model_dump())
            remember(db, payload, digest, result)
        return result

    @app.put('/api/transactions/{transaction_id}')
    def edit_transaction(transaction_id: UUID, payload: TransactionUpdate):
        with connection(path, write=True) as db:
            old = db.execute('SELECT * FROM transactions WHERE id = ?', [str(transaction_id)]).fetchone()
            if not old:
                raise HTTPException(404, 'Transaksi sudah dihapus atau tidak ditemukan.')
            if old['revision'] != payload.revision:
                raise HTTPException(409, 'Transaksi telah berubah. Tutup formulir dan muat ulang data.')
            values = payload.model_dump()
            values.update(id=str(transaction_id), occurred_at=stamp(payload.occurred_at),
                          updated_at=stamp(now()))
            db.execute('UPDATE transactions SET kind=:kind, amount=:amount, title=:title, '
                       'category=:category, note=:note, occurred_at=:occurred_at, '
                       'updated_at=:updated_at, revision=revision+1 WHERE id=:id', values)
            return serialize(db.execute('SELECT * FROM transactions WHERE id=?', [str(transaction_id)]).fetchone())

    @app.delete('/api/transactions/{transaction_id}', status_code=204)
    def delete_transaction(transaction_id: UUID, revision: int = Query(..., ge=1)):
        with connection(path, write=True) as db:
            old = db.execute('SELECT revision FROM transactions WHERE id=?', [str(transaction_id)]).fetchone()
            if not old:
                raise HTTPException(404, 'Transaksi sudah dihapus atau tidak ditemukan.')
            if old['revision'] != revision:
                raise HTTPException(409, 'Transaksi telah berubah. Muat ulang data sebelum menghapus.')
            db.execute('DELETE FROM transactions WHERE id=?', [str(transaction_id)])
        return Response(status_code=204)

    @app.post('/api/balance', status_code=201)
    def set_balance(payload: BalanceInput):
        with connection(path, write=True) as db:
            digest, old = replay(db, payload)
            if old is not None:
                return old
            current = balance(db)
            if current != payload.expected_balance:
                raise HTTPException(409, 'Saldo berubah sejak formulir dibuka. Tutup dan muat ulang data.')
            delta = payload.target_balance - current
            if not delta:
                raise HTTPException(422, 'Saldo baru sama dengan saldo saat ini.')
            if abs(delta) > LIMIT:
                raise HTTPException(422, 'Selisih saldo terlalu besar. Maksimum Rp999.999.999.999.')
            result = insert(db, dict(kind='adjustment', amount=delta,
                                    title='Saldo awal' if not db.execute('SELECT 1 FROM transactions LIMIT 1').fetchone()
                                    else 'Koreksi saldo', category='Penyesuaian saldo',
                                    note=payload.note, occurred_at=now()))
            remember(db, payload, digest, result)
        return result

    @app.get('/api/export.csv')
    def export_csv(month: str, kind: str | None = None,
                   search: str = Query('', max_length=100), day: str | None = None):
        where, args = filtered(month, kind, search, day)
        with connection(path) as db:
            rows = db.execute(f'SELECT * FROM transactions WHERE {where} ORDER BY occurred_at, id', args).fetchall()
        output = io.StringIO()
        writer = csv.writer(output)
        writer.writerow(['ID', 'Waktu (Asia/Jakarta)', 'Jenis', 'Judul', 'Kategori', 'Nominal (IDR)', 'Catatan'])
        def safe(value):
            return "'" + value if value.lstrip().startswith(('=', '+', '-', '@', '\t', '\r')) else value
        for row in rows:
            local = datetime.fromisoformat(row['occurred_at']).astimezone(WIB)
            writer.writerow([row['id'], local.isoformat(), row['kind'], safe(row['title']),
                             safe(row['category']), serialize(row)['signed_amount'], safe(row['note'])])
        return Response('\ufeff' + output.getvalue(), media_type='text/csv; charset=utf-8',
                        headers={'Content-Disposition': f'attachment; filename="laras-{month}.csv"'})

    @app.get('/api/backup')
    def backup():
        with TemporaryDirectory(prefix='laras-backup-') as directory:
            destination = Path(directory) / 'ledger.sqlite3'
            with closing(sqlite3.connect(path, timeout=10)) as source, closing(sqlite3.connect(destination)) as target:
                source.backup(target)
                target.execute('PRAGMA journal_mode = DELETE')
            contents = destination.read_bytes()
        filename = now().astimezone(WIB).strftime('laras-%Y%m%d-%H%M%S.sqlite3')
        return Response(contents, media_type='application/octet-stream',
                        headers={'Content-Disposition': f'attachment; filename="{filename}"'})

    @app.post('/api/demo', status_code=201)
    def demo():
        # Demo is strictly empty-database-only; it can never replace or mix with real records.
        with connection(path, write=True) as db:
            if db.execute('SELECT 1 FROM transactions LIMIT 1').fetchone() or db.execute('SELECT 1 FROM requests LIMIT 1').fetchone():
                raise HTTPException(409, 'Contoh data hanya tersedia untuk buku kas yang belum pernah digunakan.')
            today = now().astimezone(WIB)
            anchor = today.replace(day=1, hour=0, minute=0, second=0)
            insert(db, dict(kind='adjustment', amount=3_250_000, title='Saldo dari bulan lalu',
                            category='Penyesuaian saldo', note='Data contoh',
                            occurred_at=anchor - timedelta(days=1)))
            insert(db, dict(kind='income', amount=8_500_000, title='Gaji bulanan', category='Gaji',
                            note='Data contoh', occurred_at=anchor))
            sample = [('Kopi & sarapan', 'Makan & minum', 38_000),
                      ('Belanja kebutuhan rumah', 'Belanja', 285_000),
                      ('Perjalanan ke kantor', 'Transportasi', 32_000),
                      ('Makan siang', 'Makan & minum', 45_000),
                      ('Internet bulanan', 'Tagihan', 350_000),
                      ('Buku akhir pekan', 'Pendidikan', 129_000),
                      ('Makan malam', 'Makan & minum', 67_000)]
            for day in range(1, today.day + 1):
                title, category, amount = sample[(day - 1) % len(sample)]
                at = anchor.replace(day=day, hour=12, minute=15, second=day)
                if at > today:
                    continue
                insert(db, dict(kind='expense', amount=amount, title=title, category=category,
                                note='Data contoh', occurred_at=at))
            return {'message': 'Contoh data berhasil ditambahkan.'}

    # Register API routes first. Unknown /api paths remain JSON 404 rather than SPA HTML.
    if dist.is_dir():
        app.mount('/assets', StaticFiles(directory=dist / 'assets'), name='assets')

    @app.get('/{rest:path}', include_in_schema=False)
    def frontend(rest: str):
        if rest.startswith('api/') or rest in ('api', 'assets') or rest.startswith('assets/'):
            raise HTTPException(404, 'Halaman tidak ditemukan.')
        if rest == 'favicon.svg' and (dist / rest).is_file():
            return FileResponse(dist / rest)
        if (dist / 'index.html').is_file():
            return FileResponse(dist / 'index.html')
        return JSONResponse({'detail': 'Frontend belum dibangun. Jalankan ./run.sh.'}, 503)

    return app


app = create_app()
