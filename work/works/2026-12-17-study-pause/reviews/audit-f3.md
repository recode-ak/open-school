# Полный аудит мутаций после Ф3 — разбор выживших

*test-designer домена, задание менеджера. Причина и границы — `plan.md` § 4 «Полный аудит»: правило записи «перестал учиться» с паузой; ошибка — запись или дело не тому человеку. Вход — прогон `bun scripts/test-audit/diff-mutants.ts --base 17f3406d8 --head b822c978b --modules stream --only student/student.ar.ts,student/study-pauses.ts,student/job/inactivity-sweep,student/uc/get-student-idle,student/uc/take-pause,backend/stream/src/student --jobs 2 --timeout 60`. Итог прогона: 1325 мутантов, 299 выжили на HEAD. Из них потерянной защиты 0, живы и на базе 237, строки нет на базе 51, держит снимок 3, держит тип 8.*

## Как проверено

- **Тип.** Каждый выживший (51 новый и 237 старых) применён в копии `b822c978b` (`git worktree` аудита). Затем `bunx tsc --noEmit` пакета файла (`platform/domain` или `backend/stream`), после чего правка возвращена. Скрипт сверяет с `tsc` только снятую проверку результата, поэтому почти весь «литерал союза» с литералом не из типа переменной падает в `tsc` с ошибкой `TS2367` («no overlap»). Итог: из 51 новых тип держит 32, из 237 старых — 198.
- **Тесты вне слоёв скрипта.** Мутанты, прошедшие `tsc`, проверены полным `bun test` копии: это 6779 тестов, в том числе e2e `runners/bot`, `frontend/*/logic` и `runners/bot/src/ui`. Прогнали 19 новых и 18 старых в границах. Ни один не убит, кроме двух ложных: тест мутанта `:1379 || 'reset'` в первом прогоне упал на e2e «отзывы делами после итога (BotWorld) Е-3», при повторе прошёл (6779/0); у мутанта `keep :1616 || 'declined'` код выхода ненулевой при 0 fail. Оба — сбой под нагрузкой (параллельно шёл `tsc`).
- **Красный.** Каждый новый тест и каждая новая строка таблицы проверены той же мутацией в копии с новыми тестами. Прогон — `bun test` файла теста, на каждую мутацию ровно 1 fail нужного случая, 13 из 13. Затем код возвращён.
- **Свои файлы.** `bunx biome check` двух файлов тестов чист. `tsc --noEmit` пакетов `platform/domain` и `backend/stream` проходит без ошибок. Прогон `bun test student.ar.test.ts close-idle-tasks.er.test.ts` на коде без мутаций — 320/0.

## Новые строки работы (51)

