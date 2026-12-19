// Fichier : server/compteur.ts  (version finale : connexion via le système existant)
// Appelé par le routeur : /api/import?type=compteur&action=visites | stats
import { Redis } from "@upstash/redis";
import { createHmac, timingSafeEqual } from "crypto";

/* ===================== ADMINISTRATEURS AUTORISÉS ===================== */
// Seules ces adresses peuvent voir les statistiques. Leurs mots de passe restent
// gérés par le système de connexion existant (api/auth.ts).
const ADMINISTRATEURS = [
  "zo.ravelonirina@giz.de",
  "anjarampifohazana.toky@giz.de",
  "joary.andriamiharimanana@giz.de",
];

/* ===================== REDIS (créé seulement au besoin) ===================== */

let _redis: Redis | null = null;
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

/* ===================== JETON DE CONNEXION ===================== */

/** Vérifie le jeton émis par api/auth.ts (même signature, même clé AUTH_SECRET). Renvoie l'adresse e-mail, ou null. */
function verifierJeton(jeton: string): { e: string } | null {
  const secret = process.env.AUTH_SECRET;
  if (!secret || !jeton.includes(".")) return null;
  const [payload, signature] = jeton.split(".");
  const attendue = createHmac("sha256", secret).update(payload).digest("base64url");
  const a = Buffer.from(signature);
  const b = Buffer.from(attendue);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (typeof data.exp !== "number" || data.exp < Date.now()) return null;
    return { e: String(data.e ?? "").trim().toLowerCase() };
  } catch {
    return null;
  }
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

/* ===================== ACTIONS ===================== */

/** Compte une ouverture de l'application. Public. */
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

/** Total et graphique : réservés aux trois administrateurs. */
async function stats(req: any, res: any) {
  if (req.method !== "GET") return res.status(405).end();

  const jeton = String(req.headers.authorization ?? "").replace(/^Bearer\s+/i, "");
  const session = verifierJeton(jeton);
  if (!session) return res.status(401).json({ error: "session" });
  if (!ADMINISTRATEURS.includes(session.e)) return res.status(403).json({ error: "non autorisé" });

  const demandee = String(req.query?.periode ?? "jour") as Periode;
  const periode: Periode = PERIODES_VALIDES.includes(demandee) ? demandee : "jour";
  const liste = periodes(periode, new Date());

  const valeurs = await getRedis().mget<(number | null)[]>("visites:total", ...liste.map((x) => x.cle));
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
      case "stats":
        return await stats(req, res);
      default:
        return res.status(404).json({ error: "Action inconnue." });
    }
  } catch (e: any) {
    console.error("[compteur]", e);
    return res.status(500).json({ error: e?.message ?? "erreur serveur" });
  }
}
