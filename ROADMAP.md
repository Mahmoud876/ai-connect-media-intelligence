# Roadmap

| Phase | Status | Scope |
| --- | --- | --- |
| 0 | Complete | Upstream review, architecture, Git initialization and integration decisions |
| 1 | Conditionally approved | Application shell, visual system, bilingual fixtures, basic reader, AI Connect panel and one read-only MCP tool |
| 1.1 | Approved | Bounded neighboring passages, bilingual suggestions and retrieval regression tests |
| 2 | Approved | Multi-source selection, browser-local saved and workspace state, source links, history and keyboard navigation |
| 3 | Approved | Seven read-only tools, enforced research scope, bilingual entity expansion and contextual SDK prompts |
| 4 | Approved | Ranked retrieval, evidence previews, checked source, timestamp, speaker and quotation references, citation navigation, insufficient-evidence handling |
| 5 | Approved with corrections | Side-by-side comparison, Arabic and English reports with checked evidence, local report management, Markdown export and print layout |
| 5.1 | Approved | Incomplete analyses cannot become reports, reports match the selected language, damaged report storage is preserved and recoverable |
| 6A | Conditionally approved | 81 evaluation cases, reproducible runner, baseline of the unchanged Phase 5.1 code, [proposed verification architecture](evals/VERIFICATION.md) |
| 6A.1 | Approved | Corrected scoring, preserved answers and drafts, a prepared continuation, a review page for people |
| 6B.1 | Approved | Fix the defects and causes found in 6A: timeline, tool names in sources, malformed comparisons, invented roles, agreements, order, working notes, citation warnings, time limits and recovery. The effect on live answers is not measured yet |
| 6B.2 | Approved | End a library request whose answer has started when the reader stops, clean up after every request, 20 unseen evaluation cases, a prepared provider run |
| Later in 6B | Not approved | An AI check of claims, first in the evaluation. No such check in the application |
| 7 | Ready for review | First use, recovery, accessibility and loading, a new README and user guide, a demonstration that needs no account |
| 8 | Not approved | Public deployment: trusted ingress, a shared call limit and a site key |

Stop after Phase 7 for an independent review. No public deployment is part of this checkpoint.
