/**
 * EducationIndicateurs.tsx — indicateurs d'éducation de l'Annuaire statistique MEN 2025-2026.
 * v5 :
 *  - au niveau du CISCO, chaque indicateur a sa barre (valeur, national, étendue entre CISCO, rang),
 *    et les deux cartes sont côte à côte ;
 *  - niveau « Ensemble » (préscolaire + primaire + collège + lycée) au niveau de la DREN ;
 *  - export PDF par une fenêtre d'impression cachée : l'onglet principal ne change pas ; colonne « Rang » retirée.
 */
import { useEffect, useMemo, useState } from "react";
import {
  INDICATEURS, ANNUAIRE_META, trouverDren, lireIndicateur, chiffresCles, partPrive, partFilles,
  lectureParite, effectifFaible,
  type Niv, type Secteur, type Milieu, type Position, type Indicateur, type LectureParite, type Lecture,
} from "./educationAnnuaire";
import { lireEnsemble, chiffresEnsemble, partPriveEnsemble } from "./educationEnsemble";
import { chargerEducation, ecolesDansZone, type Ecole, type CategorieEdu } from "../lib/education";
import { useCisco, type IndicateursCisco, type StatCisco } from "../lib/educationCisco";

const FR = {
  titre: "Éducation : indicateurs de l'annuaire scolaire",
  sousTitre: "Année scolaire 2025-2026 · Source : Ministère de l'Éducation nationale",
  chargement: "Chargement…",
  niveauDonnee: "Niveau des données : DREN {dren} (région scolaire).",
  niveauDonneeAmont: "Les indicateurs ci-dessous sont publiés par CISCO (district) et par DREN {dren}.",
  cisco: "CISCO : {nom}",
  ciscoTotal: "établissements",
  ciscoAucun: "Aucun établissement enregistré dans ce CISCO.",
  ciscoNote: "Indicateurs calculés à partir de l'annuaire, au niveau du CISCO, secteurs public et privé additionnés.",
  ciscoIndic: "Au niveau du CISCO",
  ciscoIntrouvable: "Aucune donnée de l'annuaire pour ce district.",
  ciscoEns: "Non publié au niveau du CISCO pour l'ensemble des niveaux : les effectifs du lycée ne sont pas encore extraits.",
  nonPublie: "Non publié au niveau du CISCO",
  drenIndic: "Au niveau de la DREN {dren} (comparaison)",
  cats: { universite: "Universités", lycee: "Lycées", college: "Collèges", primaire: "Écoles primaires", autre: "Autres" },
  nonDispo: "L'annuaire ne contient pas de données pour la région « {region} ». Vérifiez que son nom correspond à une DREN (23 DREN publiées).",
  choisir: "Sélectionnez une région pour afficher les indicateurs d'éducation.",
  niveaux: { pre: "Préscolaire", pri: "Primaire", col: "Collège", lyc: "Lycée", ens: "Ensemble" },
  secteurs: { public_prive: "Public + privé", public: "Public", prive: "Privé" },
  milieux: { total: "Ensemble", rural: "Rural", urbain: "Urbain" },
  kpi: { eff: "Élèves", ens: "Enseignants", etab: "Établissements", salles: "Salles de classe" },
  partPrive: "Part du privé dans les effectifs : {p} %",
  partFilles: "Filles : {p} % des élèves",
  handicapN: "{n} élèves en situation de handicap déclarés",
  faible: "Effectif faible : à interpréter avec prudence.",
  aucune: "Aucune donnée pour cette combinaison.",
  vide: "Pas de valeur",
  totalSeulement: "Publié seulement pour « Ensemble » (rural + urbain).",
  national: "National",
  rang: "Rang {r} sur {n}",
  position: { favorable: "Plus favorable", intermediaire: "Intermédiaire", defavorable: "Moins favorable", neutre: "Contexte" },
  parite: { parite: "Parité", filles: "Disparité au détriment des filles", garcons: "Disparité au détriment des garçons" },
  vsNat: { plus: "{p} % au-dessus du national", moins: "{p} % en dessous du national", egal: "Proche du national" },
  etendue: "Étendue entre DREN : {a} – {b}",
  etendueCisco: "Étendue entre CISCO : {a} – {b}",
  exporter: "Exporter (PDF)",
  pdf: {
    titre: "Indicateurs d'éducation",
    zone: "Zone",
    secteur: "Secteur",
    milieu: "Milieu",
    niveau: "Niveau",
    colInd: "Indicateur",
    colVal: "Valeur",
    colNat: "National",
    colPos: "Position",
    cisco: "Au niveau du CISCO",
    sources: "Sources et méthode",
    imprime: "Imprimé le",
    nonPubl: "Non publié",
  },
  ind: {
    ptr: { nom: "Élèves par enseignant", unite: "élèves / enseignant", def: "Nombre moyen d'élèves pour un enseignant. Plus il est bas, plus l'encadrement est favorable.", f: "Effectifs ÷ personnel enseignant" },
    classe: { nom: "Élèves par salle de classe", unite: "élèves / salle", def: "Nombre moyen d'élèves pour une salle de classe. Plus il est bas, moins les classes sont chargées.", f: "Effectifs ÷ salles de classe" },
    places: { nom: "Places assises pour 100 élèves", unite: "places / 100 élèves", def: "Au-dessous de 100, des élèves n'ont pas de place assise. Plus c'est haut, mieux c'est.", f: "Places assises ÷ effectifs × 100" },
    redoublement: { nom: "Part de redoublants", unite: "% des élèves", def: "Part des élèves qui redoublent leur classe. Plus elle est basse, mieux c'est.", f: "Redoublants ÷ effectifs × 100" },
    bac: { nom: "Réussite au baccalauréat 2025", unite: "% des inscrits", def: "Part des candidats inscrits au BACC (session 2025) qui ont été admis.", f: "Admis ÷ inscrits au BACC × 100" },
    parite: { nom: "Parité filles / garçons", unite: "filles pour 1 garçon", def: "Nombre de filles pour un garçon dans les effectifs. Entre 0,97 et 1,03, on parle de parité (convention UNESCO).", f: "Filles ÷ garçons" },
    handicap: { nom: "Élèves en situation de handicap", unite: "% des élèves", def: "Part des élèves identifiés comme étant en situation de handicap. Une valeur basse peut refléter un repérage insuffisant plutôt qu'une absence de besoins : elle n'est pas classée.", f: "Élèves en situation de handicap ÷ effectifs × 100" },
    taille: { nom: "Élèves par établissement", unite: "élèves / établissement", def: "Taille moyenne d'un établissement. Information de contexte, sans jugement.", f: "Effectifs ÷ établissements fonctionnels" },
  },
  methode: "Méthode, définitions et limites",
  limites: [
    "Données administratives déclarées par les établissements. Les indicateurs par CISCO proviennent des tableaux de l'annuaire par CISCO ; ceux par DREN sont des agrégats régionaux, qui peuvent masquer de grands écarts entre districts.",
    "Il s'agit de ratios de moyens (encadrement, locaux, mobilier), de résultats et de parité, pas de taux de scolarisation : l'annuaire ne donne pas la population en âge scolaire.",
    "Le rang compare les DREN (ou les CISCO) entre elles pour le même secteur et le même milieu. Le premier tiers est dit « plus favorable », le dernier « moins favorable ». Aucun seuil officiel n'est utilisé. Les indicateurs de contexte (taille, handicap) ne sont pas classés.",
    "La parité suit la convention UNESCO : un indice filles ÷ garçons entre 0,97 et 1,03 est considéré comme la parité.",
    "Une place assise n'est pas une capacité d'accueil mesurée : elle compte le mobilier déclaré, pas la taille des salles.",
    "« Ensemble » additionne les quatre niveaux (préscolaire, primaire, collège, lycée). Un indicateur n'est affiché que si les quatre niveaux le publient.",
    "« Ensemble » additionne rural et urbain. Pour un secteur ou un milieu peu présent, les petits effectifs rendent les ratios instables.",
  ],
  source: "Source : {s}. Tableaux par CISCO et par DREN : effectifs, personnel, salles, mobilier, élèves en situation de handicap.",
};
type Txt = typeof FR;

