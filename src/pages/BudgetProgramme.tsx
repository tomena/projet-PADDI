import React, { useEffect, useMemo, useState } from "react";
import { calculerDecaissement, type BaseDecaissement } from "../utils/decaissement";
import { useLanguage } from "../context/LanguageContext";
import LoginModal from "../components/LoginModal";
import UpdateModal from "../components/UpdateModal";
import {
  CalendarDays, RotateCcw, RefreshCw, Plane, User, Info, Coins, Handshake,
  ShoppingCart, FileText, HardHat, Landmark, Cog, Receipt,
} from "lucide-react";
import { FaShoppingCart, FaFileContract } from "react-icons/fa";
import { GiPayMoney } from "react-icons/gi";
import {
  ResponsiveContainer, PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, LabelList, CartesianGrid,
} from "recharts";
import IconeSuiviCouts from "../components/IconeSuiviCouts";

interface CoutActivite {
  Année: number;
  Mois: string;
  UC: string;
  [key: string]: any;
}

/* Dates « Dernière mise à jour » des onglets, écrites par l'import (dates_source). */
type DatesSource = { instrument?: string; composante?: string };

/* ================= TRADUCTIONS =================
   `fr` sert de modèle : TypeScript impose les mêmes clés dans mg / en / de. */

const fr = {
  title: "BUDGET DU PROGRAMME",
  subtitle: "Plan Stratégique 2024 - 2030",
  updated: "Données mises à jour le :",
  update: "Mettre à jour",
  year: "ANNÉE",
  month: "MOIS",
  all: "Tous",
  reset: "Réinitialiser les filtres",

  annual: "ÉVOLUTION ANNUELLE DU DÉCAISSEMENT (PROGRAMME)",
  cumulative: "DÉCAISSÉ CUMULÉ",
  totalBudget: "SUR UN BUDGET TOTAL DE",
  disbursementRate: "TAUX DE DÉCAISSEMENT",
  annualEvolution: "ÉVOLUTION ANNUELLE DU DÉCAISSEMENT",

  byInstrument: "ÉVOLUTION ANNUELLE DU DÉCAISSEMENT PAR INSTRUMENT",
  lastUpdateOn: "Dernière mise à jour le",

  allocatedShare: "% AU BUDGET",
  instExperts: "EXPERTS",
  instMission: "FRAIS DE MISSION",
  instContrats: "CONTRATS",
  instAchats: "ACHATS PAR LE PROJET",
  instConstruction: "CONSTRUCTION (LP 005)",
  instFinancements: "FINANCEMENTS",
  instCharges: "CHARGES DE FONCTIONNEMENT ET DIVERS",
  instFraisGeneraux: "FRAIS GÉNÉRAUX + TVA GER",

  instrument: "INSTRUMENT",
  disbursed: "DÉCAISSÉ",
  total: "TOTAL",

  progressInstrument: "TAUX D’AVANCEMENT PAR INSTRUMENT",
  planned: "PLANIFIÉ",
  legend: "LÉGENDE (TAUX D'AVANCEMENT)",
  info: "Le décaissé est cumulé de janvier au mois sélectionné ; le taux d’avancement est calculé par rapport à la planification annuelle de l’année sélectionnée (toutes unités de coordination).",

  access: "ACCÉDER AU SUIVI DES COÛTS DE L’ANNÉE",
  accessDesc: "Consultez le détail des coûts, engagements et décaissements",
  accessBtn: "Accéder au suivi des coûts ↗",

  millionsEuro: "Million €",

  achats: "ACHATS",
  financements: "FINANCEMENTS",
  contrats: "CONTRATS",
  missions: "FRAIS DE MISSIONS",

  months: {
    Janvier: "Janvier", Février: "Février", Mars: "Mars", Avril: "Avril", Mai: "Mai", Juin: "Juin",
    Juillet: "Juillet", Août: "Août", Septembre: "Septembre", Octobre: "Octobre", Novembre: "Novembre", Décembre: "Décembre",
  } as Record<string, string>,
};

type Txt = typeof fr;

