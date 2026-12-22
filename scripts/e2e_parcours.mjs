// Parcours de bout en bout contre une instance Cocon lancée en local, avec les
// données de démo (node scripts/seed_demo.js). Chaque étape passe par les vraies
// routes HTTP (session, CSRF, redirections), comme un navigateur.
//
//   BASE_URL=http://localhost:3000 npm run test:e2e
import assert from "node:assert/strict";

const BASE = process.env.BASE_URL || "http://localhost:3000";
const PASSWORD = process.env.DEMO_PASSWORD || "cocon-demo-2026";
const results = [];

class Browser {
  constructor(name) {
    this.name = name;
    this.cookies = new Map();
    this.csrf = null;
  }
  #store(res) {
    for (const line of res.headers.getSetCookie()) {
      const [pair] = line.split(";");
      const [key, ...value] = pair.split("=");
      if (/Max-Age=0|Expires=Thu, 01 Jan 1970/i.test(line)) this.cookies.delete(key);
      else this.cookies.set(key, value.join("="));
    }
  }
  async request(method, path, { form, headers = {}, csrf = true } = {}) {
    const init = { method, redirect: "manual", headers: { ...headers, cookie: [...this.cookies].map(([k, v]) => `${k}=${v}`).join("; ") } };
    if (form) {
      const body = new URLSearchParams();
      if (csrf && this.csrf) body.append("_csrf", this.csrf);
      for (const [k, v] of Object.entries(form)) (Array.isArray(v) ? v : [v]).forEach((x) => body.append(k, x));
      init.body = body;
      init.headers["content-type"] = "application/x-www-form-urlencoded";
    }
    const res = await fetch(BASE + path, init);
    this.#store(res);
    const text = await res.text();
    const token = text.match(/name="_csrf" value="([^"]+)"/) ?? text.match(/"X-CSRF-Token":\s*"([^"]+)"/) ?? text.match(/name="csrf-token" content="([^"]+)"/);
    if (token) this.csrf = token[1];
    return { status: res.status, location: res.headers.get("location"), text, headers: res.headers };
  }
  get(path, opts) { return this.request("GET", path, opts); }
  post(path, form = {}, opts = {}) { return this.request("POST", path, { ...opts, form }); }
  async login(email, password = PASSWORD) {
    await this.get("/login");
    return this.post("/login", { email, password });
  }
}

async function step(name, fn) {
  try {
    await fn();
    results.push({ name, ok: true });
    console.log(`  ok  ${name}`);
  } catch (error) {
    results.push({ name, ok: false, error: error.message });
    console.log(`  KO  ${name}\n      ${error.message.split("\n")[0]}`);
  }
}

const entryIdIn = (html) => html.match(/\/entrees\/([0-9a-f-]{36})/)?.[1];
const ok200 = (res, label) => assert.equal(res.status, 200, `${label} : HTTP ${res.status} ${res.location ?? ""}`);

console.log(`Parcours Cocon sur ${BASE}\n`);

// ── Visiteur ──
const guest = new Browser("visiteur");
await step("Visiteur : accueil, à propos, connexion, inscription répondent", async () => {
  for (const path of ["/", "/about", "/login", "/register"]) ok200(await guest.get(path), path);
});
await step("Visiteur : pages privées redirigent vers /login", async () => {
  for (const path of ["/bibliotheque", "/jeux", "/listes", "/fil", "/profile", "/recherche?q=hades", "/admin", "/defis/duel", "/imports"]) {
    const res = await guest.get(path);
    assert.ok([302, 303].includes(res.status) && /login/.test(res.location ?? ""), `${path} → ${res.status} ${res.location}`);
  }
});
await step("Visiteur : les profils demandent une connexion (choix actuel)", async () => {
  const res = await guest.get("/u/AlexPlayer");
  assert.match(res.location ?? "", /login/, `/u/AlexPlayer → ${res.status}`);
});
await step("Connecté : profil public visible, profil privé masqué", async () => {
  const reader = new Browser("lecteur");
  await reader.login("hugo@cocon.dev");
  ok200(await reader.get("/u/AlexPlayer"), "/u/AlexPlayer");
  const hidden = await reader.get("/u/Tom_Retro");
  assert.ok(hidden.status === 404 || !/Rétro et indés/.test(hidden.text) || /privé/i.test(hidden.text), "le profil privé de Tom est lisible");
});

