# Пауза в учёбе — план трека

> Стадия — проектирование, план трека (`node_modules/dmg-core/docs/product/processes/stages/design.md`, «План трека»). Вход — [spec.md](./spec.md), утверждена Нурболатом 2026-12-18. Сверка с кодом — ветка `study-pause` (`e187036ef`, в ней `main` `ef6251943` с «Последним занятием» по занятиям), `dmg-core` `0.25.1`, `dmg-ui` `0.46.0` (`package.json`). Строки кода ниже — по этому дереву. Брифы фаз — в начале каждой фазы, не здесь.
>
> Триггеры (сверены tech-lead домена, решает менеджер): **data-keeper** — да (новое поле записи студента `streams/students.json`, откат); **security-auditor** — да (новый вызывающий — команда студента; паузы в публичном чтении прогресса); **architect** — нет (ни нового хранилища, ни связи модулей, ни транспорта; дела — прежней связью потоки → задачи, D-OS-19).

## 0. Саммари

*Пишется последним, после заключительного круга. Обязательно — решение по дню выпуска (§ 6, «Решено без человека», п. 23): A — выпускать как есть; числа — под порог 3-го дня в первую ночь не больше 6 человек из 14 активных (чтение прода 2026-12-17); переиграть — B (первая ночь — дело с 5-го дня, порог 3 — со следующей), дёшево до выпуска. Саммари spec обещало Нурболату вопрос с числами — саммари плана говорит, что решено и почему (замечание product, сверка со spec).*

## 1. Расхождения

*tech-lead домена и прикладного слоя. UI-строки — tech-lead UI.*

| # | Что в spec | Что в коде и платформе | Решение |
|---|---|---|---|
| 1 | Событие «студент взял паузу» несёт «сообщить ли ментору», уведомление ментору — «по событиям, когда событие велит сообщить» (spec § 4, «Модель», последняя строка; правило 11) | у уведомления нет условия отправки: получатели — из payload, query или места (`node_modules/dmg-ui/packages/core/src/server/recipient-list.ts:64`), уведомление уходит на каждое событие | отдельное событие **«ментору сообщено: студент на паузе»** (`pauseReported`) — домен публикует его, только когда правило 11 велит; так же сделаны «студент не занимается» / «ментору сообщено» (`student.events.ts:127`, `:138`). **Возврат domain-modeler** — строка ленты событий (точечно) |
| 2 | Дни паузы — дни школы, конец — начало дня школы (правила 3, 4; вопрос 2) | агрегат зоны не знает: простой — полные сутки UTC (`student.ar.ts:1526`), даты обхода — UTC (`:1509`); день школы — `SchoolDay` над портом зоны (`school-day.ts:116`, `:138`) | методы паузы получают `SchoolDay` аргументом — прецедент `StreamAr.topicRemovalDay(day)` (`stream.ar.ts:462`), `StudentProgressDqs.daysInStudy(day, at)` (`student-progress.dqs.ts:334`); последний день паузы в чтениях и событиях — днём школы строкой `ГГГГ-ММ-ДД` (как `topicRemovalDay`), а не моментом: момент начала дня школы в поясе западнее показал бы предыдущий день |
| 3 | Паузы — не в `StudentView` (вопрос 15; не-цель «паузы в профиле») | `stateView` отдаёт `...rest` от `structuredClone(this.state)` и вырезает ключи перечнем (`student.ar.ts:1393-1400`) — без него ключ уходит в данные наружу; `v.omit(StudentState, […])` (`:228`) — схема и тип вида. Новое поле состояния уходит наружу само, если его не вписать в оба перечня; такую утечку мутации не ловят (T-DEBT-29 п. 2) | `pauses` — в оба перечня; тест вида в Ф1 (уточнено по security-auditor, § 5а) |
| 4 | Дело без «Нового дела» в утро предупреждения (вопрос 7) | `quiet` у `openTasks` описан как «дело о собственном действии исполнителя» (`platform/domain/src/task/task/uc/open-tasks.uc.ts:32`); сверка `syncStudentTasks` идёт раз в сутки от старта (`sync-student-tasks.job.ts`, `intervalMs: DAY_MS, runAtStart`) — «в тот же день» не гарантирует | описание поля шире: «владелец сам сообщает исполнителю о деле — своим действием или своим сообщением»; признак — в событиях обхода (Устройство, «Обход») |
| 5 | Одно вычисление времени без занятий (правило 6) | их два: `inactiveDays` (`student.ar.ts:1526`) и часы от `idleSince()` в составе (`stream-members.dqs.ts:112`) | одно — `StudentAr.idleMs(at)`; дни и часы — из него (Ф2) |
| 6 | «Оставить» — отказ «студент на паузе» до «снова занимается» (spec § 4, «Модель») | `keep` проверяет «ментору сообщено» (`student.ar.ts:1344`); пауза стирает отметки — без нового отказа ментор со старой карточки получил бы `IDLE_RESUMED` «Студент снова занимается» — неправда | новый отказ `ON_PAUSE` (с последним днём паузы) после `AWAITS_OUTCOME` (Ф3) |
| 7 | Строки § 4 по `bac100ce1` (вопрос 14) | на этом дереве сдвинуты: `idleSince` `:597`, `lapseOutlook` `:665`, `stalledCase` `:689`, `idleCase` `:701`, `drop` `:804`, `recordLapse` `:856`, `complete` `:886`, `keep` `:1329`, `closeOnRecordEnd` `:1420`, `idleGoes` `:1454`, `resumeStudy` `:1474`, `clearIdle` `:1484`, `inactiveDays` `:1526`, `dueNotices` `:1539`, `lapseStep` `:1568` (`student.ar.ts`); строки `student.state.ts`, `student.types.ts`, `stream-members.dqs.ts` — как в § 4 | **возврат domain-modeler** — пересверить строки § 4 (не блокирует: суть модели не меняется) |
| 8 | Повтор и «одно и то же время записи» нажатия и обхода (горячая точка 3, вопрос 8) | хранилище записей — `VersionedRepository` (`backend/stream/src/infra/student.json-repo.ts:20`): параллельная запись — `VERSION_CONFLICT` (`node_modules/dmg-core/docs/guides/repo.md` § 3) | порядок внутри обхода — Устройство, «Обход»; гонка в ту же минуту — проигравший получает отказ: нажатие — ошибку, обход — запись в следующую ночь (риск Ф2) |

**Возвращено в spec:** 1 и 7 — domain-modeler. Остальные решения утверждённого не меняют.

### UI: расхождения (tech-lead UI)

*Сценарии § 3 против кода UI (`platform/ui/src`, `frontend/`, `runners/bot/src/ui`) и `dmg-ui` `0.46.0` (`node_modules/dmg-ui`). У1–У5 — возврат в spec, У6–У9 — в контракт (ниже, § 3), остальное решено здесь.*

| # | Что в spec | Что в коде и платформе | Решение |
|---|---|---|---|
| У1 | SC-9, шаг 3 и SC-11 «ui»: в предупреждении `lapseWarning` в день после паузы ссылка «⏸ Продлить паузу», в прочие дни — «⏸ Пауза» | подпись ссылки уведомления — одна на экран: `NotificationDef.linkLabel` берёт первую из `links()` (`node_modules/dmg-ui/packages/core/src/manifest/notification-def.ts:108`), обе подписи ведут на один экран паузы | **обход**: ссылка в `lapseWarning` всегда «⏸ Пауза»; в день после паузы строка текста — «можно продлить паузу», экран по ссылке читает запись при открытии и сам показывает вид продления (SC-1). **Возврат ux** — согласовать подпись; платформа — «Не покрыто платформой» (§ 4) |
| У2 | SC-3, шаг 4: на устаревшей карточке «Учёба стоит» после паузы — «ℹ️ Решать уже не нужно: ты на паузе по 23 дек.» | заметку вклад показывает только на ожидаемый отказ решения (`catches`, `platform/ui/src/learning/resume-study/study-stalled-task.plug.ts:103`); на паузе «▶️ К учёбе» и «⏸ Пауза» — переходы на живые экраны (шаг занятия; экран паузы видом продления), «🚪 Покинуть учёбу» исполняется — уход паузу кончает (§ 4 spec, правило 10) | **возврат ux**: заметке негде прозвучать — предлагаю снять шаг 4: правду говорит экран, куда ведёт вариант |
| У3 | SC-1 не называет вид экрана паузы при идущем занятии | на экран попадают со старой кнопки дела и ссылками `lapseWarning`, `studentKept`; чтение даёт `offer: none`, `noneReason: session` (§ 3, «Чтения») | **возврат ux, voice**: нужен вид; предлагаю строку «ℹ️ Сейчас идёт занятие — паузу можно взять, когда завершишь его.» и «🎓 Моя учёба» |
| У4 | отказ «пауза уже изменилась» (двойное нажатие, устаревший экран) — текста в SC-1 нет | `catches` + `caught(ctx, error)` (`node_modules/dmg-ui/packages/core/src/screen/screen-code.types.ts:160`) перечитывает экран, заметку выбирает код | **возврат voice**: заметка над свежим видом («ℹ️ Пауза уже изменилась — вот что сейчас.») или свежий вид без неё; до ответа — без заметки |
| У5 | SC-8, шаг 2 и § 3 «Не покрыто платформой (ux)»: «не сверено» — умеет ли шаг занятия заметку о паузе, кончившейся занятием | умеет: заметка экрана (`notes`, D-UI-175) из `done` действия с переходом `to` на другой адрес (`node_modules/dmg-ui/docs/guides/story-screen-notification.md`, п. 4, «Заметки»); признак — выход `pauseEnded?` у `startSession`, `returnSession` (контракт) | ux снимает «не сверено»; текст spec не меняется |
| У6 | SC-16, шаг 2 «ui»: «📅 Через неделю — 28 дек., через две недели — 4 янв.» до выбора срока | в контракте дат напоминания нет; посчитать на экране — копия правила `keepStudent` (`SchoolDay.startOfDayAfter`) | в контракт: `getStudentIdle` + даты напоминания (как `ends` паузы, «Решено без человека» 8 домена) |
| У7 | SC-12, состав: «⏸ Марина Ким — 40% · пауза по 30 дек.» | в строке состава дня паузы нет: `StreamProgressRowVo` — `standing`, `progress`, `lag` (`platform/domain/src/stream/stream-progress.types.ts:27`); контракт даёт только `standing: 'paused'` | в контракт: последний день идущей паузы в строке состава |
| У8 | SC-1, шаг 2 «ui» и SC-4, шаг 3: в итоге над хабом после предупреждения — «📅 Если и после паузы учёба будет стоять: 31 дек. — предупреждение, 4 янв. — запишем…» | итог — заметка выхода экрана, её данные `done` собирает из выхода UC, чтения там нет; в выходе `takePause` дат нет | в контракт: даты цепочки после паузы в выходе `takePause` |
| У9 | SC-11, шаг 3: студенту «Занятий не было 34 дн., не считая паузы по 23 дек.»; ментору «не считая паузы» в `lapseReported`, `lapseRecorded` | `studentLapsed` читает только поток (`platform/ui/src/streams/manage-stream/student-lapsed.notification.ts:49`), `lapseReported` — имя и поток (`…/lapse-reported.notification.ts:47`); дни ушедшей записи `lapseRecorded` уже берёт из `getStudentIdle` (`frontend/streams/logic/src/manage-stream/lapse-recorded.ncode.ts:41`) | UI добавляет чтение `getStudentIdle` в `studentLapsed` и `lapseReported` (студент — сам, ментор — `canSeeIdle`); в контракт — `days` и `pauseInIdleLastDay` и у записи, ушедшей записью платформы |
| У10 | кнопки сроков с данными: «Остаток — 9 дн.», «Как было — по 30 дек.», «Ещё неделя» — одним рядом | подпись действия экрана статична; из данных — только у действия строки (`row.label`, `node_modules/dmg-ui/docs/guides/story-screen-notification.md`, п. 2, «Действие строки»); `ViewRows.join` собирает в ряд и строки (`node_modules/dmg-ui/packages/chat-ui/src/view/view-rows.ts:20`) | сроки — одно действие строки над списком сроков из данных; покрыто платформой |
| У11 | даты «по 23 дек.» из дня школы `ГГГГ-ММ-ДД` (контракт, строка «дни») | короткой даты дня нет: `LocalZone.formatShortDate` берёт момент (`platform/kernel/src/local-zone.ts:99`), `DayText` даёт `ДД.ММ.ГГГГ` и живёт только в `frontend/streams/chat/src/shared/day-text.ts:2` | одна точка «день школы → «23 дек.»» рядом с `LocalZone.formatShortDate` (тот же формат); потребители — `learning`, `streams`, `fe-app`; место — бриф Ф1 |
| У12 | — | `platform/ui/docs/streams.md:60` ссылается на C-DEBT-117, а запись снята подъёмом `dmg-ui` 0.46 (`work/archive/2026-12-13-tasks-mentor/summary.md:122`) | чинится в Ф6 — тот же абзац «Оставить» |
| У13 | — | `platform/ui/src/streams/manage-stream/` — десять уведомлений без сторис (`ls`), та же форма, что C-DEBT-114, но в Месте записи папки нет | хвост: дописать папку в C-DEBT-114 со своим триггером (пересмотр границ `streams`/`learning`, `docs/roadmap/deferred-features.md` § 1) — координатору; новое уведомление в неё не кладём (§ 3, «UI: устройство») |

**Возвращено в spec (UI):** У1, У2 → ux; У3 → ux, voice; У4 → voice; У5 — ux снимает «не сверено». Контракт — У6–У9, § 3.

## 2. Что уже есть

*Домен и прикладной слой. Берём как есть или меняем, чего не дублируем.*

