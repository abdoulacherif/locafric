const express = require('express');
const pool = require('../config/db');
const verifierToken = require('../middleware/auth');

const router = express.Router();
router.use(verifierToken);

router.post('/', async (req, res) => {
  if (req.utilisateur.role !== 'bailleur') {
    return res.status(403).json({ erreur: 'Seul un bailleur peut créer un contrat.' });
  }
  const { bienId, locataireId, montantLoyer, dateDebut } = req.body;
  try {
    const resultat = await pool.query(
      `INSERT INTO contrats (bien_id, bailleur_id, locataire_id, montant_loyer, date_debut)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [bienId, req.utilisateur.id, locataireId, montantLoyer, dateDebut]
    );
    res.status(201).json(resultat.rows[0]);
  } catch (err) {
    console.error('ERREUR CREATION CONTRAT:', err.message);
    res.status(500).json({ erreur: 'Erreur lors de la création du contrat : ' + err.message });
  }
});

router.get('/', async (req, res) => {
  try {
    const resultat = await pool.query(
      `SELECT c.*, b.titre AS bien_titre FROM contrats c
       JOIN biens b ON b.id = c.bien_id
       WHERE c.bailleur_id = $1 OR c.locataire_id = $1
       ORDER BY c.date_creation DESC`,
      [req.utilisateur.id]
    );
    res.json(resultat.rows);
  } catch (err) {
    console.error('ERREUR LISTE CONTRATS:', err.message);
    res.status(500).json({ erreur: 'Erreur lors de la récupération des contrats : ' + err.message });
  }
});

router.post('/:id/signer', async (req, res) => {
  try {
    const champ = req.utilisateur.role === 'bailleur' ? 'signe_bailleur' : 'signe_locataire';
    const resultat = await pool.query(
      `UPDATE contrats SET ${champ} = true WHERE id = $1 RETURNING *`,
      [req.params.id]
    );
    if (resultat.rows.length === 0) {
      return res.status(404).json({ erreur: 'Contrat introuvable.' });
    }
    res.json(resultat.rows[0]);
  } catch (err) {
    console.error('ERREUR SIGNATURE:', err.message);
    res.status(500).json({ erreur: 'Erreur lors de la signature : ' + err.message });
  }
});

module.exports = router;
