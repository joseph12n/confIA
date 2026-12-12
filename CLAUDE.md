# CLAUDE.md — Guía de Arranque para Claude Code en ConfIA

Antes de modificar cualquier archivo en este repositorio:

1. Lee completo [`AGENTS.md`](AGENTS.md) y [`CONTRIBUTING.md`](CONTRIBUTING.md).
2. Lee tu sección asignada (archivos propios, issues y prompt de arranque) en [`docs/CONTEXTO-COLABORADORES.md`](docs/CONTEXTO-COLABORADORES.md).
3. Trabaja **únicamente** en una rama `feat/<tu-nombre>-<issue>` y edita **solo los archivos bajo tu propiedad**.
4. Antes de terminar, verifica obligatoriamente:
   ```bash
   pnpm typecheck && pnpm lint && pnpm build
   ```
5. Abre Pull Request hacia `main`; GitHub Actions ejecutará CI y Joseph (`@joseph12n`) aprobará el merge.
