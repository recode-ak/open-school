# Данные пользователей: каталоги и скрипты

**Назначение:** что лежит в `data/`, что из этого защищено git, какими скриптами делать операции с данными. Правило сохранности и протокол опасной задачи — раздел «Данные пользователей» `AGENTS.md`; бэкап и восстановление — [backup.md](./backup.md).

Данные БД — JSON-файлы в `data/` (каталог задаётся переменной `DB_DIR`, по умолчанию `./data`).

## Каталоги

**Не защищены git** — живые данные, удаление или перезапись = безвозвратная потеря:

- `data/users/`, `data/members/`, `data/streams/`, `data/jobs/`, `data/wish/`, `data/questionnaires/`, `data/peer-review/`, `data/task/`, `data/bot/`; точный путь файла агрегата — `DATA_FILES` в `runners/assembly/src/data-layout.ts`, не по имени модуля;
- `data/conversations/` — снимки бесед `dmg-ui`, файл на собеседника, имя — sha256 собеседника; входит в бэкап;
- `data/links/` — ссылки на экраны бота: `open-school-bot/<код>.json` с адресом экрана; параметры адреса — данные человека; входит в бэкап;
- `data/backup/`, `data/backup-adhoc/` — снимки и ручные копии;
- `data/oplog/` — лог операций DMG, JSONL по дням; в бэкап не входит; хранится 90 дней — старше бот удаляет сам (D-86 пакета); чтение — `bun run oplog`;
- `data/replay/` — записи отсева повторов команд DMG, TTL 24 ч (D-56 пакета `dmg-core`); в бэкап не входит, просроченные удаляет сам бот.

**Защищены git** (контент) — перечень и проверка `git ls-files` в `AGENTS.md` «Данные пользователей»; с ними обычный gitflow, но незакоммиченные правки не затирать.

## Скрипты и команды

Использовать их, а не ручные операции:

- `bun run backup` (= `bash scripts/backup.sh <причина>`) — **системный** бэкап в `data/backup/` (ротация, offsite; server-ops). `bun run backup:adhoc <причина> <путь...>` (или `--courses`) — ручная копия «на всякий случай» в `data/backup-adhoc/`: в ротацию и offsite не попадает.
- Точечные операции — скрипты `scripts/` (`distribute-lesson.ts`, `distribute-mentor.ts`, `update-stream-snapshot.ts`, `list-lessons.ts`), а не ручная правка JSON.
  - `update-stream-snapshot.ts` — привести идущий поток к текущей версии модуля через UC `stream` (предпросмотр → подтверждение → применение, `--dry-run` — только предпросмотр); перед применением на живых данных — остановить бота и `bun run backup`.
- `scripts/user-split.ts` — перенос роли автора и лички бота из `users/users.json` в `members/members.json` и обратно (`--rollback`); без `--apply` — только предпросмотр, `DB_DIR` обязателен. На живых данных — только по [user-split.md](./user-split.md).
- Ручной вызов UC — `APP_DATA_DIR=<каталог> bunx dmg-core call <модуль>.<uc> --input '<json>' --user <uuid> [--live]` (гайд — `node_modules/dmg-core/docs/guides/call.md`; фабрика — `scripts/call-app.ts`, секция `call` в `.dmg/config.json`).
  - Каталог данных — только `APP_DATA_DIR`; корень живых данных `data` (на проде — `/srv/open-school/data`, тот же относительный путь) защищён: без `--live` вызов отказывает до загрузки приложения. `data/fixtures` лежит внутри `data` и тоже требует `--live`, поэтому проверка на фикстурах — **на копии вне `data/`** (`cp -a data/fixtures <каталог вне data>`), `--live` не ставить.
  - **`--live`** (живой каталог) — только с явного подтверждения Нурболата именно на этот вызов: бот остановлен (`pm2 stop o-school-bot`), перед вызовом — `bun run backup`; команда пишет в живые JSON и запускает реакции других модулей.
  - Вызывающий — явный `--user` (умолчания нет); неизвестный uuid — отказ, не гость. Вывод несёт данные целиком, в том числе личные: в общие каналы не вставлять; операция пишется в лог операций с каналом `cli`.
  - Фабрика отказывает командам, чью Telegram-часть делает только бот (тема, уведомления, группа: `stream.createStream`, `stream.completeStream`, `stream.dropStudent` и др.) — их выполняют через бота.
- `bun run seed:fixtures` и `DB_DIR=./data/fixtures` — тестовые фикстуры; генерацию и seed — никогда в сторону реальных данных.
- `bun run start:prod` / `start:prod:stop` / `start:prod:restart` — прод под pm2; перезапуск влияет на живой сервис.
