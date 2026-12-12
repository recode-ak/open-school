# Подъём платформы: `dmg-core` `v0.21.2`, `dmg-ui` `v0.34.0` (2026-12-13)

Малая работа из очереди (`work/queue.md`, п. 1); разрешение Нурболата на ночь — 2026-12-13 (терминал). Основание — выпуски пакетов: `dmg-core` `v0.21.1` (поставка деревом выпуска, D-132), `v0.21.2` (метка `F.secret` в хвосте `pipe`, `DebtChecker` сверяет префикс, R-29 в основе фасилитации; «Что сломано: ничего»); `dmg-ui` `v0.33.1` (поставка деревом выпуска), `v0.34.0` (D-UI-171…173; «Что сломано» и «Подъём» — D-UI-173 в `node_modules/dmg-ui/docs/decisions.md` после `bun install`).

**Вид** — рефакторинг (поведение людей то же; `node_modules/dmg-core/docs/product/processes/refactoring.md`). **Масштаб** — малая работа: одна фаза, путь человека не меняется, новой связи модулей нет, данных нет.

## Рамка (product)

- **Чья боль:** разработчиков школы — свои копии того, что теперь даёт пакет (`ReadStub`, `ForeignCodes`, `LoggedUiObserver`), и приведения `payload as` в коде уведомлений; дописка R-29 в дополнении фасилитации повторяет основу.
- **Должно быть:** школа на `dmg-core` `v0.21.2` и `dmg-ui` `v0.34.0` во всех `package.json`; копий помощников нет — импорт из `dmg-ui/testing` и `dmg-ui/server`; приведений `payload as <тип payload события>` нет там, где тип даёт `NotificationPayloadOf`; дописки R-29 в `docs/product/processes/shared/facilitation.md` нет (если основа `0.21.2` говорит то же); есть тест «у каждого линт-плагина `dmg-core` из `biome.json` есть фикстура в `lint-fixtures/`» (ревью Ф2 подъёма `0.24.0`, решение Нурболата 2026-12-12).
- **Не входит:** заявки R-31, R-32 (ещё не отвечены); новые возможности пакетов сверх «Подъёма» D-UI-173.

## Бриф (tech-lead)

- **Места.** (1) Все `package.json` с `dmg-core`/`dmg-ui` → `#v0.21.2`/`#v0.34.0`, `bun install`, строка в `docs/product/about/tech-stack.md`. (2) Свои `frontend/app/src/read-stub.test-kit.ts`, `foreign-codes.test-kit.ts` (реэкспорт в `frontend/app/src/testing.ts`) → `ReadStub`, `ForeignCodes` из `dmg-ui/testing`. (3) `runners/bot/src/ui/logged-ui-observer.ts` → `LoggedUiObserver` из `dmg-ui/server`. (4) Приведения `payload as Payload` в `frontend/*/logic/src/**/*.ncode.ts` → `NotificationPayloadOf<Note>` в сигнатуре `links`, голый `payload` в `load`. (5) Дописка R-29 в дополнении фасилитации — сверка с основой `0.21.2`. (6) Тест «у каждого плагина `dmg-core` из `biome.json` есть фикстура» — в `scripts/lint-rules.test.ts` (образец — проверки `lint-fixtures/`, `rules.md` «Новая проверка проекта», шаг 5).
- **Образцы.** `ReadStub` пакета — D-UI-172, ответы — полные выходы UC и только объявленные ошибки; тесты с неполным ответом чинятся данными, не приведением. Свой `streamOf`/`courseOf` — рядом с тестом или в `*.test-kit.ts` своего модуля.
- **Критерий.** Поведение людей то же; `bun run check` зелёный; нет копий помощников и приведений `payload as <тип события>` в `*.ncode.ts`; тест фикстур сначала красный, потом зелёный; `docs --check` и `docs:links` зелёные.

## Задачи

- [x] Бриф (tech-lead)
- [x] Подъём версий, `bun install`, `check` — зелёный
- [x] Замены копий и приведений; дописка R-29; тест фикстур линт-плагинов
- [x] Гейт работы
- [x] Ревью — отдельная комната
- [x] Итог, фасилитация, коммит

## Журнал

