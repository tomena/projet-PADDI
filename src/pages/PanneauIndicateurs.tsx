import OsmIndicateurs from "./OsmIndicateurs";
import SanteFormations from "./SanteFormations";
import EducationIndicateurs from "./EducationIndicateurs";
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

  const pop = usePopulation({
    region: zone.region,
    district: zone.district,
    commune: zone.commune,
  });

  if (!zone.niveau) return <p className="at-note">{tx.choisir}</p>;
  if (zone.niveau === "parcelle") {
    return <p className="at-alert" role="alert">{tx.parcelleNonSupportee}</p>;
  }

  if (theme === "social") {
    return (
      <>
        <SanteFormations
          region={zone.region}
          district={zone.district}
          commune={zone.commune}
          population={<PopulationBandeau pop={pop} />}
        />
        <EducationIndicateurs region={zone.region} niveauZone={zone.niveau} lang={lang} />
      </>
    );
  }

  return <OsmIndicateurs theme={theme} lang={lang} geometry={zone.geometry} />;
}
