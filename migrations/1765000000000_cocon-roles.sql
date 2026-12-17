-- Up Migration

-- ═══════════════════════════════════════════════════════════════
-- Rôles : un compte inscrit est un utilisateur (customer), plus un
-- « visiteur » ; le super admin gère les rôles de l'équipe.
-- ═══════════════════════════════════════════════════════════════

ALTER TABLE users ALTER COLUMN role_name SET DEFAULT 'customer';
UPDATE users SET role_name = 'customer' WHERE role_name = 'visiteur';

-- Sans super admin, personne ne pourrait plus nommer d'admin : l'admin le plus ancien le devient
UPDATE users SET role_name = 'super_admin'
WHERE id_user = (
    SELECT id_user FROM users WHERE role_name = 'admin' AND suspended_at IS NULL ORDER BY created_at LIMIT 1
)
AND NOT EXISTS (SELECT 1 FROM users WHERE role_name = 'super_admin');

-- Down Migration

ALTER TABLE users ALTER COLUMN role_name SET DEFAULT 'visiteur';
