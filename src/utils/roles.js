"use strict";

/**
 * Rôles et hiérarchie des droits.
 * - customer (et l'ancien « visiteur ») : utilisateur
 * - admin : modération (signalements, commentaires, catalogue, suspension des utilisateurs)
 * - super_admin : tout ce que fait un admin, plus la gestion des rôles (nommer ou retirer un admin)
 */
export const ROLE_LABELS = {
  customer: "Utilisateur",
  admin: "Administrateur",
  super_admin: "Super administrateur",
};

// Rôles proposés dans l'admin (filtre et changement de rôle)
export const ROLES = Object.keys(ROLE_LABELS);

const RANK = { visiteur: 0, customer: 0, admin: 1, super_admin: 2 };

export const roleLabel = (role) => ROLE_LABELS[role] ?? ROLE_LABELS.customer;
export const isStaff = (role) => (RANK[role] ?? 0) >= RANK.admin;
export const isSuperAdmin = (role) => role === "super_admin";
