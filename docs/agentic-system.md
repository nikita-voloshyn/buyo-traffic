# buyo-traffic — Agentic System

> Сгенерировано автоматически. Не редактируй вручную — перезапусти `/setup-agents`, чтобы перегенерировать.

## Overview

Документ описывает мультиагентную систему разработки, настроенную для **buyo-traffic** — внутренней админ-панели команды медиабаинга (тестовое задание BUYO).

**Топология: supervisor.** Назначением задач владеет агент `dispatch`. Агента `handoff` в этом воркспейсе нет — peer-to-peer передача между исполнителями не используется.

### Текущая цель системы

Добавить две колонки в конец таблицы `/traffic` — «Цена fact-max» (визуальный индикатор `Цена fact = Спенд / Апрувы` против `Цена max = Сред. чек $ × 25%`) и «Минус» (перерасход `(Цена max − Цена fact) × Апрувы` при `fact > max`) — с отрисовкой в строках данных и в сводной строке футера «Итого».

Все нужные данные уже есть в ответе `/api/offers/traffic` (`row.first.spend`, `row.first.approves_count`, `row.first.usd_median`). Изменения схемы БД и бэкенда фича не требует. Литеральные 25 % в «Цене max» — зафиксированное решение, см. `docs/state/decisions.md`.

## Architecture

```mermaid
flowchart TD
    subgraph impl["Исполнители (пишут код)"]
        backend_api["backend-api<br/>(opus)"]
        database["database<br/>(opus)"]
        frontend_traffic["frontend-traffic<br/>(sonnet)"]
        testing["testing<br/>(sonnet)"]
    end

    subgraph review["Review-only (пишут только в docs/)"]
        security_backend["security-backend<br/>(opus)"]
        security_frontend["security-frontend<br/>(sonnet)"]
        reviewer["reviewer<br/>(sonnet)"]
    end

    subgraph orch["Оркестрация и документация"]
        dispatch["dispatch<br/>(sonnet)"]
        docs["docs<br/>(sonnet)"]
    end

    backend_api --> be_routers["backend/app/routers/**"]
    backend_api --> be_utils["backend/app/utils/{orders,misc,enums}.py"]
    backend_api --> be_entry["backend/__main__.py, config.py"]

    database --> db_layer["backend/app/db/**"]
    database --> db_mig["backend/migration/**, alembic.ini"]

    frontend_traffic --> fe_src["frontend/src/**"]
    frontend_traffic --> fe_cfg["frontend/{index.html,vite.config.ts,eslint.config.js,package.json}"]

    testing --> test_files["**/*.test.ts(x), **/*.spec.ts(x)"]
    testing --> test_cfg["backend/tests/**, frontend/src/test/**"]

    security_backend --> sec_be["docs/security/backend/**"]
    security_frontend --> sec_fe["docs/security/frontend/**"]
    reviewer --> rev["docs/reviews/**"]
    dispatch --> disp["docs/plans/*-dispatch.md"]
    docs --> comp["docs/components/, docs/coverage.md"]
```

## Agents

### Backend API Agent

- **Модель:** `opus` · **Цвет:** blue · **Роль:** исполнитель
- **Домен:** HTTP-слой FastAPI, форма ответа API, агрегационный конвейер в `orders.py`, подключение JWT-зависимости, точка входа и конфиг
- **Файл:** `.claude/agents/backend-api.md`

**Owns:**
- `backend/app/routers/**`
- `backend/app/utils/orders.py`
- `backend/app/utils/misc.py`
- `backend/app/utils/enums.py`
- `backend/__main__.py`
- `backend/config.py`

**Forbidden from:**
- `backend/app/db/**`
- `backend/migration/**`, `backend/alembic.ini`
- `frontend/**`
- `database/**`
- `backend/requirements.txt`
- `README.md`

**Verification:**
- `python3 -m compileall -q backend/app backend/config.py backend/__main__.py`
- `cd backend && source .venv/bin/activate && python -c "from app.routers.offers import offers; from app.routers.auth import auth; print('imports ok')"`
- `curl -s -o /dev/null -w '%{http_code}\n' http://localhost:8000/docs`
- `curl -s http://localhost:8000/openapi.json | python3 -m json.tool > /dev/null`

---

### Database Agent