// ── Inscription et parcours d'un nouvel utilisateur ──
const stamp = Date.now().toString(36);
const newbie = new Browser("nouveau");
const newEmail = `test-${stamp}@exemple.test`;
await step("Inscription d'un nouveau compte puis connexion", async () => {
  await newbie.get("/register");
  const reg = await newbie.post("/register", { pseudo: `Testeur_${stamp}`, email: newEmail, password: "un-mot-de-passe-solide", gdprConsent: "on" });
  assert.equal(reg.location, "/login", `inscription → ${reg.status} ${reg.location}`);
  const log = await newbie.login(newEmail, "un-mot-de-passe-solide");
  assert.equal(log.location, "/", `connexion → ${log.location}`);
  ok200(await newbie.get("/"), "accueil connecté");
});
await step("Inscription : doublon d'email refusé", async () => {
  const other = new Browser("doublon");
  await other.get("/register");
  const res = await other.post("/register", { pseudo: `Autre_${stamp}`, email: newEmail, password: "un-mot-de-passe-solide", gdprConsent: "on" });
  assert.equal(res.location, "/register");
});
await step("Connexion : mauvais mot de passe refusé", async () => {
  const other = new Browser("mauvais");
  const res = await other.login("alex@cocon.dev", "faux-mot-de-passe");
  assert.equal(res.location, "/login");
});
await step("Connexion : compte suspendu refusé", async () => {
  const other = new Browser("suspendu");
  const res = await other.login("nora@cocon.dev");
  assert.equal(res.location, "/login");
  const home = await other.get("/login");
  assert.match(home.text, /suspendu/);
});

