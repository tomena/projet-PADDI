import { useCallback, useState } from "react";
import OsmIndicateurs from "./OsmIndicateurs";
import SanteFormations from "./SanteFormations";
import EducationPopup from "./EducationPopup";
import PanneauEconomie from "./PanneauEconomie";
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
  display:inline-flex;align-items:center;
  padding:0;border:0;outline:none;box-shadow:none;
  background:transparent;color:var(--c-acc,#1f6f50);
  font:inherit;font-size:12.5px;font-weight:600;line-height:1.2;
  cursor:pointer;white-space:nowrap;
}
.at-edu-btn:hover{text-decoration:underline}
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
  const [eduOuvert, setEduOuvert] = useState(false);
  const fermerEdu = useCallback(() => setEduOuvert(false), []);

  if (!zone.niveau) return <p className="at-note">{tx.choisir}</p>;
  if (zone.niveau === "parcelle") {
    return <p className="at-alert" role="alert">{tx.parcelleNonSupportee}</p>;
  }

  // Économie : même zone que le reste de la page (région / district / commune),
  // seul le panneau de gauche change ; la carte et la sélection restent en place.
  if (theme === "economie") {
    return <PanneauEconomie zone={zone} lang={lang} />;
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
          educationAction={boutonEducation}
        />
        <EducationPopup
          ouvert={eduOuvert}
          onFermer={fermerEdu}
          region={zone.region}
          district={zone.district}
          commune={zone.commune}
          niveauZone={zone.niveau}
          lang={lang}
        />
      </>
    );
  }

  return <OsmIndicateurs theme={theme} lang={lang} geometry={zone.geometry} />;
}