| Строка | Мутанты | Класс | Тест или причина |
|---|---|---|---|
| `take-pause.uc.ts:50` | без стража, `NOT_FOUND['err']` | тип (2) | `load` теряет тип результата |
| `take-pause.uc.ts:80`, `:81` | `asBefore: false` | тип (2) | литерал `true` в типе запроса |
| `take-pause.uc.ts:81` | `term === 'week' \| 'twoWeeks' \| 'left'` | эквивалентный (3) | вход разобран `PauseTermVo` (`study-term.ts:54`, формат `^\d{1,3}[dw]$`): такие строки в `execute` не доходят |
| `study-pauses.ts:70` | `byTerm` всегда `true` | эквивалентный | пауза, кончившаяся занятием, кончилась в момент активности (`resumeStudy`, `student.ar.ts:1816`), поэтому `idleSince ≥ end` и `end > since` ложно; уход и итог — простоя нет |
| `study-pauses.ts:93` | `>` → `>=` | эквивалентный | прибавка нуля (как в строке Ф2 `mutations.md`) |
| `study-pauses.ts:116` | `\|\| by === 'outcome'` (2) | эквивалентный | запись с итогом в учёбу не возвращается: в `active` ведут только `activate`, `approve` и `reinstate` из `abandoned` (`student.ar.ts:172`). Для записи с итогом `pauseBlock` даёт `not_studying`, поэтому `takePause`, `endsAt` и `stateAt.offer` до `extendable` не доходят |
| `study-pauses.ts:116`, `:127`, `:215` | литералы `mentoring`, `authoring`, повтор `study`/`term` | тип (8) | `TS2367` |
| `study-pauses.ts:127` | `&& !== 'term'` | эквивалентный | у кончившейся сроком `until ≤ at` всегда: её закрывают в `until` при `at ≥ until` |
| `study-pauses.ts:127` | `&& !== 'left' \| 'outcome'` (2) | эквивалентный | `asBeforeDays` получает только `extendable(at)`, а та уход и итог отсекает (`:116`) |
| `study-pauses.ts:127` | `<=` → `<` | эквивалентный | разобран в строке Ф2 `mutations.md`: `until = at` при конце занятием сегодня невозможен |
| `study-pauses.ts:215` | `\|\| by === 'term'` | эквивалентный | кончилась сроком сегодня, значит `until` — начало сегодняшнего дня школы, и `startOfDayAfter(until, n) = startOfDayAfter(at, n)` |
| `study-pauses.ts:215` | `\|\| by === 'left' \| 'outcome'` (2) | эквивалентный | `extendable` их не возвращает |
| `student.ar.ts:1379` | `quiet` у `pauseEnded`: `\|\| 'mentor' \| 'reset'` (2) | эквивалентный | при конце паузы предупреждений о записи нет: взятие паузы их снимает (`clearIdle`), на паузе обход их не ставит (`idleGoes`). Поэтому `lapse` в обход конца — только `student` или нет |
| `student.ar.ts:1379` | `author`, `guest`, `classmate`, `outsider` | тип (4) | `TS2367` |
| `student.ar.ts:1391` | `quiet` у `inactivityReported`: `\|\| 'student'` | **по делу** | новый `it.each` в `student.ar.test.ts`, «срок без занятий: цепочка и запись»: «ментору снова в срок «Оставить» в один обход с шагом «предупреждение студенту о записи» — дело ментору не тихое». Spec, таблица событий: «тихо при признаке «тот же обход предупредил **ментора** о записи»». Мутант глушил дело ментору без его сообщения о записи |
| `student.ar.ts:1391` | `\|\| 'reset'` | **по делу** | вторая строка того же `it.each`: «тихий сброс предупреждений (срок увеличили)» |
| `student.ar.ts:1391` | 8 литералов вне типа | тип (8) | `TS2367` |
| `student.ar.ts:1565` | `mentor !== 'none' && !== …` (7) | тип (7) | `PauseMentorTold` — `'first' \| 'moved'` после сужения |
| `student.ar.ts:1975` | без стража `noticed` в `mentorDueAt` | эквивалентный | страж только сокращает путь. Отметка ментора стоит не раньше расчётного дня: обход ставит её в день порога, повтор в срок «Оставить» — позже. Взятие паузы, возврат в поток и занятие отметки снимают (`clearIdle`). Значит, при отметке `until > at ≥ noticed ≥ расчётного дня`, и `mentorTold` = `first` в обоих случаях; `pauseMentor` берёт `max(…, at)` |
| `student.ar.ts:1995` | без стража `since` | тип | `number \| undefined` |

Итого по 51: тип 32, эквивалентных 17, по делу 2 (оба закрыты тестом).

## Старые выжившие в границах (45 из 237)

