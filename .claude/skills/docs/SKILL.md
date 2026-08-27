---
name: docs
description: "Maintain project documentation coverage: audit all components, update specific docs, or check coverage status. Триггеры: 'docs audit', 'обнови документацию', 'docs status', 'покрытие документацией'."
version: 0.1.0
---

# /docs

Ведение покрытия документацией. Каждый компонент должен быть описан так, чтобы другие агенты читали документацию вместо разбора исходников.

Три операции — Claude определяет нужную по запросу либо уточняет:

- **`/docs audit`** — полный обход: найти все компоненты, создать или обновить их документацию, перестроить реестр покрытия
- **`/docs update <path>`** — обновить документацию для одного пути
- **`/docs status`** — проверить состояние покрытия без изменений

---

## /docs audit

Полный обход проекта. Создаёт или обновляет всю документацию компонентов и перестраивает реестр покрытия.

### Steps

1. **Read existing registry.** Прочитай `docs/coverage.md`, если он есть. Если нет — начни с пустого реестра.

2. **Determine component scope.** Прочитай определения агентов в `.claude/agents/` и извлеки список `Owns` из раздела Domain каждого. Пропусти сам агент `docs` (он владеет `docs/components/` и `docs/coverage.md` — это выходная документация, а не исходники), а также review-only агентов `reviewer`, `security-backend`, `security-frontend` — их `owns` тоже указывает на документацию. Остальные владения задают, какие исходники нуждаются в документации.

   Фактически это:
   - `backend/app/routers/**`, `backend/app/utils/*.py`, `backend/__main__.py`, `backend/config.py` (`backend-api`)
   - `backend/app/db/**`, `backend/migration/**` (`database`)
   - `frontend/src/**` (`frontend-traffic`)

3. **Enumerate source files.** Для каждого владения перечисли файлы. Исключи:
   - Тесты: `*.test.*`, `*.spec.*`, `__tests__/`, `backend/tests/`
   - Сборку: `dist/`, `build/`, `.cache/`
   - Lock-файлы и зависимости: `*.lock`, `package-lock.json`, `node_modules/`, `.venv/`, `__pycache__/`
   - Документацию: `docs/`, `docs/**`
   - Дамп базы: `database/**`

4. **Check status for each file.** Для каждого исходника:
   - `git log -1 --format="%ad" --date=short -- <path>` — дата последнего изменения
   - Найди файл в существующем реестре, чтобы определить текущий статус

   Если репозиторий не содержит коммитов для файла, `git log` вернёт пусто — записывай `—`. Никогда не подставляй время файловой системы.

5. **Process each file by status:**
   - **`Current`** — пропустить
   - **`Stale`** — прочитать существующий doc-файл и исходник, обновить только те разделы, которых коснулись изменения
   - **`Missing`** — прочитать исходник, вывести назначение и интерфейс компонента, написать новый doc-файл

6. **Write doc files.** Сохраняй в `docs/components/<slug>.md`. Slug выводится из пути к исходнику: нижний регистр, разделители пути и пробелы → дефисы, спецсимволы убираются, длина обрезается до 60 символов. При обрезке или коллизии slug добавь 6 hex-символов стабильного хэша полного пути. Пример: `frontend/src/pages/Traffic/Traffic.tsx` → `frontend-src-pages-traffic-traffic.md`.

   Формат doc-файла:

   ```
   ---
   component: <ComponentName>
   source: <relative/path/to/source>
   agent: <owning-agent-name>
   updated: YYYY-MM-DD
   ---

   # <ComponentName>

   ## Purpose
   <1–3 предложения: что делает компонент и зачем существует.>

   ## Public Interface
   <Основные экспортируемые функции, классы, эндпоинты или команды с сигнатурами и однострочными описаниями.>

   ## Inputs and Outputs
   <Для каждой значимой операции: что принимает, что возвращает, что читает или пишет, условия ошибок.>

   ## Dependencies
   <От каких компонентов зависит. Формат: - `ComponentName` — `docs/components/<slug>.md` — причина.>

   ## Key Decisions
   <Неочевидные решения реализации и почему выбрано именно так.>

   ## Known Limitations
   <Что не доделано, отложено или намеренно упрощено. Здесь же помечай, если компонент относится к исходному скаффолду тестового задания.>
   ```

7. **Rebuild the coverage registry.** После обработки всех файлов перезапиши `docs/coverage.md` с нуля:

   ```
   # Documentation Coverage Registry

   **Last full audit:** YYYY-MM-DD
   **Coverage:** N/T documented (X%)

   ## Registry

   | Component | Source path | Doc file | Last doc update | Source last modified | Status |
   |-----------|-------------|----------|-----------------|----------------------|--------|
   | <name> | `<source>` | `docs/components/<slug>.md` | YYYY-MM-DD | YYYY-MM-DD | Current |
   ```

   Как считать колонки:
   - **Last doc update:** `git log -1 --format="%ad" --date=short -- docs/components/<slug>.md` (или `—`, если файл новый и не закоммичен)
   - **Source last modified:** `git log -1 --format="%ad" --date=short -- <source-path>`
   - **Status:** `Current`, если дата документа >= даты исходника; `Stale`, если исходник новее; `Missing`, если doc-файла нет

8. **Print summary:**
   ```
   Docs audit complete.
   Created: N  |  Updated: N  |  Skipped (current): N
   Coverage: N/T (X%)
   ```

### Rules
- Никогда не изменяй исходные файлы
- Никогда не пиши в `docs/plans/`, `docs/reviews/`, `docs/security/`, `docs/state/`
- Все даты — через `git log`, никогда через mtime файловой системы
- Пиши документацию на уровне абстракции, полезном другим агентам, а не переписывай исходник
- Если файл слишком велик для одного чтения, начни с его экспортов и публичного интерфейса. `Traffic.tsx` (566 строк) и `orders.py` — как раз такие случаи

---

## /docs update <path>

Обновление документации для одного пути без полного аудита.

### Steps

1. **Accept the path.** Если путь не указан, спроси: «Какой файл или каталог документируем? Укажи путь относительно корня проекта.»

2. **Verify the path exists.** Если нет — сообщи и остановись.

3. **Get source modification date.** `git log -1 --format="%ad" --date=short -- <path>`.

4. **Look up the path in `docs/coverage.md`:**
   - `Current` — сообщи, что документ актуален, покажи путь к нему и спроси, нужно ли принудительное обновление
   - `Stale` — обновляй
   - `Missing` или нет в реестре — создавай

5. **Read source (and existing doc if Stale).** Запиши или обнови `docs/components/<slug>.md` по формату из раздела audit.

6. **Update the registry.** Обнови соответствующую строку в `docs/coverage.md` либо добавь её, если её нет.

7. **Report:** `Updated docs/components/<slug>.md — Missing → Current` (или `Stale → Current`).

---

## /docs status

Быстрая сводка покрытия — без записи.

### Steps

1. **Read `docs/coverage.md`.** Если файла нет — сообщи, что реестра нет, и предложи сначала запустить `/docs audit`. Остановись.

2. **Count rows by status:** Current, Stale, Missing.

3. **Print summary:**
   ```
   Documentation Coverage
   Last full audit: YYYY-MM-DD

   Status     | Count |   %
   -----------|-------|----
   Current    |     N |  X%
   Stale      |     N |  X%
   Missing    |     N |  X%

   Stale:
   - <ComponentName> — <source-path> (stale since YYYY-MM-DD)

   Missing:
   - <source-path>

   Запусти /docs audit для полного обновления или /docs update <path> для одного компонента.
   ```

4. **If all components are Current:** «Все N компонентов задокументированы и актуальны.»
