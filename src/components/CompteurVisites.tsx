// Fichier : src/components/CompteurVisites.tsx  (version finale)
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { BarChart3, X } from "lucide-react";
import { LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer } from "recharts";
import LoginModal from "./LoginModal";

type Periode = "jour" | "semaine" | "mois" | "annee";
type Vue = "ferme" | "connexion" | "refus" | "stats";
type Point = { label: string; valeur: number | null };
type Resume = {
  totalPeriode: number;
  moyenne: number;
  libelleMoyenne: string;
  pic: { label: string; valeur: number } | null;
};

const DESCRIPTIONS: Record<Periode, string> = {
  jour: "Moyenne de visites par jour de la semaine, sur les 8 dernières semaines",
  semaine: "Visites par semaine du mois en cours",
  mois: "Visites par mois de l'année en cours",
  annee: "Visites par année, sur les 5 dernières années",
};

const PERIODES: { key: Periode; label: string }[] = [
  { key: "jour", label: "Jour" },
  { key: "semaine", label: "Semaine" },
  { key: "mois", label: "Mois" },
  { key: "annee", label: "Année" },
];

// Adresse du routeur api/import.ts (le même que pour les autres imports)
const API = "/api/import";
const url = (action: string, extra = "") => `${API}?type=compteur&action=${action}${extra}`;

// Jeton de connexion fourni par le système existant (même clé que l'application)
const CLE_JETON = "paddi-compteur-jeton";

export default function CompteurVisites() {
  const [vue, setVue] = useState<Vue>("ferme");
  const [periode, setPeriode] = useState<Periode>("jour");
  const [total, setTotal] = useState<number | null>(null);
  const [serie, setSerie] = useState<Point[]>([]);
  const [resume, setResume] = useState<Resume | null>(null);
  const [chargement, setChargement] = useState(false);

  // Compte chaque ouverture de l'application
  useEffect(() => {
    fetch(url("visites"), { method: "POST" }).catch(() => {});
  }, []);

  const chargerStats = async (p: Periode) => {
    const jeton = localStorage.getItem(CLE_JETON);
    if (!jeton) {
      setVue("connexion");
      return;
    }
    setChargement(true);
    try {
      const r = await fetch(url("stats", `&periode=${p}`), {
        headers: { Authorization: `Bearer ${jeton}` },
      });
      if (r.status === 401) {
        // Connexion expirée : on redemande la connexion
        localStorage.removeItem(CLE_JETON);
        setVue("connexion");
        return;
      }
      if (r.status === 403) {
        // Connecté, mais pas administrateur
        localStorage.removeItem(CLE_JETON);
        setVue("refus");
        return;
      }
      const d = await r.json();
      setTotal(d.total ?? null);
      setSerie(d.serie ?? []);
      setResume(d.resume ?? null);
    } catch {
      setTotal(null);
      setSerie([]);
    } finally {
      setChargement(false);
    }
  };

  // Changer de période recharge le graphique
  useEffect(() => {
    if (vue === "stats") chargerStats(periode);
  }, [periode]); // eslint-disable-line react-hooks/exhaustive-deps

  const ouvrir = () => {
    if (localStorage.getItem(CLE_JETON)) {
      setVue("stats");
      chargerStats(periode);
    } else {
      setVue("connexion");
    }
  };

  // Connexion réussie dans la fenêtre existante : on garde le jeton et on charge les statistiques
  const apresConnexion = (_nom: string, jeton: string) => {
    localStorage.setItem(CLE_JETON, jeton);
    setVue("stats");
    chargerStats(periode);
  };

  const fermer = () => setVue("ferme");

  const deconnecter = () => {
    localStorage.removeItem(CLE_JETON);
    setTotal(null);
    setSerie([]);
    setResume(null);
    setVue("ferme");
  };

  const fenetre = (
    <div className="adm-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) fermer(); }}>
      <div className="adm-modal" role="dialog" aria-modal="true" aria-label="Visiteurs de l'application">
        {vue === "refus" && (
          <>
            <div className="adm-head">
              <h2>Accès</h2>
              <button type="button" className="adm-x" onClick={fermer} aria-label="Fermer"><X size={16} /></button>
            </div>
            <p className="adm-refus">Désolé! Vous n'êtes pas autorisé</p>
          </>
        )}

        {vue === "stats" && (
          <>
            <div className="adm-head">
              <h2>Visiteurs de l'application</h2>
              <button type="button" className="adm-x" onClick={fermer} aria-label="Fermer"><X size={16} /></button>
            </div>

            <div className="adm-total">
              {total == null ? "—" : total.toLocaleString("fr-FR")} <small>visites au total</small>
            </div>

            {resume && (
              <div className="adm-resume">
                <div>
                  <span>Total de la période</span>
                  <b>{resume.totalPeriode.toLocaleString("fr-FR")}</b>
                </div>
                <div>
                  <span>{resume.libelleMoyenne}</span>
                  <b>{resume.moyenne.toLocaleString("fr-FR")}</b>
                </div>
                <div>
                  <span>Pic</span>
                  <b>{resume.pic ? `${resume.pic.label} (${resume.pic.valeur.toLocaleString("fr-FR")})` : "—"}</b>
                </div>
              </div>
            )}

            <div className="adm-tabs" role="group" aria-label="Période">
              {PERIODES.map((p) => (
                <button key={p.key} type="button" aria-pressed={periode === p.key} onClick={() => setPeriode(p.key)}>
                  {p.label}
                </button>
              ))}
            </div>

            <p className="adm-desc">{DESCRIPTIONS[periode]}</p>

            <div style={{ width: "100%", height: 260 }}>
              {chargement && serie.length === 0 ? (
                <p className="adm-note">Chargement…</p>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={serie} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: "var(--muted)" }} />
                    <YAxis allowDecimals={periode === "jour"} tick={{ fontSize: 11, fill: "var(--muted)" }} />
                    <Tooltip />
                    <Line type="monotone" dataKey="valeur" name="Visites" stroke="var(--accent)" strokeWidth={2} dot={{ r: 3 }} />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </div>

            <div className="adm-foot">
              <span>Historique depuis la mise en place du compteur</span>
              <button type="button" className="adm-link" onClick={deconnecter}>Se déconnecter</button>
            </div>
          </>
        )}
      </div>
    </div>
  );

  return (
    <>
      <button
        type="button"
        className="compteur-btn"
        onClick={ouvrir}
        aria-label="Statistiques des visiteurs"
        title="Statistiques des visiteurs"
      >
        <BarChart3 size={18} />
      </button>

      {/* Connexion : la fenêtre existante de l'application */}
      {vue === "connexion" && <LoginModal onClose={fermer} onSuccess={apresConnexion} />}

      {/* Refus et statistiques */}
      {(vue === "refus" || vue === "stats") && createPortal(fenetre, document.body)}

      <style>{CSS}</style>
    </>
  );
}

