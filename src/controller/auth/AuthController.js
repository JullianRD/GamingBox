"use strict";
import { SESSION_COOKIE_NAME } from "../../config/session.js";

import AuthService from "../../services/AuthService.js";
import { logger } from "../../config/logger.js";
import { isStaff } from "../../utils/roles.js";
import { generateToken } from "../../config/security.js";

class AuthController {
  // Affiche la page d'inscription à l'App
  async showRegister(req, res) {
    res.render("pages/auth/register", {
      title: "Inscription à Cocon",
      csrfToken: generateToken(req, res),
      flash: res.locals.flash || {},
    });
  }

  // Traite la réussite ou l'echec de l'inscription
  async handleRegister(req, res) {
    try {
      await AuthService.register(req.body);

      req.flash("success", "Compte créé, tu peux te connecter.");
      res.redirect("/login");
    } catch (error) {
      req.flash("error", error.message);
      res.redirect("/register");
    }
  }

  // Affiche la page de connexion à l'App
  async showLogin(req, res) {
    res.render("pages/auth/login", {
      title: "Connexion à l'APP Cocon",
      csrfToken: req.csrfToken(),
      flash: res.locals.flash || {},
      logoutSuccess: false,
    });
  }

  // Traite la connexion à l'App
  async handleLogin(req, res) {
    let user;
    try {
      user = await AuthService.login(req.body);
    } catch (error) {
      req.flash("error", error.message || "Erreur lors de la connexion.");
      return res.redirect("/login");
    }

    // Nouvel identifiant de session à la connexion (contre la fixation de session)
    return req.session.regenerate((regenerateError) => {
      if (regenerateError) {
        logger.error({ err: regenerateError }, "Régénération de session impossible");
        return res.redirect("/login");
      }
      req.session.userId = user.id;
      req.session.email = user.email;
      req.session.pseudo = user.pseudo;
      req.session.roleName = user.roleName;
      req.session.avatar = user.avatar;
      req.flash("success", `Bienvenue ${user.pseudo}`);

      return req.session.save((err) => {
        if (err) {
          logger.error({ err }, "Enregistrement de session impossible");
          return res.redirect("/login");
        }
        return res.redirect(isStaff(user.roleName) ? "/admin" : "/");
      });
    });
  }

  // Déconnexion à l'App
  async logout(req, res) {
    try {
      req.session.destroy((error) => {
        if (error) {
          logger.error({ err: error }, "Déconnexion impossible");
          return res.redirect("/");
        }

        res.clearCookie(SESSION_COOKIE_NAME);
        return res.redirect("/login");
      });
    } catch (error) {
      logger.error({ err: error }, "Déconnexion impossible");
      return res.redirect("/");
    }
  }
}

export default new AuthController();