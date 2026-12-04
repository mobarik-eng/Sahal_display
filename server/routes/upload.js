import express from 'express';
import crypto from 'node:crypto';
import { getDb, nextId, nowStr } from '../db.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';

const router = express.Router();

const MIME_MAP = {
  png: 'image/png',
  jpg: 'image/jpeg',
  webp: 'image/webp',
  svg: 'image/svg+xml',
};

router.post('/image', requireAuth, requireAdmin, async (req, res) => {
  const { dataUrl } = req.body || {};
  if (!dataUrl || typeof dataUrl !== 'string') {
    return res.status(400).json({ error: 'Fadlan soo dir sawir sax ah.' });
  }

  const match = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp|svg\+xml);base64,(.+)$/i);
  if (!match) {
    return res.status(400).json({ error: 'Nooca sawirka lama oggola. Isticmaal PNG, JPG, WEBP ama SVG.' });
  }

  const ext = match[1].toLowerCase().replace('jpeg', 'jpg').replace('svg+xml', 'svg');
  const buffer = Buffer.from(match[2], 'base64');

  if (buffer.length > 3 * 1024 * 1024) {
    return res.status(400).json({ error: 'Cabirka sawirku waa inuu ka yaraadaa 3MB.' });
  }

  const filename = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${ext}`;
  const db = await getDb();
  const id = await nextId('uploads');
  await db.collection('uploads').insertOne({
    id,
    filename,
    content_type: MIME_MAP[ext] || 'application/octet-stream',
    data_base64: match[2],
    created_at: nowStr(),
  });

  res.json({ url: `/api/uploads/${filename}` });
});

export async function serveUploadedImage(req, res) {
  const db = await getDb();
  const doc = await db.collection('uploads').findOne({ filename: req.params.filename });
  if (!doc) {
    return res.status(404).send('Sawirka lama helin.');
  }
  const buffer = Buffer.from(doc.data_base64, 'base64');
  res.setHeader('Content-Type', doc.content_type || 'image/png');
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  res.send(buffer);
}

export default router;
