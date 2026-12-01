import React, { useEffect, useMemo, useState } from "react";
import { useLanguage } from "../context/LanguageContext";
import LoginModal from "../components/LoginModal";
import UpdateModal from "../components/UpdateModal";
import {
  CalendarDays, RefreshCw, Plane, User, Coins,
  ShoppingCart, HardHat, Landmark, Cog, Receipt, Wallet, TrendingUp, Target, FileText,
} from "lucide-react";
import {
  ResponsiveContainer, PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, LabelList, CartesianGrid, Tooltip,
} from "recharts";
import IconeSuiviCouts from "../components/IconeSuiviCouts";

/* ================= BASE DE LA PAGE (public/data/Base_Budget_Programme.json) ================= */

type LigneDepense = { annee: number; mois: string; total: number; [cle: string]: number | string };
type BaseBudget = {
  meta?: { budget_total?: number; dates_source?: { instrument?: string | null; output?: string | null } };
  instruments: { cle: string; nom: string; budget: number }[];
  depenses: LigneDepense[];
  budgets_annuels: Record<string, Record<string, number>>;
  outputs: { numero: number; nom: string; budget: number; pct_sans_fg: number; pct_avec_fg: number }[];
};

/* Dernière année affichée (graphe annuel + filtre Année) */
const ANNEE_MAX_GRAPHE = 2027;
/* Outputs affichés dans le camembert : Output 0 à 4 (la somme des % « sans FG » fait 100 %) */
const OUTPUTS_AFFICHES = [0, 1, 2, 3, 4];
const COULEURS_OUTPUTS = ["#64748b", "#2563eb", "#16a34a", "#f59e0b", "#7c3aed"];

/* ================= TRADUCTIONS ================= */

const fr = {
  title: "Budget du programme",
  subtitle: "Plan Stratégique 2024 - 2030",
  updated: "Mise à jour",
  update: "Mettre à jour",
  year: "Année",
  month: "Mois",
  all: "Tous",

  budgetTotal: "Budget total",
  cumulative: "Décaissé cumulé",
  rate: "Taux de décaissement",
  remaining: "Reste à décaisser",
  ofBudget: "sur le budget total",
  remainingSub: "du budget restant",

  annualTitle: "Décaissement annuel",
  unit: "Millions €",
  allocTitle: "Allocation des coûts planifiés par output",
  sansFG: "% du budget hors frais généraux (sans FG)",
  overBudget: "Dépassement du budget",

  byInstrument: "Evolution cumulative de décaissement par instrument",
  lastUpdateOn: "Source du",
  total: "Total",

  progressTitle: "Evolution annuelle du décaissement par instrument",
  disbursed: "Décaissé",
  legendTitle: "Taux d'avancement",

  i_experts: "Experts",
  i_mission: "Frais de mission",
  i_contrats: "Contrats",
  i_achats: "Achats par le projet",
  i_construction: "Construction (LP 005)",
  i_financements: "Financements",
  i_charges: "Charges de fonctionnement et divers",
  i_fraisgeneraux: "Frais généraux + TVA GER",

  months: {
    Janvier: "Janvier", Février: "Février", Mars: "Mars", Avril: "Avril", Mai: "Mai", Juin: "Juin",
    Juillet: "Juillet", Août: "Août", Septembre: "Septembre", Octobre: "Octobre", Novembre: "Novembre", Décembre: "Décembre",
  } as Record<string, string>,
};

type Txt = typeof fr;

const mg: Txt = {
  title: "Tetibolan'ny programa",
  subtitle: "Drafitra Stratejika 2024 - 2030",
  updated: "Nohavaozina",
  update: "Havaozina",
  year: "Taona",
  month: "Volana",
  all: "Rehetra",

  budgetTotal: "Tetibola manontolo",
  cumulative: "Voavoaka vokatra",
  rate: "Tahan'ny famoahana vola",
  remaining: "Mbola tsy voavoaka",
  ofBudget: "amin'ny tetibola manontolo",
  remainingSub: "amin'ny tetibola sisa",

  annualTitle: "Famoahana vola isan-taona",
  unit: "Tapitrisa €",
  allocTitle: "Fanokanana ny saran'ny drafitra isaky ny vokatra",
  sansFG: "%-n'ny tetibola tsy misy saran'ny ankapobeny (sans FG)",
  overBudget: "Tafahoatra ny tetibola",

  byInstrument: "Fivoaran'ny famoahana vola ivelany isaky ny fitaovana",
  lastUpdateOn: "Loharano ny",
  total: "Fitambarany",

  progressTitle: "Fivoaran'ny famoahana vola isan-taona isaky ny fitaovana",
  disbursed: "Voavoaka",
  legendTitle: "Tahan'ny fivoarana",

  i_experts: "Manam-pahaizana",
  i_mission: "Saran'ny iraka",
  i_contrats: "Fifanekena",
  i_achats: "Fividianana ataon'ny tetikasa",
  i_construction: "Fanorenana (LP 005)",
  i_financements: "Famatsiam-bola",
  i_charges: "Saran'ny fiasana sy hafa",
  i_fraisgeneraux: "Saran'ny ankapobeny + TVA GER",

  months: {
    Janvier: "Janoary", Février: "Febroary", Mars: "Martsa", Avril: "Aprily", Mai: "Mey", Juin: "Jona",
    Juillet: "Jolay", Août: "Aogositra", Septembre: "Septambra", Octobre: "Oktobra", Novembre: "Novambra", Décembre: "Desambra",
  },
};

