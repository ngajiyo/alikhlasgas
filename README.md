# alikhlasgas

Aplikasi catatan keuangan (Uang Masuk–Keluar) yang berjalan di **Vercel**, dengan data tersimpan di Google Sheets dan lampiran file di Google Drive.

## Cara Deploy ke Vercel

### 1. Buat Service Account (sekali saja)

1. Buka [Google Cloud Console](https://console.cloud.google.com) → buat project (atau pakai yang ada).
2. Aktifkan **Google Sheets API** dan **Google Drive API** (menu APIs & Services → Library).
3. Menu **IAM & Admin → Service Accounts → Create Service Account** (tanpa role khusus).
4. Buka service account itu → tab **Keys → Add Key → Create new key → JSON** → unduh file JSON-nya.
5. **Share** Spreadsheet utama dan folder Google Drive untuk upload ke email service account (yang ada di `client_email`), akses **Editor**.

### 2. Import ke Vercel

1. Push repo ini ke GitHub (sudah), lalu di [vercel.com](https://vercel.com) → **Add New Project → Import** pilih repo `alikhlasgas`.
2. Biarkan semua setting default (Vercel otomatis deteksi: static frontend + serverless di `api/`).
3. Sebelum Deploy, buka **Environment Variables**, tambahkan:

| Nama | Nilai |
|---|---|
| `GOOGLE_SERVICE_ACCOUNT_JSON` | Isi lengkap file JSON service account (tempel apa adanya) |
| `SHEET_ID` | ID Spreadsheet utama |
| `DRIVE_FOLDER_ID` | ID folder Drive untuk upload file |

4. Klik **Deploy**. Selesai — aplikasi terbuka di domain Vercel.

## Struktur

- `index.html`, `style.css`, `app.js` — frontend statis (jQuery + DataTables + Bootstrap)
- `api/referensi.js` — GET data dropdown (kategori per jenis, metode)
- `api/transaksi.js` — GET / POST / PUT / DELETE transaksi
- `api/upload.js` — upload lampiran ke Drive (maks 4 MB — batas body serverless Vercel)
- `Kode.gs`, `Index.html`, `Script.html`, `Style.html` — versi asli Google Apps Script (dipertahankan sebagai arsip)
