-- Up Migration

-- ═══════════════════════════════════════════════════════════════
-- Avatars en base : le disque de l'hébergeur est effacé à chaque
-- déploiement. Une image par compte (WebP 400 × 400, environ 20 Ko) ;
-- l'identifiant change à chaque envoi, l'adresse peut donc rester en
-- cache indéfiniment dans le navigateur.
-- ═══════════════════════════════════════════════════════════════

CREATE TABLE user_avatars (
    user_id UUID PRIMARY KEY REFERENCES users (id_user) ON DELETE CASCADE,
    id_avatar UUID NOT NULL UNIQUE DEFAULT uuidv7 (),
    image BYTEA NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Down Migration

UPDATE users SET avatar = NULL WHERE avatar LIKE '/avatars/%';
DROP TABLE IF EXISTS user_avatars;
