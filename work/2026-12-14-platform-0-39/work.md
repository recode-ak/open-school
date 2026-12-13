# Подъём платформы: `dmg-core` `v0.21.8`, `dmg-ui` `v0.39.0` (2026-12-14)

Малая работа из очереди (`work/queue.md`, т9) по указанию Нурболата 2026-12-14 (терминал: новый тег — применять). Основание — agora R-36 (п. 1 — помощник контекста `ReadStub`, п. 2 — `WorldTimeExpr`); выпуски: `dmg-core` `v0.21.8` (D-137: `TestWorld.time(expr: WorldTimeExpr)`, отписка `awaiting`; «ломать нечего»), `dmg-ui` `v0.39.0` (D-UI-181…184; «Что сломано» и «Подъём» — D-UI-184 в `node_modules/dmg-ui/docs/decisions.md`).

**Вид** — рефакторинг (поведение людей то же: «экраны и уведомления работают как были», D-UI-184). **Масштаб** — малая работа: одна фаза, только версии, тесты и снимки состояния.

## Рамка (product)

- **Чья боль:** разработчиков школы — контекст `load` литералом в 31 тесте кода уведомлений: каждый новый порт контекста ломал их все (R-36).
- **Должно быть:** школа на `dmg-core` `v0.21.8` и `dmg-ui` `v0.39.0`; превью уведомления — с `await` (4 места); контекст `load` — `ReadStub.notificationContext`; страницы экранов `docs/state` пересобраны (раздел `data`, `confirm` в строке); `check` зелёный.
- **Не входит:** необязательная чистка по D-UI-184 — таблицы дверей (кроме 10 недоступных в примерах), ручные тесты меток и `confirm`, своя раскладка кнопок превью (`telegram-snapshot-renderer.ts`) → `MessagePreview`, в том числе тест `telegram-snapshot-renderer.test.ts:121` «сравнивает не то» — очередь т5 (там же D-DEBT-45).

## Бриф (tech-lead)

- **Места.** (1) Все `package.json` — `#v0.21.8`/`#v0.39.0` (`git grep -l '"dmg-' -- '*package.json'`), `bun install`, строка `docs/product/about/tech-stack.md`. (2) `await` у `ScreenPreview.notification` — `runners/bot/src/ui/open-school-bot.preview.test.ts` (2 теста-цикла), `runners/bot/tests/helpers/telegram-snapshot-renderer.test.ts` (1 тест, 2 вызова); поиск по признаку — `git grep -n "\.notification(" -- runners/bot`. До `await` снимки уведомлений красные с `Promise {}` — `-u` не делать. (3) Сдвиг снимков — после (2), отдельно: `bun test` и `docs:gen`, просмотреть diff. (4) Контекст: `.load({ …, read: X.read, plugs: X.plugs })` → `.load(X.notificationContext({ … }))` — признак `git grep -n "plugs: [a-zA-Z]*\.plugs"`; локальный `empty` трёх тестов — `new ReadStub().notificationContext`.
- **Критерий.** `tsc` 0; `bun test` зелёный без `-u`; `git grep "plugs: [a-zA-Z]*\.plugs"` пуст; diff `docs/state` — только `data` и `confirm`.

## Задачи

- [x] Подъём версий, `bun install`
- [x] `await` в превью уведомлений; сдвиг снимков; контекст `load`
- [x] Гейт работы
- [ ] Ревью — отдельная комната
- [ ] Итог, фасилитация, коммит

## Журнал

| Когда | Шаг | Формат, участники | Итог |
|---|---|---|---|
| 2026-12-14 | Подъём, `bun install` | менеджер | `dmg-core` `14408af`, `dmg-ui` `343b832`; `package.json` + `bun.lock` |
| 2026-12-14 | До `await` | менеджер, `bun test runners/bot/src/ui/open-school-bot.preview.test.ts runners/bot/tests/helpers/telegram-snapshot-renderer.test.ts` | 403 pass, 121 fail — 120 снимков `Promise {}` и 1 `toBe` двух промисов, как в D-UI-184; `-u` не делался |
| 2026-12-14 | `await` (4 вызова) | менеджер в шляпе developer | те же два файла — 524 pass, 0 fail |
| 2026-12-14 | Сдвиг снимков | менеджер, `bun test` (весь набор), `bun run graph && bun run docs:gen` | `bun test` — 5834 pass, 0 fail, снимки не сдвинулись (снимков через `DialogRenderer` у школы нет); `docs:gen` — 55 страниц экранов: раздел `data`, `confirm`/`confirmDescription` в строке действия |
| 2026-12-14 | Контекст `load` | менеджер в шляпе developer; скрипт по признаку `plugs: X.plugs` в объекте `.load({…})` | 68 мест в 31 файле; `empty` в 3 тестах снят; `tsc` 0; `bun test frontend` — 1736 pass |
| 2026-12-14 | Гейт работы `bun run check` | менеджер (`flock`) | зелёный: 5834 pass, 0 fail; 33 с |
