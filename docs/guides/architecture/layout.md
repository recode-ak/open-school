# Раскладка монорепо и состояние

**Назначение:** какие пакеты open-school на каких осях `dmg-core` лежат и что из приложения уже есть. Оси и форма `monorepo` — [layers.md](../../../node_modules/dmg-core/docs/reference/layers.md) пакета; места каталогов задаёт `.dmg/config.json` ([naming.md](./naming.md)).

---

## 1. Пакеты по осям

Форма `monorepo` (D-OS-2): каталог оси — пакет `workspaces` со своим `src/`; каждый импорт объявлен (ARC-14), между пакетами — только `exports` (ARC-15). Секция `gen` `.dmg/config.json` — домен и реализации, `layers` — места и пакеты слоёв фронта; из неё же читают генератор и `arch:check` (`OpenSchoolArch` в `scripts/domain-arch.ts`).

| Ось | Пакеты open-school |
|---|---|
| Фреймворк | `dmg-core`, `dmg-ui` — по git-тегу (D-61), в проекте только для чтения; как править — [commands.md](../ops/commands.md), «Подъём пакета платформы» |
| Внешние модули | `open-users` — люди (`user`), общий с polis, по git-тегу (D-OS-25): своей реализации в `backend/` нет, в домене школы — только `user/contract.ts` с реэкспортом пакета; источник людей выбирает `USERS_URL`. `open-polis` — полисы (`polis`) и дела (`projects`) приложения polis, так же (D-OS-27): договоры — `polis/contract.ts` и `projects/contract.ts`, источник выбирает `POLIS_URL` |
| Платформа приложения | `@o-scl/kernel` (`platform/kernel`, D-OS-3); `@o-scl/domain` (`platform/domain/src/<m>`, вход модуля — `@o-scl/domain/<m>/contract`); описание фронта `@o-scl/ui` (`platform/ui/src`, D-OS-7) |
| Реализации: бэк | `backend/<m>/src` (`@o-scl/be-<m>`, 1:1 с модулем домена) |
| Реализации: фронт | `frontend/<m>/logic/src` (`@o-scl/fe-<m>`) и `frontend/<m>/<канал>/src` (`@o-scl/fe-<m>-<канал>`); модули — каталоги `frontend/` (D-OS-7); общий код над доменом двух и более модулей — `frontend/app/src` (`@o-scl/fe-app`, слой `fe-app`, D-OS-8); канал бота Telegram в проекте — `chat` (D-OS-2), web-канал (`web-ui`) не подключён; как устроен — [frontend.md](./frontend.md) |
| Раннеры | сборка `@o-scl/assembly` (`runners/assembly`, D-OS-4); процесс бота `@o-scl/bot` (`runners/bot`: оболочка канала `src/ui/`); старый бот `@o-scl/moved-bot` (`runners/moved-bot`: «бот переехал» и запасная доставка — обёртка порта Bot API в `runners/bot/src/main.ts`; без приложения и данных; снимается по D-DEBT-38); операции — через `appApi` |

`authoring/*` — инструменты авторов контента вне осей (проверяются как раннеры, ARC-08). Как правила с ID ложатся на пакеты — [rules.md](./rules.md).

## 2. Состояние

- **Модули на Def** — состав, узлы и связи генерируются из графа: [docs/state/](../../state/index.md) (`bun run docs:gen`, D-121 пакета); эталон — `wish`, `dossier` — пустой модуль без поведения (`backend/dossier/README.md`).
- **Корень сборки (D-50, D-52, D-OS-4):** `OpenSchoolApp` (`runners/assembly`) по `OpenSchoolAppEnv`: `AppContext` DMG, модули через `ApiApp` пакета, одна шина, планировщик Job пакета (D-71), резолвер `Caller` (`OpenSchoolCallerResolver`, субъект `OpenSchoolSubject` модуля `member`, D-OS-24); `school/` — конфигурация школы с зоной `timeZone` (данные в коде — `C-DEBT-59`), `infra/` — файловые адаптеры портов пакета. Раннер `bot` и `scripts/` получают приложение из `OpenSchoolApp`. `LocalZone` (D-90) — в `@o-scl/kernel`.
- **Тесты сборки** — `runners/assembly/tests/open-school-app*.test.ts`: приложение целиком, всё настоящее (файлы во временном каталоге, шина, журнал операций). Это строка «Сборка приложения» пирамиды пакета (`node_modules/dmg-core/docs/reference/testing.md` § 3): по одному тесту на ребро между модулями (событие одного → реакция другого, обращение через фасад), один прогон журнала операций, порты сборки; UC одного модуля и одну цепочку дважды здесь не проверяют. Проверка модуля самого по себе — smoke `backend/<m>/src/<m>.module.test.ts` на настоящем репозитории (строка «Модуль»). Классы сборки (часы, логгер, раскладка данных, резолвер `Caller`, адаптеры `infra/`) — юниты рядом с кодом, `runners/assembly/src/*.test.ts`.
- **Лог операций** (D-86 пакета, [oplog.md](../../../node_modules/dmg-core/docs/reference/oplog.md)): `data/oplog`, срок 90 дней, чтение — `bun run oplog`. Данные открыты по умолчанию (D-124 пакета): имя, Telegram ID, отзывы и ответы анкет в логе видны; `F.sensitive` (в логе — `[redacted]`) — у кодового слова потока `enrollmentKey` и у ответа на вопрос анкеты с флагом `sensitive` (значение в `changes`; D-OS-16), `F.secret` — у секрета формы; Telegram ID в `trace` — непрозрачный `VisitorId`. Служебные поля (отсев повторов, расписание; значение человек не видит) — `F.service` (D-125 пакета): `notices`, `remindersSent`, `continueInvitedAt`, `continueReinvitedAt`, `topic.announcedAt`, `enrollmentKeyChangedAt`; метки видны в [docs/state/](../../state/index.md).
- **Состав приложения** — `AppDef` (`platform/domain/src/open-school.app.ts`); граф — `bun run graph` (вход `scripts/open-school.graph.ts` — обёртка над `runners/bot/src/ui/open-school-bot.graph.ts`; `.dmg/graph.json` не коммитится); `arch:check` берёт состав из входа графа (D-97 пакета) и сверяет код с реестром долга [code.md](../../roadmap/debt/code.md).
- **Остаток** — [реестры долга](../../roadmap/debt/README.md). Ручной вызов UC — команда пакета `dmg-core call` (фабрика `scripts/call-app.ts`).
- **Деплой и релиз** — [release.md](../ops/release.md).
