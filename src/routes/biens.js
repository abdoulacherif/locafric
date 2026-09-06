const express = require('express');
const multer = require('multer');
const pool = require('../config/db');
const supabase = require('../config/supabase');
const verifierToken = require('../middleware/auth');

const router = express.Router();

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });

const NOM_BUCKET = 'photos-biens';

router.get('/', async (req, res) => {
  const { pays, ville, quartier } = req.query;
  let requete = 'SELECT * FROM biens WHERE disponible = true';
  const valeurs = [];

  if (pays) {
    valeurs.push(pays);
    requete += ` AND pays = $${valeurs.length}`;
  }
  if (ville) {
    valeurs.push(ville);
    requete += ` AND ville = $${valeurs.length}`;
  }
  if (quartier) {
    valeurs.push(quartier);
    requete += ` AND quartier = $${valeurs.length}`;
  }

  try {
    const resultat = await pool.query(requete, valeurs);
    res.json(resultat.rows);
  } catch (err) {
    console.error('ERREUR RECHERCHE BIENS:', err.message);
    res.status(500).json({ erreur: 'Erreur lors de la recherche des biens : ' + err.message });
  }
});

const express = require('express');
const multer = require('multer');
const pool = require('../config/db');
const supabase = require('../config/supabase');
const verifierToken = require('../middleware/auth');

const router = express.Router();

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });

const NOM_BUCKET = 'photos-biens';

// Recherche publique de biens (tous bailleurs confondus)
router.get('/', async (req, res) => {
  const { pays, ville, quartier } = req.query;
  let requete = 'SELECT * FROM biens WHERE disponible = true';
  const valeurs = [];

  if (pays) {
    valeurs.push(pays);
    requete += ` AND pays = $${valeurs.length}`;
  }
  if (ville) {
    valeurs.push(ville);
    requete += ` AND ville = $${valeurs.length}`;
  }
  if (quartier) {
    valeurs.push(quartier);
    requete += ` AND quartier = $${valeurs.length}`;
  }

  try {
    const resultat = await pool.query(requete, valeurs);
    res.json(resultat.rows);
  } catch (err) {
    console.error('ERREUR RECHERCHE BIENS:', err.message);
    res.status(500).json({ erreur: 'Erreur lors de la recherche des biens : ' + err.message });
  }
});

// Liste uniquement des biens appartenant au bailleur connecté (pour son tableau de bord)
router.get('/mes-biens', verifierToken, async (req, res) => {
  try {
    const resultat = await pool.query(
      'SELECT * FROM biens WHERE bailleur_id = $1 ORDER BY date_creation DESC',
      [req.utilisateur.id]
    );
    res.json(resultat.rows);
  } catch (err) {
    console.error('ERREUR MES BIENS:', err.message);
    res.status(500).json({ erreur: 'Erreur lors de la récupération de vos biens : ' + err.message });
  }
});

// Détail d'un bien, avec toutes ses photos
router.get('/:id', async (req, res) => {
  try {
    const bien = await pool.query('SELECT * FROM biens WHERE id = $1', [req.params.id]);
    if (bien.rows.length === 0) {
      return res.status(404).json({ erreur: 'Bien introuvable.' });
    }
    const photos = await pool.query('SELECT url FROM photos_bien WHERE bien_id = $1 ORDER BY ordre', [req.params.id]);
    res.json({ ...bien.rows[0], photos: photos.rows.map(p => p.url) });
  } catch (err) {
    console.error('ERREUR DETAIL BIEN:', err.message);
    res.status(500).json({ erreur: 'Erreur lors de la récupération du bien : ' + err.message });
  }
});

