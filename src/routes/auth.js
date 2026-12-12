const express = require('express');
const bcrypt = require('bcryptjs');
const pool = require('../config/db');
const verifierToken = require('../middleware/auth');
const { creerToken, formaterUtilisateur } = require('../utils/utilisateur');

const router = express.Router();
const ROLES_AUTORISES = ['locataire', 'bailleur'];
const REGEX_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
// Hash factice : temps de réponse identique si l'email n'existe pas
const HASH_FACTICE = bcrypt.hashSync('mot-de-passe-factice', 12);

router.post('/inscription', async (req, res) => {
  const nomComplet = String(req.body.nomComplet || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  const motDePasse = String(req.body.motDePasse || '');
  const role = String(req.body.role || '');

  if (nomComplet.length < 2 || nomComplet.length > 100) {
    return res.status(400).json({ erreur: 'Nom invalide (2 à 100 caractères).' });
  }
  if (!REGEX_EMAIL.test(email) || email.length > 254) {
    return res.status(400).json({ erreur: 'Email invalide.' });
  }
  if (motDePasse.length < 8 || motDePasse.length > 72) {
    return res.status(400).json({ erreur: 'Le mot de passe doit faire entre 8 et 72 caractères.' });
  }
  if (!ROLES_AUTORISES.includes(role)) {
    return res.status(400).json({ erreur: 'Rôle invalide.' });
  }

  try {
    const hash = await bcrypt.hash(motDePasse, 12);
    const r = await pool.query(
      `INSERT INTO utilisateurs (nom_complet, email, mot_de_passe_hash, role)
       VALUES ($1, $2, $3, $4) RETURNING id, nom_complet, email, role`,
      [nomComplet, email, hash, role]
    );
    const u = r.rows[0];
    res.status(201).json({ utilisateur: formaterUtilisateur(u), token: creerToken(u) });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ erreur: 'Cet email est déjà utilisé.' });
    }
    console.error('ERREUR INSCRIPTION:', err.message);
    res.status(500).json({ erreur: "Erreur serveur lors de l'inscription." });
  }
});

router.post('/connexion', async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const motDePasse = String(req.body.motDePasse || '');

  if (!email || !motDePasse || motDePasse.length > 72) {
    return res.status(400).json({ erreur: 'Email et mot de passe requis.' });
  }

  try {
    const r = await pool.query(
      `SELECT id, nom_complet, email, role, mot_de_passe_hash
       FROM utilisateurs WHERE LOWER(email) = $1`,
      [email]
    );
    const u = r.rows[0];
    const valide = await bcrypt.compare(motDePasse, u ? u.mot_de_passe_hash : HASH_FACTICE);

    if (!u || !valide) {
      return res.status(401).json({ erreur: 'Email ou mot de passe incorrect.' });
    }
    res.json({ utilisateur: formaterUtilisateur(u), token: creerToken(u) });
  } catch (err) {
    console.error('ERREUR CONNEXION:', err.message);
    res.status(500).json({ erreur: 'Erreur serveur lors de la connexion.' });
  }
});

async function changerRole(req, res, nouveauRole) {
  try {
    // Un admin ne peut pas être rétrogradé par cette route
    const r = await pool.query(
      `UPDATE utilisateurs SET role = $2
       WHERE id = $1 AND role <> 'admin'
       RETURNING id, nom_complet, email, role`,
      [req.utilisateur.id, nouveauRole]
    );
    if (!r.rows[0]) {
      return res.status(403).json({ erreur: 'Changement de rôle impossible.' });
    }
    const u = r.rows[0];
    res.json({ utilisateur: formaterUtilisateur(u), token: creerToken(u) });
  } catch (err) {
    console.error('ERREUR CHANGEMENT ROLE:', err.message);
    res.status(500).json({ erreur: 'Erreur lors du changement de rôle.' });
  }
}

router.post('/devenir-bailleur', verifierToken, (req, res) => changerRole(req, res, 'bailleur'));
router.post('/redevenir-locataire', verifierToken, (req, res) => changerRole(req, res, 'locataire'));

module.exports = router;