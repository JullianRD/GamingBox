"use strict";

import UserRepository from "../repositories/PgUserRepository.js";
import db from "../config/database.js";
import { AppError } from "../utils/AppError.js";
import { hashPassword, verifyPassword } from "../utils/passwordHelper.js";

// Gestion du compte utilisateur (profil de l'utilisateur connecté)

class UserService {
  // Permet d'afficher le profil de l'utilisateur
  static async getProfileById(userId) {
    if (!userId) {
      throw new Error("Utilisateur non authentifié.");
    }

    const user = await UserRepository.findById(userId);

    if (!user) {
      throw new Error("Utilisateur introuvable.");
    }

    return user;
  }

  // Récupérer un profil par son Id

  // Mettre à jour une info ou plusieurs du profil utilisateur
  static async updateProfile(userId, data, avatarPath = null) {
    const currentUser = await UserRepository.findById(userId);

    if (!currentUser) {
      throw new Error("Utilisateur introuvable.");
    }

    const pseudo = data.pseudo?.trim();
    const biographie = data.biographie?.trim() || null;

    if (!pseudo) {
      throw new Error("Le pseudo est requis.");
    }
    // Mêmes règles qu'à l'inscription (le pseudo sert d'adresse de profil : /u/pseudo)
    if (pseudo.length < 3 || pseudo.length > 50 || !/^[a-zA-Z0-9._-]+$/.test(pseudo)) {
      throw new Error("Le pseudo fait 3 à 50 caractères : lettres, chiffres, ., _ et -.");
    }
    if (biographie && biographie.length > 500) {
      throw new Error("La biographie fait 500 caractères au maximum.");
    }

    const pseudoAlreadyUsed = await UserRepository.existByPseudo(pseudo);

    if (
      pseudoAlreadyUsed &&
      pseudo.toLowerCase() !== currentUser.pseudo?.toLowerCase()
    ) {
      throw new Error("Ce pseudo est déjà utilisé.");
    }

    const avatar = avatarPath || currentUser.avatar || null;

    return UserRepository.update(userId, {
      pseudo,
      avatar,
      biographie,
    });
  }

  // Suppression définitive du compte (RGPD)

  static async changePassword(userId, keepSessionId, { currentPassword, newPassword, confirmPassword } = {}) {
    const user = await UserRepository.findById(userId);
    if (!user) throw new AppError("Utilisateur introuvable.", 404);
    if (!currentPassword || !(await verifyPassword(user.passwordHash, String(currentPassword)))) {
      throw new AppError("Mot de passe actuel incorrect.", 400);
    }
    const next = String(newPassword ?? "");
    if (next.length < 8 || next.length > 100) throw new AppError("Le nouveau mot de passe fait 8 à 100 caractères.", 400);
    if (next !== String(confirmPassword ?? "")) throw new AppError("La confirmation ne correspond pas.", 400);
    if (next === String(currentPassword)) throw new AppError("Choisis un mot de passe différent de l'actuel.", 400);
    await db.query(`UPDATE users SET password_hash = $2 WHERE id_user = $1`, [userId, await hashPassword(next)]);
    await db.query(`DELETE FROM user_sessions WHERE sess->>'userId' = $1 AND sid <> $2`, [userId, keepSessionId]);
  }

  // Mot de passe exigé ; le dernier super admin ne peut pas disparaître ; toutes ses sessions sont fermées
  static async deleteAccount(userId, password) {
    const user = await UserRepository.findById(userId);
    if (!user) throw new AppError("Utilisateur introuvable.", 404);
    const withHash = await UserRepository.findByEmail(user.email);
    if (!password || !(await verifyPassword(withHash.passwordHash, String(password)))) {
      throw new AppError("Mot de passe incorrect : le compte n'a pas été supprimé.", 400);
    }
    if (user.roleName === "super_admin") {
      const { rows } = await db.query(`SELECT COUNT(*)::int AS n FROM users WHERE role_name = 'super_admin' AND suspended_at IS NULL`);
      if (rows[0].n <= 1) throw new AppError("Tu es le dernier super administrateur : nomme quelqu'un d'autre avant de partir.", 400);
    }
    await db.query(`DELETE FROM user_sessions WHERE sess->>'userId' = $1`, [userId]);
    return UserRepository.delete(userId);
  }
}

export default UserService;

// Faire userRepository.updateAvatar(userId, avatarPath) (et avatar dans la table utilisateur)