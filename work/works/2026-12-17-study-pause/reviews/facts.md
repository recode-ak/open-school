# Что есть сейчас — сверка по коду перед «Паузой в учёбе» (2026-12-17)

Разведка комнаты моделирования (Explore, Opus, только чтение), ветка `study-pause` = `main` `f650fae47` (`v0.28.0`). Пути от корня репо. Граф: `bunx dmg-core impact student` — 127 зависимых узлов, на глубине 1 — 28 UC и Job.

## 1. Запись студента

- **Статусы** (`platform/domain/src/stream/student/student.state.ts:187-205`): `MEMBER_STATUSES` = `enrolled, active, abandoned, advanced, not_advanced, unfinished`; `STUDENT_STATUSES` добавляет `requested`, `declined`. Подписи — `student.ar.ts:75-84`.
- **Переходы** (`student.ar.ts:85-193`): approve, decline, activate, drop (`enrolled|active`), abandon (только `active`, его вызывает `recordLapse`), reinstate (`abandoned→active`), advance, notAdvance, markUnfinished. У каждого перехода — исчерпывающая карта `rejects` по всем статусам.
- **Поля простоя** (`student.state.ts:211-255`): `activeSince?` (:217); `notices?: {kind: inactivity_warn_student|inactivity_warn_mentor, sentAt}[]` (:56-68, :235) — по отметке на вид; `mentorKeep?: {at, until?}` (:74-82, :244); `lapseWarnings?: {studentAt, mentorAt?}` (:89-99, :246); `abandonDetails {who: self|mentor|platform, cause: voluntary|inactivity|by_mentor}` (:10-22). У `mentorKeep` и `lapseWarnings` в комментарии: «Отдельное поле… прежний код при откате его отбрасывает».
- **Наружу:** `StudentView` скрывает `notices`, `mentorKeep`, `lapseWarnings`, `alumniReview`, `studySessions` (`student.ar.ts:226-234`, :1380-1401).
- **Дни простоя:** `lastActivityAt()` (:538) — максимум `completedAt ?? issuedAt` своих шагов и `lastActionAt` занятий (шаги, зачтённые синхронизацией, не считаются); `idleSince()` (:584) = max(lastActivity, activeSince); `inactiveDays(at)` (:1513) = floor((at − (idleSince ?? enrolledAt)) / сутки). `activeSince = at` ставят только `activate` (:742), `approve` (:757), `reinstate` (:812).
- **Когда простой «идёт»:** `idleGoes` (:1441) — `status==='active' && streamRunning && !awaitsOutcome`. Факты — `StudentIdleFacts.of(stream, student)` (`platform/domain/src/stream/student-idle-facts.ts:14-37`): `{streamRunning, awaitsOutcome, idleTermDays}`; нет потока — поток не идёт.
- **События простоя** (`student.events.ts:127-193`): `inactivityWarning`, `inactivityReported`, `lapseWarning`, `lapseReported` (payload `{studentId, userId, streamId, days}`), `mentorKept {…, until?}`, `studyResumed`. Уход — `abandoned {…, who, cause}` (:105-116).
- **Ошибки** (`student.errors.ts:148-180`): `NOT_STUDYING`, `LAPSE_NOT_DUE`, `AWAITS_OUTCOME`, `IDLE_RESUMED`, `ALREADY_KEPT`.

## 2. Цепочка простоя после Т3

