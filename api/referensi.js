// GET /api/referensi → { kategoriPerJenis, metode }
const { getSheets_, SHEET_REF } = require('./_google');

module.exports = async (req, res) => {
  try {
    const sheets = getSheets_();
    const r = await sheets.spreadsheets.values.get({
      spreadsheetId: process.env.SHEET_ID,
      range: `${SHEET_REF}!A:C`,
    });
    const values = r.data.values || [];
    values.shift(); // buang header

    const kategoriPerJenis = {};
    const metode = [...new Set(values.map(row => row[2]).filter(Boolean))];

    values.forEach(([jenis, kategori]) => {
      if (!jenis || !kategori) return;
      if (!kategoriPerJenis[jenis]) kategoriPerJenis[jenis] = [];
      if (!kategoriPerJenis[jenis].includes(kategori)) {
        kategoriPerJenis[jenis].push(kategori);
      }
    });

    res.status(200).json({ kategoriPerJenis, metode });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
};
