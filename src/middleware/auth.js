const jwt = require('jsonwebtoken');
const pool = require('../config/db');

// Vérifie le token ET relit le rôle réel en base (un ancien token ne garde pas d'anciens droits)
async function verifierToken(req, res, next) {
  const [schema, token] = (req.headers['authorization'] || '').split(' ');
  if (schema !== 'Bearer' || !token) {
    return res.status(401).json({ erreur: 'Accès refusé, token manquant.' });
  }

  let decode;
  try {
    decode = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
  } catch {
    return res.status(401).json({ erreur: 'Token invalide ou expiré.' });
  }

  try {
    const r = await pool.query('SELECT id, role FROM utilisateurs WHERE id = $1', [decode.id]);
    if (!r.rows[0]) {
      return res.status(401).json({ erreur: 'Compte introuvable.' });
    }
    req.utilisateur = { id: r.rows[0].id, role: r.rows[0].role };
    next();
  } catch (err) {
    console.error('ERREUR AUTH:', err.message);
    res.status(500).json({ erreur: 'Erreur serveur.' });
  }
}

module.exports = verifierToken;