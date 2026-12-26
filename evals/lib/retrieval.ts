import { locatorOf } from "../../src/lib/citations";
import { searchSources } from "../../src/lib/search";
import { cases, scopeOf } from "./dataset";
import type { Case } from "./schema";

const script = (text: string) => /\p{Script=Arabic}/u.test(text) ? "ar" : "en";

// Runs the prepared searches of a case through the real search tool. The searches were written in advance in
// the short style models use. A model chooses its own, so this measures the tool and not a model.
export function retrieve(row: Case) {
  const sources = scopeOf(row);
  const results = row.probes.map(query => ({ query, results: searchSources(sources, { query }).results }));
  const returned = new Set(results.flatMap(({ results }) => results.flatMap(hit => hit.passages.map(passage => hit.id + " " + locatorOf(passage)))));
  const found = new Set(results.flatMap(({ results }) => results.map(hit => hit.id)));
  return {
    id: row.id,
    empty: results.filter(({ results }) => !results.length).map(({ query }) => query),
    facts: row.facts.filter(fact => fact.evidence.length).map(fact => ({
      text: fact.text, passage: fact.evidence.some(item => returned.has(item)), source: fact.evidence.some(item => found.has(item.slice(0, 6))),
    })),
    pairs: results.map(({ query, results }) => {
      const wanted = new Set(row.facts.flatMap(fact => fact.evidence.map(item => item.slice(0, 6))));
      return { query, from: script(query), to: [...new Set(sources.filter(source => wanted.has(source.id)).map(source => source.language))],
        hit: [...wanted].some(id => results.some(result => result.id === id)), wanted: wanted.size };
    }).filter(pair => pair.wanted),
  };
}

export function retrievalBaseline() {
  const rows = cases.filter(row => row.surface === "ask" && row.probes.length).map(retrieve);
  const facts = rows.flatMap(row => row.facts);
  const rate = (list: boolean[]) => ({ hits: list.filter(Boolean).length, total: list.length });
  const pairs = rows.flatMap(row => row.pairs);
  const direction = (from: string, to: string) => rate(pairs.filter(pair => pair.from === from && pair.to.length === 1 && pair.to[0] === to).map(pair => pair.hit));
  return {
    rows, cases: rows.length, searches: rows.reduce((sum, row) => sum + row.pairs.length, 0),
    source: rate(facts.map(fact => fact.source)), passage: rate(facts.map(fact => fact.passage)),
    directions: [["en", "en"], ["ar", "ar"], ["en", "ar"], ["ar", "en"]].map(([from, to]) => ({ from, to, ...direction(from, to) })),
    empty: rows.flatMap(row => row.empty.map(query => ({ id: row.id, query }))),
    missed: rows.flatMap(row => row.facts.filter(fact => !fact.source).map(fact => ({ id: row.id, text: fact.text }))),
  };
}
