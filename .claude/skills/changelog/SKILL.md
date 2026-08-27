---
name: changelog
description: "Generate a session changelog from git diff, grouped by agent domain. Триггеры: 'changelog', 'что изменилось', 'сводка сессии', 'diff summary'."
version: 0.1.0
---

# /changelog

Сводка изменений текущей сессии в buyo-traffic.

## Steps

1. **Gather changes**

   ```bash
   git status --porcelain
   git diff --stat
   git diff --cached --stat
   ```

   Если в репозитории уже есть коммиты сессии, добавь:

   ```bash
   git diff --stat HEAD~1..HEAD
   ```

   В этом репозитории коммитов может не быть вовсе — тогда единственный источник истины это `git status --porcelain` и `git diff`. Не выдумывай историю коммитов.

2. **Categorize changes**

   Сгруппируй файлы по типу:
   - **Added** — новые файлы
   - **Modified** — изменённые файлы
   - **Deleted** — удалённые файлы

   Затем сгруппируй по доменам агентов:
   - `backend-api`: `backend/app/routers/**`, `backend/app/utils/orders.py`, `backend/app/utils/misc.py`, `backend/app/utils/enums.py`, `backend/__main__.py`, `backend/config.py`
   - `database`: `backend/app/db/**`, `backend/migration/**`, `backend/alembic.ini`
   - `frontend-traffic`: `frontend/src/**`, `frontend/index.html`, `frontend/vite.config.ts`, `frontend/eslint.config.js`, `frontend/package.json`
   - `testing`: `**/*.test.ts(x)`, `**/*.spec.ts(x)`, `backend/tests/**`, `frontend/src/test/**`
   - `security-backend`: `docs/security/backend/**`
   - `security-frontend`: `docs/security/frontend/**`
   - `reviewer`: `docs/reviews/**`
   - `docs`: `docs/components/**`, `docs/coverage.md`
   - конвейер: `docs/plans/**`
   - память: `docs/state/**`

3. **Flag boundary violations**

   Отдельно вынеси файлы, попавшие в изменения вопреки правилам:
   - Любая правка `README.md`, `database/**`, `backend/requirements.txt`, `frontend/package.json` — эти файлы относятся к исходному тестовому заданию
   - Любой файл, изменённый агентом, у которого он в `forbidden`

   Если таких файлов нет, так и напиши — это тоже полезная информация.

4. **Write entry**

   Оформи как запись changelog:

   ```markdown
   ## [Session] <YYYY-MM-DD>

   ### Added
   - ...

   ### Changed
   - ...

   ### Fixed
   - ...
   ```

   Фокус на **зачем**, а не **что**. Описывай назначение изменений, а не имена файлов.

5. **Output**

   Выведи запись в терминал. Не пиши в файл, если разработчик не попросил.