- **Разбор срока `5d`/`2w`** — `StudyTerm.days` (`platform/domain/src/stream/study-term.ts:19`), образец входа — `KeepTermVo` (`:35`). Пауза получает свои границы (`1d`–`90d`, верх — наибольший срок потока `STREAM_IDLE_TERM`, `:50`) и `PauseTermVo`; второго разбора нет.
- **День школы** — `SchoolDay.startOfDayAfter` (`school-day.ts:138`) для конца паузы (как `until` у «Оставить», `backend/stream/src/student/uc/keep-student.uc.ts:71`), `dayNumber` (`:116`) для дней паузы, `dayOf` — для последнего дня строкой.
- **Цепочка простоя** — `clearIdle` (`student.ar.ts:1484`) снимает отметки, «Оставить» и предупреждения — пауза берёт его как есть; `resumeStudy` (`:1474`) — место, где действие студента кончает паузу; `hasIdleChain` (`:1462`) — + идущая пауза; `closeOnRecordEnd` (`:1420`) — образец «уход и итог закрывают своё» для конца паузы. Меняются: `idleGoes` (`:1454`), `inactiveDays` (`:1526`), `dueNotices` (`:1539`), `lapseStep` (`:1568`), `lapseOutlook` (`:665`), `noticeInactivity` (`:1288`), `keep` (`:1329`).
- **Факты простоя** — `StudentIdleFacts.of` (`student-idle-facts.ts:14`): одни для обхода, сверки, «Оставить», чтения; берём для паузы.
- **Дела** — виды `stream.studyStalled`, `stream.studentIdle` и конверты `StudentIdleTasks` (`stream-tasks.const.ts:15`, `student-idle-tasks.ts`); ER `closeIdleTasks` на нескольких событиях (`er/close-idle-tasks.er.ts:15`) — образец добавить в `on`; `openStudyStalledTask`, `openStudentIdleTask` (`er/open-student-idle-task.er.ts:15`); сверка `syncStudentTasks` — как есть (на паузе дела не ждут — закроет тихо). Новых видов дел нет.
- **Чтения** — `getStudentIdle` (`uc/get-student-idle.uc.ts`, сам студент или ментор потока) и `getStudentProgress` (публичен, `allowAll`, `callers: ['user','guest']`, `uc/get-student-progress.uc.ts`) расширяются, нового чтения нет. Их читают 6 и 13 узлов UI (`bunx dmg-core who-calls getStudentIdle`, `… getStudentProgress`).
- **Состав** — `StreamMembersDqs.roster` (`stream-members.dqs.ts:106`), `StreamProgressDqs` с рангами положения (`stream-progress.dqs.ts:17`), `StandingVo` (`stream-progress.types.ts:11`) — расширяются.
- **Загрузка записи «в этом потоке»** — образец `KeepStudentUc.load` (`backend/stream/src/student/uc/keep-student.uc.ts:44`: чужая запись — `NOT_FOUND`); допуск «только сам» — правило `isSelf` (`student.policy.ts:17`).
- **Уведомление ментору потока** — получатели `ListStreamMentorsUcDef`, как у «скоро запишем» (`platform/ui/src/streams/manage-stream/lapse-reported.notification.ts:41`).
- **Список молчащих до выкатки** — `scripts/lapse-preview.ts` (только чтение, `DB_DIR`, прогноз тем же правилом) — образец списка «на паузе» перед откатом.
- **Чего не дублируем:** второго разбора срока; второго счёта простоя (снимаем существующий дубль, расхождение 5); правила «можно ли взять паузу» в UI — оно отдаётся чтением (Устройство, «Чтения»); второго прогноза дат цепочки — `lapseOutlook` один на дела, экран паузы и уведомления; второго поля «Оставить» — `mentorKeep` как есть.

**Долг по затронутым узлам.**

| Запись | Что с ней |
|---|---|
| D-DEBT-57 (студент не видит даты записи) | **гасится треком**: прогноз с паузой — Ф2, дата на деле «Учёба стоит» и деле конца паузы — Ф4; запись удаляется в Ф4 (`docs/roadmap/debt/product.md:139`) |
| T-DEBT-29 п. 2 (утечка закрытого поля в вид не ловится) | класс ошибки — ровно расхождение 3: тест вида в Ф1; сам скрипт не правим. Триггер «фаза с аудитом `diff-mutants`» сработает на полном аудите (Ф3) — бриф аудита называет запись |
| T-DEBT-27 (живые мутанты: Ф5 `backend/stream`, Ф6 `learning` `study-hub.scode.ts:257`) | триггер «правка кода или его модуля» срабатывает в Ф1–Ф3 (`backend/stream`) и Ф1 (хаб): бриф фазы называет пункты записи в своих файлах — тест уровня-владельца или «не наше» с причиной |
| C-DEBT-91 (файл задач растёт) | дел больше: порог 3-го дня и дело конца паузы; хранение не меняем; строка размера `task/tasks.json` — в проверку выпуска (Ф7) |
| C-DEBT-112, C-DEBT-114 | UI: `study-progress.*` (коды экранов) правится в Ф5 — комментарий тем же коммитом; новые уведомления `streams` — место решает tech-lead UI |
| D-DEBT-55, C-DEBT-80, T-DEBT-30 | не срабатывают: реакции итога и отзывов, репозиторий записей, `tasks.e2e` не трогаем (если бриф Ф4 правит `tasks.e2e.test.ts` — T-DEBT-30 срабатывает) |

### UI: что уже есть (tech-lead UI)

- **Хаб «Моя учёба»** — `studyHub` (`platform/ui/src/learning/my-study/study-hub.screen.ts`), читает `getStudentProgress` (`:121`): + действия паузы, строка «Учёба:» и абзац у кнопок. Хаб записи потока — параметр `streamId` (там же, `params`): цель итога паузы.
- **Шаг занятия** — `studyStep`, `start` сторис `resumeStudy` (`platform/ui/src/learning/resume-study/resume-study.story.ts`): цель «▶️ К учёбе» с экрана паузы. Строка о побочном эффекте начала занятия уже есть (`closedStreamId`, `platform/ui/src/learning/shared/study-step.screen.ts:56`) — заметка «пауза закончилась» идёт заметкой экрана, параметр не нужен (У5).
- **Экран срока с кнопками и своим сроком сообщением** — образец `keepTerm` (`platform/ui/src/streams/keep-student/keep-term.screen.ts`): основное действие `write` с вводом (`:105`), выходы с датой (`:114`), состояния «решать не нужно» (`KEEP_STATES`, `platform/ui/src/streams/shared/idle-data.ts:34`), ряд кнопок `ViewRows.join` (`frontend/streams/chat/src/keep-student/keep-term.view.ts`). Экран паузы повторяет приём; отличие — сроки действием строки (У10).
- **Вклад «Учёба стоит»** — `studyStalledTask` (`platform/ui/src/learning/resume-study/study-stalled-task.plug.ts`, код — `frontend/learning/logic/src/resume-study/study-stalled-task.pcode.ts`): дело конца паузы — тот же вклад, второй вид; второго вклада нет. Строки из данных — приём `studentIdleTask` (`notice: '{noticeLine}'`, `platform/ui/src/streams/keep-student/student-idle-task.plug.ts:83`); «📅» по зоне человека — `StudentIdleTaskPlugCode.lapseLine` (`frontend/streams/logic/src/keep-student/student-idle-task.pcode.ts`, `formatShortDate` — `:101`): студенту — тот же вид строки, второй потребитель — общий кусок по `docs/guides/architecture/frontend.md` § 1 (место — бриф Ф2).
- **«Покинуть учёбу»** на экране «паузы не осталось» — `DROP_STUDY_CONFIRM`, `DROP_STUDY_AFTER` (`platform/ui/src/streams/shared/idle-data.ts`), как у вклада (`study-stalled-task.plug.ts:103`).
- **Уведомления цепочки** — `lapseWarning` (ссылка `streams` → `learning` уже есть: `studyStep`, `studyHub`), `lapseReported` (получатели `ListStreamMentorsUcDef`, ссылка «👤 Профиль» — образец нового уведомления ментору), `lapseRecorded`, `studentLapsed`, `studentKept` (`platform/ui/src/streams/manage-stream/`, `…/keep-student/`) — берём, тексты и ссылки дополняем.
- **Сведения о записи** — `StudyStatus`, `StudyStatusLines` (`frontend/app/src/study-status.ts:64`, `frontend/app/src/study-status-lines.ts:99`): карточка студента и «Мой прогресс» одной точкой; сводка — `StreamBreakdownLines` (`frontend/app/src/stream-breakdown-lines.ts`, «Студенты» и «Менторство»); значки положения — `Record<Standing, …>` (`frontend/streams/logic/src/shared/standing-marks.ts:5`), легенда — `frontend/streams/chat/src/view-stream-students/standing-legend.ts`, заметка строки — `stream-compare.scode.ts:141`. Значение `'pause'` живёт и в схемах данных экранов: `study-progress.screen.ts:158`, `student-card.screen.ts:310`, `stream-compare.screen.ts:146` (`platform/ui/src`).
- **Тесты** — e2e `runners/bot/tests/e2e/streams-inactivity.e2e.test.ts`, `streams-lapse.e2e.test.ts`, `study-hub.e2e.test.ts`; снимки примеров — `runners/bot/src/ui/open-school-bot.preview.test.ts`; **снимок карточек дел** — `runners/bot/src/ui/open-school-bot-task-cards.test.ts` (т13, `main` `01dca58a3`, в ветке — после обновления): случай на каждый вклад места «вид дела» и тест полноты по `plugsOf(MyTasksScreenDef)`; ответы домена — `reply(kit, uc, value: OutputOf<U>)`, поэтому расширение выхода `getStudentIdle` обязательными полями ломает `tsc` фикстур этого теста уже в фазе домена (Ф1).
- **Чего не дублируем:** второго экрана срока (один `pauseTerm` на пять входов и продление); второго вклада для дела конца паузы; правила «можно ли паузу» (`offer`), дат сроков (`ends`) и дат напоминания (У6) — из чтения; строки остатка и строки «⏸ Паузы в потоке» — по одной константе описания; второго форматтера дня (У11); нового уведомления студенту — нет.

**Долг по узлам UI.**

| Запись | Что с ней |
|---|---|
| D-DEBT-57 | строка домена выше; UI — «📅» вклада: Ф2 (вид конца паузы), Ф4 (обычный вид), снимок карточек дел |
| C-DEBT-112 | `frontend/learning/{chat,logic}/src/shared/study-progress.*` правятся в Ф5 — описание «код несуществующей ui-spec» чинится тем же коммитом, glob снимается |
| C-DEBT-114 | не срабатывает: `reinstate-student`, `student-group` не трогаем; новое уведомление — в `shared/` модуля (§ 3); хвост У13 |
| C-DEBT-73 | не срабатывает: карточка студента правится, четвёртого экрана с листанием нет |
| T-DEBT-27, Ф6 (`learning` `study-hub.scode.ts:257`; примеров нет у `studyHub` и `studyProgress` — `docs/roadmap/debt/tests.md:22`, `:24`) | триггер «правка кода или его модуля» срабатывает в Ф1 (`study-hub.scode.ts`) и Ф5 (`study-progress.scode.ts`): бриф фазы называет пункты — тест уровня-владельца или «не наше» с причиной |

## 3. Устройство

*tech-lead домена и прикладного слоя; UI-часть и контракт принимает tech-lead UI.*

### Домен: запись студента

- **Поле `pauses`** — необязательный список пауз записи (`StudyPauseVo`), отдельный ключ `StudentState` рядом с `mentorKeep` и `lapseWarnings`: прежний код его не разбирает и молча отбрасывает (`StudentState` — `v.object`, `student.state.ts:211`). Отбрасывает **у всех записей файла при первой записи любой из них**: репозиторий на каждую запись читает весь файл через `rows()` → `v.parse(Rows, raw)` и пишет его целиком (`student.json-repo.ts:76`, `:92`). Новых значений в прежних перечнях нет (статусы, отметки `notices`, причины ухода). У поля нет умолчания: ключ появляется только операцией «Взять паузу»; обход, занятие, уход и итог правят его лишь там, где он уже есть; сброс цепочки (`clearIdle`) его не трогает. Запись без пауз после любой операции — без ключа.
- **Пауза** (`StudyPauseVo`): `takenAt` — момент взятия (первый день — день взятия); `until` — конец по сроку (начало дня школы после последнего дня); `resumedAt?` — момент повторного взятия после занятия в тот же день (правило 5: простой считается от него); `endedAt?` и `endedBy?` — `term` / `study` / `left` / `outcome`; `extensions` — сколько раз продлена; `mentorToldUntil?` — какой конец сообщён ментору (правило 11). Идёт — последняя без `endedAt` и `at < until`: чтения верны, даже если обход ещё не закрыл паузу. История не стирается сбросом цепочки, итогом, возвратом.
- **Время без занятий** — `idleMs(at)`: от `idleSince()` до `at` минус пересечения пауз этого простоя (`[resumedAt ?? takenAt, endedAt ?? until]`) с `[idleSince, at]`. Пауза, кончившаяся занятием, лежит до нового `idleSince` и выпадает сама. Дни (`inactiveDays`) и часы состава — из него.
- **Простой идёт** (`idleGoes`) — + не на паузе. Отсюда без новых веток: нет отметок, дел (`stalledCase`, `idleCase`), предупреждений, записи «перестал учиться».
- **Дни паузы и остаток** — `StudyPauses` (класс над списком и `SchoolDay`): дни паузы = `dayNumber(конец) − dayNumber(takenAt)`, конец — `until` или день возвращения (сам день возвращения — день учёбы), не меньше 1; остаток = срок потока − сумма, не меньше 0. Одно правило для операции, чтений и экрана.
- **Порог сообщения ментору** (правило 11) — момент `mentorDueAt`: была пауза в этом простое — ближайший обход через 2 полных дня после её конца; иначе — ближайший обход, когда время без занятий без этой паузы дошло бы до 7 дней; дело ментору уже было — момент прошёл. Пауза «заходит за 7-й день», если её `until` позже `mentorDueAt` (для зоны школы UTC+5 — ровно «последний день не раньше дня дела»; для других зон — как у «Оставить», вопрос 2).
- **Прогноз** `lapseOutlook` — по `idleMs`; на паузе — как если бы студент не вернулся к её концу: предупреждение не раньше обхода конца паузы, ментору — через 2 дня, запись — ещё через 2. Тот же метод отдаёт момент, когда о непришедшем после паузы узнает ментор.

### Прикладной слой: операция «Взять паузу»

- **UC `takePause`** («Взять паузу», команда, `callers: ['user']`, политика `canPause` — только сам студент: правило `isSelf` со своим `denyMessage` «Паузу берёт только сам студент» — у `isSelf` текст о шагах, занятиях и выходе (`student.policy.ts:21`); «паузу ставит только сам студент» — в `description` политики и UC; § 5а). Одна операция на «взять» и «продлить» (вопрос 5 — по модели): что выйдет, решает агрегат по концу, который видел человек.
- **Вход:** `streamId`, `studentId`, `seenUntil?` (конец паузы на экране человека; нет — паузы не видел) и ровно одно из двух — срок `PauseTermVo` (`Nd`/`Nw`, 1–90 дн.) или «как было» (только когда пауза кончилась занятием сегодня, а её конец впереди) — `v.union`, не два необязательных поля (`node_modules/dmg-core/docs/guides/errors.md` § 5).
- **Выход:** `result` — `taken` / `extended`; `until`; `lastDay` (`ГГГГ-ММ-ДД`); `mentor` — `none` / `first` / `moved`; `lapseAfter?` — `{ warnAt, recordAt }` прогноза «не вернулся к концу паузы», есть, когда до паузы было предупреждение о записи (К1, Ф2) — для итога над хабом. Остатка в выходе нет: итог его не показывает.
- **Отказы по порядку** (`StudentAr.takePause`): `NOT_STUDYING` (не учится), `STREAM_NOT_STARTED` (зачислен, поток не идёт), `AWAITS_OUTCOME` — все три есть (`student.errors.ts:102`, `:148`, `:161`); **новые** `SESSION_RUNNING` (идёт занятие), `PAUSE_CHANGED` (payload — нынешний последний день, если пауза есть), `PAUSE_TOO_LONG` (payload `leftDays`; 0 — не осталось). Срок не по формату — отказ входа схемой, как у «Оставить».
- **Новая или продление** (правило 5): пауза идёт, кончилась сроком сегодня или занятием сегодня (день школы) и `seenUntil` совпал — продление: идёт или кончилась сроком — новый `until` от прежнего, кончилась занятием — от сегодня или «как было», `resumedAt` = сейчас; иначе — новая пауза от сегодня. Снимает цепочку (`clearIdle`), события ниже.

