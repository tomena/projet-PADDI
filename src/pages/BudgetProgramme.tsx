import React, { useEffect, useMemo, useState } from "react";
import { calculerDecaissement, type BaseDecaissement } from "../utils/decaissement";
import { useLanguage } from "../context/LanguageContext";
import LoginModal from "../components/LoginModal";
import UpdateModal from "../components/UpdateModal";
import {
  CalendarDays, RefreshCw, Plane, User, Info, Coins, Handshake,
  ShoppingCart, HardHat, Landmark, Cog, Receipt, Wallet, TrendingUp, Target, FileText,
} from "lucide-react";
import { FaShoppingCart, FaFileContract } from "react-icons/fa";
import {
  ResponsiveContainer, PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, LabelList, CartesianGrid, Tooltip,
} from "recharts";
import IconeSuiviCouts from "../components/IconeSuiviCouts";

interface CoutActivite {
  Année: number;
  Mois: string;
  UC: string;
  [key: string]: any;
}

type DatesSource = { instrument?: string; composante?: string };

/* Dernière année affichée dans le graphique annuel (les années suivantes sont masquées) */
const ANNEE_MAX_GRAPHE = 2027;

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

  byInstrument: "Evolution cumulative de décaissement par instrument",
  lastUpdateOn: "Source du",
  total: "Total",

  progressTitle: "Evolution annuelle du décaissement par instrument",
  planned: "Planifié",
  disbursed: "Décaissé",
  legendTitle: "Taux d'avancement",
  info: "Le décaissé est cumulé de janvier au mois sélectionné ; le taux d'avancement est calculé par rapport à la planification annuelle de l'année sélectionnée (toutes unités de coordination).",

  i_experts: "Experts",
  i_mission: "Frais de mission",
  i_contrats: "Contrats",
  i_achats: "Achats par le projet",
  i_construction: "Construction (LP 005)",
  i_financements: "Financements",
  i_charges: "Charges de fonctionnement et divers",
  i_fg: "Frais généraux + TVA GER",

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

  byInstrument: "Fivoaran'ny famoahana vola ivelany isaky ny fitaovana",
  lastUpdateOn: "Loharano ny",
  total: "Fitambarany",

  progressTitle: "Fivoaran'ny famoahana vola isan-taona isaky ny fitaovana",
  planned: "Voalamina",
  disbursed: "Voavoaka",
  legendTitle: "Tahan'ny fivoarana",
  info: "Ny volavoaka dia ampiana manomboka amin'ny Janoary hatramin'ny volana voafantina ; ny tahan'ny fivoarana dia kajiana raha oharina amin'ny drafitra isan-taona (vondrom-pandrindrana rehetra).",

  i_experts: "Manam-pahaizana",
  i_mission: "Saran'ny iraka",
  i_contrats: "Fifanekena",
  i_achats: "Fividianana ataon'ny tetikasa",
  i_construction: "Fanorenana (LP 005)",
  i_financements: "Famatsiam-bola",
  i_charges: "Saran'ny fiasana sy hafa",
  i_fg: "Saran'ny ankapobeny + TVA GER",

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

  byInstrument: "Cumulative disbursement evolution by instrument",
  lastUpdateOn: "Source of",
  total: "Total",

  progressTitle: "Annual disbursement evolution by instrument",
  planned: "Planned",
  disbursed: "Disbursed",
  legendTitle: "Progress rate",
  info: "Disbursed amounts are cumulated from January to the selected month; the progress rate is calculated against the annual plan of the selected year (all coordination units).",

  i_experts: "Experts",
  i_mission: "Mission costs",
  i_contrats: "Contracts",
  i_achats: "Purchases by the project",
  i_construction: "Construction (LP 005)",
  i_financements: "Financing",
  i_charges: "Operating costs and miscellaneous",
  i_fg: "Overheads + VAT GER",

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

  byInstrument: "Kumulative Entwicklung der Auszahlung nach Instrument",
  lastUpdateOn: "Quelle vom",
  total: "Gesamt",

  progressTitle: "Jährliche Entwicklung der Auszahlung nach Instrument",
  planned: "Geplant",
  disbursed: "Ausgezahlt",
  legendTitle: "Fortschrittsrate",
  info: "Die Auszahlungen werden von Januar bis zum gewählten Monat kumuliert; die Fortschrittsrate wird anhand der Jahresplanung des gewählten Jahres berechnet (alle Koordinationseinheiten).",

  i_experts: "Experten",
  i_mission: "Missionskosten",
  i_contrats: "Verträge",
  i_achats: "Einkäufe des Projekts",
  i_construction: "Bau (LP 005)",
  i_financements: "Finanzierungen",
  i_charges: "Betriebskosten und Sonstiges",
  i_fg: "Gemeinkosten + MWST GER",

  months: {
    Janvier: "Januar", Février: "Februar", Mars: "März", Avril: "April", Mai: "Mai", Juin: "Juni",
    Juillet: "Juli", Août: "August", Septembre: "September", Octobre: "Oktober", Novembre: "November", Décembre: "Dezember",
  },
};

