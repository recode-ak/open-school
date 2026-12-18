# Мутации

Строки дописывает `dmg-core mutate --report`; «Ложных» и «Пробелы» — исполнитель при сдаче фазы. Работа с этим файлом при закрытии подаёт платформе заявку «к сведению» (D-143).

| Дата | Коммит | База | Мутантов | Убито | Выжило | Отсеяно типами | Ложных | Пробелы | Время, с | dmg-core |
|---|---|---|---|---|---|---|---|---|---|---|
| 2026-12-18 | 609ca2242 (Ф1 домен) | 9bac4ae4e, `stream.ar.ts`, `start-due-task.ts`, `student.ar.ts` с `--tests` `stream.ar.start-due`, `stream.ar`, `start-due-task`, `student.ar` | 14 | 13 | 1 | 0 | 0 | 1 — `>=`→`>` в `startDueAt` (`stream.ar.ts:519`): у школы в UTC−4 день начинается ровно в 04:00 UTC — «пора» сдвинулась бы на сутки → тест «день старта начинается ровно в 04:00 UTC» в `stream.ar.start-due.test.ts`, ручная мутация — 1 fail | 16.4 | 0.27.0 |
| 2026-12-18 | 609ca2242 (Ф1 прикладной) | 9bac4ae4e, задание, сверка, реакции, `list-stream-learners.uc.ts`, `get-stream.uc.ts` с `--tests` их тестов | 13 | 11 | 1 | 1 | 0 | 1 — `>`→`>=` у лога сверки (`sync-stream-tasks.job.ts:56`, строка info без перемен) → тест «сверка без перемен — лога нет» по образцу `sync-student-tasks`, ручная мутация — 1 fail | 18.9 | 0.27.0 |
| 2026-12-18 | 609ca2242 (Ф1 UI) | 9bac4ae4e, `start-due-task.pcode.ts`, `stream-launched.ncode.ts` с `--tests` их тестов и снимка карточек дел | 15 | 15 | 0 | 0 | 0 | 0 | 7.7 | 0.27.0 |
| 2026-12-18 | 609ca2242 (Ф1 UI) | 9bac4ae4e, виды `stream-launched.view.ts`, `enrolled-buttons-text.ts`, `enrollment-approved.view.ts`, `study-hub.view.ts` с `--tests` снимков примеров и e2e `stream-lifecycle` | 3 | 3 | 0 | 0 | 0 | 0 — тексты (строки мутатор не трогает) держат снимки примеров | 6.5 | 0.27.0 |
