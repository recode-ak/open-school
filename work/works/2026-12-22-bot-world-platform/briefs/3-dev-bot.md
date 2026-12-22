# Ф3. Dev-бот — бриф

**Цель и режим.** `/persona` и `/clock` — из `dmg-ui/tg-bot/dev`; поведение сохраняется, кроме перечисленного в spec «Что изменится в dev-боте». После фазы своей подмены личности и общего сдвига часов процесса нет.

**Границы.** `runners/bot/scripts/dev-*`, `src/main.ts`, `src/config.ts`, `src/ui/update-dispatcher*`, `src/ui/update-keys*`, помощники мира с параметром `dev`; `runners/assembly/src/{clock-offset,now,index}.ts` и тесты `rescheduleJobs`. Документы — Ф4, кроме ссылок на удалённые файлы.

**Контракты.**
- `DevMode` (`runners/bot/scripts/dev-mode.ts`): `new DevMode({ dev, dbDir, zone, logger, onShift, now? })`; `clock` — часы сборки, нет `world.json` — `undefined`; `wrap(api)`, `receive(update)`, `greeting()`, `clockText()`.
- `UpdateDispatcherDev.receive(update): Promise<DevInbound>` вместо `command` и `substitute`.
- `devTelegramIdOf(config)` — dev-аккаунт; в production — `undefined`, как `schoolListsOf`.
- Сдвиг лежит в `world.json`, поле прежнее — `clockOffsetMs`.

**Случаи.**
1. Сдвиг переживает перезапуск; два перевода с перезапуском между ними складываются; прочие поля `world.json` целы.
2. `onShift` зовётся после записи сдвига, с моментом до перевода.
3. Нет `world.json` — `/clock` уходит беседе обычным текстом, персоны — `core-education`.
4. Персоны — люди мира из `world.json`, без `botAdmin`; незнакомый мир — отказ старта.
5. Приветствие: люди с ролями и полный сдвиг, в том числе после перезапуска.
6. Диспетчер: `reply` — в dev-чат, беседе не идёт; `ignored` — никуда, и в группе; `/persona` ждёт беседу того же чата; `/log_level` — по апдейту после подмены.
7. Production: `DEV_TELEGRAM_ID` ничего не включает.
8. На боевой сборке мира: игра за персону в dev-чате, чужой апдейт от имени персоны отклонён, `/clock` двигает часы приложения.

**Вопрос к ревью (доступ).** Может ли чужой аккаунт сыграть персону и может ли подмена включиться на проде.

**Критерии.** План, Ф3; `main.ts` поднимается с dev-аккаунтом на тестовом мире. Комната — одна, менеджер.
