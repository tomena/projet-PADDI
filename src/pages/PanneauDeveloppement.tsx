/**
 * PanneauDeveloppement.tsx — panneau de gauche de l'onglet « Projet de développement ».
 * Une carte par secteur ; chaque carte liste les projets de développement présents dans la zone
 * (région, district ou commune) avec les mêmes données que la page Zones d'intervention.
 * Suit le thème clair/sombre de l'application (variables CSS). 4 langues (fr, mg, en, de).
 */
import { useEffect, useMemo, useState } from "react";
import { Handshake } from "lucide-react";
import { cle, chargerDonnees, type Donnees, type Ligne } from "../lib/zonesDonnees";

type Lang = "fr" | "mg" | "en" | "de";

const TXT: Record<Lang, Record<string, string>> = {
  fr: {
    titre: "Projets de développement", projets: "Projets", districts: "Districts", communes: "Communes",
    secteurs: "Secteurs", aucun: "Aucun projet de développement dans cette zone.", chargement: "Chargement des données…",
    erreur: "Impossible de charger les données des zones d'intervention.", pays: "Madagascar entier",
    zone: "Zone", commune: "Commune", district: "District", region: "Région", activites: "activités",
  },
  mg: {
    titre: "Tetikasa fampandrosoana", projets: "Tetikasa", districts: "Distrika", communes: "Kaominina",
    secteurs: "Sekitra", aucun: "Tsy misy tetikasa fampandrosoana ao amin'ity faritra ity.", chargement: "Mampidina ny angon-drakitra…",
    erreur: "Tsy afaka naka ny angon-drakitra.", pays: "Madagasikara manontolo",
    zone: "Faritra", commune: "Kaominina", district: "Distrika", region: "Faritra", activites: "asa",
  },
  en: {
    titre: "Development projects", projets: "Projects", districts: "Districts", communes: "Communes",
    secteurs: "Sectors", aucun: "No development project in this area.", chargement: "Loading data…",
    erreur: "Unable to load the intervention zone data.", pays: "All of Madagascar",
    zone: "Area", commune: "Commune", district: "District", region: "Region", activites: "activities",
  },
  de: {
    titre: "Entwicklungsprojekte", projets: "Projekte", districts: "Distrikte", communes: "Gemeinden",
    secteurs: "Sektoren", aucun: "Kein Entwicklungsprojekt in diesem Gebiet.", chargement: "Daten werden geladen…",
    erreur: "Die Daten der Interventionsgebiete konnten nicht geladen werden.", pays: "Ganz Madagaskar",
    zone: "Gebiet", commune: "Gemeinde", district: "Distrikt", region: "Region", activites: "Aktivitäten",
  },
};

type Zone = {
  niveau: "ADM1" | "ADM2" | "ADM3" | null;
  nom: string;
  region: string | null;
  district: string | null;
  commune: string | null;
};

