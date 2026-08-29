const express = require('express');
const localisations = require('../data/localisations');

const router = express.Router();

// Renvoie la liste complète pays/villes/quartiers avec drapeaux
router.get('/', (req, res) => {
  res.json(localisations);
});

module.exports = router;