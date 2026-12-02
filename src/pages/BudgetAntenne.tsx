import { useEffect, useMemo, useState } from "react";
import type { LucideIcon } from "lucide-react";
import { PieChart, Pie, Cell } from "recharts";
import { useLanguage } from "../context/LanguageContext";
import LoginModal from "../components/LoginModal";
import UpdateModal from "../components/UpdateModal";
import IconeSuiviCouts from "../components/IconeSuiviCouts";
import {
  CalendarDays, RotateCcw, RefreshCw, Building2, Wallet, Target, Gauge,
  Plane, User, FileText, ShoppingCart, HardHat, Landmark, Cog, Receipt,
  Handshake, Users, Coins, Trees, Sprout, Briefcase,
} from "lucide-react";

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
  updated: "Mise à jour",
  update: "Mettre à jour",
  reset: "Réinitialiser",
  year: "Année",
  month: "Mois",
  unit: "Unité de coordination",
  all: "Tous",
  disbursed: "Décaissé",
  planned: "Planifié",
  globalRate: "Taux d’avancement global",
  globalSub: "du planifié annuel",
  progressComponent: "Par composante",
  progressInstrument: "Par instrument",
  legend: "Légende",
  total: "Total",
  c1: "Gestion des services écosystémiques",
  c2: "Gouvernance environnementale décentralisée",
  c3: "Développement des paysages productifs",
  c4: "Création d’emplois verts",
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
  updated: "Updated",
  update: "Update",
  reset: "Reset",
  year: "Year",
  month: "Month",
  unit: "Coordination unit",
  all: "All",
  disbursed: "Disbursed",
  planned: "Planned",
  globalRate: "Overall progress rate",
  globalSub: "of the annual plan",
  progressComponent: "By component",
  progressInstrument: "By instrument",
  legend: "Legend",
  total: "Total",
  c1: "Ecosystem services management",
  c2: "Decentralized environmental governance",
  c3: "Development of productive landscapes",
  c4: "Creation of green jobs",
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
  updated: "Aktualisiert",
  update: "Aktualisieren",
  reset: "Zurücksetzen",
  year: "Jahr",
  month: "Monat",
  unit: "Koordinationseinheit",
  all: "Alle",
  disbursed: "Ausgezahlt",
  planned: "Geplant",
  globalRate: "Gesamtfortschritt",
  globalSub: "der Jahresplanung",
  progressComponent: "Nach Komponente",
  progressInstrument: "Nach Instrument",
  legend: "Legende",
  total: "Gesamt",
  c1: "Management von Ökosystemdienstleistungen",
  c2: "Dezentralisierte Umweltgovernance",
  c3: "Entwicklung produktiver Landschaften",
  c4: "Schaffung grüner Arbeitsplätze",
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
  updated: "Nohavaozina",
  update: "Havaozina",
  reset: "Avereno",
  year: "Taona",
  month: "Volana",
  unit: "Vondrom-pandrindrana",
  all: "Rehetra",
  disbursed: "Voavoaka",
  planned: "Voalamina",
  globalRate: "Tahan’ny fivoaran’ny vidim-panatanterahana",
  globalSub: "amin’ny drafitra isan-taona",
  progressComponent: "Isaky ny singa",
  progressInstrument: "Isaky ny fitaovana",
  legend: "Fanazavana",
  total: "Fitambarany",
  c1: "Fitantanana ny serivisy ara-tontolo iainana",
  c2: "Fitantanana ny tontolo iainana ifotony",
  c3: "Fampandrosoana ny tontolo-tany mpamokatra",
  c4: "Famoronana asa maitso",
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

// Rouge < 25 · Orange < 50 · Vert < 75 · Bleu ≥ 75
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

/* ================= CSS ================= */

