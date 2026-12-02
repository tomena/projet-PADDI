import { useEffect, useMemo, useState } from "react";
import { useLanguage } from "../context/LanguageContext";
import LoginModal from "../components/LoginModal";
import UpdateModal from "../components/UpdateModal";
import {
  CalendarDays, RotateCcw, RefreshCw, Building2, Info, User, Plane, FileText, ShoppingCart,
  HardHat, Landmark, Cog, Receipt, Handshake, Users, Coins,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

/* ================= TYPES ================= */

interface CoutActivite {
  Année: number;
  Mois: string;
  UC: string;
  [key: string]: any;
}

/* ================= TRADUCTIONS ================= */

const fr = {
  title: "Budget de l’antenne",
  subtitle: "Suivi budgétaire · Plan Stratégique 2024 - 2030",
  updated: "Données mises à jour le",
  update: "Mettre à jour",
  year: "Année",
  month: "Mois",
  unit: "Unité de coordination",
  all: "Tous",
  reset: "Réinitialiser",
  disbursed: "Décaissé",
  planned: "Planifié",
  global: "Taux d’avancement global",
  progressComponent: "Avancement par composante",
  progressInstrument: "Avancement par instrument",
  legend: "Légende",
  info: "Le taux d’avancement est calculé par rapport à la planification annuelle de l’année sélectionnée.",
  c1: "C1. Gestion des services écosystémiques",
  c2: "C2. Gouvernance environnementale décentralisée",
  c3: "C3. Développement des paysages productifs",
  c4: "C4. Création d’emplois verts",
  experts: "Experts",
  missionInt: "Missions internes",
  missionPart: "Missions partenaires",
  contrats: "Contrats",
  achats: "Achats par le projet",
  construction: "Construction (LP 005)",
  financements: "Financements",
  frais: "Frais généraux + TVA GER",
  months: ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"],
};

type Txt = typeof fr;

const en: Txt = {
  title: "Office budget",
  subtitle: "Budget monitoring · Strategic Plan 2024 - 2030",
  updated: "Data updated on",
  update: "Update",
  year: "Year",
  month: "Month",
  unit: "Coordination unit",
  all: "All",
  reset: "Reset",
  disbursed: "Disbursed",
  planned: "Planned",
  global: "Overall progress rate",
  progressComponent: "Progress by component",
  progressInstrument: "Progress by instrument",
  legend: "Legend",
  info: "The progress rate is calculated against the annual plan for the selected year.",
  c1: "C1. Ecosystem services management",
  c2: "C2. Decentralized environmental governance",
  c3: "C3. Development of productive landscapes",
  c4: "C4. Creation of green jobs",
  experts: "Experts",
  missionInt: "Internal missions",
  missionPart: "Partner missions",
  contrats: "Contracts",
  achats: "Purchases by the project",
  construction: "Construction (LP 005)",
  financements: "Funding",
  frais: "Overheads + VAT GER",
  months: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
};

const de: Txt = {
  title: "Budget der Antenne",
  subtitle: "Budgetüberwachung · Strategischer Plan 2024 - 2030",
  updated: "Daten aktualisiert am",
  update: "Aktualisieren",
  year: "Jahr",
  month: "Monat",
  unit: "Koordinationseinheit",
  all: "Alle",
  reset: "Zurücksetzen",
  disbursed: "Ausgezahlt",
  planned: "Geplant",
  global: "Gesamtfortschritt",
  progressComponent: "Fortschritt nach Komponente",
  progressInstrument: "Fortschritt nach Instrument",
  legend: "Legende",
  info: "Die Fortschrittsrate wird anhand der Jahresplanung des ausgewählten Jahres berechnet.",
  c1: "C1. Management von Ökosystemdienstleistungen",
  c2: "C2. Dezentralisierte Umweltgovernance",
  c3: "C3. Entwicklung produktiver Landschaften",
  c4: "C4. Schaffung grüner Arbeitsplätze",
  experts: "Experten",
  missionInt: "Interne Missionen",
  missionPart: "Partner-Missionen",
  contrats: "Verträge",
  achats: "Einkäufe des Projekts",
  construction: "Bau (LP 005)",
  financements: "Finanzierungen",
  frais: "Gemeinkosten + MWST GER",
  months: ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"],
};

const mg: Txt = {
  title: "Tetibolan’ny antenina",
  subtitle: "Fanaraha-maso ny tetibola · Drafitra Stratejika 2024 - 2030",
  updated: "Nohavaozina tamin’ny",
  update: "Havaozina",
  year: "Taona",
  month: "Volana",
  unit: "Vondrom-pandrindrana",
  all: "Rehetra",
  reset: "Avereno",
  disbursed: "Voavoaka",
  planned: "Voalamina",
  global: "Tahan’ny fivoaran’ny vidim-panatanterahana",
  progressComponent: "Fivoarana isaky ny singa",
  progressInstrument: "Fivoarana isaky ny fitaovana",
  legend: "Fanazavana",
  info: "Ny tahan’ny fivoarana dia kajiana raha oharina amin’ny drafitra isan-taona voafantina.",
  c1: "C1. Fitantanana ny serivisy ara-tontolo iainana",
  c2: "C2. Fitantanana ny tontolo iainana ifotony",
  c3: "C3. Fampandrosoana ny tontolo-tany mpamokatra",
  c4: "C4. Famoronana asa maitso",
  experts: "Manam-pahaizana",
  missionInt: "Iraka anatiny",
  missionPart: "Iraka miaraka amin’ny mpiara-miasa",
  contrats: "Fifanekena",
  achats: "Fividianana ataon’ny tetikasa",
  construction: "Fanorenana (LP 005)",
  financements: "Famatsiam-bola",
  frais: "Saran’ny ankapobeny + TVA GER",
  months: ["Janoary", "Febroary", "Martsa", "Aprily", "Mey", "Jona", "Jolay", "Aogositra", "Septambra", "Oktobra", "Novambra", "Desambra"],
};

const TEXT: Record<string, Txt> = { fr, en, de, mg };
const LOCALES: Record<string, string> = { fr: "fr-FR", en: "en-GB", de: "de-DE", mg: "fr-FR" };

/* ================= CONSTANTES & OUTILS ================= */

const ordreMois = ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"];

const n = (v: any) => {
  const x = Number(v);
  return Number.isFinite(x) ? x : 0;
};
const clampPct = (p: number) => Math.min(100, Math.max(0, Number.isFinite(p) ? p : 0));
const parMois = (a: any, b: any) => ordreMois.indexOf(a.Mois) - ordreMois.indexOf(b.Mois);

// Rouge < 25 · Orange < 50 · Vert < 75 · Bleu ≥ 75 (même échelle que la légende)
const getProgressColor = (percent: number) =>
  percent < 25 ? "#ef4444" : percent < 50 ? "#f59e0b" : percent < 75 ? "#22c55e" : "#2563eb";

function useGeoJSON(url: string) {
  const [data, setData] = useState<any>(null);
  useEffect(() => {
    let cancelled = false;
    fetch(url)
      .then((r) => {
        if (!r.ok) throw new Error(`${url} introuvable`);
        return r.json();
      })
      .then((d) => {
        if (!cancelled) setData(d);
      })
      .catch((err) => console.error("Erreur chargement", url, err));
    return () => {
      cancelled = true;
    };
  }, [url]);
  return data;
}

/* ================= COMPOSANTS ================= */

type Labels = { disbursed: string; planned: string };

interface ProgressRowProps {
  label: string;
  color: string;
  percent: number;
  dec: number;
  plan: number;
  labels: Labels;
  eur: (v: number) => string;
  icon?: LucideIcon;
}

function ProgressRow({ label, color, percent, dec, plan, labels, eur, icon: Icon }: ProgressRowProps) {
  const p = clampPct(percent);
  const c = getProgressColor(p);
  return (
    <div className="ba-row">
      <div className="ba-row-top">
        <div className="ba-row-label">
          {Icon ? <Icon size={15} color={color} style={{ flexShrink: 0 }} /> : <span className="ba-dot" style={{ background: color }} />}
          <span>{label}</span>
        </div>
        <div className="ba-row-pct" style={{ color: c }}>{p.toFixed(1)}%</div>
      </div>
      <div className="ba-bar">
        <div className="ba-bar-fill" style={{ width: `${p}%`, background: c }} />
      </div>
      <div className="ba-row-amounts">
        <span>{labels.disbursed} : <strong>{eur(dec)}</strong></span>
        <span>{labels.planned} : <strong>{eur(plan)}</strong></span>
      </div>
    </div>
  );
}

/* ================= CSS ================= */

const CSS = `
.ba-page{font-family:Inter,system-ui,sans-serif;color:var(--text);padding:12px;box-sizing:border-box;display:flex;flex-direction:column;gap:14px;min-width:0;width:100%}
.ba-head{display:flex;justify-content:space-between;align-items:flex-end;flex-wrap:wrap;gap:12px;padding-bottom:12px;border-bottom:1px solid var(--border)}
.ba-title{margin:0;font-size:clamp(18px,1.2vw + 12px,24px);font-weight:800;color:var(--accent);letter-spacing:-.3px}
.ba-sub{margin-top:4px;font-size:13px;color:var(--text-3)}
.ba-date{display:flex;align-items:center;gap:8px;font-size:12px;color:var(--text-3)}
.ba-date strong{color:var(--text-2)}

.ba-filters{display:grid;grid-template-columns:repeat(3,minmax(0,1fr)) auto;gap:12px;align-items:end}
.ba-field{min-width:0}
.ba-field label{display:block;font-size:11px;font-weight:700;color:var(--text-3);text-transform:uppercase;letter-spacing:.05em;margin-bottom:6px}
.ba-select{width:100%;height:38px;padding:0 10px;border:1px solid var(--border);border-radius:8px;background:var(--surface);color:var(--text);font-size:14px;font-weight:600;box-sizing:border-box}
.ba-hint{font-size:11px;color:var(--text-3);margin-top:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ba-actions{display:flex;gap:8px}
.ba-btn{height:38px;padding:0 14px;border-radius:8px;font-size:13px;font-weight:600;display:inline-flex;align-items:center;gap:6px;cursor:pointer;white-space:nowrap;border:1px solid var(--border);background:var(--surface);color:var(--text-2)}
.ba-btn:hover{background:var(--surface-2)}
.ba-btn-primary{background:var(--accent);border-color:var(--accent);color:#fff}
.ba-btn-primary:hover{filter:brightness(1.08);background:var(--accent)}

.ba-kpis{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
.ba-kpi{background:var(--surface);border:1px solid var(--border);border-radius:12px;padding:16px 18px;display:flex;flex-direction:column;gap:6px;min-width:0}
.ba-kpi-label{font-size:11px;font-weight:700;color:var(--text-3);text-transform:uppercase;letter-spacing:.05em}
.ba-kpi-value{font-size:clamp(18px,1.2vw + 10px,24px);font-weight:800;color:var(--text);line-height:1.15}
.ba-kpi-value.accent{color:var(--accent)}
.ba-kpi .ba-bar{margin-top:6px}

.ba-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;align-items:start}
.ba-panel{background:var(--surface);border:1px solid var(--border);border-radius:12px;padding:16px 18px;min-width:0}
.ba-panel h2{margin:0 0 14px;font-size:12px;font-weight:800;color:var(--text);text-transform:uppercase;letter-spacing:.05em}
.ba-list{display:flex;flex-direction:column;gap:14px}
.ba-row{display:flex;flex-direction:column;gap:6px;min-width:0}
.ba-row-top{display:flex;justify-content:space-between;align-items:center;gap:10px;min-width:0}
.ba-row-label{display:flex;align-items:center;gap:8px;font-size:13px;font-weight:600;color:var(--text);min-width:0}
.ba-row-label span:last-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ba-row-pct{font-size:13px;font-weight:800;flex-shrink:0}
.ba-dot{width:10px;height:10px;border-radius:999px;flex-shrink:0}
.ba-bar{height:8px;background:var(--track);border-radius:999px;overflow:hidden}
.ba-bar-fill{height:100%;border-radius:999px;transition:width .8s ease}
.ba-row-amounts{display:flex;justify-content:space-between;gap:10px;font-size:11px;color:var(--text-3);flex-wrap:wrap}
.ba-row-amounts strong{color:var(--text-2)}

.ba-foot{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;padding-top:12px;border-top:1px solid var(--border);font-size:12px;color:var(--text-2)}
.ba-legend{display:flex;gap:16px;flex-wrap:wrap;align-items:center}
.ba-legend-item{display:flex;align-items:center;gap:6px;font-weight:600}
.ba-info{display:flex;align-items:center;gap:6px;color:var(--text-3);max-width:560px}

@media (max-width:900px){
  .ba-kpis{grid-template-columns:1fr}
  .ba-grid{grid-template-columns:1fr}
  .ba-filters{grid-template-columns:repeat(2,minmax(0,1fr))}
  .ba-actions{grid-column:1/-1}
  .ba-actions .ba-btn{flex:1;justify-content:center}
}
@media (max-width:560px){
  .ba-filters{grid-template-columns:1fr}
  .ba-select{font-size:16px}
}
`;

/* ================= PAGE ================= */

export default function BudgetAntenne() {
  const { lang } = useLanguage();
  const t: Txt = TEXT[lang as string] ?? fr;
  const locale = LOCALES[lang as string] ?? "fr-FR";
  const nf = useMemo(() => new Intl.NumberFormat(locale), [locale]);
  const eur = (v: number) => `${nf.format(Math.round(v))} €`;

  const [annee, setAnnee] = useState<number>(2026);
  const [mois, setMois] = useState<string>("Tous");
  const [uc, setUc] = useState<string>("Tous");
  const [dateMaj, setDateMaj] = useState<string | null>(null);
  const [showLogin, setShowLogin] = useState(false);
  const [showUpdate, setShowUpdate] = useState(false);
  const [userName, setUserName] = useState("");
  const [token, setToken] = useState("");

  const coutJson = useGeoJSON("/data/Base_Cout_Activite.geojson");

  const data: CoutActivite[] = useMemo(
    () => coutJson?.features?.map((f: any) => f.properties) ?? [],
    [coutJson]
  );

  useEffect(() => {
    fetch("/api/derniere-maj")
      .then((r) => r.json())
      .then((d) => setDateMaj(d.date ?? null))
      .catch(() => setDateMaj(null));
  }, []);

  const dateAffichee = (() => {
    if (!dateMaj) return "—";
    const d = new Date(dateMaj);
    if (Number.isNaN(d.getTime())) return "—";
    return d.toLocaleDateString(locale, {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "Indian/Antananarivo",
    });
  })();

  const handleReset = () => {
    setAnnee(2026);
    setMois("Tous");
    setUc("Tous");
  };

  const annees = useMemo(
    () => Array.from(new Set(data.map((d) => d.Année))).sort((a, b) => a - b),
    [data]
  );
  const moisListe = useMemo(() => ordreMois.filter((m) => data.some((d) => d.Mois === m)), [data]);
  const ucListe = useMemo(() => Array.from(new Set(data.map((d) => d.UC))), [data]);

  /* Données de l'UC et du mois choisis */
  const { coutActuel, plan } = useMemo(() => {
    const lignes = data.filter((d) => d.Année === annee && d.UC === uc).sort(parMois);
    const actuel: any =
      mois !== "Tous"
        ? lignes.find((d) => d.Mois === mois) ?? {}
        : [...lignes].reverse().find((d) => n(d["D (EUR)"]) > 0) ?? {};
    // Budget planifié de l'année : identique tous les mois, on prend le maximum
    const planFn = (champ: string) => lignes.reduce((m, d) => Math.max(m, n(d[champ])), 0);
    return { coutActuel: actuel, plan: planFn };
  }, [data, annee, mois, uc]);

  const decaisse = n(coutActuel["D (EUR)"]);
  const planification = plan("PA (EUR)");
  const tauxAvancement = planification > 0 ? clampPct((decaisse / planification) * 100) : 0;

  const labels: Labels = { disbursed: t.disbursed, planned: t.planned };

  /* Avancement par composante */
  const composantes = [
    { code: "C1", label: t.c1, color: "#2563eb" },
    { code: "C2", label: t.c2, color: "#2563eb" },
    { code: "C3", label: t.c3, color: "#16a34a" },
    { code: "C4", label: t.c4, color: "#16a34a" },
  ].map((c) => {
    const dec = n(coutActuel[`D ${c.code} (EUR)`]);
    const pl = plan(`PA ${c.code} (EUR)`);
    return {
      ...c,
      dec,
      pl,
      percent: pl > 0 ? clampPct((dec / pl) * 100) : 0,
    };
  });

  /* Avancement par instrument (les cartes optionnelles n'apparaissent que si leur colonne existe) */
  const colonnes = useMemo(() => new Set(data.length ? Object.keys(data[0]) : []), [data]);

  const instruments = [
    { label: t.financements, icon: Handshake, color: "#2563eb", d: "DF (EUR)", pa: "PAF (EUR)" },
    { label: t.achats, icon: ShoppingCart, color: "#16a34a", d: "DA (EUR)", pa: "PAA (EUR)" },
    { label: t.contrats, icon: FileText, color: "#f59e0b", d: "DC (EUR)", pa: "PAC (EUR)" },
    { label: t.missionInt, icon: Plane, color: "#f97316", d: "DMI (EUR)", pa: "PAMI (EUR)" },
    { label: t.missionPart, icon: Users, color: "#f97316", d: "DMP (EUR)", pa: "PAMP (EUR)" },
    { label: t.experts, icon: User, color: "#2563eb", d: "DE (EUR)", pa: "PAE (EUR)", optionnel: true },
    { label: t.construction, icon: HardHat, color: "#b45309", d: "DCO (EUR)", pa: "PACO (EUR)", optionnel: true },
    { label: t.frais, icon: Receipt, color: "#db2777", d: "DFG (EUR)", pa: "PAFG (EUR)", optionnel: true },
  ]
    .filter((i) => !i.optionnel || colonnes.has(i.pa))
    .map((i) => {
      const dec = n(coutActuel[i.d]);
      const pl = plan(i.pa);
      return { ...i, dec, pl, percent: pl > 0 ? clampPct((dec / pl) * 100) : 0 };
    });

  /* Sous-titres des filtres */
  const subUC = ucListe.filter((u) => u !== "Tous").join(", ");
  const subAnnee = annees.length ? `${annees[0]} - ${annees[annees.length - 1]}` : "";

  const legend: [string, string][] = [
    ["#ef4444", "0 – 25%"],
    ["#f59e0b", "25 – 50%"],
    ["#22c55e", "50 – 75%"],
    ["#2563eb", "75 – 100%"],
  ];

  return (
    <div className="ba-page">
      <style>{CSS}</style>

      {/* ============ EN-TÊTE ============ */}
      <header className="ba-head">
        <div>
          <h1 className="ba-title">{t.title}</h1>
          <div className="ba-sub">{t.subtitle}</div>
        </div>
        <div className="ba-date">
          <CalendarDays size={16} />
          <span>{t.updated} <strong>{dateAffichee}</strong></span>
        </div>
      </header>

      {/* ============ FILTRES ============ */}
      <section className="ba-filters">
        <div className="ba-field">
          <label htmlFor="ba-annee">{t.year}</label>
          <select id="ba-annee" className="ba-select" value={annee} onChange={(e) => setAnnee(Number(e.target.value))}>
            {annees.map((a) => (
              <option key={a} value={a}>{a}</option>
            ))}
          </select>
          <div className="ba-hint">{subAnnee}</div>
        </div>

        <div className="ba-field">
          <label htmlFor="ba-mois">{t.month}</label>
          <select id="ba-mois" className="ba-select" value={mois} onChange={(e) => setMois(e.target.value)}>
            <option value="Tous">{t.all}</option>
            {moisListe.map((m) => (
              <option key={m} value={m}>{t.months[ordreMois.indexOf(m)] ?? m}</option>
            ))}
          </select>
        </div>

        <div className="ba-field">
          <label htmlFor="ba-uc">{t.unit}</label>
          <select id="ba-uc" className="ba-select" value={uc} onChange={(e) => setUc(e.target.value)}>
            {ucListe.map((u) => (
              <option key={u} value={u}>{u === "Tous" ? t.all : u}</option>
            ))}
          </select>
          <div className="ba-hint" title={subUC}>{subUC}</div>
        </div>

        <div className="ba-actions">
          <button type="button" className="ba-btn ba-btn-primary" onClick={() => setShowLogin(true)}>
            <RefreshCw size={15} />{t.update}
          </button>
          <button type="button" className="ba-btn" onClick={handleReset}>
            <RotateCcw size={15} />{t.reset}
          </button>
        </div>
      </section>

      {/* ============ INDICATEURS CLÉS ============ */}
      <section className="ba-kpis">
        <div className="ba-kpi">
          <span className="ba-kpi-label">{t.disbursed}</span>
          <span className="ba-kpi-value accent">{eur(decaisse)}</span>
        </div>
        <div className="ba-kpi">
          <span className="ba-kpi-label">{t.planned}</span>
          <span className="ba-kpi-value">{eur(planification)}</span>
        </div>
        <div className="ba-kpi">
          <span className="ba-kpi-label">{t.global}</span>
          <span className="ba-kpi-value" style={{ color: getProgressColor(tauxAvancement) }}>
            {tauxAvancement.toFixed(1)}%
          </span>
          <div className="ba-bar">
            <div className="ba-bar-fill" style={{ width: `${tauxAvancement}%`, background: getProgressColor(tauxAvancement) }} />
          </div>
        </div>
      </section>

      {/* ============ DÉTAILS ============ */}
      <section className="ba-grid">
        <div className="ba-panel">
          <h2>{t.progressComponent}</h2>
          <div className="ba-list">
            {composantes.map((c) => (
              <ProgressRow
                key={c.code}
                label={c.label}
                color={c.color}
                percent={c.percent}
                dec={c.dec}
                plan={c.pl}
                labels={labels}
                eur={eur}
              />
            ))}
          </div>
        </div>

        <div className="ba-panel">
          <h2>{t.progressInstrument}</h2>
          <div className="ba-list">
            {instruments.map((i) => (
              <ProgressRow
                key={i.label}
                label={i.label}
                color={i.color}
                icon={i.icon ?? Coins}
                percent={i.percent}
                dec={i.dec}
                plan={i.pl}
                labels={labels}
                eur={eur}
              />
            ))}
          </div>
        </div>
      </section>

      {/* ============ LÉGENDE ============ */}
      <footer className="ba-foot">
        <div className="ba-legend">
          <span style={{ fontWeight: 800, color: "var(--text-3)", textTransform: "uppercase", fontSize: 11 }}>{t.legend}</span>
          {legend.map(([c, label]) => (
            <div key={label} className="ba-legend-item">
              <span className="ba-dot" style={{ background: c }} />
              {label}
            </div>
          ))}
        </div>
        <div className="ba-info">
          <Info size={14} aria-hidden="true" style={{ flexShrink: 0 }} />
          <span>{t.info}</span>
        </div>
      </footer>

      {/* ============ MODALES ============ */}
      {showLogin && (
        <LoginModal
          onClose={() => setShowLogin(false)}
          onSuccess={(name: string, jeton: string) => {
            setUserName(name);
            setToken(jeton);
            setShowLogin(false);
            setShowUpdate(true);
          }}
        />
      )}
      {showUpdate && (
        <UpdateModal
          onClose={() => {
            setShowUpdate(false);
            setToken("");
          }}
          userName={userName}
          token={token}
        />
      )}
    </div>
  );
}
