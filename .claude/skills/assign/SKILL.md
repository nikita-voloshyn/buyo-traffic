---
name: assign
description: "Assign agents and skills to a plan's tasks, producing docs/plans/<feature>-dispatch.md. Run after /plan. Триггеры: 'назначить агентов', 'диспатч', 'assign', 'распределить задачи'."
version: 0.1.0
---

# /assign

Назначение агентов и порядка выполнения для запланированной фичи в buyo-traffic.

## Steps

0. **Read project charter (mandatory first step)**

   До обращения к файлу плана прочитай устав проекта и текущее состояние. Делай это каждый прогон — никогда не полагайся на память прошлой сессии.

   Файлы устава:
   - `CLAUDE.md` — правила архитектуры, подход, состав агентов
   - `docs/agentic-system.md` — домены агентов, владение файлами, команды проверки

   Требования (читать, если файл существует):
   - `docs/tz/*.md` — техническое задание на фичу. Это **источник требований**, приоритетный над пересказом в `CLAUDE.md`. Для текущей фичи — `docs/tz/traffic-price-columns.md`: формулы, граничные кейсы E-1…E-9, критерии приёмки, решения D-1…D-3. Только для чтения: ни один агент его не правит.

   Долговременное состояние (читать, если файл существует):
   - `docs/state/decisions.md`, `docs/state/open-questions.md`, `docs/state/glossary.md`

   Если `CLAUDE.md` отсутствует — остановись и предложи запустить `/setup-agents`.

1. **Find plan files**

   Перечисли файлы в `docs/plans/`, подходящие под `*-plan.md`.

   - Ничего не найдено: сообщи, что планов нет, и предложи сначала запустить `/plan`. Остановись.
   - Найден ровно один: используй его.
   - Найдено несколько: перечисли и спроси разработчика, какой план диспатчить. Дождись ответа.

2. **Read the plan**

   Прочитай выбранный план. Извлеки таблицу задач, зависимости, таймбоксы и доменные назначения.

3. **Read agent capabilities**

   Прочитай `docs/agentic-system.md` — там полный состав агентов и их возможности.

   Доступные агенты:

   - **Backend API Agent** (`backend-api`) — HTTP-слой FastAPI, форма ответа, агрегация в `orders.py`
     - Owns: `backend/app/routers/**`, `backend/app/utils/orders.py`, `backend/app/utils/misc.py`, `backend/app/utils/enums.py`, `backend/__main__.py`, `backend/config.py`
     - Forbidden: `backend/app/db/**`, `backend/migration/**`, `frontend/**`, `database/**`, `backend/requirements.txt`, `README.md`
     - Verification: `python3 -m compileall -q backend/app backend/config.py backend/__main__.py`, импорт-смоук роутеров, `curl` на `/docs` и `/openapi.json`
   - **Database Agent** (`database`) — модели SQLAlchemy 2.0 async, слой `Repo`, миграции Alembic
     - Owns: `backend/app/db/**`, `backend/migration/**`, `backend/alembic.ini`
     - Forbidden: `backend/app/routers/**`, `backend/app/utils/**`, `frontend/**`, `database/**`, `README.md`
     - Verification: `alembic heads`, `alembic check`, `alembic upgrade head --sql`, `python3 -m compileall -q backend/app/db backend/migration`
   - **Frontend Traffic Agent** (`frontend-traffic`) — React 19 + MUI 7 SPA, таблица `/traffic`
     - Owns: `frontend/src/**` (кроме тестов), `frontend/index.html`, `frontend/vite.config.ts`, `frontend/eslint.config.js`, `frontend/package.json`
     - Forbidden: `backend/**`, `database/**`, `**/*.test.ts(x)`, `**/*.spec.ts(x)`, `frontend/src/test/**`, `README.md`
     - Verification: `cd frontend && npm run lint`, `cd frontend && npm run typecheck`, `cd frontend && npm run build`
   - **Testing Agent** (`testing`) — тесты и тестовая инфраструктура (vitest на фронте настроен; pytest на бэке отсутствует)
     - Owns: `**/*.test.ts(x)`, `**/*.spec.ts(x)`, `frontend/src/test/**`, `backend/tests/**`
     - Forbidden: `frontend/src/**` (нетестовые), `backend/app/**`, `database/**`, `README.md`
     - Verification: `cd frontend && npm run test` (базово 15 тестов проходят); для бэка — проверка наличия pytest, после явного добавления `python -m pytest -q`
   - **Security Backend Agent** (`security-backend`) — **review-only**, никогда не исполнитель
     - Owns: `docs/security/backend/**`
     - Forbidden: любой исходный файл репозитория, включая весь `backend/`
   - **Security Frontend Agent** (`security-frontend`) — **review-only**, никогда не исполнитель
     - Owns: `docs/security/frontend/**`
     - Forbidden: любой исходный файл репозитория, включая весь `frontend/`
   - **Reviewer Agent** (`reviewer`) — **review-only**, вызывается автоматически из `/execute` после каждой задачи-исполнителя
     - Owns: `docs/reviews/`
   - **Docs Agent** (`docs`) — документация компонентов
     - Owns: `docs/components/`, `docs/coverage.md`

4. **Read dispatch directives**

   Прочитай `.claude/agents/dispatch.md` и следуй его директивам по логике назначения и разрешению конфликтов. Топология воркспейса — supervisor; агента `handoff` в проекте нет.

