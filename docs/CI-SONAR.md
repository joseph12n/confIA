# Gate de calidad: CI + SonarCloud

Para mergear a `main` tienen que estar en verde dos checks:

1. **Typecheck, Lint & Build** — GitHub Actions, `.github/workflows/ci.yml`.
2. **SonarCloud Code Analysis** — autoscan del proyecto `joseph12n_confIA`.

Si alguno falla, el PR no se mergea.

## Antes de abrir un PR

```bash
pnpm typecheck
pnpm lint
pnpm build
```

## Qué mira Sonar

El quality gate exige **A** en Security y **A** en Reliability sobre el *new code*
del PR (las líneas que cambian respecto de `main`). Los code smells no bloquean;
los bugs y las vulnerabilidades sí.

Si Sonar marca un issue nuevo en tu PR, se corrige en el mismo PR: no se mergea
"para arreglarlo después".

## Verificación del PR

- `gh pr checks <n>` muestra ambos checks.
- El análisis del PR está en
  `https://sonarcloud.io/dashboard?id=joseph12n_confIA&pullRequest=<n>`.

## Veredicto

**CI-DOCTOR** revisa cada PR con la evidencia de ambos checks y emite veredicto:
aprueba si todo está en verde, o rechaza indicando la regla y el `archivo:línea`
del issue. El merge lo decide quien corresponda; el veredicto no lo reemplaza.

## Nota de mantenimiento

El proyecto usa autoscan y no define `version`, así que el New Code queda fijado
en `previous_version` desde la creación del proyecto. Para que la ventana ruede,
cambiar en SonarCloud: **Project → Administration → New Code → Number of days: 30**.