### События

| Событие | Когда | Payload сверх `studentId`, `userId`, `streamId` | Потребитель |
|---|---|---|---|
| `pauseTaken` «Студент взял паузу» — новое | новая пауза | `until`, `lastDay`, `number` (номер в потоке) | `closeIdleTasks`: «Учёба стоит» — решено, «не занимается» — отменено |
| `pauseExtended` «Пауза продлена» — новое | продление | `until`, `lastDay`, `wasLastDay`, `number`, `extensions` | `closeIdleTasks` (дело конца паузы — решено) |
| `pauseReported` «Ментору сообщено: студент на паузе» — новое (расхождение 1) | правило 11 велит: впервые или сдвинулся сообщённый конец | `lastDay`, `told` (`first`/`moved`), `toldLastDay?` (было), `number`, `extensions`, `previousLastDay?` (прошлая пауза в этом простое — «снова на паузе»), `idleNoticedAt?` (дело «не занимается» было), `recordWasAt?` (день записи, обещанный ментору до паузы — цепочка снята, прочитать потом нечего; факты, не тексты — D-63) | уведомление ментору (UI `streams`) |
| `pauseEnded` «Пауза закончилась» — новое | обход в день после последнего дня, простой идёт | `lastDay`, `quiet` (тот же обход предупредил о записи) | `openStudyStalledTask`: дело «Учёба стоит» (вид конца паузы), при `quiet` — тихо |
| `studyResumed` | + действие студента кончило идущую паузу | как есть | как есть |
| `inactivityWarning` | 3-й день (было 5) | как есть | как есть; описание — «3 полных дня» |
| `inactivityReported` | 7-й день или 2 полных дня после конца паузы в этом простое | + `quiet` (тот же обход предупредил ментора о записи) | `openStudentIdleTask`, при `quiet` — тихо |
| `mentorKept` | как есть | как есть | подписи (Ф6) |

Уход и итог кончают паузу без своего события (`endedBy: left|outcome`) — их события уже есть.

### Обход простоя (`inactivitySweep`)

- В одной правке записи по порядку (вопрос 8): (1) пауза истекла и не закрыта — закрыть (`endedBy: term`, `endedAt = until`); простой идёт — отметка «студенту сообщено» (дело конца паузы и есть дело «Учёба стоит», второго на 3-й день нет); иначе тихо; (2) отметки и шаг цепочки — прежним правилом по `idleMs`; ментору после паузы — через 2 полных дня после её конца, не по 7-му дню; (3) `pauseEnded` с `quiet`, если шаг (2) дал предупреждение о записи.
- `needsInactivityNotice` — + «пауза истекла и не закрыта». Запись «перестал учиться» на паузе невозможна: предупреждения сняты взятием, `lapseDue` требует `idleGoes`.
- Обходу нужен день школы (последний день в `pauseEnded`) — `SchoolDay` из `schoolZone` прикладного слоя, как в UC.

### Чтения

- **Состояние паузы** (`PauseStateVo`, одно на оба чтения, строит `StudentAr` с `StudyPauses`): `current?` — идущая (`lastDay`, `until`, `number`, `extensions`); `last?` — последняя кончившаяся (`lastDay`, `endedAt`, `endedBy`); `count`, `days`, `termDays`, `leftDays` — паузы в потоке и остаток; `offer` — `new` / `extend` / `none` и `noneReason?` (`not_studying` / `not_started` / `awaits_outcome` / `session` / `no_left`) — то же правило, что отказы операции; `asBeforeLastDay?` — для «Как было». **Строится при любом статусе записи** (К5): у записи с итогом и ушедшей — `count`, `days`, `termDays` из истории, `offer: none` (`not_studying`), `current` нет.
- **`getStudentProgress.progress`** + `pause: PauseStateVo`; `card` (`StudentCardVo`) + `idleFrom` (начало счёта простоя), `idleFromStudy` (счёт от начала учёбы в потоке, `activeSince` позже активности), `pauseInIdleLastDay?` (была пауза в нынешнем простое — «не считая паузы по») — К-5а; `standing` + `paused`.
- **`getStudentIdle`** — `days` и `lapse` без пауз; + `pause: PauseStateVo`; `ends` — последние дни для недели, двух недель, остатка и «как было» в режиме `offer` (вопрос 3 — полем чтения, тем же правилом, что операция); `mentorFromLastDay` — с какого последнего дня паузы ментор получит сообщение; `mentorToldLastDay?`; `mentorLearnsAt?` — когда о непришедшем узнает ментор; `pauseInIdleLastDay?`, `idleFrom`; `keepEnds?` — `{ week, twoWeeks }` моментами напоминания, есть, пока «Напомнить позже» возможно (то же условие, что отказы `keep`; К3). Ментору и самому студенту — как сейчас (`canSeeIdle`).
  - **На паузе** `lapse` и `mentorLearnsAt` есть и считаются «как если бы не вернулся к концу паузы» (К6): сейчас `lapseOutlook` без идущего простоя молчит (`student.ar.ts:670`) — Ф2 снимает это условие для паузы; `mentorLearnsAt` — ближайший обход через 2 полных дня после `until`.
  - **`days` и `pauseInIdleLastDay`** — по записи при любом статусе, как `days` сейчас (`idleState` статус не проверяет, `student.ar.ts:721`): у записи, ушедшей записью платформы, — на момент чтения (К4).
- **Состав** (`getStreamProgress`, `getStreamMembers`): положение `paused` — как `awaiting_outcome` при любом отставании, ранг — после `on_track` (ux 16); строка `StreamProgressRow` + `pauseLastDay?` (`ГГГГ-ММ-ДД`) при `standing: 'paused'` (К2; сейчас в строке `standing`, `progress`, `lag` — `stream-progress.types.ts:27`); сводка + `paused` (часть `studying`); `LagInfo` — часы по `idleMs`, + `afterPause`; записи на паузе вне медианы; `LagReasonVo` `pause` → `idle` (выходные схемы, не хранение; вопрос 9).
- **Срок напоминания «Оставить»** — правило «дни → момент» (`startOfDayAfter`) сейчас в прикладном слое (`backend/stream/src/student/uc/keep-student.uc.ts:71`); с `keepEnds` у него два потребителя — переезжает в домен одним методом для команды и чтения (Ф6), копии нет.
- **`startSession`, `returnSession`** — выход + `pauseEnded?` (`lastDay`) — для заметки SC-8, шаг 2 (вопрос 10); экран решает, брать ли. Отметить шаг на паузе без занятия нельзя (`SESSION_REQUIRED`), поэтому `completeStep` не меняется.
- **`StudentView`, `getUserStudy`** — без пауз (расхождение 3; вопрос 15): `pauses` — в перечень `stateView` и в `v.omit`. Менторские ключи (`mentorFromLastDay`, `mentorToldLastDay`, `mentorLearnsAt`, `keepEnds`) — только в `getStudentIdle`, в публичном `getStudentProgress` их нет.

### Остальное в домене

- **`keepStudent`** — отказ `ON_PAUSE` (последний день); подписи UC и события `mentorKept` — о напоминании ментору, дата записи не сдвигается (вопрос 13а); `id` `keepStudent`, `mentorKept` и поле `mentorKeep` — как есть (Решено без человека, 4).
- **`openTasks`** — описание `quiet` (расхождение 4).
- **Тексты «с 5-го дня»** (вопрос 11) — признак `git grep -n -E '5-го|5 полных|5 дней в идущем|WARN_AFTER_DAYS' -- platform backend frontend 'platform/*/docs'` на этом дереве: `stream-tasks.const.ts:15`, `er/open-study-stalled-task.er.ts:13`, `job/inactivity-sweep.job.ts:18`, `student.ar.ts:1533`, `student.events.ts:130`, `student.types.ts:5`, `platform/ui/src/learning/resume-study/study-stalled-task.plug.ts:24`, `:36`; «На 7-й день» — `frontend/learning/logic/src/resume-study/study-stalled-task.pcode.ts:93`. Проба: широкий признак `5 дн(ей|\.)|пятого` ловит лишнее — `learning-world.test-kit.ts:254` («пятого шага»), `wish/pools/course.json:171` («5 дней в неделю»); узкий их не берёт. Концепция `platform/domain/docs/stream.md:75` — в «Документы» фазы.
- **Концепции** (вопрос 13) — `platform/domain/docs/stream.md` § 2, § 6, § 8 — в «Документах» фаз, которые меняют описанное (Ф1, Ф2, Ф4); пример «Пауза в учёбе» в D-OS-10 и «Оставить» в D-OS-23 (`docs/decisions.md:285`, `:465`) — Ф5 и Ф6.

### Контракт к слою UI

*Предложение tech-lead домена; tech-lead UI принимает или возвращает.*

| Что | Форма | Кому в UI |
|---|---|---|
| `getStudentProgress.progress.pause` | `PauseStateVo` (выше): идущая и последняя пауза, счёт и остаток, `offer` и причина; при любом статусе записи (К5) | хаб «Моя учёба», «Мой прогресс», карточка студента (и при итоге, и у ушедшей), экран шага (строка «начнёшь занятие — пауза по … закончится») |
| `getStudentProgress.progress.card` | + `idleFrom`, `idleFromStudy`, `pauseInIdleLastDay?` | карточка, «Мой прогресс» (К-5а) |
| `getStudentIdle` | + `pause`, `ends`, `mentorFromLastDay`, `mentorToldLastDay?`, `mentorLearnsAt?`, `pauseInIdleLastDay?`, `idleFrom`, `keepEnds?` (К3); `days`, `lapse` — без пауз; на паузе `lapse` и `mentorLearnsAt` — «как если бы не вернулся» (К6); `days`, `pauseInIdleLastDay` — при любом статусе (К4) | экран срока паузы (все входы), дела «Учёба стоит» (оба вида) и «не занимается», «⏰ Напомнить позже», уведомления цепочки, «перестал учиться», «Ментор оставил» и `pauseReported` |
| состав | `standing: 'paused'`, `row.pauseLastDay?` (К2), `summary.paused`, `lag.lagReason: 'idle'`, `lag.afterPause` | состав потока, легенда, сортировка |
| `takePause` | вход и выход выше (`lapseAfter?` — К1; без `leftDays`); отказы `SESSION_RUNNING`, `PAUSE_CHANGED`, `PAUSE_TOO_LONG`, `NOT_STUDYING`, `STREAM_NOT_STARTED`, `AWAITS_OUTCOME` — коды для `catches` | экран срока паузы |
| `keepStudent` | + отказ `ON_PAUSE` | экран «⏰ Напомнить позже» |
| `startSession`, `returnSession` | + `pauseEnded?` | хаб, шаг занятия |
| событие `pauseReported` | payload выше | новое уведомление ментору (взял, продлил, снова на паузе; подсказка — по `number` и `extensions`) |
| событие `pauseEnded` | дело `stream.studyStalled` тем же ключом; вклад отличает вид конца паузы по `getStudentIdle.pause.last` | вклад «Учёба стоит» |
| дни | последний день — `ГГГГ-ММ-ДД` дня школы; моменты (`until`, `warnAt`, `recordAt`) — как сейчас | все тексты «по <дата>» |

**Ответ tech-lead UI (2026-12-18): принят с дополнениями** — без них UI считал бы правило домена у себя или не показал бы сведение сценария. Согласованный контракт фиксируют оба tech-lead'а.

| # | Чего не хватает UI | Форма (предложение) | Зачем, фаза |
|---|---|---|---|
| К1 | даты цепочки после паузы в выходе `takePause` (У8) | `lapseAfter?` — `{ warnAt, recordAt }` прогноза «не вернулся к концу паузы»; есть, когда до паузы было предупреждение | итог над хабом, SC-1 шаг 2, SC-4 шаг 3; Ф2 |
| К2 | последний день идущей паузы в строке состава (У7) | `StreamProgressRow.pauseLastDay?` (`ГГГГ-ММ-ДД`) при `standing: 'paused'` | «· пауза по 30 дек.», SC-12; Ф5 |
| К3 | даты напоминания до выбора срока (У6) | `getStudentIdle.keepEnds?` — `{ week, twoWeeks }` моментами тем же правилом, что `keepStudent`; есть, пока решение «Напомнить позже» возможно | экран `keepTerm`, SC-16 шаг 2; Ф6 |
| К4 | `days`, `pauseInIdleLastDay` у записи, ушедшей записью платформы (У9) | как `days` сейчас (`lapse-recorded.ncode.ts:41`) | «не считая паузы» в `studentLapsed`, `lapseRecorded`; Ф2–Ф3 |
| К5 | паузы в потоке у записи с итогом и ушедшей | `getStudentProgress.progress.pause` — `count`, `days`, `termDays` при любом статусе записи; `current`, `offer` — по правилу | «⏸ Паузы в потоке» на карточке «и при итоге» (К-11, SC-12); Ф5 |
| К6 | на паузе `getStudentIdle` отдаёт `mentorLearnsAt` и `lapse.recordAt` «как если бы не вернулся» | так и описано в § 3 («Прогноз»); UI на это опирается | уведомление `pauseReported` берёт «придёт дело» и новую дату записи чтением от имени ментора — в payload их не нужно; Ф3 |

**Лишнее для UI:** `takePause.leftDays` — остаток в итоге не показываем (SC-1, шаг 2, «ui»); `lag.idleFrom` в составе — «с <дата>» в составе не пишется (SC-12, «ui»), нужен только `afterPause`; `idleFrom` на карточке — нужен. Убрать — на усмотрение домена, UI их не читает. Остальное принимается как есть: `PauseStateVo` с `offer` и `noneReason` (по нему выбираются подпись кнопки, виды экрана паузы и строки хаба), `ends` и `asBeforeLastDay`, `mentorFromLastDay`/`mentorToldLastDay`, `pauseEnded?` у `startSession`/`returnSession`, одно событие `pauseReported` → одно уведомление, отказы для `catches` (`ON_PAUSE` — состояние `keepTerm`), день школы строкой.