| Когда | Шаг | Формат, участники | Итог |
|---|---|---|---|
| 2026-12-13 | Базовая линия до подъёма | менеджер, `bun run check` на `v0.21.0`/`v0.33.0` | Красный только `docs:check` (DOC-07: 7 нарушений — ID `D-132`, `D-UI-171`, `D-UI-173` в `work/` и очереди без записи в реестре установленных пакетов; снимется подъёмом). Остальное зелёное: `docs:links`, `docs:gen --check`, `lint`, `tslint`, `arch:check`, `gen:e2e`, `bun test` — 5785 pass; ~43 с |
| 2026-12-13 | Подъём, `bun install` | менеджер | `dmg-core` `c85562a`, `dmg-ui` `554c466`; 36 `package.json` + `bun.lock`. `tsc`: одна ошибка — `student-removed.ncode.test.ts` (`who: string`, D-UI-172, «что сломано» п. 2) |
| 2026-12-13 | Замены, `ReadStub`/`ForeignCodes`/`LoggedUiObserver`, приведения payload, фикстуры плагинов | менеджер в шляпах test-designer/developer, эстафета | Девять ошибок `tsc` — только данные тестов (см. «Находки»); тест фикстур: красный на `dom-17-state-uow-only.grit` → зелёный с `dom-17-state.ts.txt`; дописка R-29 удалена |
| 2026-12-13 | Гейт работы `bun run check` | менеджер | Зелёный: 5796 pass, 0 fail; 41 с (`flock`) |
| 2026-12-13 | Правки ревью | developer | JSDoc `STUDENT_RECORD`/`studentOf` разведены; `_payload` в 3 `*.ncode.ts` — `NotificationPayloadOf<Note>`; сняты 24 псевдонима `const x = payload;` в 12 файлах; в `study-outcome.ncode.test.ts` отказ — `CoreErrors.SERVER_INTERNAL`. `tsc` чист, `lint` чист, `bun test` фронта (streams, learning, peer-review, courses, questionnaire) — 1152 pass |
| 2026-12-13 | Комната исполнителя (бриф → гейт, правки ревью) | вложенная комната, Sonnet; ≈ 160 тыс. токенов, ≈ 8 мин | см. строки выше |
| 2026-12-13 | Ревью | проверка в отдельной комнате: reviewer; Opus; ≈ 133 тыс. токенов, 4 мин; мутация фикстур на копии в scratchpad | «замечание», принять: 1, 4, 6 → developer (сделано); 2 — D-OS-8 «Уточнено» (сделано); 3 — двойной лог дефекта уведомления, было и до работы → C-DEBT-111; 5 — ссылка исследования `docs/research/dev-system-2026-12.md` на удалённое дополнение — оставлена: запись исследования 2026-12-10, путь тогда был |
| 2026-12-13 | Гейт работы после правок | менеджер, `bun run check` (`flock`) | зелёный: 5796 pass, 0 fail; 40 с |
| 2026-12-13 | Фасилитация | менеджер в шляпе facilitator | счёт «пяти работ» +1 у 18 наблюдений (менеджер, tech-lead, developer, test-designer); новый род — «пункт брифа выполнен не во всех местах, сдача молчит» (developer) |

## Решено без человека

- **`correlationId` → `trace` в мете лога дефекта UI.** Своего наблюдателя нет, пакетный пишет `trace` (D-UI-171). Опоры на `correlationId` именно в мете лога дефекта нет: `git grep` — только сам наблюдатель и его тест; поиска по логам, документов и скриптов на это поле нет (`correlationId` в `oplog` — другое поле конверта следа, не тронуто). *Как переиграть:* вернуть свой класс в `runners/bot/src/ui/` с `correlationId: entry.trace.correlationId` (из git).
- **Свой тест `logged-ui-observer.test.ts` удалён вместе с классом:** поведение закрыто тестами пакета (D-UI-171).
- **Импорт `ReadStub`/`ForeignCodes` — прямо из `dmg-ui/testing`, реэкспорта через `@o-scl/fe-app/testing` нет.** В `testing.ts` остались `campaignOf`, `movedTo` — школьные. *Как переиграть:* вернуть реэкспорт в `testing.ts`.
- **Дополнение фасилитации удалено целиком вместе со строкой в `docs/product/index.md`:** оба пункта (правило счёта и «счёт ведётся в строке») совпадают по смыслу с основой `0.21.2`; осталась бы пустая шапка. Ссылка из `work/observations.md` ведёт теперь на основу. Потеря: пример «правка документов без ux» и «Почему» с датой — в основе их нет. *Как переиграть:* восстановить файл из git (`docs/product/processes/shared/facilitation.md`).
- **Тест фикстур — по текстам диагностик плагина** (`message="…"` в `.grit`), а не по ID: у DOM-17 два плагина с одним ID, ID-сверка не видит, что фикстуры нет у второго. Тест находит такое.

