import { getDb } from '../db.js';

export const SESSION_COOKIE_NAME = 'pos_session';

export async function requireAuth(req, res, next) {
  try {
    const token = req.cookies?.[SESSION_COOKIE_NAME] || req.headers['x-session-token'];
    if (!token) {
      return res.status(401).json({ error: 'Fadlan gal nidaamka si aad u sii wadato.' });
    }

    const db = await getDb();
    const session = await db.collection('sessions').findOne({ token });
    if (!session) {
      return res.status(401).json({ error: 'Fadhigaagu wuu dhacay. Fadlan mar kale soo gal.' });
    }

    if (new Date(session.expires_at) < new Date()) {
      await db.collection('sessions').deleteOne({ token });
      return res.status(401).json({ error: 'Fadhigaagu wuu dhacay. Fadlan mar kale soo gal.' });
    }

    const user = await db.collection('users').findOne({ id: Number(session.user_id) });
    if (!user) {
      await db.collection('sessions').deleteOne({ token });
      return res.status(401).json({ error: 'Fadhigaagu wuu dhacay. Fadlan mar kale soo gal.' });
    }

    if (!user.is_active) {
      await db.collection('sessions').deleteOne({ token });
      return res.status(403).json({ error: 'Akoonkaaga waa la xiray. La xiriir Maamulaha.' });
    }

    req.user = {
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
    req.sessionToken = token;
    next();
  } catch (err) {
    next(err);
  }
}

export function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Ma lihid ogolaansho aad ku gasho qaybtan. Kaliya Maamulaha ayaa geli kara.' });
  }
  next();
}
