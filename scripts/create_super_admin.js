// Crée le premier super admin à partir de SUPER_ADMIN_EMAIL et SUPER_ADMIN_PASSWORD
// (SUPER_ADMIN_PSEUDO facultatif). Ne fait rien s'il en existe déjà un : la commande
// peut tourner à chaque déploiement.
//
//   npm run admin:create
import "dotenv/config";
import pg from "pg";
import { resolveSsl } from "../src/config/database.js";
import { registerSchema } from "../src/validators/userValidator.js";
import { hashPassword } from "../src/utils/passwordHelper.js";

const MIN_PASSWORD = 12;
const { SUPER_ADMIN_EMAIL: email, SUPER_ADMIN_PASSWORD: password } = process.env;
const pseudo = process.env.SUPER_ADMIN_PSEUDO || "Cocon";

const client = new pg.Client({ connectionString: process.env.DATABASE_URL, ssl: resolveSsl() });

const run = async () => {
  await client.connect();
  const { rowCount } = await client.query(`SELECT 1 FROM users WHERE role_name = 'super_admin' LIMIT 1`);
  if (rowCount) return "Un super admin existe déjà : rien à faire.";
  if (!email || !password) return "Aucun super admin : renseigne SUPER_ADMIN_EMAIL et SUPER_ADMIN_PASSWORD, puis relance.";

  const parsed = registerSchema.safeParse({ email, password, pseudo, gdprConsent: "on" });
  if (!parsed.success) throw new Error(parsed.error.issues.map((issue) => issue.message).join(" "));
  if (password.length < MIN_PASSWORD) throw new Error(`SUPER_ADMIN_PASSWORD : ${MIN_PASSWORD} caractères au minimum.`);

  // Un compte déjà inscrit avec cet email n'est jamais promu : l'email n'est pas vérifié à l'inscription
  const { rowCount: taken } = await client.query(`SELECT 1 FROM users WHERE email = $1 OR pseudo = $2`, [email, pseudo]);
  if (taken) throw new Error("Cet email ou ce pseudo est déjà pris par un compte ordinaire.");

  await client.query(
    `INSERT INTO users (email, password_hash, pseudo, role_name, gdpr_consent, gdpr_consent_date)
     VALUES ($1, $2, $3, 'super_admin', true, NOW())`,
    [email.toLowerCase().trim(), await hashPassword(password), pseudo],
  );
  return `Super admin créé (pseudo ${pseudo}).`;
};

try {
  console.log(await run());
} catch (error) {
  console.error(`Création du super admin impossible : ${error.message}`);
  process.exitCode = 1;
} finally {
  await client.end();
}
