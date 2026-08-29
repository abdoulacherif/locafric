const express = require('express');
const cors = require('cors');
require('dotenv').config();

const authRoutes = require('./routes/auth');
const biensRoutes = require('./routes/biens');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

app.use('/api/auth', authRoutes);
app.use('/api/biens', biensRoutes);

app.get('/', (req, res) => {
  res.json({ message: 'API LOCAFRIC en ligne.' });
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Serveur LOCAFRIC démarré sur le port ${PORT}`);
  });
}

module.exports = app;
