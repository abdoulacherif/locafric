const express = require('express');
const cors = require('cors');
require('dotenv').config();

const authRoutes = require('../src/routes/auth');
const biensRoutes = require('../src/routes/biens');
const localisationsRoutes = require('../src/routes/localisations');

const app = express();

app.use(cors());
app.use(express.json());

app.use((req, res, next) => {
  console.log('DIAGNOSTIC:', req.method, req.originalUrl);
  next();
});

app.use('/api/auth', authRoutes);
app.use('/api/biens', biensRoutes);
app.use('/api/localisations', localisationsRoutes);

app.get('/', (req, res) => {
  res.json({ message: 'API LOCAFRIC en ligne.' });
});

module.exports = app;