// Kredensial & client Google API (Sheets + Drive) dari service account.
// Env var yang dibutuhkan di Vercel:
//   GOOGLE_SERVICE_ACCOUNT_JSON : isi lengkap file JSON service account
//   SHEET_ID                    : ID Google Spreadsheet utama
//   DRIVE_FOLDER_ID             : ID folder Google Drive untuk upload

const { google } = require('googleapis');

function getEnv_(name) {
  const v = process.env[name];
  if (!v) throw new Error(`Env var ${name} belum diisi di Vercel`);
  return v;
}

function getAuth_() {
  const creds = JSON.parse(getEnv_('GOOGLE_SERVICE_ACCOUNT_JSON'));
  return new google.auth.JWT({
    email: creds.client_email,
    key: creds.private_key,
    scopes: [
      'https://www.googleapis.com/auth/spreadsheets',
      'https://www.googleapis.com/auth/drive',
    ],
  });
}

const getSheets_ = () => google.sheets({ version: 'v4', auth: getAuth_() });
const getDrive_ = () => google.drive({ version: 'v3', auth: getAuth_() });

const SHEET_DATA = 'Transaksi';
const SHEET_REF = 'Referensi';

module.exports = { getSheets_, getDrive_, getEnv_, SHEET_DATA, SHEET_REF };