**Ответ tech-lead домена (2026-12-18):** К1–К6 приняты, таблица контракта выше и «Чтения» поправлены. К1 — `lapseAfter?` в Ф2 (прогноз с паузой — там же). К2 — `pauseLastDay?` в Ф5. К3 — `keepEnds?` в Ф6; правило «срок → момент» переезжает из `KeepStudentUc` в домен, чтобы команда и чтение не держали его дважды. К4 — `days` и `pauseInIdleLastDay` по записи при любом статусе, на момент чтения, как `days` сейчас. К5 — `PauseStateVo` строится при любом статусе с Ф1, читает его Ф5. К6 — подтверждаю. Лишнее убрано: `takePause.leftDays`, `lag.idleFrom`. Перенос «⏹ Занятие не начато» в Ф1 домен не задевает.

**Контракт согласован tech-lead'ами домена и UI** (2026-12-18).

### UI: устройство (tech-lead UI)

**Сторис «Пауза» — `learning`.** `platform/ui/src/learning/take-pause/`: сторис `takePause` (label «Пауза в учёбе», `callers: ['user']`) и экран `pauseTerm` (label «⏸ Пауза»); код — `frontend/learning/logic/src/take-pause/pause-term.scode.ts`, вид — `frontend/learning/chat/src/take-pause/pause-term.view.ts`; записи в `learning.ui-module.ts`, реестрах кода и видов бота. Сторис, а не экран хаба: свой исход (запись UC) и пять входов (`docs/guides/architecture/ui-module.md` § 2).

- **Чтения:** `getStudentIdle` (пауза, `ends`, дни, предупреждение, ментор, текущий шаг), `getStream` (название). **Вид — по `offer`:** `new` / `extend` (на паузе; день после — Ф2; кончилась занятием сегодня — Ф2, с «Как было») / `none` по `noneReason`: `no_left` — «▶️ К учёбе» (`to` `studyStep`, `leads` `resumeStudy`), «🚪 Покинуть учёбу» (`dropStudent`, `DROP_STUDY_CONFIRM`), «🎓 Моя учёба»; `awaits_outcome`, `not_started`, `not_studying`, `session` — строка «ℹ️ Пауза не нужна: …» (У3) и «🎓 Моя учёба».
- **Действия:** `term` — действие строки над списком сроков из данных (`{ key, label }`: «Неделя», «Две недели», «Остаток — N дн.», «Ещё неделя», «Как было — по …»; У10), одним рядом; `write` — основное, свой срок сообщением, схема — `PauseTermVo` домена (`1d`–`90d`, формат); `asBefore` — ключом строки, во вход UC идёт «как было». Код (`commands`) кладёт во вход `seenUntil` — конец паузы из данных экрана.
- **Отказы:** `PAUSE_TOO_LONG` — `caught` → тот же экран с заметкой «Такой срок не подходит — в потоке на паузу осталось {leftDays} дн.» из payload и кнопкой остатка при любом остатке (признак — состояние экрана; бриф Ф1); `PAUSE_CHANGED` — перечитать (заметка — У4); `SESSION_RUNNING`, `NOT_STUDYING`, `STREAM_NOT_STARTED`, `AWAITS_OUTCOME` — перечитать, вид «не нужна».
- **Исход** `paused` — выходы `taken`, `extended`, `again` («Как было»), `left` (ушёл с экрана «не осталось»); цель — хаб записи потока по данным выхода: `after: StudyHubScreenDef.atExit({ streamId: 'streamId' })` (D-UI-193, `node_modules/dmg-ui/docs/guides/story-screen-notification-run.md` § 5); строка ментора и «📅» — подстановками из данных выхода (`mentor`, К1). `leads`: `myStudy`, `resumeStudy`.
- **Входы:** хаб — действия `pause` («⏸ Пауза») и `extendPause` («⏸ Продлить паузу»), видимость по `offer` (`myStudy.leads` + `takePause`); вклад `studyStalledTask` — варианты `pause`, `extend` (`to` `pauseTerm`; Ф2, Ф4); ссылки `lapseWarning` (Ф4, подпись — У1) и `studentKept` (Ф6). Граф: `bunx dmg-core show takePause` — входы по рёбрам.
- **Граф не покажет:** выбор вида по `offer`; подпись «Пауза»/«Продлить» на хабе и в деле; что одна ссылка уведомления открывает и взятие, и продление; что занятие кончает паузу. Читатель узнаёт из описания экрана и именованных примеров со снимками.

**Хаб и шаг.** `studyHub`: «Учёба: ⏸ На паузе по …», абзацы «Вернёшься раньше…», «Паузы в потоке: не осталось…», «Пауза по … закончилась занятием…» (Ф2); заметка `pauseEnded` («⏸ Пауза закончилась — с возвращением.») — `notes` хаба и `studyStep` из `done` начала и возврата занятия (У5). `studyStep`, `programStep` — строка «⏹ Занятие не начато — начнёшь занятие, пауза по … закончится.» (`frontend/learning/chat/src/shared/session-texts.ts`, `step-card-text.ts`).

**Вклады дел.** `studyStalledTask` — второй вид «пауза закончилась» по `pauseInIdleLastDay` (дело конца паузы — единственный способ, каким дело открывается в простое с паузой: конец паузы ставит отметку «студенту сообщено», § 3 домена); заголовок, пояснение, «Новое дело» — строками из данных; варианты `study`, `pause`, `extend`, `drop` — подписи статичны (`node_modules/dmg-ui/docs/guides/service-module.md` § 4), видимость по `offer`. `studentIdleTask` — строки паузы (Ф3), «⏰ Напомнить позже» (Ф6); имя варианта `keep` прежнее.

**Уведомления.** Новое одно — `pauseReported` («Студент на паузе», событие `pauseReported`, получатели `ListStreamMentorsUcDef`, чтения `getUsersByIds`, `getStream`, `getStudentIdle`; ссылка «👤 Профиль»); вид — по `told` и `previousLastDay`, подсказка — по `number`/`extensions`. **Место — `platform/ui/src/streams/shared/pause-reported.notification.ts`**, код и вид — `frontend/streams/{logic,chat}/src/shared/`: по таблице видов (`node_modules/dmg-ui/docs/reference/naming.md`, строка «Уведомление») — папка сторис, куда ведёт ссылка, или `shared/`; ссылка ведёт в `profile`, своей сторис нет, `manage-stream/` — папка без сторис (У13), класть туда — новый случай C-DEBT-114. Меняются: `lapseWarning` (Ф2 приставка, Ф4 строка и ссылка «⏸ Пауза»), `studentLapsed` (Ф2), `lapseReported`, `lapseRecorded` (Ф3), `studentKept` (Ф6).

**`id` «Оставить» (вопрос 13а spec) — прежние:** сторис `keepStudent`, экран `keepTerm`, уведомление `studentKept`, вариант `studentIdleTask.keep`, действия `keepTerm` (`week`, `twoWeeks`, `silent`, `write`); меняются `label`, `description`, `hint`, тексты. Снимок беседы хранит адрес экрана (`InstanceJson` — `address`, `state`, `revision`: `node_modules/dmg-ui/packages/core/src/runtime/outcome.types.ts:147`) и имена действий в ссылках кнопок (`conversation-snapshot.ts:84`, `:154` в `node_modules/dmg-ui/packages/chat-ui/src/conversation/`); имени сторис и уведомления без действий в нём нет. Переименование экрана или варианта сделало бы лежащие кнопки устаревшими («Эта кнопка устарела.», D-UI-199), сторис и уведомления — только граф и тесты; домен `keepStudent`, `mentorKept` тоже не переименовывает. Снимки бесед работа не трогает: имена экранов и действий прежние, новых параметров у прежних экранов нет, данные экрана в снимке не лежат — data-keeper по UI: триггера нет.

**Состав, карточка, «Мой прогресс» (Ф5).** Значение `'pause'` → `'idle'` в `StudyStatus` и схемах данных трёх экранов (§ 2 UI), новое — «на паузе» (`StudyStatusLines`: «⏸ на паузе по …», «⏸ Паузы в потоке: N, всего M дн. из S», «Без занятий: N дн., с <дата>, не считая паузы по <дата>»); `standing-marks.ts` + `paused: '⏸'`, легенда, заметка строки; `StreamBreakdownLines` — «⏸ на паузе» в скобке «учатся».

**Слова.** Строка остатка («⏸ Паузы в потоке: осталось N дн. из M» / «не осталось…») и строка пауз в потоке — по одной константе в описании: первая — `learning`, вторая — `fe-app` (карточка, «Мой прогресс», дело и уведомление ментора `streams`). День школы «23 дек.» — один форматтер (У11). Значки SC-14 — Ф1 (`⏹` занятия) и Ф5 (остальные).

## 4. Фазы

Режим — новое поведение; цепочка Т3 без паузы — поведение сохраняется (К-15): её тесты Т3 остаются зелёными, правится только порог (Ф4). Одна ветка `study-pause`, фазы по очереди: общая запись студента, обход и вклады простоя. Комната фазы — своя копия от ветки; фаза с двумя слоями — по комнате на слой, сначала домен (`node_modules/dmg-core/docs/product/processes/stages/implementation.md`, «Комната»). Ревью — каждой фазы отдельной комнатой, сильная модель. Ревью фаз с UI — критерий data-keeper: `git diff ef6251943 -- platform/ui/src` — у прежних экранов не меняются `name`, `params` и ключи `actions` (лежащие снимки бесед, § 5). Модели — роли школы (`docs/product/manager.md`): простая / сильная / сильнейшая.

**Полный аудит** — один раз, фоном после Ф3: мутации домена простоя (`platform/domain/src/stream/student/student.ar.ts`, обход, `getStudentIdle`, `takePause`) и `backend/stream/src/student`. Причина: правило записи «перестал учиться» на живых данных получает третье измерение — паузу (ошибка — запись не тому человеку); в `backend/stream` уже 45 живых мутантов (T-DEBT-27, Ф5).

### Ф1. Пауза в «Моей учёбе» — тонкий сквозной

- **Цель:** студент в хабе берёт паузу на неделю, две или свой срок; пока она идёт, ни дел, ни предупреждений; занятие кончает паузу, пока она идёт — продлевается.
- **Истории:** Марина US-2 (целиком), US-1, US-5; Тимур US-2 (в своей учёбе); Алексей US-2. **К-1, К-3, К-6** (без ментора), **К-7** (продление, пока идёт), **К-12, К-13**.
- **Трогает:** домен — `StudentState.pauses`, `StudyPauseVo`, `StudyPauses`, `StudentAr.takePause`, `idleGoes`, `resumeStudy`/`hasIdleChain`, `drop`/`complete` (конец паузы), вид без пауз; UC `takePause` с политикой `canPause`; события `pauseTaken`, `pauseExtended`; `closeIdleTasks` `on` +2; `PauseStateVo` в `getStudentProgress` и `getStudentIdle` при любом статусе записи (К5; без менторских полей — Ф3). UI (черновик, tech-lead UI): кнопка «⏸ Пауза» / «⏸ Продлить паузу» в хабе, общий экран срока, итог над хабом, строка хаба на паузе, строка карточки шага. Концепция `stream.md` § 2, § 8. Правило значков «▶️ идёт / ⏹ не идёт / ⏸ только пауза» — в `docs/guides/channels/chat.md` (хвост ui; в Ф1, потому что Ф1 вводит «⏹» и «⏸ Пауза» на хабе).
- **Критерии:**
  - тест Ar — `takePause` `2w` у учащегося: пауза с `until` = начало дня школы через 14 дн., отметки, «Оставить» и предупреждения сняты; красный: метода нет;
  - тест Ar — отказы по порядку: `enrolled` в неидущем потоке → `STREAM_NOT_STARTED`, ждёт итога → `AWAITS_OUTCOME`, идёт занятие → `SESSION_RUNNING`, `seenUntil` не совпал → `PAUSE_CHANGED` с нынешним днём, срок потока 30, использовано 25, `2w` → `PAUSE_TOO_LONG {leftDays: 5}`; красный: кодов нет;
  - тест Ar — на паузе 10-й день простоя: `needsInactivityNotice` — нет, `stalledCase`/`idleCase` — нет; красный: `idleGoes` не знает паузы;
  - тест Ar — `startSession` на паузе: пауза `endedBy: study`, `studyResumed`, число пауз 1; `drop` и `complete` на паузе — `left`/`outcome`;
  - тест вида — запись с паузой: в `view()` и `viewAt()` ключа `pauses` нет; выходы `getUserStudy` и `getStudentProgress.student` — по списку допустимых ключей (T-DEBT-29 п. 2); красный: поле добавлено в состояние, а в перечни `stateView` и `v.omit` — нет, ключ уходит через `...rest`;
  - тест схемы — новая `StudentState` разбирает запись прежнего вида (с `notices`, `mentorKeep`, `lapseWarnings`, `studySessions`, без `pauses`): выход равен входу (`toEqual`), умолчания `[]` у `pauses` нет; прогресс — `count: 0`, остаток = срок потока; красный: умолчание или ключ в выходе (§ 5);
  - тест Ar — сброс цепочки не трогает `pauses`: взял паузу → занятие → снова молчит → обход — история на месте; красный: `clearIdle` по образцу `draft.notices = []` стирает и паузы (§ 5);
  - тест схемы — прежняя `StudentState` (`git show ef6251943:platform/domain/src/stream/student/student.state.ts`) разбирает запись с паузой, ключ `pauses` отброшен (откат, К-16); запись без пауз после `startSession` — без ключа `pauses`;
  - тест ER — `closeIdleTasks` на `pauseTaken`: «Учёба стоит» — `done`, «не занимается» — `cancelled`; красный: событий нет в `on`;
  - тест Ar — `PauseStateVo` у записи с итогом и у ушедшей после паузы: `count`, `days`, `termDays` из истории, `offer: none`, `current` нет (К5); красный: состояния паузы нет;
  - тесты допуска (§ 5а): Policy `canPause` — сам студент да; ментор потока и администратор — отказ со своим `denyMessage`; чужая запись — отказ; UC — гость закрыт на входе (`callers`), запись из другого потока — `NOT_FOUND`; гость в `getStudentProgress` не получает менторских ключей;
  - e2e — хаб → «⏸ Пауза» → «Неделя» → «🎓 Моя учёба» с паузой по дате; обход на 10-й день простоя — дела нет;
  - `bun run check`, `bun run arch:check`, `bunx dmg-core docs --check`; снимок состояния — новый UC и два события, объяснены в брифе (TST-09).
