# Технологический стек

**Назначение:** на чём написан проект и зачем взята каждая часть. Версии — в `package.json`; что менялось от выпуска к выпуску — `CHANGELOG.md` и git.

- **Язык и среда — TypeScript, Bun.** Bun — рантайм, менеджер пакетов и тесты; монорепо на workspaces: `platform/*`, `backend/*`, `frontend/app`, `frontend/*/*`, `runners/*`, `authoring/*`.
- **Платформа — `dmg-core`** (git-тег, D-61). На ней написан весь код проекта: сущность объявляется один раз манифестом, из него выводятся типы, граф приложения, проверки архитектуры (`bun run arch:check`) и состояние `docs/state/`. Форма проекта — `monorepo` (D-OS-2). Вход — `node_modules/dmg-core/llms.txt`; решения и правила — `bunx dmg-core docs show <ID>`.
- **UI — `dmg-ui`** (git-тег, D-OS-7). Сторис, экраны и уведомления объявляются манифестами, одни на все каналы; канал — отдельный пакет представлений. Весь бот — на `dmg-ui`. Вход — `node_modules/dmg-ui/llms.txt`; UI-модуль проекта — [ui-module.md](../../guides/architecture/ui-module.md).
- **Люди — `open-users`** (git-тег, D-OS-25): модуль `user` и подключение к общему с polis сервису людей; роли и личка остаются у школы. Вход — `node_modules/open-users/docs/guides/connect.md`.
- **Полисы и дела — `open-polis`** (git-тег, D-OS-27): модули `polis` и `projects` и подключение к сервису polis. Вход — `node_modules/open-polis/docs/guides/connect.md`.
- **Telegram-бот — grammy** (`runners/bot`): приём апдейтов и Bot API; `markdown-to-telegram` — разметка сообщений. На проде апдейты приходят вебхуком на `Bun.serve` (`runners/bot/src/main.ts`), процессы держит pm2 (`pm2.config.cjs`).
- **Хранилище — JSON-файлы** в каталоге `DB_DIR` (`data/`), без СУБД: репозитории модулей — `backend/<m>/src` (люди — у `open-users`: сервис или файл); что защищено git и как работать с данными — [данные](../../guides/ops/data.md).
- **Валидация — valibot** и `@valibot/to-json-schema` `^1.8.0`: схемы входов и состояния; версия ниже теряет `hint` и `sensitive` в JSON Schema входов (D-119 `dmg-core`).
- **Импорт контента** — `authoring/w3school`: `openai` SDK (DeepSeek, `src/core/ai-service.ts`), cheerio, turndown — разбор внешних страниц в шаги курса.
- **Линтинг и форматирование — Biome**; архитектурные правила — `noRestrictedImports` и GritQL-плагины `dmg-core` (`node_modules/dmg-core/biome-plugins/*.grit`).