const EN: Txt = {
  titre: "Education: school yearbook indicators",
  sousTitre: "School year 2025-2026 · Source: Ministry of National Education",
  chargement: "Loading…",
  niveauDonnee: "Data level: DREN {dren} (school region).",
  niveauDonneeAmont: "The indicators below are published by CISCO (district) and by DREN {dren}.",
  cisco: "CISCO: {nom}",
  ciscoTotal: "schools",
  ciscoAucun: "No school recorded in this CISCO.",
  ciscoNote: "Indicators computed from the yearbook at CISCO level, public and private sectors combined.",
  ciscoIndic: "At CISCO level",
  ciscoIntrouvable: "No yearbook data for this district.",
  ciscoEns: "Not published at CISCO level for all levels: upper secondary enrolment is not extracted yet.",
  nonPublie: "Not published at CISCO level",
  drenIndic: "At DREN {dren} level (comparison)",
  cats: { universite: "Universities", lycee: "Upper secondary", college: "Lower secondary", primaire: "Primary schools", autre: "Others" },
  nonDispo: "The yearbook has no data for the region “{region}”. Check that its name matches one of the 23 published DRENs.",
  choisir: "Select a region to display education indicators.",
  niveaux: { pre: "Pre-primary", pri: "Primary", col: "Lower secondary", lyc: "Upper secondary", ens: "All levels" },
  secteurs: { public_prive: "Public + private", public: "Public", prive: "Private" },
  milieux: { total: "All", rural: "Rural", urbain: "Urban" },
  kpi: { eff: "Pupils", ens: "Teachers", etab: "Schools", salles: "Classrooms" },
  partPrive: "Private share of enrolment: {p} %",
  partFilles: "Girls: {p} % of pupils",
  handicapN: "{n} pupils with a disability reported",
  faible: "Small numbers: interpret with caution.",
  aucune: "No data for this combination.",
  vide: "No value",
  totalSeulement: "Published for “All” only (rural + urban).",
  national: "National",
  rang: "Rank {r} of {n}",
  position: { favorable: "More favourable", intermediaire: "Intermediate", defavorable: "Less favourable", neutre: "Context" },
  parite: { parite: "Parity", filles: "Disparity against girls", garcons: "Disparity against boys" },
  vsNat: { plus: "{p} % above national", moins: "{p} % below national", egal: "Close to national" },
  etendue: "Range across DRENs: {a} – {b}",
  etendueCisco: "Range across CISCOs: {a} – {b}",
  exporter: "Export (PDF)",
  pdf: {
    titre: "Education indicators",
    zone: "Area",
    secteur: "Sector",
    milieu: "Area type",
    niveau: "Level",
    colInd: "Indicator",
    colVal: "Value",
    colNat: "National",
    colPos: "Position",
    cisco: "At CISCO level",
    sources: "Sources and method",
    imprime: "Printed on",
    nonPubl: "Not published",
  },
  ind: {
    ptr: { nom: "Pupils per teacher", unite: "pupils / teacher", def: "Average number of pupils for one teacher. Lower means more favourable staffing.", f: "Enrolment ÷ teaching staff" },
    classe: { nom: "Pupils per classroom", unite: "pupils / room", def: "Average number of pupils per classroom. Lower means less crowded classes.", f: "Enrolment ÷ classrooms" },
    places: { nom: "Seats per 100 pupils", unite: "seats / 100 pupils", def: "Below 100, some pupils have no seat. Higher is better.", f: "Seats ÷ enrolment × 100" },
    redoublement: { nom: "Repeater share", unite: "% of pupils", def: "Share of pupils repeating their grade. Lower is better.", f: "Repeaters ÷ enrolment × 100" },
    bac: { nom: "Baccalaureate pass rate 2025", unite: "% of candidates", def: "Share of registered BACC candidates (2025 session) who passed.", f: "Passed ÷ registered × 100" },
    parite: { nom: "Girls / boys parity", unite: "girls per 1 boy", def: "Number of girls for one boy in enrolment. Between 0.97 and 1.03 is parity (UNESCO convention).", f: "Girls ÷ boys" },
    handicap: { nom: "Pupils with a disability", unite: "% of pupils", def: "Share of pupils identified as having a disability. A low value may reflect under-identification rather than low needs: it is not ranked.", f: "Pupils with a disability ÷ enrolment × 100" },
    taille: { nom: "Pupils per school", unite: "pupils / school", def: "Average school size. Context only, no judgement.", f: "Enrolment ÷ functioning schools" },
  },
  methode: "Method, definitions and limits",
  limites: [
    "Administrative data reported by schools. CISCO indicators come from the yearbook's CISCO tables; DREN indicators are regional aggregates, which can hide large gaps between districts.",
    "These are ratios of resources (staffing, rooms, furniture), results and parity, not enrolment rates: the yearbook gives no school-age population.",
    "The rank compares DRENs (or CISCOs) with each other for the same sector and area. The top third is “more favourable”, the bottom third “less favourable”. No official threshold is used. Context indicators (size, disability) are not ranked.",
    "Parity follows the UNESCO convention: a girls ÷ boys index between 0.97 and 1.03 is considered parity.",
    "A seat is not a measured capacity: it counts declared furniture, not room size.",
    "“All levels” adds pre-primary, primary, lower and upper secondary. An indicator is shown only if all four levels publish it.",
    "“All” adds rural and urban. For a sector or area with few pupils, small numbers make ratios unstable.",
  ],
  source: "Source: {s}. Tables by CISCO and by DREN: staffing, rooms, furniture, pupils with a disability.",
};