- **Зависит:** —. **Комната:** комната фазы, домен → UI; ритм — по одному. **Модель:** бриф — сильная (форма поля и операции задаёт все фазы; менеджер может предложить сильнейшую — ошибка формы хранения дорога после выпуска); тесты и код — сильная.
- **UI (tech-lead UI):** сторис `takePause`, экран `pauseTerm` — виды `new`, `extend` (на паузе), `none` (все причины, У3), сроки строкой, свой срок, отказы, исход на хаб с итогом без строки ментора (она — Ф3); хаб — `pause`/`extendPause`, «Учёба: ⏸ На паузе по …», абзацы у кнопок, заметка `pauseEnded`; строка карточки шага на паузе; значок «⏹ Занятие не начато» (SC-14: тот же файл `session-texts.ts` и тот же хаб, где появляется «⏸ Пауза» — двух смыслов на одном экране не оставляем); форматтер дня (У11); `takePause` — `visible: true` в этой фазе (`node_modules/dmg-ui/docs/guides/layer-review.md` § 2). Концепция `platform/ui/docs/learning.md` — новая сторис.
  - тест кода экрана `pause-term.scode.test.ts` (`RuntimeKit`): по `offer` — сроки строкой (остаток < 14 и ≠ 7 — «Остаток — N дн.»; на паузе — «Ещё неделя», «Ещё две недели»), `none` по каждой причине — свой вид без сроков; `write` `3w` при остатке 18 → `PAUSE_TOO_LONG` → тот же адрес, заметка с 18 и кнопка остатка; выход `taken` → хаб `streamId` записи; красный: `PauseTermScreenDef` нет во входе `@o-scl/ui` — тест не собирается;
  - тест кода хаба: на паузе — `extendPause`, без паузы с остатком — `pause`, `no_left` и идущее занятие — ни одного; `start` с `pauseEnded` в выходе → переход на шаг с заметкой; красный: действий нет в Def;
  - снимки примеров (`open-school-bot.preview.test.ts`; `bun test -u` только этого файла, разница просмотрена): `pauseTerm` — все виды; `studyHub` — на паузе, «паузы не осталось»; `studyStep` — строка о паузе; «⏹» на хабе и шаге;
  - e2e `runners/bot/tests/e2e/study-pause.e2e.test.ts` (`BotWorld`): хаб → «⏸ Пауза» → «Неделя» → хаб с итогом «⏸ Ты на паузе по …» и «Учёба: ⏸ На паузе по …»; на паузе «▶️ Начать занятие» → шаг с заметкой «⏸ Пауза закончилась — с возвращением.» → хаб «▶️ Учишься»; красный: на хабе нет кнопки «⏸ Пауза»;
  - `git grep -n "⏸ Занятие не начато" -- frontend platform/ui/src` — пусто; `bunx dmg-core show takePause` — входы `studyHub.pause`, `studyHub.extendPause`; снимок карточек дел (т13) — без разницы: фикстуры `getStudentIdle` дополняются полями выхода (правка теста, не снимка); гейт — `bun run scripts/agent-gate.ts`.
  - **Комната UI** — после домена, своя; ритм — по одному. **Модель:** бриф и код — сильная (новая сторис задаёт приём экрана срока для Ф2, Ф3); ревью — сильная.

### Ф2. Конец паузы и счёт без пауз

- **Цель:** пауза кончилась, студент не вернулся — в тот же день дело с выбором; через 2 дня — дело ментору; дни до записи считаются без дней паузы, после паузы предупреждения заново.
- **Истории:** Марина US-4, US-6 (её часть); Тимур US-4, US-5; Ержан US-3; Алексей US-4. **К-8, К-9, К-9а** (счёт и предупреждения заново), **К-7** (продление в день после и после занятия, «как было»), **К-6** (снова в тот же день), **К-15** (цепочка без паузы — прежние тесты зелёные).
- **Трогает:** домен — `idleMs` (одно вычисление: обход, `getStudentIdle`, `StreamMembersDqs`), `dueNotices`, `lapseStep`, `validLapseWarnings`, `lapseOutlook`, `noticeInactivity` (закрытие паузы), `pauseEnded`, `quiet` у `pauseEnded`/`inactivityReported`, `openStudyStalledTask` `on` +1, `openStudentIdleTask` тихо, описание `quiet` у `openTasks`, продление «встык» после конца и «как было»; `getStudentIdle` — `mentorLearnsAt`, `ends`, на паузе `lapse` и `mentorLearnsAt` «как если бы не вернулся» (К6), `days` и `pauseInIdleLastDay` при любом статусе (К4); выход `takePause` + `lapseAfter?` (К1). UI: вклад «Учёба стоит» в виде конца паузы, «Продлить» и «Как было» на экране срока. Концепция `stream.md` § 6.
- **Критерии:**
  - тест Ar — обход в момент `until`: пауза `endedBy: term`, отметка студенту, `pauseEnded` один раз; второй обход — ничего; ждущий итога — пауза закрыта, события нет; красный: обход не знает паузы;
  - тест Ar — молчал 20 дн., пауза 14 дн., срок 30: предупреждение — через 10 дн. после конца паузы (spec § 1, «Счёт после паузы»); взял паузу после предупреждения — предупреждение не раньше обхода конца, запись не раньше чем через 4 дня после конца;
  - тест Ar — после паузы дело ментору через 2 полных дня, не по 7-му дню;
  - тест Ar — один обход: предупреждение о записи и конец паузы → `pauseEnded.quiet`; ментору: «скоро запишем» и «не занимается» в один обход → `inactivityReported.quiet`; тесты ER — тихо, без `task.opened`; красный: признака нет;
  - тест Ar — продление в день после паузы: та же пауза, `extensions` 1, `until` от прежнего; после занятия в тот же день — `resumedAt`, «как было» — прежний конец; назавтра — новая пауза, число 2;
  - тест Ar — `lapseOutlook` на паузе — как если бы не вернулся к концу; `mentorLearnsAt` — обход через 2 полных дня после `until` (К6); красный: на паузе прогноза нет (`student.ar.ts:670`);
  - тест Ar — взял паузу после предупреждения: выход `takePause` несёт `lapseAfter` с датами после конца паузы, без предупреждения — нет (К1);
  - тест UC `getStudentIdle` — запись, ушедшая записью платформы после паузы в простое: `days` и `pauseInIdleLastDay` есть (К4);
  - `git grep -n "idleSince()" platform/domain/src/stream/stream-members.dqs.ts` — пусто;
  - e2e — пауза истекла → «Новое дело» «Учёба стоит» (конец паузы) → «⏸ Продлить паузу» → дело ушло;
  - `bun run check`, `bunx dmg-core docs --check`.
- **Зависит:** Ф1. **Комната:** комната фазы, домен → UI; по одному. **Модель:** бриф и код — сильная; менеджер предлагает Нурболату сильнейшую на бриф — правило времени и запись «перестал учиться» на живых данных.
- **UI (tech-lead UI):** вклад `studyStalledTask` — вид «пауза закончилась» (заголовок с датой, «узнает ментор» датой `mentorLearnsAt`, «📍», остаток, «📅» двух видов, «Новое дело» без даты; варианты `extend`/`pause` по `offer`); экран паузы — «день после» и «кончилась занятием» (строка «Как было»), новая пауза в том же простое («Пауза была по …», дни до и после); выходы `extended`, `again`, строка «📅» итога (К1); хаб — абзац «Пауза по … закончилась занятием…» и подпись кнопки по `offer`; «не считая паузы по …» студенту — `lapseWarning`, `studentLapsed` (+ чтение `getStudentIdle`, К4). Концепция `learning.md` — дело конца паузы.
  - тест кода вклада `study-stalled-task.pcode.test.ts`: `pauseInIdleLastDay` есть → вид конца паузы, варианты по `offer` (`extend` — «⏸ Продлить паузу», `new` — «⏸ Пауза», `none` — нет), «📅» после предупреждения — второй вид; красный: заголовок «Учёба стоит» у дела конца паузы;
  - снимок карточек дел: новый случай `stream.studyStalled` «конец паузы»; разница — только он (`bun test -u runners/bot/src/ui/open-school-bot-task-cards.test.ts`, другие снимки не обновляются);
  - тест кода экрана паузы: «день после» — сроки встык; «кончилась занятием» — строка «Как было — по …» и сроки от сегодня; выход «как было» — «⏸ Ты снова на паузе по …»; после предупреждения — строка «📅» в итоге; красный: вида нет — экран показывает «новую» паузу;
  - тесты кода `lapseWarning`, `studentLapsed`: `pauseInIdleLastDay` → приставка в данных, без паузы — текст Т3 как есть (К-15); снимки примеров;
  - e2e (`study-pause.e2e.test.ts`): обход в день после паузы → «📋 Новое дело: пауза в потоке … закончилась.» → «⏸ Продлить паузу» → «Ещё неделя» → хаб, дела нет; красный: дело открывается видом «Учёба стоит».
  - **Комната UI** — после домена; по одному. **Модель:** сильная (виды вклада и экрана по дате и способу конца паузы).

### Ф3. Ментор и пауза

- **Цель:** ментор узнаёт одним сообщением о паузе, которая заходит за 7-й день, и о продлении; о короткой — нет; «Оставить» на паузе отвечает правдой.
- **Истории:** Ержан US-2, US-4, US-8; Алексей US-1; Марина US-1 (ментор знает); Тимур US-2 (писать ментору не нужно). **К-4**, **К-6**, **К-7** (сообщения), **К-9а** (ментору — «была пауза» в цепочке).
- **Трогает:** домен — `mentorDueAt`, `mentorToldUntil`, событие `pauseReported`, `keep` — `ON_PAUSE`; `getStudentIdle` — `mentorFromLastDay`, `mentorToldLastDay`. UI: уведомление ментору «на паузе / продлена / снова на паузе» (подсказка связаться со 2-й паузы и повторного продления), строка «была пауза по …» в деле «не занимается» и в `lapseReported`, `lapseRecorded`; строка студенту на экране срока «если пауза продлится по … — ментор получит сообщение».
- **Критерии:**
  - таблица случаев теста Ar (правило 11): пауза кончается раньше дня дела — `pauseReported` нет; заходит — один раз `first`; продление ниже порога — нет; продление, которое довело до порога, — `first`; продление после сообщения — `moved` с прежним днём; «как было» — нет; новая пауза в том же простое — порог от конца прошлой + 2 дня, `previousLastDay`; дело ментору уже было — `first`, `idleNoticedAt`; предупреждение ментору о записи было — `recordWasAt`; красный: события нет;
  - тест Ar — `keep` на паузе → `ON_PAUSE` с последним днём;
  - тест получателей `pauseReported`: ментор этого потока получает, ментор другого потока и сам студент — нет (§ 5а);
  - снимки примеров уведомления (`dmg-ui`) — три вида и подсказка;
  - `bun run check`, `bunx dmg-core docs --check`.
- **Зависит:** Ф2 (порог после прошлой паузы — правило 9). **Комната:** комната фазы, домен → UI; по одному. **Модель:** сильная. После фазы — полный аудит фоном (выше).
- **UI (tech-lead UI):** уведомление `pauseReported` (`streams/shared/`, § 3 «UI: устройство») — виды «на паузе», «продлена / изменена», «снова на паузе», подсказка связаться, строки «Дело «не занимается» закрыто», запись «было → стало», «⏸ Паузы в потоке» по правилу SC-6 «ui»; экран паузы — строка ментора (`mentorFromLastDay`, `mentorToldLastDay`), итог «Ментор получит сообщение.» по `mentor`; `studentIdleTask` — «⏸ Была пауза по … — её дни не в счёт.», «⏸ Паузы в потоке», «📨 Дело «Пауза закончилась» у студента с …», «Новое дело» и напоминание с «— была пауза по …»; `keepTerm` — состояние «на паузе» в `KEEP_STATES` и `catches` `ON_PAUSE`; «не считая паузы по …» — `lapseReported` (+ чтение `getStudentIdle`), `lapseRecorded`. Концепция `platform/ui/docs/streams.md` — новое уведомление.
  - тест кода `pause-reported.ncode.test.ts`: `told: first` / `moved` (позже — «продлена», раньше — «изменена») / `previousLastDay` — свой текст; подсказка при `number ≥ 2` или `extensions ≥ 2`; отказ чтения имени — «Студент»; красный: уведомления нет в наборе;
  - снимки примеров уведомления — пять образцов SC-6; снимок карточек дел — новый случай `stream.studentIdle` «после паузы» (тот же порядок `-u` одного файла);
  - тест кода `keepTerm`: пауза идёт → состояние «на паузе», кнопок решения нет; отказ `ON_PAUSE` → перечитать; красный: состояние `open` на паузе;
  - e2e: пауза на две недели после занятия → ментору сообщение «на паузе по …»; неделя от занятия — ментору ничего; красный: сообщения нет.
  - **Комната UI** — после домена; пачкой (образцы — `lapseReported`, Ф1). **Модель:** бриф — сильная (правило «когда какая строка» в одном уведомлении); тесты и код — простая; ревью — сильная.

### Ф4. Первое слово — на 3-й день, пауза в деле и предупреждении

- **Цель:** кто молчит без паузы, на 3-й день получает дело «⚠️ Учёба стоит» с выходами «К учёбе», «⏸ Пауза», «Покинуть учёбу» и датой записи; в предупреждении перед записью — тоже «⏸ Пауза».
- **Истории:** Тимур US-1, US-2; Марина US-7. **К-10, К-2, К-17** (D-DEBT-57), **К-12** (остатка нет — в деле), **К-15** (порог — единственная правка цепочки).
- **Трогает:** домен — `WARN_AFTER_DAYS` 5 → 3, описания «с 5-го дня» (признак выше). UI: вклад «Учёба стоит» (выход «⏸ Пауза», дата записи, значок ⚠️), ссылка «⏸ Пауза» в `lapseWarning`. Запись D-DEBT-57 удаляется. Концепция `stream.md` § 6 (порог).
- **Критерии:** тест Ar — обход на 3-м полном дне: `inactivityWarning` (красный: порог 5), ментору — с 7-го как было; характеризация цепочки Т3 зелёная без правок, кроме порога; e2e — дело «Учёба стоит» → «⏸ Пауза» → срок → хаб, дело ушло; снимок вклада — дата записи тем же прогнозом, что у ментора; `git grep -n -E '5-го|5 полных|5 дней в идущем' -- platform backend frontend 'platform/*/docs'` — пусто; `git grep -n "D-DEBT-57" -- docs` — только журнал и архив.
- **Зависит:** Ф1 (экран срока), Ф2 (прогноз с паузой). **Комната:** в комнате брифа или комната фазы; пачкой. **Модель:** бриф — сильная; тесты и код — простая (по образцу Ф1).
- **UI (tech-lead UI):** вклад обычного вида — заголовок «⚠️ … стоит N дн.», пояснение «можно взять паузу или покинуть учёбу…», вариант `pause` (у обычного вида — всегда «⏸ Пауза»), остаток, «📅» двух видов (D-DEBT-57), описания вклада «с 3-го дня»; `lapseWarning` — строка «Если сейчас не до учёбы — можно взять паузу: в потоке на неё осталось N дн.» (в день после паузы — «можно продлить паузу») и ссылка «⏸ Пауза» на `pauseTerm` по `offer` (подпись — У1).
  - тест кода вклада: обычный вид при остатке — вариант `pause`, без остатка — строка «не осталось» и варианта нет; «📅» тем же прогнозом, что у ментора; красный: варианта `pause` нет;
  - снимок карточек дел: разница `stream.studyStalled` — ⚠️, «⏸ Пауза», остаток, «📅» (принимается `-u` только `open-school-bot-task-cards.test.ts`; критерий домена «снимок вклада» — этот снимок);
  - тест кода `lapseWarning`: ссылка на `pauseTerm` при `offer ≠ none`, нет — нет; снимки примеров; красный: ссылки нет в `links()`;
  - `git grep -n "⏸ Учёба в потоке" -- platform/ui/src frontend` — пусто.
  - **Комната UI** — после домена, пачкой. **Модель:** простая; ревью — сильная.

