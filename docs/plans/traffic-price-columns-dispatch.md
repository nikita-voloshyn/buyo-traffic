# Dispatch: Колонки «Цена fact-max» и «Минус»

**Plan:** `docs/plans/traffic-price-columns-plan.md`
**Status:** Approved
**Date:** 2026-08-27
**Topology:** supervisor

## Assignments

| # | Task | Agent | Pre | Post |
|---|------|-------|-----|------|
| 1 | Расчётный слой `trafficMetrics.ts` | `frontend-traffic` | Прочитать §3, §6, §9 ТЗ | `npm run typecheck`, `npm run lint` — сравнить с базой |
| 2 | Юнит-тесты E-1…E-9 + границы | `testing` | Прочитать §6 ТЗ и сигнатуры из задачи 1 | `npm run test` |
| 3 | Компонент `PriceIndicator` | `frontend-traffic` | Прочитать §5 FR-2 ТЗ, макет индикатора | `npm run typecheck`, `npm run build` |
| 4 | Интеграция в строки | `frontend-traffic` | Прочитать `columns.ts`, `TrafficRow.tsx`, `Traffic.tsx` | `npm run lint`, `npm run typecheck`, `npm run test`, проверка в браузере |
| 5 | Итоговая строка футера | `frontend-traffic` | Перечитать `summary` useMemo и `<TableFooter>` | Полная ручная приёмка §10 ТЗ в браузере |
| 6 | Security-ревью диффа | `security-frontend` | `git diff` по фиче | Отчёт в `docs/security/frontend/` |

## Execution groups

- **Group 1:** 1
- **Group 2:** 2, 3
- **Group 3:** 4
- **Group 4:** 5
- **Group 5:** 6

## Notes

- Задачи 1, 3, 4, 5 у одного исполнителя (`frontend-traffic`) — single-writer соблюдён по построению: пересечений владения нет.
- Задача 2 отдана `testing`, потому что `*.test.ts` вне владения `frontend-traffic`. Файл `trafficMetrics.test.ts` создаёт только `testing`.
- `backend-api` и `database` не задействованы: фича не меняет ни ответ API, ни схему (решение из `docs/state/decisions.md`).
- Context7 недоступен. Назначения опираются на чтение исходников; для индикатора выбран минимальный стабильный API MUI (`Box` + `sx`) вместо `LinearProgress`/`Slider`, отсутствующих в проекте.
- Проверка в браузере выполняется через управление Chrome: реальная страница `http://localhost:5173/traffic` под `owner`/`owner`, живая БД в контейнере `buyo-pg17`.
