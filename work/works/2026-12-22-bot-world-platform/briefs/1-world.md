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

## Сдача

Статус — готово. Порт `clock` сборки, фабрика `OpenSchoolWorld` и узел `OpenSchoolNode`; малый мир удалён, его восемь файлов сценариев — на мире пакета; у двух людей `core-education` свои имена; заявки R-82 и R-83.

**Отступления:**
- случай «перезапуск» держит тест фабрики, а не каждый сценарий;
- `ui-module.md` § 3 поправлен здесь, а не в Ф4: ссылка на удалённый файл красила `docs:links`;
- снимок справки получил строку `/link`: малый мир собирал бота без ссылок, у людей она есть;
- опрос `waitUntil` в восьми файлах заменён ожиданием мира.

**Проверки:** полный гейт — 7651 pass, 0 fail, тесты 37 с; красным был один шаг, `docs:links`, исправлен и повторён.

**Поиск мест:** `git grep UiChatWorld` — остались `README` раннера (Ф4) и запись долга о паузах (историческая).

**Мутации:** три боевых файла (`mutations.md`) — 7 мутантов, 7 убито. Прогон всей ветки прерван на пятой минуте: остальное — тесты и проводка.

**Пробелы:** нет — выживших нет.

**Удалённые тесты:** `ui-chat-world.test.ts` (покой мира, уборка после реакций) → те же случаи в `open-school-world.test.ts`.

**Сомнения:** `core.app` длиннее прежнего `app`; своего сокращения не заводим — API мира у всех продуктов один.