const mg: Txt = {
  title: "TETIBOLAN'NY PROGRAMA",
  subtitle: "Drafitra Stratejika 2024 - 2030",
  updated: "Nohavaozina farany :",
  update: "Havaozina",
  year: "TAONA",
  month: "VOLANA",
  all: "Rehetra",
  reset: "Avereno ny sivana",

  annual: "FIVOARAN'NY FAMOAHAM-BOLA ISAN-TAONA",
  cumulative: "FITAMBARAN'NY VOLA VOAVOAKA",
  totalBudget: "AMIN'NY TETIBOLA MANONTOLO",
  disbursementRate: "TAHAN'NY FAMOAHAM-BOLA",
  annualEvolution: "FIVOARAN'NY FAMOAHAM-BOLA ISAN-TAONA",

  byInstrument: "FAMOAHAM-BOLA ISAN-TAONA ISAKY NY FITAOVANA",
  lastUpdateOn: "Nohavaozina farany tamin'ny",

  allocatedShare: "%-N'NY TETIBOLA VOATOMBOKA",
  instExperts: "MANAM-PAHAIZANA",
  instMission: "SARAN'NY IRAKA",
  instContrats: "FIFANEKENA",
  instAchats: "FIVIDIANA ATAON'NY TETIKASA",
  instConstruction: "FANORENANA (LP 005)",
  instFinancements: "FAMATSIAM-BOLA",
  instCharges: "SARAN'NY FIASANA SY HAFA",
  instFraisGeneraux: "SARAN'NY ANKAPOBENY + TVA GER",

  instrument: "FITAOVANA",
  disbursed: "VOAVOAKA",
  total: "FITAMBARANY",

  progressInstrument: "TAHAN'NY FIVOARANA ISAKY NY FITAOVANA",
  planned: "VOALAMINA",
  legend: "FANAZAVANA (TAHAN'NY FIVOARANA)",
  info: "Ny volavoaka dia ampiana manomboka amin'ny Janoary hatramin'ny volana voafantina ; ny tahan'ny fivoarana dia kajiana raha oharina amin'ny drafitra isan-taona (vondrom-pandrindrana rehetra).",

  access: "HIDITRA AMIN'NY FANARAHA-MASO NY VIDIM-PANATANTERAHANA",
  accessDesc: "Jereo ny antsipirian'ny vola, fifanekena ary famoaham-bola",
  accessBtn: "Hiditra ↗",

  millionsEuro: "Tapitrisa €",

  achats: "FIVIDIANA",
  financements: "FAMATSIAM-BOLA",
  contrats: "FIFANEKENA",
  missions: "SARAN'NY IRAKA",

  months: {
    Janvier: "Janoary", Février: "Febroary", Mars: "Martsa", Avril: "Aprily", Mai: "Mey", Juin: "Jona",
    Juillet: "Jolay", Août: "Aogositra", Septembre: "Septambra", Octobre: "Oktobra", Novembre: "Novambra", Décembre: "Desambra",
  },
};

const en: Txt = {
  title: "PROGRAMME BUDGET",
  subtitle: "Strategic Plan 2024 - 2030",
  updated: "Data updated on:",
  update: "Update",
  year: "YEAR",
  month: "MONTH",
  all: "All",
  reset: "Reset filters",

  annual: "ANNUAL DISBURSEMENT EVOLUTION (PROGRAMME)",
  cumulative: "CUMULATIVE DISBURSEMENT",
  totalBudget: "OUT OF A TOTAL BUDGET OF",
  disbursementRate: "DISBURSEMENT RATE",
  annualEvolution: "ANNUAL DISBURSEMENT EVOLUTION",

  byInstrument: "ANNUAL DISBURSEMENT BY INSTRUMENT",
  lastUpdateOn: "Last updated on",

  allocatedShare: "% OF BUDGET",
  instExperts: "EXPERTS",
  instMission: "MISSION COSTS",
  instContrats: "CONTRACTS",
  instAchats: "PURCHASES BY THE PROJECT",
  instConstruction: "CONSTRUCTION (LP 005)",
  instFinancements: "FINANCING",
  instCharges: "OPERATING COSTS AND MISCELLANEOUS",
  instFraisGeneraux: "OVERHEADS + VAT GER",

  instrument: "INSTRUMENT",
  disbursed: "DISBURSED",
  total: "TOTAL",

  progressInstrument: "PROGRESS BY INSTRUMENT",
  planned: "PLANNED",
  legend: "LEGEND (PROGRESS RATE)",
  info: "Disbursed amounts are cumulated from January to the selected month; the progress rate is calculated against the annual plan of the selected year (all coordination units).",

  access: "OPEN ANNUAL COST MONITORING",
  accessDesc: "View detailed costs, commitments and disbursements",
  accessBtn: "Open cost monitoring ↗",

  millionsEuro: "Million €",

  achats: "PURCHASES",
  financements: "FUNDING",
  contrats: "CONTRACTS",
  missions: "MISSION COSTS",

  months: {
    Janvier: "January", Février: "February", Mars: "March", Avril: "April", Mai: "May", Juin: "June",
    Juillet: "July", Août: "August", Septembre: "September", Octobre: "October", Novembre: "November", Décembre: "December",
  },
};