- **Модель:** `opus` · **Цвет:** cyan · **Роль:** исполнитель
- **Домен:** асинхронные модели SQLAlchemy 2.0, слой запросов `Repo`, фабрика сессий, миграции Alembic
- **Файл:** `.claude/agents/database.md`

**Owns:**
- `backend/app/db/**` (`models.py`, `repo.py`, `db.py`)
- `backend/migration/**`
- `backend/alembic.ini`

**Forbidden from:**
- `backend/app/routers/**`
- `backend/app/utils/**`
- `backend/__main__.py`, `backend/config.py`
- `frontend/**`
- `database/**`
- `README.md`

**Verification:**
- `python3 -m compileall -q backend/app/db backend/migration`
- `cd backend && source .venv/bin/activate && alembic heads`
- `cd backend && source .venv/bin/activate && alembic check`
- `cd backend && source .venv/bin/activate && alembic upgrade head --sql > /dev/null`

> Текущая фича изменений схемы **не требует**. Этот агент обязан оспаривать любую задачу, предлагающую миграцию ради колонок «Цена fact-max» и «Минус».

---

### Frontend Traffic Agent

- **Модель:** `sonnet` · **Цвет:** green · **Роль:** исполнитель
- **Домен:** React 19 + MUI 7 SPA — страница `/traffic`, колонки, строки, футер «Итого», фильтры, Redux-стор, axios-клиент, стили, тулинг Vite/ESLint
- **Файл:** `.claude/agents/frontend-traffic.md`

**Owns:**
- `frontend/src/**` (кроме тестовых файлов)
- `frontend/index.html`
- `frontend/vite.config.ts`
- `frontend/eslint.config.js`
- `frontend/package.json`

**Forbidden from:**
- `backend/**`
- `database/**`
- `**/*.test.ts`, `**/*.test.tsx`, `**/*.spec.ts`, `**/*.spec.tsx`
- `frontend/src/test/**`
- `README.md`

**Verification:**
- `cd frontend && npm run test` — базово 15 тестов проходят (единственная зелёная проверка)
- `cd frontend && npm run lint` — базово падает: 18 ошибок, 6 предупреждений
- `cd frontend && npm run typecheck` — `tsc -b`, базово падает: 8 ошибок
- `cd frontend && npm run build` — проходит

**Ключевые файлы домена:**

| Файл | Строк | Что внутри |
|------|-------|------------|
| `frontend/src/pages/Traffic/Traffic.tsx` | 566 | фильтры, `visibleCols`, `sortedData`, `displayedData`, `summary` useMemo, `<TableFooter>` «Итого», ~13 вызовов `usePersistToLocalStorage` |
| `frontend/src/pages/Traffic/columns.ts` | 26 | `trafficColumns` — источник истины по порядку и заголовкам колонок |
| `frontend/src/pages/Traffic/TrafficRow/TrafficRow.tsx` | 108 | мемоизированная строка, ячейки за гардой `visibleColumns.includes(...)` |
| `frontend/src/pages/Traffic/FiltersPopover/FiltersPopover.tsx` | 180 | переключатели видимости колонок и фильтры |
| `frontend/src/utils/math.ts` | 7 | `round`, `safeAvg`, `safePercentage`, `renderThree*` |

---

### Testing Agent

- **Модель:** `sonnet` · **Цвет:** yellow · **Роль:** исполнитель
- **Домен:** тесты и тестовая инфраструктура
- **Файл:** `.claude/agents/testing.md`

**Owns:**
- `**/*.test.ts`, `**/*.test.tsx`, `**/*.spec.ts`, `**/*.spec.tsx`
- `backend/tests/**`
- `frontend/src/test/**`

**Forbidden from:**
- `frontend/src/**` (нетестовые файлы)
- `backend/app/**`, `backend/__main__.py`, `backend/config.py`, `backend/migration/**`
- `database/**`
- `README.md`

**Verification:**
- `cd frontend && npm run test` — `vitest run`, базово 15 тестов в 2 файлах проходят
- `cd frontend && npm run typecheck`, `cd frontend && npm run lint` — тестовые файлы обязаны проходить те же проверки, что и продакшн-код
- Для бэкенда: `grep -iE '^pytest' <(iconv -f UTF-16 -t UTF-8 backend/requirements.txt) || echo 'pytest: NONE'`

