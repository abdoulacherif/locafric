const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');

const router = express.Router();

router.post('/inscription', async (req, res) => {
  const { nomComplet, email, motDePasse, role } = req.body;

  if (!nomComplet || !email || !motDePasse || !role) {
    return res.status(400).json({ erreur: 'Tous les champs sont requis.' });
  }

  try {
    const motDePasseHash = await bcrypt.hash(motDePasse, 10);

    const resultat = await pool.query(
      `INSERT INTO utilisateurs (nom_complet, email, mot_de_passe_hash, role)
       VALUES ($1, $2, $3, $4) RETURNING id, nom_complet, email, role`,
      [nomComplet, email, motDePasseHash, role]
    );

    const utilisateur = resultat.rows[0];
    const token = jwt.sign(
      { id: utilisateur.id, role: utilisateur.role },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.status(201).json({ utilisateur, token });
  } catch (err) {
    console.error('ERREUR INSCRIPTION:', err.message);
    if (err.code === '23505') {
      return res.status(409).json({ erreur: 'Cet email est déjà utilisé.' });
    }
    res.status(500).json({ erreur: 'Erreur serveur lors de l\'inscription.' });
  }
});

router.post('/connexion', async (req, res) => {
  const { email, motDePasse } = req.body;

  try {
    const resultat = await pool.query('SELECT * FROM utilisateurs WHERE email = $1', [email]);
    const utilisateur = resultat.rows[0];

    if (!utilisateur) {
      return res.status(401).json({ erreur: 'Email ou mot de passe incorrect.' });
    }

    const motDePasseValide = await bcrypt.compare(motDePasse, utilisateur.mot_de_passe_hash);
    if (!motDePasseValide) {
      return res.status(401).json({ erreur: 'Email ou mot de passe incorrect.' });
    }

    const token = jwt.sign(
      { id: utilisateur.id, role: utilisateur.role },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.json({
      utilisateur: {
        id: utilisateur.id,
        nomComplet: utilisateur.nom_complet,
        email: utilisateur.email,
        role: utilisateur.role
      },
      token
    });
  } catch (err) {
    console.error('ERREUR CONNEXION:', err.message);
    res.status(500).json({ erreur: 'Erreur serveur lors de la connexion.' });
  }
});

// Fonction commune pour changer le rôle et renvoyer un nouveau token à jour
async function changerRole(req, res, nouveauRole) {
  const enTete = req.headers['authorization'];
  const token = enTete && enTete.split(' ')[1];
  if (!token) {
    return res.status(401).json({ erreur: 'Non authentifié.' });
  }

  try {
    const decode = jwt.verify(token, process.env.JWT_SECRET);
    const resultat = await pool.query(
      `UPDATE utilisateurs SET role = $2 WHERE id = $1 RETURNING id, nom_complet, email, role`,
      [decode.id, nouveauRole]
    );
    const utilisateur = resultat.rows[0];
    const nouveauToken = jwt.sign(
      { id: utilisateur.id, role: utilisateur.role },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );
    res.json({
      utilisateur: {
        id: utilisateur.id,
        nomComplet: utilisateur.nom_complet,
        email: utilisateur.email,
        role: utilisateur.role
      },
      token: nouveauToken
    });
  } catch (err) {
    console.error('ERREUR CHANGEMENT DE ROLE:', err.message);
    res.status(500).json({ erreur: 'Erreur lors du changement de rôle : ' + err.message });
  }
}

// Passer de locataire à bailleur, de façon permanente
router.post('/devenir-bailleur', (req, res) => changerRole(req, res, 'bailleur'));

// Repasser de bailleur à locataire, de façon permanente
router.post('/redevenir-locataire', (req, res) => changerRole(req, res, 'locataire'));

module.exports = router;