const de: Txt = {
  title: "PROGRAMMBUDGET",
  subtitle: "Strategischer Plan 2024 - 2030",
  updated: "Daten aktualisiert am:",
  update: "Aktualisieren",
  year: "JAHR",
  month: "MONAT",
  all: "Alle",
  reset: "Filter zurücksetzen",

  annual: "JÄHRLICHE ENTWICKLUNG DER AUSZAHLUNGEN",
  cumulative: "KUMULIERTE AUSZAHLUNG",
  totalBudget: "VON EINEM GESAMTBUDGET VON",
  disbursementRate: "AUSZAHLUNGSRATE",
  annualEvolution: "JÄHRLICHE ENTWICKLUNG DER AUSZAHLUNGEN",

  byInstrument: "JÄHRLICHE AUSZAHLUNG NACH INSTRUMENT",
  lastUpdateOn: "Zuletzt aktualisiert am",

  allocatedShare: "% DES BUDGETS",
  instExperts: "EXPERTEN",
  instMission: "MISSIONSKOSTEN",
  instContrats: "VERTRÄGE",
  instAchats: "EINKÄUFE DES PROJEKTS",
  instConstruction: "BAU (LP 005)",
  instFinancements: "FINANZIERUNGEN",
  instCharges: "BETRIEBSKOSTEN UND SONSTIGES",
  instFraisGeneraux: "GEMEINKOSTEN + MWST GER",

  instrument: "INSTRUMENT",
  disbursed: "AUSGEZAHLT",
  total: "GESAMT",

  progressInstrument: "FORTSCHRITT NACH INSTRUMENT",
  planned: "GEPLANT",
  legend: "LEGENDE (FORTSCHRITTSRATE)",
  info: "Die Auszahlungen werden von Januar bis zum gewählten Monat kumuliert; die Fortschrittsrate wird anhand der Jahresplanung des gewählten Jahres berechnet (alle Koordinationseinheiten).",

  access: "JÄHRLICHES KOSTENMONITORING ÖFFNEN",
  accessDesc: "Details zu Kosten, Verpflichtungen und Auszahlungen anzeigen",
  accessBtn: "Kostenmonitoring öffnen ↗",

  millionsEuro: "Mio. €",

  achats: "EINKÄUFE",
  financements: "FINANZIERUNGEN",
  contrats: "VERTRÄGE",
  missions: "MISSIONSKOSTEN",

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

// Rouge < 25 · Orange < 50 · Vert < 75 · Bleu ≥ 75 (même échelle que la légende)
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

/* ----- Dépenses mensuelles (onglet « CL-Dépenses » : une ligne = une année + un mois) -----
   On normalise les noms (accents, majuscules, retours à la ligne) pour retrouver les colonnes
   « FRAIS DE MISSION », « FINANCEMENTS », « CONTRATS », « ACHATS PAR LE PROJET », etc. */

const norm = (s: any) =>
  String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");

const indexMois = (v: any) => ordreMois.findIndex((m) => norm(m) === norm(v));

/** Cherche, dans Base_Decaissement, le tableau de lignes mensuelles (celles qui ont Année + Mois). */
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

/** Somme de la colonne `cible` de janvier au mois choisi (toute l'année si « Tous »). Renvoie null si la colonne est introuvable. */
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

/* ================= CSS RESPONSIVE =================
   - les grilles de page réagissent à la largeur réelle de la page (container query « sc »)
   - sur grands écrans (≥1920 px) toute la page est agrandie (zoom) pour rester lisible.
   Les couleurs utilisent les variables du thème (clair / sombre). */

const RESPONSIVE_CSS = `
.sc-page{container-type:inline-size;container-name:sc;width:100%;font-family:Inter,system-ui,sans-serif}
.sc-zoom{display:flex;flex-direction:column;gap:10px;padding:10px;box-sizing:border-box;min-width:0}
@media (min-width:1920px){.sc-zoom{zoom:1.2}}
@media (min-width:2560px){.sc-zoom{zoom:1.5}}
@media (min-width:3200px){.sc-zoom{zoom:1.9}}
@media (min-width:3840px){.sc-zoom{zoom:2.3}}

/* ---- bande bleue : titre à gauche ; filtres + date + actions à droite ---- */
.sc-header{background:linear-gradient(135deg,#0f2d6b,#0a4cb3);border-radius:8px;padding:14px 18px;color:#fff;
  display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px 18px}
.sc-hright{display:flex;align-items:stretch;justify-content:flex-end;flex-wrap:wrap;gap:10px;margin-left:auto;min-width:0}
.sc-hfilter,.sc-hdate{display:flex;align-items:center;gap:10px;box-sizing:border-box;min-height:54px;padding:8px 12px;
  background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.18);border-radius:10px;min-width:0}
.sc-hfilter{width:176px}
.sc-hfilter>div,.sc-hdate>div{min-width:0;flex:1}
.sc-hlabel{display:block;font-size:10px;font-weight:800;letter-spacing:.07em;opacity:.85;margin-bottom:3px;text-transform:uppercase}
.sc-hselect{width:100%;height:28px;padding:0 6px;border-radius:7px;border:1px solid rgba(255,255,255,.4);background:#fff;
  color:#0f172a;font-size:13px;font-weight:700;outline:none;cursor:pointer;box-sizing:border-box}
.sc-hselect:focus-visible{outline:2px solid #93c5fd;outline-offset:1px}
.sc-hactions{display:flex;flex-direction:column;justify-content:center;gap:6px}
.sc-hbtn{height:24px;padding:0 12px;border-radius:7px;font-size:11px;font-weight:700;display:flex;align-items:center;
  justify-content:center;gap:6px;cursor:pointer;white-space:nowrap;transition:background .2s ease}
.sc-hbtn-primary{border:1px solid #fff;background:#fff;color:#0a4cb3}
.sc-hbtn-primary:hover{background:#dbeafe}
.sc-hbtn-ghost{border:1px solid rgba(255,255,255,.45);background:transparent;color:#fff}
.sc-hbtn-ghost:hover{background:rgba(255,255,255,.15)}
.sc-hbtn:focus-visible{outline:2px solid #93c5fd;outline-offset:1px}

.sc-top{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:8px;align-items:stretch}
.sc-inst{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:8px;align-items:stretch}
.sc-footer{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.2fr) minmax(0,1.2fr);gap:8px 12px;align-items:center;
  padding:8px 12px;background:var(--surface);border:1px solid var(--border);border-radius:10px}
.sc-footer-head{grid-column:1/-1}

.sc-card{container-type:inline-size;background:var(--surface);border-radius:12px;border:1px solid var(--border);display:flex;flex-direction:column;
  min-width:0;overflow:hidden;box-shadow:0 1px 2px rgba(15,23,42,.04)}
.sc-kpirow{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;padding:8px 12px}

/* tableau : une SEULE définition de colonnes => en-tête, lignes et total bien alignés */
.sc-cols{display:grid;grid-template-columns:minmax(0,2.2fr) minmax(0,1.5fr) minmax(0,1.6fr);align-items:center;gap:6px}

/* carte d'instrument : donut à gauche, « Décaissé » et « Planifié » à droite */
.bi-body{flex:1;display:flex;align-items:center;justify-content:center;gap:16px;padding:12px 14px}
.bi-info{flex:1;min-width:0;display:flex;flex-direction:column;gap:8px}
.bi-line+.bi-line{border-top:1px solid var(--border);padding-top:8px}
.bi-label{font-size:10px;font-weight:800;color:var(--text-3);letter-spacing:.05em;text-transform:uppercase;line-height:1.1}
.bi-val{font-size:14px;font-weight:900;white-space:nowrap;line-height:1.25;margin-top:2px;color:var(--text)}
@container (max-width:259px){
  .bi-body{flex-direction:column;gap:8px}
  .bi-info{width:100%;text-align:center}
}

@container sc (max-width:899px){
  .sc-top{grid-template-columns:minmax(0,1fr)}
  .sc-hright{width:100%;margin-left:0;justify-content:stretch}
  .sc-hfilter{flex:1 1 150px;width:auto}
  .sc-hdate{flex:1 1 200px}
  .sc-hactions{flex:1 1 100%;flex-direction:row}
  .sc-hbtn{flex:1;height:30px}
  .sc-footer{grid-template-columns:minmax(0,1fr)}
}
@media (max-width:640px){.sc-hselect{font-size:16px;height:32px}}
`;

/* ================= COMPOSANTS ================= */

function Ring({ percent, color, size = 72, inner = 18, outer = 30, font = 11 }: any) {
  const p = clampPct(percent);
  return (
    <div style={{ position: "relative", width: size, height: size, margin: "0 auto", flexShrink: 0 }}>
      <PieChart width={size} height={size}>
        <Pie data={[{ value: p }, { value: 100 - p }]} innerRadius={inner} outerRadius={outer}
          startAngle={90} endAngle={-270} dataKey="value" stroke="none">
          <Cell fill={color} />
          <Cell fill="var(--track)" />
        </Pie>
      </PieChart>
      <div style={{
        position: "absolute", top: "50%", left: "50%", transform: "translate(-50%, -50%)",
        fontWeight: 900, fontSize: font, color, lineHeight: 1, pointerEvents: "none",
      }}>
        {Number(percent).toFixed(1)}%
      </div>
    </div>
  );
}

function TableRow({ icon: Icon, color, title, amount, percent, index }: any) {
  const p = clampPct(percent);
  const c = getProgressColor(p);
  return (
    <div className="sc-cols" style={{ ...styles.row, background: index % 2 === 0 ? "var(--surface)" : "var(--surface-2)" }}>
      <div style={styles.cellFlex}>
        <Icon size={18} color={color} style={{ flexShrink: 0 }} />
        <div style={styles.rowTitle}>{title}</div>
      </div>
      <div style={styles.amount}>{amount}</div>
      <div style={styles.progressCell}>
        <span style={{ ...styles.percentLeft, color: c }}>{p.toFixed(1)}%</span>
        <div style={styles.progress}>
          <div style={{ ...styles.progressFill, width: `${p}%`, background: c }} />
        </div>
      </div>
    </div>
  );
}

function TotalRow({ label, amount, percent, color }: any) {
  return (
    <div className="sc-cols" style={styles.totalRow}>
      <div style={{ fontWeight: 900, fontSize: 12, color: "var(--accent)" }}>{label}</div>
      <div style={{ fontWeight: 800, fontSize: 12, color: "var(--accent)", whiteSpace: "nowrap" }}>{amount}</div>
      <div style={{ fontSize: 12, fontWeight: 800, color, textAlign: "center" }}>{percent.toFixed(1)}%</div>
    </div>
  );
}

/** Une carte par instrument : titre, donut à gauche, « Décaissé » / « Planifié » à droite. */
function InstrumentCard({ title, color, icon: Icon, percent, dec, plan, labels, eur }: any) {
  const c = getProgressColor(percent);
  return (
    <div className="sc-card" style={{ borderTop: `3px solid ${color}` }}>
      <div style={{ ...styles.instHead, color }}>
        <Icon size={16} color={color} style={{ flexShrink: 0 }} />
        <span>{title}</span>
      </div>

      <div className="bi-body">
        <Ring percent={percent} color={c} size={104} inner={29} outer={47} font={16} />
        <div className="bi-info">
          <div className="bi-line">
            <div className="bi-label">{labels.disbursed}</div>
            <div className="bi-val" style={{ color }}>{eur(dec)}</div>
          </div>
          <div className="bi-line">
            <div className="bi-label">{labels.planned}</div>
            <div className="bi-val">{eur(plan)}</div>
          </div>
        </div>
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
  const eur = (v: number) => `${nf.format(v)} €`;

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

  // Dates « Dernière mise à jour » de l'onglet CL-Dépenses (instrument)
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

  const handleReset = () => { setAnnee(2026); setMois("Tous"); };

  const annees = useMemo(() => Array.from(new Set(data.map((d) => d.Année))).sort((a, b) => a - b), [data]);
  const moisListe = useMemo(() => ordreMois.filter((m) => data.some((d) => d.Mois === m)), [data]);

  /* ----- Décaissement du programme ----- */
  const dec = useMemo(() => calculerDecaissement(baseDec, annee, mois), [baseDec, annee, mois]);
  const decaissementCumule = dec.cumulTotal;
  const tauxDecaissement = (decaissementCumule / budgetTotalProjet) * 100;

  /* ----- Carte « par instrument » (tableau) ----- */
  const infosInstruments: Record<string, { icon: any; title: string; color: string }> = {
    "Experts": { icon: User, title: t.instExperts, color: "#2563eb" },
    "Frais de mission": { icon: Plane, title: t.instMission, color: "#f97316" },
    "Contrats": { icon: FileText, title: t.instContrats, color: "#7c3aed" },
    "Achats par le projet": { icon: ShoppingCart, title: t.instAchats, color: "#16a34a" },
    "Construction (LP 005)": { icon: HardHat, title: t.instConstruction, color: "#b45309" },
    "Financements": { icon: Landmark, title: t.instFinancements, color: "#0891b2" },
    "Charges de fonctionnement et divers": { icon: Cog, title: t.instCharges, color: "#64748b" },
    "Frais généraux + TVA GER": { icon: Receipt, title: t.instFraisGeneraux, color: "#db2777" },
  };
  const instruments = dec.instruments.map((i) => ({
    ...(infosInstruments[i.cle] ?? { icon: Coins, title: i.cle, color: "#64748b" }),
    amount: i.montant,
    percent: i.pct,
  }));

  /* ----- Graphique annuel ----- */
  const yearlyData = dec.parAnnee.map((a) => ({
    year: String(a.annee),
    value: a.valeur / 1_000_000,
    percent: a.pct.toFixed(1),
  }));
  const maxYear = Math.max(0, ...yearlyData.map((d) => d.value));

  /* ----- Planification annuelle : toujours la valeur « Tous » (toutes unités de coordination) ----- */
  const lignesTous = useMemo(
    () => data.filter((d) => d.Année === annee && d.UC === "Tous"),
    [data, annee]
  );
  // Budget planifié de l'année (identique tous les mois : on prend le maximum)
  const planAnnuel = (champ: string) => lignesTous.reduce((m, d) => Math.max(m, n(d[champ])), 0);

  /* ----- Décaissé : somme mensuelle de CL-Dépenses, de janvier au mois choisi ----- */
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

  // Colonnes présentes dans la base de coûts : les cartes « optionnelles » ne s'affichent que si leurs colonnes existent
  const colonnes = useMemo(() => new Set(data.length ? Object.keys(data[0]) : []), [data]);

  const definitions: {
    title: string; icon: any; dep: string; pa: string[]; color: string; optionnel?: boolean;
  }[] = [
    { title: t.financements, icon: Handshake, dep: "financements", pa: ["PAF (EUR)"], color: "#2563eb" },
    { title: t.achats, icon: FaShoppingCart, dep: "achatsparleprojet", pa: ["PAA (EUR)"], color: "#16a34a" },
    { title: t.contrats, icon: FaFileContract, dep: "contrats", pa: ["PAC (EUR)"], color: "#f59e0b" },
    // Missions internes + partenaires regroupées en une seule carte
    { title: t.missions, icon: Plane, dep: "fraisdemission", pa: ["PAMI (EUR)", "PAMP (EUR)"], color: "#f97316" },
    // ↓ cartes optionnelles : masquées tant que les colonnes de planification n'existent pas
    { title: t.instExperts, icon: User, dep: "experts", pa: ["PAE (EUR)"], color: "#2563eb", optionnel: true },
    { title: t.instConstruction, icon: HardHat, dep: "construction", pa: ["PACO (EUR)"], color: "#b45309", optionnel: true },
    { title: t.instFraisGeneraux, icon: Receipt, dep: "fraisgeneraux", pa: ["PAFG (EUR)"], color: "#db2777", optionnel: true },
  ];

  const cartesInstruments = definitions
    .filter(({ pa, optionnel }) => !optionnel || pa.every((c) => colonnes.has(c)))
    .map(({ title, icon, dep, pa, color }) => {
      const decaisse = depenseCumulee(lignesDep, annee, mois, dep) ?? 0;
      const plan = pa.reduce((s, c) => s + planAnnuel(c), 0);
      return { title, icon, color, dec: decaisse, plan, percent: plan > 0 ? clampPct((decaisse / plan) * 100) : 0 };
    });

  const rateLabels = { disbursed: t.disbursed, planned: t.planned };
  const totalInstrPct = budgetTotalProjet > 0 ? (dec.totalInstruments / budgetTotalProjet) * 100 : 0;

  return (
    <div className="sc-page">
      <style>{RESPONSIVE_CSS}</style>
      <div className="sc-zoom">
        {/* ============ BANDE BLEUE : titre + filtres + date + actions ============ */}
        <div className="sc-header">
          <div style={styles.headerLeft}>
            <div style={styles.logoWrap}><IconeSuiviCouts size={44} /></div>
            <div>
              <div style={styles.title}>{t.title}</div>
              <div style={styles.subtitle}>{t.subtitle}</div>
            </div>
          </div>

          <div className="sc-hright">
            <div className="sc-hfilter">
              <CalendarDays size={20} style={{ flexShrink: 0 }} aria-hidden="true" />
              <div>
                <label htmlFor="bp-annee" className="sc-hlabel">{t.year}</label>
                <select id="bp-annee" className="sc-hselect" value={annee}
                  onChange={(e) => setAnnee(Number(e.target.value))}>
                  {annees.map((a) => <option key={a} value={a}>{a}</option>)}
                </select>
              </div>
            </div>

            <div className="sc-hfilter">
              <CalendarDays size={20} style={{ flexShrink: 0 }} aria-hidden="true" />
              <div>
                <label htmlFor="bp-mois" className="sc-hlabel">{t.month}</label>
                <select id="bp-mois" className="sc-hselect" value={mois}
                  onChange={(e) => setMois(e.target.value)}>
                  <option value="Tous">{t.all}</option>
                  {moisListe.map((m) => <option key={m} value={m}>{t.months[m] || m}</option>)}
                </select>
              </div>
            </div>

            <div className="sc-hdate">
              <CalendarDays size={20} style={{ flexShrink: 0 }} aria-hidden="true" />
              <div>
                <div style={styles.dateLabel}>{t.updated}</div>
                <div style={styles.dateValue}>{dateAffichee}</div>
              </div>
            </div>

            <div className="sc-hactions">
              <button type="button" className="sc-hbtn sc-hbtn-primary" onClick={() => setShowLogin(true)}>
                <RefreshCw size={13} />{t.update}
              </button>
              <button type="button" className="sc-hbtn sc-hbtn-ghost" onClick={handleReset}>
                <RotateCcw size={13} />{t.reset}
              </button>
            </div>
          </div>
        </div>

        {/* ============ LIGNE DU HAUT ============ */}
        <div className="sc-top">
          {/* Évolution annuelle (programme) */}
          <div className="sc-card">
            <div style={styles.cardHeader}>
              <span>{t.annual}</span>
              <Info size={18} aria-hidden="true" style={{ flexShrink: 0 }} />
            </div>

            <div className="sc-kpirow">
              <div style={styles.kpiTile}>
                <div style={styles.kpiIconWrap}><GiPayMoney size={26} color="#2563eb" /></div>
                <div style={styles.kpiContent}>
                  <div style={styles.kpiTopLabel}>{t.cumulative}</div>
                  <div style={styles.kpiMainValue}>{eur(decaissementCumule)}</div>
                  <div style={styles.kpiDivider} />
                  <div style={styles.kpiSubLabel}>{t.totalBudget}</div>
                  <div style={styles.kpiSubValue}>{eur(budgetTotalProjet)}</div>
                </div>
              </div>

              <div style={{ textAlign: "center", margin: "0 auto" }}>
                <div style={styles.kpiLabel}>{t.disbursementRate}</div>
                <Ring percent={tauxDecaissement} color={getProgressColor(tauxDecaissement)} size={100} inner={27} outer={50} font={18} />
              </div>
            </div>

            <div style={styles.chartTitle}>{t.annualEvolution}</div>
            <div style={styles.chartUnit}>{t.millionsEuro}</div>

            <ResponsiveContainer width="100%" height={170}>
              <BarChart data={yearlyData} margin={{ top: 30, right: 16, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                <XAxis
                  dataKey="year"
                  tick={{ fontSize: 11, fill: "var(--text-2)", fontWeight: 700 }}
                  axisLine={{ stroke: "var(--text-2)", strokeWidth: 2 }}
                  tickLine={{ stroke: "var(--text-2)", strokeWidth: 1.5 }}
                />
                <YAxis
                  width={42}
                  domain={[0, "auto"]}
                  tickFormatter={(v) => (v === 0 ? "0" : `${v}M`)}
                  tick={{ fontSize: 11, fill: "var(--text-2)", fontWeight: 700 }}
                  axisLine={{ stroke: "var(--text-2)", strokeWidth: 2 }}
                  tickLine={{ stroke: "var(--text-2)", strokeWidth: 1.5 }}
                />
                <Bar dataKey="value" radius={[3, 3, 0, 0]} barSize={22}>
                  {yearlyData.map((entry, index) => (
                    <Cell key={index} fill={entry.value === maxYear ? "#2563eb" : "#94a3b8"} />
                  ))}
                  <LabelList
                    position="top"
                    content={(props: any) => {
                      const { x, y, width, value, index } = props;
                      return (
                        <g>
                          <text x={x + width / 2} y={y - 16} textAnchor="middle" fill="#2563eb" fontSize="10" fontWeight="700">
                            {(Number(value) || 0).toFixed(2)}M
                          </text>
                          <text x={x + width / 2} y={y - 3} textAnchor="middle" fill="#94a3b8" fontSize="9" fontWeight="700">
                            {yearlyData[index]?.percent ?? 0}%
                          </text>
                        </g>
                      );
                    }}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Par instrument */}
          <div className="sc-card">
            <div style={styles.cardHeader}>
              <span>{t.byInstrument}</span>
              <span style={styles.sourceDate}>{t.lastUpdateOn} {dateInstruments}</span>
            </div>

            <div className="sc-cols" style={styles.tableHeader}>
              <span>{t.instrument}</span>
              <span>{t.disbursed}</span>
              <span>{t.allocatedShare}</span>
            </div>

            <div style={{ flex: 1, maxHeight: 340, overflowY: "auto", overflowX: "hidden" }}>
              {instruments.map((item, i) => (
                <TableRow key={i} index={i} icon={item.icon} color={item.color} title={item.title}
                  amount={eur(item.amount)} percent={Number(item.percent) || 0} />
              ))}
            </div>

            <TotalRow label={t.total} amount={eur(dec.totalInstruments)} percent={totalInstrPct}
              color={getProgressColor(totalInstrPct)} />
          </div>
        </div>

        {/* ============ TAUX D'AVANCEMENT PAR INSTRUMENT : une carte par instrument ============ */}
        <div style={styles.sectionTitle}>{t.progressInstrument}</div>
        <div className="sc-inst">
          {cartesInstruments.map((item, i) => (
            <InstrumentCard key={i} {...item} labels={rateLabels} eur={eur} />
          ))}
        </div>

        {/* ============ LÉGENDE ============ */}
        <div className="sc-footer">
          <div className="sc-footer-head" style={styles.footerHeader}>{t.legend}</div>

          <div style={styles.footerLegend}>
            {[["#ef4444", "0 – 25%"], ["#f59e0b", "25 – 50%"], ["#22c55e", "50 – 75%"], ["#2563eb", "75 – 100%"]].map(([c, label]) => (
              <div key={label} style={styles.legendItem}>
                <span style={{ ...styles.dot, background: c }} />
                {label}
              </div>
            ))}
          </div>

          <div style={styles.footerInfo}>
            <Info size={16} color="#16a34a" style={{ flexShrink: 0 }} aria-hidden="true" />
            <span>{t.info}</span>
          </div>

          <div style={styles.footerCTA}>
            <div style={styles.ctaIcon}><FileText size={18} color="#16a34a" /></div>
            <div style={{ flex: 1, minWidth: 120 }}>
              <div style={{ fontWeight: 900, fontSize: 11 }}>{t.access}</div>
              <div style={{ fontSize: 10, opacity: 0.8 }}>{t.accessDesc}</div>
            </div>
            <button type="button" style={styles.ctaButton}>{t.accessBtn}</button>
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

/* ================= STYLES (la mise en page est dans RESPONSIVE_CSS) =================
   Couleurs : variables du thème (var(--surface), var(--text)…) définies dans theme.css. */

const styles: Record<string, React.CSSProperties> = {
  headerLeft: { display: "flex", alignItems: "center", gap: 12, minWidth: 0 },
  logoWrap: { width: 52, height: 52, borderRadius: 14, background: "#fff", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 },
  title: { fontSize: "clamp(15px, 1.2vw + 9px, 22px)", fontWeight: 900, letterSpacing: -0.4, overflowWrap: "anywhere" },
  subtitle: { marginTop: 4, opacity: 0.9, fontWeight: 500, fontSize: 13 },
  dateLabel: { fontSize: 11, opacity: 0.85 },
  dateValue: { fontSize: 12, fontWeight: 700, whiteSpace: "nowrap" },

  /* cartes */
  cardHeader: {
    background: "linear-gradient(90deg,#0a4cb3,#1d4ed8)", color: "#fff", padding: "8px 12px", fontWeight: 900,
    fontSize: 10, lineHeight: 1.25, letterSpacing: 0.2, display: "flex", alignItems: "center",
    justifyContent: "space-between", gap: 8, minHeight: 34,
  },
  /* date « Dernière mise à jour » affichée à droite de l'en-tête de carte */
  sourceDate: { fontSize: 9, fontWeight: 600, whiteSpace: "nowrap", opacity: 0.92, flexShrink: 0 },

  kpiTile: { display: "flex", alignItems: "center", gap: 10, flex: "1 1 220px", minWidth: 0, padding: "6px 0 6px 6px" },
  kpiIconWrap: { width: 44, height: 44, borderRadius: 12, background: "var(--blue-soft)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 },
  kpiContent: { display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 2, textAlign: "left", minWidth: 0 },
  kpiTopLabel: { fontSize: 11, fontWeight: 700, color: "var(--accent)", letterSpacing: 0.5, textTransform: "uppercase" },
  kpiMainValue: { fontSize: "clamp(16px, 1vw + 10px, 20px)", fontWeight: 800, color: "var(--accent)", lineHeight: 1.1 },
  kpiDivider: { height: 1, background: "var(--border)", margin: "6px 0", width: "100%" },
  kpiSubLabel: { fontSize: 10, color: "var(--text-3)", fontWeight: 600, letterSpacing: 0.3, textTransform: "uppercase" },
  kpiSubValue: { fontSize: 13, fontWeight: 800, color: "var(--text)", marginTop: 2 },
  kpiLabel: { fontSize: 11, fontWeight: 800, color: "var(--accent)", marginBottom: 6, textTransform: "uppercase", letterSpacing: 0.4 },

  chartTitle: { textAlign: "center", color: "var(--accent)", fontWeight: 900, fontSize: 10, marginBottom: 5, letterSpacing: 0.5, padding: "0 8px" },
  chartUnit: { color: "var(--text-3)", fontSize: 10, fontWeight: 800, marginBottom: 4, marginLeft: 18 },

  /* tableau */
  tableHeader: {
    padding: "9px 12px", fontSize: 10, fontWeight: 800, color: "var(--text-2)", background: "var(--surface-2)",
    borderBottom: "2px solid var(--border)", textTransform: "uppercase", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
  },
  row: { minHeight: 42, padding: "4px 12px", borderBottom: "1px solid var(--border-soft)" },
  totalRow: { padding: "8px 12px", borderTop: "1px solid var(--text-3)", marginTop: "auto" },
  cellFlex: { display: "flex", alignItems: "center", gap: 8, minWidth: 0 },
  rowTitle: {
    fontSize: 11, fontWeight: 600, color: "var(--text)", lineHeight: 1.15, display: "-webkit-box",
    WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden", wordBreak: "break-word",
  },
  amount: { fontSize: 11, fontWeight: 700, whiteSpace: "nowrap" },
  progressCell: { display: "flex", alignItems: "center", gap: 4, minWidth: 0 },
  percentLeft: { fontSize: 10, fontWeight: 700, textAlign: "right", minWidth: 36 },
  progress: { flex: 1, minWidth: 20, height: 8, background: "var(--track)", borderRadius: 999, overflow: "hidden" },
  progressFill: { height: "100%", borderRadius: 999, transition: "width 1s ease-in-out" },

  /* cartes d'instrument */
  sectionTitle: { fontSize: 11, fontWeight: 900, color: "#16a34a", letterSpacing: 0.4, padding: "4px 4px 0" },
  instHead: {
    display: "flex", alignItems: "center", gap: 8, padding: "10px 14px 0", fontSize: 11, fontWeight: 900,
    letterSpacing: 0.3, lineHeight: 1.2,
  },

  /* légende */
  footerHeader: { fontSize: 11, fontWeight: 800, color: "var(--accent)", letterSpacing: 0.4 },
  footerLegend: { display: "flex", gap: 14, flexWrap: "wrap", alignItems: "center", fontSize: 11, fontWeight: 700, color: "var(--text-2)" },
  legendItem: { display: "flex", alignItems: "center", gap: 6 },
  dot: { width: 12, height: 12, borderRadius: 999, display: "inline-block", flexShrink: 0 },
  footerInfo: { display: "flex", alignItems: "center", gap: 8, fontSize: 11, color: "var(--text-2)", fontWeight: 600 },
  footerCTA: {
    display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8,
    background: "var(--green-soft)", padding: "6px 10px", borderRadius: 8, border: "1px solid var(--border)",
  },
  ctaIcon: { width: 32, height: 32, borderRadius: 8, background: "var(--green-soft)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 },
  ctaButton: { background: "#16a34a", color: "#fff", border: "none", borderRadius: 8, padding: "7px 12px", fontSize: 11, fontWeight: 800, cursor: "pointer", whiteSpace: "nowrap" },
};
