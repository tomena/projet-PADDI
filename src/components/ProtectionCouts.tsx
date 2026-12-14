import { useEffect, useState } from "react";
import type { FormEvent, ReactNode } from "react";

/*
  Enveloppe les pages de suivi des coûts :
    <ProtectionCouts><SuiviCouts /></ProtectionCouts>
  Étape 1 : adresse se terminant par @giz.de
  Étape 2 : mot de passe partagé
  Le contrôle réel est fait par la fonction serveur /api/couts-acces.
*/

const DOMAINE = "@giz.de";
const API = "/api/import?type=couts-acces";
const MSG_ACCES_REFUSE = `Accès refusé : cette page est réservée au personnel disposant d'une adresse ${DOMAINE}.`;

const emailAutorise = (v: string) => {
  const x = v.trim().toLowerCase();
  return x.endsWith(DOMAINE) && x.length > DOMAINE.length;
};

export default function ProtectionCouts({ children }: { children: ReactNode }) {
  const [etat, setEtat] = useState<"verif" | "ok" | "bloque">("verif");
  const [etape, setEtape] = useState<"email" | "mdp">("email");
  const [email, setEmail] = useState("");
  const [mdp, setMdp] = useState("");
  const [erreur, setErreur] = useState("");
  const [envoi, setEnvoi] = useState(false);

  useEffect(() => {
    fetch(API, { credentials: "same-origin" })
      .then((r) => r.json())
      .then((j) => setEtat(j.ok ? "ok" : "bloque"))
      .catch(() => setEtat("bloque"));
  }, []);

  // Étape 1 : vérifier le domaine de l'adresse avant de demander le mot de passe
  const continuer = (e: FormEvent) => {
    e.preventDefault();
    if (!emailAutorise(email)) {
      setErreur(MSG_ACCES_REFUSE);
      return;
    }
    setErreur("");
    setEtape("mdp");
  };

  // Étape 2 : envoi au serveur, qui revérifie l'adresse et le mot de passe
  const valider = async (e: FormEvent) => {
    e.preventDefault();
    setEnvoi(true);
    setErreur("");
    try {
      const r = await fetch(API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), motDePasse: mdp }),
        credentials: "same-origin",
      });
      if (r.ok) {
        setEtat("ok");
        setMdp("");
        return;
      }
      if (r.status === 403) {
        setErreur(MSG_ACCES_REFUSE);
        setEtape("email");
        setMdp("");
      } else {
        setErreur("Mot de passe incorrect.");
      }
    } catch {
      setErreur("Erreur de connexion, réessayez.");
    } finally {
      setEnvoi(false);
    }
  };

  if (etat === "ok") return <>{children}</>;
  if (etat === "verif") return null;

  const champ = {
    height: 40, padding: "0 12px", borderRadius: 10, fontSize: 14,
    border: "1px solid rgba(127,127,127,.4)", background: "transparent", color: "inherit",
  } as const;

  const bouton = {
    height: 40, borderRadius: 10, border: 0, cursor: envoi ? "wait" : "pointer",
    background: "#15803d", color: "#fff", fontSize: 14, fontWeight: 700,
  } as const;

  return (
    <div
      style={{
        minHeight: "60vh", display: "grid", placeItems: "center", padding: 16,
        fontFamily: "system-ui, -apple-system, sans-serif",
      }}
    >
      <form
        onSubmit={etape === "email" ? continuer : valider}
        style={{
          width: "min(360px, 100%)", padding: "24px 22px", borderRadius: 16,
          background: "var(--surface, #fff)", color: "var(--text, #0f172a)",
          border: "1px solid rgba(127,127,127,.25)", boxShadow: "0 10px 30px rgba(0,0,0,.12)",
          display: "flex", flexDirection: "column", gap: 12,
        }}
      >
        <h2 style={{ margin: 0, fontSize: 17, fontWeight: 800 }}>Accès restreint</h2>

        {etape === "email" ? (
          <>
            <p style={{ margin: 0, fontSize: 13, lineHeight: 1.5, opacity: 0.8 }}>
              Saisissez votre adresse professionnelle ({DOMAINE}).
            </p>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={`prenom.nom${DOMAINE}`}
              autoFocus
              autoComplete="username"
              required
              style={champ}
            />
            {erreur && <p role="alert" style={{ margin: 0, fontSize: 12.5, color: "#dc2626" }}>{erreur}</p>}
            <button type="submit" style={bouton}>Continuer</button>
          </>
        ) : (
          <>
            <p style={{ margin: 0, fontSize: 13, lineHeight: 1.5, opacity: 0.8 }}>
              Connecté comme <strong>{email.trim()}</strong>.{" "}
              <button
                type="button"
                onClick={() => { setEtape("email"); setMdp(""); setErreur(""); }}
                style={{ background: "none", border: 0, padding: 0, color: "#15803d", cursor: "pointer", fontSize: 13, textDecoration: "underline" }}
              >
                Changer
              </button>
            </p>
            <input
              type="password"
              value={mdp}
              onChange={(e) => setMdp(e.target.value)}
              placeholder="Mot de passe"
              autoFocus
              autoComplete="current-password"
              required
              style={champ}
            />
            {erreur && <p role="alert" style={{ margin: 0, fontSize: 12.5, color: "#dc2626" }}>{erreur}</p>}
            <button type="submit" disabled={envoi} style={bouton}>
              {envoi ? "Vérification…" : "Accéder"}
            </button>
          </>
        )}
      </form>
    </div>
  );
}
