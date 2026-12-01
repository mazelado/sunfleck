/**
 * Checking a translation file against the English one (see docs/translating.md). Keys may be
 * missing, since English is shown instead, but there must be no others (usually a typo or a
 * leftover), and each text must use the same {{placeholders}} and mark the same glossary terms
 * (`<dli>…</dli>`, see features/glossary/TermText.tsx).
 */

type Messages = { [key: string]: string | Messages };

// i18next's plural forms: languages use different ones (e.g. "_few" in Polish).
const PLURAL = /_(zero|one|two|few|many|other)$/;

function flatten(messages: Messages, prefix = ""): Map<string, string> {
  const flat = new Map<string, string>();
  for (const [key, value] of Object.entries(messages)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === "string") {
      flat.set(path, value);
    } else {
      for (const [inner, text] of flatten(value, path)) {
        flat.set(inner, text);
      }
    }
  }
  return flat;
}

function placeholders(text: string): string[] {
  return [...new Set([...text.matchAll(/\{\{\s*(\w+)[^}]*\}\}/g)].map((match) => match[1] ?? ""))]
    .filter((name) => name !== "count")
    .sort();
}

function terms(text: string): string[] {
  return [...text.matchAll(/<([A-Za-z]+)>/g)].map((match) => match[1] ?? "").sort();
}

interface Expected {
  placeholders: string[];
  terms: string[];
}

/** The problems with a translation, compared with English; none if it's fine. */
export function translationProblems(english: Messages, translation: Messages): string[] {
  const base = (key: string) => key.replace(PLURAL, "");
  const englishTexts = new Map<string, Expected>();
  for (const [key, text] of flatten(english)) {
    englishTexts.set(base(key), { placeholders: placeholders(text), terms: terms(text) });
  }
  const problems: string[] = [];
  for (const [key, text] of flatten(translation)) {
    const expected = englishTexts.get(base(key));
    if (!expected) {
      problems.push(`${key}: not in English (a typo, or no longer used?)`);
      continue;
    }
    const found = placeholders(text);
    if (found.join() !== expected.placeholders.join()) {
      const instead = expected.placeholders.join("}}, {{");
      problems.push(`${key}: uses {{${found.join("}}, {{")}}} instead of {{${instead}}}`);
    }
    const marked = terms(text);
    if (marked.join() !== expected.terms.join()) {
      const instead = expected.terms.join(">, <");
      problems.push(`${key}: marks <${marked.join(">, <")}> instead of <${instead}>`);
    }
  }
  return problems;
}
