import { useEffect, useMemo, useState } from "react";
import type { LucideIcon } from "lucide-react";
import {
  PieChart, Pie, Cell, ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip,
} from "recharts";
import { useLanguage } from "../context/LanguageContext";
import LoginModal from "../components/LoginModal";
import UpdateModal from "../components/UpdateModal";
import IconeSuiviCouts from "../components/IconeSuiviCouts";
import {
  CalendarDays, RefreshCw, Building2, Wallet, Target, Gauge, Hourglass, Sparkles, Trophy, TrendingUp, Clock,
  Plane, User, FileText, ShoppingCart, HardHat, Handshake, Users, Receipt, Coins, Trees, Sprout, Briefcase,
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
  year: "Année",
  month: "Mois",
  unit: "Unité de coordination",
  all: "Tous",
  disbursed: "Décaissé",
  planned: "Planifié",
  restTitle: "Reste à décaisser",
  globalRate: "Taux d’avancement global",
  globalSub: "du planifié annuel",
  monthlyTitle: "Décaissement mensuel",
  progressComponent: "Taux d’avancement par composante",
  progressInstrument: "Taux d’avancement par instrument",
  legend: "Légende",
  total: "Total",
  overBudget: "Dépassement du budget",
  synthTitle: "Synthèse",
  spendShare: "Répartition des dépenses par instrument",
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
  sTop: (nom: string, montant: string, pct: string) =>
    `${nom} est l’instrument qui a le plus dépensé : ${montant}, soit ${pct} de l’ensemble des décaissements.`,
  sAdv: (nom: string, pct: string) =>
    `La composante « ${nom} » est la plus avancée : ${pct} de son budget planifié a déjà été décaissé.`,
  sLag: (nom: string, pct: string) =>
    `La composante « ${nom} » est la moins avancée, avec ${pct} de son planifié réalisé : elle demande une attention particulière.`,
  sPeak: (mois: string, montant: string) =>
    `Les dépenses atteignent leur maximum en ${mois}, avec ${montant} décaissés pendant ce mois.`,
  sOver: (nom: string, pct: string) =>
    `${nom} dépasse son planifié annuel (${pct}) : ce dépassement doit être vérifié.`,
  sGlobal: (pct: string, reste: string) =>
    `Au global, l’antenne a décaissé ${pct} de son planifié annuel ; il reste ${reste} à décaisser.`,
};

type Txt = typeof fr;

const en: Txt = {
  title: "Office budget",
  subtitle: "Budget monitoring · Strategic Plan 2024 - 2030",
  updated: "Updated",
  update: "Update",
  year: "Year",
  month: "Month",
  unit: "Coordination unit",
  all: "All",
  disbursed: "Disbursed",
  planned: "Planned",
  restTitle: "Remaining to disburse",
  globalRate: "Overall progress rate",
  globalSub: "of the annual plan",
  monthlyTitle: "Monthly disbursement",
  progressComponent: "Progress rate by component",
  progressInstrument: "Progress rate by instrument",
  legend: "Legend",
  total: "Total",
  overBudget: "Budget exceeded",
  synthTitle: "Summary",
  spendShare: "Spending breakdown by instrument",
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
  sTop: (nom: string, montant: string, pct: string) =>
    `${nom} is the instrument that spent the most: ${montant}, or ${pct} of all disbursements.`,
  sAdv: (nom: string, pct: string) =>
    `The “${nom}” component is the most advanced: ${pct} of its planned budget has already been disbursed.`,
  sLag: (nom: string, pct: string) =>
    `The “${nom}” component is the least advanced, at ${pct} of its plan: it needs closer attention.`,
  sPeak: (mois: string, montant: string) =>
    `Spending peaks in ${mois}, with ${montant} disbursed during that month.`,
  sOver: (nom: string, pct: string) =>
    `${nom} exceeds its annual plan (${pct}): this overrun should be checked.`,
  sGlobal: (pct: string, reste: string) =>
    `Overall, the office has disbursed ${pct} of its annual plan; ${reste} remains to be disbursed.`,
};

