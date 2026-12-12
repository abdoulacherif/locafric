const express = require('express');
const crypto = require('crypto');
const pool = require('../config/db');
const supabase = require('../config/supabase');
const verifierToken = require('../middleware/auth');

const router = express.Router();
const NOM_BUCKET = 'photos-biens';
const MAX_PHOTOS = 10;
const COLONNES = 'id, bailleur_id, titre, pays, ville, quartier, type, capacite, loyer';

const entierPositif = (v) => {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : null;
};
const texte = (v, max) => String(v ?? '').trim().slice(0, max);

function exigerBailleur(req, res, next) {
  if (req.utilisateur.role !== 'bailleur') {
    return res.status(403).json({ erreur: 'Réservé aux bailleurs.' });
  }
  next();
}

// Recherche publique
router.get('/', async (req, res) => {
  const filtres = ['disponible = true'];
  const valeurs = [];
  for (const champ of ['pays', 'ville', 'quartier']) {
    const v = texte(req.query[champ], 100);
    if (v) {
      valeurs.push(v);
      filtres.push(`${champ} = $${valeurs.length}`);
    }
  }
  try {
    const r = await pool.query(
      `SELECT ${COLONNES} FROM biens WHERE ${filtres.join(' AND ')}
       ORDER BY date_creation DESC LIMIT 100`,
      valeurs
    );
    res.json(r.rows);
  } catch (err) {
    console.error('ERREUR RECHERCHE BIENS:', err.message);
    res.status(500).json({ erreur: 'Erreur lors de la recherche.' });
  }
});

// Biens du bailleur connecté
router.get('/mes-biens', verifierToken, async (req, res) => {
  try {
    const r = await pool.query(
      `SELECT ${COLONNES} FROM biens WHERE bailleur_id = $1 ORDER BY date_creation DESC`,
      [req.utilisateur.id]
    );
    res.json(r.rows);
  } catch (err) {
    console.error('ERREUR MES BIENS:', err.message);
    res.status(500).json({ erreur: 'Erreur lors de la récupération de vos biens.' });
  }
});

// Liens d'envoi sécurisés (un par photo) vers Supabase Storage
router.post('/photos/urls', verifierToken, exigerBailleur, async (req, res) => {
  const nombre = entierPositif(req.body.nombre);
  if (!nombre || nombre > MAX_PHOTOS) {
    return res.status(400).json({ erreur: `Nombre de photos invalide (1 à ${MAX_PHOTOS}).` });
  }
  try {
    const envois = await Promise.all(
      Array.from({ length: nombre }, async () => {
        const chemin = `${req.utilisateur.id}/${crypto.randomUUID()}.jpg`;
        const { data, error } = await supabase.storage
          .from(NOM_BUCKET)
          .createSignedUploadUrl(chemin);
        if (error) throw error;
        return { chemin, urlEnvoi: data.signedUrl };
      })
    );
    res.json(envois);
  } catch (err) {
    console.error('ERREUR URLS PHOTOS:', err.message);
    res.status(500).json({ erreur: "Impossible de préparer l'envoi des photos." });
  }
});

// Détail d'un bien
router.get('/:id', async (req, res) => {
  const id = entierPositif(req.params.id);
  if (!id) return res.status(400).json({ erreur: 'Identifiant invalide.' });
  try {
    const bien = await pool.query(`SELECT ${COLONNES}, description FROM biens WHERE id = $1`, [id]);
    if (!bien.rows[0]) return res.status(404).json({ erreur: 'Bien introuvable.' });
    const photos = await pool.query(
      'SELECT url FROM photos_bien WHERE bien_id = $1 ORDER BY ordre',
      [id]
    );
    res.json({ ...bien.rows[0], photos: photos.rows.map((p) => p.url) });
  } catch (err) {
    console.error('ERREUR DETAIL BIEN:', err.message);
    res.status(500).json({ erreur: 'Erreur lors de la récupération du bien.' });
  }
});

// Création d'un bien (JSON) : les photos sont déjà dans Supabase, on reçoit leurs chemins
router.post('/', verifierToken, exigerBailleur, async (req, res) => {
  const titre = texte(req.body.titre, 150);
  const pays = texte(req.body.pays, 100);
  const ville = texte(req.body.ville, 100);
  const quartier = texte(req.body.quartier, 100);
  const type = texte(req.body.type, 100);
  const description = texte(req.body.description, 2000);
  const capacite = entierPositif(req.body.capacite);
  const loyer = Number(String(req.body.loyer ?? '').replace(/\s/g, '').replace(',', '.'));

  if (!titre || !pays || !ville || !type) {
    return res.status(400).json({ erreur: 'Titre, pays, ville et type sont requis.' });
  }
  if (!capacite || capacite > 100) {
    return res.status(400).json({ erreur: 'Capacité invalide.' });
  }
  if (!Number.isFinite(loyer) || loyer <= 0 || loyer >= 1e10) {
    return res.status(400).json({ erreur: 'Loyer invalide.' });
  }

  const photos = Array.isArray(req.body.photos) ? req.body.photos : [];
  const modele = new RegExp(`^${req.utilisateur.id}/[0-9a-f-]{36}\\.jpg$`);
  if (
    photos.length > MAX_PHOTOS ||
    new Set(photos).size !== photos.length ||
    !photos.every((p) => typeof p === 'string' && modele.test(p))
  ) {
    return res.status(400).json({ erreur: 'Photos invalides.' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const r = await client.query(
      `INSERT INTO biens (bailleur_id, titre, pays, ville, quartier, type, capacite, loyer, description)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`,
      [req.utilisateur.id, titre, pays, ville, quartier, type, capacite, loyer, description]
    );
    const bienId = r.rows[0].id;

    for (let i = 0; i < photos.length; i++) {
      const { data } = supabase.storage.from(NOM_BUCKET).getPublicUrl(photos[i]);
      await client.query(
        'INSERT INTO photos_bien (bien_id, url, ordre) VALUES ($1, $2, $3)',
        [bienId, data.publicUrl, i]
      );
    }
    await client.query('COMMIT');
    res.status(201).json({ id: bienId, message: 'Bien ajouté avec succès.' });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('ERREUR AJOUT BIEN:', err.message);
    res.status(500).json({ erreur: "Erreur lors de l'ajout du bien." });
  } finally {
    client.release();
  }
});

module.exports = router;