const TEXTES: Record<string, Txt> = { fr: FR, en: EN };
// Malgache : ajoutez ici TEXTES.mg = { ... } sur le modèle de FR. En attendant, le français s'affiche.
const LOCALES: Record<string, string> = { fr: "fr-FR", en: "en-GB", mg: "fr-FR" };

const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ""));

const COUL: Record<Position, string> = { favorable: "#2f7d4f", intermediaire: "#c58a1b", defavorable: "#b23a2e", neutre: "#5b6770" };
const COUL_PARITE: Record<LectureParite, string> = { parite: "#2f7d4f", filles: "#b23a2e", garcons: "#c58a1b" };

const CATS_CISCO: CategorieEdu[] = ["universite", "lycee", "college", "primaire", "autre"];

type NivAff = Niv | "ens";
// Au niveau du CISCO, seuls ces deux indicateurs sont publiés (pas d'élèves par salle).
type IdCisco = "ptr" | "places";
const ORDRE_CISCO: IdCisco[] = ["ptr", "places"];

const echappe = (s: unknown) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" } as Record<string, string>)[c]);

export default function EducationIndicateurs({
  region, district, commune, niveauZone, lang,
}: {
  region: string | null;
  district?: string | null;
  commune?: string | null;
  niveauZone: "ADM1" | "ADM2" | "ADM3" | "parcelle" | null;
  lang: string;
}) {
  const t = TEXTES[lang] ?? FR;
  const loc = LOCALES[lang] ?? "fr-FR";
  const N = (n: number, d = 0) => n.toLocaleString(loc, { minimumFractionDigits: d, maximumFractionDigits: d });

  const [niv, setNiv] = useState<NivAff>("pri");
  const [sec, setSec] = useState<Secteur>("public_prive");
  const [mil, setMil] = useState<Milieu>("total");
  const [ecoles, setEcoles] = useState<Ecole[] | null>(null);

  // Tous les hooks sont appelés avant les retours conditionnels.
  useEffect(() => {
    chargerEducation().then(setEcoles).catch(() => setEcoles([]));
  }, []);

  const dren = useMemo(() => trouverDren(region), [region]);
  const inds = useMemo(
    () => (niv === "ens"
      ? INDICATEURS.filter((i) => i.niveaux.length === 4)
      : INDICATEURS.filter((i) => i.niveaux.includes(niv))),
    [niv],
  );

  // Établissements du CISCO (district) choisi
  const etabZone = useMemo(() => {
    if (!ecoles || !region || !district) return null;
    return ecolesDansZone(ecoles, { region, district, commune: commune ?? null } as any);
  }, [ecoles, region, district, commune]);

  // Indicateurs et positions au niveau du CISCO (niveau null pour « Ensemble » : rien n'est calculé)
  const secCisco = sec === "public" ? "pub" : sec === "prive" ? "priv" : "public_prive";
  const cisco = useCisco(district ?? null, niv === "ens" ? null : niv, secCisco);

  if (!region) return <p className="at-note">{t.choisir}</p>;
  if (!dren) return <p className="at-alert" role="alert">{fill(t.nonDispo, { region })}</p>;
  const d: string = dren;

  const lectureDe = (ind: Indicateur): Lecture =>
    niv === "ens" ? lireEnsemble(ind, sec, d, mil) : lireIndicateur(ind, sec, d, mil, niv);
  const cles = niv === "ens" ? chiffresEnsemble(sec, d, mil) : chiffresCles(sec, d, mil, niv);
  const pp = sec === "public_prive" ? (niv === "ens" ? partPriveEnsemble(d, mil) : partPrive(d, mil, niv)) : null;
  const pf = cles ? partFilles(cles.eff, cles.filles) : null;
  const faible = niv === "ens" ? false : effectifFaible(sec, d, mil, niv);

  const compte = (cat: CategorieEdu) => (etabZone ? etabZone.filter((e) => e.categorie === cat).length : 0);

  const valeurCisco = (id: IdCisco): number | null =>
    !cisco.ind ? null : id === "ptr" ? cisco.ind.ptr : cisco.ind.places100;
  const statCisco = (id: IdCisco): StatCisco | null => (cisco.stats ? cisco.stats[id] : null);

  /** Ouvre la fenêtre d'impression dans un cadre caché : l'onglet principal ne change pas. */
  const exporterPdf = () => {
    const p = t.pdf;
    const zone = [district, commune].filter(Boolean).join(" › ") || d;
    const lignesDren = inds.map((ind) => {
      const r = lectureDe(ind);
      const v = r.valeur == null ? "—" : N(r.valeur, ind.decimales) + (ind.pourcent ? " %" : "");
      const nat = r.national == null ? "—" : N(r.national, ind.decimales) + (ind.pourcent ? " %" : "");
      const pos = ind.special === "parite" && r.valeur != null ? t.parite[lectureParite(r.valeur)] : t.position[r.position];
      return `<tr><td>${echappe(t.ind[ind.id].nom)}<small>${echappe(t.ind[ind.id].unite)}</small></td>` +
        `<td class="n">${echappe(v)}</td><td class="n">${echappe(nat)}</td>` +
        `<td>${echappe(pos)}</td></tr>`;
    }).join("");

    const lignesCisco = district
      ? ORDRE_CISCO.map((id) => {
          const v = valeurCisco(id);
          const dec = id === "places" ? 0 : 1;
          return `<tr><td>${echappe(t.ind[id].nom)}<small>${echappe(t.ind[id].unite)}</small></td>` +
            `<td class="n">${v == null ? echappe(p.nonPubl) : echappe(N(v, dec))}</td></tr>`;
        }).join("")
      : "";

    const html = `<!doctype html><html lang="${echappe(lang)}"><head><meta charset="utf-8">
<title>${echappe(p.titre)} — ${echappe(zone)}</title>
<style>
  @page { size: A4; margin: 14mm; }
  body { font: 12.5px/1.45 system-ui, -apple-system, "Segoe UI", sans-serif; color: #1c2822; margin: 0; }
  h1 { font-size: 19px; margin: 0 0 2px; }
  h2 { font-size: 13px; margin: 16px 0 6px; color: #1f6f50; }
  .meta { color: #555; font-size: 11.5px; margin: 0 0 10px; }
  table { width: 100%; border-collapse: collapse; }
  th, td { border-bottom: 1px solid #d9d6cc; padding: 5px 6px; text-align: left; vertical-align: top; }
  th { background: #f3f1ea; font-size: 11.5px; }
  td small { display: block; color: #6b7770; font-size: 10.5px; }
  td.n { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .note { font-size: 10.5px; color: #555; margin-top: 8px; }
  ul { padding-left: 16px; font-size: 10.5px; color: #444; }
  li { margin: 3px 0; }
</style></head><body>
<h1>${echappe(p.titre)}</h1>
<p class="meta">${echappe(t.sousTitre)}</p>
<p class="meta"><b>${echappe(p.zone)} :</b> ${echappe(zone)} · <b>${echappe(p.secteur)} :</b> ${echappe(t.secteurs[sec])} · <b>${echappe(p.milieu)} :</b> ${echappe(t.milieux[mil])} · <b>${echappe(p.niveau)} :</b> ${echappe(t.niveaux[niv])}</p>
${district ? `<h2>${echappe(p.cisco)}</h2><table><thead><tr><th>${echappe(p.colInd)}</th><th class="n">${echappe(p.colVal)}</th></tr></thead><tbody>${lignesCisco}</tbody></table>` : ""}
<h2>${echappe(fill(t.drenIndic, { dren: d }))}</h2>
<table><thead><tr><th>${echappe(p.colInd)}</th><th class="n">${echappe(p.colVal)}</th><th class="n">${echappe(p.colNat)}</th><th>${echappe(p.colPos)}</th></tr></thead><tbody>${lignesDren}</tbody></table>
<h2>${echappe(p.sources)}</h2>
<ul>${t.limites.map((l) => `<li>${echappe(l)}</li>`).join("")}</ul>
<p class="note">${echappe(fill(t.source, { s: ANNUAIRE_META.source }))}</p>
<p class="note">${echappe(p.imprime)} ${echappe(new Date().toLocaleDateString(loc))}</p>
</body></html>`;

    const ifr = document.createElement("iframe");
    ifr.setAttribute("aria-hidden", "true");
    ifr.style.cssText = "position:fixed;right:0;bottom:0;width:1px;height:1px;border:0;opacity:0;pointer-events:none;";
    document.body.appendChild(ifr);
    const w = ifr.contentWindow;
    const doc = w?.document;
    if (!w || !doc) { ifr.remove(); return; }
    doc.open();
    doc.write(html);
    doc.close();
    w.onafterprint = () => { setTimeout(() => ifr.remove(), 500); };
    setTimeout(() => { w.focus(); w.print(); }, 200);
  };

  const segment = <T extends string>(valeur: T, set: (v: T) => void, options: Record<T, string>, aria: string) => (
    <div className="ed-seg" role="group" aria-label={aria}>
      {(Object.keys(options) as T[]).map((k) => (
        <button key={k} type="button" aria-pressed={valeur === k} onClick={() => set(k)}>{options[k]}</button>
      ))}
    </div>
  );

  const blocCisco = district ? (
    <div className="ed-cisco">
      <div className="ed-cisco-titre">
        {fill(t.cisco, { nom: district })}{commune ? ` · ${commune}` : ""}
      </div>
      {etabZone == null ? (
        <p className="at-note">{t.chargement}</p>
      ) : etabZone.length === 0 ? (
        <p className="at-note">{t.ciscoAucun}</p>
      ) : (
        <div className="ed-cisco-counts">
          <span><b>{N(etabZone.length)}</b> {t.ciscoTotal}</span>
          {CATS_CISCO.filter((c) => compte(c) > 0).map((c) => (
            <span key={c}><b>{N(compte(c))}</b> {t.cats[c]}</span>
          ))}
        </div>
      )}
      <p className="at-note">{t.ciscoNote}</p>
    </div>
  ) : null;

  const blocIndCisco = district ? (
    <div className="ed-cisco-ind">
      <div className="ed-sous-titre">{t.ciscoIndic}</div>
      {niv === "ens" ? (
        <p className="at-note">{t.ciscoEns}</p>
      ) : cisco.busy ? (
        <p className="at-note">{t.chargement}</p>
      ) : !cisco.ind ? (
        <p className="at-note">{t.ciscoIntrouvable}</p>
      ) : (
        <ul className="ed-list ed-list-cisco">
          {ORDRE_CISCO.map((id) => (
            <CarteCisco
              key={id}
              id={id}
              ind={cisco.ind as IndicateursCisco}
              stat={statCisco(id)}
              t={t}
              N={N}
            />
          ))}
        </ul>
      )}
    </div>
  ) : null;

  return (
    <section className="at-card ed" aria-label={t.titre}>
      <style>{CSS}</style>
      <h3 className="ed-h">{t.titre}</h3>
      <p className="at-sub">{t.sousTitre}</p>
      <p className="at-note ed-lvl">
        {niveauZone === "ADM1" ? fill(t.niveauDonnee, { dren: d }) : fill(t.niveauDonneeAmont, { dren: d })}
      </p>

      {blocCisco}
      {blocIndCisco}

      <div className="ed-ctl">
        {segment(niv, setNiv, t.niveaux, "Niveau")}
        {segment(sec, setSec, t.secteurs, "Secteur")}
        {segment(mil, setMil, t.milieux, "Milieu")}
      </div>

      <div className="ed-sous-titre">{fill(t.drenIndic, { dren: d })}</div>

      {!cles || cles.eff === 0 ? (
        <p className="at-note">{t.aucune}</p>
      ) : (
        <>
          <dl className="ed-kpis">
            {(["eff", "ens", "etab", "salles"] as const).map((k) => (
              <div key={k}><dd>{N(cles[k])}</dd><dt>{t.kpi[k]}</dt></div>
            ))}
          </dl>
          <p className="at-note ed-pp">
            {pf != null && fill(t.partFilles, { p: N(pf, 1) })}
            {pp != null && <>{pf != null ? " · " : ""}{fill(t.partPrive, { p: N(pp, 1) })}</>}
            {cles.hand != null && <>{" · "}{fill(t.handicapN, { n: N(cles.hand) })}</>}
          </p>
          {faible && <p className="at-alert" role="note">{t.faible}</p>}

          <ul className="ed-list">
            {inds.map((ind) => (
              <Ligne key={ind.id} ind={ind} r={lectureDe(ind)} mil={mil} t={t} N={N} />
            ))}
          </ul>
        </>
      )}

      <div className="ed-actions">
        <button type="button" className="at-tool" onClick={exporterPdf}>{t.exporter}</button>
      </div>

      <details className="at-meth">
        <summary>{t.methode}</summary>
        <ul className="ed-def">
          {INDICATEURS.map((i) => (
            <li key={i.id}><b>{t.ind[i.id].nom}</b> : {t.ind[i.id].def} <i>({t.ind[i.id].f})</i></li>
          ))}
        </ul>
        <ul className="ed-def">{t.limites.map((l) => <li key={l}>{l}</li>)}</ul>
        <p className="at-note">{fill(t.source, { s: ANNUAIRE_META.source })}</p>
      </details>
    </section>
  );
}

