import { useEffect, useState } from "react";
import type { FormEvent, ReactNode, CSSProperties } from "react";

/*
  Enveloppe les pages de suivi des coûts :
    <ProtectionCouts><SuiviCouts /></ProtectionCouts>
  Une seule fenêtre : identifiant + mot de passe.
  Le champ identifiant passe en bordure rouge si l'adresse ne se termine pas par @giz.de.
  Le contrôle réel est fait par la fonction serveur (api/import?type=couts-acces).
*/

const DOMAINE = "@giz.de";
const API = "/api/import?type=couts-acces";
const MSG_ECHEC = "Identifiant ou mot de passe incorrect.";

const emailAutorise = (v: string) => {
  const x = v.trim().toLowerCase();
  return x.endsWith(DOMAINE) && x.length > DOMAINE.length;
};

const base: CSSProperties = {
  height: 40, padding: "0 12px", borderRadius: 10, fontSize: 14,
  background: "transparent", color: "inherit", outline: "none",
};

export default function ProtectionCouts({ children }: { children: ReactNode }) {
  const [etat, setEtat] = useState<"verif" | "ok" | "bloque">("verif");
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

  // Bordure rouge dès que l'identifiant saisi ne correspond pas au domaine
  const emailInvalide = email.trim() !== "" && !emailAutorise(email);

  const valider = async (e: FormEvent) => {
    e.preventDefault();
    // Domaine invalide : on n'envoie rien, la bordure rouge suffit d'indication
    if (!emailAutorise(email)) {
      setErreur(MSG_ECHEC);
      return;
    }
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
      } else {
        setErreur(MSG_ECHEC);
        setMdp("");
      }
    } catch {
      setErreur("Erreur de connexion, réessayez.");
    } finally {
      setEnvoi(false);
    }
  };

  if (etat === "ok") return <>{children}</>;
  if (etat === "verif") return null;

  const bordure = (invalide: boolean): CSSProperties => ({
    ...base,
    border: `1px solid ${invalide ? "#dc2626" : "rgba(127,127,127,.4)"}`,
    boxShadow: invalide ? "0 0 0 1px #dc2626" : "none",
  });

  return (
    <div
      style={{
        minHeight: "60vh", display: "grid", placeItems: "center", padding: 16,
        fontFamily: "system-ui, -apple-system, sans-serif",
      }}
    >
      <form
        onSubmit={valider}
        noValidate
        style={{
          width: "min(360px, 100%)", padding: "24px 22px", borderRadius: 16,
          background: "var(--surface, #fff)", color: "var(--text, #0f172a)",
          border: "1px solid rgba(127,127,127,.25)", boxShadow: "0 10px 30px rgba(0,0,0,.12)",
          display: "flex", flexDirection: "column", gap: 12,
        }}
      >
        <h2 style={{ margin: 0, fontSize: 17, fontWeight: 800 }}>Connexion</h2>

        <input
          type="email"
          value={email}
          onChange={(e) => { setEmail(e.target.value); setErreur(""); }}
          placeholder="Identifiant"
          aria-label="Identifiant"
          aria-invalid={emailInvalide}
          autoFocus
          autoComplete="username"
          style={bordure(emailInvalide)}
        />

        <input
          type="password"
          value={mdp}
          onChange={(e) => { setMdp(e.target.value); setErreur(""); }}
          placeholder="Mot de passe"
          aria-label="Mot de passe"
          autoComplete="current-password"
          style={bordure(false)}
        />

        {erreur && <p role="alert" style={{ margin: 0, fontSize: 12.5, color: "#dc2626" }}>{erreur}</p>}

        <button
          type="submit"
          disabled={envoi}
          style={{
            height: 40, borderRadius: 10, border: 0, cursor: envoi ? "wait" : "pointer",
            background: "#15803d", color: "#fff", fontSize: 14, fontWeight: 700,
          }}
        >
          {envoi ? "Vérification…" : "Se connecter"}
        </button>
      </form>
    </div>
  );
}
