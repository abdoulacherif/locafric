const jwt = require('jsonwebtoken');

function creerToken(u) {
  return jwt.sign({ id: u.id, role: u.role }, process.env.JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: '7d'
  });
}

function formaterUtilisateur(u) {
  return { id: u.id, nomComplet: u.nom_complet, email: u.email, role: u.role };
}

module.exports = { creerToken, formaterUtilisateur };