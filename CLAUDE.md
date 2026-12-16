# CLAUDE.md

## Project requirements

Local relationship-map app ("friends"): per-role adjacency matrix of characters shown as a force-directed node map. PC first (single `index.html`, opens by double click), phone later. Vite + plain JavaScript, zero runtime dependencies. UI text in Spanish; code and docs in English.

Read in this order: `docs/progress.md` (current state), then `docs/superpowers/plans/2026-12-15-friends-implementation.md` (plan and execution protocol), `docs/superpowers/specs/2026-12-15-friends-design.md` (decisions), and `Mapa de relaciones especificación del proyecto.md` (source spec).

## Working rules

- Use the latest stable versions of libraries.
- Never overengineer: build only what the requirements ask for.
- Keep the structure clean and simple.
- Do not add extra features without asking first.
- Be concise.
- Keep the README simple.
- Always follow the planning document. Check it before and during the work, and raise any conflict with it before going on.
- Work phase by phase: stop at the end of each phase for the user's review, and write the entry in `docs/progress.md` first.
