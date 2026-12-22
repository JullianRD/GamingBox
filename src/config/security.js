"use strict";

import helmet from "helmet";
import cors from "cors";
import rateLimit, { ipKeyGenerator } from "express-rate-limit";
import cookieParser from "cookie-parser";
import { doubleCsrf } from "csrf-csrf";
import logger from "./logger.js";

const isTestEnv = process.env.NODE_ENV === "test";

if (!isTestEnv && !process.env.CSRF_SECRET) {
  throw new Error("❌ CSRF_SECRET manquant. Ajoute-le dans ton fichier .env");
}

export const securityHeaders = helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      // Aucun script en ligne dans les vues : seuls les fichiers servis par Cocon s'exécutent
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com"],
      imgSrc: ["'self'", "data:", "https:"],
      // Extraits audio du blindtest (Deezer)
      mediaSrc: ["'self'", "https://*.dzcdn.net"],
      frameAncestors: ["'none'"],
      // En local (http://localhost, réseau de la maison), pas de bascule forcée en https
      upgradeInsecureRequests: process.env.NODE_ENV === "production" ? [] : null,
    },
  },
});

export const corsConfig = cors({
  origin: process.env.APP_FRONTEND_URL || process.env.RENDER_EXTERNAL_URL || "http://localhost:3000",
  credentials: true,
});

export const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 1000,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => req.ip === "127.0.0.1",
});

// Connexion et inscription : 10 échecs par heure et par IP (les réussites ne comptent pas)
// Connexion et inscription : 10 essais ratés par heure et par IP.
// Une connexion ratée répond par une redirection (302) : seul un utilisateur réellement connecté compte comme réussite.
export const authLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 10,
  skipSuccessfulRequests: true,
  requestWasSuccessful: (req) => Boolean(req.session?.userId),
  standardHeaders: true,
  legacyHeaders: false,
  message: "Trop de tentatives de connexion. Réessaie plus tard.",
});

// Même compte visé depuis plusieurs IP : 20 essais ratés par heure et par adresse e-mail
export const accountLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 20,
  skipSuccessfulRequests: true,
  requestWasSuccessful: (req) => Boolean(req.session?.userId),
  keyGenerator: (req) => `compte:${String(req.body?.email ?? "").trim().toLowerCase().slice(0, 255)}`,
  standardHeaders: true,
  legacyHeaders: false,
  message: "Trop de tentatives sur ce compte. Réessaie plus tard.",
});

// Actions visibles par les autres (commentaires, recommandations, abonnements, signalements, changement de mot de passe) :
// 60 par tranche de 10 minutes et par compte, contre le spam
export const writeLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 60,
  keyGenerator: (req) => (req.session?.userId ? `user:${req.session.userId}` : ipKeyGenerator(req.ip ?? "")),
  standardHeaders: true,
  legacyHeaders: false,
  message: "Tu vas un peu vite : réessaie dans quelques minutes.",
});

let generateCsrfToken;
let doubleCsrfProtection;
let invalidCsrfTokenError;

if (!isTestEnv) {
  const csrf = doubleCsrf({
    getSecret: () => process.env.CSRF_SECRET,

    // À remplacer plus tard par un vrai identifiant de session/utilisateur
    // Connecté : jeton lié à la session ; visiteur (connexion, inscription) : lié à l'IP
    getSessionIdentifier: (req) => (req.session?.userId ? req.sessionID : req.ip || "visiteur"),

    cookieName: process.env.NODE_ENV === "production" ? "__Host-csrf" : "csrf",

    cookieOptions: {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
    },

    // IMPORTANT pour les formulaires SSR
    // Formulaires classiques (champ _csrf) ou requêtes htmx (en-tête posé par le layout)
    getCsrfTokenFromRequest: (req) => req.body?._csrf || req.get("X-CSRF-Token"),

    errorConfig: {
      statusCode: 403,
      message: "invalid csrf token",
      code: "EBADCSRFTOKEN",
    },
  });

  generateCsrfToken = csrf.generateCsrfToken;
  doubleCsrfProtection = csrf.doubleCsrfProtection;
  invalidCsrfTokenError = csrf.invalidCsrfTokenError;
} else {
  generateCsrfToken = () => "test-token";
  doubleCsrfProtection = (req, res, next) => next();
  invalidCsrfTokenError = null;
}

export function generateToken(req, res) {
  return generateCsrfToken(req, res);
}

export { doubleCsrfProtection, invalidCsrfTokenError };

export const cookieParserMiddleware = cookieParser();