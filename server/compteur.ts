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

/** Première année affichée dans le graphe « Année ». */
const ANNEE_DEBUT = 2024;

const pad = (n: number) => String(n).padStart(2, "0");
const NOMS_JOURS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];
const NOMS_MOIS = ["Jan", "Fév", "Mars", "Avr", "Mai", "Juin", "Juil", "Août", "Sep", "Oct", "Nov", "Déc"];

type Ligne = { nom: string; valeurs: (number | null)[] };
type Resume = {
  totalPeriode: number;
  moyenne: number;
  libelleMoyenne: string;
  pic: { label: string; valeur: number } | null;
};
type Resultat = { labels: string[]; lignes: Ligne[]; resume: Resume };

const arrondi = (n: number) => Math.round(n * 10) / 10;

/** Pic : la valeur la plus haute parmi toutes les lignes. */
function pic(labels: string[], lignes: Ligne[]): { label: string; valeur: number } | null {
  let meilleur: { label: string; valeur: number } | null = null;
  for (const ligne of lignes) {
    for (let i = 0; i < ligne.valeurs.length; i++) {
      const v = ligne.valeurs[i];
      if (v != null && v > 0 && (!meilleur || v > meilleur.valeur)) {
        meilleur = {
          label: lignes.length > 1 ? `${labels[i]} ${ligne.nom}` : labels[i],
          valeur: v,
        };
      }
    }
  }
  return meilleur;
}

/** Calcule le graphique et le résumé pour une période. `mois` au format AAAA-MM (utilisé pour « jour »). */
async function calculer(p: Periode, now: Date, mois: string): Promise<Resultat> {
  const redis = getRedis();
  const [y, m, j] = ymd(now).split("-").map(Number);
  const aujourdhui = ymd(now);

  if (p === "jour") {
    // Un jour du mois choisi : une courbe par semaine du mois (S1 à S4, S5 si le mois dépasse 28 jours)
    const [ay, am] = mois.split("-").map(Number);
    const dernierJour = new Date(Date.UTC(ay, am, 0)).getUTCDate();
    const jours = Array.from({ length: dernierJour }, (_, k) => `${ay}-${pad(am)}-${pad(k + 1)}`);
    const vals = await redis.mget<(number | null)[]>(...jours.map((d) => `visites:jour:${d}`));
    const nbSemaines = dernierJour > 28 ? 5 : 4;
    const grille: (number | null)[][] = Array.from({ length: nbSemaines }, () => Array(7).fill(null));
    let total = 0;
    let joursEcoules = 0;
    jours.forEach((d, k) => {
      if (d > aujourdhui) return; // jours à venir : pas de point
      const jourDuMois = k + 1;
      const wd = (new Date(Date.UTC(ay, am - 1, jourDuMois)).getUTCDay() + 6) % 7; // 0 = lundi
      const v = Number(vals[k] ?? 0);
      grille[Math.floor(k / 7)][wd] = v;
      total += v;
      joursEcoules += 1;
    });
    const lignes: Ligne[] = grille.map((valeurs, i) => ({ nom: `S${i + 1}`, valeurs }));
    return {
      labels: NOMS_JOURS,
      lignes,
      resume: {
        totalPeriode: total,
        moyenne: joursEcoules ? arrondi(total / joursEcoules) : 0,
        libelleMoyenne: "visites par jour en moyenne",
        pic: pic(NOMS_JOURS, lignes),
      },
    };
  }

  if (p === "semaine") {
    // Semaines du mois en cours : S1 à S4, S5 si le mois dépasse 28 jours
    const dernierJour = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const clesJours = Array.from({ length: dernierJour }, (_, k) => `visites:jour:${y}-${pad(m)}-${pad(k + 1)}`);
    const vals = await redis.mget<(number | null)[]>(...clesJours);
    const nbSemaines = dernierJour > 28 ? 5 : 4;
    const somme: number[] = Array(nbSemaines).fill(0);
    vals.forEach((v, k) => {
      somme[Math.min(Math.floor(k / 7), nbSemaines - 1)] += Number(v ?? 0);
    });
    const semaineActuelle = Math.min(Math.floor((j - 1) / 7), nbSemaines - 1);
    const labels = somme.map((_, i) => `S${i + 1}`);
    const valeurs = somme.map((v, i) => (i > semaineActuelle ? null : v));
    const lignes: Ligne[] = [{ nom: "Visites", valeurs }];
    const totalPeriode = somme.reduce((a, b) => a + b, 0);
    return {
      labels,
      lignes,
      resume: {
        totalPeriode,
        moyenne: arrondi(totalPeriode / (semaineActuelle + 1)),
        libelleMoyenne: "visites par semaine en moyenne",
        pic: pic(labels, lignes),
      },
    };
  }

  if (p === "mois") {
    // Janvier à décembre de l'année en cours ; les mois à venir ne sont pas tracés
    const vals = await redis.mget<(number | null)[]>(
      ...Array.from({ length: 12 }, (_, i) => `visites:mois:${y}-${pad(i + 1)}`)
    );
    const valeurs = NOMS_MOIS.map((_, i) => (i + 1 > m ? null : Number(vals[i] ?? 0)));
    const lignes: Ligne[] = [{ nom: "Visites", valeurs }];
    const totalPeriode = valeurs.reduce<number>((a, v) => a + (v ?? 0), 0);
    return {
      labels: NOMS_MOIS,
      lignes,
      resume: {
        totalPeriode,
        moyenne: arrondi(totalPeriode / m),
        libelleMoyenne: "visites par mois en moyenne",
        pic: pic(NOMS_MOIS, lignes),
      },
    };
  }

  // Années : de 2024 jusqu'à l'année en cours
  const annees = Array.from({ length: Math.max(1, y - ANNEE_DEBUT + 1) }, (_, k) => ANNEE_DEBUT + k);
  const vals = await redis.mget<(number | null)[]>(...annees.map((a) => `visites:annee:${a}`));
  const valeurs = annees.map((_, i) => Number(vals[i] ?? 0));
  const labels = annees.map(String);
  const lignes: Ligne[] = [{ nom: "Visites", valeurs }];
  const totalPeriode = valeurs.reduce((a, v) => a + v, 0);
  return {
    labels,
    lignes,
    resume: {
      totalPeriode,
      moyenne: arrondi(totalPeriode / annees.length),
      libelleMoyenne: "visites par an en moyenne",
      pic: pic(labels, lignes),
    },
  };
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

  // Mois choisi (AAAA-MM) pour la période « jour » ; mois en cours par défaut
  const moisDemande = String(req.query?.mois ?? "");
  const moisValide = /^\d{4}-(0[1-9]|1[0-2])$/.test(moisDemande);
  const mois = moisValide ? moisDemande : ymd(new Date()).slice(0, 7);

  const total = Number((await getRedis().get<number>("visites:total")) ?? 0);
  const { labels, lignes, resume } = await calculer(periode, new Date(), mois);

  return res.status(200).json({ total, periode, mois, labels, lignes, resume });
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
