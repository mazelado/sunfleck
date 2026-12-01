import { type GlossaryTerm, isGlossaryTerm } from "./terms";
import { Term } from "./Term";

interface TermTextProps {
  /** Translated text, where `<dli>mol/m²/day</dli>` marks words that open a glossary entry. */
  text: string;
}

const TAGGED = /<([A-Za-z]+)>(.*?)<\/\1>/g;
// Punctuation that touches a term, "(" before or "):" after it, stays on its line: a term is a
// button, so the line could otherwise break between them.
const BEFORE = /\S*$/;
const AFTER = /^\S*/;

type Part = string | { term: GlossaryTerm; words: string };

function split(text: string): Part[] {
  const parts: Part[] = [];
  let last = 0;
  for (const match of text.matchAll(TAGGED)) {
    const [whole, tag = "", words = ""] = match;
    parts.push(text.slice(last, match.index));
    parts.push(isGlossaryTerm(tag) ? { term: tag, words } : words);
    last = match.index + whole.length;
  }
  parts.push(text.slice(last));
  return parts;
}

/**
 * Text with glossary terms in it. A translation marks a term by wrapping the words in a tag
 * named for the term, so each language underlines its own words; a tag that isn't a term is
 * shown as its words. Values put into the text are only ever shown as text.
 */
export function TermText({ text }: TermTextProps) {
  const parts = split(text);
  const isTerm = (index: number) => typeof parts[index] === "object";
  // Each piece of text: what goes with the term before it, its own, and what goes with the
  // term after it.
  const pieces = parts.map((part, index) => {
    if (typeof part !== "string") return { lead: "", own: "", trail: "" };
    const lead = isTerm(index - 1) ? (AFTER.exec(part)?.[0] ?? "") : "";
    const rest = part.slice(lead.length);
    const trail = isTerm(index + 1) ? (BEFORE.exec(rest)?.[0] ?? "") : "";
    return { lead, own: rest.slice(0, rest.length - trail.length), trail };
  });
  return (
    <>
      {parts.map((part, index) =>
        typeof part === "string" ? (
          pieces[index]?.own
        ) : (
          <span key={index} className="sunfleck-term-line">
            {pieces[index - 1]?.trail}
            <Term term={part.term}>{part.words}</Term>
            {pieces[index + 1]?.lead}
          </span>
        ),
      )}
    </>
  );
}
