from datetime import datetime, timezone
from typing import Annotated, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

LIMIT = 999_999_999_999
CATEGORIES = {
    'income': ['Gaji', 'Freelance', 'Usaha', 'Investasi', 'Hadiah', 'Lainnya'],
    'expense': ['Makan & minum', 'Belanja', 'Transportasi', 'Tagihan', 'Rumah',
                'Kesehatan', 'Hiburan', 'Pendidikan', 'Lainnya'],
    'adjustment': ['Penyesuaian saldo'],
}
Rupiah = Annotated[int, Field(strict=True, ge=-LIMIT, le=LIMIT)]


class StrictModel(BaseModel):
    model_config = ConfigDict(extra='forbid', str_strip_whitespace=True)


class TransactionInput(StrictModel):
    kind: Literal['income', 'expense', 'adjustment']
    amount: Rupiah
    title: str = Field(min_length=1, max_length=100)
    category: str = Field(max_length=50)
    note: str = Field(default='', max_length=1000)
    occurred_at: datetime

    @field_validator('occurred_at', mode='before')
    @classmethod
    def iso_timestamp(cls, value):
        if not isinstance(value, str) or 'T' not in value:
            raise ValueError('Gunakan timestamp ISO 8601 dengan zona waktu sampai detik.')
        return value

    @field_validator('occurred_at')
    @classmethod
    def valid_timestamp(cls, value):
        if value.tzinfo is None or value.utcoffset() is None:
            raise ValueError('Zona waktu wajib diisi.')
        value = value.astimezone(timezone.utc)
        if value.microsecond:
            raise ValueError('Presisi timestamp harus sampai detik.')
        if not 1970 <= value.year <= 2100:
            raise ValueError('Tahun harus berada antara 1970 dan 2100.')
        if value > datetime.now(timezone.utc):
            raise ValueError('Transaksi masa depan belum dapat dicatat.')
        return value

    @model_validator(mode='after')
    def validate_money_and_category(self):
        if self.amount == 0 or (self.kind != 'adjustment' and self.amount < 0):
            raise ValueError('Nominal harus positif; hanya penyesuaian yang boleh negatif.')
        if self.category not in CATEGORIES[self.kind]:
            raise ValueError('Kategori tidak sesuai jenis transaksi.')
        return self


class TransactionCreate(TransactionInput):
    request_id: UUID


class TransactionUpdate(TransactionInput):
    revision: int = Field(strict=True, ge=1)


class BalanceInput(StrictModel):
    target_balance: Rupiah
    expected_balance: int = Field(strict=True)
    request_id: UUID
    note: str = Field(default='', max_length=1000)
