# buyo-traffic — Command Reference

> Справочник команд проекта. Перечислено только то, что действительно работает в этом репозитории.

## Предпосылки

| Требование | Версия | Проверка |
|------------|--------|----------|
| Python | 3.12 | `python3 --version` |
| Node.js | 22 (Vite 7 требует 20.19+ / 22.12+) | `node --version` |
| npm | вместе с Node 22 | `npm --version` |
| PostgreSQL | 17 | `psql --version` |

## База данных

Дамп со структурой и тестовыми данными: `database/database.sql`. Восстанавливается в новую пустую базу; миграции и отдельное наполнение после этого не нужны.

| Команда | Описание |
|---------|----------|
| `createdb -h localhost -p 5432 -U postgres -W -T template0 -E UTF8 traffic_test` | создать пустую базу |
| `psql -h localhost -p 5432 -U postgres -W -d traffic_test -v ON_ERROR_STOP=1 -f database/database.sql` | восстановить дамп |
| `pg_dump -h localhost -p 5432 -U postgres -d traffic_test -F c -f backup.dump` | бэкап перед рискованной операцией (файл не коммитить) |

## Backend

Запускается **из каталога `backend/`** — оттуда читается `.env`.

| Команда | Описание |
|---------|----------|
| `cd backend && cp .env.example .env` | создать локальный конфиг (заполнить доступы к БД и `JWT__SECRET_KEY`) |
| `cd backend && python3.12 -m venv .venv` | создать виртуальное окружение |
| `cd backend && source .venv/bin/activate` | активировать окружение (macOS/Linux) |
| `python -m pip install -r requirements.txt` | установить зависимости |
| `python __main__.py` | запустить API на `http://localhost:8000`, документация на `/docs` |
| `python3 -m compileall -q backend/app backend/config.py backend/__main__.py` | синтаксический гейт (линтера в проекте нет) |
| `curl -s -o /dev/null -w '%{http_code}\n' http://localhost:8000/docs` | смоук-проверка поднятого сервера |
| `curl -s http://localhost:8000/openapi.json \| python3 -m json.tool > /dev/null` | валидность контракта OpenAPI |

`requirements.txt` сохранён в кодировке UTF-16. Читать его текстовыми утилитами нужно через `iconv -f UTF-16 -t UTF-8 backend/requirements.txt`.

## Миграции (Alembic)

Для обычного локального запуска **не нужны** — база восстанавливается из дампа. Выполняются из `backend/` с активированным окружением.

| Команда | Описание |
|---------|----------|
| `alembic current` | ревизия, накатанная на базу |
| `alembic heads` | головы дерева ревизий (должна быть одна) |
| `alembic check` | расходятся ли модели и накатанная схема |
| `alembic history --verbose` | история ревизий |
| `alembic revision --autogenerate -m "..."` | сгенерировать черновик миграции (читать руками) |
| `alembic upgrade head --sql` | отрендерить SQL, не применяя |
| `alembic upgrade head` | применить |
| `alembic downgrade -1 --sql` | отрендерить SQL отката |
| `alembic downgrade -1` | откатить на одну ревизию |

## Frontend

| Команда | Описание |
|---------|----------|
| `cd frontend && cp .env.example .env` | создать локальный конфиг (адрес API должен оканчиваться на `/api`) |
| `cd frontend && npm ci` | установить зависимости по lock-файлу |
| `cd frontend && npm run dev` | dev-сервер Vite на `http://localhost:5173` |
| `cd frontend && npm run lint` | ESLint 9 flat config (`eslint .`) |
| `cd frontend && npm run typecheck` | проверка типов (`tsc -b`) |
| `cd frontend && npm run test` | тесты один раз (`vitest run`) |
| `cd frontend && npm run test:watch` | тесты в watch-режиме |
| `cd frontend && npx tsc -p tsconfig.app.json --noEmit` | то же, явным проектом |
| `cd frontend && npm run build` | прод-сборка |
| `cd frontend && npm run preview` | локальный просмотр собранного бандла |
| `cd frontend && npm audit --audit-level=high` | аудит зависимостей (не запускать `audit fix`) |

**Важно про тайпчек.** `frontend/tsconfig.json` — solution-style конфиг с `"files": []` и ссылками на `tsconfig.app.json` и `tsconfig.node.json`. Голый `npx tsc --noEmit` не проверит **ничего** и молча вернёт успех. Используй `-b` или явный `-p tsconfig.app.json`.

## Локальная проверка результата

1. Поднять базу из дампа
2. `cd backend && source .venv/bin/activate && python __main__.py`
3. В другом терминале: `cd frontend && npm run dev`
4. Открыть `http://localhost:5173/login`, войти как `owner` / `owner`
5. Перейти на `http://localhost:5173/traffic`

И фронт, и бэк используют `localhost`, а не `127.0.0.1`: авторизация идёт через httpOnly-куку, и смешивать хосты нельзя.

## Git

| Команда | Описание |
|---------|----------|
| `git status --porcelain` | состояние рабочего дерева |
| `git diff` | неиндексированные изменения |
| `git diff --cached` | индексированные изменения |
| `git ls-files \| grep -E '(^\|/)\.env($\|\.)'` | проверка, не попал ли `.env` под контроль версий |
| `gh pr create` | создать pull request |
| `gh pr list` | список открытых pull request |

Коммиты создаются только по явной просьбе разработчика.

## Skills

| Скилл | Описание |
|-------|----------|
| `/plan` | планирование фичи: декомпозиция на задачи с доменными владельцами |
| `/assign` | назначение агентов и порядка выполнения, гейт одобрения |
| `/execute` | выполнение одобренного диспатча задача за задачей |
| `/check` | конвейер качества: линт, тайпчек, сборка, синтаксический гейт |
| `/changelog` | сводка изменений сессии по доменам агентов |
| `/phase` | выполнение текущей фазы плана разработки |
| `/deploy-check` | предсдаточный аудит |
| `/docs` | покрытие документацией: `audit`, `update <path>`, `status` |
| `/migrate` | миграции Alembic |
| `/observability` | настройка экспорта OTLP-трейсов |
| `/setup-approach` | смена подхода к разработке |

## Orchestration

| Шаг | Скилл | Результат |
|-----|-------|-----------|
| 1. План | `/plan` | `docs/plans/<feature>-plan.md` (`Status: Draft`) |
| 2. Диспатч | `/assign` | `docs/plans/<feature>-dispatch.md` (`Status: Approved`) + план переводится в `Approved` |
| 3. Выполнение | `/execute` | `docs/plans/<feature>-report.md` + `docs/reviews/<feature>-task<N>-review.md` |

Поток: `/plan` → `/assign` → проверка и одобрение → `/execute`

## Чего в этом проекте нет

| Инструмент | Статус | Комментарий |
|------------|--------|-------------|
| Тест-раннер (бэк) | отсутствует | `pytest` нет; `coverage` и `nose` есть, но не подключены, `nose` несовместим с Python 3.12 |
| Python-линтер | отсутствует | ни ruff, ни black, ни flake8 |
| Docker | отсутствует | контейнеризации нет |
| E2E (Playwright / Cypress) | отсутствует | |
| IaC (Terraform / Pulumi / CDK) | отсутствует | |

Добавление любого из них — отдельная задача с явным согласием разработчика, а не побочный эффект работы над фичей.
