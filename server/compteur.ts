// Fichier : server/compteur.ts  (version corrigée)
// Appelé par le routeur : /api/import?type=compteur&action=visites | connexion | stats
import { Redis } from "@upstash/redis";
import { createHash, randomBytes, timingSafeEqual } from "crypto";

/* ===================== REDIS (créé seulement au besoin) ===================== */

let _redis: Redis | null = null;
/** Crée la connexion Redis à la première utilisation, et signale clairement une configuration manquante. */
function getRedis(): Redis {
  if (!_redis) {
    const url = process.env.KV_REST_API_URL;
    const token = process.env.KV_REST_API_TOKEN;
    if (!url || !token) {
      throw new Error("Base Redis non reliée au projet : variables KV_REST_API_URL / KV_REST_API_TOKEN manquantes.");
    }
    _redis = new Redis({ url, token });
  }
  return _redis;
}

/* ===================== DATES (heure de Madagascar) ===================== */

const FUSEAU = "Indian/Antananarivo";
const fmt = new Intl.DateTimeFormat("en-CA", { timeZone: FUSEAU, year: "numeric", month: "2-digit", day: "2-digit" });
const ymd = (d: Date) => fmt.format(d); // "2026-12-19"

/** Semaine ISO, par exemple « 2026-S51 ». */
function semaineKey(d: Date): string {
  const [y, m, j] = ymd(d).split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, j));
  const jour = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - jour);
  const debutAnnee = Date.UTC(t.getUTCFullYear(), 0, 1);
  const semaine = Math.ceil(((t.getTime() - debutAnnee) / 86400000 + 1) / 7);
  return `${t.getUTCFullYear()}-S${String(semaine).padStart(2, "0")}`;
}

/** Les quatre compteurs à incrémenter pour une visite. */
function cles(d: Date) {
  const j = ymd(d);
  return {
    jour: `visites:jour:${j}`,
    semaine: `visites:semaine:${semaineKey(d)}`,
    mois: `visites:mois:${j.slice(0, 7)}`,
    annee: `visites:annee:${j.slice(0, 4)}`,
  };
}

type Periode = "jour" | "semaine" | "mois" | "annee";
const PERIODES_VALIDES: Periode[] = ["jour", "semaine", "mois", "annee"];

/** Périodes du graphique : 30 jours, 12 semaines, 12 mois, 5 ans. */
function periodes(p: Periode, now: Date): { cle: string; label: string }[] {
  const JOUR = 86400000;
  if (p === "jour") {
    return Array.from({ length: 30 }, (_, k) => {
      const j = ymd(new Date(now.getTime() - (29 - k) * JOUR));
      return { cle: `visites:jour:${j}`, label: `${j.slice(8, 10)}/${j.slice(5, 7)}` };
    });
  }
  if (p === "semaine") {
    return Array.from({ length: 12 }, (_, k) => {
      const s = semaineKey(new Date(now.getTime() - (11 - k) * 7 * JOUR));
      return { cle: `visites:semaine:${s}`, label: s.split("-")[1] };
    });
  }
  if (p === "mois") {
    const [y, m] = ymd(now).split("-").map(Number);
    return Array.from({ length: 12 }, (_, k) => {
      const idx = y * 12 + (m - 1) - (11 - k);
      const yy = Math.floor(idx / 12);
      const mm = String((idx % 12) + 1).padStart(2, "0");
      return { cle: `visites:mois:${yy}-${mm}`, label: `${mm}/${String(yy).slice(2)}` };
    });
  }
  const y = Number(ymd(now).slice(0, 4));
  return Array.from({ length: 5 }, (_, k) => ({
    cle: `visites:annee:${y - (4 - k)}`,
    label: String(y - (4 - k)),
  }));
}

/* ===================== ADMINISTRATEURS ===================== */

/** Lit ADMIN_ACCOUNTS : {"email":"empreinte SHA-256 du mot de passe"} */
function comptesAdmin(): Record<string, string> {
  const brut = process.env.ADMIN_ACCOUNTS;
  if (!brut) throw new Error("Variable ADMIN_ACCOUNTS manquante dans Vercel.");
  let o: Record<string, unknown>;
  try {
    o = JSON.parse(brut);
  } catch {
    throw new Error("Variable ADMIN_ACCOUNTS invalide : le JSON n'est pas correct.");
  }
  return Object.fromEntries(Object.entries(o).map(([k, v]) => [k.trim().toLowerCase(), String(v)]));
}

/* ===================== ACTIONS ===================== */

/** Compte une ouverture de l'application. */
async function visite(req: any, res: any) {
  if (req.method !== "POST") return res.status(405).end();
  const c = cles(new Date());
  const p = getRedis().pipeline();
  p.incr("visites:total");
  p.incr(c.jour);
  p.incr(c.semaine);
  p.incr(c.mois);
  p.incr(c.annee);
  await p.exec();
  return res.status(204).end();
}

/** Vérifie l'e-mail et le mot de passe, et renvoie un jeton de session de 12 heures. */
async function connexion(req: any, res: any) {
  if (req.method !== "POST") return res.status(405).end();
  const email = String(req.body?.email ?? "").trim().toLowerCase();
  const motDePasse = String(req.body?.password ?? "");
  const attendu = comptesAdmin()[email];
  const recu = createHash("sha256").update(motDePasse).digest("hex");
  const ok =
    !!attendu &&
    attendu.length === recu.length &&
    timingSafeEqual(Buffer.from(attendu), Buffer.from(recu));

  if (!ok) return res.status(401).json({ error: "non autorisé" });

  const token = randomBytes(32).toString("hex");
  await getRedis().set(`session:${token}`, email, { ex: 60 * 60 * 12 });
  return res.status(200).json({ token });
}

/** Total et graphique, réservés aux administrateurs connectés. */
async function stats(req: any, res: any) {
  if (req.method !== "GET") return res.status(405).end();
  const jeton = String(req.headers.authorization ?? "").replace(/^Bearer\s+/i, "");
  const redis = getRedis();
  const email = jeton ? await redis.get<string>(`session:${jeton}`) : null;
  if (!email || !comptesAdmin()[email]) {
    return res.status(401).json({ error: "session" });
  }

  const demandee = String(req.query?.periode ?? "jour") as Periode;
  const periode: Periode = PERIODES_VALIDES.includes(demandee) ? demandee : "jour";
  const liste = periodes(periode, new Date());

  const valeurs = await redis.mget<(number | null)[]>("visites:total", ...liste.map((x) => x.cle));
  const total = Number(valeurs[0] ?? 0);
  const serie = liste.map((x, i) => ({ label: x.label, valeur: Number(valeurs[i + 1] ?? 0) }));

  return res.status(200).json({ total, serie });
}

/* ===================== POINT D'ENTRÉE ===================== */

export default async function handler(req: any, res: any) {
  res.setHeader("Cache-Control", "no-store");
  try {
    switch (req.query?.action) {
      case "visites":
        return await visite(req, res);
      case "connexion":
        return await connexion(req, res);
      case "stats":
        return await stats(req, res);
      default:
        return res.status(404).json({ error: "Action inconnue." });
    }
  } catch (e: any) {
    // Le message est écrit dans les journaux Vercel et renvoyé pour diagnostiquer la configuration
    console.error("[compteur]", e);
    return res.status(500).json({ error: e?.message ?? "erreur serveur" });
  }
}