const CSS = `
.ba{font-family:Inter,system-ui,sans-serif;color:var(--text);width:100%;min-width:0;box-sizing:border-box}
.ba-wrap{display:flex;flex-direction:column;gap:14px;padding:12px;box-sizing:border-box}

/* en-tête */
.ba-hero{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:14px;padding:4px 2px 12px;border-bottom:1px solid var(--border)}
.ba-brand{display:flex;align-items:center;gap:14px;min-width:0}
.ba-logo{width:52px;height:52px;border-radius:14px;background:var(--surface);border:1px solid var(--border);display:flex;align-items:center;justify-content:center;flex-shrink:0}
.ba-h1{margin:0;display:flex;align-items:center;gap:10px;font-size:clamp(17px,1.2vw + 10px,24px);font-weight:900;letter-spacing:-.3px;line-height:1.15;color:var(--text)}
.ba-h1-ico{width:32px;height:32px;border-radius:9px;background:var(--accent-soft);color:var(--accent);display:flex;align-items:center;justify-content:center;flex-shrink:0}
.ba-sub{font-size:13px;color:var(--text-2);margin-top:4px}
.ba-chip{display:flex;align-items:center;gap:8px;padding:8px 12px;border-radius:10px;background:var(--surface);border:1px solid var(--border);color:var(--text-2);font-size:12px;font-weight:700;white-space:nowrap}

/* barre de filtres */
.ba-toolbar{background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:14px;display:grid;
  grid-template-columns:minmax(0,.8fr) minmax(0,.8fr) minmax(0,1.6fr) auto;gap:12px;align-items:end}
.ba-field{display:flex;flex-direction:column;gap:6px;min-width:0}
.ba-field label{display:flex;align-items:center;gap:6px;font-size:10px;font-weight:800;color:var(--text-3);letter-spacing:.06em;text-transform:uppercase}
.ba-select{height:40px;width:100%;border-radius:9px;border:1px solid var(--border);background:var(--surface-2);color:var(--text);
  padding:0 10px;font-size:13px;font-weight:700;font-family:inherit;box-sizing:border-box;min-width:0;cursor:pointer}
.ba-select:focus-visible,.ba-btn:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.ba-actions{display:flex;gap:8px;align-items:center}
.ba-btn{height:40px;padding:0 14px;border-radius:9px;font-size:12px;font-weight:800;display:inline-flex;align-items:center;gap:6px;
  cursor:pointer;white-space:nowrap;font-family:inherit;border:1px solid var(--border);background:var(--surface);color:var(--text-2)}
.ba-btn:hover{background:var(--surface-2)}
.ba-btn-primary{background:var(--accent);border-color:var(--accent);color:#fff}
.ba-btn-primary:hover{filter:brightness(1.08);background:var(--accent)}

/* indicateurs Décaissé / Planifié */
.ba-kpis{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
.ba-kpi{background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:16px 18px;display:flex;align-items:center;gap:14px;min-width:0}
.ba-kpi-ico{width:50px;height:50px;border-radius:14px;display:flex;align-items:center;justify-content:center;flex-shrink:0}
.ba-kpi-lbl{font-size:10px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--text-3)}
.ba-kpi-val{font-size:clamp(18px,1vw + 12px,26px);font-weight:900;color:var(--text);margin-top:4px;white-space:nowrap;line-height:1.1}

/* trois cartes principales */
.ba-main{display:grid;grid-template-columns:minmax(0,.85fr) minmax(0,1.15fr) minmax(0,1.2fr);gap:12px;align-items:stretch}
.ba-card{background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:16px;display:flex;flex-direction:column;gap:14px;min-width:0;box-shadow:0 1px 2px rgba(15,23,42,.04)}
.ba-card-head{display:flex;align-items:center;gap:10px;min-width:0}
.ba-card-ico{width:32px;height:32px;border-radius:10px;display:flex;align-items:center;justify-content:center;flex-shrink:0;background:var(--accent-soft);color:var(--accent)}
.ba-card-title{font-size:12px;font-weight:900;letter-spacing:.05em;text-transform:uppercase;color:var(--text);line-height:1.25}

/* jauge globale */
.ba-gauge{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:6px 0}
.ba-gauge-cap{font-size:12px;font-weight:700;color:var(--text-3);text-align:center}

/* composantes : tuiles sans barre de progression */
.ba-tiles{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;flex:1}
.ba-tile{background:var(--surface-2);border:1px solid var(--border);border-radius:12px;padding:12px;display:flex;flex-direction:column;align-items:center;gap:6px;min-width:0;text-align:center}
.ba-tile-top{width:100%;display:flex;align-items:center;justify-content:space-between;gap:6px}
.ba-badge{font-size:11px;font-weight:900;padding:3px 8px;border-radius:999px;letter-spacing:.03em}
.ba-tile-label{font-size:11px;font-weight:700;color:var(--text);line-height:1.3;min-height:2.6em;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.ba-tile-amt{font-size:10px;color:var(--text-3);line-height:1.4;display:flex;flex-direction:column;gap:1px}
.ba-tile-amt strong{color:var(--text-2);font-weight:800}

/* instruments : lignes avec barre fine */
.ba-list{display:flex;flex-direction:column;flex:1;min-height:0}
.ba-irow{display:flex;gap:10px;align-items:flex-start;padding:9px 0;border-bottom:1px solid var(--border-soft)}
.ba-irow:last-child{border-bottom:none}
.ba-ico{width:28px;height:28px;border-radius:8px;display:flex;align-items:center;justify-content:center;flex-shrink:0;margin-top:1px}
.ba-irow-main{flex:1;min-width:0;display:flex;flex-direction:column;gap:5px}
.ba-irow-top{display:flex;justify-content:space-between;align-items:center;gap:8px;min-width:0}
.ba-irow-label{font-size:12px;font-weight:700;color:var(--text);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
.ba-pill{font-size:11px;font-weight:800;padding:2px 8px;border-radius:999px;white-space:nowrap;flex-shrink:0}
.ba-bar{height:6px;background:var(--track);border-radius:999px;overflow:hidden}
.ba-bar-fill{height:100%;border-radius:999px;transition:width .8s ease}
.ba-amts{display:flex;justify-content:space-between;gap:8px;font-size:10px;color:var(--text-3);flex-wrap:wrap}
.ba-amts strong{color:var(--text-2);font-weight:800}

.ba-total{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:auto;padding:10px 12px;border-radius:10px;background:var(--surface-2);border:1px solid var(--border)}
.ba-total-lbl{font-size:11px;font-weight:900;color:var(--accent);letter-spacing:.05em;text-transform:uppercase}
.ba-total-val{font-size:13px;font-weight:900;color:var(--text);white-space:nowrap}

/* légende */
.ba-legend{display:flex;align-items:center;flex-wrap:wrap;gap:10px 18px;background:var(--surface);border:1px solid var(--border);border-radius:12px;padding:12px 16px}
.ba-legend-title{font-size:11px;font-weight:900;color:var(--text-3);letter-spacing:.06em;text-transform:uppercase;margin-right:4px}
.ba-legend-item{display:flex;align-items:center;gap:6px;font-size:12px;font-weight:700;color:var(--text-2)}
.ba-dot{width:10px;height:10px;border-radius:999px;display:inline-block;flex-shrink:0}

/* adaptation */
@media (max-width:1100px){
  .ba-main{grid-template-columns:repeat(2,minmax(0,1fr))}
  .ba-main>:first-child{grid-column:1/-1}
}
@media (max-width:900px){
  .ba-toolbar{grid-template-columns:repeat(2,minmax(0,1fr))}
  .ba-actions{grid-column:1/-1}
  .ba-actions .ba-btn{flex:1;justify-content:center}
}
@media (max-width:700px){
  .ba-main{grid-template-columns:minmax(0,1fr)}
  .ba-main>:first-child{grid-column:auto}
  .ba-kpis{grid-template-columns:minmax(0,1fr)}
}
@media (max-width:560px){
  .ba-toolbar{grid-template-columns:minmax(0,1fr)}
  .ba-select{font-size:16px}
  .ba-tiles{grid-template-columns:minmax(0,1fr)}
}
`;