const CSS = `
.compteur-btn{display:inline-flex;align-items:center;justify-content:center;width:34px;height:34px;border:1px solid var(--line);border-radius:8px;background:var(--surface);color:var(--ink);cursor:pointer;flex-shrink:0}
.adm-overlay{position:fixed;inset:0;z-index:3000;display:grid;place-items:center;padding:16px;background:rgba(0,0,0,.45)}
.adm-modal{width:min(640px,100%);max-height:90dvh;overflow:auto;background:var(--surface);color:var(--ink);border:1px solid var(--line);border-radius:14px;padding:18px;box-shadow:0 12px 40px rgba(0,0,0,.3);font:14px/1.5 "IBM Plex Sans",system-ui,sans-serif}
.adm-head{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:12px}
.adm-head h2{font-size:18px;margin:0}
.adm-x{width:32px;height:32px;display:inline-flex;align-items:center;justify-content:center;border:1px solid var(--line);border-radius:8px;background:transparent;color:var(--ink);cursor:pointer}
.adm-refus{font-size:18px;font-weight:700;color:#b23a2e;padding:24px 0;text-align:center}
.adm-total{font-size:30px;font-weight:700;margin:4px 0 12px}
.adm-total small{font-size:13px;font-weight:600;color:var(--muted)}
.adm-tabs{display:flex;gap:4px;margin-bottom:10px;flex-wrap:wrap}
.adm-tabs button{padding:5px 12px;border:1px solid var(--line);border-radius:8px;background:transparent;color:var(--ink);font-weight:600;cursor:pointer}
.adm-tabs button[aria-pressed="true"]{background:var(--accent);color:#fff;border-color:var(--accent)}
.adm-note{color:var(--muted);padding:24px 0;text-align:center}
.adm-foot{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-top:8px;font-size:12px;color:var(--muted)}
.adm-link{border:0;background:none;color:var(--accent);font-weight:600;cursor:pointer;text-decoration:underline;padding:0}
.adm-resume{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:0 0 12px}
.adm-resume div{border:1px solid var(--line);border-radius:10px;padding:8px 10px;background:var(--bg);display:flex;flex-direction:column;gap:2px;min-width:0}
.adm-resume span{font-size:11px;color:var(--muted)}
.adm-resume b{font-size:15px;overflow-wrap:anywhere}
.adm-desc{font-size:12px;color:var(--muted);margin:0 0 8px}
@media (max-width:520px){.adm-resume{grid-template-columns:1fr}}
`;
