const jwt = require('jsonwebtoken');

// Vérifie que la requête contient un token valide avant d'accéder à une route protégée
function verifierToken(req, res, next) {
  const enTete = req.headers['authorization'];
  const token = enTete && enTete.split(' ')[1];

  if (!token) {
    return res.status(401).json({ erreur: 'Accès refusé, token manquant.' });
  }

  jwt.verify(token, process.env.JWT_SECRET, (err, utilisateur) => {
    if (err) {
      return res.status(403).json({ erreur: 'Token invalide ou expiré.' });
    }
    req.utilisateur = utilisateur;
    next();
  });
}

module.exports = verifierToken;
