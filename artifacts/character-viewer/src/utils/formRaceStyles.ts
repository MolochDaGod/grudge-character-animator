/**
 * Six Toon RTS race looks for shapeshift forms.
 * Same bear / iguana GLB — multiply tint after cel shade (no second mesh pack).
 */
export interface FormRaceStyle {
  raceId: string;
  abbr: string;
  label: string;
  /** Fur / hide multiply for Worge bear. */
  bear: string;
  /** Scale multiply for Verduror iguana. */
  iguana: string;
  /** UMMORPG FantasyPack1 iguana albedo (blue/green/pink + race bake). */
  iguanaTex: string;
}

export const FORM_RACE_STYLES: readonly FormRaceStyle[] = [
  { raceId: "western-kingdoms", abbr: "WK", label: "Human", bear: "#8ea6d6", iguana: "#4d7cc8", iguanaTex: "Iguana_wk.webp" },
  { raceId: "barbarians", abbr: "BRB", label: "Barbarian", bear: "#d4783a", iguana: "#c45a28", iguanaTex: "Iguana_brb.webp" },
  { raceId: "dwarves", abbr: "DWF", label: "Dwarf", bear: "#c48a3a", iguana: "#c9a227", iguanaTex: "Iguana_dwf.webp" },
  { raceId: "high-elves", abbr: "ELF", label: "High Elf", bear: "#5ec4c8", iguana: "#2db89a", iguanaTex: "Iguana_elf.webp" },
  { raceId: "orcs", abbr: "ORC", label: "Orc", bear: "#5a9a48", iguana: "#3d8c3a", iguanaTex: "Iguana_orc.webp" },
  { raceId: "undead", abbr: "UD", label: "Undead", bear: "#b8a8d8", iguana: "#8b6bb8", iguanaTex: "Iguana_ud.webp" },
];

const BY_RACE_ID = Object.fromEntries(FORM_RACE_STYLES.map((s) => [s.raceId, s]));
const BY_ABBR = Object.fromEntries(FORM_RACE_STYLES.map((s) => [s.abbr, s]));

export function formRaceStyleFor(raceIdOrAbbr: string | null | undefined): FormRaceStyle {
  if (!raceIdOrAbbr) return FORM_RACE_STYLES[0]!;
  return BY_RACE_ID[raceIdOrAbbr] ?? BY_ABBR[raceIdOrAbbr] ?? FORM_RACE_STYLES[0]!;
}

export function formTintHex(formId: string, raceIdOrAbbr: string | null | undefined): string {
  const style = formRaceStyleFor(raceIdOrAbbr);
  if (formId === "iguana") return style.iguana;
  return style.bear;
}

export function iguanaAlbedoRel(raceIdOrAbbr: string | null | undefined): string {
  return `/assets/forms/iguana/${formRaceStyleFor(raceIdOrAbbr).iguanaTex}`;
}