const en: Txt = {
  title: "Programme budget",
  subtitle: "Strategic Plan 2024 - 2030",
  updated: "Updated",
  update: "Update",
  year: "Year",
  month: "Month",
  all: "All",

  budgetTotal: "Total budget",
  cumulative: "Cumulative disbursed",
  rate: "Disbursement rate",
  remaining: "Remaining to disburse",
  ofBudget: "of total budget",
  remainingSub: "of remaining budget",

  annualTitle: "Annual disbursement",
  unit: "Million €",
  allocTitle: "Allocation of planned costs by output",
  sansFG: "% of budget excl. overheads (excl. FG)",
  overBudget: "Budget exceeded",

  byInstrument: "Cumulative disbursement evolution by instrument",
  lastUpdateOn: "Source of",
  total: "Total",

  progressTitle: "Annual disbursement evolution by instrument",
  disbursed: "Disbursed",
  legendTitle: "Progress rate",

  i_experts: "Experts",
  i_mission: "Mission costs",
  i_contrats: "Contracts",
  i_achats: "Purchases by the project",
  i_construction: "Construction (LP 005)",
  i_financements: "Financing",
  i_charges: "Operating costs and miscellaneous",
  i_fraisgeneraux: "Overheads + VAT GER",

  months: {
    Janvier: "January", Février: "February", Mars: "March", Avril: "April", Mai: "May", Juin: "June",
    Juillet: "July", Août: "August", Septembre: "September", Octobre: "October", Novembre: "November", Décembre: "December",
  },
};

const de: Txt = {
  title: "Programmbudget",
  subtitle: "Strategischer Plan 2024 - 2030",
  updated: "Aktualisiert",
  update: "Aktualisieren",
  year: "Jahr",
  month: "Monat",
  all: "Alle",

  budgetTotal: "Gesamtbudget",
  cumulative: "Kumulierte Auszahlung",
  rate: "Auszahlungsrate",
  remaining: "Noch auszuzahlen",
  ofBudget: "vom Gesamtbudget",
  remainingSub: "des Restbudgets",

  annualTitle: "Jährliche Auszahlung",
  unit: "Mio. €",
  allocTitle: "Verteilung der geplanten Kosten nach Output",
  sansFG: "% des Budgets ohne Gemeinkosten (ohne FG)",
  overBudget: "Budget überschritten",

  byInstrument: "Kumulative Entwicklung der Auszahlung nach Instrument",
  lastUpdateOn: "Quelle vom",
  total: "Gesamt",

  progressTitle: "Jährliche Entwicklung der Auszahlung nach Instrument",
  disbursed: "Ausgezahlt",
  legendTitle: "Fortschrittsrate",

  i_experts: "Experten",
  i_mission: "Missionskosten",
  i_contrats: "Verträge",
  i_achats: "Einkäufe des Projekts",
  i_construction: "Bau (LP 005)",
  i_financements: "Finanzierungen",
  i_charges: "Betriebskosten und Sonstiges",
  i_fraisgeneraux: "Gemeinkosten + MWST GER",

  months: {
    Janvier: "Januar", Février: "Februar", Mars: "März", Avril: "April", Mai: "Mai", Juin: "Juni",
    Juillet: "Juli", Août: "August", Septembre: "September", Octobre: "Oktober", Novembre: "November", Décembre: "Dezember",
  },
};

const TEXT: Record<string, Txt> = { fr, mg, en, de };
const LOCALES: Record<string, string> = { fr: "fr-FR", en: "en-GB", de: "de-DE", mg: "fr-FR" };

/* ================= CONSTANTES & OUTILS ================= */

const ordreMois = ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"];
const BUDGET_TOTAL_DEFAUT = 34_500_000;

const n = (v: any) => { const x = Number(v); return Number.isFinite(x) ? x : 0; };
const clampPct = (p: number) => Math.min(100, Math.max(0, Number.isFinite(p) ? p : 0));

// Rouge < 25 · Orange < 50 · Vert < 75 · Bleu ≥ 75
const getProgressColor = (percent: number) =>
  percent < 25 ? "#ef4444" : percent < 50 ? "#f59e0b" : percent < 75 ? "#22c55e" : "#2563eb";

