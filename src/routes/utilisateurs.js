const express = require('express');
const pool = require('../config/db');
const verifierToken = require('../middleware/auth');

const router = express.Router();
router.use(verifierToken);

router.get('/moi', async (req, res) => {
  try {
    const r = await pool.query(
      'SELECT id, nom_complet, email, role, date_creation FROM utilisateurs WHERE id = $1',
      [req.utilisateur.id]
    );
    if (!r.rows[0]) return res.status(404).json({ erreur: 'Utilisateur introuvable.' });
    res.json(r.rows[0]);
  } catch (err) {
    console.error('ERREUR PROFIL:', err.message);
    res.status(500).json({ erreur: 'Erreur lors de la récupération du profil.' });
  }
});

router.put('/moi', async (req, res) => {
  const nomComplet = String(req.body.nomComplet ?? '').trim();
  if (nomComplet.length < 2 || nomComplet.length > 100) {
    return res.status(400).json({ erreur: 'Nom invalide (2 à 100 caractères).' });
  }
  try {
    const r = await pool.query(
      'UPDATE utilisateurs SET nom_complet = $1 WHERE id = $2 RETURNING id, nom_complet, email, role',
      [nomComplet, req.utilisateur.id]
    );
    res.json(r.rows[0]);
  } catch (err) {
    console.error('ERREUR MISE A JOUR PROFIL:', err.message);
    res.status(500).json({ erreur: 'Erreur lors de la mise à jour.' });
  }
});

module.exports = router;