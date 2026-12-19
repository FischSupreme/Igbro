const express = require('express');
const cors = require('cors');
const crypto = require('crypto');
const { Pool } = require('pg');

const { DATABASE_URL, ADMIN_TOKEN, ALLOWED_ORIGIN } = process.env;
if (!DATABASE_URL || !ADMIN_TOKEN) {
  console.error('Set DATABASE_URL and ADMIN_TOKEN.');
  process.exit(1);
}

const pool = new Pool({ connectionString: DATABASE_URL, ssl: { rejectUnauthorized: false } });
const app = express();
app.use(cors({ origin: ALLOWED_ORIGIN || '*' }));
app.use(express.json({ limit: '2kb' }));

// Only a hash of each key is stored, so a database leak does not expose usable keys.
const hash = k => crypto.createHash('sha256').update(String(k)).digest('hex');
const same = (a, b) => {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

pool.query(`CREATE TABLE IF NOT EXISTS munch_keys (
  hash TEXT PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  used_at TIMESTAMPTZ
)`).catch(e => { console.error(e); process.exit(1); });

app.get('/health', (_, res) => res.send('ok'));

app.post('/key', async (req, res) => {
  const { action, key, admin } = req.body || {};
  if (typeof key !== 'string' || key.length < 16 || key.length > 200) return res.json({ ok: false });
  try {
    if (action === 'issue') {
      if (!same(admin || '', ADMIN_TOKEN)) return res.status(403).json({ ok: false });
      await pool.query('INSERT INTO munch_keys(hash) VALUES($1) ON CONFLICT DO NOTHING', [hash(key)]);
      return res.json({ ok: true });
    }
    if (action === 'redeem') {
      // Atomic: only one request in the world can flip used_at from NULL.
      const r = await pool.query(
        'UPDATE munch_keys SET used_at = now() WHERE hash = $1 AND used_at IS NULL RETURNING hash',
        [hash(key)]
      );
      return res.json({ ok: r.rowCount === 1 });
    }
    res.json({ ok: false });
  } catch (e) {
    console.error(e);
    res.status(500).json({ ok: false });
  }
});

app.listen(process.env.PORT || 3000, () => console.log('Key server running'));