/* ================= COMPOSANTS ================= */

interface RingProps {
  percent: number;
  color: string;
  size?: number;
  inner?: number;
  outer?: number;
  font?: number;
}

function Ring({ percent, color, size = 72, inner = 18, outer = 30, font = 11 }: RingProps) {
  const p = clampPct(percent);
  return (
    <div style={{ position: "relative", width: size, height: size, flexShrink: 0 }}>
      <PieChart width={size} height={size}>
        <Pie
          data={[{ value: p }, { value: 100 - p }]}
          innerRadius={inner}
          outerRadius={outer}
          startAngle={90}
          endAngle={-270}
          dataKey="value"
          stroke="none"
          isAnimationActive={false}
        >
          <Cell fill={color} />
          <Cell fill="var(--track)" />
        </Pie>
      </PieChart>
      <div
        style={{
          position: "absolute",
          inset: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontWeight: 900,
          fontSize: font,
          color,
          pointerEvents: "none",
        }}
      >
        {p.toFixed(1)}%
      </div>
    </div>
  );
}

interface KpiProps {
  icon: LucideIcon;
  tint: string;
  label: string;
  value: string;
}

function KpiCard({ icon: Icon, tint, label, value }: KpiProps) {
  return (
    <div className="ba-kpi">
      <div className="ba-kpi-ico" style={{ background: `${tint}1f` }}>
        <Icon size={24} color={tint} />
      </div>
      <div style={{ minWidth: 0 }}>
        <div className="ba-kpi-lbl">{label}</div>
        <div className="ba-kpi-val">{value}</div>
      </div>
    </div>
  );
}

interface CardHeadProps {
  icon: LucideIcon;
  title: string;
}

