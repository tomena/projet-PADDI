import type { VercelRequest, VercelResponse } from "@vercel/node";
import { createHmac, createHash, timingSafeEqual } from "crypto";

/*
  Variables d'environnement à définir dans Vercel (Settings > Environment Variables) :
    COUTS_MOT_DE_PASSE : le mot de passe partagé avec les collègues
    COUTS_SECRET       : une longue chaîne aléatoire (ex. générée avec `openssl rand -hex 32`)
  Après modification, il faut redéployer le projet.
*/

const COOKIE = "couts_acces";
const DUREE_S = 1 * 60 * 60; // durée de la session : 8 heures
const DOMAINE = "@giz.de";

const secret = () => process.env.COUTS_SECRET || "";
const motDePasse = () => process.env.COUTS_MOT_DE_PASSE || "";

// Vérifie que l'adresse se termine par @giz.de et qu'elle a une partie avant le @
const emailAutorise = (email: string) => {
  const v = email.trim().toLowerCase();
  return v.endsWith(DOMAINE) && v.length > DOMAINE.length;
};

const signer = (exp: string) => createHmac("sha256", secret()).update(exp).digest("hex");

function jetonValide(jeton: string | undefined): boolean {
  if (!jeton || !secret()) return false;
  const [exp, sig] = jeton.split(".");
  if (!exp || !sig || Date.now() > Number(exp)) return false;
  const attendu = Buffer.from(signer(exp));
  const recu = Buffer.from(sig);
  return attendu.length === recu.length && timingSafeEqual(attendu, recu);
}

function lireCookie(req: VercelRequest): string | undefined {
  const m = (req.headers.cookie || "").match(new RegExp(`(?:^|; )${COOKIE}=([^;]+)`));
  return m?.[1];
}

// Comparaison à temps constant, sur des empreintes de même longueur
const egaux = (a: string, b: string) =>
  timingSafeEqual(createHash("sha256").update(a).digest(), createHash("sha256").update(b).digest());

export default function handler(req: VercelRequest, res: VercelResponse) {
  // Vérifier si l'accès est déjà accordé
  if (req.method === "GET") {
    return res.status(200).json({ ok: jetonValide(lireCookie(req)) });
  }

  // Envoyer l'adresse et le mot de passe
  if (req.method === "POST") {
    const email = String(req.body?.email ?? "");
    const saisi = String(req.body?.motDePasse ?? "");

    // 1) Adresse : doit se terminer par @giz.de
    if (!emailAutorise(email)) {
      return res.status(403).json({ ok: false, erreur: "domaine" });
    }

    // 2) Mot de passe partagé
    if (!motDePasse() || !saisi || !egaux(saisi, motDePasse())) {
      return res.status(401).json({ ok: false, erreur: "motdepasse" });
    }

    const exp = String(Date.now() + DUREE_S * 1000);
    const jeton = `${exp}.${signer(exp)}`;
    res.setHeader(
      "Set-Cookie",
      `${COOKIE}=${jeton}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${DUREE_S}`
    );
    return res.status(200).json({ ok: true });
  }

  // Se déconnecter
  if (req.method === "DELETE") {
    res.setHeader("Set-Cookie", `${COOKIE}=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0`);
    return res.status(200).json({ ok: false });
  }

  return res.status(405).end();
}