/** Barre de position d'une valeur CISCO, comme au niveau DREN : national, étendue, rang. */
function CarteCisco({ id, ind, stat, t, N }: {
  id: IdCisco; ind: IndicateursCisco; stat: StatCisco | null; t: Txt; N: (n: number, d?: number) => string;
}) {
  const v = id === "ptr" ? ind.ptr : ind.places100;
  const dec = id === "places" ? 0 : 1;
  const pos = stat?.position ?? "neutre";
  const couleur = v == null ? undefined : COUL[pos];
  const fmt = (x: number | null) => (x == null ? "—" : N(x, dec));
  const place = (x: number | null) =>
    x == null || stat?.min == null || stat?.max == null || stat.max === stat.min
      ? 50
      : Math.max(0, Math.min(100, ((x - stat.min) / (stat.max - stat.min)) * 100));

  return (
    <li className="ed-row ed-row-cisco">
      <div className="ed-top">
        <div>
          <div className="ed-nom">{t.ind[id].nom}</div>
          <div className="ed-unite">{t.ind[id].unite}</div>
        </div>
        <div className="ed-val" style={{ color: couleur }}>
          {v == null ? <span className="ed-np">{t.nonPublie}</span> : fmt(v)}
        </div>
      </div>

      {v != null && stat && (
        <>
          <div className="ed-bar" role="img"
            aria-label={`${t.ind[id].nom} : ${fmt(v)} ; ${t.national} : ${fmt(stat.national)} ; ${fill(t.etendueCisco, { a: fmt(stat.min), b: fmt(stat.max) })}`}>
            <span className="ed-track" />
            {stat.national != null && <i className="ed-nat" style={{ left: `${place(stat.national)}%` }} title={`${t.national} : ${fmt(stat.national)}`} />}
            <b className="ed-dot" style={{ left: `${place(v)}%`, background: couleur }} />
          </div>
          <div className="ed-scale"><span>{fmt(stat.min)}</span><span>{t.national} {fmt(stat.national)}</span><span>{fmt(stat.max)}</span></div>
          <div className="ed-meta">
            {stat.rang != null && (
              <span className="ed-tag" style={{ borderColor: couleur, color: couleur }}>
                {t.position[pos]} · {fill(t.rang, { r: stat.rang, n: stat.sur })}
              </span>
            )}
          </div>
        </>
      )}
    </li>
  );
}