export default function PanneauDeveloppement({ lang, zone }: { lang: Lang; zone: Zone }) {
  const t = TXT[lang] ?? TXT.fr;
  const [donnees, setDonnees] = useState<Donnees | null>(null);
  const [erreur, setErreur] = useState(false);

  useEffect(() => {
    chargerDonnees().then(setDonnees).catch(() => setErreur(true));
  }, []);

  /* Lignes de développement dans la zone sélectionnée (même logique de nom que la page Zones) */
  const lignes = useMemo<Ligne[]>(() => {
    if (!donnees) return [];
    const r = zone.region ? cle(zone.region) : null;
    const d = zone.district ? cle(zone.district) : null;
    const c = zone.commune ? cle(zone.commune) : null;
    return donnees.lignes.filter(
      (l) =>
        l.type === "developpement" &&
        (!r || cle(l.region) === r) &&
        (!d || (!!l.district && cle(l.district) === d)) &&
        (!c || (!!l.commune && cle(l.commune) === c))
    );
  }, [donnees, zone.region, zone.district, zone.commune]);

  /* Une carte par secteur */
  const parSecteur = useMemo(() => {
    const m = new Map<string, Ligne[]>();
    lignes.forEach((l) =>
      l.secteurs.forEach((s) => {
        if (!m.has(s)) m.set(s, []);
        m.get(s)!.push(l);
      })
    );
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0], "fr"));
  }, [lignes]);

  const nomSecteur = (id: string) => donnees?.secteurs.find((s) => s.id === id)?.nom ?? id;
  const nbProjets = new Set(lignes.map((l) => l.projetId)).size;
  const nbDistricts = new Set(lignes.filter((l) => l.district).map((l) => `${cle(l.region)}|${cle(l.district!)}`)).size;
  const nbCommunes = new Set(lignes.filter((l) => l.commune).map((l) => `${cle(l.region)}|${cle(l.district ?? "")}|${cle(l.commune!)}`)).size;
  const lieu = (l: Ligne) => [l.commune, l.district, l.region].filter(Boolean).join(" · ");

  if (erreur) return <div className="pd-alert" role="alert">{t.erreur}</div>;
  if (!donnees) return <div className="pd-load">{t.chargement}</div>;

  return (
    <div className="pd">
      <style>{CSS}</style>

      <section className="pd-card pd-hero">
        <span className="pd-kicker">{t.titre}</span>
        <h2>{zone.nom || t.pays}</h2>
        <div className="pd-stats">
          <div><b>{nbProjets}</b><span>{t.projets}</span></div>
          <div><b>{nbDistricts}</b><span>{t.districts}</span></div>
          <div><b>{nbCommunes}</b><span>{t.communes}</span></div>
          <div><b>{parSecteur.length}</b><span>{t.secteurs}</span></div>
        </div>
      </section>

      {lignes.length === 0 && <p className="pd-empty">{t.aucun}</p>}

      {parSecteur.map(([secteurId, ls]) => {
        const projets = [...new Map(ls.map((l) => [l.projetId, l])).values()];
        return (
          <section className="pd-card" key={secteurId}>
            <div className="pd-cardh">
              <Handshake size={16} aria-hidden />
              <h3>{nomSecteur(secteurId)}</h3>
              <span className="pd-count">{projets.length}</span>
            </div>
            {projets.map((p) => {
              const zones = ls.filter((l) => l.projetId === p.projetId);
              const acts = zones.reduce((s, l) => s + l.activites.length, 0);
              return (
                <div className="pd-proj" key={p.projetId}>
                  <div className="pd-projh">
                    <strong>{p.projet}</strong>
                    {acts > 0 && <small>{acts} {t.activites}</small>}
                  </div>
                  <ul>
                    {zones.map((l, i) => (
                      <li key={i}>{lieu(l)}</li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </section>
        );
      })}
    </div>
  );
}

const CSS = `
.pd{display:flex;flex-direction:column;gap:10px;color:var(--text,#1c2822);font-family:inherit}
.pd *{box-sizing:border-box}
.pd-card{background:var(--surface,#fff);border:1px solid var(--border,#d8d4c8);border-radius:14px;padding:14px;min-width:0}
.pd-hero{background:linear-gradient(135deg,var(--surface,#fff),color-mix(in srgb,var(--accent,#1f6f50) 14%,var(--surface,#fff)))}
.pd-kicker{font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:.06em;color:var(--accent,#1f6f50)}
.pd-hero h2{font-family:Georgia,serif;font-weight:500;font-size:26px;line-height:1.1;margin:4px 0 12px}
.pd-stats{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
.pd-stats div{background:var(--surface,#fff);border:1px solid var(--border,#d8d4c8);border-radius:12px;padding:8px 10px;display:flex;flex-direction:column}
.pd-stats b{font-family:Georgia,serif;font-weight:500;font-size:22px;color:var(--accent,#1f6f50)}
.pd-stats span{font-size:12px;color:var(--text-3,#7a867f)}
.pd-cardh{display:flex;align-items:center;gap:8px;color:var(--accent,#1f6f50);margin-bottom:8px}
.pd-cardh h3{margin:0;font-size:15px;color:var(--text,#1c2822);flex:1}
.pd-count{font-size:12px;font-weight:700;background:var(--accent,#1f6f50);color:#fff;border-radius:999px;padding:1px 9px}
.pd-proj{border-top:1px solid var(--border,#d8d4c8);padding:8px 0}
.pd-projh{display:flex;justify-content:space-between;gap:8px;align-items:baseline;flex-wrap:wrap}
.pd-projh strong{font-size:13.5px}
.pd-projh small{font-size:12px;color:var(--text-3,#7a867f)}
.pd-proj ul{margin:4px 0 0;padding-left:18px;font-size:12.5px;color:var(--text-2,#4a5850);line-height:1.5}
.pd-empty,.pd-load{font-size:13px;color:var(--text-3,#7a867f);padding:8px 2px}
.pd-alert{font-size:13px;border-left:4px solid #b23a2e;background:rgba(178,58,46,.08);padding:8px 10px;border-radius:0 8px 8px 0}
@media (max-width:640px){.pd-stats{grid-template-columns:repeat(2,1fr)}}
`;
