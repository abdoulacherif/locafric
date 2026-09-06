const jwt = require('jsonwebtoken');

// Vérifie que la requête contient un token valide avant d'accéder à une route protégée
function verifierToken(req, res, next) {
  const enTete = req.headers['authorization'];
  console.log('DIAGNOSTIC TOKEN: en-tête reçu =', enTete);

  const token = enTete && enTete.split(' ')[1];
  console.log('DIAGNOSTIC TOKEN: token extrait =', token ? token.substring(0, 20) + '...' : 'AUCUN');

  if (!token) {
    return res.status(401).json({ erreur: 'Accès refusé, token manquant.' });
  }

  jwt.verify(token, process.env.JWT_SECRET, (err, utilisateur) => {
    if (err) {
      console.log('DIAGNOSTIC TOKEN: erreur de vérification =', err.message);
      return res.status(403).json({ erreur: 'Token invalide ou expiré.' });
    }
    console.log('DIAGNOSTIC TOKEN: utilisateur décodé =', JSON.stringify(utilisateur));
    req.utilisateur = utilisateur;
    next();
  });
}

module.exports = verifierToken;
