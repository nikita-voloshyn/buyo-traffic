---
name: deploy-check
description: "Pre-handover audit: quality pipeline, secrets scan, dependency audit, build, git hygiene. Триггеры: 'deploy check', 'предсдаточная проверка', 'готово к сдаче', 'аудит перед сдачей'."
version: 0.1.0
---

# /deploy-check

Предсдаточный аудит buyo-traffic.

Проект — тестовое задание, а не задеплоенный сервис. «Deploy» здесь означает «сдать работу»: репозиторий должен разворачиваться по `README.md` и не содержать посторонних артефактов.

## Steps

1. **Run /check**

   Сначала прогони конвейер качества (процедура `/check`): фронтовый линт, тайпчек, сборка, синтаксический гейт бэкенда. Если что-то падает — остановись здесь.

2. **Secrets scan**

   ```bash
   grep -rEn 'API_KEY|SECRET_KEY|PASSWORD|PRIVATE_KEY|Bearer [A-Za-z0-9._-]{12,}' \
     --include='*.ts' --include='*.tsx' --include='*.py' backend frontend \
     | grep -v node_modules | grep -v '\.env\.example'
   ```

   Отдельно проверь, что ни один `.env` не попал под контроль версий:

   ```bash
   git ls-files | grep -E '(^|/)\.env($|\.)' | grep -v example
   ```

   Ожидается пустой вывод (в `.gitignore` уже есть `**/.env` с исключением `!**/.env.example`). Любая находка — **стоп и флаг**.

3. **Dependency audit**

   Фронт (требует `frontend/node_modules`):

   ```bash
   cd frontend && npm audit --audit-level=high
   ```

   Бэк — только если `pip-audit` доступен в окружении. **Не добавляй его в `backend/requirements.txt`**:

   ```bash
   pip-audit -r <(iconv -f UTF-16 -t UTF-8 backend/requirements.txt)
   ```

   Сообщи о найденных high/critical. Не запускай `npm audit fix` — это меняет lock-файл и `package.json` чужого задания.

4. **Build verification**

   ```bash
   cd frontend && npm run build
   ```

   Убедись, что сборка проходит без ошибок. `frontend/dist/` в `.gitignore` — артефакты сборки коммитить не нужно.

5. **README reproducibility**

   `README.md` — это инструкция, по которой работу будут проверять. Пройди её глазами и подтверди, что она всё ещё верна:
   - Восстановление базы: `createdb` + `psql -f database/database.sql`
   - Бэк: `cd backend`, venv, `pip install -r requirements.txt`, `python __main__.py` → `http://localhost:8000/docs`
   - Фронт: `cd frontend`, `npm ci`, `npm run dev` → `http://localhost:5173/login`, вход `owner` / `owner`, затем `/traffic`
   - И фронт, и бэк используют `localhost`, а не `127.0.0.1` — авторизация идёт через куку

   Если работа что-то из этого изменила, а `README.md` не обновлён — это находка. Правку `README.md` согласовывай с разработчиком отдельно: файл относится к исходному заданию.

6. **Git status**

   ```bash
   git status --porcelain
   ```

   Проверь:
   - Нет непреднамеренно изменённых файлов задания (`README.md`, `backend/**`, `frontend/**`, `database/**`) вне скоупа работы
   - Нет неотслеживаемого мусора: `.venv/`, `node_modules/`, `dist/`, `__pycache__/`, `*.log`, `.env`
   - `.claude/settings.local.json` не попал в индекс (он в `.gitignore`)

7. **Report**

   | Проверка | Статус |
   |----------|--------|
   | Конвейер качества | Pass / Fail |
   | Сканирование секретов | Clean / Found |
   | `.env` под контролем версий | Clean / Found |
   | Аудит зависимостей | Clean / Vulnerabilities / N/A |
   | Сборка | Pass / Fail |
   | Соответствие README | OK / Расхождения |
   | Чистота git | Clean / Dirty |

   Все проверки прошли: **готово к сдаче.**
   Что-то упало: **не готово** — перечисли, что нужно починить.