- **Константы** (`student.types.ts:5-17`): `WARN_AFTER_DAYS=5`, `REPORT_AFTER_DAYS=7`, `LAPSE_STEP_DAYS=2`, `INACTIVITY_SWEEP_AT={19:00 UTC}` (00:00 Казахстан).
- **Job `inactivitySweep`** (`platform/domain/src/stream/student/job/inactivity-sweep.job.ts:14-28`, `dailyAt` 19:00 UTC; реализация `backend/stream/src/student/job/inactivity-sweep.job.ts:34-65`): берёт `findStudying()` (`enrolled+active`) и потоки; `lapseDue` → `recordLapse`, иначе `needsInactivityNotice` → `noticeInactivity`.
- **`dueNotices`** (`student.ar.ts:1526-1546`): студенту — с 5-го дня, один раз на простой; ментору — с 7-го дня, если ещё не сообщали или вышел срок «Оставить» (`until ≤ at && mentorAt ≤ keep.at`).
- **`lapseStep`** (:1555-1572): простой ≥ `idleTermDays` и предупреждений нет → `student` (`lapseWarnings.studentAt`, событие `lapseWarning`); через ≥ 2 полных дня → `mentor` (`lapseReported`); предупреждения есть, а дней меньше срока (срок увеличили) → тихий `reset`.
- **Запись «перестал учиться»:** `lapseDue` (:636) — `mentorAt` + ≥ 2 дня; `recordLapse` (:843-863) — `abandon` с `{platform, inactivity}`, закрывает занятие, событие `abandoned`; не пора — `LAPSE_NOT_DUE`.
- **Дела модуля задач** (`platform/domain/src/stream/stream-tasks.const.ts:16-18`): `stream.studyStalled` (студенту), `stream.studentIdle` (ментору); ключ — `studentId` (`student-idle-tasks.ts`). Открывают ER `openStudyStalledTask` на `inactivityWarning` (`er/open-study-stalled-task.er.ts:14`) и `openStudentIdleTask` на `inactivityReported` (`er/open-student-idle-task.er.ts:15`). Закрывает `closeIdleTasks` на `studyResumed`, `abandoned`, `completed`, `programFinished`, `mentorKept` (`er/close-idle-tasks.er.ts:15-21`). Сверка — Job `syncStudentTasks` (раз в сутки, `runAtStart`; `job/sync-student-tasks.job.ts:42-51`): `syncTasks` по `stalledCase`/`idleCase` (`student.ar.ts:676`, :688).
- **Отдельных уведомлений на `inactivityWarning`, `inactivityReported` нет** — о деле сообщает «Новое дело» модуля задач. Уведомления есть на `lapseWarning` (студенту), `lapseReported` (ментору), `abandoned` с `who=platform` (`lapse-recorded.notification.ts:26` ментору, `student-lapsed.notification.ts:21` студенту), `mentorKept`.
- **Сброс цепочки:** `resumeStudy` (:1461) → `clearIdle` (:1471: `notices=[]`, удаляются `mentorKeep` и `lapseWarnings`), событие `studyResumed` (если цепочка была непустой); вызывают `completeStep` (:1036), `startSession` (:1110), `continueSession` (:1192), `returnSession` (:1228). Тихий сброс — `activate`, `approve`, `reinstate`. `endSession`, `tickSession` не сбрасывают.
- **Даты на карточке дела ментора** — `lapseOutlook` (:652-669): `warnAt` = действующее `studentAt` или `nextSweep(max(at, idleSince + idleTermDays))`; `mentorAt` = `nextSweep(warnAt + 2д)`; `recordAt` = `nextSweep(mentorAt + 2д)`. Отдаёт `getStudentIdle` (`uc/get-student-idle.uc.ts`, политика `canSeeIdle` — сам студент или ментор потока).

## 3. «Оставить» (`keepStudent`)

