---
name: observability
description: "Configure OpenTelemetry export from Claude Code sessions to a tracing backend (LangSmith, Langfuse, Jaeger or any OTLP collector). Триггеры: 'включить трейсинг', 'настроить observability', 'настроить otel', 'отправлять трейсы'."
version: 0.1.0
---

# /observability

Настройка экспорта OpenTelemetry из сессий Claude Code в проекте buyo-traffic. Claude Code уже умеет отдавать OTLP-трейсы, метрики и логи — этот скилл только пишет конфигурацию, которая направит их в бэкенд.

Скилл **не включает телеметрию сам по себе**. Он записывает шаблон переменных в `.env.example` и операционный документ `docs/observability.md`. Реальное включение — дело разработчика через его локальный `.env`.

## Background

При `CLAUDE_CODE_ENABLE_TELEMETRY=1` Claude Code автоматически отдаёт эти спаны:

| Спан | Что покрывает |
|------|---------------|
| `claude_code.interaction` | один ход диалога с разработчиком |
| `claude_code.llm_request` | один вызов модели (токены, id модели, латентность) |
| `claude_code.tool` | вызов инструмента или скилла (имя, длительность, успех) |
| `claude_code.hook` | выполнение хука (matcher, код возврата) |

Субагенты, запущенные через Task, вкладываются в родительский спан автоматически — дополнительной настройки не нужно.

## Steps

1. **Choose a backend**

   Спроси разработчика, какой бэкенд использовать:

   | Бэкенд | Хостинг | Стоимость | OTLP endpoint |
   |--------|---------|-----------|---------------|
   | LangSmith | SaaS | платно (есть free tier) | `https://api.smith.langchain.com/otel` |
   | Langfuse Cloud | SaaS | free tier | `https://cloud.langfuse.com/api/public/otel` |
   | Langfuse self-hosted | свой хост | бесплатно | `<your-host>/api/public/otel` |
   | Jaeger / Tempo / любой OTLP-коллектор | свой хост | бесплатно | `<your-collector>:4318` |
   | Disabled | — | — | — |

   Если выбрано `Disabled` — ничего не пиши и завершись одной строкой подтверждения.

2. **Collect credentials**

   Для SaaS-бэкендов спроси нужный ключ:
   - **LangSmith:** `LANGSMITH_API_KEY`. OTLP-заголовок — `x-api-key: <key>`.
   - **Langfuse Cloud:** `LANGFUSE_PUBLIC_KEY` + `LANGFUSE_SECRET_KEY`. OTLP-заголовок — `Authorization: Basic <base64(public:secret)>`.

   Для self-hosted спроси только URL. Учётные данные не предполагаются.

3. **Write `.env.example`**

   Внимание: в этом репозитории **два отдельных** файла окружения — `backend/.env.example` и `frontend/.env.example`, оба принадлежат исходному тестовому заданию, и оба читаются приложениями. Не дописывай телеметрию в них.

   Создай отдельный файл в корне репозитория: `.env.example`. Он относится к инструментарию разработки, а не к приложению.

   ```env
   # ---- Claude Code tracing (OpenTelemetry) ----
   CLAUDE_CODE_ENABLE_TELEMETRY=1
   CLAUDE_CODE_ENHANCED_TELEMETRY_BETA=1

   OTEL_SERVICE_NAME=buyo-traffic
   OTEL_RESOURCE_ATTRIBUTES=project=buyo-traffic,env=dev

   # Backend: <выбранный бэкенд>
   OTEL_EXPORTER_OTLP_ENDPOINT=<endpoint из шага 1>
   OTEL_EXPORTER_OTLP_HEADERS=<заголовок из шага 2>
   ```

   Никогда не пиши реальные значения секретов — только плейсхолдеры. Разработчик заполняет ключ локально, реальный `.env` остаётся в `.gitignore` (правило `**/.env` уже покрывает корневой `.env`).

4. **Write `docs/observability.md`**

   Создай `docs/observability.md` со следующим содержимым, подставив выбранный бэкенд. Это операционный документ: какие спаны смотреть, как включить, как проверить.

   ```markdown
   # Observability

   Проект экспортирует телеметрию сессий Claude Code по OpenTelemetry в <бэкенд>.

   Речь идёт о трейсинге **инструмента разработки**, а не приложения buyo-traffic. FastAPI-бэкенд и React-фронт телеметрию не отдают и своих зависимостей для этого не получают.

   ## Включить локально

   1. Скопируй `.env.example` в `.env` (в корне репозитория)
   2. Заполни блок с учётными данными
   3. Подгрузи файл в шелл перед запуском Claude Code:
      ```sh
      set -a; source .env; set +a
      claude
      ```

   ## Проверить, что работает

   Проведи короткую сессию Claude Code, затем в <бэкенде> отфильтруй по `service.name = buyo-traffic`. Ожидается хотя бы по одному спану каждого типа:

   - `claude_code.interaction` (один на ход разработчика)
   - `claude_code.llm_request` (один или больше на ход)
   - `claude_code.tool` (один на вызов инструмента или скилла)
   - `claude_code.hook` (при срабатывании хуков — в этом проекте это авто-линт после правок и сканирование секретов на Stop)

   ## На что смотреть

   - **Медленные ходы:** отсортируй `claude_code.interaction` по длительности. Провались во вложенные `claude_code.llm_request`, чтобы понять, где цена — в латентности модели, в инструментах или в обоих.
   - **Кручение инструментов:** сгруппируй `claude_code.tool` по `tool.name`. Повторяющиеся одинаковые вызовы внутри одного хода — признак петли или отсутствующего скилла.
   - **Падения хуков:** отфильтруй `claude_code.hook` по `status_code = ERROR`. В этом проекте частая причина — отсутствующий `frontend/node_modules`, из-за чего линт-хук не может отработать.
   - **Субагенты:** спаны инструмента `task` содержат вложенный трейс на каждого субагента. Дерево трейса показывает, что делал `reviewer` или агент безопасности.

   ## Выключить

   Убери `CLAUDE_CODE_ENABLE_TELEMETRY` (или поставь `0`). Перезапуск сервисов не нужен.
   ```

5. **Confirm**

   Выведи:
   - Путь к `.env.example` (создан или обновлён)
   - Путь к `docs/observability.md` (создан)
   - Одну строку напоминания: «Заполни учётные данные в `.env` (он в `.gitignore`). Перезапусти шелл или выполни `source .env`.»

   Предложи: «Прогони короткий `/check` или небольшую задачу, затем посмотри в <бэкенд>, дошли ли трейсы.»

## Rules

- Никогда не пиши реальные значения секретов в коммитируемые файлы. Только плейсхолдеры и ссылки.
- Не трогай `backend/.env.example` и `frontend/.env.example` — это файлы исходного тестового задания, читаемые приложениями. Телеметрия живёт в отдельном корневом `.env.example`.
- Корневой `.env.example` дописывается, а не перезаписывается — сохраняй существующие переменные.
- Если `.env.example` уже содержит блок трейсинга (маркер `# ---- Claude Code tracing`), обновляй его на месте, а не дублируй.
- `docs/observability.md` перезаписывается при каждом прогоне — это единый источник истины по текущему бэкенду, а не история.
- Скилл никогда не включает телеметрию на уровне сессии. Управление — у разработчика через локальный `.env`.
- Не добавляй OTLP-зависимости в `backend/requirements.txt` или `frontend/package.json`. Речь о телеметрии Claude Code, а не приложения.