function Ligne({ ind, r, mil, t, N }: {
  ind: Indicateur; r: Lecture; mil: Milieu; t: Txt; N: (n: number, d?: number) => string;
}) {
  const txt = t.ind[ind.id];
  const fmt = (v: number | null) => (v == null ? "—" : N(v, ind.decimales) + (ind.pourcent ? " %" : ""));
  const pos = (v: number | null) =>
    v == null || r.min == null || r.max == null || r.max === r.min ? 50 : Math.max(0, Math.min(100, ((v - r.min) / (r.max - r.min)) * 100));
  const ecart = r.ecartPct == null ? null
    : Math.abs(r.ecartPct) < 2 ? t.vsNat.egal
    : fill(r.ecartPct > 0 ? t.vsNat.plus : t.vsNat.moins, { p: N(Math.abs(r.ecartPct), 0) });

  const lp = ind.special === "parite" && r.valeur != null ? lectureParite(r.valeur) : null;
  const couleur = lp ? COUL_PARITE[lp] : COUL[r.position];
  const manqueMilieu = ind.totalSeulement && mil !== "total";

  return (
    <li className="ed-row">
      <div className="ed-top">
        <div>
          <div className="ed-nom">{txt.nom}</div>
          <div className="ed-unite">{txt.unite}</div>
        </div>
        <div className="ed-val" style={{ color: r.valeur == null ? undefined : couleur }}>{fmt(r.valeur)}</div>
      </div>

      {r.valeur == null ? (
        <p className="at-note">{manqueMilieu ? t.totalSeulement : t.vide}</p>
      ) : (
        <>
          <div className="ed-bar" role="img"
            aria-label={`${txt.nom} : ${fmt(r.valeur)} ; ${t.national} : ${fmt(r.national)} ; ${fill(t.etendue, { a: fmt(r.min), b: fmt(r.max) })}`}>
            <span className="ed-track" />
            {lp != null && <span className="ed-band" style={{ left: `${pos(0.97)}%`, width: `${Math.max(0, pos(1.03) - pos(0.97))}%` }} />}
            {r.national != null && <i className="ed-nat" style={{ left: `${pos(r.national)}%` }} title={`${t.national} : ${fmt(r.national)}`} />}
            <b className="ed-dot" style={{ left: `${pos(r.valeur)}%`, background: couleur }} />
          </div>
          <div className="ed-scale"><span>{fmt(r.min)}</span><span>{t.national} {fmt(r.national)}</span><span>{fmt(r.max)}</span></div>
          <div className="ed-meta">
            {lp != null && <span className="ed-tag" style={{ borderColor: couleur, color: couleur }}>{t.parite[lp]}</span>}
            {r.rang != null && (
              <span className="ed-tag" style={{ borderColor: couleur, color: couleur }}>
                {t.position[r.position]} · {fill(t.rang, { r: r.rang, n: r.sur })}
              </span>
            )}
            {ecart && <span>{ecart}</span>}
          </div>
        </>
      )}
    </li>
  );
}

