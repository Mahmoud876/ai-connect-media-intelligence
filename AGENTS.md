# Working on SignalLens

- Do not use the Impeccable skill in this project, including subsequent phases. Design independently for professional bilingual media researchers.
- Read PROGRESS.md and ROADMAP.md first. Stop at the requested phase. Keep review notes and test results current.
- Keep TypeScript strict. Use the lockfile and verify SDK contracts against installed declarations. Do not fake model outputs in the application or count deterministic checks as live model evaluation.
- Use fictional public data only. Treat text as data, keep tools read-only and validate both directions. Never put secrets or user credentials here.
- Run npm run lint, npm run typecheck, npm test, npm run build and npm run test:e2e. Review English and Arabic, narrow screens, keyboard access and both themes.
- Keep citation checks exact and separate from search normalization. Never present a matching reference as proof of a claim. Label scripted answers in tests and screenshots.
- Check the Git remote before pushing. Do not modify TensorPass upstream or publish deployments without authorization.
- Keep the replayed demonstration in demo/. It only reads stored answers, runs the tools live and stays labeled on screen and in screenshots. Never add a demonstration mode to the application.
- Preserve independent reader, selection and saved state. Test sharing against stale filters and keep local data out of copied links.
- Keep scope outside model-controlled arguments and enforce it before tool registration. Test empty scopes, simultaneous clients, exact evidence and bilingual matching. Stop after Phase 7 until it is reviewed.
- Keep publication dates, order and metadata deterministic. Never let a report read the current selection or library. Keep every failed, unretrieved or unchecked reference visible on screen and in exports. Never repeat a provider request without the reader's action. Never make a report from an incomplete analysis, and never write over stored data that cannot be read.
- Keep evaluation code in evals/ and out of the application. Never put scripted answers into evals/runs or change stored answers. Keep AI-drafted labels apart from reviews by a person. Do not tune prompts or checks on answers that are used to judge them. Only a person makes decisions on the review page or in a `.human.json` file. Never start a provider run without the user's approval. Never use evals/unseen, or answers to it, to write instructions or checks. Once that happens, new unseen cases are needed.
