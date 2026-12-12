const express = require('express');
const pool = require('../config/db');
const verifierToken = require('../middleware/auth');

const router = express.Router();
router.use(verifierToken);

const entierPositif = (v) => {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : null;
};

router.get('/conversations', async (req, res) => {
  try {
    const r = await pool.query(
      `SELECT * FROM (
         SELECT DISTINCT ON (autre.id)
                autre.id AS utilisateur_id, autre.nom_complet,
                m.contenu AS dernier_message, m.date_envoi
         FROM messages m
         JOIN utilisateurs autre ON autre.id = CASE
           WHEN m.expediteur_id = $1 THEN m.destinataire_id ELSE m.expediteur_id END
         WHERE m.expediteur_id = $1 OR m.destinataire_id = $1
         ORDER BY autre.id, m.date_envoi DESC
       ) t ORDER BY date_envoi DESC`,
      [req.utilisateur.id]
    );
    res.json(r.rows);
  } catch (err) {
    console.error('ERREUR CONVERSATIONS:', err.message);
    res.status(500).json({ erreur: 'Erreur lors de la récupération des conversations.' });
  }
});

router.get('/:autreId', async (req, res) => {
  const autreId = entierPositif(req.params.autreId);
  if (!autreId) return res.status(400).json({ erreur: 'Identifiant invalide.' });
  try {
    const r = await pool.query(
      `SELECT id, expediteur_id, destinataire_id, contenu, date_envoi FROM messages
       WHERE (expediteur_id = $1 AND destinataire_id = $2)
          OR (expediteur_id = $2 AND destinataire_id = $1)
       ORDER BY date_envoi ASC LIMIT 500`,
      [req.utilisateur.id, autreId]
    );
    res.json(r.rows);
  } catch (err) {
    console.error('ERREUR FIL MESSAGES:', err.message);
    res.status(500).json({ erreur: 'Erreur lors de la récupération des messages.' });
  }
});

router.post('/', async (req, res) => {
  const destinataireId = entierPositif(req.body.destinataireId);
  const contenu = String(req.body.contenu ?? '').trim();

  if (!destinataireId || destinataireId === req.utilisateur.id) {
    return res.status(400).json({ erreur: 'Destinataire invalide.' });
  }
  if (!contenu || contenu.length > 2000) {
    return res.status(400).json({ erreur: 'Message vide ou trop long (2000 caractères max).' });
  }

  try {
    const dest = await pool.query('SELECT id FROM utilisateurs WHERE id = $1', [destinataireId]);
    if (!dest.rows[0]) {
      return res.status(404).json({ erreur: 'Destinataire introuvable.' });
    }
    const r = await pool.query(
      `INSERT INTO messages (expediteur_id, destinataire_id, contenu)
       VALUES ($1, $2, $3)
       RETURNING id, expediteur_id, destinataire_id, contenu, date_envoi`,
      [req.utilisateur.id, destinataireId, contenu]
    );
    res.status(201).json(r.rows[0]);
  } catch (err) {
    console.error('ERREUR ENVOI MESSAGE:', err.message);
    res.status(500).json({ erreur: "Erreur lors de l'envoi du message." });
  }
});

module.exports = router;