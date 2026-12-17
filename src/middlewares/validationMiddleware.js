"use strict";

import { ZodError } from "zod";

/**
 * Middleware de validation basé sur Zod v4
 *
 * @param {import('zod').ZodSchema} schema
 * @returns {import('express').RequestHandler}
 *
 * @see https://zod.dev/
 */
export const validate = (schema) => (req, res, next) => {
  try {
    // ✅ parse valide et retourne les données nettoyées
    req.body = schema.parse(req.body);

    next();
  } catch (error) {
if (error instanceof ZodError) {
  const errors = {};


  for (const issue of error.issues) {
    const field = issue.path[0] || "global";
    errors[field] = issue.message;
  }

  req.session.flash = {
    error: "Veuillez corriger les erreurs ci-dessous.",
  };

  req.session.errors = errors;
  // Jamais de mot de passe en session (la session est stockée en base)
  const { password, _csrf, ...oldInput } = req.body ?? {};
  req.session.oldInput = oldInput;

  // Retour sur le formulaire lui-même (pas sur un Referer fourni par le client)
  return res.redirect(req.originalUrl.split("?")[0]);
}

    next(error); // Erreur technique
  }
};


// Ce fichier définit un middleware de validation des données entrantes avec Zod.
// Son rôle est de vérifier les données d’un formulaire avant que ton controller ne s’exécute.


// Ce middleware permet :

// ✔ valider les données utilisateur
// ✔ éviter les erreurs backend
// ✔ afficher les erreurs dans le formulaire
// ✔ préserver les champs saisis
// ✔ centraliser la validation
