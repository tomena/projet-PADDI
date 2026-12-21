// Fichier : src/components/CompteurVisites.tsx  (version finale)
// Nécessite la nouvelle réponse de server/compteur.ts (labels + lignes).
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { BarChart3, X } from "lucide-react";
import {
  LineChart, Line, XAxis, YAxis, Tooltip, Legend, CartesianGrid, ResponsiveContainer,
} from "recharts";
import LoginModal from "./LoginModal";

type Periode = "jour" | "semaine" | "mois" | "annee";
type Vue = "ferme" | "connexion" | "refus" | "stats";
type Ligne = { nom: string; valeurs: (number | null)[] };
type Resume = {
  totalPeriode: number;
  moyenne: number;
  libelleMoyenne: string;
  pic: { label: string; valeur: number } | null;
};
type Reponse = {
  total: number;
  labels: string[];
  lignes: Ligne[];
  resume: Resume;
};

const DESCRIPTIONS: Record<Periode, string> = {
  jour: "Visites par jour de la semaine (Lun à Dim), une courbe par semaine du mois choisi",
  semaine: "Visites par semaine du mois en cours",
  mois: "Visites par mois de l'année en cours",
  annee: "Visites par année, depuis 2024",
};

const PERIODES: { key: Periode; label: string }[] = [
  { key: "jour", label: "Jour" },
  { key: "semaine", label: "Semaine" },
  { key: "mois", label: "Mois" },
  { key: "annee", label: "Année" },
];

// Les 12 derniers mois, du plus récent au plus ancien
function listeMois(): { valeur: string; libelle: string }[] {
  const aujourdhui = new Date();
  return Array.from({ length: 12 }, (_, k) => {
    const d = new Date(aujourdhui.getFullYear(), aujourdhui.getMonth() - k, 1);
    return {
      valeur: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`,
      libelle: d.toLocaleDateString("fr-FR", { month: "long", year: "numeric" }),
    };
  });
}
const MOIS_OPTIONS = listeMois();
const MOIS_COURANT = MOIS_OPTIONS[0].valeur;

// Couleurs des courbes (jusqu'à 5 semaines)
const COULEURS = ["var(--accent)", "#e8a317", "#3f9b63", "#c0568a", "#7c67c7"];

// Adresse du routeur api/import.ts (le même que pour les autres imports)
const API = "/api/import";
const url = (action: string, extra = "") => `${API}?type=compteur&action=${action}${extra}`;

// Jeton de connexion fourni par le système existant (même clé que l'application)
const CLE_JETON = "paddi-compteur-jeton";

export default function CompteurVisites() {
  const [vue, setVue] = useState<Vue>("ferme");
  const [periode, setPeriode] = useState<Periode>("jour");
  const [mois, setMois] = useState<string>(MOIS_COURANT);
  const [total, setTotal] = useState<number | null>(null);
  const [reponse, setReponse] = useState<Reponse | null>(null);
  const [chargement, setChargement] = useState(false);

  // Compte chaque ouverture de l'application
  useEffect(() => {
    fetch(url("visites"), { method: "POST" }).catch(() => {});
  }, []);

  const chargerStats = async (p: Periode, m: string) => {
    const jeton = localStorage.getItem(CLE_JETON);
    if (!jeton) {
      setVue("connexion");
      return;
    }
    setChargement(true);
    try {
      const r = await fetch(url("stats", `&periode=${p}&mois=${m}`), {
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
      setReponse(d.labels ? d : null);
    } catch {
      setTotal(null);
      setReponse(null);
    } finally {
      setChargement(false);
    }
  };

  // Changer de période ou de mois recharge le graphique
  useEffect(() => {
    if (vue === "stats") chargerStats(periode, mois);
  }, [periode, mois]); // eslint-disable-line react-hooks/exhaustive-deps

  // Données du graphique : une ligne par point de l'axe X (Lun..Dim, S1..S4, mois, années)
  const donnees = useMemo(() => {
    if (!reponse) return [];
    return reponse.labels.map((label, i) => {
      const point: Record<string, string | number | null> = { label };
      reponse.lignes.forEach((l) => {
        point[l.nom] = l.valeurs[i] ?? null;
      });
      return point;
    });
  }, [reponse]);

  const ouvrir = () => {
    if (localStorage.getItem(CLE_JETON)) {
      setVue("stats");
      chargerStats(periode, mois);
    } else {
      setVue("connexion");
    }
  };

  // Connexion réussie dans la fenêtre existante : on garde le jeton et on charge les statistiques
  const apresConnexion = (_nom: string, jeton: string) => {
    localStorage.setItem(CLE_JETON, jeton);
    setVue("stats");
    chargerStats(periode, mois);
  };

  const fermer = () => setVue("ferme");

  const deconnecter = () => {
    localStorage.removeItem(CLE_JETON);
    setTotal(null);
    setReponse(null);
    setVue("ferme");
  };

  const resume = reponse?.resume ?? null;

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

            <div className="adm-controles">
              <div className="adm-tabs" role="group" aria-label="Période">
                {PERIODES.map((p) => (
                  <button key={p.key} type="button" aria-pressed={periode === p.key} onClick={() => setPeriode(p.key)}>
                    {p.label}
                  </button>
                ))}
              </div>

              {periode === "jour" && (
                <select
                  className="adm-mois"
                  value={mois}
                  onChange={(e) => setMois(e.target.value)}
                  aria-label="Mois"
                >
                  {MOIS_OPTIONS.map((o) => (
                    <option key={o.valeur} value={o.valeur}>{o.libelle}</option>
                  ))}
                </select>
              )}
            </div>

            <p className="adm-desc">{DESCRIPTIONS[periode]}</p>

            <div style={{ width: "100%", height: 280 }}>
              {chargement && !reponse ? (
                <p className="adm-note">Chargement…</p>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={donnees} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" />
                    <XAxis
                      dataKey="label"
                      padding={{ left: 16, right: 16 }}
                      tick={{ fontSize: 11, fill: "var(--muted)" }}
                    />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "var(--muted)" }} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    {reponse?.lignes.map((l, i) => (
                      <Line
                        key={l.nom}
                        type="monotone"
                        dataKey={l.nom}
                        name={l.nom === "Visites" ? "Visites" : `Semaine ${l.nom.replace("S", "")}`}
                        stroke={COULEURS[i % COULEURS.length]}
                        strokeWidth={2}
                        dot={{ r: 3 }}
                        connectNulls={false}
                      />
                    ))}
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
.adm-controles{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:10px}
.adm-tabs{display:flex;gap:4px;flex-wrap:wrap}
.adm-tabs button{padding:5px 12px;border:1px solid var(--line);border-radius:8px;background:transparent;color:var(--ink);font-weight:600;cursor:pointer}
.adm-tabs button[aria-pressed="true"]{background:var(--accent);color:#fff;border-color:var(--accent)}
.adm-mois{padding:5px 10px;border:1px solid var(--line);border-radius:8px;background:var(--bg);color:var(--ink);font:inherit;cursor:pointer}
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
