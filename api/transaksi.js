// GET    /api/transaksi        → daftar semua transaksi
// POST   /api/transaksi        → tambah transaksi
// PUT    /api/transaksi?id=N   → update transaksi
// DELETE /api/transaksi?id=N   → hapus transaksi (termasuk file Drive-nya)
const { getSheets_, getDrive_, SHEET_DATA } = require('./_google');

const fmtDate_ = v => {
  if (!v) return '';
  const d = v instanceof Date ? v : new Date(v);
  if (isNaN(d)) return String(v);
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

const readAll_ = async sheets => {
  const r = await sheets.spreadsheets.values.get({
    spreadsheetId: process.env.SHEET_ID,
    range: `${SHEET_DATA}!A:H`,
    valueRenderOption: 'UNFORMATTED_VALUE', // angka mentah, bukan "Rp56.446.000"
    dateTimeRenderOption: 'FORMATTED_STRING', // tanggal tetap string, bukan serial number
  });
  return r.data.values || [];
};

// Nilai numerik aman: "Rp56.446.000" → 56446000; biarkan apa adanya kalau bukan angka
const num_ = v => {
  if (typeof v === 'number') return v;
  const n = Number(String(v).replace(/[^0-9.-]/g, ''));
  return isNaN(n) ? v : n;
};

const toObj_ = r => ({
  id: num_(r[0]),
  tanggal: fmtDate_(r[1]),
  jenis: r[2],
  kategori: r[3],
  jumlah: num_(r[4]),
  metode: r[5],
  deskripsi: r[6],
  file: r[7] || '',
});

const trashFile_ = async url => {
  if (!url) return;
  const m = String(url).match(/[-\w]{25,}/);
  if (!m) return;
  try {
    await getDrive_().files.update({ fileId: m[0], requestBody: { trashed: true } });
  } catch (e) {
    console.error('Gagal hapus file lama:', e.message);
  }
};

module.exports = async (req, res) => {
  try {
    const sheets = getSheets_();
    const id = req.query.id;

    if (req.method === 'GET') {
      const values = await readAll_(sheets);
      const rows = values.slice(1).map(toObj_);
      return res.status(200).json(rows);
    }

    if (req.method === 'POST') {
      const d = req.body || {};
      const values = await readAll_(sheets);
      const lastRow = values.length;
      const nextId = lastRow >= 2 ? Number(values[lastRow - 1][0]) + 1 : 1;

      await sheets.spreadsheets.values.append({
        spreadsheetId: process.env.SHEET_ID,
        range: `${SHEET_DATA}!A:H`,
        valueInputOption: 'USER_ENTERED',
        insertDataOption: 'INSERT_ROWS',
        requestBody: {
          values: [[
            nextId, d.tanggal, d.jenis, d.kategori,
            Number(d.jumlah), d.metode, d.deskripsi || '', d.fileUrl || '',
          ]],
        },
      });
      return res.status(200).json({ success: true, message: `Transaksi #${nextId} berhasil disimpan` });
    }

    if (req.method === 'PUT') {
      const d = req.body || {};
      const values = await readAll_(sheets);
      for (let i = 1; i < values.length; i++) {
        if (String(values[i][0]) !== String(d.id)) continue;
        const oldFileUrl = values[i][7] || '';
        if (d.fileUrl && d.fileUrl !== oldFileUrl) await trashFile_(oldFileUrl);
        const fileUrlToSave = d.fileUrl || oldFileUrl || '';
        await sheets.spreadsheets.values.update({
          spreadsheetId: process.env.SHEET_ID,
          range: `${SHEET_DATA}!B${i + 1}:H${i + 1}`,
          valueInputOption: 'USER_ENTERED',
          requestBody: {
            values: [[
              d.tanggal, d.jenis, d.kategori,
              Number(d.jumlah), d.metode, d.deskripsi || '', fileUrlToSave,
            ]],
          },
        });
        return res.status(200).json({ success: true, message: `Transaksi #${d.id} berhasil diperbarui` });
      }
      return res.status(404).json({ success: false, message: 'Data tidak ditemukan' });
    }

    if (req.method === 'DELETE') {
      const values = await readAll_(sheets);
      for (let i = 1; i < values.length; i++) {
        if (String(values[i][0]) !== String(id)) continue;
        await trashFile_(values[i][7]);
        await sheets.spreadsheets.batchUpdate({
          spreadsheetId: process.env.SHEET_ID,
          requestBody: { requests: [{ deleteDimension: {
            range: { sheetId: 0, dimension: 'ROWS', startIndex: i, endIndex: i + 1 },
          } }] },
        });
        return res.status(200).json({ success: true, message: `Transaksi #${id} dan file (jika ada) dihapus` });
      }
      return res.status(404).json({ success: false, message: 'Data tidak ditemukan' });
    }

    res.setHeader('Allow', 'GET,POST,PUT,DELETE');
    return res.status(405).json({ error: 'Method tidak didukung' });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
};
