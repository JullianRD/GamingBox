// Fonctionnement en ligne : avatars en base et création du premier super admin
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { runner } from "node-pg-migrate";
import sharp from "sharp";

const databaseUrl = process.env.TEST_DATABASE_URL;
const skip = databaseUrl ? false : "TEST_DATABASE_URL non défini";
const run = promisify(execFile);

let db;
let AvatarService;
let userId;

const migrate = (direction) =>
  runner({ databaseUrl, dir: "migrations", direction, count: direction === "up" ? Infinity : 0, migrationsTable: "pgmigrations", log: () => {} });
const picture = (color) => sharp({ create: { width: 900, height: 600, channels: 3, background: color } }).png().toBuffer();
const createAdmin = (env) =>
  run("node", ["scripts/create_super_admin.js"], { env: { ...process.env, DATABASE_URL: databaseUrl, SUPER_ADMIN_EMAIL: "", SUPER_ADMIN_PASSWORD: "", ...env } });

before(async () => {
  if (skip) return;
  process.env.DATABASE_URL = databaseUrl;
  process.env.LOG_LEVEL = "silent";
  await migrate("up");
  ({ default: db } = await import("../../src/config/database.js"));
  ({ default: AvatarService } = await import("../../src/modules/avatars/AvatarService.js"));
  const { rows } = await db.query(`INSERT INTO users (email, password_hash, pseudo) VALUES ('a@c.dev','x','avatar') RETURNING id_user`);
  userId = rows[0].id_user;
});

after(async () => {
  if (skip) return;
  await db.end();
  await migrate("down");
});

const idIn = (path) => path.match(/^\/avatars\/([0-9a-f-]{36})\.webp$/)[1];

test("avatar : recadré, enregistré en base, remplacé, supprimé avec le compte", { skip }, async () => {
  const first = await AvatarService.save(userId, await picture("red"));
  const { width, height, format } = await sharp(await AvatarService.findImage(idIn(first))).metadata();
  assert.deepEqual({ width, height, format }, { width: 400, height: 400, format: "webp" });

  const second = await AvatarService.save(userId, await picture("blue"));
  assert.notEqual(second, first);
  assert.equal(await AvatarService.findImage(idIn(first)), null);
  const { rows } = await db.query(`SELECT avatar FROM users WHERE id_user = $1`, [userId]);
  assert.equal(rows[0].avatar, second);

  await db.query(`DELETE FROM users WHERE id_user = $1`, [userId]);
  assert.equal(await AvatarService.findImage(idIn(second)), null);
});

test("super admin : créé une seule fois, jamais par promotion d'un compte existant", { skip }, async () => {
  const count = async () => (await db.query(`SELECT COUNT(*)::int AS n FROM users WHERE role_name = 'super_admin'`)).rows[0].n;
  const valid = { SUPER_ADMIN_EMAIL: "chef@c.dev", SUPER_ADMIN_PASSWORD: "un-mot-de-passe-long" };

  await createAdmin({}); // sans variables : ne bloque pas le déploiement
  await assert.rejects(createAdmin({ ...valid, SUPER_ADMIN_PASSWORD: "tropcourt" }));
  await db.query(`INSERT INTO users (email, password_hash, pseudo) VALUES ('chef@c.dev','x','squatteur')`);
  await assert.rejects(createAdmin(valid));
  assert.equal(await count(), 0);

  await db.query(`DELETE FROM users WHERE email = 'chef@c.dev'`);
  await createAdmin(valid);
  await createAdmin({ ...valid, SUPER_ADMIN_EMAIL: "autre@c.dev" });
  assert.equal(await count(), 1);
});