## Находки

- **Пробел в фикстурах:** у `dom-17-state-uow-only.grit` (`currentState`/`baselineState`) фикстуры не было — четыре фикстуры DOM-17 проверяли только `snapshot()`. Добавлена `lint-fixtures/platform/domain/src/m/dom-17-state.ts.txt`.
- **Неполные ответы `ReadStub` в тестах** (чинилось данными, не приведением): `profile-achievements.test.ts` — `listStreams`/`listCourses` отвечали `{ uuid }` (добавлены локальные `streamOf`/`courseOf` полного выхода); `topic-removal-soon`, `student-reinstated` — неполные `student`/`progress` (общий `studentOf` в `streams-world.test-kit.ts`, он же теперь внутри `StreamsWorld.student`; локальный `calcOf` для `progress`); `student-removed` — `who: string` → `'mentor' as const`; `study-outcome` — отказ `ModuleErrors.NOT_FOUND`, которого `getModulePlace` не объявляет (`errors: []`), заменён на `CoreErrors.SERVER_INTERNAL` (по ревью; было `OPERATION_NOT_FOUND` — «UC нет в приложении», неправдоподобно) — смысл теста («чтение места отказало, уведомление доставляется») тот же.
- **Приведения payload:** снято в 33 `*.ncode.ts` (`links(_data, payload: NotificationPayloadOf<Note>)`, `load` — голый `payload`); типы не расходились ни в одном. Остались `payload as {…}` только в тестах бэка (`inactivity-sweep.job.test.ts`, `student.ar.test.ts`) — не код уведомлений.
- Три `*.ncode.ts` с `_payload: unknown` приведены к `NotificationPayloadOf<Note>` по ревью.

## Хвосты

- Нет.

## Кандидаты

- **Не берём**: полный выход UC в `ReadStub` — намеренное правило TST-10 (D-UI-172), ловит дрейф контракта; построители в 4 тестах уже есть. Было: заявка платформе — `ReadStub` мог бы принимать частичный ответ для тестов, которым нужна одна строка выхода — сейчас каждому тесту нужен полный `StreamWithRights`/`Student`; в школе это дало локальные построители в 4 тестах. Решение — за координатором (по D-UI-172 полный выход — намеренное правило TST-10).

## Итог

- **Сделано:** школа на `dmg-core` `v0.21.2` (`c85562a`) и `dmg-ui` `v0.34.0` (`554c466`) во всех `package.json`; свои `ReadStub`, `ForeignCodes`, `LoggedUiObserver` сняты — из `dmg-ui/testing` и `dmg-ui/server`; приведения payload в 33 кодах уведомлений сняты (`NotificationPayloadOf`); дополнение фасилитации удалено — R-29 в основе; тест фикстур линт-плагинов (`scripts/lint-rules.test.ts`) и найденная им недостающая фикстура `dom-17-state-uow-only`.
- **Гейт:** базовая линия 5785 pass (красный только DOC-07 из-за ID новых выпусков) → 5796 pass, всё зелёное, 40 с.
- **Убыль тестов:** `runners/bot/src/ui/logged-ui-observer.test.ts` — защищал запись дефекта в лог → покрыто тестами `LoggedUiObserver` пакета (D-UI-171); отличие — `trace` вместо `correlationId` (Решено без человека).
- **Долг:** новый C-DEBT-111 (двойной лог дефекта кода уведомления — найден ревью, было до работы); закрытых и сработавших записей нет.
- **Кандидаты:** частичный ответ `ReadStub` — не берём (выше).
- **Выпуск:** меняет поставку бота (пакеты, наблюдатель) — «Ждёт выпуска».

