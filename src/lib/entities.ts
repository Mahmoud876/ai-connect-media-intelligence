// Alias groups are vocabulary only. No record IDs, outcomes or translated evidence.
// Keep the first spelling as the canonical form for matching in either direction.
export const entityNames = [
  ["East Market", "سوق الشرق"],
  ["Hill Gate", "بوابة التل"],
  ["Port Square", "ميدان الميناء"],
  ["Maris Bay", "خليج المرسى"],
  ["Sun Valley", "شمس الوادي"],
  ["coastal rail", "القطار الساحلي"],
] as const;

export function normalize(value: string) {
  return value.normalize("NFKC").toLowerCase().replace(/[\u0640\u064b-\u065f\u0670]/g, "")
    .replace(/\s+/g, " ").trim();
}

const aliases = entityNames.map(group => {
  const names = group.map(name => {
    const literal = normalize(name).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    // Arabic conjunctions are commonly attached to the following name.
    return /\p{Script=Arabic}/u.test(name) ? "و?" + literal : literal;
  });
  return {
    pattern: new RegExp(`(?<![\\p{L}\\p{N}])(?:${names.join("|")})(?![\\p{L}\\p{N}])`, "gu"),
    canonical: normalize(group[0]),
  };
});

export function searchable(value: string) {
  return aliases.reduce((text, { pattern, canonical }) => text.replace(pattern, () => canonical), normalize(value));
}