### Ф5. «Пауза» — одно значение

- **Цель:** «пауза» и «⏸» значат только паузу студента: в составе — «⏸ пауза по …», отставание без паузы — «без занятий N дн.» с началом счёта; на карточке — паузы в потоке.
- **Истории:** Алексей US-3, US-6; Ержан US-1, US-7, US-8; Тимур US-3; Марина US-3. **К-5, К-5а, К-11**; SC-14.
- **Трогает:** домен — `StandingVo` + `paused`, строка `StreamProgressRow` + `pauseLastDay?` (К2), сводка, ранги, медиана без пауз, `LagReasonVo` `pause` → `idle`, `LagInfo` + `afterPause`, `StudentCardVo` + `idleFrom`, `idleFromStudy`, `pauseInIdleLastDay`. Домен и UI — в одной фазе: `Record<Standing, …>` UI (`frontend/streams/logic/src/shared/standing-marks.ts:5`) не соберётся без нового значения. UI: состав, легенда, карточка студента, «Мой прогресс» (`frontend/app/src/study-status*.ts`), значки «⏸» (четыре смысла — `reviews/facts.md` § 7). Пример в D-OS-10 (`docs/decisions.md:285`) и пример «⚠️ Пауза в учёбе: 5 дн.» в `docs/product/path-principles.md:50` («Факт, а не оценка»; хвост ux — по предложению product). C-DEBT-112 (`study-progress.*`) — тем же коммитом.
- **Критерии:** тест DQS — запись на паузе: положение `paused` при любом отставании и `pauseLastDay` строки, вне медианы, в сводке `paused` ⊂ `studying`; после паузы — `afterPause`, часы без паузы; `git grep -n -E "'pause'" -- platform/domain/src frontend platform/ui/src` — только значения паузы (список — в брифе); снимки состава, карточки, «Моего прогресса»; `bun run check`.
- **Зависит:** Ф2 (`idleMs`). **Комната:** комната фазы, домен и UI одной комнатой (одна сборка типов); пачкой. **Модель:** бриф — сильная (словарь трёх экранов); тесты и код — простая.
- **UI (tech-lead UI):** согласен — одна комната. Состав: значок «⏸» и заметка «· пауза по …» (К2), «· без занятий N дн.[, не считая паузы]», легенда, порядок «по состоянию»; сводка — «⏸ на паузе» в скобке «учатся» (`StreamBreakdownLines`: «Студенты» и «Менторство»); карточка и «Мой прогресс» — `StudyStatus` `'pause'` → `'idle'` + «на паузе», «⏸ Паузы в потоке» (и у записи с итогом и ушедшей, К5), «Без занятий: N дн., с <дата>» / «не считая паузы по <дата>»; схемы данных трёх экранов (§ 2 UI); значки SC-14 — «✏️ Срок без занятий» (`stream-idle-term.view.ts:28`), «📍 Остановился здесь» (`program-marks.ts:14`, `step-status.ts`, описания `program-data.ts:20`, `program-source.ts:188`).
  - тесты `StudyStatus`, `StudyStatusLines`, `StreamBreakdownLines`, кода состава и карточки: на паузе — одна строка статуса без дней и темпа; после паузы — «не считая паузы»; счёт от начала учёбы — «, с <дата>»; красный: значения `'paused'` нет — `Record<Standing, …>` не собирается;
  - признак (проба на этом дереве — 16 строк в коде, тестах и описаниях: `study-status-lines.ts:100`, `:104`, `standing-legend.ts:9`, `:11`, `stream-compare.view.ts:17`, …): `git grep -n -E 'Долгая пауза|долгая пауза|Пауза в учёбе|пауза или темп|пауза \$\{' -- frontend platform/ui/src ':!*.snap'` — пусто; `git grep -n "⏸" -- frontend platform/ui/src ':!*.test.ts' ':!*.snap'` — только смыслы паузы (сейчас 10 строк, четыре смысла);
  - снимки примеров состава, «Студентов», карточки, «Моего прогресса», срока потока, программы.
  - **Модель UI:** простая по брифу; ревью — сильная.

### Ф6. «⏰ Напомнить позже»

- **Цель:** ментор до нажатия и в итоге видит, что кнопка — только напоминание и дату записи не сдвигает, и подсказку о паузе; студент вместо «Ментор оставил тебя» — дату записи и «⏸ Пауза».
- **Истории:** решение Нурболата § 5, п. 4–6 (Ержан, фасилитация Т3). **К-18, К-19**.
- **Трогает:** домен — подписи и описания `keepStudent`, `mentorKept` (вопрос 13а); `getStudentIdle.keepEnds?` (К3) и правило «срок напоминания → момент» из `KeepStudentUc` в домен — один метод для команды и чтения; D-OS-23 (`docs/decisions.md:465`) — слово «Оставить»; образец листа голоса `docs/product/about/voice.md:46` («🤝 Оставить») — на выпуске, строка «Лист голоса» ниже. UI: кнопка, экран срока напоминания, итог, уведомление студенту; `id` сторис и уведомления — решает tech-lead UI (лежащие снимки бесед).
- **Критерии:** тест — `keepEnds` и `until` команды `keepStudent` на одном моменте совпадают (одно правило), на паузе и без дела ментора `keepEnds` нет (К3); `git grep -n "startOfDayAfter" -- backend/stream/src/student/uc/keep-student.uc.ts` — пусто; `git grep -n -i -E "остаёшься в потоке|оставил тебя|Оставить студента в потоке" -- platform frontend` — пусто; снимки экрана, итога и уведомления; e2e — «⏰ Напомнить позже» → срок → итог с датой записи; `bun run check`.
- **Зависит:** Ф3 (строка дела ментора), Ф4 (дата записи студенту). **Комната:** в комнате брифа; пачкой. **Модель:** простая (тексты по SC-16); ревью — сильная.
- **UI (tech-lead UI):** `id` — прежние (§ 3 «UI: устройство»); меняются подписи сторис `keepStudent`, экрана `keepTerm`, варианта `keep` («⏰ Напомнить позже», «что будет» — SC-16), уведомления `studentKept`. `keepTerm`: вопрос жирным, «только для тебя» и дата записи (два вида), совет о паузе / «не осталось», «📅 Через неделю — …, через две недели — …» (К3), выходы «✅ Напомню …» / «✅ Напоминать не буду…» с датой записи; `studentIdleTask` — строка совета о паузе, «⏰ Напомнить позже: <дата>»; `studentKept` — текст SC-16 шаг 4, «📅», ссылка «⏸ Пауза» на `pauseTerm` по `offer`; описание `resumeStudy` без «Ментор оставил тебя»; `platform/ui/docs/streams.md:60` — «Оставить» и ссылка на снятый C-DEBT-117 (У12).
  - снимки примеров `keepTerm` (открыт, после предупреждения, паузы не осталось, на паузе), `studentKept` (с паузой, без остатка, после предупреждения); снимок карточек дел — разница `stream.studentIdle` (`-u` одного файла);
  - тест кода `studentKept`: ссылка на `pauseTerm` при остатке, без — нет; красный: ссылки нет в `links()`;
  - признак домена расширен на UI-подписи: `git grep -n -i -E "остаёшься в потоке|оставил тебя|Оставить студента|🤝 Оставить|остаётся в потоке" -- platform frontend` — пусто.
  - **Модель UI:** простая; ревью — сильная.

### Ф7. Выпуск: список «на паузе» и строки проверки

- **Цель:** до выкатки — список тех, кто получит «Учёба стоит» в первую ночь; до отката — список записей на паузе с датами; строки в проверку выпуска.
- **Истории:** служебная. **К-16** (вторая и третья части).
- **Трогает:** `scripts/pause-preview.ts` (только чтение, по образцу `scripts/lapse-preview.ts`): режим «выпуск» — учащиеся идущих потоков без ждущих итога, без отметки «студенту сообщено», с простоем 3–4 полных дня на момент первого обхода; режим «откат» — идущие паузы **и паузы, кончившиеся сроком в нынешнем простое** (по замечанию data-keeper: их дни прежний код тоже сочтёт простоем и может сразу дойти до срока потока); по каждой — поток, имя, последний день, сколько дней простоя увидит прежний код по своему правилу (полные сутки от `idleSince()`, без вычета пауз, пороги 5 / 7, срок потока) и что он пришлёт: «Учёба стоит», «не занимается», предупреждение — и когда запись «перестал учиться» (не раньше чем через 4 дня). Даты — по зоне школы, не `TEST_SCHOOL.timeZone` (DISC-OS-60 п. 4). Строки в `docs/guides/testing/release-check.md`, «Порядок» — ниже.
- **Критерии:** тест скрипта на образце (`lapse-data.test-kit.ts`) — оба режима; в режиме «откат» есть запись, чья пауза кончилась сроком в нынешнем простое, и прежнее правило даёт ей предупреждение в первую ночь; красный: в списке только идущие паузы; без записи в каталог данных; `bun run check`.
- **Зависит:** Ф1–Ф4. **Комната:** в комнате брифа; пачкой. **Модель:** простая.

**Строки к выпуску** (`docs/product/works.md`, «Закрытие работы»; ведёт координатор):

- **Первая ночь.** Все, кто не занимается 3–4 дня и дела не имеет, получат «Учёба стоит» в первый обход разом; решено — выпускать как есть (раздел 6, «Решено без человека», п. 23); число на момент выкатки — `scripts/pause-preview.ts` или `lapse-preview` с разрешения Нурболата.
- **Что лежит у людей.** Открытые дела «Учёба стоит» и «не занимается» рисуются новыми вкладами (кнопка «⏸ Пауза», дата записи, «⏰ Напомнить позже»); прежние сообщения «Скоро запишем» и «Ментор оставил тебя» остаются старым текстом без «⏸ Пауза»; снимки бесед на экране «Оставить» — случай брифа Ф6.
- **Выпуск не меняет записей**: ключ `pauses` появляется только операцией «Взять паузу»; обход, занятие, уход и итог правят его лишь там, где он есть; после выкатки `grep -c '"pauses"' data/streams/students.json` — 0, пока никто не взял паузу (§ 5).
- **Откат.** Прежний код читает все записи и при первой записи **любой** записи переписывает файл — паузы теряются у всех; у тех, кто на паузе или чья пауза кончилась сроком в нынешнем простое, в первую ночь придут «Учёба стоит» и «не занимается» (дни паузы он считает простоем, пороги 5 и 7), цепочка срока начнётся заново — запись «перестал учиться» не раньше чем через 4 дня (`LAPSE_STEP_DAYS` × 2, `student.types.ts:12`). Порядок: `scripts/pause-preview.ts --rollback` на месте (только чтение, с разрешения Нурболата) → список и решение Нурболата → `pm2 stop`, `bun run backup`, откат. История пауз после возврата выпуска теряется у всех записей — остаток снова полный; целы они только в снимке `before-rollback` (§ 5).
- **Файл задач** — размер `task/tasks.json` до и после первой ночи (C-DEBT-91).
- **Лист голоса** — образцы «Учёба стоит» (3 дня, ⚠️, «⏸ Пауза», строка «Паузы ещё нет в боте» уходит) и «Ментор оставил студента», образец «Студент не занимается 7 дней (ментору)» с «🤝 Оставить» (`docs/product/about/voice.md:46`) — к SC-16: «⏰ Напомнить позже», дата записи не сдвигается, подсказка о паузе (хвост voice) — product при выпуске (spec § 0).

**Порядок:** Ф1 → Ф2 → Ф3 → Ф4 → Ф5 → Ф6 → Ф7; Ф5 и Ф6 независимы друг от друга по файлам домена, но Ф6 трогает вклад ментора после Ф3 — параллель не предлагаю.

**Не покрыто платформой** — не найдено. Условного уведомления в `dmg-ui` нет (расхождение 1), но оно не нужно: событие на каждое сообщение — приём проекта, не обход. День школы в агрегате — аргументом по прецеденту проекта (расхождение 2).

**UI (tech-lead UI).** Порядок и нарезку принимаю: Ф7 — без UI; Ф5 — одна комната. Одно уточнение — значок «⏹ Занятие не начато» из Ф5 в Ф1 (причина в Ф1). Снимок карточек дел т13 (`open-school-bot-task-cards.test.ts`) приходит в ветку при обновлении из `main`; фазы, которые меняют вклады, принимают `-u` только этого файла с просмотром разницы, новый вид дела без случая там краснеет тестом полноты — новых видов работа не заводит.

**Не покрыто платформой (UI):**

- **Подпись ссылки уведомления по данным** (У1): `links()` даёт одну подпись на экран (`node_modules/dmg-ui/packages/core/src/manifest/notification-def.ts:108`), а «⏸ Пауза» / «⏸ Продлить паузу» ведут на один экран. Решение — **обход**: в `lapseWarning` ссылка всегда «⏸ Пауза», «продлить» — словом в тексте, экран сам открывается видом продления. Случай первый — **обсуждение** «обход: подпись ссылки уведомления по данным» в `docs/roadmap/discussion.md` (заводит Ф4), заявка — при втором случае; рядом — DISC-UI-81 `dmg-ui` (ссылка уведомления на действие, триггер «работа над ссылками уведомлений»), координатору — сообщить пакету как случай к нему.
- Остальное покрыто: подписи сроков из данных — действие строки (У10); заметка о паузе на шаге — `notes` (У5); отказ со значением из payload — `caught` с заметкой (`screen-code.types.ts:160`); итог на хаб записи — `atExit` (D-UI-193); вариант вклада по данным — доступность в коде вклада.

## 5. Данные

