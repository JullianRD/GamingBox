#!/usr/bin/env node
// Données de démo Cocon : comptes (super admin, admin, utilisateurs), catalogue
// multi-catégories et bibliothèques réalistes. Rejouable : les comptes de démo
// (@cocon.dev) sont recréés à chaque lancement, le catalogue est mis à jour.
//
//   node scripts/seed_demo.js            (DATABASE_URL du .env)
//
// Refuse de tourner en production. Mot de passe commun : DEMO_PASSWORD
// (par défaut « cocon-demo-2026 »), à ne jamais réutiliser ailleurs.
import "dotenv/config";
import pg from "pg";
import { hashPassword } from "../src/utils/passwordHelper.js";
import { CATALOG, ENTITIES } from "../database/demo/catalog.js";

if (process.env.NODE_ENV === "production") {
  console.error("seed_demo refuse de tourner avec NODE_ENV=production.");
  process.exit(1);
}

// Mot de passe connu de tous : jamais sur une base en ligne, sauf branche de test assumée
const dbHost = new URL(process.env.DATABASE_URL || "postgresql://localhost").hostname;
if (!["localhost", "127.0.0.1", "[::1]", ""].includes(dbHost) && !(process.env.DEMO_ALLOW_REMOTE === "true" && process.env.DEMO_PASSWORD)) {
  console.error(`seed_demo refuse la base distante ${dbHost}. Pour une base de test en ligne : DEMO_ALLOW_REMOTE=true et un DEMO_PASSWORD à toi.`);
  process.exit(1);
}

const PASSWORD = process.env.DEMO_PASSWORD || "cocon-demo-2026";

export const DEMO_USERS = [
  { pseudo: "Cocon_Super", email: "superadmin@cocon.dev", role: "super_admin", likes: ["game", "movie", "book"], bio: "Super administrateur de démo." },
  { pseudo: "Cocon_Admin", email: "admin@cocon.dev", role: "admin", likes: ["series", "anime"], bio: "Administrateur de démo." },
  { pseudo: "AlexPlayer", email: "alex@cocon.dev", likes: ["game", "game", "anime"], bio: "Roguelikes, RPG et soirées coop." },
  { pseudo: "Lea_Cine", email: "lea@cocon.dev", likes: ["movie", "movie", "series"], bio: "Deux films par semaine minimum." },
  { pseudo: "Hugo.Lit", email: "hugo@cocon.dev", likes: ["book", "book", "manga"], bio: "SF, fantasy et classiques." },
  { pseudo: "Mina-Otaku", email: "mina@cocon.dev", likes: ["anime", "manga", "music"], bio: "Openings en boucle." },
  { pseudo: "Sam_Beats", email: "sam@cocon.dev", likes: ["music", "music", "movie"], bio: "Vinyles et playlists." },
  { pseudo: "Ines_Series", email: "ines@cocon.dev", likes: ["series", "series", "book"], bio: "Binge-watcheuse assumée." },
  { pseudo: "Tom_Retro", email: "tom@cocon.dev", likes: ["game", "movie", "music"], bio: "Rétro et indés.", private: true },
  { pseudo: "Nora_Discrete", email: "nora@cocon.dev", likes: ["book", "anime"], bio: "Compte suspendu pour la démo.", suspended: true },
];

const REVIEWS = {
  good: [
    "Une claque, je ne m'en remets pas.",
    "Tout est maîtrisé, du début à la fin.",
    "Je le conseille à tout le monde, vraiment.",
    "Un coup de cœur, je le referai sans hésiter.",
    "La fin m'a laissé sans voix.",
  ],
  mid: ["Bien, mais un peu long par moments.", "Sympa sans plus, je m'attendais à mieux.", "Quelques belles idées, une exécution inégale."],
  bad: ["Pas pour moi, j'ai décroché vite.", "Je n'ai pas compris l'engouement."],
};
const TAGS = ["coop", "à revoir", "chill", "pépite", "en famille", "soirée", "cadeau"];
const STATUSES = ["completed", "completed", "completed", "in_progress", "planned", "planned", "paused", "dropped"];