| Строка | Мутанты | Класс | Тест или причина |
|---|---|---|---|
| `close-idle-tasks.er.ts:65` | `who === 'self' \|\| who === 'platform'` | **по делу** | строка `it.each` в `close-idle-tasks.er.test.ts`: «abandoned платформой (запись «перестал учиться»)» — оба дела `cancelled`. Мутант закрывал «Учёба стоит» как «решено» при записи платформой |
| `close-idle-tasks.er.ts:65` | 7 литералов вне `AbandonDetailsVo.who` | тип (7) | `TS2367` |
| `student.ar.ts:1616` (`keep`) | `status !== 'active' && !== 'advanced' \| 'not_advanced' \| 'unfinished' \| 'requested' \| 'declined'` (5) | **по делу** | 5 строк таблицы Д-6 `StudentAr.keep`. Итог — с отметками, оставшимися после итога (`complete` отметки не снимает): без проверки статуса вместо `NOT_STUDYING` выходило `ALREADY_KEPT`. Заявка — `IDLE_RESUMED` |
| `student.ar.ts:1616` | 4 литерала вне `StudentStatus` | тип (4) | `TS2367` |
| `student.ar.ts:1765` (`studyGoes`) | `status === 'active' \|\| 'advanced' \| 'not_advanced' \| 'unfinished' \| 'requested' \| 'declined'` (5) | **по делу** | 5 строк таблицы Д-4 «с отметками, но %s — не ждёт ни одно». Мутант давал дела простоя записи с итогом, у которой остались отметки, то есть «Учёба стоит» выпускнику (сверка задач) |
| `student.ar.ts:1765` | 4 литерала вне `StudentStatus` | тип (4) | `TS2367` |
| `student.ar.ts:1395` | `reset \|\| 'student' \| 'mentor'` (2) | эквивалентный | `delete lapseWarnings`, следом `:1396`/`:1400` ставят их заново (`studentAt` взят до `change`) |
| `student.ar.ts:1396`, `:1400` | 12 литералов вне `LapseStep` | тип (12) | `TS2367` |
| `student.ar.ts:582` (`lastActivityAt`), `:627` (`lastStudyAt`) | `>` → `>=` (2) | эквивалентный | при равенстве — то же значение |
| `inactivity-sweep.job.ts:59` | без стража `recorded.ok` | эквивалентный | `lapseDue` и `recordLapse` — одно правило; отказ после `lapseDue` недостижим |
| `inactivity-sweep.job.ts:61` | без стража `needsInactivityNotice` | эквивалентный | `noticeInactivity` без дела возвращает `ok()` без изменений; разница — лишнее сохранение той же записи (стоимость, не поведение) |
| `inactivity-sweep.job.ts:67` | без стража `noticed.ok` | эквивалентный | `noticeInactivity`: `Result<void, never>` |

Итого по 45: тип 27, эквивалентных 7, по делу 11 (все закрыты тестами).

## Старые вне границ (192 из 237) — не чинились

Вне границ аудита 192: тип 171, без типа 21.

- **Тип (171):** `student.ar.ts` 138 (`completeStep` 35, `neverStarted` 28, `hasCompleted` 17, `isGraduate` 14, `isRequested` 11, `reviewAnchor` 10, `isEnrolled` 6, `isPassed` 6, `create` 3, `holdsAlumniBasis` 3, `isInProgress` 2, `wantsToContinue` 2, `outcomeSigns` 1); `enroll-student.uc.ts` 10, `keep-alumni.uc.ts` 9, `set-next-preference.uc.ts` 7, `dismiss-alumni.uc.ts` 3, `complete-step.uc.ts` 2, `close-enrollment-request-task.er.ts` 1, `list-alumni-review.uc.ts` 1. Дыр нет, это шум оператора.
- **Без типа (21):** `student.ar.ts` 11 (`outcomeSigns` 3, `changeRecord`, `endSessionOnSwitch`, `graduatedAt`, `needsSessionTick`, `programDoneAt`, `reviewAnchor`, `stateView`, `tickSession` — по 1); `session-sweep.job.ts` 2; `accept-group-leave.uc.ts`, `complete-student.uc.ts`, `continue-session.uc.ts`, `dismiss-alumni.uc.ts`, `drop-student.uc.ts`, `end-session.uc.ts`, `keep-alumni.uc.ts`, `sync-student-tasks.job.ts` (`opened - closed` в строке лога) — по 1. Не разбирались: часть может быть эквивалентной.