5. **Research on uncertainty (mandatory gate)**

   Перед назначением агентов убедись, что каждое неочевидное назначение опирается на доказательства, а не на догадку. Исследование обязательно, если верно хотя бы одно:
   - Задача трогает библиотеку, в актуальной практике которой ты не уверен
   - Задача касается области, чувствительной к безопасности (authN/authZ, секреты, валидация ввода, CORS, миграции БД), и есть подходящий агент безопасности
   - Двое или более агентов могли бы обоснованно владеть одной задачей
   - Задача использует тулинг или паттерны, не описанные в `docs/components/`

   Процедура:
   1. **Context7** — `resolve-library-id` → `query-docs` с конкретным вопросом, выведенным из задачи (например: «FastAPI 0.115 CORSMiddleware with credentials», «MUI v7 sticky table footer cell alignment», «SQLAlchemy 2.0 async selectinload»)
   2. **Чтение кода** — `docs/components/`, `docs/coverage.md` и файлы, перечисленные в критериях приёмки задачи
   3. **Определение агента** — перечитай файлы кандидатов в `.claude/agents/`, чтобы подтвердить, что `owns`/`forbidden` подходят задаче

   Каждый нетривиальный вывод записывай в раздел `## Notes` диспатча, чтобы решение осталось проверяемым. Если неопределённость не снимается — помечай задачу для разработчика на шаге 8, а не назначай вслепую.

6. **Assign agents and skills**

   Для каждой задачи плана:
   - Назначь агента по совпадению домена. `owns` агента обязан покрывать домен задачи.
   - Назначь pre-скиллы: что выполнить до задачи (прочитать файлы, проверить предпосылки).
   - Назначь post-скиллы: что выполнить после (прогнать проверки, обновить статус, обновить документацию).
   - Если доменное назначение неоднозначно — помечай для ревью разработчиком.

   Доступные для назначения скиллы:
   - `/check` — прогон доступных проверок качества (lint, typecheck)
   - `/changelog` — сводка изменений сессии из git diff
   - `/phase` — выполнение текущей фазы плана разработки
   - `/deploy-check` — предсдаточный аудит: качество, секреты, зависимости, сборка
   - `/docs` — покрытие документацией: аудит, обновление, статус
   - `/migrate` — работа с миграциями Alembic
   - `/observability` — настройка экспорта OTLP-трейсов
   - `/setup-approach` — смена подхода к разработке в `CLAUDE.md`

7. **Group tasks by dependency level**

   Разложи задачи по группам выполнения:
   - **Group 1**: задачи без зависимостей
   - **Group 2**: задачи, зависящие только от задач Group 1
   - **Group N**: задачи, зависящие только от задач более ранних групп

8. **Present for review**

   Покажи разработчику полную таблицу назначений:

   ```
   Group 1 (independent)
   | Task | Agent | Pre-skills | Post-skills | Status |
   |------|-------|------------|-------------|--------|

   Group 2 (after Group 1)
   | Task | Agent | Pre-skills | Post-skills | Status |
   |------|-------|------------|-------------|--------|
   ```

   Все задачи стартуют со статусом `Pending`.

9. **GATE: Wait for approval**

   Попроси разработчика проверить назначения. Он может:
   - Одобрить как есть
   - Переназначить любую задачу другому агенту
   - Добавить или убрать pre/post-скиллы
   - Переставить группы

   Не продолжай, пока разработчик явно не одобрил. Это жёсткий гейт.

10. **Flip plan status to Approved**

    До записи диспатча обнови файл плана: замени `**Status:** Draft` на `**Status:** Approved` в `docs/plans/<slug>-plan.md`. Сохрани файл.

    Если в плане нет строки `**Status:**` (старые планы) — вставь `**Status:** Approved` прямо под заголовком `# Plan:`.

    Это переключение — единственный источник истины по одобрению. `/execute` перекрёстно проверяет и план, и диспатч.

11. **Save dispatch file**

    После одобрения выведи slug из имени файла плана (`my-feature-plan.md` → `my-feature`).

    Запиши `docs/plans/<slug>-dispatch.md` в этом формате:

    ```markdown
    # Dispatch: <Feature Name>

    **Plan:** `<slug>-plan.md`
    **Date:** <YYYY-MM-DD>
    **Status:** Approved

    ## Execution Order

    ### Group 1 (independent)

    | Task | Agent | Pre-skills | Post-skills | Status |
    |------|-------|------------|-------------|--------|
    | ... | ... | ... | ... | Pending |

    ### Group 2 (after Group 1)

    | Task | Agent | Pre-skills | Post-skills | Status |
    |------|-------|------------|-------------|--------|
    | ... | ... | ... | ... | Pending |

    ## Notes
    - <обоснование неочевидных назначений>
    - <какие двусмысленности были помечены и как разрешены>
    - <результаты исследования из шага 5>
    ```

12. **Confirm**

    Выведи путь к сохранённому диспатчу и предложи запустить `/execute`.

## Rules

- Шаг 0 (чтение устава) выполняется каждый раз — без исключений и без кэширования.
- Единственное допустимое изменение файла плана — переключение `**Status:** Draft` на `**Status:** Approved` на шаге 10. Таблицы задач, риски и цель отсюда не правятся никогда.
- Неоднозначные назначения помечаются для разработчика, а не угадываются.
- Все задачи стартуют со статусом `Pending`. Другой начальный статус недопустим.
- Группы задают порядок зависимостей, а не параллелизм. Выполнение идёт по одной сессии за раз.
- Агент никогда не получает задачу вне своего `owns`.
- Агент никогда не трогает файлы из своего `forbidden`.
- `security-backend`, `security-frontend` и `reviewer` — review-only. Они никогда не назначаются исполнителями.
- Если не уверен во фреймворке, паттерне или разделении домена — исследуй через Context7 и код до назначения, не угадывай. Вывод записывай в `## Notes`.