function CardHead({ icon: Icon, title }: CardHeadProps) {
  return (
    <div className="ba-card-head">
      <div className="ba-card-ico">
        <Icon size={16} />
      </div>
      <div className="ba-card-title">{title}</div>
    </div>
  );
}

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
  const tauxGlobal = planification > 0 ? clampPct((decaisse / planification) * 100) : 0;
  const couleurGlobal = getProgressColor(tauxGlobal);

  /* Composantes */
  const composantes = [
    { code: "C1", label: t.c1, icon: Trees, color: "#16a34a" },
    { code: "C2", label: t.c2, icon: Users, color: "#2563eb" },
    { code: "C3", label: t.c3, icon: Sprout, color: "#f59e0b" },
    { code: "C4", label: t.c4, icon: Briefcase, color: "#7c3aed" },
  ].map((c) => {
    const dec = n(coutActuel[`D ${c.code} (EUR)`]);
    const pl = plan(`PA ${c.code} (EUR)`);
    return { ...c, dec, pl, percent: pl > 0 ? clampPct((dec / pl) * 100) : 0 };
  });

  /* Instruments (les cartes optionnelles n'apparaissent que si leur colonne existe) */
  const colonnes = useMemo(() => new Set(data.length ? Object.keys(data[0]) : []), [data]);

  const instruments = [
    { label: t.financements, icon: Handshake, color: "#2563eb", d: "DF (EUR)", pa: "PAF (EUR)" },
    { label: t.achats, icon: ShoppingCart, color: "#16a34a", d: "DA (EUR)", pa: "PAA (EUR)" },
    { label: t.contrats, icon: FileText, color: "#7c3aed", d: "DC (EUR)", pa: "PAC (EUR)" },
    { label: t.missionInt, icon: Plane, color: "#f97316", d: "DMI (EUR)", pa: "PAMI (EUR)" },
    { label: t.missionPart, icon: Users, color: "#ea580c", d: "DMP (EUR)", pa: "PAMP (EUR)" },
    { label: t.experts, icon: User, color: "#0891b2", d: "DE (EUR)", pa: "PAE (EUR)", optionnel: true },
    { label: t.construction, icon: HardHat, color: "#b45309", d: "DCO (EUR)", pa: "PACO (EUR)", optionnel: true },
    { label: t.frais, icon: Receipt, color: "#db2777", d: "DFG (EUR)", pa: "PAFG (EUR)", optionnel: true },
  ]
    .filter((i) => !i.optionnel || colonnes.has(i.pa))
    .map((i) => {
      const dec = n(coutActuel[i.d]);
      const pl = plan(i.pa);
      return { ...i, dec, pl, percent: pl > 0 ? clampPct((dec / pl) * 100) : 0 };
    });

  const totalInstrDec = instruments.reduce((s, i) => s + i.dec, 0);
  const totalInstrPl = instruments.reduce((s, i) => s + i.pl, 0);
  const totalInstrPct = totalInstrPl > 0 ? clampPct((totalInstrDec / totalInstrPl) * 100) : 0;

  const subAnnee = annees.length ? `${annees[0]} - ${annees[annees.length - 1]}` : "";
  const subUC = ucListe.filter((u) => u !== "Tous").join(", ");

  const legend: [string, string][] = [
    ["#ef4444", "0 – 25%"],
    ["#f59e0b", "25 – 50%"],
    ["#22c55e", "50 – 75%"],
    ["#2563eb", "75 – 100%"],
  ];

  return (
    <div className="ba">
      <style>{CSS}</style>
      <div className="ba-wrap">

        {/* ============ EN-TÊTE ============ */}
        <header className="ba-hero">
          <div className="ba-brand">
            <div className="ba-logo">
              <IconeSuiviCouts size={40} />
            </div>
            <div>
              <h1 className="ba-h1">
                <span className="ba-h1-ico"><Building2 size={18} /></span>
                {t.title}
              </h1>
              <div className="ba-sub">{t.subtitle}</div>
            </div>
          </div>
          <div className="ba-chip">
            <CalendarDays size={15} aria-hidden="true" />
            {t.updated} : {dateAffichee}
          </div>
        </header>

        {/* ============ FILTRES ============ */}
        <section className="ba-toolbar" aria-label="Filtres">
          <div className="ba-field">
            <label htmlFor="ba-annee"><CalendarDays size={13} />{t.year}</label>
            <select id="ba-annee" className="ba-select" value={annee} onChange={(e) => setAnnee(Number(e.target.value))}>
              {annees.map((a) => (
                <option key={a} value={a}>{a}</option>
              ))}
            </select>
          </div>

          <div className="ba-field">
            <label htmlFor="ba-mois"><CalendarDays size={13} />{t.month}</label>
            <select id="ba-mois" className="ba-select" value={mois} onChange={(e) => setMois(e.target.value)}>
              <option value="Tous">{t.all}</option>
              {moisListe.map((m) => (
                <option key={m} value={m}>{t.months[ordreMois.indexOf(m)] ?? m}</option>
              ))}
            </select>
          </div>

          <div className="ba-field" title={subUC}>
            <label htmlFor="ba-uc"><Building2 size={13} />{t.unit}</label>
            <select id="ba-uc" className="ba-select" value={uc} onChange={(e) => setUc(e.target.value)}>
              {ucListe.map((u) => (
                <option key={u} value={u}>{u === "Tous" ? t.all : u}</option>
              ))}
            </select>
          </div>

          <div className="ba-actions">
            <button type="button" className="ba-btn" onClick={handleReset}>
              <RotateCcw size={14} />{t.reset}
            </button>
            <button type="button" className="ba-btn ba-btn-primary" onClick={() => setShowLogin(true)}>
              <RefreshCw size={14} />{t.update}
            </button>
          </div>
        </section>

        {/* ============ DÉCAISSÉ / PLANIFIÉ ============ */}
        <section className="ba-kpis">
          <KpiCard icon={Wallet} tint="#2563eb" label={t.disbursed} value={eur(decaisse)} />
          <KpiCard icon={Target} tint="#16a34a" label={t.planned} value={eur(planification)} />
        </section>

        {/* ============ TROIS CARTES ============ */}
        <section className="ba-main">

          {/* Carte 1 : taux global en donut */}
          <div className="ba-card">
            <CardHead icon={Gauge} title={t.globalRate} />
            <div className="ba-gauge">
              <Ring percent={tauxGlobal} color={couleurGlobal} size={180} inner={60} outer={84} font={24} />
              <div className="ba-gauge-cap">{t.globalSub}</div>
            </div>
          </div>

          {/* Carte 2 : composantes, sans barre de progression */}
          <div className="ba-card">
            <CardHead icon={Briefcase} title={t.progressComponent} />
            <div className="ba-tiles">
              {composantes.map((c) => {
                const Icon = c.icon;
                return (
                  <div className="ba-tile" key={c.code}>
                    <div className="ba-tile-top">
                      <span className="ba-badge" style={{ background: `${c.color}1f`, color: c.color }}>{c.code}</span>
                      <Icon size={15} color={c.color} />
                    </div>
                    <Ring percent={c.percent} color={getProgressColor(c.percent)} size={68} inner={24} outer={33} font={11} />
                    <div className="ba-tile-label" title={c.label}>{c.label}</div>
                    <div className="ba-tile-amt">
                      <span><strong>{eur(c.dec)}</strong></span>
                      <span>/ {eur(c.pl)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Carte 3 : instruments */}
          <div className="ba-card">
            <CardHead icon={Coins} title={t.progressInstrument} />
            <div className="ba-list">
              {instruments.map((i) => {
                const Icon = i.icon;
                const c = getProgressColor(i.percent);
                return (
                  <div className="ba-irow" key={i.label}>
                    <span className="ba-ico" style={{ background: `${i.color}1f` }}>
                      <Icon size={14} color={i.color} />
                    </span>
                    <div className="ba-irow-main">
                      <div className="ba-irow-top">
                        <span className="ba-irow-label" title={i.label}>{i.label}</span>
                        <span className="ba-pill" style={{ color: c, background: `${c}1f` }}>{i.percent.toFixed(1)}%</span>
                      </div>
                      <div className="ba-bar">
                        <div className="ba-bar-fill" style={{ width: `${i.percent}%`, background: c }} />
                      </div>
                      <div className="ba-amts">
                        <span><strong>{eur(i.dec)}</strong></span>
                        <span>/ {eur(i.pl)}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="ba-total">
              <span className="ba-total-lbl">{t.total}</span>
              <span className="ba-total-val">{eur(totalInstrDec)} <span style={{ color: getProgressColor(totalInstrPct) }}>· {totalInstrPct.toFixed(1)}%</span></span>
            </div>
          </div>
        </section>

        {/* ============ LÉGENDE ============ */}
        <footer className="ba-legend">
          <span className="ba-legend-title">{t.legend}</span>
          {legend.map(([c, label]) => (
            <span key={label} className="ba-legend-item">
              <span className="ba-dot" style={{ background: c }} />
              {label}
            </span>
          ))}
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
    </div>
  );
}