const de: Txt = {
  title: "Budget der Antenne",
  subtitle: "Budgetüberwachung · Strategischer Plan 2024 - 2030",
  updated: "Aktualisiert",
  update: "Aktualisieren",
  year: "Jahr",
  month: "Monat",
  unit: "Koordinationseinheit",
  all: "Alle",
  disbursed: "Ausgezahlt",
  planned: "Geplant",
  restTitle: "Noch auszuzahlen",
  globalRate: "Gesamtfortschritt",
  globalSub: "der Jahresplanung",
  monthlyTitle: "Monatliche Auszahlung",
  progressComponent: "Auszahlungsrate nach Komponente",
  progressInstrument: "Auszahlungsrate nach Instrument",
  legend: "Legende",
  total: "Gesamt",
  overBudget: "Budget überschritten",
  synthTitle: "Zusammenfassung",
  spendShare: "Ausgabenverteilung nach Instrument",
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
  sTop: (nom: string, montant: string, pct: string) =>
    `${nom} ist das Instrument mit den höchsten Ausgaben: ${montant}, also ${pct} aller Auszahlungen.`,
  sAdv: (nom: string, pct: string) =>
    `Die Komponente „${nom}“ ist am weitesten fortgeschritten: ${pct} ihres geplanten Budgets wurden bereits ausgezahlt.`,
  sLag: (nom: string, pct: string) =>
    `Die Komponente „${nom}“ ist am wenigsten fortgeschritten, mit ${pct} der Planung: Sie braucht besondere Aufmerksamkeit.`,
  sPeak: (mois: string, montant: string) =>
    `Die Ausgaben erreichen ihren Höchststand im Monat ${mois}, mit ${montant} Auszahlungen in diesem Monat.`,
  sOver: (nom: string, pct: string) =>
    `${nom} überschreitet die Jahresplanung (${pct}): Diese Überschreitung sollte geprüft werden.`,
  sGlobal: (pct: string, reste: string) =>
    `Insgesamt wurden ${pct} der Jahresplanung ausgezahlt; ${reste} sind noch auszuzahlen.`,
};