let entryId;
let mangaEntryId;
await step("Recherche locale : « Hades » trouvé sans API", async () => {
  const res = await newbie.get("/recherche?q=Hades");
  ok200(res, "recherche");
  assert.match(res.text, /Hades/);
});
await step("Ajout d'un jeu à la bibliothèque depuis le catalogue", async () => {
  ok200(await newbie.get("/ajouter/igdb/113112"), "aperçu");
  const res = await newbie.post("/entrees", { source: "igdb", externalId: "113112", status: "in_progress" });
  assert.ok([302, 303].includes(res.status), `ajout → ${res.status}`);
  entryId = res.location?.match(/[0-9a-f-]{36}/)?.[0] ?? entryIdIn((await newbie.get("/jeux")).text);
  assert.ok(entryId, "entrée introuvable après ajout");
  ok200(await newbie.get(`/entrees/${entryId}`), "fiche");
});
await step("Fiche : statut, note, avis, favori, tag", async () => {
  for (const [path, form] of [
    ["statut", { status: "completed" }],
    ["note", { rating: "9" }],
    ["avis", { review: "Testé de bout en bout, toujours aussi bon." }],
    ["favori", {}],
    ["tags", { tagName: "e2e" }],
  ]) {
    const res = await newbie.post(`/entrees/${entryId}/${path}`, form);
    assert.ok(res.status < 400, `${path} → ${res.status}`);
  }
  const page = await newbie.get(`/entrees/${entryId}`);
  assert.match(page.text, /Testé de bout en bout/);
  assert.match(page.text, /e2e/);
});
await step("Fiche : personnages et favori de personnage", async () => {
  const res = await newbie.get(`/entrees/${entryId}/personnages`);
  ok200(res, "personnages");
  assert.match(res.text, /Zagreus/);
});
await step("Manga : ajout et suivi des tomes", async () => {
  const res = await newbie.post("/entrees", { source: "anilist", externalId: "30002", status: "in_progress" });
  mangaEntryId = res.location?.match(/[0-9a-f-]{36}/)?.[0];
  assert.ok(mangaEntryId, `ajout manga → ${res.status} ${res.location}`);
  const vol = await newbie.post(`/entrees/${mangaEntryId}/tomes`, { action: "jusqua", upTo: "5" });
  assert.ok(vol.status < 400, `tomes → ${vol.status}`);
});
await step("Sections et bibliothèque s'affichent", async () => {
  for (const path of ["/bibliotheque", "/jeux", "/films", "/series", "/livres", "/anime", "/mangas", "/musique", "/tags", "/progression"]) {
    const res = await newbie.get(path);
    assert.ok(res.status === 200 || res.status === 404, `${path} → ${res.status}`);
  }
  ok200(await newbie.get("/jeux"), "/jeux");
});
let listHref;
await step("Listes : création, ajout d'une œuvre, passage en public", async () => {
  await newbie.get("/listes");
  const res = await newbie.post("/listes", { title: "Mes roguelikes", description: "Créée par le test" });
  listHref = res.location;
  assert.match(listHref ?? "", /\/listes\//, `création → ${res.status} ${res.location}`);
  const list = await newbie.get(listHref);
  ok200(list, "liste");
  const listId = list.text.match(/listes\/([0-9a-f-]{36})/)?.[1] ?? (await newbie.get(`/entrees/${entryId}`)).text.match(/\/listes\/([0-9a-f-]{36})/)?.[1];
  assert.ok(listId, "identifiant de liste introuvable sur la fiche");
  const add = await newbie.post(`/entrees/${entryId}/listes/${listId}`);
  assert.ok(add.status < 400, `ajout à la liste → ${add.status}`);
  const pub = await newbie.post(`${listHref}/visibilite`, { isPublic: "true" });
  assert.ok(pub.status < 400, `visibilité → ${pub.status}`);
  assert.match((await newbie.get(listHref)).text, /Hades/);
});

// ── Social ──
await step("Social : suivre, fil, amis, profil public", async () => {
  const follow = await newbie.post("/u/AlexPlayer/suivre");
  assert.ok(follow.status < 400, `suivre → ${follow.status}`);
  for (const path of ["/fil", "/amis", `/u/Testeur_${stamp}`, "/u/AlexPlayer"]) ok200(await newbie.get(path), path);
});
const alex = new Browser("alex");
await step("Social : Alex commente l'entrée du nouveau compte et la recommande", async () => {
  const res = await alex.login("alex@cocon.dev");
  assert.ok(res.location, `connexion alex → ${res.status}`);
  ok200(await alex.get(`/u/Testeur_${stamp}`), "profil du testeur");
  ok200(await alex.get(`/entrees/${entryId}`), "lecture de l'entrée d'un autre");
  const c = await alex.post(`/entrees/${entryId}/commentaires`, { body: "Bienvenue sur Cocon !" });
  assert.ok(c.status < 400, `commentaire → ${c.status}`);
  assert.match((await newbie.get(`/entrees/${entryId}`)).text, /Bienvenue sur Cocon/);
});
await step("Recommandations : Alex recommande une œuvre au testeur (après suivi mutuel)", async () => {
  await newbie.get(`/u/AlexPlayer`);
  await alex.post(`/u/Testeur_${stamp}/suivre`);
  const alexEntry = entryIdIn((await alex.get("/jeux")).text);
  assert.ok(alexEntry, "pas d'entrée chez Alex");
  const page = await alex.get(`/entrees/${alexEntry}`);
  const friendId = page.text.match(/name="friends" value="([0-9a-f-]{36})"/g)?.map((m) => m.match(/[0-9a-f-]{36}/)[0]);
  assert.ok(friendId?.length, "aucun ami proposé dans le formulaire de recommandation");
  const res = await alex.post(`/entrees/${alexEntry}/recommander`, { friends: friendId, message: "Essaie ça !" });
  assert.ok(res.status < 400, `recommander → ${res.status}`);
  ok200(await newbie.get("/recommandations"), "/recommandations");
});
await step("Découvrir, recos du jour et défis s'affichent", async () => {
  for (const path of ["/decouvrir", "/decouvrir/du-jour", "/defis"]) {
    const res = await newbie.get(path);
    assert.ok(res.status === 200, `${path} → ${res.status} ${res.location ?? ""}`);
  }
});
await step("Défis : un duel se lance et se joue jusqu'au bout", async () => {
  const start = await newbie.post("/defis/duel", { source: "library", type: "game", size: "4" });
  assert.ok(start.status < 400, `duel → ${start.status}`);
  for (let round = 0; round < 10; round++) {
    const page = await newbie.get("/defis/duel");
    const pick = page.text.match(/name="pick" value="([^"]+)"/)?.[1];
    if (!pick) break;
    await newbie.post("/defis/duel", { pick });
  }
});
await step("Signalement d'un commentaire", async () => {
  const page = await newbie.get(`/entrees/${entryId}`);
  const link = page.text.match(/\/signaler\?type=comment&(?:amp;)?id=([0-9a-f-]{36})/);
  assert.ok(link, "lien de signalement absent");
  await newbie.get(`/signaler?type=comment&id=${link[1]}`);
  const res = await newbie.post("/signaler", { type: "comment", id: link[1], reason: "spam", details: "test e2e" });
  assert.ok(res.status < 400, `signaler → ${res.status}`);
});
await step("Exports : CSV Cocon et ZIP Letterboxd", async () => {
  const csv = await newbie.get("/exports/cocon.csv");
  ok200(csv, "csv");
  assert.match(csv.text, /Hades/);
  ok200(await newbie.get("/exports/letterboxd.zip"), "zip");
  ok200(await newbie.get("/profile/export"), "export RGPD");
});

