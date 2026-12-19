// POST /api/upload  body JSON: { name, type, content (base64) } → { success, url, name }
const { getDrive_ } = require('./_google');

const ALLOWED_EXT = ['.jpg', '.jpeg', '.png', '.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx', '.zip', '.rar'];
const ALLOWED_TYPES = [
  'image/jpeg', 'image/png', 'application/pdf',
  'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint', 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/zip', 'application/x-rar-compressed', 'application/x-zip-compressed',
];
const MAX_BYTES = 4 * 1024 * 1024; // batas body serverless Vercel ≈ 4.5 MB

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method tidak didukung' });
  try {
    const { name = '', type = '', content = '' } = req.body || {};
    const fileName = String(name).toLowerCase();

    const extValid = ALLOWED_EXT.some(ext => fileName.endsWith(ext));
    const typeValid = ALLOWED_TYPES.includes(type);
    if (!extValid && !typeValid) {
      return res.status(400).json({ success: false, message: 'Tipe file tidak diizinkan. Gunakan JPG, PNG, PDF, Word, Excel, PowerPoint, ZIP, atau RAR.' });
    }

    const buf = Buffer.from(content, 'base64');
    if (buf.length > MAX_BYTES) {
      return res.status(413).json({ success: false, message: 'Ukuran file terlalu besar (maksimum 4 MB di versi Vercel).' });
    }

    const drive = getDrive_();
    const file = await drive.files.create({
      requestBody: { name, parents: [process.env.DRIVE_FOLDER_ID] },
      media: { mimeType: type || 'application/octet-stream', body: buf },
      fields: 'id,name',
    });

    await drive.permissions.create({
      fileId: file.data.id,
      requestBody: { role: 'reader', type: 'anyone' },
    });

    return res.status(200).json({
      success: true,
      url: `https://drive.google.com/file/d/${file.data.id}/view`,
      name: file.data.name,
    });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
};
