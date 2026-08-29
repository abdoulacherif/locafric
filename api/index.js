const express = require('express');
const cors = require('cors');
require('dotenv').config();

const authRoutes = require('../src/routes/auth');
const biensRoutes = require('../src/routes/biens');

const app = express();

app.use(cors());
app.use(express.json());

app.use('/api/auth', authRoutes);
app.use('/api/biens', biensRoutes);

app.get('/', (req, res) => {
  res.json({ message: 'API LOCAFRIC en ligne.' });
});

module.exports = app;