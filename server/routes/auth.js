import express from 'express';
import { getDb } from '../db.js';
import { verifyPassword, hashPassword, generateSessionToken } from '../utils/crypto.js';
import { requireAuth, SESSION_COOKIE_NAME } from '../middleware/auth.js';
import { logActivity } from '../utils/audit.js';
import { validateRequired, escapeRegex, normalizePhone } from '../utils/validators.js';

const router = express.Router();

function formatUserResponse(user) {
  return {
    id: user.id,
    full_name: user.full_name,
    username: user.username,
    phone: user.phone,
    role: user.role,
    is_active: Boolean(user.is_active),
    can_discount: Boolean(user.can_discount),
    max_discount_percent: Number(user.max_discount_percent || 0),
    can_credit_sale: Boolean(user.can_credit_sale),
  };
}

function setSessionCookie(res, token) {
  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL),
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

async function getSettingsMap(db) {
  const rows = await db.collection('settings').find({}).toArray();
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}

router.post('/login', async (req, res) => {
  const { username, password } = req.body || {};
  const errUser = validateRequired(username, 'Magaca isticmaalaha');
  const errPass = validateRequired(password, 'Furaha sirta');
  if (errUser || errPass) {
    return res.status(400).json({ error: errUser || errPass });
  }

  const db = await getDb();
  const cleanUser = String(username).trim();
  const user = await db.collection('users').findOne({
    username: { $regex: `^${escapeRegex(cleanUser)}$`, $options: 'i' },
  });

  if (!user || !verifyPassword(String(password), user.password_hash)) {
    return res.status(401).json({ error: 'Magaca isticmaalaha ama furaha sirta waa khalad.' });
  }

  if (!user.is_active) {
    return res.status(403).json({ error: 'Akoonkan waa la xiray. Fadlan la xiriir Maamulaha.' });
  }

  const token = generateSessionToken();
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  await db.collection('sessions').insertOne({
    token,
    user_id: user.id,
    expires_at: expiresAt,
    created_at: new Date().toISOString(),
  });

  await logActivity(user.id, 'Soo Galid', 'user', user.id, `${user.full_name} ayaa soo galay nidaamka.`);
  setSessionCookie(res, token);

  const settings = await getSettingsMap(db);
  res.json({ user: formatUserResponse(user), settings });
});

// Admin-only Forget Password using registered phone number -> immediately opens system
router.post('/admin-forgot-login', async (req, res) => {
  const { phone } = req.body || {};
  const errPhone = validateRequired(phone, 'Lambarka taleefanka');
  if (errPhone) {
    return res.status(400).json({ error: errPhone });
  }

  const inputRaw = String(phone).trim();
  const inputNorm = normalizePhone(inputRaw);
  if (!inputNorm || inputNorm.length < 6) {
    return res.status(400).json({ error: 'Fadlan geli lambar taleefan oo sax ah.' });
  }

  const db = await getDb();
  const admins = await db.collection('users').find({ role: 'admin' }).toArray();
  const matchedAdmin = admins.find((u) => {
    const regPhone = String(u.phone || '').trim();
    if (!regPhone) return false;
    return normalizePhone(regPhone) === inputNorm || regPhone === inputRaw;
  });

  if (!matchedAdmin) {
    return res.status(404).json({
      error: 'Lambarkan kuma diiwaangashana akoon Maamule (Admin) ah. Kaliya Maamulaha ayaa adeegsan kara qaybtan.',
    });
  }

  if (!matchedAdmin.is_active) {
    return res.status(403).json({ error: 'Akoonka Maamulaha waa la xiray.' });
  }

  const token = generateSessionToken();
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  await db.collection('sessions').insertOne({
    token,
    user_id: matchedAdmin.id,
    expires_at: expiresAt,
    created_at: new Date().toISOString(),
  });

  await logActivity(
    matchedAdmin.id,
    'Soo Galid (Forget Password)',
    'user',
    matchedAdmin.id,
    `Maamulaha ${matchedAdmin.full_name} ayaa ku soo galay lambarkiisa diiwaangashan (${matchedAdmin.phone}).`
  );

  setSessionCookie(res, token);
  const settings = await getSettingsMap(db);
  res.json({
    user: formatUserResponse(matchedAdmin),
    settings,
    message: `Ku soo dhawoow ${matchedAdmin.full_name}! Nidaamka si guul leh ayaa laguu furay.`,
  });
});

router.post('/logout', requireAuth, async (req, res) => {
  const db = await getDb();
  await db.collection('sessions').deleteOne({ token: req.sessionToken });
  await logActivity(req.user.id, 'Ka Bixitaan', 'user', req.user.id, `${req.user.full_name} ayaa ka baxay nidaamka.`);
  res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
  res.json({ message: 'Si guul leh ayaad uga baxday nidaamka.' });
});

router.get('/me', requireAuth, async (req, res) => {
  const db = await getDb();
  const settings = await getSettingsMap(db);
  res.json({ user: req.user, settings });
});

router.post('/change-password', requireAuth, async (req, res) => {
  const { current_password, new_password } = req.body || {};
  if (!current_password || !new_password) {
    return res.status(400).json({ error: 'Fadlan geli furaha hadda iyo furaha cusub.' });
  }
  if (String(new_password).length < 4) {
    return res.status(400).json({ error: 'Furaha sirta cusub waa inuu ka koobnaadaa ugu yaraan 4 xaraf.' });
  }

  const db = await getDb();
  const user = await db.collection('users').findOne({ id: req.user.id });
  if (!user || !verifyPassword(String(current_password), user.password_hash)) {
    return res.status(400).json({ error: 'Furaha sirta ee hadda waa khalad.' });
  }

  await db.collection('users').updateOne(
    { id: req.user.id },
    { $set: { password_hash: hashPassword(String(new_password)), updated_at: new Date().toISOString().slice(0, 19).replace('T', ' ') } }
  );

  await logActivity(req.user.id, 'Beddelid Fure Sireed', 'user', req.user.id, `${user.full_name} ayaa beddelay furihiisa sirta.`);
  res.json({ message: 'Furaha sirta si guul leh ayaa loo beddelay.' });
});

export default router;
