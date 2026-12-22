"use strict";

import { Router } from "express";
import { validate } from "../../middlewares/validationMiddleware.js";
import { injectCsrfToken } from "../../middlewares/csrfMiddleware.js";

import { schemas as authSchemas } from "../../validators/userValidator.js";
import AuthController from "../../controller/auth/AuthController.js";
import { requireGuest, requireAuth } from "../../middlewares/authMiddleware.js";
import { generateToken, authLimiter, accountLimiter, doubleCsrfProtection } from "../../config/security.js";

const router = Router();

// Routes pour authentifier et enregistrer l'utilisateur connecté

// Inscription

router.get(
  "/register",
  requireGuest,
  injectCsrfToken(generateToken),
  AuthController.showRegister,
);

router.post(
  "/register",
  authLimiter,
  requireGuest,
  doubleCsrfProtection,
  validate(authSchemas.register),
  AuthController.handleRegister,
);

// Connexion

router.get(
  "/login",
  requireGuest,
  injectCsrfToken(generateToken),
  AuthController.showLogin,
);

router.post(
  "/login",
  authLimiter,
  accountLimiter,
  requireGuest,
  doubleCsrfProtection,
  validate(authSchemas.login),
  AuthController.handleLogin,
);

// Déconnexion
router.post(
  "/logout",
  requireAuth,
  doubleCsrfProtection,
  AuthController.logout,
);

export default router;