// Au-delà de 100 % du budget annuel : rouge foncé (dépassement)
const couleurAvancement = (percent: number) => (percent > 100 ? "#dc2626" : getProgressColor(percent));

function useJSON<T>(url: string) {
  const [data, setData] = useState<T | null>(null);
  useEffect(() => {
    let cancelled = false;
    fetch(url)
      .then((r) => { if (!r.ok) throw new Error(`${url} introuvable`); return r.json(); })
      .then((d) => { if (!cancelled) setData(d); })
      .catch((err) => console.error("Erreur chargement", url, err));
    return () => { cancelled = true; };
  }, [url]);
  return data;
}

const norm = (s: any) =>
  String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
const indexMois = (v: any) => ordreMois.findIndex((m) => norm(m) === norm(v));

const INFOS_INSTRUMENTS: Record<string, { icon: any; cleTexte: keyof Txt; color: string }> = {
  experts: { icon: User, cleTexte: "i_experts", color: "#2563eb" },
  mission: { icon: Plane, cleTexte: "i_mission", color: "#f97316" },
  contrats: { icon: FileText, cleTexte: "i_contrats", color: "#7c3aed" },
  achats: { icon: ShoppingCart, cleTexte: "i_achats", color: "#16a34a" },
  construction: { icon: HardHat, cleTexte: "i_construction", color: "#b45309" },
  financements: { icon: Landmark, cleTexte: "i_financements", color: "#0891b2" },
  charges: { icon: Cog, cleTexte: "i_charges", color: "#64748b" },
  fraisgeneraux: { icon: Receipt, cleTexte: "i_fraisgeneraux", color: "#db2777" },
};

/* ================= STYLE ================= */

