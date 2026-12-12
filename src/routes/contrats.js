const express = require('express');
const pool = require('../config/db');
const verifierToken = require('../middleware/auth');

const router = express.Router();
router.use(verifierToken);

const SELECT_CONTRAT = `
  SELECT c.id, c.bien_id, c.bailleur_id, c.locataire_id, c.montant_loyer, c.date_debut,
         c.signe_bailleur, c.signe_locataire, c.date_creation, b.titre AS bien_titre
  FROM contrats c JOIN biens b ON b.id = c.bien_id`;

const entierPositif = (v) => {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : null;
};

function dateValide(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !isNaN(d) && d.toISOString().slice(0, 10) === s;
}

router.post('/', async (req, res) => {
  if (req.utilisateur.role !== 'bailleur') {
    return res.status(403).json({ erreur: 'Seul un bailleur peut créer un contrat.' });
  }
  const bienId = entierPositif(req.body.bienId);
  const locataireId = entierPositif(req.body.locataireId);
  const montant = Number(String(req.body.montantLoyer ?? '').replace(/\s/g, '').replace(',', '.'));
  const { dateDebut } = req.body;

  if (!bienId || !locataireId || locataireId === req.utilisateur.id) {
    return res.status(400).json({ erreur: 'Bien ou locataire invalide.' });
  }
  if (!Number.isFinite(montant) || montant <= 0 || montant >= 1e10) {
    return res.status(400).json({ erreur: 'Montant invalide.' });
  }
  if (!dateValide(dateDebut)) {
    return res.status(400).json({ erreur: 'Date invalide (format AAAA-MM-JJ).' });
  }

  try {
    const bien = await pool.query(
      'SELECT id FROM biens WHERE id = $1 AND bailleur_id = $2',
      [bienId, req.utilisateur.id]
    );
    if (!bien.rows[0]) {
      return res.status(403).json({ erreur: "Ce bien ne t'appartient pas." });
    }
    const loc = await pool.query('SELECT id FROM utilisateurs WHERE id = $1', [locataireId]);
    if (!loc.rows[0]) {
      return res.status(404).json({ erreur: 'Locataire introuvable.' });
    }

    const ins = await pool.query(
      `INSERT INTO contrats (bien_id, bailleur_id, locataire_id, montant_loyer, date_debut)
       VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      [bienId, req.utilisateur.id, locataireId, montant, dateDebut]
    );
    const r = await pool.query(`${SELECT_CONTRAT} WHERE c.id = $1`, [ins.rows[0].id]);
    res.status(201).json(r.rows[0]);
  } catch (err) {
    console.error('ERREUR CREATION CONTRAT:', err.message);
    res.status(500).json({ erreur: 'Erreur lors de la création du contrat.' });
  }
});

router.get('/', async (req, res) => {
  try {
    const r = await pool.query(
      `${SELECT_CONTRAT}
       WHERE c.bailleur_id = $1 OR c.locataire_id = $1
       ORDER BY c.date_creation DESC`,
      [req.utilisateur.id]
    );
    res.json(r.rows);
  } catch (err) {
    console.error('ERREUR LISTE CONTRATS:', err.message);
    res.status(500).json({ erreur: 'Erreur lors de la récupération des contrats.' });
  }
});

// Chacun ne peut signer que son propre côté, et seulement sur ses contrats
router.post('/:id/signer', async (req, res) => {
  const id = entierPositif(req.params.id);
  if (!id) return res.status(400).json({ erreur: 'Identifiant invalide.' });
  try {
    const maj = await pool.query(
      `UPDATE contrats SET
         signe_bailleur = signe_bailleur OR (bailleur_id = $2),
         signe_locataire = signe_locataire OR (locataire_id = $2)
       WHERE id = $1 AND (bailleur_id = $2 OR locataire_id = $2)
       RETURNING id`,
      [id, req.utilisateur.id]
    );
    if (!maj.rows[0]) {
      return res.status(404).json({ erreur: 'Contrat introuvable.' });
    }
    const r = await pool.query(`${SELECT_CONTRAT} WHERE c.id = $1`, [id]);
    res.json(r.rows[0]);
  } catch (err) {
    console.error('ERREUR SIGNATURE:', err.message);
    res.status(500).json({ erreur: 'Erreur lors de la signature.' });
  }
});

module.exports = router;