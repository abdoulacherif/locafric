-- Schéma de base de données LOCAFRIC

CREATE TABLE IF NOT EXISTS utilisateurs (
    id SERIAL PRIMARY KEY,
    nom_complet VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    mot_de_passe_hash VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL CHECK (role IN ('bailleur', 'locataire', 'admin')),
    date_creation TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS biens (
    id SERIAL PRIMARY KEY,
    bailleur_id INTEGER REFERENCES utilisateurs(id) ON DELETE CASCADE,
    titre VARCHAR(255) NOT NULL,
    pays VARCHAR(100) NOT NULL,
    ville VARCHAR(100) NOT NULL,
    quartier VARCHAR(100) NOT NULL,
    type VARCHAR(100) NOT NULL,
    capacite INTEGER NOT NULL,
    loyer NUMERIC(12, 2) NOT NULL,
    description TEXT,
    disponible BOOLEAN DEFAULT TRUE,
    date_creation TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS photos_bien (
    id SERIAL PRIMARY KEY,
    bien_id INTEGER REFERENCES biens(id) ON DELETE CASCADE,
    url VARCHAR(500) NOT NULL,
    ordre INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS demandes_location (
    id SERIAL PRIMARY KEY,
    bien_id INTEGER REFERENCES biens(id) ON DELETE CASCADE,
    locataire_id INTEGER REFERENCES utilisateurs(id) ON DELETE CASCADE,
    message TEXT,
    statut VARCHAR(20) DEFAULT 'en_attente' CHECK (statut IN ('en_attente', 'acceptee', 'refusee')),
    date_creation TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS contrats (
    id SERIAL PRIMARY KEY,
    bien_id INTEGER REFERENCES biens(id) ON DELETE CASCADE,
    bailleur_id INTEGER REFERENCES utilisateurs(id),
    locataire_id INTEGER REFERENCES utilisateurs(id),
    montant_loyer NUMERIC(12, 2) NOT NULL,
    date_debut DATE NOT NULL,
    signe_bailleur BOOLEAN DEFAULT FALSE,
    signe_locataire BOOLEAN DEFAULT FALSE,
    date_creation TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS paiements (
    id SERIAL PRIMARY KEY,
    contrat_id INTEGER REFERENCES contrats(id) ON DELETE CASCADE,
    montant NUMERIC(12, 2) NOT NULL,
    mois_concerne DATE NOT NULL,
    statut VARCHAR(20) DEFAULT 'en_attente' CHECK (statut IN ('en_attente', 'paye', 'retard')),
    date_paiement TIMESTAMP
);

CREATE TABLE IF NOT EXISTS reparations (
    id SERIAL PRIMARY KEY,
    bien_id INTEGER REFERENCES biens(id) ON DELETE CASCADE,
    locataire_id INTEGER REFERENCES utilisateurs(id),
    description TEXT NOT NULL,
    statut VARCHAR(20) DEFAULT 'en_attente' CHECK (statut IN ('en_attente', 'en_cours', 'resolu')),
    date_creation TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS messages (
    id SERIAL PRIMARY KEY,
    expediteur_id INTEGER REFERENCES utilisateurs(id),
    destinataire_id INTEGER REFERENCES utilisateurs(id),
    contenu TEXT NOT NULL,
    date_envoi TIMESTAMP DEFAULT NOW()
);