const CSS = `
.bp{container-type:inline-size;container-name:bp;width:100%;color:var(--text);font-family:Inter,system-ui,sans-serif}
.bp-wrap{display:flex;flex-direction:column;gap:14px;padding:12px;box-sizing:border-box}
@media (min-width:1920px){.bp-wrap{zoom:1.2}}
@media (min-width:2560px){.bp-wrap{zoom:1.5}}

/* en-tête transparent */
.bp-hero{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:14px;
  padding:6px 4px 10px;border-bottom:1px solid var(--border)}
.bp-brand{display:flex;align-items:center;gap:14px;min-width:0}
.bp-logo{width:52px;height:52px;border-radius:14px;background:var(--surface);border:1px solid var(--border);
  display:flex;align-items:center;justify-content:center;flex-shrink:0}
.bp-h1{font-size:clamp(17px,1.2vw + 10px,24px);font-weight:900;letter-spacing:-.3px;line-height:1.15;color:var(--text)}
.bp-sub{font-size:13px;color:var(--text-2);margin-top:3px}
.bp-hero-right{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.bp-chip{display:flex;align-items:center;gap:8px;padding:8px 12px;border-radius:10px;color:var(--text-2);
  background:var(--surface);border:1px solid var(--border);font-size:12px;font-weight:700;white-space:nowrap}
.bp-btn-hero{height:36px;padding:0 14px;border-radius:9px;font-size:12px;font-weight:800;display:inline-flex;align-items:center;
  gap:6px;cursor:pointer;border:none;background:var(--accent);color:#fff;white-space:nowrap;font-family:inherit}
.bp-btn-hero:hover{filter:brightness(1.08)}
.bp-btn-hero:focus-visible,.bp-select:focus-visible{outline:2px solid var(--accent);outline-offset:2px}

/* rangée d'indicateurs */
.bp-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;align-items:stretch}
.bp-kpi{background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:14px 16px;
  display:flex;gap:12px;align-items:center;min-width:0}
.bp-kpi-ico{width:44px;height:44px;border-radius:12px;display:flex;align-items:center;justify-content:center;flex-shrink:0}
.bp-kpi-body{min-width:0;flex:1}
.bp-kpi-lbl{font-size:10px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--text-3)}
.bp-kpi-val{font-size:clamp(15px,.8vw + 10px,20px);font-weight:900;color:var(--text);margin-top:3px;white-space:nowrap}
.bp-kpi-sub{font-size:11px;color:var(--text-2);margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}

.bp-filter{background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:12px 14px;
  display:flex;flex-direction:column;justify-content:center;min-width:0}
.bp-filter-row{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px;min-width:0}
.bp-field{display:flex;flex-direction:column;gap:3px;min-width:0}
.bp-field label{font-size:10px;font-weight:800;color:var(--text-3);letter-spacing:.06em;text-transform:uppercase}
.bp-select{height:34px;width:100%;border-radius:9px;border:1px solid var(--border);background:var(--surface-2);color:var(--text);
  padding:0 8px;font-size:13px;font-weight:700;font-family:inherit;box-sizing:border-box;min-width:0}

/* ligne principale : 3 cartes */
.bp-top{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1.05fr) minmax(0,.9fr);gap:12px;align-items:stretch}
.bp-card{background:var(--surface);border:1px solid var(--border);border-radius:12px;display:flex;flex-direction:column;
  min-width:0;overflow:hidden;box-shadow:0 1px 2px rgba(15,23,42,.04)}
.bp-card-head{background:linear-gradient(90deg,#0a4cb3,#1d4ed8);color:#fff;padding:8px 12px;font-weight:900;font-size:11px;
  line-height:1.25;letter-spacing:.2px;display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:34px}
.bp-card-head small{font-size:9px;font-weight:600;white-space:nowrap;opacity:.92;flex-shrink:0}
.bp-card-body{padding:12px 14px;display:flex;flex-direction:column;gap:10px;flex:1;min-width:0}
.bp-card-title{font-size:13px;font-weight:900;letter-spacing:.02em;color:var(--text)}
.bp-unit{font-size:11px;color:var(--text-3);font-weight:700}

/* carte « Décaissement annuel » : 2 parties
   (1) graphe en bâtons  (2) taux de décaissement | allocation par output, côte à côte */
.bp-part{display:flex;flex-direction:column;gap:6px;min-width:0}
.bp-part-top{padding:12px 14px 6px}
.bp-part-bottom{border-top:1px solid var(--border);display:grid;grid-template-columns:minmax(0,.8fr) minmax(0,1.7fr);flex:1;min-width:0}
.bp-half{display:flex;flex-direction:column;align-items:center;gap:6px;padding:12px 10px;min-width:0}
.bp-half+.bp-half{border-left:1px solid var(--border)}
.bp-sub-lbl{font-size:11px;font-weight:800;color:var(--accent);letter-spacing:.04em;text-transform:uppercase;line-height:1.3;text-align:center}
.bp-sub-note{font-size:10px;font-weight:600;color:var(--text-3);text-align:center}
.bp-half-body{flex:1;display:flex;align-items:center;justify-content:center;width:100%;min-width:0}

/* listes avec barres (évolution cumulative + évolution annuelle) */
.bp-inst-list{flex:1;display:flex;flex-direction:column}
.bp-inst-row,.bp-total{
  display:grid;grid-template-columns:minmax(0,1fr) 110px 56px;column-gap:12px;align-items:center}
.bp-inst-row{flex:1;row-gap:6px;align-content:center;padding:8px 6px;border-bottom:1px solid var(--border-soft)}
.bp-inst-row:last-child{border-bottom:none}
.bp-inst-name{display:flex;align-items:center;gap:8px;font-size:12px;font-weight:700;color:var(--text);min-width:0}
.bp-inst-name span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.bp-inst-ico{width:26px;height:26px;border-radius:8px;display:flex;align-items:center;justify-content:center;flex-shrink:0}
.bp-inst-amt{font-size:12px;font-weight:800;white-space:nowrap;text-align:right}
.bp-inst-pct{font-size:11px;font-weight:800;white-space:nowrap;text-align:right;color:var(--text-2)}
.bp-bar{grid-column:1/-1;height:8px;border-radius:999px;background:var(--track);overflow:hidden}
.bp-bar>div{height:100%;border-radius:999px;transition:width .8s ease}
.bp-total{padding:10px 6px;border-radius:10px;background:var(--surface-2)}
.bp-total-lbl{font-size:12px;font-weight:900;color:var(--accent);letter-spacing:.03em;text-transform:uppercase}
.bp-total-val{font-size:13px;font-weight:900;color:var(--text);white-space:nowrap;text-align:right}
.bp-total-pct{font-size:12px;font-weight:800;padding:3px 0;border-radius:999px;color:#fff;white-space:nowrap;
  justify-self:end;width:100%;text-align:center}

/* pied de page : légende seule */
.bp-legend-items{display:flex;flex-wrap:wrap;gap:8px 16px;font-size:12px;font-weight:700;color:var(--text-2)}
.bp-legend-item{display:flex;align-items:center;gap:6px}
.bp-dot{width:10px;height:10px;border-radius:999px;display:inline-block;flex-shrink:0}

/* adaptation */
@container bp (max-width:1279px){
  .bp-top{grid-template-columns:repeat(2,minmax(0,1fr))}
  .bp-top>:first-child{grid-column:1/-1}
}
@container bp (max-width:960px){
  .bp-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}
}
@container bp (max-width:699px){
  .bp-top{grid-template-columns:minmax(0,1fr)}
  .bp-top>:first-child{grid-column:auto}
}
@container bp (max-width:560px){
  .bp-kpis{grid-template-columns:minmax(0,1fr)}
  .bp-part-bottom{grid-template-columns:minmax(0,1fr)}
  .bp-half+.bp-half{border-left:none;border-top:1px solid var(--border)}
}
@media (max-width:640px){.bp-select{font-size:16px}}
`;