// Générateur pseudo-aléatoire déterministe : les mêmes données à chaque lancement
let seed = 20261217;
const rand = () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};
const pick = (list) => list[Math.floor(rand() * list.length)];
const daysAgo = (n) => new Date(Date.now() - n * 86_400_000);
const isoDay = (date) => date.toISOString().slice(0, 10);

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });

async function main() {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    // ── Catalogue ──
    const itemIds = new Map();
    for (const item of CATALOG) {
      const { rows } = await client.query(
        `INSERT INTO items (item_type, source, external_id, title, release_date, genres, metadata, fetched_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
         ON CONFLICT (source, external_id) DO UPDATE
           SET title = EXCLUDED.title, genres = EXCLUDED.genres,
               metadata = items.metadata || EXCLUDED.metadata, fetched_at = NOW()
         RETURNING id_item`,
        [item.type, item.source, item.externalId, item.title, item.date, item.genres, { ...item.metadata, detailed: true, demo: true }],
      );
      itemIds.set(`${item.source}:${item.externalId}`, { id: rows[0].id_item, ...item });
    }

    for (const group of ENTITIES) {
      const item = itemIds.get(group.item.join(":"));
      for (const [index, name] of group.names.entries()) {
        const { rows } = await client.query(
          `INSERT INTO entities (entity_kind, source, external_id, name) VALUES ($1, $2, $3, $4)
           ON CONFLICT (source, entity_kind, external_id) DO UPDATE SET name = EXCLUDED.name RETURNING id_entity`,
          [group.kind, "demo", `${group.item[1]}-${index}`, name],
        );
        await client.query(
          `INSERT INTO item_entities (item_id, entity_id, position) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`,
          [item.id, rows[0].id_entity, index + 1],
        );
      }
      await client.query(`UPDATE items SET metadata = metadata || '{"entitiesFetchedAt": "demo"}' WHERE id_item = $1`, [item.id]);
    }

    // ── Comptes (recréés à chaque lancement) ──
    await client.query(`DELETE FROM user_sessions WHERE sess->>'email' LIKE '%@cocon.dev'`);
    await client.query(`DELETE FROM users WHERE email LIKE '%@cocon.dev'`);
    const passwordHash = await hashPassword(PASSWORD);
    const users = [];
    for (const [index, u] of DEMO_USERS.entries()) {
      const { rows } = await client.query(
        `INSERT INTO users (email, password_hash, pseudo, biographie, role_name, gdpr_consent, gdpr_consent_date,
                            is_public, suspended_at, suspended_reason, created_at, last_login_at)
         VALUES ($1, $2, $3, $4, $5, true, NOW(), $6, $7, $8, $9, $10) RETURNING id_user`,
        [
          u.email, passwordHash, u.pseudo, u.bio, u.role ?? "customer", !u.private,
          u.suspended ? daysAgo(2) : null, u.suspended ? "Démo : spam de commentaires" : null,
          daysAgo(120 - index * 7), daysAgo(index % 4),
        ],
      );
      users.push({ ...u, id: rows[0].id_user });
    }

    // ── Bibliothèques ──
    const catalog = [...itemIds.values()];
    const entriesByUser = new Map();
    for (const user of users) {
      const preferred = catalog.filter((item) => user.likes.includes(item.type));
      const others = catalog.filter((item) => !user.likes.includes(item.type));
      const chosen = new Set();
      const target = 18 + Math.floor(rand() * 14);
      while (chosen.size < target) chosen.add(rand() < 0.8 ? pick(preferred) : pick(others));

      const tagIds = new Map();
      const entries = [];
      for (const item of chosen) {
        const status = pick(STATUSES);
        const done = status === "completed";
        const rating = done || status === "dropped" || (status === "in_progress" && rand() < 0.4)
          ? Math.max(1, Math.min(10, Math.round(status === "dropped" ? 2 + rand() * 4 : 5 + rand() * 5)))
          : null;
        const review = rating && rand() < 0.45
          ? pick(rating >= 8 ? REVIEWS.good : rating >= 5 ? REVIEWS.mid : REVIEWS.bad)
          : null;
        const started = status === "planned" ? null : daysAgo(20 + Math.floor(rand() * 300));
        const finished = done ? new Date(Math.min(Date.now(), started.getTime() + (5 + rand() * 60) * 86_400_000)) : null;
        const createdAt = started ?? daysAgo(Math.floor(rand() * 90));
        const { rows } = await client.query(
          `INSERT INTO user_items (user_id, item_id, status, rating, review, is_favorite, started_at, finished_at, created_at, volumes_total)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING id_user_item`,
          [
            user.id, item.id, status, rating, review, Boolean(rating >= 9 && rand() < 0.6),
            started && isoDay(started), finished && isoDay(finished), createdAt,
            item.type === "manga" ? item.metadata.volumes : null,
          ],
        );
        const entry = { id: rows[0].id_user_item, item, status, rating, review };
        entries.push(entry);

        await client.query(
          `INSERT INTO activities (user_id, kind, user_item_id, item_id, payload, created_at) VALUES ($1, 'added', $2, $3, $4, $5)`,
          [user.id, entry.id, item.id, { status }, createdAt],
        );
        if (rating) {
          await client.query(
            `INSERT INTO activities (user_id, kind, user_item_id, item_id, payload, created_at) VALUES ($1, 'rated', $2, $3, $4, $5)`,
            [user.id, entry.id, item.id, { rating }, finished ?? createdAt],
          );
        }
        if (review) {
          await client.query(
            `INSERT INTO activities (user_id, kind, user_item_id, item_id, payload, created_at) VALUES ($1, 'reviewed', $2, $3, $4, $5)`,
            [user.id, entry.id, item.id, { excerpt: review }, finished ?? createdAt],
          );
        }

        // Tomes possédés / lus pour les mangas
        if (item.type === "manga" && status !== "planned") {
          const owned = Math.max(1, Math.floor(item.metadata.volumes * (0.3 + rand() * 0.7)));
          const read = done ? owned : Math.floor(owned * rand());
          for (let n = 1; n <= owned; n++) {
            await client.query(`INSERT INTO entry_volumes (user_item_id, number, state) VALUES ($1, $2, $3)`, [
              entry.id, n, n <= read ? "read" : "owned",
            ]);
          }
        }

        if (rand() < 0.25) {
          const name = pick(TAGS);
          if (!tagIds.has(name)) {
            const { rows: tag } = await client.query(`INSERT INTO tags (tag_name, user_id) VALUES ($1, $2) RETURNING id_tag`, [name, user.id]);
            tagIds.set(name, tag[0].id_tag);
          }
          await client.query(`INSERT INTO user_item_tags (user_item_id, tag_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [entry.id, tagIds.get(name)]);
        }
      }
      entriesByUser.set(user.id, entries);

      // Une liste publique « Top » et une liste privée « À découvrir »
      const top = entries.filter((e) => e.rating >= 8).slice(0, 8);
      const later = entries.filter((e) => e.status === "planned").slice(0, 6);
      for (const [title, slug, isPublic, picks] of [
        [`Le top de ${user.pseudo}`, "top", true, top],
        ["À découvrir cet hiver", "a-decouvrir", false, later],
      ]) {
        if (!picks.length) continue;
        const { rows } = await client.query(
          `INSERT INTO lists (user_id, title, slug, description, is_public) VALUES ($1, $2, $3, $4, $5) RETURNING id_list`,
          [user.id, title, slug, isPublic ? "Mes indispensables, toutes catégories." : null, isPublic],
        );
        for (const [position, e] of picks.entries()) {
          await client.query(`INSERT INTO list_items (list_id, item_id, position) VALUES ($1, $2, $3)`, [rows[0].id_list, e.item.id, position]);
        }
      }
    }

    // ── Social : abonnements, commentaires, recommandations ──
    const active = users.filter((u) => !u.suspended);
    for (const follower of active) {
      for (const followed of active) {
        if (follower.id === followed.id || rand() > 0.45) continue;
        await client.query(`INSERT INTO follows (follower_id, followed_id, created_at) VALUES ($1, $2, $3)`, [follower.id, followed.id, daysAgo(Math.floor(rand() * 60))]);
        await client.query(`INSERT INTO activities (user_id, kind, target_user_id, created_at) VALUES ($1, 'followed', $2, $3)`, [follower.id, followed.id, daysAgo(Math.floor(rand() * 60))]);
      }
    }
    const COMMENTS = ["Complètement d'accord !", "Il faut que je m'y mette.", "Tu m'as convaincu, je l'ajoute.", "Ah non, pas d'accord du tout 😄", "La BO est incroyable aussi."];
    for (const author of active) {
      for (let k = 0; k < 3; k++) {
        const other = pick(active.filter((u) => u.id !== author.id && !u.private));
        const reviewed = entriesByUser.get(other.id).filter((e) => e.review);
        if (!reviewed.length) continue;
        const entry = pick(reviewed);
        await client.query(`INSERT INTO entry_comments (user_item_id, author_id, body, created_at) VALUES ($1, $2, $3, $4)`, [entry.id, author.id, pick(COMMENTS), daysAgo(Math.floor(rand() * 20))]);
        await client.query(
          `INSERT INTO activities (user_id, kind, user_item_id, item_id, target_user_id, created_at) VALUES ($1, 'commented', $2, $3, $4, $5)`,
          [author.id, entry.id, entry.item.id, other.id, daysAgo(Math.floor(rand() * 20))],
        );
      }
    }
    for (const sender of active) {
      const loved = entriesByUser.get(sender.id).filter((e) => e.rating >= 9);
      for (const e of loved.slice(0, 2)) {
        const recipient = pick(active.filter((u) => u.id !== sender.id));
        await client.query(
          `INSERT INTO recommendations (sender_id, recipient_id, item_id, message, created_at) VALUES ($1, $2, $3, $4, $5)`,
          [sender.id, recipient.id, e.item.id, `Je pense que ${e.item.title} va te plaire !`, daysAgo(Math.floor(rand() * 10))],
        );
      }
    }

    // Un signalement ouvert pour tester la modération
    const spam = users.find((u) => u.suspended);
    const reporter = users.find((u) => u.pseudo === "Lea_Cine");
    await client.query(
      `INSERT INTO reports (reporter_id, target_type, target_id, reason, details, snapshot) VALUES ($1, 'user', $2, 'spam', $3, $4)`,
      [reporter.id, spam.id, "Commentaires publicitaires en série.", { pseudo: spam.pseudo }],
    );

    await client.query("COMMIT");

    const { rows: counts } = await client.query(`
      SELECT (SELECT COUNT(*) FROM users WHERE email LIKE '%@cocon.dev') AS users,
             (SELECT COUNT(*) FROM items) AS items,
             (SELECT COUNT(*) FROM user_items) AS entries,
             (SELECT COUNT(*) FROM lists) AS lists,
             (SELECT COUNT(*) FROM follows) AS follows,
             (SELECT COUNT(*) FROM entry_comments) AS comments,
             (SELECT COUNT(*) FROM recommendations) AS recos`);
    console.log("Données de démo prêtes :", counts[0]);
    console.log(`Comptes : ${DEMO_USERS.map((u) => `${u.email}${u.role ? ` (${u.role})` : ""}`).join(", ")}`);
    console.log("Mot de passe commun : DEMO_PASSWORD ou « cocon-demo-2026 » (local uniquement).");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
