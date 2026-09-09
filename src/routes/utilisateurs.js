const express = require('express');
const pool = require('../config/db');
const verifierToken = require('../middleware/auth');

const router = express.Router();
router.use(verifierToken);

// Récupère les informations complètes de l'utilisateur connecté
router.get('/moi', async (req, res) => {
  try {
    const resultat = await pool.query(
      'SELECT id, nom_complet, email, role, date_creation FROM utilisateurs WHERE id = $1',
      [req.utilisateur.id]
    );
    if (resultat.rows.length === 0) {
      return res.status(404).json({ erreur: 'Utilisateur introuvable.' });
    }
    res.json(resultat.rows[0]);
  } catch (err) {
    console.error('ERREUR PROFIL:', err.message);
    res.status(500).json({ erreur: 'Erreur lors de la récupération du profil : ' + err.message });
  }
});

// Met à jour le nom complet de l'utilisateur connecté
router.put('/moi', async (req, res) => {
  const { nomComplet } = req.body;
  if (!nomComplet || nomComplet.trim() === '') {
    return res.status(400).json({ erreur: 'Le nom ne peut pas être vide.' });
  }
  try {
    const resultat = await pool.query(
      'UPDATE utilisateurs SET nom_complet = $1 WHERE id = $2 RETURNING id, nom_complet, email, role',
      [nomComplet, req.utilisateur.id]
    );
    res.json(resultat.rows[0]);
  } catch (err) {
    console.error('ERREUR MISE A JOUR PROFIL:', err.message);
    res.status(500).json({ erreur: 'Erreur lors de la mise à jour : ' + err.message });
  }
});

module.exports = router;