> **Состояние тестовой инфраструктуры.** На фронте настроен vitest 4.1 + `@testing-library/react` 16.3 + jsdom 29; скрипты `npm run test` (`vitest run`) и `npm run test:watch`. Конфигурация тестов живёт в блоке `test:` файла `frontend/vite.config.ts` — **отдельного `vitest.config.ts` нет**. Setup-файл: `frontend/src/test/setup.ts`. Существующие тесты: `frontend/src/test/harness.test.tsx`, `frontend/src/utils/math.test.ts` — 15 тестов, все проходят.
>
> На бэкенде `pytest` отсутствует. Этот агент не устанавливает его молча — добавление оформляется отдельной задачей с явным согласием разработчика.
>
> **Известное пересечение владений:** `frontend/vite.config.ts` принадлежит `frontend-traffic` (это конфиг сборки), но содержит блок `test:`, относящийся к домену `testing`. Правило единственного писателя разрешает конфликт в пользу `frontend-traffic`: правки блока `test:` выполняет он, по запросу `testing`, оформленному через `/plan` + `/assign`. Это единственное пересечение в текущем составе агентов.

---

### Security Backend Agent

- **Модель:** `opus` · **Цвет:** red · **Роль:** review / research / advisory only
- **Домен:** ревью безопасности бэкенда — инъекции, валидация ввода, границы authN/authZ, SSRF, утечки в логи, хардкод секретов, JWT и куки, rate limiting
- **Файл:** `.claude/agents/security-backend.md`

**Owns:**
- `docs/security/backend/**`

**Forbidden from:**
- любой исходный файл репозитория, включая **весь** `backend/`
- `frontend/**`, `database/**`, `README.md`
- `docs/security/frontend/**`
- определения агентов и скиллов, `.claude/`

**Verification:** grep-проверки CORS, покрытия `Depends(auth_user)`, флагов кук, валидации JWT, конкатенации в SQL, опасных стоков; `semgrep` и `pip-audit`, если доступны в окружении (в проект не добавляются).

**Известная стартовая находка:** `backend/__main__.py` конфигурирует `CORSMiddleware` с `allow_origins=["*"]` вместе с `allow_credentials=True`. Спецификация Fetch/CORS запрещает такое сочетание, и Starlette не выставит `Access-Control-Allow-Origin` корректно. Это предсуществующий код скаффолда, а не дефект текущей фичи.

---

### Security Frontend Agent

- **Модель:** `sonnet` · **Цвет:** red · **Роль:** review / research / advisory only
- **Домен:** ревью безопасности фронтенда — XSS, CSP, clickjacking, CSRF со стороны клиента, SRI, клиентское хранение состояния, raw-HTML стоки, открытые редиректы, supply chain
- **Файл:** `.claude/agents/security-frontend.md`

**Owns:**
- `docs/security/frontend/**`

**Forbidden from:**
- любой исходный файл репозитория, включая **весь** `frontend/`
- `backend/**`, `database/**`, `README.md`
- `docs/security/backend/**`
- определения агентов и скиллов, `.claude/`

**Verification:** grep-проверки raw-HTML стоков, навигационных стоков, `localStorage`, конфигурации axios, переменных `VITE_`, сторонних скриптов, `target="_blank"` без `rel`; `npm audit --audit-level=high`, если `node_modules` установлен.

**Контекст:** токен авторизации живёт в httpOnly-куке — это правильный дизайн. `localStorage` используется активно (`usePersistToLocalStorage.tsx` и ~13 вызовов в `Traffic.tsx`), но это состояние UI и кэш выдачи, а не учётные данные. Находки обязаны различать эти две вещи.

---

### Dispatch Agent

- **Модель:** `sonnet` · **Цвет:** yellow · **Роль:** оркестрация
- **Домен:** назначение агентов и скиллов задачам плана
- **Файл:** `.claude/agents/dispatch.md`

**Owns:** `docs/plans/*-dispatch.md`

**Forbidden from:** исходный код, конфигурационные файлы, определения агентов и скиллов, `.claude/`

---

### Reviewer Agent

- **Модель:** `sonnet` · **Цвет:** cyan · **Роль:** review-only
- **Домен:** ревью со свежим контекстом после каждой задачи-исполнителя
- **Файл:** `.claude/agents/reviewer.md`

**Owns:** `docs/reviews/`

