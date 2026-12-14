import { useEffect, useMemo, useState } from "react";
import { TYPES_ECO, ZoneLieu, dansLieu, chargerEconomie, langue, libelleType, LangueEco } from "./economieCommun";

/**
 * Légende des points économiques, placée dans le conteneur de la carte (position relative).
 * Elle n'affiche que les types présents dans la zone sélectionnée, avec leur couleur exacte
 * (même source que la carte), leur libellé dans la langue choisie et leur nombre.
 */

const TITRE: Record<LangueEco, string> = {
  fr: "Points économiques",
  en: "Economic points",
  mg: "Toerana ara-toekarena",
  de: "Wirtschaftliche Punkte",
};

const LOCALE: Record<LangueEco, string> = { fr: "fr-FR", en: "en-US", mg: "fr-FR", de: "de-DE" };

export default function LegendeEco({ lang, zone }: { lang: string; zone: ZoneLieu }) {
  const L_ = langue(lang);
  const [features, setFeatures] = useState<any[]>([]);

  useEffect(() => {
    let actif = true;
    chargerEconomie()
      .then((f) => { if (actif) setFeatures(f); })
      .catch(() => { /* sans données, la légende reste masquée */ });
    return () => { actif = false; };
  }, []);

  const items = useMemo(() => {
    const compte: Record<string, number> = {};
    features.forEach((f) => {
      const p = f?.properties;
      if (!p || !TYPES_ECO[p.type] || !dansLieu(p, zone)) return;
      compte[p.type] = (compte[p.type] ?? 0) + 1;
    });
    return Object.keys(TYPES_ECO)
      .filter((cle) => compte[cle])
      .map((cle) => ({ cle, couleur: TYPES_ECO[cle].couleur, libelle: libelleType(cle, L_), n: compte[cle] }));
  }, [features, zone.region, zone.district, zone.commune, L_]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!items.length) return null;

  return (
    <div className="ec-legend">
      <style>{CSS}</style>
      <strong>{TITRE[L_]}</strong>
      {items.map((x) => (
        <span key={x.cle}>
          <i style={{ background: x.couleur }} />
          <span className="ec-legend-nom">{x.libelle}</span>
          <b>{x.n.toLocaleString(LOCALE[L_])}</b>
        </span>
      ))}
    </div>
  );
}

const CSS = `
.ec-legend{position:absolute;left:10px;bottom:34px;z-index:1000;display:flex;flex-direction:column;gap:4px;min-width:170px;max-width:60%;max-height:60%;overflow-y:auto;padding:8px 10px;border-radius:9px;background:var(--surface);color:var(--text);border:1px solid var(--border-soft);box-shadow:0 2px 8px rgba(0,0,0,.25);font-size:12px}
.ec-legend strong{font-size:11.5px;margin-bottom:2px}
.ec-legend span{display:flex;align-items:center;gap:8px}
.ec-legend i{width:11px;height:11px;border-radius:50%;flex:none;box-shadow:inset 0 0 0 1px rgba(0,0,0,.25)}
.ec-legend-nom{flex:1;white-space:nowrap}
.ec-legend b{font-weight:700;font-variant-numeric:tabular-nums}
`;