/* ================= COMPOSANTS ================= */

function Ring({ percent, color, size = 72, inner = 18, outer = 30, font = 11 }: any) {
  const p = clampPct(percent);
  return (
    <div style={{ position: "relative", width: size, height: size, flexShrink: 0 }}>
      <PieChart width={size} height={size}>
        <Pie data={[{ value: p }, { value: 100 - p }]} innerRadius={inner} outerRadius={outer}
          startAngle={90} endAngle={-270} dataKey="value" stroke="none" isAnimationActive={false}>
          <Cell fill={color} />
          <Cell fill="var(--track)" />
        </Pie>
      </PieChart>
      <div style={{
        position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center",
        fontWeight: 900, fontSize: font, color, pointerEvents: "none",
      }}>
        {p.toFixed(1)}%
      </div>
    </div>
  );
}

function KpiCard({ icon: Icon, tint, label, value, sub }: any) {
  return (
    <div className="bp-kpi">
      <div className="bp-kpi-ico" style={{ background: `${tint}1f` }}>
        <Icon size={22} color={tint} />
      </div>
      <div className="bp-kpi-body">
        <div className="bp-kpi-lbl">{label}</div>
        <div className="bp-kpi-val">{value}</div>
        {sub && <div className="bp-kpi-sub">{sub}</div>}
      </div>
    </div>
  );
}

/** Étiquette du camembert : % dans la part, nom « Output n » à l'extérieur relié par un trait. */
function creerLabelOutput(data: { name: string; pct: number; color: string }[]) {
  return function LabelOutput(props: any) {
  const { cx, cy, midAngle, outerRadius, index } = props;
  const entree = data[index] ?? { name: "", pct: 0, color: COULEURS_OUTPUTS[0] };
  const RAD = Math.PI / 180;
  const cos = Math.cos(-RAD * midAngle);
  const sin = Math.sin(-RAD * midAngle);

  const rIn = outerRadius * 0.6;
  const xIn = cx + rIn * cos;
  const yIn = cy + rIn * sin;

  const sx = cx + outerRadius * cos;
  const sy = cy + outerRadius * sin;
  const mx = cx + (outerRadius + 12) * cos;
  const my = cy + (outerRadius + 12) * sin;
  const droite = cos >= 0;
  const ex = mx + (droite ? 10 : -10);
  const couleur = entree.color;
  const petite = entree.pct < 6;

  return (
    <g>
      {!petite && (
        <text x={xIn} y={yIn} textAnchor="middle" dominantBaseline="central"
          fill="#fff" fontSize={13} fontWeight={900} style={{ pointerEvents: "none" }}>
          {Number(entree.pct).toFixed(1)}%
        </text>
      )}
      <path d={`M${sx},${sy}L${mx},${my}L${ex},${my}`} stroke={couleur} strokeWidth={1.3} fill="none" />
      <circle cx={sx} cy={sy} r={2} fill={couleur} />
      <text x={ex + (droite ? 4 : -4)} y={my} textAnchor={droite ? "start" : "end"} dominantBaseline="central"
        fill="var(--text)" fontSize={12} fontWeight={800}>
        {petite ? `${entree.name} · ${Number(entree.pct).toFixed(1)}%` : entree.name}
      </text>
    </g>
  );
  };
}

/* ================= PAGE ================= */