**Forbidden from:** весь продакшн-код под `owns` любого исполнителя, `docs/security/**`, `docs/plans/`, определения агентов и скиллов, `.claude/`, конфигурационные файлы, `README.md`, `database/**`

Вызывается автоматически из `/execute` (шаг 4h) после каждой задачи-исполнителя. Вердикт: Approve / Approve with nits / Request changes / Block.

---

### Docs Agent

- **Модель:** `sonnet` · **Цвет:** cyan · **Роль:** документация
- **Домен:** документация компонентов и реестр покрытия
- **Файл:** `.claude/agents/docs.md`

**Owns:** `docs/components/`, `docs/coverage.md`

**Forbidden from:** исходный код, `database/**`, `README.md`, `docs/plans/`, `docs/reviews/`, `docs/security/`, `docs/state/`, определения агентов и скиллов, `.claude/`, конфигурационные файлы

---

## Concurrency model

Система следует **правилу единственного писателя**: в рамках одной задачи код пишет ровно один агент-исполнитель. Остальные могут исследовать, ревьюить и советовать — писать в те же файлы они не могут.

| Роль | Что делает | Сколько на задачу |
|------|------------|-------------------|
| Implementer | пишет код, конфигурацию, миграции | ровно 1 |
| Fresh-context reviewer | вызывается `/execute` после каждой задачи-исполнителя; читает дифф без предыстории, пишет находки в `docs/reviews/` | ровно 1 |
| Reviewer (ad hoc) | читает диффы по запросу разработчика, помечает проблемы, не пишет в файлы исполнителя | 0 и более |
| Researcher / advisor | читает документацию, обращается к Context7, возвращает выводы | 0 и более |
| Security | review-only по своему слою, владеет `docs/security/` | 0 и более |

Обоснование: параллельно пишущие агенты принимают неявные и противоречащие друг другу решения о стиле, граничных случаях и границах модулей. Разделение задачи с одним владельцем на каждую часть сохраняет связность кода. Когда двое могли бы владеть одной задачей, `/plan` и `/assign` обязаны разделить или рассудить — но не назначать обоих исполнителями.

Правило обеспечивается на трёх уровнях:

1. `/plan` — разбивает задачи так, чтобы у каждой был ровно один доменный владелец.
2. `/assign` — отказывается назначать двух исполнителей на одну задачу; помечает неоднозначность для разработчика.
3. Агент `dispatch` — при двух кандидатах выбирает одного, а остальных переводит в режим только-ревью.

**Пересечений владений в текущем составе нет.** Разделение бэкенда проходит по границе `app/db/**` (агент `database`) против `app/routers/**` + `app/utils/**` (агент `backend-api`); фронт делится по границе «тестовый файл или нет» между `frontend-traffic` и `testing`. Агенты безопасности владеют только каталогами документации и по определению не могут конфликтовать с исполнителями.

## Development Workflow

```mermaid
flowchart LR
    Plan["/plan"] --> Dispatch["/assign"]
    Dispatch --> Review{"Проверка<br/>разработчиком"}
    Review -->|approve| Execute["/execute"]
    Review -->|change| Dispatch
    Execute --> TaskRev["reviewer<br/>после каждой задачи"]
    TaskRev -->|Approve| Execute
    TaskRev -->|Request changes| Execute
    Execute --> Report["report.md"]
```

1. **`/plan`** — совместно разложить фичу на задачи с доменными владельцами и таймбоксами. План пишется со `**Status:** Draft`.
2. **`/assign`** — назначить агентов и скиллы, сгруппировать по зависимостям, дождаться явного одобрения, переключить план в `**Status:** Approved`, записать диспатч.
3. **`/execute`** — двухуровневый гейт (и план, и диспатч должны быть `Approved`), затем последовательное выполнение с проверкой и ревью после каждой задачи-исполнителя, затем отчёт.

Все артефакты сохраняются в `docs/plans/` как аудит-след. Каждый скилл опционален.

## Documentation Layer

Агент `docs` ведёт `docs/components/` как быстрый справочник по компонентам. Прежде чем читать исходники, чтобы понять компонент:

1. Запусти `/docs status`, чтобы оценить состояние покрытия
2. Прочитай `docs/coverage.md`, чтобы найти doc-файл компонента
3. Прочитай doc-файл в `docs/components/`

Чтение исходника — запасной путь для незадокументированных или устаревших компонентов.