const mg: Txt = {
  title: "Tetibolan’ny antenina",
  subtitle: "Fanaraha-maso ny tetibola · Drafitra Stratejika 2024 - 2030",
  updated: "Nohavaozina",
  update: "Havaozina",
  year: "Taona",
  month: "Volana",
  unit: "Vondrom-pandrindrana",
  all: "Rehetra",
  disbursed: "Voavoaka",
  planned: "Voalamina",
  restTitle: "Mbola tsy voavoaka",
  globalRate: "Tahan’ny fivoaran’ny vidim-panatanterahana",
  globalSub: "amin’ny drafitra isan-taona",
  monthlyTitle: "Famoahana vola isam-volana",
  progressComponent: "Tahan’ny fivoarana isaky ny singa",
  progressInstrument: "Tahan’ny fivoarana isaky ny fitaovana",
  legend: "Fanazavana",
  total: "Fitambarany",
  overBudget: "Tafahoatra ny tetibola",
  synthTitle: "Famintinana",
  spendShare: "Fizarana ny fandaniana isaky ny fitaovana",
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
  sTop: (nom: string, montant: string, pct: string) =>
    `${nom} no fitaovana mandany vola indrindra: ${montant}, izany hoe ${pct} amin’ny famoahana vola rehetra.`,
  sAdv: (nom: string, pct: string) =>
    `Ny singa « ${nom} » no mandroso indrindra: ${pct} amin’ny tetibola voalamina no efa voavoaka.`,
  sLag: (nom: string, pct: string) =>
    `Ny singa « ${nom} » no miadana indrindra, ${pct} amin’ny drafitra ihany: mila fitandremana manokana.`,
  sPeak: (mois: string, montant: string) =>
    `Ny fandaniana no avo indrindra amin’ny volana ${mois}, miaraka amin’ny ${montant} voavoaka tamin’io volana io.`,
  sOver: (nom: string, pct: string) =>
    `${nom} mihoatra ny drafitra isan-taony (${pct}): tokony hojerena izany.`,
  sGlobal: (pct: string, reste: string) =>
    `Amin’ny ankapobeny, ${pct} amin’ny drafitra isan-taona no voavoaka; ${reste} no mbola tsy voavoaka.`,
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

// Au-delà de 100 % du planifié : rouge foncé (dépassement)
const couleurAvancement = (percent: number) => (percent > 100 ? "#dc2626" : getProgressColor(percent));

// Axe Y du graphe mensuel : 0, 800k, 1.2M…
const compactNum = (v: number) =>
  Math.abs(v) >= 1_000_000
    ? `${(v / 1_000_000).toFixed(1).replace(".", ",")}M`
    : Math.abs(v) >= 1_000
      ? `${Math.round(v / 1_000)}k`
      : `${Math.round(v)}`;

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
.ba-hero{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-start;gap:14px;padding:4px 2px 12px;border-bottom:1px solid var(--border)}
.ba-brand{display:flex;align-items:center;gap:14px;min-width:0}
.ba-logo{width:52px;height:52px;border-radius:14px;background:var(--surface);border:1px solid var(--border);display:flex;align-items:center;justify-content:center;flex-shrink:0}
.ba-h1{margin:0;font-size:clamp(17px,1.2vw + 10px,24px);font-weight:900;letter-spacing:-.3px;line-height:1.15;color:var(--text)}
.ba-sub{font-size:13px;color:var(--text-2);margin-top:4px}
.ba-hero-right{min-width:0}
.ba-hero-row{display:flex;align-items:flex-start;gap:12px;flex-wrap:wrap;justify-content:flex-end}

/* champs (libellés alignés sur une même ligne de base) */
.ba-field{display:flex;flex-direction:column;gap:6px;min-width:0}
.ba-field label,.ba-upd-lbl{display:flex;align-items:center;gap:6px;height:14px;line-height:14px;font-size:10px;font-weight:800;color:var(--text-3);letter-spacing:.06em;text-transform:uppercase;white-space:nowrap}
.ba-field-uc{min-width:250px}
.ba-field-upd{flex-shrink:0}
.ba-select{height:40px;width:100%;border-radius:9px;border:1px solid var(--border);background:var(--surface-2);color:var(--text);
  padding:0 10px;font-size:13px;font-weight:700;font-family:inherit;box-sizing:border-box;min-width:0;cursor:pointer}
.ba-select:focus-visible,.ba-btn:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.ba-btn{height:40px;padding:0 16px;border-radius:9px;font-size:12px;font-weight:800;display:inline-flex;align-items:center;justify-content:center;gap:6px;
  cursor:pointer;white-space:nowrap;font-family:inherit;border:1px solid var(--accent);background:var(--accent);color:#fff}
.ba-btn:hover{filter:brightness(1.08)}

/* rangée d'indicateurs + filtres */
.ba-kpis{display:grid;grid-template-columns:repeat(3,minmax(0,1fr)) minmax(0,1.1fr);gap:12px;align-items:stretch}
.ba-kpi{background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:14px 16px;display:flex;align-items:center;gap:14px;min-width:0}
.ba-kpi-ico{width:50px;height:50px;border-radius:14px;display:flex;align-items:center;justify-content:center;flex-shrink:0}
.ba-kpi-lbl{font-size:10px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--text-3)}
.ba-kpi-val{font-size:clamp(16px,.9vw + 10px,22px);font-weight:900;color:var(--text);margin-top:4px;white-space:nowrap;line-height:1.1;font-variant-numeric:tabular-nums}
.ba-kpi-sub{font-size:11px;color:var(--text-2);margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ba-filter{background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:12px 14px;display:flex;flex-direction:column;justify-content:center;min-width:0}
.ba-filter-row{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px;min-width:0}

/* trois cartes principales */
.ba-main{display:grid;grid-template-columns:minmax(0,.85fr) minmax(0,1.15fr) minmax(0,1.2fr);gap:12px;align-items:stretch}
.ba-card{background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:16px;display:flex;flex-direction:column;gap:14px;min-width:0;box-shadow:0 1px 2px rgba(15,23,42,.04)}
.ba-card-head{display:flex;align-items:center;gap:10px;min-width:0}
.ba-card-ico{width:32px;height:32px;border-radius:10px;display:flex;align-items:center;justify-content:center;flex-shrink:0;background:var(--accent-soft);color:var(--accent)}
.ba-card-title{font-size:12px;font-weight:900;letter-spacing:.05em;text-transform:uppercase;color:var(--text);line-height:1.25}

/* carte 1 : donut + courbe mensuelle pleine hauteur */
.ba-gauge{flex:1;display:flex;flex-direction:column;gap:8px;min-width:0}
.ba-ring-wrap{display:flex;justify-content:center}
.ba-gauge-cap{font-size:12px;font-weight:700;color:var(--text-3);text-align:center}
.ba-mini{flex:1;display:flex;flex-direction:column;gap:4px;min-height:200px;border-top:1px solid var(--border-soft);padding-top:8px;min-width:0}
.ba-mini-title{font-size:10px;font-weight:800;color:var(--text-3);letter-spacing:.05em;text-transform:uppercase}
.ba-mini-chart{flex:1;min-height:170px;position:relative;width:100%}

/* carte 2 : tuiles composantes */
.ba-tiles{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;flex:1}
.ba-tile{background:var(--surface-2);border:1px solid var(--border);border-radius:12px;padding:12px 10px;display:flex;flex-direction:column;align-items:center;gap:6px;min-width:0;text-align:center}
.ba-tile-top{width:100%;display:flex;align-items:center;justify-content:space-between;gap:6px}
.ba-badge{font-size:11px;font-weight:900;padding:3px 8px;border-radius:999px;letter-spacing:.03em}
.ba-tile-label{font-size:11px;font-weight:700;color:var(--text);line-height:1.3;min-height:2.6em;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;width:100%}
.ba-tile-amt{width:100%;display:grid;grid-template-columns:minmax(0,1fr) 1px minmax(0,1fr);gap:6px;align-items:stretch;margin-top:2px;padding-top:8px;border-top:1px solid var(--border-soft)}
.ba-tile-sep{background:var(--border)}
.ba-tile-cell{display:flex;flex-direction:column;align-items:center;gap:2px;min-width:0}
.ba-tile-cell-lbl{font-size:9px;font-weight:800;text-transform:uppercase;letter-spacing:.05em;color:var(--text-3)}
.ba-tile-cell-val{font-size:12px;font-weight:900;color:var(--text);white-space:nowrap;font-variant-numeric:tabular-nums}

/* carte 3 : instruments */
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
.ba-amts{display:flex;justify-content:space-between;gap:8px;font-size:11px;color:var(--text-3);flex-wrap:wrap;font-variant-numeric:tabular-nums}
.ba-amts strong{color:var(--text-2);font-weight:800}
.ba-total{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:auto;padding:10px 12px;border-radius:10px;background:var(--surface-2);border:1px solid var(--border)}
.ba-total-lbl{font-size:11px;font-weight:900;color:var(--accent);letter-spacing:.05em;text-transform:uppercase}
.ba-total-val{font-size:13px;font-weight:900;color:var(--text);white-space:nowrap;font-variant-numeric:tabular-nums}

/* synthèse : phrases */
.ba-synth{background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:16px 18px;display:flex;flex-direction:column;gap:12px;min-width:0}
.ba-sentences{display:flex;flex-direction:column;gap:10px}
.ba-sentence{margin:0;display:flex;gap:10px;align-items:flex-start;font-size:13px;line-height:1.6;color:var(--text-2)}
.ba-sentence-dot{width:7px;height:7px;border-radius:999px;background:var(--accent);margin-top:8px;flex-shrink:0}
.ba-spend{display:flex;flex-direction:column;gap:8px;min-width:0;padding-top:12px;border-top:1px solid var(--border-soft)}
.ba-spend-title{font-size:10px;font-weight:800;color:var(--text-3);text-transform:uppercase;letter-spacing:.05em}
.ba-stack{display:flex;height:14px;border-radius:999px;overflow:hidden;background:var(--track)}
.ba-stack>div{height:100%}
.ba-stack-legend{display:flex;flex-wrap:wrap;gap:6px 16px;font-size:11px;font-weight:700;color:var(--text-2)}
.ba-stack-legend>span{display:flex;align-items:center;gap:6px}
.ba-dot{width:10px;height:10px;border-radius:999px;display:inline-block;flex-shrink:0}

/* légende */
.ba-legend{display:flex;align-items:center;flex-wrap:wrap;gap:10px 18px;background:var(--surface);border:1px solid var(--border);border-radius:12px;padding:12px 16px}
.ba-legend-title{font-size:11px;font-weight:900;color:var(--text-3);letter-spacing:.06em;text-transform:uppercase;margin-right:4px}
.ba-legend-item{display:flex;align-items:center;gap:6px;font-size:12px;font-weight:700;color:var(--text-2)}

/* adaptation */
@media (max-width:1180px){
  .ba-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}
  .ba-filter{grid-column:1/-1}
}
@media (max-width:1100px){
  .ba-main{grid-template-columns:repeat(2,minmax(0,1fr))}
  .ba-main>:first-child{grid-column:1/-1}
}
@media (max-width:760px){
  .ba-hero{flex-direction:column;align-items:stretch}
  .ba-hero-row{justify-content:stretch}
  .ba-field-uc{min-width:0;flex:1}
  .ba-main{grid-template-columns:minmax(0,1fr)}
  .ba-main>:first-child{grid-column:auto}
}
@media (max-width:560px){
  .ba-kpis{grid-template-columns:minmax(0,1fr)}
  .ba-filter-row{grid-template-columns:minmax(0,1fr)}
  .ba-tiles{grid-template-columns:minmax(0,1fr)}
  .ba-select{font-size:16px}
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
  sub?: string;
}

function KpiCard({ icon: Icon, tint, label, value, sub }: KpiProps) {
  return (
    <div className="ba-kpi">
      <div className="ba-kpi-ico" style={{ background: `${tint}1f` }}>
        <Icon size={24} color={tint} />
      </div>
      <div style={{ minWidth: 0 }}>
        <div className="ba-kpi-lbl">{label}</div>
        <div className="ba-kpi-val">{value}</div>
        {sub && <div className="ba-kpi-sub">{sub}</div>}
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

  // Valeurs compactes (k€ / M€) pour les cartes et les phrases ; montant complet en infobulle
  const compact = (v: number) => {
    if (Math.abs(v) >= 1_000_000) return `${(v / 1_000_000).toLocaleString(locale, { maximumFractionDigits: 2 })} M€`;
    if (Math.abs(v) >= 1_000) return `${(v / 1_000).toLocaleString(locale, { maximumFractionDigits: 0 })} k€`;
    return `${Math.round(v).toLocaleString(locale)} €`;
  };
  const pctTxt = (v: number) => `${v.toLocaleString(locale, { maximumFractionDigits: 1 })} %`;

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

  const annees = useMemo(
    () => Array.from(new Set(data.map((d) => d.Année))).sort((a, b) => a - b),
    [data]
  );
  const moisListe = useMemo(() => ordreMois.filter((m) => data.some((d) => d.Mois === m)), [data]);
  const ucListe = useMemo(() => Array.from(new Set(data.map((d) => d.UC))), [data]);

  /* Lignes de l'UC et de l'année choisies, puis valeurs du mois sélectionné */
  const { lignes, coutActuel, plan } = useMemo(() => {
    const l = data.filter((d) => d.Année === annee && d.UC === uc).sort(parMois);
    const actuel: any =
      mois !== "Tous"
        ? l.find((d) => d.Mois === mois) ?? {}
        : [...l].reverse().find((d) => n(d["D (EUR)"]) > 0) ?? {};
    // Budget planifié de l'année : identique tous les mois, on prend le maximum
    const planFn = (champ: string) => l.reduce((m, d) => Math.max(m, n(d[champ])), 0);
    return { lignes: l, coutActuel: actuel, plan: planFn };
  }, [data, annee, mois, uc]);

  const decaisse = n(coutActuel["D (EUR)"]);
  const planification = plan("PA (EUR)");
  const tauxGlobal = planification > 0 ? clampPct((decaisse / planification) * 100) : 0;
  const couleurGlobal = getProgressColor(tauxGlobal);
  const restant = Math.max(0, planification - decaisse);
  const restPct = planification > 0 ? clampPct(100 - tauxGlobal) : 0;

  /* Décaissement mensuel : la base donne un cumul, on prend la différence entre mois */
  const mensuel = useMemo(() => {
    let prev = 0;
    return ordreMois.map((m, i) => {
      const ligne = lignes.find((d) => d.Mois === m);
      const nom = t.months[i];
      if (!ligne) return { mois: nom.slice(0, 3), full: nom, v: 0 };
      const cumul = n(ligne["D (EUR)"]);
      const v = Math.max(0, cumul - prev);
      prev = cumul;
      return { mois: nom.slice(0, 3), full: nom, v };
    });
  }, [lignes, t]);
  const pic = mensuel.reduce((best, m) => (m.v > best.v ? m : best), mensuel[0]);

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
  const composantesAvecPlan = composantes.filter((c) => c.pl > 0);
  const plusAvancee = composantesAvecPlan.length
    ? composantesAvecPlan.reduce((b, c) => (c.percent > b.percent ? c : b))
    : null;
  const moinsAvancee = composantesAvecPlan.length
    ? composantesAvecPlan.reduce((b, c) => (c.percent < b.percent ? c : b))
    : null;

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
      // Taux réel, non plafonné : peut dépasser 100 %
      const taux = pl > 0 ? (dec / pl) * 100 : 0;
      return { ...i, dec, pl, taux };
    });

  const totalInstrDec = instruments.reduce((s, i) => s + i.dec, 0);
  const totalInstrPl = instruments.reduce((s, i) => s + i.pl, 0);
  const totalInstrTaux = totalInstrPl > 0 ? (totalInstrDec / totalInstrPl) * 100 : 0;

  /* Synthèse en phrases */
  const topInstr = totalInstrDec > 0 ? instruments.reduce((b, i) => (i.dec > b.dec ? i : b)) : null;
  const repartition = instruments.filter((i) => i.dec > 0);
  const depassements = instruments.filter((i) => i.taux > 100);

  const phrases: string[] = [];
  if (topInstr) {
    phrases.push(t.sTop(topInstr.label, compact(topInstr.dec), pctTxt((topInstr.dec / totalInstrDec) * 100)));
  }
  if (plusAvancee) {
    phrases.push(t.sAdv(plusAvancee.label, pctTxt(plusAvancee.percent)));
  }
  if (moinsAvancee && moinsAvancee !== plusAvancee) {
    phrases.push(t.sLag(moinsAvancee.label, pctTxt(moinsAvancee.percent)));
  }
  if (pic.v > 0) {
    phrases.push(t.sPeak(pic.full, compact(pic.v)));
  }
  depassements.forEach((i) => phrases.push(t.sOver(i.label, pctTxt(i.taux))));
  if (planification > 0) {
    phrases.push(t.sGlobal(pctTxt((decaisse / planification) * 100), compact(restant)));
  }

  const legend: [string, string][] = [
    ["#ef4444", "0 – 25%"],
    ["#f59e0b", "25 – 50%"],
    ["#22c55e", "50 – 75%"],
    ["#2563eb", "75 – 100%"],
    ["#dc2626", `> 100% · ${t.overBudget}`],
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
              <h1 className="ba-h1">{t.title}</h1>
              <div className="ba-sub">{t.subtitle}</div>
            </div>
          </div>

          <div className="ba-hero-right">
            <div className="ba-hero-row">
              <div className="ba-field ba-field-uc">
                <label htmlFor="ba-uc"><Building2 size={13} />{t.unit}</label>
                <select id="ba-uc" className="ba-select" value={uc} onChange={(e) => setUc(e.target.value)}>
                  {ucListe.map((u) => (
                    <option key={u} value={u}>{u === "Tous" ? t.all : u}</option>
                  ))}
                </select>
              </div>
              <div className="ba-field ba-field-upd">
                <div className="ba-upd-lbl">{t.updated} : {dateAffichee}</div>
                <button type="button" className="ba-btn" onClick={() => setShowLogin(true)}>
                  <RefreshCw size={14} />{t.update}
                </button>
              </div>
            </div>
          </div>
        </header>

        {/* ============ INDICATEURS + FILTRES ============ */}
        <section className="ba-kpis">
          <KpiCard icon={Wallet} tint="#2563eb" label={t.disbursed} value={eur(decaisse)} />
          <KpiCard icon={Target} tint="#16a34a" label={t.planned} value={eur(planification)} />
          <KpiCard
            icon={Hourglass}
            tint="#f59e0b"
            label={t.restTitle}
            value={eur(restant)}
            sub={`${restPct.toFixed(1)}% ${t.globalSub}`}
          />
          <div className="ba-filter">
            <div className="ba-filter-row">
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
            </div>
          </div>
        </section>

        {/* ============ TROIS CARTES PRINCIPALES ============ */}
        <section className="ba-main">

          {/* Carte 1 : taux global (donut) + courbe mensuelle */}
          <div className="ba-card">
            <CardHead icon={Gauge} title={t.globalRate} />
            <div className="ba-gauge">
              <div className="ba-ring-wrap">
                <Ring percent={tauxGlobal} color={couleurGlobal} size={140} inner={46} outer={66} font={20} />
              </div>
              <div className="ba-gauge-cap">{t.globalSub}</div>
              <div className="ba-mini">
                <div className="ba-mini-title">{t.monthlyTitle}</div>
                <div className="ba-mini-chart">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={mensuel} margin={{ top: 6, right: 6, left: 0, bottom: 0 }}>
                      <defs>
                        <linearGradient id="baMontagne" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#2563eb" stopOpacity={0.55} />
                          <stop offset="100%" stopColor="#2563eb" stopOpacity={0.05} />
                        </linearGradient>
                      </defs>
                      <XAxis
                        dataKey="mois"
                        interval={0}
                        tickLine={false}
                        axisLine={{ stroke: "var(--text-3)" }}
                        tick={{ fontSize: 10, fill: "var(--text-2)", fontWeight: 700 }}
                      />
                      <YAxis
                        width={42}
                        domain={[0, "auto"]}
                        tickFormatter={(v: any) => compactNum(Number(v))}
                        tickLine={false}
                        axisLine={{ stroke: "var(--text-3)" }}
                        tick={{ fontSize: 10, fill: "var(--text-2)", fontWeight: 700 }}
                      />
                      <Tooltip
                        contentStyle={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 10, fontSize: 12 }}
                        labelFormatter={(_l: any, p: any) => p?.[0]?.payload?.full ?? ""}
                        formatter={(v: any) => [eur(Number(v)), t.disbursed]}
                      />
                      <Area
                        type="monotone"
                        dataKey="v"
                        stroke="#2563eb"
                        strokeWidth={2}
                        fill="url(#baMontagne)"
                        isAnimationActive={false}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </div>

          {/* Carte 2 : taux d'avancement par composante */}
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
                      <div className="ba-tile-cell">
                        <span className="ba-tile-cell-lbl">{t.disbursed}</span>
                        <span className="ba-tile-cell-val" title={eur(c.dec)}>{compact(c.dec)}</span>
                      </div>
                      <div className="ba-tile-sep" />
                      <div className="ba-tile-cell">
                        <span className="ba-tile-cell-lbl">{t.planned}</span>
                        <span className="ba-tile-cell-val" title={eur(c.pl)}>{compact(c.pl)}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Carte 3 : taux d'avancement par instrument */}
          <div className="ba-card">
            <CardHead icon={Coins} title={t.progressInstrument} />
            <div className="ba-list">
              {instruments.map((i) => {
                const Icon = i.icon;
                const c = couleurAvancement(i.taux);
                return (
                  <div className="ba-irow" key={i.label}>
                    <span className="ba-ico" style={{ background: `${i.color}1f` }}>
                      <Icon size={14} color={i.color} />
                    </span>
                    <div className="ba-irow-main">
                      <div className="ba-irow-top">
                        <span className="ba-irow-label" title={i.label}>{i.label}</span>
                        <span className="ba-pill" style={{ color: c, background: `${c}1f` }}>{i.taux.toFixed(1)}%</span>
                      </div>
                      <div className="ba-bar">
                        <div className="ba-bar-fill" style={{ width: `${clampPct(i.taux)}%`, background: c }} />
                      </div>
                      <div className="ba-amts">
                        <span title={eur(i.dec)}><strong>{compact(i.dec)}</strong></span>
                        <span title={eur(i.pl)}>/ {compact(i.pl)}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="ba-total">
              <span className="ba-total-lbl">{t.total}</span>
              <span className="ba-total-val" title={eur(totalInstrDec)}>
                {compact(totalInstrDec)} <span style={{ color: couleurAvancement(totalInstrTaux) }}>· {totalInstrTaux.toFixed(1)}%</span>
              </span>
            </div>
          </div>
        </section>

        {/* ============ SYNTHÈSE EN PHRASES ============ */}
        <section className="ba-synth">
          <CardHead icon={Sparkles} title={t.synthTitle} />

          <div className="ba-sentences">
            {phrases.map((p, i) => (
              <p key={i} className="ba-sentence">
                <span className="ba-sentence-dot" />
                <span>{p}</span>
              </p>
            ))}
          </div>

          {repartition.length > 0 && (
            <div className="ba-spend">
              <div className="ba-spend-title">{t.spendShare}</div>
              <div className="ba-stack">
                {repartition.map((i) => (
                  <div
                    key={i.label}
                    title={`${i.label} : ${pctTxt((i.dec / totalInstrDec) * 100)}`}
                    style={{ width: `${(i.dec / totalInstrDec) * 100}%`, background: i.color }}
                  />
                ))}
              </div>
              <div className="ba-stack-legend">
                {repartition.map((i) => (
                  <span key={i.label}>
                    <span className="ba-dot" style={{ background: i.color }} />
                    {i.label} · {pctTxt((i.dec / totalInstrDec) * 100)}
                  </span>
                ))}
              </div>
            </div>
          )}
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
