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

// Search keys only. Invisible controls, Persian keyboard letters and the common
// ة/ه spelling must not hide a match. Citations compare original text instead.
export function normalize(value: string) {
  return value.normalize("NFKC").toLowerCase().replace(/[\u0640\u064b-\u065f\u0670\p{Cf}]/gu, "")
    .replace(/[أإآٱ]/g, "ا").replace(/[ىی]/g, "ي").replace(/ک/g, "ك").replace(/ة/g, "ه")
    .replace(/[٠-٩۰-۹]/g, digit => String(digit.charCodeAt(0) & 0xf)).replace(/\p{Pd}/gu, "-")
    .replace(/\s+/g, " ").trim();
}

const aliases = entityNames.map(group => {
  const names = group.map(name => {
    const literal = normalize(name).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    if (!/\p{Script=Arabic}/u.test(name)) return literal;
    // Only consume clitics before a complete name. ل + ال contracts to لل.
    const contracted = literal.startsWith("ال") ? "|لل" + literal.slice(2) : "";
    return "[وف]?(?:[بكل]?" + literal + contracted + ")";
  });
  return {
    pattern: new RegExp(`(?<![\\p{L}\\p{N}])(?:${names.join("|")})(?![\\p{L}\\p{N}])`, "gu"),
    canonical: normalize(group[0]),
  };
});

export function searchable(value: string) {
  return aliases.reduce((text, { pattern, canonical }) => text.replace(pattern, () => canonical), normalize(value));
}
