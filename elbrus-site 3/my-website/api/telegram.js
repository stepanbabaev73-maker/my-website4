// Vercel Serverless Function: POST /api/telegram
const { handle } = require('../lib/send');
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'Method not allowed' });
  const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket.remoteAddress || 'x';
  const [code, out] = await handle(req.body, ip);
  res.status(code).json(out);
};
