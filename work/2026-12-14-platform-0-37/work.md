# Подъём платформы: `dmg-core` `v0.21.7`, `dmg-ui` `v0.37.0` (2026-12-14)

Малая работа по запросу платформы agora R-35 и решению Нурболата 2026-12-14 (терминал: «Да, сделать подъём»). Основание — выпуски пакетов: `dmg-core` `v0.21.3`…`v0.21.7` (D-133…D-136; слом — только D-135: тесты, ждавшие записи агрегата без изменений), `dmg-ui` `v0.34.1`…`v0.37.0` (D-UI-174…177; «Что сломано» и «Подъём» — в `node_modules/dmg-ui/docs/decisions.md`).

**Вид** — рефакторинг (поведение людей то же; `node_modules/dmg-core/docs/product/processes/refactoring.md`). **Масштаб** — малая работа: одна фаза, путь человека не меняется, новой связи модулей нет, данных нет.

## Рамка (product)

- **Чья боль:** разработчиков школы — версия пакетов отстала на пять выпусков ядра и четыре слоя UI; обход D-DEBT-42 (Def `TaskAr.close` говорит графу не то, что делает Ar); ручные сравнения `version !== storedVersion` перед `uow.register` (UoW теперь сам не пишет неизменённое, D-135).
- **Должно быть:** школа на `dmg-core` `v0.21.7` и `dmg-ui` `v0.37.0` во всех `package.json`; `close` объявлен `idempotent: true` из `open`, Def и Ar совпадают, тест на повтор закрытия; сравнений версий перед `register` нет; `check` зелёный.
- **Не входит:** то, что меняет видимое людям, — DISC-OS-41 (заметки экрана), R-32 (подпись ссылки уведомления), DISC-OS-42 (пара действий у строки), «Цена» D-OS-19 (сервисный модуль) — отдельными работами в очереди; переход тестов на `TestWorld` (D-136); параллельный `check` (D-134). Спорная форма `plugs` — agora R-36, подъём её не ждёт.

## Бриф (tech-lead)

- **Места.** (1) Все `package.json` с `dmg-core`/`dmg-ui` → `#v0.21.7`/`#v0.37.0`, `bun install`, строка в `docs/product/about/tech-stack.md`. (2) Контекст `load`, собранный руками в 31 `*.ncode.test.ts` (68 мест), — `plugs: stub.plugs` (`ReadStub` пакета, D-UI-176). (3) DOC-04: путь в `work/archive/2026-12-13-notify-log/work.md` на файл примера `dmg-ui`, переименованный D-UI-174. (4) `TaskArDef.transitions.close` → `{ from: ['open'], to: 'closed', idempotent: true, rejects: {} }`, ранний `ok` в `TaskAr.close` убрать (D-135); D-DEBT-42 — удалить по критерию снятия. (5) `version !== storedVersion` перед `uow.register` — 6 мест (`backend/peer-review/.../close-left-campaign.er.ts`, `backend/questionnaire/.../abandon.uc.ts`, `backend/user/.../{sync-nick,rename-user,set-direct-channel,set-time-zone}.uc.ts`) → регистрировать всегда.
- **Образцы.** D-135 (`node_modules/dmg-core/docs/decisions.md`): повтор из `to` — `ok()` без `apply`; UoW пропускает агрегат с `version === storedVersion`. Пример `idempotent` — `dmg-core` `testing/example`.
- **Критерий.** Поведение людей то же; `bun run check` зелёный; снимок `docs/state` пересобран (`docs:gen`); тест на повтор закрытия есть (сначала его форма на новом Def — красная, потом зелёная).

## Задачи

- [x] Подъём версий, `bun install`, правка `plugs`, DOC-04
- [x] D-DEBT-42 (`idempotent`), сравнения версий
- [x] Гейт работы
- [ ] Ревью — отдельная комната
- [ ] Итог, фасилитация, коммит

## Журнал

| Когда | Шаг | Формат, участники | Итог |
|---|---|---|---|
| 2026-12-14 | Пробный подъём на копии (worktree) | менеджер | `lint`, `arch:check`, `docs:gen --check`, `gen:e2e` — чисто; `tslint` — 68 ошибок одного вида (`plugs`); `docs:check` — 1 DOC-04; `bun test` — 5826/5830, 4 падения `DataDirAudit` — копия без `data/fixtures` |
| 2026-12-14 | Спорное — платформе | менеджер ↔ координатор dmg (сообщение сессии); agora R-36 | Ответ платформы (agora `e4f7289`): порядок принят — школа поднимается с `plugs: stub.plugs`; п. 1 — вариант (а), `ReadStub` соберёт контекст сам (трек 20 `dmg-ui`, форму решит platform-architect); п. 2 — `TestWorld.time` типом шаблонной строки в следующем патче ядра |
| 2026-12-14 | Подъём, `bun install`, правки | менеджер в шляпе developer | `dmg-core` `158e306`, `dmg-ui` `b932f6e`; 36 `package.json` + `bun.lock`; `plugs` — 68 мест в 31 тесте (скриптом по строкам ошибок `tsc`; 3 теста с `new ReadStub().read` — локальный `empty`); DOC-04 — `example-bot.ts` → `runner-bot.ts`; `close` — `idempotent`, ранний `ok` снят, тест повтора тот же и зелёный; 6 сравнений версий сняты; `docs:gen` — 1 файл (`task.md`) |
| 2026-12-14 | Гейт работы `bun run check` | менеджер (`flock`) | зелёный: 5830 pass, 0 fail; 47 с |

## Решено без человека

## Находки

## Хвосты

## Итог