- **UC** (`uc/keep-student.uc.ts:16-45`): вход `{streamId, studentId, remindIn?: KeepTermVo}`, выход `{until?}`; политика `canKeep` — только ментор (`student.policy.ts:92`).
- **Агрегат** `keep` (`student.ar.ts:1316-1341`): отказы — `NOT_STUDYING` → `AWAITS_OUTCOME` → `IDLE_RESUMED` (ментору не сообщали) → `ALREADY_KEPT`; запоминает `mentorKeep={at, until?}`, событие `mentorKept`.
- **Откладывает** только дело ментора и повтор `inactivityReported` до `until`; без срока — до нового простоя (`idleCase` :688-695).
- **Не сдвигает** дело студента (`stalledCase` от «Оставить» не зависит; ER `closeIdleTasks` на `mentorKept` закрывает оба вида, сверка откроет студенческое снова), цепочку срока и дату записи (`lapseStep`, `lapseDue` `mentorKeep` не читают). Текст варианта: «дата записи не сдвигается» (`platform/ui/src/streams/keep-student/student-idle-task.plug.ts:92`).
- **`until`:** `SchoolDay.startOfDayAfter(at, days)` (`backend/stream/src/student/uc/keep-student.uc.ts:61-72`, `platform/domain/src/stream/school-day.ts:138`).

## 4. Срок потока `idleTermDays`

- `StreamState.idleTermDays?` (целое ≥ 1, `platform/domain/src/stream/stream/stream.state.ts:90`); умолчание `DEFAULT_IDLE_TERM_DAYS=30` (`stream.ar.ts:289`, `study-term.ts:47`); границы ввода 10–90 (`STREAM_IDLE_TERM`, `study-term.ts:50`).
- Правка — `editStream` с `idleTerm` (`stream/uc/edit-stream.uc.ts:73`), пока поток в наборе или идёт (`isIdleTermEditable` :284), иначе `IDLE_TERM_CLOSED` (:656). Событий нет, новый срок — со следующего обхода.
- Экран `streamIdleTerm` «✏️ Срок без занятий» (`platform/ui/src/streams/view-stream/stream-idle-term.screen.ts:49`), вид `frontend/streams/chat/src/view-stream/stream-idle-term.view.ts`: «⏸ Срок без занятий в потоке «…»: N дн.» (:28); «Студент, который столько не занимается, получит предупреждение; через 2 дня — ментор потока; ещё через 2 дня запишем, что студент перестал учиться. Занятие в любой из этих дней всё отменяет.» (:10); «Кто уже не занимается дольше нового срока, сначала получит предупреждение; запись — не раньше чем через 4 дня.» (:12).

## 5. UI студента

- **Хаб `learning` «🎓 Моя учёба»** (`platform/ui/src/learning/my-study/study-hub.screen.ts:99`; вид `frontend/learning/chat/src/my-study/study-hub.view.ts:8-22`) о простое не говорит: учащемуся — «▶️ Учишься»; ушедшим — «🚪 Ты покинул учёбу в этом потоке.», «🚪 Ты перестал учиться в этом потоке.». Кнопки: Начать / Продолжить / Завершить / Вернуть занятие, «📖 Программа модуля», «📊 Мой прогресс». Ухода в хабе нет.
- **Дело «Учёба стоит»** (`platform/ui/src/learning/resume-study/study-stalled-task.plug.ts:74-107`; `frontend/learning/logic/src/resume-study/study-stalled-task.pcode.ts:93-98`):
  - «⏸ Учёба в потоке «{streamTitle}» стоит {days} дн.»
  - «Если сейчас не до неё — это нормально: можно покинуть учёбу и вернуться потом в другой поток.»
  - «На 7-й день о простое узнает ментор — может написать тебе и спросить, нужна ли помощь.» / «Ментор уже знает о простое — может написать тебе и спросить, нужна ли помощь.»
  - «📍 Следующий шаг: «…» (урок N)»
  - notice: «учёба в потоке «{streamTitle}» стоит {days} дн»
  - «▶️ К учёбе» — «откроется твой шаг, продолжишь с того же места»
  - «🚪 Покинуть учёбу» (`dropStudent`) — «учёба в этом потоке закончится, прогресс сохранится; ментор узнает об этом от тебя»; confirm «Покинуть учёбу?» / «Прогресс сохранится, но ментор больше не будет тебя сопровождать.»; done «🚪 Ты покинул учёбу в потоке «{streamTitle}». Прогресс сохранён, ментору придёт уведомление. Захочешь вернуться: в этот поток — напиши ментору, в другой — открой курс и выбери поток.» (`platform/ui/src/streams/shared/idle-data.ts:15-26`)
  - учёба уже закончилась — «ℹ️ Решать уже не нужно: учёба в этом потоке уже закончилась.»
  - **Дат цепочки «перестал учиться» на деле студента нет.**