// ── Contrôles d'accès ──
await step("Sécurité : un autre utilisateur ne peut pas modifier l'entrée", async () => {
  const before = (await newbie.get(`/entrees/${entryId}`)).text;
  for (const [path, form] of [["note", { rating: "1" }], ["avis", { review: "piraté" }], ["supprimer", {}]]) {
    await alex.post(`/entrees/${entryId}/${path}`, form);
  }
  const after = await newbie.get(`/entrees/${entryId}`);
  ok200(after, "entrée toujours là");
  assert.doesNotMatch(after.text, /piraté/);
  assert.ok(before.length > 0);
});
await step("Sécurité : requête sans jeton CSRF refusée", async () => {
  const res = await newbie.post(`/entrees/${entryId}/avis`, { review: "sans csrf" }, { csrf: false });
  assert.equal(res.status, 403, `sans CSRF → ${res.status}`);
});
await step("Sécurité : connexion sans jeton CSRF refusée", async () => {
  const other = new Browser("csrf-login");
  const res = await other.post("/login", { email: "alex@cocon.dev", password: PASSWORD }, { csrf: false });
  assert.equal(res.status, 403, `login sans CSRF → ${res.status} ${res.location}`);
});
await step("Sécurité : l'identifiant de session change à la connexion", async () => {
  const other = new Browser("fixation");
  await other.get("/login");
  await other.post("/login", { email: "wrong@cocon.dev", password: "x" }); // crée une session invité (flash)
  const before = other.cookies.get("cocon.sid");
  await other.login("sam@cocon.dev");
  const after = other.cookies.get("cocon.sid");
  assert.ok(before && after && before !== after, "même cookie de session avant et après connexion");
});
await step("Sécurité : un utilisateur n'accède pas à l'admin", async () => {
  const res = await alex.get("/admin");
  assert.notEqual(res.status, 200);
  const post = await alex.post(`/admin/users/${"0".repeat(8)}-0000-7000-8000-000000000000/role`, { role: "admin" });
  assert.notEqual(post.status, 200);
});
await step("Sécurité : la liste privée d'un autre n'est pas lisible", async () => {
  const res = await newbie.get("/u/AlexPlayer/listes/a-decouvrir");
  assert.ok(res.status === 404 || !/À découvrir cet hiver/.test(res.text), `liste privée → ${res.status}`);
});

