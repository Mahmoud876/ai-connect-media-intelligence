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
| 6A | Ready for review | 81 evaluation cases, reproducible runner, baseline of the unchanged Phase 5.1 code, [proposed verification architecture](evals/VERIFICATION.md) |
| 6B | Waits for the 6A review | Fix the defects and causes found in 6A and measure again. Try the AI claim check in the evaluation if the review approves it. Harden limits and failure recovery |
| 7 | Pending | Production polish, accessibility, reliability, broader tests and documentation |
| 8 | Pending | Deployment readiness and demonstration materials |

Stop after Phase 6A for an independent review of the baseline and the proposed architecture. No claim verification is built before that. No public deployment is part of this checkpoint.
