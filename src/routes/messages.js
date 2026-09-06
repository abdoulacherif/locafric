const express = require('express');
const pool = require('../config/db');
const verifierToken = require('../middleware/auth');

const router = express.Router();
router.use(verifierToken);

router.get('/conversations', async (req, res) => {
  try {
    const resultat = await pool.query(
      `SELECT DISTINCT ON (autre.id) autre.id AS utilisateur_id, autre.nom_complet, m.contenu AS dernier_message, m.date_envoi
       FROM messages m
       JOIN utilisateurs autre ON autre.id = CASE
         WHEN m.expediteur_id = $1 THEN m.destinataire_id ELSE m.expediteur_id END
       WHERE m.expediteur_id = $1 OR m.destinataire_id = $1
       ORDER BY autre.id, m.date_envoi DESC`,
      [req.utilisateur.id]
    );
    res.json(resultat.rows);
  } catch (err) {
    console.error('ERREUR CONVERSATIONS:', err.message);
    res.status(500).json({ erreur: 'Erreur lors de la récupération des conversations : ' + err.message });
  }
});

router.get('/:autreId', async (req, res) => {
  try {
    const resultat = await pool.query(
      `SELECT * FROM messages
       WHERE (expediteur_id = $1 AND destinataire_id = $2) OR (expediteur_id = $2 AND destinataire_id = $1)
       ORDER BY date_envoi ASC`,
      [req.utilisateur.id, req.params.autreId]
    );
    res.json(resultat.rows);
  } catch (err) {
    console.error('ERREUR FIL MESSAGES:', err.message);
    res.status(500).json({ erreur: 'Erreur lors de la récupération des messages : ' + err.message });
  }
});

router.post('/', async (req, res) => {
  const { destinataireId, contenu } = req.body;
  try {
    const resultat = await pool.query(
      `INSERT INTO messages (expediteur_id, destinataire_id, contenu) VALUES ($1, $2, $3) RETURNING *`,
      [req.utilisateur.id, destinataireId, contenu]
    );
    res.status(201).json(resultat.rows[0]);
  } catch (err) {
    console.error('ERREUR ENVOI MESSAGE:', err.message);
    res.status(500).json({ erreur: "Erreur lors de l'envoi du message : " + err.message });
  }
});

module.exports = router;