const CSS = `
.ed-h{font-size:18px;margin:0 0 2px}
.ed-lvl{margin:0 0 10px}
.ed-cisco{background:var(--c-bg,#f1efe8);border-radius:12px;padding:10px 12px;margin:0 0 12px}
.ed-cisco-titre{font-weight:700;font-size:14px;margin-bottom:6px}
.ed-cisco-counts{display:flex;flex-wrap:wrap;gap:6px 14px;font-size:12.5px;color:var(--c-ink2,#4a5850)}
.ed-cisco-counts b{font-family:'Newsreader',Georgia,serif;font-size:17px;font-weight:500;color:var(--c-ink,#1c2822);margin-right:3px}
.ed-cisco .at-note{margin:8px 0 0}
.ed-cisco-ind{margin:0 0 12px}
.ed-sous-titre{font-weight:700;font-size:13px;margin:0 0 6px;color:var(--c-ink2,#4a5850)}
.ed-row-cisco{border-left:4px solid var(--c-acc,#1f6f50)}
.ed-np{font-size:11.5px;font-weight:600;color:var(--c-ink3,#7a867f);font-family:inherit;white-space:normal;text-align:right;display:inline-block;max-width:9em;line-height:1.25}
.ed-ctl{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:12px}
.ed-seg{display:flex;gap:2px;border:1px solid var(--c-line,#d8d4c8);border-radius:9px;padding:2px;flex-wrap:wrap}
.ed-seg button{padding:4px 9px;border:0;border-radius:7px;background:transparent;color:var(--c-ink2,#4a5850);font:inherit;font-size:12.5px;cursor:pointer}
.ed-seg button[aria-pressed=true]{background:var(--c-acc,#1f6f50);color:#fff}
.ed-seg button:focus-visible{outline:2px solid var(--c-acc,#1f6f50);outline-offset:2px}
.ed-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:0 0 6px}
.ed-kpis div{display:flex;flex-direction:column-reverse;background:var(--c-bg,#f1efe8);border-radius:10px;padding:8px 10px}
.ed-kpis dd{margin:0;font-family:'Newsreader',Georgia,serif;font-size:21px;line-height:1.1}
.ed-kpis dt{font-size:11.5px;color:var(--c-ink3,#7a867f)}
.ed-pp{margin:4px 0 8px}
.ed-list{list-style:none;margin:10px 0 0;padding:0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;align-items:start}
.ed-row{border:1px solid var(--c-line,#d8d4c8);border-radius:12px;padding:12px;background:var(--c-card,#fff);min-width:0}
.ed-top{display:flex;justify-content:space-between;align-items:flex-start;gap:10px}
.ed-nom{font-weight:600;font-size:13.5px;line-height:1.25}
.ed-unite{font-size:11.5px;color:var(--c-ink3,#7a867f)}
.ed-val{font-family:'Newsreader',Georgia,serif;font-size:24px;line-height:1;white-space:nowrap}
.ed-bar{position:relative;height:18px;margin:10px 6px 0}
.ed-track{position:absolute;left:0;right:0;top:7px;height:4px;border-radius:2px;background:var(--c-line,#d8d4c8)}
.ed-band{position:absolute;top:4px;height:10px;border-radius:3px;background:rgba(47,125,79,.28)}
.ed-nat{position:absolute;top:1px;width:2px;height:16px;margin-left:-1px;background:var(--c-ink,#1c2822)}
.ed-dot{position:absolute;top:2px;width:14px;height:14px;margin-left:-7px;border-radius:50%;border:2px solid #fff;box-shadow:0 0 0 1px rgba(0,0,0,.35)}
.ed-scale{display:flex;justify-content:space-between;font-size:11px;color:var(--c-ink3,#7a867f);margin-top:4px}
.ed-meta{display:flex;flex-wrap:wrap;gap:6px 8px;align-items:center;font-size:12px;color:var(--c-ink2,#4a5850);margin-top:6px}
.ed-tag{border:1px solid;border-radius:999px;padding:1px 8px;font-weight:600;font-size:11px}
.ed-actions{display:flex;justify-content:flex-end;margin-top:10px}
.ed-def{margin:10px 0 0;padding-left:18px;font-size:12.5px;line-height:1.5;color:var(--c-ink2,#4a5850)}
.ed-def li{margin:4px 0}
@media (max-width:640px){.ed-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}.ed-list{grid-template-columns:1fr}}
`;