// Ajout d'un bien par un bailleur, avec plusieurs photos envoyées en parallèle vers Supabase (plus rapide)
router.post('/', verifierToken, upload.array('photos', 10), async (req, res) => {
  try {
    if (!req.utilisateur) {
      console.error('ERREUR AJOUT BIEN: req.utilisateur est absent, token non reconnu.');
      return res.status(401).json({ erreur: 'Authentification invalide, merci de te reconnecter.' });
    }

    if (req.utilisateur.role !== 'bailleur') {
      return res.status(403).json({ erreur: 'Seul un bailleur peut ajouter un bien.' });
    }

    const { titre, pays, ville, quartier, type, capacite, loyer, description } = req.body;

    const resultatBien = await pool.query(
      `INSERT INTO biens (bailleur_id, titre, pays, ville, quartier, type, capacite, loyer, description)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`,
      [req.utilisateur.id, titre, pays, ville, quartier, type, capacite, loyer, description]
    );
    const bienId = resultatBien.rows[0].id;

    if (req.files && req.files.length > 0) {
      // Toutes les photos sont envoyées en même temps (parallèle) plutôt qu'une par une,
      // ce qui accélère nettement l'ajout d'un bien avec plusieurs photos.
      await Promise.all(req.files.map(async (fichier, i) => {
        const nomFichier = `${bienId}/${Date.now()}-${i}-${fichier.originalname}`;

        const { error: erreurUpload } = await supabase.storage
          .from(NOM_BUCKET)
          .upload(nomFichier, fichier.buffer, { contentType: fichier.mimetype });

        if (erreurUpload) throw erreurUpload;

        const { data: urlPublique } = supabase.storage.from(NOM_BUCKET).getPublicUrl(nomFichier);

        await pool.query(
          'INSERT INTO photos_bien (bien_id, url, ordre) VALUES ($1, $2, $3)',
          [bienId, urlPublique.publicUrl, i]
        );
      }));
    }

    res.status(201).json({ id: bienId, message: 'Bien ajouté avec succès.' });
  } catch (err) {
    console.error('ERREUR AJOUT BIEN:', err.message);
    res.status(500).json({ erreur: "Erreur lors de l'ajout du bien : " + err.message });
  }
});

module.exports = router;

router.get('/:id', async (req, res) => {
  try {
    const bien = await pool.query('SELECT * FROM biens WHERE id = $1', [req.params.id]);
    if (bien.rows.length === 0) {
      return res.status(404).json({ erreur: 'Bien introuvable.' });
    }
    const photos = await pool.query('SELECT url FROM photos_bien WHERE bien_id = $1 ORDER BY ordre', [req.params.id]);
    res.json({ ...bien.rows[0], photos: photos.rows.map(p => p.url) });
  } catch (err) {
    console.error('ERREUR DETAIL BIEN:', err.message);
    res.status(500).json({ erreur: 'Erreur lors de la récupération du bien : ' + err.message });
  }
});

// Toute la logique est maintenant dans un seul try/catch, y compris la vérification
// du rôle : ainsi, aucune erreur ne peut faire "planter" la requête sans réponse,
// ce qui évite les timeouts de 5 minutes côté Vercel.
router.post('/', verifierToken, upload.array('photos', 10), async (req, res) => {
  try {
    if (!req.utilisateur) {
      console.error('ERREUR AJOUT BIEN: req.utilisateur est absent, token non reconnu.');
      return res.status(401).json({ erreur: 'Authentification invalide, merci de te reconnecter.' });
    }

    if (req.utilisateur.role !== 'bailleur') {
      return res.status(403).json({ erreur: 'Seul un bailleur peut ajouter un bien.' });
    }

    const { titre, pays, ville, quartier, type, capacite, loyer, description } = req.body;

    const resultatBien = await pool.query(
      `INSERT INTO biens (bailleur_id, titre, pays, ville, quartier, type, capacite, loyer, description)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`,
      [req.utilisateur.id, titre, pays, ville, quartier, type, capacite, loyer, description]
    );
    const bienId = resultatBien.rows[0].id;

    if (req.files && req.files.length > 0) {
      for (let i = 0; i < req.files.length; i++) {
        const fichier = req.files[i];
        const nomFichier = `${bienId}/${Date.now()}-${i}-${fichier.originalname}`;

        const { error: erreurUpload } = await supabase.storage
          .from(NOM_BUCKET)
          .upload(nomFichier, fichier.buffer, { contentType: fichier.mimetype });

        if (erreurUpload) throw erreurUpload;

        const { data: urlPublique } = supabase.storage.from(NOM_BUCKET).getPublicUrl(nomFichier);

        await pool.query(
          'INSERT INTO photos_bien (bien_id, url, ordre) VALUES ($1, $2, $3)',
          [bienId, urlPublique.publicUrl, i]
        );
      }
    }

    res.status(201).json({ id: bienId, message: 'Bien ajouté avec succès.' });
  } catch (err) {
    console.error('ERREUR AJOUT BIEN:', err.message);
    res.status(500).json({ erreur: "Erreur lors de l'ajout du bien : " + err.message });
  }
});

module.exports = router;