*data-keeper (2026-12-18). Триггер — новое поле записи студента, откат. Живые данные не читались; формат — по коду: `StudentState` — `v.object` (`platform/domain/src/stream/student/student.state.ts:211`, valibot 1.5 отбрасывает незнакомые ключи), репозиторий разбирает весь файл одной схемой и **переписывает весь файл при любой записи**: `write` берёт строки через `rows()` → `v.parse(Rows, raw)` (`backend/stream/src/infra/student.json-repo.ts:76`, `:92`).*

| Что | Было | Станет | Новый код читает лежащее | Прежний код читает новое (откат) | Действие |
|---|---|---|---|---|---|
| студент: `pauses` (`StudyPauseVo[]`) | нет | ключ только у записи, которая брала паузу; история не стирается | да: нет ключа — пауз не было, остаток полный | да: ключ отбрасывается. Теряется **у всех записей файла при первой записи любой записи студента** (`write` → `rows()`), не «при записи агрегата» — после отката это минуты | список до отката (Ф7); тесты Ф1 — ниже |
| студент: `notices`, `mentorKeep`, `lapseWarnings` | ставит и снимает цепочка простоя | + снимает взятие паузы (`clearIdle`); конец паузы ставит прежнюю отметку `inactivity_warn_student` | да | да: значения прежние | — (на откате у тех, кто на паузе, цепочка пуста — прежний обход начнёт её с начала) |
| студент: статусы, виды отметок, `abandonDetails`, занятия | — | новых значений нет (§ 3, «Поле `pauses`») | да | да | ревью фаз домена: `git diff ef6251943 -- platform/domain/src/stream/student/student.state.ts` — только `pauses` и его VO |
| задачи `task/tasks.json` | виды `stream.studyStalled`, `stream.studentIdle` | те же виды, исходы (`task.state.ts:33`) и ключ; дел больше (порог 3, конец паузы) | да | да | размер файла — строка выпуска (C-DEBT-91) |
| снимки бесед `data/conversations/`, ссылки `data/links/` | адреса прежних экранов | + адреса `pauseTerm`; у прежних экранов `id`, `params` и имена действий прежние (§ 3, «UI: устройство») | да: в снимке — адрес, состояние, ревизия (`node_modules/dmg-ui/packages/core/src/runtime/outcome.types.ts:147`), данных экрана нет — новое значение `KeepStateField` в снимок не попадает | да, без сбоя: адрес `pauseTerm` — отказ `unknownScreen` (`node_modules/dmg-ui/packages/core/src/runtime/screen-runtime.ts:79`) → «Прежний экран не восстановлен — начнём сначала.»; новое действие прежнего экрана — «недоступно» (`node_modules/dmg-ui/packages/core/src/runtime/action-run.ts:53`) | — |

**Путь — без миграции и без скрипта обратной правки.** Миграция не нужна: лежащая запись без ключа — «пауз не было», и это правда. Скрипт по образцу `scripts/lapse-rollback.ts` не нужен: тот правил значение перечня, которое прежняя схема не принимала и роняла чтение всего файла (`reviews/facts.md` § 10); здесь новых значений нет, прежний код файл читает. Откат — только кода; **снимок до выкатки не восстанавливать** (шапка `scripts/deploy.sh`, `docs/guides/ops/backup.md:130` предлагают вернуть его при смене схемы — здесь это стёрло бы все шаги, занятия и решения после выкатки).

**Чем держится К-16.** (1) «Выпуск не меняет записей» — ключ появляется только операцией «Взять паузу»; закрывают паузу (обход, занятие, уход, итог) только у записей, где ключ уже есть; у поля нет умолчания. (2) «Прежний код читает» — `v.object` и ни одного нового значения в перечнях; тест прежней схемы (Ф1). (3) «До отката список и решение Нурболата» — `pause-preview` в режиме «откат» и порядок ниже; список снимается, **пока работает новый код или с остановленным ботом до запуска прежнего** — после первой записи прежнего кода паузы остаются только в снимке.

**Сколько и чьих.** `data/streams/students.json` (ключ — только у взявших паузу), `data/task/tasks.json` (больше дел прежних видов), `data/conversations/`, `data/links/` — все вне git, входят в бэкап (`docs/guides/ops/data.md`, «Каталоги»). Для масштаба — по чтению координатора 2026-12-17: 104 записи, 14 `active` (§ 6, п. 23).

**Обратимость.** Выкатка: системный снимок `before-deploy` — шаг `scripts/deploy.sh`. Откат: снимок `before-rollback` до запуска прежнего кода — в нём паузы целы. Безвозвратно после отката: история пауз в рабочем файле (остаток снова полный); вернуть её при повторном выпуске можно только из этого снимка отдельным скриптом — не готовим (spec § 4, «Живые данные»: потеря истории принята).

**Идущее.**
- *Выпуск.* У записей без паузы `idleMs` = прежние полные сутки от `idleSince()`: идущие цепочки Т3, «Оставить» и предупреждения не меняются (К-15). Первая ночь — дела с 3-го дня тем, у кого отметки нет (§ 6, п. 23). Открытые дела рисуются новыми вкладами.
- *Откат.* Прежний код считает дни паузы простоем (пороги 5 / 7, срок потока). Задевает не только **идущие** паузы, но и записи, где пауза **кончилась сроком в нынешнем простое**: после неё новый код считает простой без её дней, прежний — с ними, и может сразу дойти до срока потока → «скоро запишем», запись «перестал учиться» через 4 дня (`LAPSE_STEP_DAYS` × 2, `student.types.ts:12`). Пауза, кончившаяся занятием, простоя не продлевает — её в списке нет. Рычаги решения на прежнем коде: написать студенту и ментору; поднять срок потока (до 90 дн., на весь поток — отложит предупреждение, а выданное снимет при простое меньше срока, `lapseStep`, `student.ar.ts:1574`); принять.

**`pause-preview` (Ф7) — требования data-keeper.** Только чтение (`DB_DIR`, репозитории без записи; тест — каталог данных не меняется, как у `lapse-preview`); вывод с именами — только координатору, не в общие каналы. Режим «выпуск» — тем же правилом, что первый обход нового кода (как `lapse-preview` берёт `lapseOutlook`), а не отдельным «3–4 дня». Режим «откат» — учащиеся, у кого в нынешнем простое есть пауза (идущая или кончившаяся сроком): поток, имя, последний день паузы, дни простоя **по прежнему правилу** (полные сутки от `idleSince()`/зачисления, без вычета пауз) и что пришлёт прежний обход в первую ночь (дело студенту с 5-го дня без отметки, ментору с 7-го, «скоро запишем» при сроке потока, запись — дата); пороги прежней версии — константами скрипта, не `WARN_AFTER_DAYS` нового кода (3). Зона — не `TEST_SCHOOL.timeZone` (`scripts/lapse-preview.ts:70`, DISC-OS-60 п. 4). Случаи теста: пауза идёт; кончилась сроком, простой после; простой с паузой ≥ срок потока → «скоро запишем» и дата записи; кончилась занятием — нет в списке.

**Снимки бесед.** Вывод tech-lead UI подтверждаю: прежние экраны и действия не переименовываются, новых `params` у прежних экранов нет (у `keepTerm` — `v.strictObject` `streamId`, `studentId`, `platform/ui/src/streams/keep-student/keep-term.screen.ts:45`), данные экрана в снимке не лежат. Триггера по снимкам нет. Проверка остаётся ревью UI-фаз: в `git diff ef6251943 -- platform/ui/src` у прежних экранов нет изменённых `name`, `params` и удалённых ключей `actions`.

**Фикстуры и мир.** Не меняются. `data/fixtures` не в git — его сеет мир (`runners/bot/scripts/seed-fixtures.ts`); новое поле необязательно, миры собираются как есть. e2e строят запись в `BotWorld`; ручной прогон доходит до всех видов через UI и часы мира (`/clock +Nd`, `docs/guides/testing/test-worlds.md` § 4): взять паузу → `/clock` к концу → дело конца паузы; срок 30 дн. → «паузы не осталось». Запись «на паузе» в мире — только если tester попросит ради скорости прогона.

**Тест «старая запись → разбор»** (сверх критериев Ф1):
- новая `StudentState` разбирает запись прежнего вида (с `notices`, `mentorKeep`, `lapseWarnings`, `studySessions`, без `pauses`) — выход равен входу (`toEqual`): у `pauses` нет умолчания; чтение прогресса — `count: 0`, остаток = срок потока; красный: умолчание `[]` или ключ в выходе;
- `clearIdle` и сброс цепочки не трогают `pauses` (не по образцу `draft.notices = []`, `student.ar.ts:1485`); тест: взял паузу → занятие → снова молчит → обход — история на месте.

**Порядок к выпуску** (для строк Ф7 и `docs/guides/testing/release-check.md`, «Порядок»; живые данные — только чтение и только с разрешения Нурболата, имена — координатору):
- *До выкатки:* `bun run data:audit` на проде — 0 ошибок; число первой ночи — `pause-preview` режима «выпуск» (как `lapse-preview` в Т3); CHANGELOG «Migration»: миграции нет, откат — ниже.
- *Выкатка:* `bash scripts/deploy.sh X.Y.Z` (остановка, снимок `before-deploy`, checkout, запуск); миграции нет.
- *После выкатки:* `bun run data:audit` — 0 ошибок; `grep -c '"pauses"' data/streams/students.json` — 0, пока никто не взял паузу (К-16, ч. 1); логи pm2.
- *После первой ночи:* `data:audit`; размер `task/tasks.json` (C-DEBT-91).
- *Откат:* подтверждение Нурболата → `DB_DIR=data bun run scripts/pause-preview.ts --rollback` при работающем новом коде → решение Нурболата по списку → `pm2 stop o-school-bot` → `bash scripts/backup.sh before-rollback` → повтор `pause-preview --rollback` на остановленном (разница — новые паузы, к решению) → `bash scripts/deploy.sh <прежняя>` **без восстановления снимка** → `bun run data:audit` на прежнем теге → логи pm2. Откат ниже `v0.28.0` — сверх этого строки отката Т3 (`CHANGELOG.md`, 0.28.0: `scripts/lapse-rollback.ts`).

**Хвост** (не действие фаз): строка `docs/guides/ops/backup.md:130` и шапка `scripts/deploy.sh` велят при смене схемы откатываться вместе со снимком до выкатки — для необязательного поля это лишнее и опасно (стирает всё после выкатки); уточнить формулировку — data-keeper, при закрытии работы.

## 5а. Доступ

*security-auditor (2026-12-18; триггеры — новый вызывающий, новые сведения в публичном чтении, новое уведомление). Намеренно открытое — прогресс студентов публичен (решение Нурболата 2026-11-28, `values.md` § 3; пауза и число пауз — в этом ряду, spec § 6, п. 17). Не открыто — паузы в профиле, сводках и для работодателя.*

**Вызов `takePause`.**
- Допуск — только `isSelf` (новое правило `canPause` = `isSelf`; `callers: ['user']` — гостю, системе и агенту закрыто на входе). Ментор потока и администратор паузу не ставят: spec § 1, их правил в политике нет. Чужая запись — отказ политики; запись не из этого потока (`streamId` ≠ потока записи) — `NOT_FOUND` в `load`, как у `startSession` (`belongsToStream`). Порядок «найти → право» оставляет различимыми «нет записи» и «нельзя»; для UUID-идентификаторов это прежний уровень (прецедент `startSession`, `keepStudent`).
- Срок — `PauseTermVo` на `StudyTerm.days` (`study-term.ts:19`): формат `^\d{1,3}[dw]$` после обрезки краёв и приведения регистра (до 3 цифр — `999w` = 6993 дня не переполнит число), границы 1–90 дн. проверяет схема входа до UC; мусор (`abc`, `-5d`, `1e3d`, `5d; x`, юникод-цифры — `\d` без флага `u` их не берёт, пустая строка) — отказ схемы, текст отказа без эха введённого. `0d`, `91d`, `13w` — вне границ, тот же отказ. Предел остатка за поток — второй, независимый барьер в агрегате (`PAUSE_TOO_LONG`): схема держит форму, остаток — правило записи; при срезе остатка срок не обрезается молча.
- Двойное нажатие и устаревший экран — `seenUntil` + защита версии записи (решение 12): вторая копия уже не видит прежнего конца и получает `PAUSE_CHANGED` с нынешним последним днём; повторно не продлевает и не берёт «вторую» паузу. Общий случай «паузы не видел, а она есть» — тоже `PAUSE_CHANGED`. Гонка с обходом — проигравшая запись повторяется в обходе (решение 12), а не молча перетирается. Побочное действие (`pauseReported`) публикуется один раз на сдвиг сообщённого конца (`mentorToldUntil`).
- Меняет только `pauses` и цепочку простоя (`clearIdle`) своей записи; путей к файлам и чужим записям во входе нет.

**Чтения.**
- `getStudentProgress` (`allowAll`, включая гостя, нужен лишь UUID записи): пауза (идущая — по какой день, число пауз, дни, остаток), `paused` в положении, начало счёта простоя (`idleFrom`, `pauseInIdleLastDay`) — открыто намеренно, как карточка и «Мой прогресс» (spec К-11, п. 17). Причины паузы нет нигде (spec: не спрашиваем) — раскрывать нечего. Поле `offer`/`noneReason` — о возможности самой операции (по записи, не по зрителю): сведений сверх уже публичных (`session`, статус) не даёт. **Не должно попасть в публичное:** `mentorFromLastDay`, `mentorToldLastDay`, `mentorLearnsAt`, `ends` — только в `getStudentIdle`; тест Ф1 — гость и чужой студент читают прогресс и не получают этих ключей.
- `getStudentIdle` — `canSeeIdle` (сам студент или ментор потока), как есть; политика не расширяется. Администратор его не читает — прежнее решение.
- `StudentView` и `getUserStudy` (профиль, `profile*`, `studentCard`) — без `pauses`. **Дыра в плане:** `stateView` отдаёт `...rest` от `structuredClone(this.state)` и вырезает ключи перечнем (`student.ar.ts:1393-1400`), поэтому новый ключ `pauses` уйдёт наружу сам, пока его не добавят в оба перечня — в `v.omit` (`student.ar.ts:228`) и в деструктуризацию `stateView`. Вид схемой не обрезается (`v.omit` — тип, не фильтр выхода). Тест вида в Ф1 (красный до правки): запись с паузами → `view()`/`viewAt()` и выход `getUserStudy` и `getStudentProgress.student` не содержат `pauses`; плюс проверка `Object.keys` по списку допустимых.
- Для работодателя — нет: отдельного чтения для него в плане нет, паузы живут только в прогрессе записи (guest-доступ к нему — общий прежний, не расширяется).

