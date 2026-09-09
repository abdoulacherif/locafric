const express = require('express');
const cors = require('cors');
require('dotenv').config();

const authRoutes = require('../src/routes/auth');
const biensRoutes = require('../src/routes/biens');
const localisationsRoutes = require('../src/routes/localisations');
const contratsRoutes = require('../src/routes/contrats');
const messagesRoutes = require('../src/routes/messages');
const utilisateursRoutes = require('../src/routes/utilisateurs');

const app = express();

app.use(cors());
app.use(express.json());

app.use('/api/auth', authRoutes);
app.use('/api/biens', biensRoutes);
app.use('/api/localisations', localisationsRoutes);
app.use('/api/contrats', contratsRoutes);
app.use('/api/messages', messagesRoutes);
app.use('/api/utilisateurs', utilisateursRoutes);

app.get('/', (req, res) => {
  res.json({ message: 'API LOCAFRIC en ligne.' });
});

module.exports = app;
