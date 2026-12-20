const fs = require('fs');
const path = require('path');

const UPLOAD_ROOT = process.env.UPLOAD_DIR
  ? path.resolve(process.env.UPLOAD_DIR)
  : path.join(__dirname, '../uploads');

function saveDataUrl(dataUrl, folder, prefix) {
  if (!dataUrl) return null;
  const raw = String(dataUrl);
  if (raw.startsWith('/uploads/') || raw.startsWith('/api/uploads/')) return raw;
  if (/^https?:\/\//i.test(raw)) return raw;

  const m = raw.match(/^data:(image\/(?:jpeg|jpg|png|webp|gif)|application\/pdf);base64,([A-Za-z0-9+/=\s]+)$/i);
  if (!m) {
    const err = new Error('File must be JPG, PNG, WEBP, GIF or PDF');
    err.status = 400;
    throw err;
  }

  const mime = m[1].toLowerCase();
  const ext = mime.includes('pdf')
    ? 'pdf'
    : mime.includes('png')
      ? 'png'
      : mime.includes('webp')
        ? 'webp'
        : mime.includes('gif')
          ? 'gif'
          : 'jpg';
  const dir = path.join(UPLOAD_ROOT, folder);
  fs.mkdirSync(dir, { recursive: true });
  const name = `${prefix}-${Date.now()}.${ext}`;
  const buf = Buffer.from(m[2].replace(/\s/g, ''), 'base64');
  if (!buf.length) {
    const err = new Error('Receipt file is empty');
    err.status = 400;
    throw err;
  }
  if (buf.length > 5.5 * 1024 * 1024) {
    const err = new Error('Receipt file is too large');
    err.status = 400;
    throw err;
  }
  fs.writeFileSync(path.join(dir, name), buf);
  return `/api/uploads/${folder}/${name}`;
}

module.exports = { saveDataUrl, UPLOAD_ROOT };