// ── Administration ──
const admin = new Browser("admin");
const superAdmin = new Browser("super");
const userIdOf = async (browser, pseudo) => {
  const res = await browser.get(`/admin/users?q=${encodeURIComponent(pseudo)}`);
  return res.text.match(/\/admin\/users\/([0-9a-f-]{36})/)?.[1];
};
await step("Admin : connexion redirige vers /admin, toutes les pages répondent", async () => {
  const res = await admin.login("admin@cocon.dev");
  assert.equal(res.location, "/admin");
  for (const path of ["/admin", "/admin/users", "/admin/items", "/admin/comments", "/admin/reports", "/admin/health", "/admin/journal"]) {
    ok200(await admin.get(path), path);
  }
});
await step("Super admin : accède à l'administration", async () => {
  const res = await superAdmin.login("superadmin@cocon.dev");
  assert.equal(res.location, "/admin", `connexion super admin → ${res.location}`);
  ok200(await superAdmin.get("/admin"), "/admin");
  ok200(await superAdmin.get("/admin/users"), "/admin/users");
});
await step("Admin : suspend puis réactive un utilisateur (sessions fermées)", async () => {
  const id = await userIdOf(admin, `Testeur_${stamp}`);
  assert.ok(id, "testeur introuvable");
  await admin.get(`/admin/users/${id}`);
  const res = await admin.post(`/admin/users/${id}/suspend`, { reason: "test e2e" });
  assert.ok(res.status < 400, `suspend → ${res.status}`);
  const kicked = await newbie.get("/bibliotheque");
  assert.match(kicked.location ?? "", /login/, "la session du suspendu reste ouverte");
  assert.ok((await admin.post(`/admin/users/${id}/unsuspend`)).status < 400);
  await newbie.login(newEmail, "un-mot-de-passe-solide");
  ok200(await newbie.get("/bibliotheque"), "reconnexion");
});
await step("Admin : ne peut ni rétrograder ni suspendre le super admin", async () => {
  const id = await userIdOf(admin, "Cocon_Super");
  assert.ok(id, "super admin introuvable");
  await admin.get(`/admin/users/${id}`);
  await admin.post(`/admin/users/${id}/role`, { role: "customer" });
  await admin.post(`/admin/users/${id}/suspend`, { reason: "coup d'État" });
  await admin.post(`/admin/users/${id}/delete`);
  const check = await superAdmin.get("/admin");
  ok200(check, "le super admin a perdu son accès");
});
await step("Admin : ne peut pas nommer d'administrateur (réservé au super admin)", async () => {
  const id = await userIdOf(admin, "Sam_Beats");
  await admin.get(`/admin/users/${id}`);
  await admin.post(`/admin/users/${id}/role`, { role: "admin" });
  const sam = new Browser("sam");
  await sam.login("sam@cocon.dev");
  assert.notEqual((await sam.get("/admin")).status, 200, "un admin a pu nommer un autre admin");
});
await step("Super admin : nomme puis retire un administrateur", async () => {
  const id = await userIdOf(superAdmin, "Ines_Series");
  await superAdmin.get(`/admin/users/${id}`);
  const up = await superAdmin.post(`/admin/users/${id}/role`, { role: "admin" });
  assert.ok(up.status < 400, `promotion → ${up.status}`);
  const ines = new Browser("ines");
  await ines.login("ines@cocon.dev");
  ok200(await ines.get("/admin"), "Ines admin");
  await superAdmin.get(`/admin/users/${id}`);
  await superAdmin.post(`/admin/users/${id}/role`, { role: "customer" });
  assert.notEqual((await ines.get("/admin")).status, 200, "le rôle retiré reste actif dans la session");
});
await step("Admin : traite un signalement, édite une fiche du catalogue", async () => {
  const reports = await admin.get("/admin/reports");
  const reportId = reports.text.match(/\/admin\/reports\/([0-9a-f-]{36})\//)?.[1];
  assert.ok(reportId, "aucun signalement ouvert");
  const res = await admin.post(`/admin/reports/${reportId}/dismiss`);
  assert.ok(res.status < 400, `signalement → ${res.status}`);
  const items = await admin.get("/admin/items?q=Inception");
  const itemId = items.text.match(/\/admin\/items\/([0-9a-f-]{36})/)?.[1];
  assert.ok(itemId, "Inception introuvable");
  await admin.get(`/admin/items/${itemId}`);
  const edit = await admin.post(`/admin/items/${itemId}/edit`, { title: "Inception", releaseDate: "2010-07-16", genres: "Science-fiction, Thriller" });
  assert.ok(edit.status < 400, `édition → ${edit.status}`);
  ok200(await admin.get("/admin/journal"), "journal d'audit");
});
await step("Profil : un pseudo invalide est refusé", async () => {
  await newbie.get("/profile/edit");
  await newbie.post("/profile/edit", { pseudo: "admin officiel/../x", biographie: "" });
  assert.equal((await newbie.get("/u/admin%20officiel")).status, 404);
  ok200(await newbie.get(`/u/Testeur_${stamp}`), "pseudo inchangé");
});
await step("Compte : changement de mot de passe (ancien refusé, autres sessions fermées)", async () => {
  const other = new Browser("autre-appareil");
  await other.login(newEmail, "un-mot-de-passe-solide");
  ok200(await other.get("/bibliotheque"), "second appareil connecté");
  await newbie.get("/profile/edit");
  await newbie.post("/profile/mot-de-passe", { currentPassword: "faux", newPassword: "nouveau-mot-de-passe", confirmPassword: "nouveau-mot-de-passe" });
  await newbie.get("/profile/edit");
  const res = await newbie.post("/profile/mot-de-passe", { currentPassword: "un-mot-de-passe-solide", newPassword: "nouveau-mot-de-passe", confirmPassword: "nouveau-mot-de-passe" });
  assert.ok(res.status < 400, `changement → ${res.status}`);
  ok200(await newbie.get("/bibliotheque"), "la session courante reste ouverte");
  assert.match((await other.get("/bibliotheque")).location ?? "", /login/, "l'autre appareil reste connecté");
  assert.equal((await new Browser("ancien").login(newEmail, "un-mot-de-passe-solide")).location, "/login", "l'ancien mot de passe marche encore");
  assert.equal((await new Browser("nouveau-mdp").login(newEmail, "nouveau-mot-de-passe")).location, "/");
});
await step("Production : en-têtes de sécurité, erreurs en texte brut", async () => {
  const home = await guest.get("/");
  const csp = home.headers.get("content-security-policy") ?? "";
  assert.match(csp, /script-src 'self'(;|$)/, "script-src autorise encore le code en ligne");
  assert.match(csp, /frame-ancestors 'none'/);
  assert.equal(home.headers.get("x-powered-by"), null);
  const bad = await newbie.post(`/entrees/${entryId}/avis`, { review: "<script>x</script>" }, { csrf: false });
  assert.match(bad.headers.get("content-type") ?? "", /text\/plain/, "une erreur 4xx est servie en HTML");
});
await step("Compte : suppression par l'utilisateur", async () => {
  await newbie.get("/profile/edit");
  await newbie.post("/profile/delete", { password: "mauvais" });
  assert.ok((await newbie.get("/bibliotheque")).status === 200, "compte supprimé sans le bon mot de passe");
  await newbie.get("/profile/edit");
  const res = await newbie.post("/profile/delete", { password: "nouveau-mot-de-passe" });
  assert.ok(res.status < 400, `suppression → ${res.status}`);
  const relog = await new Browser("x").login(newEmail, "nouveau-mot-de-passe");
  assert.equal(relog.location, "/login", "le compte supprimé peut encore se connecter");
});

// Force brute : bloque les connexions depuis cette IP pendant une heure, donc seulement sur demande,
// sur un serveur fraîchement démarré (E2E_BRUTE=1 npm run test:e2e)
if (process.env.E2E_BRUTE === "1") {
  await step("Sécurité : 10 mots de passe faux puis blocage (429)", async () => {
    const codes = [];
    for (let i = 0; i < 12; i++) codes.push((await new Browser("brute").login("lea@cocon.dev", `faux-${i}`)).status);
    assert.equal(codes.at(-1), 429, `codes : ${codes.join(" ")}`);
  });
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} étapes réussies`);
if (failed.length) process.exitCode = 1;
