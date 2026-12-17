"use strict";
import { isStaff, isSuperAdmin } from "../utils/roles.js";
/**
 * Middleware d'authentification et de gestion de session
 *
 * @module middlewares/authMiddleware
 */

/**
 * Injecte les données de l'utilisateur connecté dans res.locals
 * Cela rend la variable `currentUser` accessible dans toutes les vues EJS
 * Doit être placé après le middleware de session et avant les routes.
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
export const injectUserToLocals = (req, res, next) => {
  const isLoggedIn = Boolean(req.session?.userId);

  res.locals.currentUser = isLoggedIn
    ? {
        id: req.session.userId,
        email: req.session.email,
        pseudo: req.session.pseudo,
        role: req.session.roleName,
        avatar: req.session.avatar,
      }
    : null;

  res.locals.isAdmin = isLoggedIn && isStaff(req.session.roleName);
  res.locals.isSuperAdmin = isLoggedIn && isSuperAdmin(req.session.roleName);

  next();
};

/**
 * Vérifie si l'utilisateur est connecté
 * Si non, redirige vers la page de connexion
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
export const requireAuth = (req, res, next) => {
  if (!req.session.userId) {
    return res.redirect("/login");
  }
  next();
};

/**
 * Vérifie si l'utilisateur est un visiteur (non connecté)
 * Si connecté, redirige vers les reviews
 * Utile pour les pages login/register
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
export const requireGuest = (req, res, next) => {
  if (req.session.userId) {
    return res.redirect("/");
  }

  next();
};

/**
 * Vérifie si l'utilisateur est admin
 * Si non, redirige vers les reviews
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
export const requireAdmin = (req, res, next) => {
  if (!req.session.userId) {
    return res.redirect("/login");
  }

  if (!isStaff(req.session.roleName)) {
    if (req.originalUrl !== "/favicon.ico") {
      req.flash("error", "Accès réservé aux administrateurs.");
    }
    return res.redirect("/");
  }

  next();
};