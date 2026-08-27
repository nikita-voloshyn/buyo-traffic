---
name: check
description: "Run the quality pipeline that actually exists in this repo: frontend tests, lint, typecheck, build, and the backend syntax gate. Триггеры: 'check', 'проверь', 'прогони проверки', 'quality check', 'ci check'."
version: 0.1.0
---

# /check

Прогон конвейера качества для buyo-traffic.

## Базовое состояние — прочитай до интерпретации результатов

Линт и тайпчек **падают на предсуществующем коде задания**. Это не поломка, внесённая работой над фичей. Сравнивай результат с базовым состоянием, а не с нулём:

| Проверка | Команда | Базовое состояние |
|----------|---------|-------------------|
| Тесты (фронт) | `npm run test` | **проходят** — 15 тестов в 2 файлах |
| Линт (фронт) | `npm run lint` | **падает** — 18 ошибок, 6 предупреждений |
| Тайпчек (фронт) | `npm run typecheck` | **падает** — 8 ошибок |
| Сборка (фронт) | `npm run build` | проходит (предупреждение о размере чанка > 500 kB) |
| Синтаксис (бэк) | `python3 -m compileall` | проходит |
| Линт (бэк) | — | N/A — Python-линтер не установлен |
| Тесты (бэк) | — | N/A — pytest не установлен |

Известные базовые ошибки тайпчека находятся в `src/components/TagsCell/TagsCell.tsx`, `src/pages/Traffic/Traffic.tsx` и `src/pages/Traffic/TrafficRow/TrafficRow.tsx` (в основном `TS2322` на `align` и `TS7006` на неявный `any`).

**Правило интерпретации:** проверка считается провалившейся, только если число проблем выросло относительно базового состояния или появилась проблема в файле, которого ты касался. Не «чини» унаследованные ошибки в рамках задачи по фиче — это размывает дифф. Если унаследованную ошибку нужно исправить, это отдельная согласованная задача.

## Предпосылка

Фронтовые проверки требуют установленных зависимостей:

```bash
cd frontend && npm ci
```

Если `frontend/node_modules` отсутствует, шаги 1–4 будут падать. Сообщи об этом и предложи `npm ci`, а не пытайся тянуть пакеты из сети через `npx`.

## Steps

1. **Tests (frontend)**

   ```bash
   cd frontend && npm run test
   ```

   Это `vitest run` — одноразовый прогон, не watch-режим. Конфигурация тестов живёт в блоке `test:` файла `frontend/vite.config.ts` (отдельного `vitest.config.ts` нет): окружение `jsdom`, setup-файл `./src/test/setup.ts`, паттерн `src/**/*.{test,spec}.{ts,tsx}`.

   Это **единственная зелёная проверка на фронте**. Любое падение здесь — настоящий регресс, а не унаследованный шум.

2. **Lint (frontend)**

   ```bash
   cd frontend && npm run lint
   ```

   Это `eslint .` с flat-конфигом ESLint 9 из `frontend/eslint.config.js` (`typescript-eslint`, `eslint-plugin-react-hooks`, `eslint-plugin-react-refresh`).

   Чтобы получить точные цифры для сравнения с базовым состоянием:

   ```bash
   cd frontend && npx --no-install eslint . -f json | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{const r=JSON.parse(s);let e=0,w=0;r.forEach(f=>{e+=f.errorCount;w+=f.warningCount});console.log('errors:',e,'warnings:',w)})"
   ```

3. **Type check (frontend)**

   ```bash
   cd frontend && npm run typecheck
   ```

   Скрипт — `tsc -b`. Использовать нужно именно его. `frontend/tsconfig.json` — solution-style конфиг с `"files": []` и ссылками на `tsconfig.app.json` и `tsconfig.node.json`, поэтому голый `npx tsc --noEmit` не проверит **ничего** и молча вернёт успех.

   Число ошибок для сравнения с базовым состоянием:

   ```bash
   cd frontend && npm run typecheck 2>&1 | grep -cE 'error TS'
   ```

   Обрати внимание: `npm run build` не запускает `tsc`. Сборка проходит даже при ошибках типов — поэтому тайпчек нужен отдельным шагом.

4. **Build (frontend)**

   ```bash
   cd frontend && npm run build
   ```

   Прод-сборка Vite 7. Требует Node.js 20.19+ / 22.12+. Ловит то, что проходит мимо линта: неразрешённые импорты, ошибки SCSS, проблемы конфигурации. Предупреждение «Some chunks are larger than 500 kB» присутствует базово — это не провал.

   После проверки удали артефакт, чтобы не оставлять мусор в рабочем дереве: `rm -rf frontend/dist`.

5. **Syntax gate (backend)**

   ```bash
   python3 -m compileall -q backend/app backend/config.py backend/__main__.py
   ```

   Это **только синтаксическая проверка**, а не линт. Python-линтера в проекте нет, и добавлять его в чужое тестовое задание не нужно.

   Дополнительно, если создано виртуальное окружение бэкенда, — импорт-смоук:

   ```bash
   cd backend && source .venv/bin/activate && python -c "from app.routers.offers import offers; from app.routers.auth import auth; print('imports ok')"
   ```

6. **Tests (backend)**

   Раннера нет: в `backend/requirements.txt` отсутствует `pytest`. Отметь как `N/A`.

   Добавление pytest — отдельная согласованная задача для агента `testing`, а не побочный эффект `/check`.

7. **Report**

   | Проверка | Команда | Результат | Базовое состояние | Регресс? |
   |----------|---------|-----------|-------------------|----------|
   | Tests (frontend) | `npm run test` | N passed / N failed | 15 passed | да / нет |
   | Lint (frontend) | `npm run lint` | E ошибок, W предупреждений | 18 / 6 | да / нет |
   | Types (frontend) | `npm run typecheck` | N ошибок | 8 | да / нет |
   | Build (frontend) | `npm run build` | pass / fail | pass | да / нет |
   | Syntax (backend) | `python3 -m compileall` | pass / fail | pass | да / нет |
   | Lint (backend) | — | N/A | N/A | — |
   | Tests (backend) | — | N/A | N/A | — |

   Докладывай **дельту относительно базового состояния**, а не сырые цифры. «18 ошибок линта» без контекста выглядит как провал, хотя это ровно исходное состояние репозитория.

   Если появился настоящий регресс — остановись и сообщи, какая проверка и в каком файле деградировала.
