require('dotenv').config();
const express = require('express');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  throw new Error('JWT_SECRET manquant ou trop court (32 caractères minimum).');
}

const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(helmet());
app.use(express.json({ limit: '20kb' }));

const limite = (minutes, max, erreur) => rateLimit({
  windowMs: minutes * 60 * 1000,
  limit: max,
  standardHeaders: true,
  legacyHeaders: false,
  message: { erreur }
});

app.use(limite(1, 120, 'Trop de requêtes, ralentis un peu.'));
const limiteAuth = limite(15, 20, 'Trop de tentatives, réessaie dans quelques minutes.');
app.use('/api/auth/inscription', limiteAuth);
app.use('/api/auth/connexion', limiteAuth);

app.use('/api/auth', require('../src/routes/auth'));
app.use('/api/biens', require('../src/routes/biens'));
app.use('/api/localisations', require('../src/routes/localisations'));
app.use('/api/contrats', require('../src/routes/contrats'));
app.use('/api/messages', require('../src/routes/messages'));
app.use('/api/utilisateurs', require('../src/routes/utilisateurs'));

app.get('/', (req, res) => res.json({ message: 'API LOCAFRIC en ligne.' }));

app.use((req, res) => res.status(404).json({ erreur: 'Route introuvable.' }));

app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ erreur: 'Requête invalide.' });
  }
  console.error('ERREUR NON GEREE:', err.message);
  res.status(500).json({ erreur: 'Erreur serveur.' });
});

if (require.main === module) {
  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => console.log(`LOCAFRIC démarré sur le port ${PORT}`));
}

module.exports = app;