export default function BudgetProgramme() {
  const { lang } = useLanguage();
  const t = TEXT[lang as string] ?? TEXT.fr;
  const locale = LOCALES[lang as string] ?? "fr-FR";
  const nf = useMemo(() => new Intl.NumberFormat(locale), [locale]);
  const eur = (v: number) => `${nf.format(Math.round(v))} €`;

  const [annee, setAnnee] = useState<number>(2026);
  const [mois, setMois] = useState<string>("Tous");
  const [dateMaj, setDateMaj] = useState<string | null>(null);
  const [showLogin, setShowLogin] = useState(false);
  const [showUpdate, setShowUpdate] = useState(false);
  const [userName, setUserName] = useState("");
  const [token, setToken] = useState("");

  const base = useJSON<BaseBudget>("/data/Base_Budget_Programme.json");

  const budgetTotalProjet = base?.meta?.budget_total ?? BUDGET_TOTAL_DEFAUT;
  const dateInstruments = base?.meta?.dates_source?.instrument ?? "—";
  const dateOutputs = base?.meta?.dates_source?.output ?? "—";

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
    return d.toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric", timeZone: "Indian/Antananarivo" });
  })();

  /* ----- Filtres ----- */
  const depenses = base?.depenses ?? [];
  const annees = useMemo(
    () => Array.from(new Set(depenses.map((d) => d.annee))).filter((a) => a <= ANNEE_MAX_GRAPHE).sort((a, b) => a - b),
    [depenses]
  );
  const limiteMois = mois === "Tous" ? 11 : indexMois(mois);

  /* ----- Cumul DEPUIS LE DÉBUT du programme jusqu'à (année, mois) : instruments + total ----- */
  const cumulParInstrument = useMemo(() => {
    const acc: Record<string, number> = {};
    for (const l of depenses) {
      const im = indexMois(l.mois);
      if (im < 0) continue;
      if (l.annee < annee || (l.annee === annee && im <= limiteMois)) {
        for (const i of base?.instruments ?? []) acc[i.cle] = (acc[i.cle] ?? 0) + n(l[i.cle]);
      }
    }
    return acc;
  }, [base, depenses, annee, limiteMois]);

  /* ----- Décaissé DE L'ANNÉE sélectionnée, de janvier jusqu'au mois choisi ----- */
  const anneeParInstrument = useMemo(() => {
    const acc: Record<string, number> = {};
    for (const l of depenses) {
      const im = indexMois(l.mois);
      if (l.annee !== annee || im < 0 || im > limiteMois) continue;
      for (const i of base?.instruments ?? []) acc[i.cle] = (acc[i.cle] ?? 0) + n(l[i.cle]);
    }
    return acc;
  }, [base, depenses, annee, limiteMois]);

  const cumul = Object.values(cumulParInstrument).reduce((s, v) => s + v, 0);
  const taux = clampPct((cumul / budgetTotalProjet) * 100);
  const reste = Math.max(0, budgetTotalProjet - cumul);

  /* ----- Carte 2 : évolution cumulative par instrument (ordre de CL-Dépenses, % = cumul / budget de l'instrument) ----- */
  const instruments = (base?.instruments ?? []).map((i) => {
    const info = INFOS_INSTRUMENTS[i.cle] ?? { icon: Coins, cleTexte: "i_experts" as keyof Txt, color: "#64748b" };
    const montant = cumulParInstrument[i.cle] ?? 0;
    return {
      icon: info.icon,
      color: info.color,
      label: INFOS_INSTRUMENTS[i.cle] ? String(t[info.cleTexte]) : i.nom,
      amount: montant,
      percent: i.budget > 0 ? clampPct((montant / i.budget) * 100) : 0,
    };
  });
  const totalInstruments = instruments.reduce((s, i) => s + i.amount, 0);
  const totalInstrPct = budgetTotalProjet > 0 ? (totalInstruments / budgetTotalProjet) * 100 : 0;

  /* ----- Carte 3 : évolution annuelle par instrument (décaissé de l'année / budget annuel de l'onglet Budgets) ----- */
  const budgetAnnee = base?.budgets_annuels?.[String(annee)] ?? {};
  const progressionAnnuelle = (base?.instruments ?? []).map((i) => {
    const info = INFOS_INSTRUMENTS[i.cle] ?? { icon: Coins, cleTexte: "i_experts" as keyof Txt, color: "#64748b" };
    const decaisse = anneeParInstrument[i.cle] ?? 0;
    const budget = n(budgetAnnee[i.cle]);
    return {
      icon: info.icon,
      color: info.color,
      label: INFOS_INSTRUMENTS[i.cle] ? String(t[info.cleTexte]) : i.nom,
      amount: decaisse,
      budget,
      percent: budget > 0 ? (decaisse / budget) * 100 : 0, // % réel : peut dépasser 100
    };
  });
  const totalAnnuel = progressionAnnuelle.reduce((s, i) => s + i.amount, 0);
  const totalBudgetAnnuel = progressionAnnuelle.reduce((s, i) => s + i.budget, 0);
  const totalAnnuelPct = totalBudgetAnnuel > 0 ? (totalAnnuel / totalBudgetAnnuel) * 100 : 0;

  /* ----- Graphe annuel : décaissement de chaque année (Total de CL-Dépenses) ----- */
  const yearlyData = useMemo(() => {
    const parAnnee: Record<number, number> = {};
    for (const l of depenses) parAnnee[l.annee] = (parAnnee[l.annee] ?? 0) + n(l.total);
    return Object.keys(parAnnee)
      .map(Number)
      .filter((a) => a <= ANNEE_MAX_GRAPHE)
      .sort((a, b) => a - b)
      .map((a) => ({
        year: String(a),
        value: parAnnee[a] / 1_000_000,
        percent: ((parAnnee[a] / budgetTotalProjet) * 100).toFixed(1),
      }));
  }, [depenses, budgetTotalProjet]);
  const maxYear = Math.max(0, ...yearlyData.map((d) => d.value));

  /* ----- Camembert : Output 1 à 4, % = CL-Outputs colonne C (« % sans FG », à partir de la ligne 63) ----- */
  const allocation = (base?.outputs ?? [])
    .filter((o) => OUTPUTS_AFFICHES.includes(o.numero))
    .map((o, i) => ({
      name: o.nom,
      value: o.pct_sans_fg,
      pct: o.pct_sans_fg * 100,
      budget: o.budget,
      color: COULEURS_OUTPUTS[i % COULEURS_OUTPUTS.length],
    }));
  const labelOutput = useMemo(() => creerLabelOutput(allocation), [allocation]);

  return (
    <div className="bp">
      <style>{CSS}</style>
      <div className="bp-wrap">

        {/* ============ EN-TÊTE TRANSPARENT ============ */}
        <header className="bp-hero">
          <div className="bp-brand">
            <div className="bp-logo"><IconeSuiviCouts size={44} /></div>
            <div>
              <div className="bp-h1">{t.title}</div>
              <div className="bp-sub">{t.subtitle}</div>
            </div>
          </div>
          <div className="bp-hero-right">
            <div className="bp-chip">
              <CalendarDays size={16} aria-hidden="true" />
              {t.updated} : {dateAffichee}
            </div>
            <button type="button" className="bp-btn-hero" onClick={() => setShowLogin(true)}>
              <RefreshCw size={14} />{t.update}
            </button>
          </div>
        </header>

        {/* ============ KPI + FILTRES ============ */}
        <section className="bp-kpis" aria-label="Indicateurs clés">
          <KpiCard icon={Wallet} tint="#2563eb" label={t.budgetTotal} value={eur(budgetTotalProjet)} />
          <KpiCard icon={TrendingUp} tint="#16a34a" label={t.cumulative} value={eur(cumul)}
            sub={`${taux.toFixed(1)}% ${t.ofBudget}`} />
          <KpiCard icon={Target} tint="#f59e0b" label={t.remaining} value={eur(reste)}
            sub={`${(100 - taux).toFixed(1)}% ${t.remainingSub}`} />
          <div className="bp-filter">
            <div className="bp-filter-row">
              <div className="bp-field">
                <label htmlFor="bp-annee">{t.year}</label>
                <select id="bp-annee" className="bp-select" value={annee}
                  onChange={(e) => setAnnee(Number(e.target.value))}>
                  {annees.map((a) => <option key={a} value={a}>{a}</option>)}
                </select>
              </div>
              <div className="bp-field">
                <label htmlFor="bp-mois">{t.month}</label>
                <select id="bp-mois" className="bp-select" value={mois} onChange={(e) => setMois(e.target.value)}>
                  <option value="Tous">{t.all}</option>
                  {ordreMois.map((m) => <option key={m} value={m}>{t.months[m] || m}</option>)}
                </select>
              </div>
            </div>
          </div>
        </section>

        {/* ============ LIGNE PRINCIPALE : 3 CARTES ============ */}
        <div className="bp-top">

          {/* ---- Carte 1 : Décaissement annuel (2 parties) ---- */}
          <div className="bp-card">
            <div className="bp-card-head">
              <span>{t.annualTitle}</span>
            </div>

            {/* Partie 1 : graphe en bâtons */}
            <div className="bp-part bp-part-top">
              <div className="bp-unit">{t.unit}</div>
              <ResponsiveContainer width="100%" height={190}>
                <BarChart data={yearlyData} margin={{ top: 24, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                  <XAxis dataKey="year" tickLine={false} axisLine={{ stroke: "var(--border)" }}
                    tick={{ fontSize: 12, fill: "var(--text-2)", fontWeight: 700 }} />
                  <YAxis width={44} domain={[0, "auto"]} tickLine={false} axisLine={false}
                    tickFormatter={(v) => (v === 0 ? "0" : `${v}M`)}
                    tick={{ fontSize: 11, fill: "var(--text-3)", fontWeight: 700 }} />
                  <Tooltip
                    cursor={{ fill: "var(--surface-2)" }}
                    contentStyle={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 10, fontSize: 12 }}
                    formatter={(v: any, _n: any, p: any) => [`${Number(v).toFixed(2)} M€ (${p?.payload?.percent ?? 0}%)`, t.disbursed]}
                  />
                  <Bar dataKey="value" radius={[6, 6, 0, 0]} barSize={38}>
                    {yearlyData.map((entry, index) => (
                      <Cell key={index} fill={entry.value === maxYear ? "var(--accent)" : "var(--text-3)"} fillOpacity={entry.value === maxYear ? 1 : 0.45} />
                    ))}
                    <LabelList dataKey="value" position="top"
                      formatter={(v: any) => `${Number(v).toFixed(2)}M`}
                      style={{ fontSize: 11, fontWeight: 800, fill: "var(--text-2)" }} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Partie 2 : à gauche le taux de décaissement, à droite l'allocation par output */}
            <div className="bp-part-bottom">
              <div className="bp-half">
                <div className="bp-sub-lbl">{t.rate}</div>
                <div className="bp-half-body">
                  <Ring percent={taux} color={getProgressColor(taux)} size={130} inner={40} outer={60} font={18} />
                </div>
              </div>

              <div className="bp-half">
                <div className="bp-sub-lbl">{t.allocTitle}</div>
                <div className="bp-sub-note">{t.sansFG} · {t.lastUpdateOn} {dateOutputs}</div>
                <div className="bp-half-body">
                  <ResponsiveContainer width="100%" height={250}>
                    <PieChart margin={{ top: 10, right: 10, bottom: 10, left: 10 }} style={{ overflow: "visible" }}>
                      <Pie
                        data={allocation}
                        dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={76}
                        stroke="var(--surface)" strokeWidth={2} isAnimationActive={false}
                        label={labelOutput} labelLine={false}
                      >
                        {allocation.map((a, i) => <Cell key={i} fill={a.color} />)}
                      </Pie>
                      <Tooltip
                        contentStyle={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 10, fontSize: 12 }}
                        formatter={(_v: any, _n: any, p: any) => [`${eur(p?.payload?.budget ?? 0)} (${Number(p?.payload?.pct ?? 0).toFixed(1)}%)`, p?.payload?.name]}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </div>

          {/* ---- Carte 2 : Évolution cumulative de décaissement par instrument ---- */}
          <div className="bp-card">
            <div className="bp-card-head">
              <span>{t.byInstrument}</span>
              <small>{t.lastUpdateOn} {dateInstruments}</small>
            </div>
            <div className="bp-card-body">
              <div className="bp-inst-list">
                {instruments.map((item, i) => {
                  const Icon = item.icon;
                  return (
                    <div className="bp-inst-row" key={i}>
                      <div className="bp-inst-name">
                        <span className="bp-inst-ico" style={{ background: `${item.color}1f` }}>
                          <Icon size={14} color={item.color} />
                        </span>
                        <span title={item.label}>{item.label}</span>
                      </div>
                      <div className="bp-inst-amt">{eur(item.amount)}</div>
                      <div className="bp-inst-pct">{item.percent.toFixed(1)}%</div>
                      <div className="bp-bar">
                        <div style={{ width: `${item.percent}%`, background: item.color }} />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="bp-total">
                <span className="bp-total-lbl">{t.total}</span>
                <span className="bp-total-val">{eur(totalInstruments)}</span>
                <span className="bp-total-pct" style={{ background: getProgressColor(totalInstrPct) }}>
                  {totalInstrPct.toFixed(1)}%
                </span>
              </div>
            </div>
          </div>

          {/* ---- Carte 3 : Évolution annuelle du décaissement par instrument (barres de progression) ---- */}
          <div className="bp-card">
            <div className="bp-card-head">
              <span>{t.progressTitle}</span>
              <small>{annee}</small>
            </div>
            <div className="bp-card-body">
              <div className="bp-inst-list">
                {progressionAnnuelle.map((item, i) => {
                  const Icon = item.icon;
                  const c = couleurAvancement(item.percent);
                  return (
                    <div className="bp-inst-row" key={i}>
                      <div className="bp-inst-name">
                        <span className="bp-inst-ico" style={{ background: `${item.color}1f` }}>
                          <Icon size={14} color={item.color} />
                        </span>
                        <span title={item.label}>{item.label}</span>
                      </div>
                      <div className="bp-inst-amt" style={{ color: item.color }}>{eur(item.amount)}</div>
                      <div className="bp-inst-pct" style={{ color: c }}>{item.percent.toFixed(1)}%</div>
                      <div className="bp-bar">
                        <div style={{ width: `${clampPct(item.percent)}%`, background: c }} />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="bp-total">
                <span className="bp-total-lbl">{t.total}</span>
                <span className="bp-total-val">{eur(totalAnnuel)}</span>
                <span className="bp-total-pct" style={{ background: couleurAvancement(totalAnnuelPct) }}>
                  {totalAnnuelPct.toFixed(1)}%
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* ============ PIED : légende ============ */}
        <div className="bp-card">
          <div className="bp-card-body">
            <div className="bp-card-title">{t.legendTitle}</div>
            <div className="bp-legend-items">
              {[["#ef4444", "0 – 25%"], ["#f59e0b", "25 – 50%"], ["#22c55e", "50 – 75%"], ["#2563eb", "75 – 100%"], ["#dc2626", `> 100% · ${t.overBudget}`]].map(([c, label]) => (
                <span key={label} className="bp-legend-item">
                  <span className="bp-dot" style={{ background: c }} />{label}
                </span>
              ))}
            </div>
          </div>
        </div>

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
          <UpdateModal onClose={() => { setShowUpdate(false); setToken(""); }} userName={userName} token={token} />
        )}
      </div>
    </div>
  );
}