- **`lapseWarning`** (`frontend/streams/chat/src/manage-stream/lapse-warning.view.ts:15-18`): «Ты не занимаешься в потоке «…» N дн.» / «Через 2 дня ментор получит уведомление, а ещё через 2 дня мы запишем, что ты перестал учиться.» / «Это не приговор: в будущем ты можешь продолжить обучение в новом потоке.»; ссылки «▶️ К учёбе», «🚪 Покинуть учёбу» (на `streamCard`).
- **`studentLapsed`** (`student-lapsed.view.ts:13-14`): «Ты перестал учиться в потоке «…».» / «Прогресс сохранён. Захочешь вернуться: в этот поток — напиши ментору, в другой — открой курс и выбери поток.»
- **`studentKept`** (`keep-student/student-kept.view.ts:12`): «🤝 Ментор оставил тебя в потоке «…».\nЕсли что-то мешает учиться — скажи ему.»
- «🚪 Покинуть учёбу» — ещё на `streamCard` (`platform/ui/src/streams/view-stream/stream-card.screen.ts:168`; видна при `activeStudentId`, `frontend/streams/logic/src/view-stream/stream-card.scode.ts:150`).

## 6. UI ментора

- **Дело «не занимается»** (`platform/ui/src/streams/keep-student/student-idle-task.plug.ts:75-95`; `frontend/streams/logic/src/keep-student/student-idle-task.pcode.ts`):
  - «🛑 {name} не занимается {days} дн. в потоке «{streamTitle}»»
  - «Рекомендую связаться и спросить, как дела и нужна ли помощь.» (`idle-data.ts:8`)
  - «📊 Пройдено шагов: {completed} из {total}»
  - «📨 Дело «Учёба стоит» у студента с {дата}» (:101)
  - «🤝 Решение «Оставить»: {дата}» (:105)
  - «📅 Если учёба так и будет стоять: {warnAt} — предупреждение студенту, {recordAt} — запишем «перестал учиться»» или «📅 Предупреждение студенту было {warnAt}; если учёба так и будет стоять, {recordAt} — запишем «перестал учиться»» (:132-133)
  - notice: «{name} не занимается N дн. в потоке «…»» / «{name} всё ещё не занимается в потоке «…» — N дн. Напоминаю в выбранный тобой срок» (:112-113)
  - «🤝 Оставить» → экран `keepTerm`.
- **Экран `keepTerm`** (`keep-term.screen.ts`; `idle-data.ts:55-62`): «🤝 Когда напомнить, если учёба так и будет стоять?»; «Через неделю» (`1w`), «Через две недели» (`2w`), «🔕 Не напоминать», «✍️ Свой срок»; итог «✅ {name} остаётся в потоке.» + «Не начнёт заниматься — напомню {date}» / «Напоминать не буду. Вернётся к учёбе и снова не будет заниматься неделю — придёт новое дело.»; состояния «ℹ️ Решать уже не нужно: студент снова занимается.», «…студент больше не учится в потоке.», «…программа пройдена, студент ждёт итога.»
- **`lapseReported`** (`lapse-reported.view.ts:14-15`): «{Имя} не занимается в потоке «…» N дн.; студенту было уведомление.» / «Через 2 дня запишем «перестал учиться». Рекомендую связаться…»; ссылка «👤 Профиль».
- **`lapseRecorded`** (`lapse-recorded.view.ts:14-15`): «Записали «перестал учиться»: {Имя}, поток «…».» / «Занятий не было N дн., предупреждения были. Вернуть в поток можешь ты — на карточке студента.»
- **«Пауза» в составе и на карточках** — вычисляемое отставание, к цепочке не привязано: пороги `platform/domain/src/stream/stream-members.dqs.ts:14-16` (> 4 суток → `lagReason:'pause'`, > 7 суток — critical), `lagOf` :30-42, часы от `idleSince()` (:112). Состав (`stream-compare`): «пауза N дн.» (`frontend/streams/chat/src/view-stream-students/stream-compare.view.ts:17`, `stream-compare.scode.ts:142-153`), строка «🛑 Берик Студентов — 12% · пауза 10 дн.». Легенда: «долгая пауза», «пауза или темп ниже, чем у группы» (`standing-legend.ts:9,11`). Карточка студента и «📊 Мой прогресс» (общий `StudyStatusLines`): «⚠️ Пауза в учёбе: N дн.», «🛑 Долгая пауза: N дн.» (`frontend/app/src/study-status-lines.ts:100,104`). **На карточке студента «не занимается» нет** — там «пауза», «долгая пауза».

