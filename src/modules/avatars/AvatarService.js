"use strict";

import sharp from "sharp";
import db from "../../config/database.js";

/**
 * Avatars stockés en base (table user_avatars), servis par /avatars/:id.webp.
 */
class AvatarService {
  // Recadre l'image, remplace l'avatar du compte et renvoie sa nouvelle adresse
  static async save(userId, buffer) {
    const image = await sharp(buffer)
      .resize(400, 400, { fit: "cover", position: "center" })
      .webp({ quality: 82 })
      .toBuffer();
    const { rows } = await db.query(
      `WITH saved AS (
         INSERT INTO user_avatars (user_id, image) VALUES ($1, $2)
         ON CONFLICT (user_id) DO UPDATE SET id_avatar = uuidv7(), image = EXCLUDED.image, created_at = NOW()
         RETURNING id_avatar
       )
       UPDATE users SET avatar = '/avatars/' || saved.id_avatar || '.webp', updated_at = NOW()
       FROM saved WHERE id_user = $1
       RETURNING avatar`,
      [userId, image],
    );
    return rows[0].avatar;
  }

  static async findImage(avatarId) {
    const { rows } = await db.query(`SELECT image FROM user_avatars WHERE id_avatar = $1`, [avatarId]);
    return rows[0]?.image ?? null;
  }
}

export default AvatarService;