**Злоупотребления.**
- Держать место бесконечно — предел за поток: сумма дней пауз ≤ срок потока, день не меньше одного (`StudyPauses`), так что дробление на 1-дневные не обходит предел; продление встык — та же пауза, не новая; «как было» — не прибавка. Занятие кончает паузу, но дни уже посчитаны. Срок потока уменьшили — идущая пауза не режется, остаток 0.
- Спрятаться от ментора: паузой нельзя — конец паузы даёт дело (студенту, затем ментору через 2 полных дня), пауза за 7-й день сообщается (`pauseReported`), продление сдвигает сообщённый конец, история и остаток видны ментору на карточке и в `getStudentIdle`. Остаточный риск — серия коротких пауз, каждая не заходит за 7-й день: ментору она не сообщается сразу, он видит счёт пауз и дней на карточке и узнаёт после конца пауз; ограничено остатком потока. Приемлемо; не закрываем.
- Ментор паузу не ставит, не снимает, не продлевает (нет операции и права); админ — тоже. Подмены паузы чужой записи нет.

**Уведомление `pauseReported`.** Получатели — ментор(ы) потока записи (`isMentoredBy`, как у «не занимается» / «ментору сообщено»), не студент и не состав. Payload — факты (даты, числа, `told`, `recordWasAt`), без текстов (D-63) и без причины. Студенту уходит собственный итог операции (`mentor`: `none` / `first` / `moved`) — он сам знает, что ментору сообщено; не утечка. Свободного текста от студента нет, значит нет вставки в уведомление. Проверка в Ф3: в таблице получателей нет «все из состава» и «автор»; тест — не ментор потока уведомления не получает.

**Сигналы для tech-lead.** См. «Находки» ответа: (1) `pauses` уйдёт в `StudentView` через `...rest`; (2) `canPause` — своя `denyMessage` (в `isSelf` текст о шагах, занятиях и выходе — ментор прочтёт его на паузе); (3) в `description` политики и UC `takePause` — слова о том, что паузу ставит только сам студент; (4) тест «админ и ментор — отказ, гость — вход закрыт, чужая запись — отказ, запись из другого потока — не найдена».

## 6. Вопросы человеку, решения, вердикты

### Вопросы человеку

Нет. День выпуска решён координатором — «Решено без человека», п. 23.

### Решено без человека

*tech-lead домена. Вопрос → выбранное → как переиграть.*

1. Как ментору узнать о паузе только по правилу 11 → отдельное событие `pauseReported`, как пара «не занимается» / «ментору сообщено» (расхождение 1) → флаг в «взял паузу» и фильтр получателей в UI — дёшево до выпуска.
2. Одна операция или две (вопрос 5) → одна, `takePause`, с концом, который видел человек → две — дёшево.
3. Дело без «Нового дела» в утро предупреждения (вопрос 7) → `quiet` в реакции по признаку события, описание поля `openTasks` шире; не сверка (раз в сутки от старта — не «в тот же день») → два сообщения — дёшево.
4. Переименовать `keepStudent`, `mentorKept` (вопрос 13а) → нет: подписи и описания меняются, `id` остаются вместе с полем `mentorKeep`; люди `id` не видят → переименовать — дёшево до выпуска (граф, тесты, имена в логе операций).
5. Дни школы в агрегате (вопрос 2) → `SchoolDay` аргументом методов паузы (прецедент `topicRemovalDay`); расхождение конца паузы с обходом у школы не в UTC+5 — как у «Оставить» (не-цель «сроки по поясу») → считать дни в UC — дёшево.
6. Последний день в чтениях и событиях → день школы строкой; моменты цепочки — как есть → момент — дёшево.
7. Хранение (вопрос 1, со стороны слоя) → поле `pauses` записи студента, не отдельный файл: правила простоя читают одни поля, отдельный файл — новое хранилище (architect) ради истории, которая после отката всё равно устарела; итог — за data-keeper → отдельный файл — средне до выпуска.
8. Даты готовых сроков на экране (вопрос 3) → полем чтения `ends`, тем же правилом, что операция → расчёт экрана — дёшево, но копия правила.
9. «Можно ли взять паузу» для кнопок → `offer` и причина в чтении, одно правило с отказами операции → правило в UI — дёшево, копия знания (CODE-05).
10. Менторские поля паузы → только в `getStudentIdle` (сам студент или ментор); в публичном `getStudentProgress` — пауза, счёт и остаток (видны всем, как карточка, D-OS-10) → вынести — дёшево.
11. Заметка «пауза закончилась» (вопрос 10) → `pauseEnded?` в выходе `startSession`, `returnSession`; экран решает → чтение после действия — дёшево.
12. Гонка нажатия и обхода в одну минуту → защита версии записи; проигравший обход дойдёт в следующую ночь (дело конца паузы — на сутки позже) → повтор в обходе — дёшево.
13. Полный аудит → один, после Ф3, домен простоя и `backend/stream/src/student` → без аудита — дёшево, но правило записи без проверки мутациями.

*tech-lead UI:*

14. Экран паузы — сторис или экран хаба → сторис `takePause` в `learning` (свой исход и пять входов) → экран хаба — средне (вход и `leads` у трёх входов).
15. Сроки на экране паузы → одно действие строки с подписями из данных (остаток, «как было», «ещё») → отдельные действия со статичными подписями — дёшево, но без числа и даты на кнопке.
16. `id` «Оставить» (вопрос 13а) → прежние у сторис, экрана, уведомления, варианта и действий; меняются подписи → переименовать — дёшево до выпуска (граф, тесты, снимки примеров); после выпуска экран и вариант — лежащие кнопки устареют.
17. Место `pauseReported` → `platform/ui/src/streams/shared/` (таблица видов `dmg-ui`), не `manage-stream/` → перенос к цепочке — дёшево (три файла и импорты).
18. Подпись ссылки паузы в `lapseWarning` (У1) → всегда «⏸ Пауза», «продлить» — в тексте → по данным — после ответа платформы.
19. После «Покинуть учёбу» с экрана «паузы не осталось» → хаб записи с итогом ухода (`DROP_STUDY_AFTER`) → следующее дело, как у вклада, — дёшево.
20. Заметка «пауза закончилась» на шаге → заметка экрана из `done` начала и возврата занятия, а не параметр адреса шага (как `closedStreamId`) → параметр — дёшево.
21. Форматтер дня школы «23 дек.» → одна точка рядом с `LocalZone.formatShortDate`; место — бриф Ф1 → свой в каждом модуле — дёшево, но копия.
22. Значок «⏹ Занятие не начато» → в Ф1, а не в Ф5 → в Ф5 — дёшево (до выпуска люди промежуточного вида не видят).

*Координатор (2026-12-18; передано менеджеру):*

23. **День выпуска** — под порог 3-го дня в первую ночь попадают единицы: по чтению прода 2026-12-17 (до выкатки v0.28.0, с разрешения Нурболата) — 14 записей `active` из 104, 12 из них в одном потоке; 8 дел «Учёба стоит» уже заведены (у них отметка студенту), значит, 3–4 дня — не больше 6 человек на школу → **A: выпускать как есть**; Нурболату не задаём; числа на момент выпуска сверит строка release-check (`pause-preview` / `lapse-preview` до выкатки — с его разрешения, как в Т3) → переиграть — B: в первую ночь дело только с 5-го дня, порог 3 — со следующей (временный код с датой выпуска), дёшево до выпуска.

<details><summary>Вопрос «День выпуска», как его ставил tech-lead домена</summary>

1. **День выпуска** *(ждёт чисел; подсчёт — координатор с разрешения Нурболата, только чтение).* После выкатки в первую же ночь все, кто не занимается 3–4 дня, получат дело «Учёба стоит» разом — сейчас оно приходит с 5-го дня.
   - **Что посчитать на проде:** записи `active` в идущих потоках (`status: active`), не ждущие итога, без отметки `inactivity_warn_student` в `notices`, у которых на ближайшую ночь после выкатки полных дней от начала простоя (позднее из последней активности — шаг или занятие — и `activeSince`) 3 или 4; по потокам. Для сравнения — сколько учащихся в идущих потоках всего. Способ — скрипт только чтения по образцу `scripts/lapse-preview.ts` на копии данных прода.
   - **A (рекомендую, если таких немного):** выпускать как есть. Каждый получит одно «Новое дело» в ту ночь, дальше — обычный порядок. Откат — дёшево.
   - **B:** первая ночь даёт дело только с 5-го дня, порог 3 — со следующей. Никто не получит дела «внезапно раньше», но это временный код с датой выпуска (Нурболат в Т3 отказался от отметки «правило действует с»). Откат — дёшево.
   - Рекомендация — по числам: A, если это единицы на поток.

</details>

### Вердикты

- **product:** согласен — сверил с утверждённой spec (`1f823165c`). Каждая из 23 принятых историй и SC-1…SC-16 закрыты фазами: SC-1, SC-2, SC-5 — Ф1 (`plan.md:224`, `:244`); SC-7, SC-8 — Ф1 (пока пауза идёт) и Ф2 (встык, «как было», `plan.md:255`, `:270`); SC-9 — Ф2 (`plan.md:270`); SC-10, SC-11 — Ф2 (счёт, дело, студенту) и Ф3 (ментору, `plan.md:290`); SC-6 — Ф3 (`plan.md:278`); SC-3, SC-4, SC-13 — Ф4 (`plan.md:297`, `:304`); SC-12, SC-14 — Ф5 (`plan.md:311`, `:318`), «⏹» — Ф1 (`plan.md:244`); SC-15 — без системы, пути Ф1, Ф3, Ф4; SC-16 — Ф6 (`plan.md:324`, `:331`). К-1…К-13, К-15…К-19 — в фазах, снятого К-14 нет; К-19 в Ф6 по решению 4, не сверх рамки. Решения Нурболата § 5 без искажений: 1 (B, «была пауза») — Ф2 (`plan.md:259`, `:270`), Ф3; 2 (B, остаток за поток) — Ф1 `PAUSE_TOO_LONG` (`plan.md:231`); 3 (только студент) — Ф1 `canPause` (`plan.md:240`); 4, 6 — Ф6; 5 (⚠️) — Ф4 (`plan.md:299`). Ф1 сквозная (домен → UI → e2e, `plan.md:241`, `:248`): студент берёт паузу с первой фазы; ценность людям названа у каждой фазы, Ф7 — служебная.
- **product:** замечание — день выпуска решён без Нурболата (§ 6 п. 23, `plan.md:347`), а утверждённое саммари spec (§ 0, «Дальше — проектированию») и рамка (§ 1, «День выпуска и откат») обещали ему вопрос с числами. По существу согласен с A — по чтению прода не больше 6 человек. Но решение и числа нужно назвать в саммари плана (§ 0) — что решено и как переиграть, — чтобы он увидел их там, где ждёт → tech-lead домена, координатор.
- **product:** замечание — строка «Лист голоса» (`plan.md:352`) не называет образец «Студент не занимается 7 дней (ментору)» с «🤝 Оставить». Это хвост voice по SC-16 (журнал, «Хвосты»). Пример «⚠️ Пауза в учёбе: 5 дн.» в `docs/product/path-principles.md`, «Факт, а не оценка» (хвост ux), не попал ни в фазу, ни в закрытие. Место ему — Ф5 рядом с примером D-OS-10 (`plan.md:315`): после выпуска лист принципов называл бы «паузой» отставание → tech-lead домена.

- **security-auditor:** принято с условиями (раздел 5а). Допуск `takePause` — только `isSelf`, ввод срока закрыт схемой и остатком, гонки — `seenUntil` и версия записи; паузы остаются в открытом прогрессе намеренно, в профиль и для работодателя не идут. Условия: `pauses` вырезать в `v.omit` и в `stateView` (`student.ar.ts:228`, `:1393`) — сейчас утечёт через `...rest`, тест вида в Ф1; менторские поля — только в `getStudentIdle`; свой `denyMessage` у `canPause`; получатели `pauseReported` — только ментор потока.
- **data-keeper:** замечание — проверил формат записи и разбор (`student.state.ts:211`, `student.json-repo.ts:76`, `:92`), перечни, задачи, снимки бесед и ссылки (`dmg-ui` `screen-runtime.ts:79`, `action-run.ts:53`), образцы Т3; миграция и скрипт обратной правки не нужны, К-16 держится (раздел 5). → tech-lead домена: (1) § 3 «Поле `pauses`» и строка Ф7 «Откат» — паузы теряются у всех записей файла при первой записи любой записи студента, не «при записи агрегата»; строка «Выпуск не меняет записей» — ключ появляется только «Взять паузу»; (2) Ф1 — тесты «старая запись → разбор» без умолчания и «сброс цепочки не трогает `pauses`» (раздел 5); (3) Ф7 — режим «откат» шире идущих пауз (пауза, кончившаяся сроком в нынешнем простое) и по правилу прежней версии, режим «выпуск» — правилом обхода, зона не из `TEST_SCHOOL`; порядок отката — раздел 5, без восстановления снимка. → domain-modeler: spec § 4 «Живые данные», «История пауз у записей, которых коснулся прежний код» — у всех записей (точечно). Если Ф7 оставит в списке отката только идущие паузы — возражаю: запись «перестал учиться» после отката без решения Нурболата.

**Заключительный круг — проверка отдельной комнатой (2026-12-18, `a3ea0d720`; подробно — [reviews/plan-check.md](./reviews/plan-check.md)):**

- **tech-lead домена:** согласен с замечаниями.
  - N1 — `pauseEnded?` у `startSession`/`returnSession` и `ends` не стоят в фазе домена, а UI Ф1 на них опирается.
  - N2 — Ф1 не говорит, кто правит фикстуры `getStudentProgress`/`getStudentIdle`, и `check` комнаты домена красный.
  - N3 — у `idleMs` нет запасного значения на случай `idleSince() === undefined`.
  - N4 — аудит после Ф3 — отступление от основы, оно не названо.
  - N5 — тест прежней схемы опирается на историю git.
  - N6 — у части тестов нет строк «красный», охранные тесты не помечены.
- **tech-lead UI:** согласен с замечаниями.
  - N7 — признак Ф5 «Пауза в учёбе» ловит подпись сторис Ф1.
  - N8 — обход У1 честный, но записать его долгом, а не обсуждением, и проверить запись в критериях Ф4.
- **data-keeper:** согласен — миграции нет, откат и `pause-preview` продуманы, без подтверждения ничего не пишется. Замечания:
  - N9 — режим «выпуск» Ф7 по правилу обхода, а не «3–4 дня»;
  - N10 — строка ревью UI про `actions` (`plan.md:220`) расходится с § 5;
  - N11 — правку `backup.md:130` и `deploy.sh` перенести в Ф7;
  - N12 — модель кода Ф7.
- **security-auditor:** согласен. Замечание N13 — назвать в § 5а остаточный риск: короткими паузами можно откладывать запись.
- **product:** согласен — истории, SC, К и решения Нурболата покрыты. Замечания:
  - N14 — сильнейшая модель — вопрос Нурболату, а § 6 говорит «Нет»;
  - N15 — заготовки § 0 хватает как напоминания о п. 23, остальное саммари — по списку.