| Операция | Когда применять |
|----------|-----------------|
| `/docs audit` | после крупной работы над фичей — обойти все компоненты, закрыть пробелы |
| `/docs update <path>` | после изменения конкретного исходника |
| `/docs status` | быстрая проверка перед началом работы |
| `/setup-approach` | сменить подход к разработке в `CLAUDE.md` |

Подход к разработке можно переконфигурировать в любой момент через `/setup-approach`. Справочник со всеми доступными подходами — `docs/approaches-reference.md`.

---

## Skills

| Скилл | Назначение |
|-------|-----------|
| `/plan` | планирование фичи: декомпозиция на задачи с доменными владельцами |
| `/assign` | назначение агентов и порядка выполнения, гейт одобрения |
| `/execute` | выполнение одобренного диспатча задача за задачей, с ревью после каждой |
| `/check` | конвейер качества: фронтовый линт, тайпчек, сборка, синтаксический гейт бэкенда |
| `/changelog` | сводка изменений сессии из git, по доменам агентов |
| `/phase` | выполнение текущей фазы из `docs/development-plan.md` |
| `/deploy-check` | предсдаточный аудит: качество, секреты, зависимости, сборка, README |
| `/docs` | покрытие документацией: `audit`, `update <path>`, `status` |
| `/migrate` | миграции Alembic: статус, создание, применение, откат |
| `/observability` | настройка экспорта OTLP-трейсов сессий Claude Code |
| `/setup-approach` | смена подхода к разработке в `CLAUDE.md` |

Не сгенерированы намеренно: `/e2e` (Playwright и Cypress отсутствуют), `/container` (Docker отсутствует), `/infra` (Terraform, Pulumi и CDK отсутствуют), `/eval` (отключено при конфигурации).

## Hooks

Хуки описаны инлайн в `.claude/settings.json`.

### PostToolUse — авто-линт и синтаксический гейт

Срабатывает после `Edit` и `Write`, маршрутизирует по расширению файла:

```
frontend/**/*.{ts,tsx} → cd frontend && npx --no-install eslint --fix --config eslint.config.js "$CLAUDE_FILE_PATH"
backend/**/*.py        → python3 -m py_compile "$CLAUDE_FILE_PATH"
```

Линт запускается с рабочим каталогом `frontend/`, потому что flat-конфиг ESLint 9 резолвится относительно cwd. Если `frontend/node_modules` отсутствует, хук печатает подсказку `npm ci` вместо попытки тянуть ESLint из сети (`--no-install`).

Python-линтера в проекте нет, и он не добавляется. `py_compile` — только синтаксический гейт.

### Stop — сканирование секретов

Срабатывает при завершении сессии. Делает две вещи:

1. Проверяет, не попал ли `.env` в git-индекс (исключая `.env.example`)
2. Ищет в `backend/` и `frontend/` признаки хардкода секретов и небезопасных паттернов, отфильтровывая легитимные обращения к конфигу (`os.environ`, `process.env`, `import.meta.env`, `settings.`, `config.`)

Хук всегда завершается кодом 0 — он информирует, а не блокирует.

## Permissions

### Allow (`.claude/settings.local.json`, не коммитится)

- `Bash(git:*)`
- `Bash(gh pr:*)`
- `Bash(gh repo:*)`
- `Bash(npm:*)`
- `Bash(npx:*)`
- `Bash(python:*)`
- `Bash(python3:*)`
- `Bash(pip:*)`
- `Bash(psql:*)`
- `Bash(createdb:*)`
- `Bash(alembic:*)`

### Deny (`.claude/settings.json`, коммитится)

- `Read(.env)`
- `Read(.env.*)`
- `Read(secrets/**)`
- `Read(~/.ssh/**)`
- `Write(.env)`
- `Write(.env.*)`

## Plugins

- **context7** — обязателен. Все агенты сверяются с документацией через `resolve-library-id` → `query-docs` перед решениями по фреймворкам. Версии стека свежие, обучающие данные для них ненадёжны.
- **typescript-lsp** — навигация по типам и диагностика для фронта (TypeScript 5.8, React 19, MUI 7).
- **code-simplifier** — контроль сложности. Особенно уместен для `Traffic.tsx` (566 строк) и `orders.py`.
- **github** — работа с PR и issue через `gh`.