## 7. Упоминания паузы

- Только тексты и отставание: `LagReasonVo ['pause','pace']` (`student.types.ts:193`), `kind:'pause'|'longPause'` в `student-card.screen.ts:310-318`, `study-progress.screen.ts:158-167`, `stream-compare.screen.ts:39,146`.
- **«⏸» занят четырьмя смыслами:** заголовок дела «Учёба стоит»; «⏸ Срок без занятий»; «⏸ Остановился здесь» (`frontend/learning/chat/src/shared/program-marks.ts:14`, `step-status.ts:29`); «⏸ Занятие не начато» (`frontend/learning/chat/src/shared/session-texts.ts:27`).
- Продуктовые тексты: `docs/product/about/voice.md:23` («к учёбе», «пауза», «покинуть учёбу»), `:35` («Ещё нет в боте: «Пауза»…»), `:41` (образец «⏸ Учёба стоит 5 дней… ▶️ К учёбе · ⏸ Пауза · 🚪 Покинуть учёбу»); `docs/product/about/values.md:15`.
- **В домене паузы нет:** ни состояния, ни поля, ни UC, ни события.

## 8. Итог, конец потока, отзывы

- **`awaitsOutcome`** (`platform/domain/src/stream/student-progress.dqs.ts:98-102`): учится и пройдены все шаги снимка; выпадает из простоя (`idleGoes`), `keep` → `AWAITS_OUTCOME`; ментору — дело `stream.outcomeDue`.
- **Поток не идёт** (набор, завершён, архив; `isRunning` = `status==='active'`, `stream.ar.ts:300`) — простоя нет; `enrolled` тоже выпадает.
- **Завершить поток** (`stream.ar.ts:522`) можно только при `studentsSettled` (`stream/stream.rules.ts:16-30`): ни одного учащегося или зачисленного, ни одной заявки без решения, иначе `STUDENTS_IN_PROGRESS`. **Даты конца у потока нет** — поток заканчивает ментор.
- **Окно отзывов:** `createStudentCampaign` на `student.completed` и `abandoned` (`platform/domain/src/peer-review/review-campaign/er/create-student-campaign.er.ts:23`), 7 дней; запись «перестал учиться» тоже открывает окно; `reinstated` закрывает окно «ушёл» (`close-left-campaign.er.ts:17`).

## 9. Разбор срока `5d` / `2w`

- `StudyTerm.days(text, bounds)` (`platform/domain/src/stream/study-term.ts:19-25`): `^(\d{1,3})([dw])$`, края обрезаются, регистр не важен, недели × 7, вне границ — `undefined`; общий для «Оставить» и срока потока. Границы: `KEEP_TERM {1,56}` (:29), `STREAM_IDLE_TERM {10,90}` (:50); Vo на `v.check` поверх `StudyTerm`; момент — `SchoolDay.startOfDayAfter`. Для паузы годится: свои границы и Vo.
- Ввода «до даты» (ДД.ММ) в домене нет; есть ISO-ввод старта потока в UI (`platform/ui/src/streams/shared/stream-start.ts:13`) и `SchoolDay` (`dayOf`, `startOf(day)`, `dayParts`).

