# Ф1. Мир школы и малый мир — бриф

**Цель и режим.** Девять файлов малого мира идут на `TelegramWorld`; поведение сохраняется. Фаза — образец для Ф2.

**Границы.** `runners/assembly/src/open-school-app*.ts` и `testing/`; `runners/bot/src/ui/open-school-bot{,.types,-codes}.ts`; `runners/bot/tests/helpers/`; девять файлов (`grep -rl ui-chat-world runners`); имена двух людей `core-education`. Вне фазы: `BotWorld`, `TestClock`, `clockOffset`, dev-режим, документы (Ф4).

**Контракты.**
- `OpenSchoolAppPorts.clock?: Clock` — умолчание `appClock`; в production — отказ конструктора, как у `eventBus`. Наружу — `OpenSchoolApp.now: Clock` и `modules` (для догона заданий миром).
- `OpenSchoolBotSource` получает `now`; `OpenSchoolBotCodes.of(facts, now)`, `ofSet(facts, now = appClock)`.
- `TestOpenSchoolApp(dbDir, school, ports?: { clock, eventBus })`; `TestApp.now`, `TestApp.runDueJobs(before)`.
- `OpenSchoolWorld.create(tag, { world?, at?, guests?, adminTelegramIds? })` → `TelegramWorld<TestApp, SchoolPerson>`. `SchoolPerson = { telegram, name, uuid? }`: uuid — из мира данных, `person.uuid` пакета не берётся. `guests` — люди теста, которых в мире данных нет.
- `OpenSchoolNode` — узел мира: grammy, `UpdateDispatcher`, `OpenSchoolBot` на файлах.

**Случаи.**
1. Порт часов: запись лога операций и планировщик идут по переданным часам; в production — отказ. Красный: порта нет.
2. Экран: «сколько ждёт» считается по часам мира (тест фабрики через `world.clock`).
3. Перезапуск: кнопка прежнего сообщения правит его же.
4. Покой и уборка: реакция шины с отправкой в Telegram дождалась; реакция, пишущая в каталог, — до его удаления (переносятся из `ui-chat-world.test.ts`).
5. Шаг часов прогоняет наступившее задание.
6. Человек вне мира данных — `guests`.

**Критерии.** План, Ф1. Документы — Ф4, комментарии кода — в фазе. Комната — одна, ритм «пачкой».

**Решено без человека.** Дефект уведомления в мире пишется в лог дважды (наблюдатель мира пишет и в лог) — тесты числа строк не считают.