const TEXT: Record<string, Txt> = { fr, mg, en, de };
const LOCALES: Record<string, string> = { fr: "fr-FR", en: "en-GB", de: "de-DE", mg: "fr-FR" };

/* ================= CONSTANTES & OUTILS ================= */

const ordreMois = ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"];
const budgetTotalProjet = 34_500_000;

const n = (v: any) => { const x = Number(v); return Number.isFinite(x) ? x : 0; };
const clampPct = (p: number) => Math.min(100, Math.max(0, Number.isFinite(p) ? p : 0));

// Rouge < 25 · Orange < 50 · Vert < 75 · Bleu ≥ 75
const getProgressColor = (percent: number) =>
  percent < 25 ? "#ef4444" : percent < 50 ? "#f59e0b" : percent < 75 ? "#22c55e" : "#2563eb";

function useGeoJSON(url: string) {
  const [data, setData] = useState<any>(null);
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

function lignesDepenses(base: any): Record<string, any>[] {
  const candidats = [
    base?.depenses, base?.instruments_mensuels, base?.mensuel, base?.instrument,
    base?.features?.map((f: any) => f?.properties), base,
  ];
  for (const c of candidats) {
    if (!Array.isArray(c) || !c.length) continue;
    const ok = c.slice(0, 12).some((r: any) => {
      if (!r || typeof r !== "object") return false;
      const ks = Object.keys(r).map(norm);
      return ks.includes("annee") && ks.includes("mois");
    });
    if (ok) return c.filter((r: any) => r && typeof r === "object");
  }
  return [];
}

const trouverCle = (ligne: Record<string, any>, cible: string) => {
  const cles = Object.keys(ligne);
  return cles.find((k) => norm(k) === cible) ?? cles.find((k) => norm(k).startsWith(cible));
};

function depenseCumulee(lignes: Record<string, any>[], annee: number, mois: string, cible: string): number | null {
  const limite = mois === "Tous" ? 11 : indexMois(mois);
  let total = 0;
  let colonneVue = false;
  for (const l of lignes) {
    const cleAnnee = trouverCle(l, "annee");
    const cleMois = trouverCle(l, "mois");
    if (!cleAnnee || !cleMois) continue;
    if (Number(l[cleAnnee]) !== annee) continue;
    const im = indexMois(l[cleMois]);
    if (im < 0 || im > limite) continue;
    const cle = trouverCle(l, cible);
    if (!cle) continue;
    colonneVue = true;
    total += n(l[cle]);
  }
  return colonneVue ? total : null;
}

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

/* rangée d'indicateurs : 3 KPI puis filtres à droite */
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

/* grille principale : la colonne droite est ancrée à la hauteur de la colonne gauche */
.bp-main{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:14px;align-items:stretch}
.bp-left{display:flex;flex-direction:column;gap:14px;min-width:0}
.bp-card{background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:14px 16px;min-width:0;
  display:flex;flex-direction:column;gap:10px}
.bp-card-fill{position:relative}
.bp-fill{position:absolute;inset:14px 16px;display:flex;flex-direction:column;gap:10px;min-height:0}
.bp-card-title{font-size:13px;font-weight:900;letter-spacing:.02em;color:var(--text)}
.bp-card-note{font-size:11px;color:var(--text-3);font-weight:600}
.bp-unit{font-size:11px;color:var(--text-3);font-weight:700}

/* décaissement annuel : graphique + donut du taux */
.bp-annual-body{display:grid;grid-template-columns:minmax(0,1fr) 190px;gap:14px;align-items:center}
.bp-rate{display:flex;flex-direction:column;align-items:center;gap:8px;text-align:center}
.bp-rate-lbl{font-size:11px;font-weight:800;color:var(--text-3);letter-spacing:.05em;text-transform:uppercase;line-height:1.3}

/* répartition par instrument (triée décroissante, défile si nécessaire) */
.bp-inst-list{flex:1;min-height:0;overflow-y:auto;display:flex;flex-direction:column}
.bp-inst-row{display:grid;grid-template-columns:minmax(0,1fr) auto auto;gap:5px 12px;align-items:center;
  padding:9px 0;border-bottom:1px solid var(--border-soft)}
.bp-inst-row:last-child{border-bottom:none}
.bp-inst-name{display:flex;align-items:center;gap:8px;font-size:12px;font-weight:700;color:var(--text);min-width:0}
.bp-inst-name span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.bp-inst-ico{width:26px;height:26px;border-radius:8px;display:flex;align-items:center;justify-content:center;flex-shrink:0}
.bp-inst-amt{font-size:12px;font-weight:800;white-space:nowrap;text-align:right}
.bp-inst-pct{font-size:11px;color:var(--text-2);font-weight:800;white-space:nowrap;text-align:right;min-width:52px}
.bp-bar{grid-column:1/-1;height:7px;border-radius:999px;background:var(--track);overflow:hidden}
.bp-bar>div{height:100%;border-radius:999px;transition:width .8s ease}
.bp-total{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:12px 14px;border-radius:10px;
  background:var(--surface-2);flex-wrap:wrap}
.bp-total-lbl{font-size:12px;font-weight:900;color:var(--accent);letter-spacing:.03em;text-transform:uppercase}
.bp-total-val{font-size:14px;font-weight:900;color:var(--text);white-space:nowrap}
.bp-total-pct{font-size:12px;font-weight:800;padding:3px 9px;border-radius:999px;color:#fff;white-space:nowrap}

/* cartes d'avancement : une seule ligne */
.bp-icards{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}
.bp-icard{background:var(--surface-2);border:1px solid var(--border);border-radius:12px;padding:12px 10px;
  display:flex;flex-direction:column;align-items:center;gap:8px;border-top-width:3px;min-width:0;text-align:center}
.bp-icard-head{display:flex;align-items:center;justify-content:center;gap:6px;font-size:10px;font-weight:900;letter-spacing:.03em;
  text-transform:uppercase;color:var(--text);line-height:1.25;min-height:26px}
.bp-icard-stats{width:100%;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr)}
.bp-stat{padding:2px 6px;min-width:0;text-align:center}
.bp-stat+.bp-stat{border-left:1px solid var(--border)}
.bp-stat-l{font-size:9px;font-weight:800;color:var(--text-3);letter-spacing:.05em;text-transform:uppercase}
.bp-stat-v{font-size:12px;font-weight:900;color:var(--text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}

/* pied de page : légende seule */
.bp-legend-items{display:flex;flex-wrap:wrap;gap:8px 16px;font-size:12px;font-weight:700;color:var(--text-2)}
.bp-legend-item{display:flex;align-items:center;gap:6px}
.bp-dot{width:10px;height:10px;border-radius:999px;display:inline-block;flex-shrink:0}
.bp-info{display:flex;gap:8px;font-size:11px;color:var(--text-2);line-height:1.5}

/* adaptation */
@container bp (max-width:960px){
  .bp-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}
  .bp-main{grid-template-columns:minmax(0,1fr)}
  .bp-card-fill{min-height:280px}
  .bp-icards{grid-template-columns:repeat(2,minmax(0,1fr))}
}
@container bp (max-width:560px){
  .bp-kpis{grid-template-columns:minmax(0,1fr)}
  .bp-annual-body{grid-template-columns:minmax(0,1fr)}
  .bp-rate{flex-direction:row;justify-content:center}
  .bp-icards{grid-template-columns:minmax(0,1fr)}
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

function InstrumentCard({ title, color, icon: Icon, percent, dec, plan, labels, eur }: any) {
  const c = getProgressColor(percent);
  return (
    <div className="bp-icard" style={{ borderTopColor: color }}>
      <div className="bp-icard-head">
        <span className="bp-inst-ico" style={{ background: `${color}1f`, width: 22, height: 22 }}>
          <Icon size={13} color={color} />
        </span>
        <span>{title}</span>
      </div>
      <Ring percent={percent} color={c} size={84} inner={24} outer={38} font={13} />
      <div className="bp-icard-stats">
        <div className="bp-stat">
          <div className="bp-stat-l">{labels.disbursed}</div>
          <div className="bp-stat-v" style={{ color }}>{eur(dec)}</div>
        </div>
        <div className="bp-stat">
          <div className="bp-stat-l">{labels.planned}</div>
          <div className="bp-stat-v">{eur(plan)}</div>
        </div>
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

  const coutJson = useGeoJSON("/data/Base_Cout_Activite.geojson");
  const baseDec = useGeoJSON("/data/Base_Decaissement.geojson") as
    | (BaseDecaissement & { dates_source?: DatesSource })
    | null;

  const data: CoutActivite[] = useMemo(
    () => coutJson?.features?.map((f: any) => f.properties) ?? [],
    [coutJson]
  );

  const dateInstruments = baseDec?.dates_source?.instrument ?? "—";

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

  const annees = useMemo(() => Array.from(new Set(data.map((d) => d.Année))).sort((a, b) => a - b), [data]);
  const moisListe = useMemo(() => ordreMois.filter((m) => data.some((d) => d.Mois === m)), [data]);

  /* ----- Décaissement du programme ----- */
  const dec = useMemo(() => calculerDecaissement(baseDec, annee, mois), [baseDec, annee, mois]);
  const cumul = dec.cumulTotal;
  const taux = clampPct((cumul / budgetTotalProjet) * 100);
  const reste = Math.max(0, budgetTotalProjet - cumul);

  /* ----- Répartition par instrument : triée du plus grand au plus petit ----- */
  const infosInstruments: Record<string, { icon: any; label: string; color: string }> = {
    "Experts": { icon: User, label: t.i_experts, color: "#2563eb" },
    "Frais de mission": { icon: Plane, label: t.i_mission, color: "#f97316" },
    "Contrats": { icon: FileText, label: t.i_contrats, color: "#7c3aed" },
    "Achats par le projet": { icon: ShoppingCart, label: t.i_achats, color: "#16a34a" },
    "Construction (LP 005)": { icon: HardHat, label: t.i_construction, color: "#b45309" },
    "Financements": { icon: Landmark, label: t.i_financements, color: "#0891b2" },
    "Charges de fonctionnement et divers": { icon: Cog, label: t.i_charges, color: "#64748b" },
    "Frais généraux + TVA GER": { icon: Receipt, label: t.i_fg, color: "#db2777" },
  };
  const instruments = dec.instruments
    .map((i) => ({
      ...(infosInstruments[i.cle] ?? { icon: Coins, label: i.cle, color: "#64748b" }),
      amount: i.montant,
      percent: clampPct(Number(i.pct) || 0),
    }))
    .sort((a, b) => b.amount - a.amount);
  const totalInstrPct = budgetTotalProjet > 0 ? (dec.totalInstruments / budgetTotalProjet) * 100 : 0;

  /* ----- Graphique annuel (années après ANNEE_MAX_GRAPHE masquées) ----- */
  const yearlyData = dec.parAnnee
    .filter((a) => Number(a.annee) <= ANNEE_MAX_GRAPHE)
    .map((a) => ({
      year: String(a.annee),
      value: a.valeur / 1_000_000,
      percent: Number(a.pct).toFixed(1),
    }));
  const maxYear = Math.max(0, ...yearlyData.map((d) => d.value));

  /* ----- Planification annuelle (toutes UC) ----- */
  const lignesTous = useMemo(
    () => data.filter((d) => d.Année === annee && d.UC === "Tous"),
    [data, annee]
  );
  const planAnnuel = (champ: string) => lignesTous.reduce((m, d) => Math.max(m, n(d[champ])), 0);

  /* ----- Décaissé mensuel (CL-Dépenses) ----- */
  const lignesDep = useMemo(() => lignesDepenses(baseDec), [baseDec]);

  useEffect(() => {
    if (!baseDec) return;
    if (!lignesDep.length || depenseCumulee(lignesDep, annee, "Tous", "fraisdemission") === null) {
      console.warn(
        "[BudgetProgramme] Lignes mensuelles de CL-Dépenses introuvables dans Base_Decaissement.geojson " +
        "(attendu : des lignes avec Année, Mois et une colonne « FRAIS DE MISSION »). Les décaissés des cartes seront à 0."
      );
    }
  }, [baseDec, lignesDep, annee]);

  const colonnes = useMemo(() => new Set(data.length ? Object.keys(data[0]) : []), [data]);

  const definitions: {
    title: string; icon: any; dep: string; pa: string[]; color: string; optionnel?: boolean;
  }[] = [
    { title: t.i_financements, icon: Handshake, dep: "financements", pa: ["PAF (EUR)"], color: "#0891b2" },
    { title: t.i_achats, icon: FaShoppingCart, dep: "achatsparleprojet", pa: ["PAA (EUR)"], color: "#16a34a" },
    { title: t.i_contrats, icon: FaFileContract, dep: "contrats", pa: ["PAC (EUR)"], color: "#7c3aed" },
    { title: t.i_mission, icon: Plane, dep: "fraisdemission", pa: ["PAMI (EUR)", "PAMP (EUR)"], color: "#f97316" },
    { title: t.i_experts, icon: User, dep: "experts", pa: ["PAE (EUR)"], color: "#2563eb", optionnel: true },
    { title: t.i_construction, icon: HardHat, dep: "construction", pa: ["PACO (EUR)"], color: "#b45309", optionnel: true },
    { title: t.i_fg, icon: Receipt, dep: "fraisgeneraux", pa: ["PAFG (EUR)"], color: "#db2777", optionnel: true },
  ];

  const cartesInstruments = definitions
    .filter(({ pa, optionnel }) => !optionnel || pa.every((c) => colonnes.has(c)))
    .map(({ title, icon, dep, pa, color }) => {
      const decaisse = depenseCumulee(lignesDep, annee, mois, dep) ?? 0;
      const plan = pa.reduce((s, c) => s + planAnnuel(c), 0);
      return { title, icon, color, dec: decaisse, plan, percent: plan > 0 ? clampPct((decaisse / plan) * 100) : 0 };
    });

  const rateLabels = { disbursed: t.disbursed, planned: t.planned };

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

        {/* ============ RANGÉE : Budget total · Décaissé cumulé · Reste à décaisser · Filtres (à droite) ============ */}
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
                  {moisListe.map((m) => <option key={m} value={m}>{t.months[m] || m}</option>)}
                </select>
              </div>
            </div>
          </div>
        </section>

        {/* ============ GRILLE PRINCIPALE ============ */}
        <div className="bp-main">
          {/* Colonne gauche : décaissement annuel + évolution annuelle par instrument, empilés */}
          <div className="bp-left">
            <div className="bp-card">
              <div>
                <div className="bp-card-title">{t.annualTitle}</div>
                <div className="bp-unit">{t.unit}</div>
              </div>
              <div className="bp-annual-body">
                <ResponsiveContainer width="100%" height={180}>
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
                      formatter={(v: any, _n: any, p: any) => [`${Number(v).toFixed(2)} M€ (${p?.payload?.percent ?? 0}%)`, t.cumulative]}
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

                <div className="bp-rate">
                  <div className="bp-rate-lbl">{t.rate}</div>
                  <Ring percent={taux} color={getProgressColor(taux)} size={170} inner={52} outer={80} font={22} />
                </div>
              </div>
            </div>

            <div className="bp-card">
              <div className="bp-card-title">{t.progressTitle}</div>
              <div className="bp-icards">
                {cartesInstruments.map((item, i) => (
                  <InstrumentCard key={i} {...item} labels={rateLabels} eur={eur} />
                ))}
              </div>
            </div>
          </div>

          {/* Colonne droite : évolution cumulative par instrument. Son contenu est en position absolue,
              donc la carte prend exactement la hauteur de la colonne gauche sans jamais déborder. */}
          <div className="bp-card bp-card-fill">
            <div className="bp-fill">
              <div>
                <div className="bp-card-title">{t.byInstrument}</div>
                <div className="bp-card-note">{t.lastUpdateOn} {dateInstruments}</div>
              </div>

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
                <span className="bp-total-val">{eur(dec.totalInstruments)}</span>
                <span className="bp-total-pct" style={{ background: getProgressColor(totalInstrPct) }}>
                  {totalInstrPct.toFixed(1)}%
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* ============ PIED : légende et note ============ */}
        <div className="bp-card">
          <div className="bp-card-title">{t.legendTitle}</div>
          <div className="bp-legend-items">
            {[["#ef4444", "0 – 25%"], ["#f59e0b", "25 – 50%"], ["#22c55e", "50 – 75%"], ["#2563eb", "75 – 100%"]].map(([c, label]) => (
              <span key={label} className="bp-legend-item">
                <span className="bp-dot" style={{ background: c }} />{label}
              </span>
            ))}
          </div>
          <div className="bp-info">
            <Info size={15} color="#16a34a" style={{ flexShrink: 0, marginTop: 1 }} aria-hidden="true" />
            <span>{t.info}</span>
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