## 10. Откат и хранение

- `streams/students.json` (`runners/assembly/src/data-layout.ts:38`) — массив снапшотов `StudentState`; `StudentJsonRepo.rows()` — `v.parse(v.array(StudentArDef.state), raw)` (`backend/stream/src/infra/student.json-repo.ts:10`, :89-92): одна битая запись (незнакомый статус) роняет чтение всего файла; незнакомые ключи `v.object` молча отбрасывает — при первой записи агрегата они пропадают. Версии схемы и миграций нет.
- `data/fixtures/streams/students.json` — 5 записей (active, abandoned, 2 advanced, not_advanced), полей простоя нет.
- `scripts/lapse-preview.ts` — только чтение: молчащие с простоем ≥ срок − 4 дня, прогноз `lapseOutlook`. `scripts/lapse-rollback.ts` — откат ниже Т3: `who:'platform'` → `'mentor'`; `v.looseObject`, `JsonFile` (атомарно); без `--apply` — отчёт, с `--apply` — «да» в терминале. Порядок: подтверждение Нурболата, `pm2 stop`, `backup`, после отката `data:audit` на старом теге.
- **Образец Т3:** новые поля — отдельные optional (откат их теряет); новое значение перечня потребовало скрипта.

## Неожиданное

1. **«Пауза» и «⏸» уже заняты.** «⚠️ Пауза в учёбе: N дн.» и «🛑 Долгая пауза» видят студент («📊 Мой прогресс») и ментор (карточка, состав) — это отставание > 4 и > 7 суток от `idleSince`, пороги не совпадают с 5/7. У «⏸» четыре смысла. П13 Т3 шире, чем состав.
2. **Карточка студента у ментора говорит «пауза»,** «не занимается» — только в деле и уведомлениях ментора.
3. **Новый статус записи** (`paused`) ломает чтение всего `students.json` прежним кодом — при откате нужен скрипт по образцу `lapse-rollback`; требует строки в каждой карте `rejects`; задевает `outcomeCategory`/`isInProgress`, `MEMBER_STATUSES` и состав, `findStudying`, `studentsSettled`, хаб и статусы UI. Пауза optional-полем при `active` — откат её молча теряет при первой записи (как `mentorKeep`).
4. **Учащийся на паузе (`active`) не даёт ментору завершить поток** (`studentsSettled`); даты конца у потока нет — «пауза до …» может пережить конец учёбы группы.
5. **После паузы `inactiveDays` посчитает дни паузы как простой:** `idleSince` о паузе не знает; точки «пауза кончилась» нет (обход раз в сутки, `findStudying`).
6. **`clearIdle` стирает и `mentorKeep`:** если начало паузы сбрасывает цепочку так же, «Оставить» ментора исчезнет. Дела закрывает `closeIdleTasks` только на свои события — паузе нужно событие в его `on` (или сверка закроет через сутки).
7. **`WARN_AFTER_DAYS=5` разошёлся по текстам:** «с 5-го дня» — в описаниях Job, ER, видов задач и плагов, «На 7-й день» — строкой (`study-stalled-task.pcode.ts:93`); сдвиг 5 → 3 — константы плюс эти тексты. «Неделю» в итоге «Не напоминать» (`keep-term.screen.ts:131`) завязана на 7-й день.
8. **Уведомления `studyStalled` нет**, только дело: кнопку «⏸ Пауза» из образца voice естественно ставить в дело «Учёба стоит», в `lapseWarning` и, возможно, в хаб. Студент даты своей записи «перестал учиться» не видит нигде (П6 Т3).
9. **Окно отзывов открывается и на `abandoned` от платформы:** пауза, не дающая записи, не даст и окну открыться.
