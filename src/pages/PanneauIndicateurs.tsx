import { useCallback, useState } from "react";
import OsmIndicateurs from "./OsmIndicateurs";
import SanteFormations from "./SanteFormations";
import EducationPopup from "./EducationPopup";
import { usePopulation, PopulationBandeau } from "./Population";
import { TERR_TEXTS, type Lang } from "./territoireTexts";

export type ZoneSel = {
  niveau: "ADM1" | "ADM2" | "ADM3" | "parcelle" | null;
  nom: string;
  region: string | null;
  district: string | null;
  commune: string | null;
  geometry: unknown | null;
};

const STYLE_EDU = `
.at-edu-btn{
  display:inline-flex;align-items:center;gap:6px;
  padding:4px 10px;border-radius:999px;
  border:1px solid var(--c-acc,#1f6f50);
  background:transparent;color:var(--c-acc,#1f6f50);
  font:inherit;font-size:12px;font-weight:600;line-height:1.2;
  cursor:pointer;white-space:nowrap;
}
.at-edu-btn:hover{background:var(--c-acc,#1f6f50);color:#fff}
.at-edu-btn:focus-visible{outline:2px solid var(--c-acc,#1f6f50);outline-offset:2px}
`;

export default function PanneauIndicateurs({
  theme,
  lang,
  zone,
}: {
  theme: "economie" | "social";
  lang: Lang;
  zone: ZoneSel;
}) {
  const tx = TERR_TEXTS[lang];

  // Hooks appelés avant tout return conditionnel (règle des hooks).
  const pop = usePopulation({
    region: zone.region,
    district: zone.district,
    commune: zone.commune,
  });
  const [eduOuvert, setEduOuvert] = useState(false);
  const fermerEdu = useCallback(() => setEduOuvert(false), []);

  if (!zone.niveau) return <p className="at-note">{tx.choisir}</p>;
  if (zone.niveau === "parcelle") {
    return <p className="at-alert" role="alert">{tx.parcelleNonSupportee}</p>;
  }

  if (theme === "social") {
    const libelleEdu =
      lang === "en" ? "View yearbook indicators" : "Voir les indicateurs de l'annuaire";

    // Bouton passé à SanteFormations : il s'affiche dans la carte Éducation, sous son titre.
    const boutonEducation = (
      <>
        <style>{STYLE_EDU}</style>
        <button type="button" className="at-edu-btn" onClick={() => setEduOuvert(true)}>
          {libelleEdu}
        </button>
      </>
    );

    return (
      <>
        <SanteFormations
          region={zone.region}
          district={zone.district}
          commune={zone.commune}
          population={<PopulationBandeau pop={pop} />}
          educationAction={boutonEducation}
        />
        <EducationPopup
          ouvert={eduOuvert}
          onFermer={fermerEdu}
          region={zone.region}
          niveauZone={zone.niveau}
          lang={lang}
        />
      </>
    );
  }

  return <OsmIndicateurs theme={theme} lang={lang} geometry={zone.geometry} />;
}
