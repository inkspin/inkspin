/**
 * Symbol comparison helpers. Onchain and provider strings are untrusted and may use Unicode
 * look-alikes (USD₮0). The UI label from the edition design is never replaced by them.
 */

const CONFUSABLES: Record<string, string> = {
  "₮": "T",
  "₿": "B",
  "Ξ": "E",
  "＄": "$",
  "₳": "A",
  "Ð": "D",
  "Ł": "L",
  "€": "E",
  // Cyrillic / Greek look-alikes commonly used in spoofed tickers
  "А": "A", "В": "B", "Е": "E", "К": "K", "М": "M", "Н": "H", "О": "O", "Р": "P", "С": "C", "Т": "T", "Х": "X",
  "а": "a", "е": "e", "о": "o", "р": "p", "с": "c", "х": "x", "у": "y", "і": "i",
  "Α": "A", "Β": "B", "Ε": "E", "Κ": "K", "Μ": "M", "Ν": "N", "Ο": "O", "Τ": "T", "Υ": "Y", "Χ": "X",
};

/** Fold a symbol to an ASCII upper-case comparison key. */
export function foldSymbol(input: string): string {
  let out = "";
  for (const ch of input.normalize("NFKC")) out += CONFUSABLES[ch] ?? ch;
  return out
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^0-9A-Za-z]/g, "")
    .toUpperCase();
}

export type SymbolMatch = "exact" | "case-variant" | "unicode-variant" | "mismatch";

export function compareSymbol(uiLabel: string, raw: string): SymbolMatch {
  if (uiLabel === raw) return "exact";
  if (uiLabel.toLowerCase() === raw.toLowerCase()) return "case-variant";
  const a = foldSymbol(uiLabel);
  if (a.length > 0 && a === foldSymbol(raw)) return "unicode-variant";
  return "mismatch";
}

/** Loose name comparison used only for cross-source hints. */
export function foldName(input: string): string {
  return foldSymbol(input);
}