## Тесты

| Файл | Случай | Что ловит | Красный |
|---|---|---|---|
| `backend/stream/src/student/er/close-idle-tasks.er.test.ts` | строка «abandoned платформой (запись «перестал учиться»)» | дело студента «решено» при записи платформой | `:65 \|\| 'platform'` — 1 fail |
| `platform/domain/src/stream/student/student.ar.test.ts` | `it.each` «ментору снова в срок «Оставить» в один обход с шагом «%s» — дело ментору не тихое», 2 строки | дело ментору тихо, хотя этот обход ментора о записи не предупреждал | `:1391 \|\| 'student'`, `\|\| 'reset'` — по 1 fail |
| то же | 5 строк Д-6 `keep`: итог ×3, заявка ×2 | «Оставить» у записи не в учёбе — не `NOT_STUDYING` | `:1616` ×5 — по 1 fail |
| то же | 5 строк Д-4 «с отметками, но %s — не ждёт ни одно»: итог ×3, заявка ×2 | дела простоя у записи с итогом | `:1765` ×5 — по 1 fail |

Все ли крайние случаи. В границах правила простоя и паузы закрыт каждый выживший, прошедший `tsc` и полный `bun test`, кроме эквивалентных; причина каждого — в таблицах выше. Нет ли лишних тестов. Новые строки встали в существующие таблицы того же поведения: в каждой строке свой статус или шаг, и каждая роняется своей мутацией. Новый тест один — `quiet` при шаге цепочки без предупреждения ментору. Прежде тихость дела ментору проверялась только в паре с `lapseReported` (`student.ar.pause-end.test.ts:205`) и без цепочки.

## Ошибки поведения

Не найдено: каждый выживший — пробел теста, эквивалентный или держит тип.

## Предложения по долгу (тексты без номера)

1. **Дополнить T-DEBT-27** абзацем: «**Пауза в учёбе, полный аудит после Ф3** (`diff-mutants.ts --base 17f3406d8 --head b822c978b --modules stream --only …student…`, `work/works/2026-12-17-study-pause/reviews/audit-f3.md`): живы и на базе вне правила простоя и паузы 192, из них 171 держит тип (оператор «литерал союза», `tsc` вручную). Без типа 21, не разобраны: `student.ar.ts` 11 (`outcomeSigns` 3; `changeRecord`, `endSessionOnSwitch`, `graduatedAt`, `needsSessionTick`, `programDoneAt`, `reviewAnchor`, `stateView`, `tickSession`), `session-sweep.job.ts` 2, по 1 — `accept-group-leave`, `complete-student`, `continue-session`, `dismiss-alumni`, `drop-student`, `end-session`, `keep-alumni` (UC), `sync-student-tasks.job.ts` (строка лога); список пересобирается скриптом».
2. **Дополнить T-DEBT-29** пунктом 3: «Скрипт сверяет с `tsc` только снятую проверку результата (`diff-mutants.ts:4`, `:479`). Литерал союза не из типа переменной и снятый страж с `err(...)` в `load` выдаются как живые. В аудите Ф3 «Паузы в учёбе» это 230 из 288 выживших (32 из 51 новых, 198 из 237 старых), и каждый пришлось сверять `tsc` вручную. Решение — `tsc` пакета для каждого выжившего, прошедшего снимок (≈1,5 с на мутант в `platform/domain`), с вердиктом «тип». Критерий снятия — на образце с литералом вне союза вердикт «тип»».

## Хвосты

- Под нагрузкой e2e бота даёт ложное падение (Е-3 «отзывы делами после итога (BotWorld)»), а `bun test` — ненулевой код при 0 fail. Мутант, убитый только так, нужно перепроверять повтором.
