# Бриф Ф5. Срок потока и «перестал учиться»

> Стадия — проектирование, бриф фазы (`node_modules/dmg-core/docs/product/processes/stages/design.md`, «Бриф фазы»). Вход — [plan.md](../plan.md) (Ф5; § 3 «Потоки — запись студента», «Поток», «Обход бездействия», «Уходит»; § 5; § 6), [spec.md](../spec.md) (SC-7, SC-9, SC-11, SC-13, К-2, К-10, К-12, К-14, К-15, § 4 «Правила срока записи», «Модель», § 5 — решение Нурболата 2026-12-15, § 6). Решения: D-OS-23 (`docs/decisions.md:459`), D-OS-20; долг: D-DEBT-52 (`docs/roadmap/debt/product.md:133`), C-DEBT-112, T-DEBT-27 (`bunx dmg-core docs show <ID>`). Отложенное из Ф4 — [4-idle.md](./4-idle.md) § 2 «Вне фазы», § 13 «Решено без человека» (строка «📅 …», «дата записи не сдвигается», `StudyTerm` с границами 10–90). Образцы и уроки — брифы и ревью Ф1–Ф4 ([reviews/f4-review.md](../reviews/f4-review.md)). Формат — штурм одной комнатой, шляпы по очереди: tech-lead домена и прикладного слоя, tech-lead UI (шаги 1–3), test-designer обоих слоёв (шаг 4), data-keeper, security-auditor (шаг 5), architect, product, ux, voice (заключительный круг). Сверено на `70eeb8f58` (ветка `tasks-mentor`), `dmg-core` `0.24.1`, `dmg-ui` `0.44.0` (`package.json:15`–`:16`). Живые данные не читались. Спайк — один (§ 10): прежняя схема записи студента читает запись с `platform` и с новым полем.

## 1. Цель и режим

**Цель.** У потока свой срок без занятий — по умолчанию 30 дней, ментор потока (организатор, администратор) меняет его в «✏️ Изменить поток» → «✏️ Срок без занятий» сообщением `30d` / `4w` (10–90). Студент, который не занимается срок потока, получает предупреждение с «▶️ К учёбе» и «🚪 Покинуть учёбу»; не раньше чем через 2 дня — ментор; ещё не раньше чем через 2 дня платформа записывает «перестал учиться» и сообщает обоим. Занятие обрывает цепочку, «Оставить» её не двигает. На карточке ментора «не занимается» — даты предупреждения и записи. Снимать учёбу больше некому: уходят операция `markAbandoned` с политикой, «⛔ Снять с учёбы» на экране итога, «Ты снят…» / «Ментор снял тебя…»; прежние записи «снят ментором» и новые записи платформы показываются «перестал учиться».

**Режим** — новое поведение. Сохраняется (К-13): итоги на экране итога (три итога и смена), «Покинуть учёбу» на карточке потока и в деле, возврат выбывшего ментором, «Оставить», пороги дел 5 и 7 дней, дела Ф1–Ф4.

**Истории:** Тимур US-2, US-6; Марина US-1, US-5; Алексей US-3 (строка срока на карточке). **К-10**, **К-12** (срок и отсчёт на выпуске), **К-15**, часть **К-2** (строка «📅»), часть **К-14** (кнопка, «Ты снят…», «Снят ментором», экран итога).

## 2. Границы

**Узлы** (страницы состояния, `docs/state/`):

- домен потоков — `docs/state/open-school/stream/index.md`: агрегат `stream` (поле срока, правка), агрегат `student` (поле предупреждений о записи, переход `abandon` — записью платформы, события `lapseWarning`, `lapseReported`, новая ошибка, словарь инициатора), Job `inactivitySweep`, UC `editStream` (вход), `getStudentIdle` (выход), `listAbandonmentRecipients` (выход); уходят UC `markAbandoned`, правило `canMarkAbandoned`;
- UI `streams` — `docs/state/openSchoolUi/streams/index.md`: экран `streamEdit` (действие), новый экран `streamIdleTerm` (сторис `viewStream`), вклад `studentIdleTask` (строка и «что будет»), новые уведомления `lapseWarning`, `lapseReported`, `lapseRecorded`, `studentLapsed` (вместо `studentRemoved`);
- UI `mentoring` — `docs/state/openSchoolUi/mentoring/index.md`: экран `studentOutcome` (действие `abandon` уходит, тексты положения);
- `frontend/app` — строка ухода (`study-status-lines.ts`);
- `scripts/` — два новых скрипта (список молчащих, обратная правка для отката).

**Файлы.**

| Что | Где |
|---|---|
| поток | `platform/domain/src/stream/stream/stream.state.ts` (поле), `stream.ar.ts` (`idleTermDays()`, `view`, `edit`), `stream-edit.types.ts`, `stream-edit-change.ts`, `stream.errors.ts`, `stream.fixture.ts`; `uc/edit-stream.uc.ts`; `backend/stream/src/stream/uc/edit-stream.uc.ts` (+ тест) |
| срок | `platform/domain/src/stream/study-term.ts` (+ тест) — `STREAM_IDLE_TERM`, `StreamIdleTermVo`, `DEFAULT_IDLE_TERM_DAYS` |
| запись студента | `platform/domain/src/stream/student/student.state.ts` (`AbandonDetailsVo`, `lapseWarnings`), `student.types.ts` (`InactivityFacts`, `IdleState`, константы, признак исхода), `student.ar.ts` (цепочка, запись, признаки, `abandon`), `student.events.ts`, `student.errors.ts`, `student.policy.ts`, `study-outcome.types.ts`, `student.fixture.ts`; `platform/domain/src/stream/student-idle-facts.ts` |
| обход | `platform/domain/src/stream/student/job/inactivity-sweep.job.ts`, `backend/stream/src/student/job/inactivity-sweep.job.ts` (+ тест) |
| чтения | `platform/domain/src/stream/student/uc/get-student-idle.uc.ts`, `backend/stream/src/student/uc/get-student-idle.uc.ts` (+ тест); `platform/domain/src/stream/abandonment-recipients.dqs.ts`, `abandonment-recipients.types.ts`, `stream/uc/list-abandonment-recipients.uc.ts` (+ тесты) |
| уходит (домен) | `platform/domain/src/stream/student/uc/mark-abandoned.uc.ts`, `backend/stream/src/student/uc/mark-abandoned.uc.ts` (+ тест), регистрации `stream.module.ts:97`, `:155`, `contract.ts:183`, `backend/stream/src/stream.module.ts:99`, `:191` |
| экран срока, правка | новый `platform/ui/src/streams/view-stream/stream-idle-term.screen.ts`, `frontend/streams/logic/src/view-stream/stream-idle-term.scode.ts` (+ тест), `frontend/streams/chat/src/view-stream/stream-idle-term.view.ts`; `stream-edit.screen.ts`, `stream-edit.scode.ts` (+ тест), `view-stream.story.ts` |
| уведомления | `platform/ui/src/streams/manage-stream/`: новые `lapse-warning`, `lapse-reported`, `lapse-recorded`, `student-lapsed` (`.notification.ts`; код `frontend/streams/logic/src/manage-stream/*.ncode.ts` + тесты; представления `frontend/streams/chat/src/manage-stream/*.view.ts`); уходит `student-removed.*` |
| вклад ментора | `platform/ui/src/streams/keep-student/student-idle-task.plug.ts`, `frontend/streams/logic/src/keep-student/student-idle-task.pcode.ts` (+ тест) |
| экран итога | `platform/ui/src/mentoring/set-student-outcome/student-outcome.screen.ts`, `set-student-outcome.story.ts`, `platform/ui/src/mentoring/mentoring.ui-module.ts`; `frontend/mentoring/logic/src/set-student-outcome/*` (`scode`, `outcome-availability`, `student-outcome-standing`, `types` + тесты), `frontend/mentoring/chat/src/set-student-outcome/student-outcome.view.ts`, `frontend/mentoring/logic/src/mentoring-world.test-kit.ts` |
| строка ухода | `frontend/app/src/study-status-lines.ts` (+ тест) |
| регистрация UI | `platform/ui/src/streams/streams.ui-module.ts`, `platform/ui/src/index.ts`, `frontend/streams/logic/src/streams-codes.ts`, `frontend/streams/chat/src/streams-chat.views.ts`; `runners/bot/src/ui/open-school-bot.ui-app.ts:53`, `:122`; `open-school-bot.preview.test.ts:84`, `:483`–`:485` (+ `.snap`) |
| e2e | новый `runners/bot/tests/e2e/streams-lapse.e2e.test.ts`; `runners/bot/tests/e2e/mentoring.e2e.test.ts` (тест `:161`–`:186` уходит, ряды экрана итога) |
| скрипты | новые `scripts/lapse-preview.ts`, `scripts/lapse-rollback.ts` (+ тесты, образец — `scripts/update-stream-snapshot.ts`, `update-stream-snapshot.test.ts`) |

**Вне фазы:** «🚪 Ушёл сам» → «🚪 Покинул учёбу» на карточке человека, легенда состава, «Моя учёба» («🚪 Ты ушёл из этого потока.»), прощание `streamLeft` и «вы», подписи графа «Вы записаны» — Ф7 (план, Ф7; spec SC-13); тексты окон отзывов о судьбе «покинул обучение» (`frontend/peer-review/chat/src/shared/stream-fate-profile.ts:54`, `:58`, `:86`, `:96`, `:182`) — Ф6/Ф7 (§ 13, вопрос 3); образцы листа голоса § 3 (п. 4 утверждения spec) — Ф7; «Пауза» (не-цель); строки проверки выпуска — задача «Строки к выпуску» `tasks.md` (бриф даёт им команды, § 10). Модуль задач, отзывы, учёба — не меняются.

**Поиск по признаку.** Описанное поведение: «снять с учёбы» и его слова, «снят ментором», инициатор ухода, «срок без занятий», запись «перестал учиться». На `70eeb8f58`:

```bash
LC_ALL=C.UTF-8 git grep -n -i -P "сн(ят|ял|ять|има|ятие|ятия)\p{L}*[ ,]+(с учёб|студент|ментор|за бездейств)|(снят|снял|снять|снимает|снятие|снятия)[\p{L} ]{0,12}учёб|студент\p{L}* снят|снят ментором|итог\p{L}* и снят|снятие (скрыт|доступ|—|с )|снятие\b" -- platform frontend backend runners docs ':!*.snap' ':!docs/state' ':!docs/roadmap/archive' ':!docs/research' ':!runners/bot/tests/fixtures' ':!work'
git grep -n -E "MarkAbandonedUcDef|canMarkAbandoned|markAbandoned|StudentRemovedNotificationDef|removed_by_mentor|REMOVE_AFTER_DAYS|'self', 'mentor'" -- platform frontend backend runners ':!*.snap' ':!runners/bot/tests/fixtures'
git grep -n -i -E "перестал учиться|срок без занятий|срок записи|Ещё нет в боте" -- docs platform/domain/docs platform/ui/docs ':!docs/state' ':!docs/roadmap/archive'
```

Найдено (по фазам; «снят» в других смыслах — роль, флаг, тема, отметка — отсеяно вручную):

- **Ф5, код домена:** `mark-abandoned.uc.ts` (целиком), `student.ar.ts:494`–`:496` (признак), `:751`–`:774` (`markAbandoned`), `student.errors.ts:150`–`:151` (`NOT_STUDYING` «Нельзя снять…»), `student.events.ts:105`–`:107` (подпись `abandoned`), `student.policy.ts:66`, `:75`, `:82`–`:85`, `study-outcome.types.ts:19`, `abandonment-recipients.dqs.ts:10`, `:32`, `list-abandonment-recipients.uc.ts:19`, `complete-student.uc.ts:15` (комментарий), `student.types.ts:7` (`REMOVE_AFTER_DAYS`), `:69` (`removed_by_mentor`);
- **Ф5, UI и фронт:** `student-outcome.screen.ts:45`–`:46`, `:121`–`:135`, `:165`, `:178` и JSDoc (C-DEBT-112), `set-student-outcome.story.ts:15`, `mentoring.ui-module.ts:10`, `:15`, `study-progress.screen.ts:142`, `:282`, `:509`, `student-card.screen.ts:342`, `student-removed.notification.ts` (целиком), `student-left.notification.ts:28`, `student-outcome.view.ts:10`–`:11`, `outcome-availability.ts`, `student-outcome.scode.ts:39`, `:56`–`:63`, `:77`, `student-outcome.types.ts:18`–`:19`, `mentoring-world.test-kit.ts:11`, `:25`, `:30`, `:248`, `:327`, `student-removed.view.ts`, `student-removed.ncode.ts` (+ тест), `study-status-lines.ts:84` (+ тест `:13`, `:16`);
- **Ф5, тесты на уходящее:** `backend/stream/src/student/uc/mark-abandoned.uc.test.ts`, `student.ar.test.ts:261`–`:290`, `:2280`–`:2284`, `:899`–`:913`, `student.policy.test.ts:28`, `:36`, `:60`, `abandonment-recipients.dqs.test.ts:28`–`:42`, `backend/stream/src/stream/uc/list-abandonment-recipients.uc.test.ts`, `student-outcome.scode.test.ts:31`, `:53`, `:228`–`:266`, `:288`–`:371`, `:404`, `:432`, `mentoring.e2e.test.ts:16`–`:17`, `:42`, `:44`, `:161`–`:186`;
- **Ф5, документы:** `platform/domain/docs/stream.md:19`, `:25`, `:70`, § 6 «Простой» (`:73`), `:86` («уход, снятие и итог»); `platform/domain/docs/peer-review.md:46` («снят с учёбы»); `platform/ui/docs/mentoring.md:11`, `:27`, `:33`; `platform/ui/docs/streams.md:60`; `platform/ui/docs/learning.md:58`; `docs/product/about/product.md:49`; `docs/product/about/voice.md:35` («Ещё нет в боте: состояния «перестал учиться»»); D-DEBT-52 «Суть»; C-DEBT-112 (пункт `student-outcome.screen.ts`);
- **оставлены:** `docs/decisions.md:286`, `:461`–`:467` (история решений), `docs/product/about/voice.md:25`, `:45` (антиобразцы), `docs/roadmap/debt/product.md:134`–`:137` (сам долг), `docs/roadmap/tasks-system.md:62` (верно), `runners/bot/tests/e2e/streams-inactivity.e2e.test.ts:58`, `:457`–`:460` (лежащие кнопки Ф4 — закрепляют прошлое), `backend/stream/src/student/uc/list-own-students.uc.test.ts:57`, `reinstate-student.uc.test.ts:45`, `own-student.dqs.test.ts:84`, `student-reinstatement.dcs.test.ts:39`, `user-study.dqs.test.ts:79` (образцы прежних записей `mentor` — данные, которые остаются), `platform/ui/src/profile/shared/profile-mentoring.screen.ts:54` (комментарий примеров — Ф7), `platform/ui/src/streams/view-stream/stream-left.screen.ts:47` («снял себя» — прощание, Ф7).

## 3. Было → станет

| Где | Было | Станет |
|---|---|---|
| поток, срок | нет (`stream.state.ts:36`) | необязательное `idleTermDays` (целое ≥ 1); нет — 30; наружу (`StreamView`, `getStream`) — действующее значение всегда |
| правка потока | поля без срока (`edit-stream.uc.ts:42`–`:70`) | вход `idleTerm?: StreamIdleTermVo` (`Nd`/`Nw`, 10–90), «не прислано — не менять»; меняется, пока поток в работе (`isInProgress`), иначе `IDLE_TERM_CLOSED`; тот же действующий срок — `unchanged` |
| «✏️ Изменить поток» | «✏️ Описание», «✏️ Дата старта», «✏️ Кодовое слово», «🗑️ Убрать слово» (`stream-edit.screen.ts:67`–`:121`) | + «✏️ Срок без занятий» → экран `streamIdleTerm` (SC-11) |
| обход после 7-го дня | ничего (уход — только `markAbandoned` ментором) | цепочка: дни ≥ срок — студенту `lapseWarning`; ≥ 2 полных дней после — ментору `lapseReported`; ≥ 2 полных дней после — запись «перестал учиться» (§ 5.3) |
| запись «ушёл» | `{ self, voluntary }` или `{ mentor, inactivity | by_mentor }` (`student.state.ts:6`–`:15`) | `{ self, voluntary }` или `{ platform, inactivity }`; `mentor` — только в прежних записях (не правятся) |
| переход `abandon` | из `enrolled`, `active` (`student.ar.ts:131`–`:141`), вызывает `markAbandoned` | из `active`, вызывает только обход (`recordLapse`) |
| признак исхода | `removed_by_mentor` у `mentor` (`student.ar.ts:494`–`:496`) | `stopped_studying` у `platform` и у прежних `mentor` |
| строка ухода | «🚪 Снят ментором» (`study-status-lines.ts:84`) | «🚪 Перестал учиться» |
| экран итога | «⛔ Снять с учёбы» (`student-outcome.screen.ts:124`–`:135`), «…итог поставить нельзя, снять с учёбы можно.», «Студент ушёл с учёбы: итог и снятие не нужны.» (`student-outcome.view.ts:10`–`:11`) | кнопки нет; «Студент ещё не начал учиться: итог ставится, когда пройдена программа.»; «Студент покинул учёбу: итог не нужен.» / «Студент перестал учиться: итог не нужен.» (SC-13) |
| сообщения об уходе | студенту «Ты снят…» / «🚪 Ментор снял тебя…» (`student-removed.view.ts:13`–`:14`), ментору о самовыходе (`student-left`) | студенту «Ты перестал учиться…» (`studentLapsed`), ментору «Записали «перестал учиться»…» (`lapseRecorded`); самовыход — как есть |
| карточка «не занимается» | без строки срока; «что будет» у «Оставить» без даты записи (бриф Ф4 § 2) | строка «📅 …» с датами предупреждения и записи; «…; дата записи не сдвигается» |
| `getStudentIdle` | дни, дела, отметки, «Оставить», прогресс, шаг | + `lapse {warnAt, warned, recordAt}` — пока простой идёт |
| отказ `NOT_STUDYING` | «Нельзя снять студента с учёбы: он уже не учится.» (`student.errors.ts:150`) | «Студент уже не учится в потоке.» — общий отказ «Покинуть учёбу», «Оставить» и записи |

**Уходит** (Def, код, представление, регистрации, тесты, снимки): `MarkAbandonedUcDef` (домен, `backend`, тест, регистрации § 2), правило `canMarkAbandoned` (`student.policy.ts:82`–`:85`, строка теста `:60`), `StudentAr.markAbandoned`, `REMOVE_AFTER_DAYS` (→ `REPORT_AFTER_DAYS`, то же 7), `StudentRemovedNotificationDef` (Def, код, представление, тест, 3 примера превью), действие `abandon` экрана итога (Def, код, доступность, тест-кит, тесты, пример `enrolled` переписан), тип `OutcomeAction` `'abandon'`.

## 4. Что уже есть

- **Разбор срока** — `StudyTerm.days(text, bounds)` (`platform/domain/src/stream/study-term.ts:12`–`:27`), границы — параметр, Ф4 Д-1 уже проверил `{10, 90}` (`9d`, `91d`, `13w` — нет; `10d`, `90d` — да). Берём; новое — только константы и Vo входа (образец — `KeepTermVo`, `study-term.ts:37`–`:47`).
- **Правило простоя одно — у `StudentAr`** (бриф Ф4 § 5.2): `idleGoes` (`student.ar.ts:1336`), `inactiveDays` (`:1372`), `idleSince` (`:543`), отметки `notices`, `hasIdleChain` (`:1341`), сброс `resumeStudy`/`clearIdle` (`:1352`–`:1365`) в семи местах. Цепочка срока — те же входы, факты и сброс; второго счёта дней нет.
- **Факты простоя** — `StudentIdleFacts.of(stream, student)` (`platform/domain/src/stream/student-idle-facts.ts:16`–`:29`): одни на обход, сверку, `keepStudent`, `getStudentIdle`. Срок потока входит в них — у всех четырёх сразу.
- **Обход** — `InactivitySweepJob` читает потоки одним `findByIds` и регистрирует запись в UoW (`backend/stream/src/student/job/inactivity-sweep.job.ts:31`–`:62`); расписание 19:00 UTC (`platform/domain/src/stream/student/job/inactivity-sweep.job.ts:18`).
- **Последствия ухода уже висят на `abandoned`** и от инициатора не зависят: исключение из группы студентов (`runners/bot/src/ui/open-school-student-group.community.ts:71`–`:75`, `GroupExclusionsDqs`), окно отзывов «ушёл» (`platform/domain/src/peer-review/review-campaign/er/create-student-campaign.er.ts:23`), закрытие дел простоя (`closeIdleTasks`: не `self` — `cancelled`, `backend/stream/src/student/er/close-idle-tasks.er.ts:62`), уведомление ментору о самовыходе по `AbandonmentRecipientsDqs`. Новых реакций не нужно.
- **Экран «кнопки и своё значение»** — экран срока «Оставить» (`platform/ui/src/streams/keep-student/keep-term.screen.ts`: `write` основным, проверка той же схемой, что вход UC, `:27`–`:28`, `:83`–`:108`); образец для `streamIdleTerm`.
- **Правка потока** — одна команда `editStream`, замки по статусу у `StreamAr.edit` (`stream.ar.ts:596`–`:631`), право `canEdit` — ментор потока, организатор, администратор (`stream.policy.ts:107`–`:113`); признак «можно менять пока в работе» у экрана — `canEditEnrollment` (`backend/stream/src/stream/uc/get-stream.uc.ts:75`; предикат `isEnrollmentKeyEditable` = набор или идёт, `stream.ar.ts:264`–`:266`, — тот же, что `isInProgress`, `:283`).
- **Уведомление студенту со ссылкой на шаг** — `studentKept` (`platform/ui/src/streams/keep-student/student-kept.notification.ts`): шаг занятия из `getStudentIdle.next` от имени студента, без шага — «Моя учёба». Образец для предупреждения студенту.
- **Получатель «ментор потока»** — `ListStreamMentorsUcDef` (`platform/domain/src/stream/stream/uc/list-stream-mentors.uc.ts:16`); образец — `program-finished.notification.ts:40`.
- **Совет ментору** — `IDLE_MENTOR_ADVICE` (`platform/ui/src/streams/shared/idle-data.ts:8`, D-OS-20): та же фраза в предупреждении ментору.
- **Скрипт с данными «предпросмотр → подтверждение → применение»** — `scripts/update-stream-snapshot.ts` (`--dry-run`, предупреждение «остановить бота и `bun run backup`», `:1`–`:21`) и его тест; строгое чтение — `bun run data:audit` (`scripts/data-audit.ts`).
- **Чего не создаём заново:** второго разбора срока; второго счёта простоя; второго правила «простой идёт»; новых реакций на уход; второго подтверждения «Покинуть учёбу» (карточка потока, `DROP_STUDY_CONFIRM`, `idle-data.ts:15`); нового UC для записи платформы (§ 5.3).
- **Долг по узлам** (`git grep -n -i -E "stream-edit|editStream|markAbandoned|student-outcome|abandonment|student-removed|inactivity|study-status-lines|outcomeSigns" -- docs/roadmap/debt docs/roadmap/discussion.md`):
  - **D-DEBT-52** — «Суть» теряет `student-removed.view.ts:14`, `study-status-lines.ts:84`, `student-outcome.screen.ts:125`; остаётся «вы» и «не пройден» — до Ф7;
  - **C-DEBT-112** — пункт «`student-outcome.screen.ts` — JSDoc ссылается на закрытый долг продукта» (`docs/roadmap/debt/code.md:124`): JSDoc экрана переписывается в фазе — пункт удаляется;
  - **T-DEBT-27** — триггер «тест уровня-владельца при следующем касании» срабатывает дважды: `stream-edit.scode` `editDescription caught: stay` и `mentoring` `student-outcome-standing.ts` (`requested`/`declined`) (`docs/roadmap/debt/tests.md:22`, `:24`) — случаи Э-7, И-4, фрагменты удаляются из записи;
  - C-DEBT-116, C-DEBT-117 — не затронуты (экран `streamIdleTerm` повторит поведение шага поля C-DEBT-117 — § 13, «Риски»).

## 5. Контракты

### 5.1. Поток — срок без занятий

- **Состояние** (`stream.state.ts`): `idleTermDays: v.optional(F.int('…'))` с описанием «Срок без занятий в днях: столько дней молчания до предупреждения студенту; нет — 30». В состоянии — только целое ≥ 1, **границы 10–90 — у входа**, не у хранения: сужение границ потом не сломает чтение лежащих потоков (data-keeper).
- **Константы** (`study-term.ts`): `DEFAULT_IDLE_TERM_DAYS = 30`; `STREAM_IDLE_TERM: TermBounds = { min: 10, max: 90 }` (spec § 6, «Срок записи: формат и границы»); `StreamIdleTermVo` — строка, описание «Срок без занятий: 30d — тридцать дней, 4w — четыре недели; от 10d до 90d» до проверки, `v.check(text => StudyTerm.days(text, STREAM_IDLE_TERM) !== undefined, …)` (как `KeepTermVo`, без `v.transform` — `keep-term.screen.ts:91`–`:93`).
- **`StreamAr.idleTermDays(): number`** — `state.idleTermDays ?? DEFAULT_IDLE_TERM_DAYS`; одно место умолчания. `StreamView` — поле `idleTermDays: F.int(…)` **обязательное**, `view()` кладёт действующее значение: потребитель (экран, факты) умолчания не знает.
- **Правка**: `StreamEdit.idleTermDays?: number`; `StreamEditChange` — новая группа поля со своим замком; `StreamAr.edit`: изменённым считается срок, отличный от **действующего** (`idleTermDays()`), а не от сырого поля — `30` у потока без поля даёт `unchanged`, версия не растёт; изменён и поток не `isInProgress()` — `IDLE_TERM_CLOSED` (новая ошибка `StreamErrors`, `kind: 'conflict'`, «Срок без занятий меняется, пока поток не завершён»); архив — `ARCHIVED_READONLY` (как сейчас, первым). Отказ замка отменяет всю правку (как у даты и слова, `stream.ar.ts:601`–`:602`).
- **`editStream`** (`edit-stream.uc.ts`): вход `idleTerm: v.optional(StreamIdleTermVo)`; `backend` `change()` переводит строку в дни `StudyTerm.days(text, STREAM_IDLE_TERM)` (схема уже проверила — недостижимое `undefined` → `INPUT_VALIDATION`, как у `keepStudent`, бриф Ф4 § 14, отступления А); `errors` += `IDLE_TERM_CLOSED`; описание UC — «…кодовое слово и срок без занятий…». Права и правила — без изменений. Событий правки нет (план, расхождение 11): новый срок действует со следующего обхода.
- **Создание** — поле не спрашивается (К-15): поток без поля — 30.

### 5.2. Запись студента — `student.state.ts`, `student.types.ts`

```
AbandonDetailsVo.who: F.picklist(['self', 'mentor', 'platform'],
  'инициатора ухода: сам, платформа по сроку без занятий; mentor — только в прежних записях')
// cause — прежний словарь ['voluntary', 'inactivity', 'by_mentor']; запись платформы — inactivity

lapseWarnings: v.optional(v.pipe(v.object({
  studentAt: F.timestamp('предупреждения студенту о записи «перестал учиться»'),
  mentorAt: v.optional(F.timestamp('предупреждения ментору о записи «перестал учиться»')),
}), v.description('Предупреждения о записи «перестал учиться» в этот простой')))
```

- Отдельное необязательное поле, не значения `StudentNoticeKind` (план § 3): прежний код его отбрасывает (спайк, § 10). В вид записи не выходит (`StudentView` — `v.omit`, `student.ar.ts:222`; `stateView`, `:1276`), как `notices`, `mentorKeep`.
- `InactivityFacts` += `idleTermDays: number` (`StudentIdleFacts.of` — `stream.idleTermDays()`; потока нет — `DEFAULT_IDLE_TERM_DAYS`, простой и так не идёт).
- Константы: `REMOVE_AFTER_DAYS` → `REPORT_AFTER_DAYS` (7, имя без «remove»); новое `LAPSE_STEP_DAYS = 2`; `INACTIVITY_SWEEP_AT = { hour: 19, minute: 0 }` — расписание обхода берёт его же (`InactivitySweepJobDef.schedule`), прогноз дат (§ 5.3) — тоже: одно знание о часе обхода.
- `OutcomeSignVo`: `removed_by_mentor` → `stopped_studying` (признак вычисляется, не хранится, `student.types.ts:60`–`:61`): описание графа говорит правду и для записи платформы.

### 5.3. Цепочка и запись — `StudentAr`

Простой идёт (`idleGoes`) — как в Ф4. Отсчёт — `idleSince()` (решение Нурболата 2026-12-15: от последнего занятия, без отметки «правило действует с»); **`idleSince()` нет — цепочки нет** (пороги 5/7 по-прежнему считаются от `enrolledAt`, `inactiveDays`, `:1372`). `T = facts.idleTermDays`; `days = inactiveDays(at)`; `full(from) = floor((at − from) / DAY_MS)`.

| Вопрос | Правило |
|---|---|
| предупреждения действительны | `lapseWarnings` есть и `days ≥ T`; иначе (срок увеличили, простой меньше нового срока) — сброс |
| студенту | простой идёт, есть `idleSince`, `days ≥ T`, предупреждения студенту нет (или сброшено) → `lapseWarnings = {studentAt: sentAt}`, событие `lapseWarning {days}` |
| ментору | простой идёт, предупреждения действительны, `mentorAt` нет, `full(studentAt) ≥ 2` → `mentorAt = sentAt`, событие `lapseReported {days}` |
| запись (`lapseDue`) | простой идёт, предупреждения действительны, `mentorAt` есть, `full(mentorAt) ≥ 2` |
| сброс | предупреждения есть, `days < T` → поле снимается тихо (без события) тем же обходом |

- `sentAt` — до минуты, как у отметок (`student.ar.ts:1184`). Шаги идут от **фактических** моментов предупреждений, а не от `idleSince`: уменьшили срок — предупреждение на ближайшем обходе, ментор не раньше +2, запись не раньше +4 от предупреждения; обход пропустил дни (бот стоял) — шаги не склеиваются, каждый ждёт своих 2 дней.
- **Методы** (имена — tech-lead домена): `needsInactivityNotice` / `noticeInactivity` — по-прежнему один `change` обхода: отметки 5/7 (Ф4) + предупреждения о записи + сброс; правило — `dueNotices` с новыми полями ответа. `lapseDue(at, facts): boolean`. **`recordLapse(at, facts)`** — переход `abandon`: сначала `lapseDue`, иначе `LAPSE_NOT_DUE` (новая ошибка, `conflict`, «Запись «перестал учиться» — только после предупреждений студенту и ментору») без изменений; затем `transition('abandon')` — `abandonDetails = {who: 'platform', cause: 'inactivity'}`, `closeOnRecordEnd`, событие `abandoned {…, who: 'platform', cause: 'inactivity'}`. Инвариант «без двух предупреждений записи нет» держит агрегат, а не Job.
- **`StudentArDef.transitions.abandon`**: `from: ['active']`, `rejects` += `enrolled: NOT_STUDYING` (MAN-12; запись платформы бывает только у учащегося — `idleGoes`).
- **Сброс**: `hasIdleChain` учитывает `lapseWarnings`; `clearIdle` снимает и их — те же семь мест (Ф4): занятие студента обрывает цепочку и публикует `studyResumed`; запуск, одобрение, возврат — тихо. «Оставить» (`keep`) поле не трогает (spec К-10).
- **Прогноз — `lapseOutlook(at, facts)`** (часть `idleState`, § 5.5): простой идёт и есть `idleSince` — иначе нет. `next(t)` — первый момент `≥ t` с часом `INACTIVITY_SWEEP_AT` по UTC. `warnAt` = `studentAt` (действительно) или `next(max(at, idleSince + T·DAY))`; `warned` — предупреждение было; `mentorAt'` = `mentorAt` или `next(warnAt + 2·DAY)`; `recordAt` = `next(mentorAt' + 2·DAY)`. Дата — момент обхода, а не «день, когда простой дошёл до срока»: обход идёт в 00:00 школы, иначе карточка отставала бы на день.
- **Признак исхода**: `{platform | mentor} + {inactivity | by_mentor}` → `stopped_studying`; `self + voluntary` → `left_voluntarily` (`student.ar.ts:480`–`:502`).

### 5.4. События, ошибки, подписи

| Событие | Payload | Подпись | Кто публикует |
|---|---|---|---|
| `lapseWarning` (новое) | `{studentId, userId, streamId, days}` | «Студенту: скоро запишем «перестал учиться»» — «простой дошёл до срока потока; потребитель — предупреждение студенту» | обход |
| `lapseReported` (новое) | `{studentId, userId, streamId, days}` | «Ментору: скоро запишем «перестал учиться»» — «через ≥ 2 дня после предупреждения студенту; потребитель — предупреждение ментору» | обход |
| `abandoned` (прежнее) | `who` += `platform` | «Студент ушёл с учёбы» — «сам (self) или записью платформы по сроку без занятий (platform); mentor — в прежних записях» | `dropStudent`, обход |

- `InactivitySweepJobDef`: `emits` += `lapseWarning`, `lapseReported`, `abandoned`; описание — «…с 5-го дня студенту, с 7-го ментору; по сроку потока — предупреждение студенту, через 2 дня ментору, ещё через 2 — запись «перестал учиться»».
- `StudentErrors`: `NOT_STUDYING` — подпись «Студент уже не учится в потоке.», описание «Учёба в потоке закончилась или ещё не началась: действие не нужно.»; новая `LAPSE_NOT_DUE`. `StreamErrors` += `IDLE_TERM_CLOSED`.
- `StudentPolicy`: `canMarkAbandoned` уходит; описание и JSDoc — без «снимать с учёбы» (`student.policy.ts:62`–`:76`).

### 5.5. Чтения

**`getStudentIdle`** — выход += 

```
lapse?: { warnAt: Timestamp,   // предупреждение студенту: было (warned) или ближайший обход по правилу
          warned: boolean,
          recordAt: Timestamp } // запись «перестал учиться», если учёба так и будет стоять; нет — простой не идёт или нет idleSince
```

Источник — `StudentAr.idleState` (`lapseOutlook`); `IdleState` += `lapse?`. Описание UC — «…и даты предупреждения и записи «перестал учиться»». Право прежнее — сам студент или ментор потока (`canSeeIdle`).

**`listAbandonmentRecipients`** — правило `AbandonmentRecipientsDqs` (поле адресата — по сообщению, чтобы одно правило кормило три уведомления без пересечений):

| Инициатор + причина | Ответ | Кто читает |
|---|---|---|
| `self` + `voluntary` | `[{ mentorId }]` | `studentLeft` (`fields: ['mentorId']`, как сейчас) |
| `platform` + `inactivity` | `[{ userId }, { lapseMentorId }]` | `studentLapsed` (`['userId']`), `lapseRecorded` (`['lapseMentorId']`) |
| прочее, в том числе прежний `mentor` | `[]` | — |

Выход UC += `lapseMentorId: v.optional(entries.mentorId)` с описанием; описание UC — без «снял ментор».

### 5.6. Обход — `InactivitySweepJob`

На записи: `facts = StudentIdleFacts.of(stream, student)`; `lapseDue` → `recordLapse`; иначе `needsInactivityNotice` → `noticeInactivity`; изменённая — `uow.register`. Отказ одной записи не останавливает другие (`job.forEach`, как сейчас). События уходят из UoW записи. Нового UC нет — **системная запись = шаг обхода**: человеческого входа в переход `abandon` после ухода `markAbandoned` нет вовсе (§ 10, «Доступ»; уточнение плана § 3 и § 6 «`callers: ['system']`» — § 13, вопрос менеджеру 1).

### 5.7. Экран «✏️ Срок без занятий» (`streams`, `view-stream/stream-idle-term.screen.ts`)

- Экран `streamIdleTerm {streamId}` (`params` — `v.strictObject`) в сторис `viewStream`; `reads: [GetStreamUcDef]`; данные — `title`, `idleTermDays`, `canEditEnrollment`, `version` (поля `StreamCardFields` / `getStream`).
- Текст (spec SC-11, шаг 1):

```
⏸ Срок без занятий в потоке «{title}»: {days} дн.

Студент, который столько не занимается, получит предупреждение; через 2 дня — ты; ещё через 2 дня запишем, что студент перестал учиться. Занятие в любой из этих дней всё отменяет.

Новый срок — напиши сообщением: 30d — тридцать дней, 4w — четыре недели. Можно от 10d до 90d.
Кто уже не занимается дольше нового срока, сначала получит предупреждение; запись — не раньше чем через 4 дня.
```

- Действия: `write` (основное, `primary: 'write'`) — `EditStreamUcDef`, вход `{ idleTerm }`: подпись поля — существительное «Срок без занятий», пример `30d`, **без `hint`** (урок V2 Ф4: формат звучит один раз — в отказе); `v.transform(trim)` после описания, `v.check` той же `StreamIdleTermVo` с текстом «Такой срок не подходит — напиши число и букву: 30d — тридцать дней, 4w — четыре недели. Можно от 10d до 90d.» (SC-11, шаг 3); версия — как у остальных действий правки; после успеха — `to: StreamEditScreenDef` с заметкой. `back` «⬅️ Назад» → `StreamEditScreenDef` без правки.
- Заметки (`notes`, выбор — по выходу UC): `changed: true` — «✅ Срок без занятий: {days} дн.»; `false` — «Срок не изменился: {days} дн.» (SC-11, шаг 2). `{days}` — дни введённого срока (`StudyTerm`), не строка ввода. Конец фразы — «дн.», своей точки шаблон не ставит (урок «двойная точка», ревью Ф4 V1).
- Доступность `write`: `canEditEnrollment` — да; иначе — отключено с причиной `IDLE_TERM_CLOSED.label`. `catches`: `IDLE_TERM_CLOSED`, `ARCHIVED_READONLY` — экран перечитывается.
- **Кнопка на `streamEdit`**: действие-переход `editIdleTerm` «✏️ Срок без занятий» (hint «Через сколько дней молчания — предупреждение и запись «перестал учиться»») → `StreamIdleTermScreenDef`; доступность — как `editKey` (`stream-edit.scode.ts:105`–`:109`): `canEditEnrollment` — да, иначе `canEditDescription` — отключено с причиной, иначе скрыто. Примеры экрана `streamEdit` — описание с новой кнопкой.

### 5.8. Уведомления цепочки (`streams`, `manage-stream/`)

| Уведомление | Событие, получатель | Чтения | Текст (spec SC-9) | Ссылки |
|---|---|---|---|---|
| `lapseWarning` | `lapseWarning`, `{from: 'payload', fields: ['userId']}` | `GetStreamUcDef`, `GetStudentIdleUcDef` (от студента: `next`) | «Ты не занимаешься в потоке «{streamTitle}» {days} дн.» / «Через 2 дня ментор получит уведомление, а ещё через 2 дня мы запишем, что ты перестал учиться. Это не приговор: вернуться можно и потом.» | «▶️ К учёбе» — `studyStep` из `next`, без шага — `studyHub` (как `studentKept`); «🚪 Покинуть учёбу» — `StreamCardScreenDef {streamId}` (подпись ссылки — `NotificationScreenLinkSpec`) |
| `lapseReported` | `lapseReported`, `{from: 'query', uc: ListStreamMentorsUcDef, input: {streamId}, fields: ['mentorId']}` | `GetUsersByIdsUcDef`, `GetStreamUcDef` | «{name} не занимается в потоке «{streamTitle}» {days} дн.; студенту было уведомление.» / «Через 2 дня запишем «перестал учиться». {IDLE_MENTOR_ADVICE}» | «👤 Профиль» — `ProfileScreenDef` человека |
| `studentLapsed` (вместо `studentRemoved`) | `abandoned`, `listAbandonmentRecipients`, `fields: ['userId']` | `GetStreamUcDef` | «Ты перестал учиться в потоке «{streamTitle}». Прогресс сохранён. Захочешь вернуться: в этот поток — напиши ментору, в другой — открой курс и выбери поток.» | карточка потока (как прежнее) |
| `lapseRecorded` | `abandoned`, `listAbandonmentRecipients`, `fields: ['lapseMentorId']` | `GetUsersByIdsUcDef`, `GetStreamUcDef`, `GetStudentIdleUcDef` (дни) | «Записали «перестал учиться»: {name}, поток «{streamTitle}». Занятий не было {days} дн., предупреждения были. Вернуть в поток можешь ты — на карточке студента.» | `StudentCardScreenDef {streamId, studentId, showLeft: true}` (нужен ли `showLeft` для показа выбывшего — **не сверено**, `frontend/streams/logic/src/view-stream-students/student-card.scode.ts:59`, `:128`) |

- Имя нет — «Студент» (общий `NO_NAME`); поток не прочитан — текст без названия, как `studentKept` (`student-kept.notification.ts:32`–`:37`); отказ чтения простоя у `lapseRecorded` — строка без числа дней: «Записали «перестал учиться»: {name}, поток «…». Предупреждения были. …» (тексты — voice, § 13).
- **Строки о группе студентов в «Ты перестал учиться…» нет** (spec SC-9, шаг 3: «только тому, кто в ней был»): домен не знает, был ли человек в группе, а «уйдёт ли из группы» отвечает только системное чтение (`listGroupExclusions`, `callers: ['system']`), которого чтения уведомления от имени получателя не зовут — § 11, § 13 «Решено без человека».
- Примеры для превью — `lapseWarning`: `withStep`, `toHub`, `long`; `lapseReported`: `named`, `noName`, `long`; `studentLapsed`: `lapsed`, `long`; `lapseRecorded`: `named`, `noDays`, `long`. Уходят 3 примера `studentRemoved`.

### 5.9. Вклад «не занимается» — строка срока (`student-idle-task.plug.ts`)

- `data` += `lapseLine` (строка; не экран или `lapse` нет — пусто); `lines` — после `{keepLine}`: `'{lapseLine}'`.
- `lapse.warned = false`: «📅 Если учёба так и будет стоять: {warnAt} — предупреждение студенту, {recordAt} — запишем «перестал учиться»» (spec SC-2, шаг 1); `true`: «📅 Предупреждение студенту было {warnAt}; если учёба так и будет стоять, {recordAt} — запишем «перестал учиться»» (новый текст — voice; дата не стоит перед точкой). Даты — `formatShortDate` по зоне человека (`context.timeZone`), как остальные строки карточки (`student-idle-task.pcode.ts:82`–`:98`; spec говорит «по зоне школы» — отступление Ф4 сохранено: «напомню 27 дек.» тоже по зоне человека).
- Вариант `keep`: `effect` — «выберешь, когда напомнить; студент узнает, что остаётся в потоке; дата записи не сдвигается».

### 5.10. Экран итога (`mentoring`)

- Действие `abandon` уходит (Def, код, доступность, `OutcomeAction` — одна группа `outcome`); `catches` — без `NOT_STUDYING`, если его больше не бросает ни одно действие (сверить по `CompleteStudentUcDef.errors`).
- Данные: `state: 'left'` получает `left?: 'self' | 'stopped'` из признаков (`StudentOutcomeStanding`: `left_voluntarily` → `self`, `stopped_studying` → `stopped`, нет признака — без поля).
- Тексты положения (spec SC-13): `enrolled` — «Студент ещё не начал учиться: итог ставится, когда пройдена программа.»; `left` + `self` — «Студент покинул учёбу: итог не нужен.»; `left` + `stopped` — «Студент перестал учиться: итог не нужен.»; `left` без поля (прежняя запись без `abandonDetails`) — «Учёба в потоке закончилась: итог не нужен.» (voice).
- Описания экрана, сторис, модуля и примеров (`student-outcome.screen.ts:45`–`:46`, `:165`, `:178`; `set-student-outcome.story.ts:15`; `mentoring.ui-module.ts:10`, `:15`; `study-progress.screen.ts:282`) — без «снять/снятие»; JSDoc экрана — без ссылки на закрытый долг (C-DEBT-112).

### 5.11. Строка ухода (`frontend/app/src/study-status-lines.ts:84`)

`stopped_studying` → «🚪 Перестал учиться»; «🚪 Не начинал» сильнее причины (как сейчас); «🚪 Ушёл сам» — Ф7.

### 5.12. Скрипты

- **`scripts/lapse-preview.ts`** — только чтение: каталог `DB_DIR`, репозитории потоков, записей и пользователей (без записи), факты — `StudentIdleFacts.of`, прогноз — `StudentAr.lapseOutlook` (то же правило, что обход). Таблица учащихся в идущих потоках с `days ≥ T − 4`: поток, имя, дни, срок, `warnAt`, `recordAt` (дата по зоне школы), признак «предупреждение на первом обходе». Аргумент `--at <ISO>` — момент расчёта (день выкатки). Вывод несёт личные данные: только координатору. Код выхода 0.
- **`scripts/lapse-rollback.ts`** — обратная правка для отката ниже Т3 (§ 10): предпросмотр по умолчанию (число и `uuid` записей `who: 'platform'`), применение — только с `--apply` и подтверждением в терминале; меняет `abandonDetails.who` `platform → mentor` (причина `inactivity` остаётся) и ничего больше; запись — `JsonFile` (атомарно); шапка — «остановить бота (`pm2 stop o-school-bot`), `bun run backup`; запускать только с подтверждения Нурболата». После — `bun run data:audit` на коде отката.
- Решение о `lapse-rollback.ts` — вопрос человеку (§ 13, вопрос 1); до ответа комната делает по рекомендации A.

### 5.13. Генератор

```bash
bun run gen screen streams view-stream stream-idle-term
bun run gen notification streams manage-stream lapse-warning
bun run gen notification streams manage-stream lapse-reported
bun run gen notification streams manage-stream lapse-recorded
bun run gen notification streams manage-stream student-lapsed
```

Форма — как в брифе Ф4 § 5.10 (`node_modules/dmg-ui/docs/guides/gen-kinds.md`); новых UC, ER, Job нет. Удаление `student-removed.*` и `mark-abandoned.*` — руками по поиску § 2.

### 5.14. Новый ввод человека — таблица отказов

| Неверный ввод | Отказ или итог | Где ловится |
|---|---|---|
| `9d`, `91d`, `13w`, `0d`, `5`, `d30`, `30 d`, пусто | «Такой срок не подходит — …», шаг ждёт ввод, UC не вызван | экран (Э-3), `StreamIdleTermVo` (Д-1) |
| ` 30d `, `30D`, `030d` | принят: 30 дней | `StudyTerm` (Ф4 Д-1) |
| `idleTerm` в обход экрана (CLI, бот) не по формату | `INPUT_VALIDATION`, поток не меняется | схема UC (Д-3) |
| срок у завершённого или архивного потока | `IDLE_TERM_CLOSED` / `ARCHIVED_READONLY` | Ar (Д-2), UC (Д-3) |

## 6. Сохраняемое поведение

Эталон — код на `70eeb8f58` и его тесты.

1. Пороги 5 и 7 по разу на простой, «Оставить» и повтор в срок, сверка дел простоя по отметке (Ф4: `student.ar.test.ts` — describe простоя, `sync-student-tasks.job.test.ts`, `streams-inactivity.e2e.test.ts`).
2. Самовыход: `dropStudent`, «Покинуть учёбу» на карточке потока и в деле, `studentLeft` ментору (`abandonment-recipients.dqs.test.ts:24`–`:26`, `streams-inactivity.e2e.test.ts` Е-2).
3. Возврат выбывшего ментором (`reinstate`, карточка студента) — и для записи платформы.
4. Три итога и смена на экране итога, переходы «⬅️ К студенту» (`student-outcome.scode.test.ts`, `mentoring.e2e.test.ts` — кроме `:161`).
5. Окно отзывов «ушёл» при уходе (в том числе когда у пары есть окно «завершил» — `mentoring.e2e.test.ts:183`–`:186`), исключение из группы при уходе без основания.

## 7. Случаи

**Порядок работы.** Домен — по одному, красный → зелёный на каждый Д-*, П-*. UI — пачкой, как Ф1–Ф4: 1) базовая линия — `bun test runners/bot/tests/e2e/streams-inactivity.e2e.test.ts runners/bot/tests/e2e/mentoring.e2e.test.ts` зелёные; 2) красные З-*, Э-*, Н-*, И-*, Л-*; 3) код; 4) удаление ушедшего; 5) снимки, документы.

### Домен — поток и срок

- Д-1 (`study-term.test.ts`). `StreamIdleTermVo`: `30d`, `4w`, `10d`, `90d` — да; `9d`, `91d`, `13w`, `''` — нет (`safeParse`); описание схемы до проверки (JSON Schema графа — снимок состояния, не тест).
- Д-2 (`stream.ar.test.ts`). `idleTermDays()`: без поля — 30, с полем — своё; `view().idleTermDays` — то же. `edit({idleTermDays: 14})` в наборе и в идущем — `changed`, поле 14; `30` у потока без поля и `14` у потока с 14 — `unchanged`, версия и `updatedAt` не растут; завершённый — `IDLE_TERM_CLOSED`; архив — `ARCHIVED_READONLY`; срок и описание одной правкой у завершённого — отказ, описание тоже не записано.
- Д-3 (`edit-stream.uc.test.ts`). `idleTerm: '2w'` → поток 14; `'9d'`, `'91d'`, `'13w'`, `''` (`test.each`) → `INPUT_VALIDATION`, поток не тронут; `idleTerm` не прислан → срок прежний при правке описания.

### Домен — цепочка и запись (`student.ar.test.ts`, Ar)

*T = 30, если не сказано иное; «день N» — `inactiveDays = N`.*

- Д-4. День 29 — ничего; 30 — `lapseWarnings.studentAt`, `lapseWarning {days: 30}`; 31 — ничего; 32 — `mentorAt`, `lapseReported {days: 32}`; 33 — `lapseDue` ложь; 34 — истина; `recordLapse` → `abandoned`, `{platform, inactivity}`, событие `abandoned` с `who: 'platform'`, открытое занятие закрыто.
- Д-5. **Не короче 4 дней при уменьшении срока**: день 40 без предупреждений, T = 10 — предупреждение на этом обходе (`days: 40`); +1 д 23 ч — ментору нет; +2 д — есть; от предупреждения +3 д 23 ч — `lapseDue` ложь; +4 д — истина.
- Д-6. **Сброс при увеличении**: предупреждены студент (30) и ментор (32), T → 40 на дне 33 — обход снимает `lapseWarnings` без событий, `lapseDue` ложь, `recordLapse` — `LAPSE_NOT_DUE`; день 40 — новое предупреждение студенту.
- Д-7. Увеличили, а простой не меньше нового срока: предупреждены 30/32, T → 33 на дне 33 — цепочка идёт, запись на 34.
- Д-8. **Обрыв занятием**: после предупреждения — `completeStep`, `startSession`, `continueSession`, `returnSession` (`test.each`) → `lapseWarnings` нет, `studyResumed`; `activate`, `approve`, `reinstate` — снимают тихо.
- Д-9. **«Оставить» не сдвигает**: `keep` с `until` в будущем и без срока после отметки 7-го дня — предупреждения 30/32 и запись 34 как в Д-4; `keep` поле `lapseWarnings` не трогает.
- Д-10. Простой не идёт (`test.each`): ждёт итога, поток не идёт, `enrolled`, `abandoned` — ни предупреждений, ни записи; `recordLapse` — `NOT_STUDYING` (не учится) или `LAPSE_NOT_DUE`, без изменений.
- Д-11. **Нет момента начала — цепочки нет**: `active` без шагов, занятий и `activeSince` (прежняя запись) на дне `enrolledAt` + 40 — отметки 5/7 есть (как сейчас), предупреждений о записи нет, `lapseOutlook` пуст.
- Д-12. `recordLapse` без предупреждения ментору и через 1 д 23 ч после него — `LAPSE_NOT_DUE`, запись не меняется, событий нет (инвариант Ar).
- Д-13. `outcomeSigns` (`test.each`): `platform/inactivity`, `mentor/inactivity`, `mentor/by_mentor` → `stopped_studying`; `self/voluntary` → `left_voluntarily`; не начинал + `platform` → `never_started`, `stopped_studying`.
- Д-14. `lapseOutlook`: `idleSince` = 5 дек. 10:00 UTC, T = 30 → `warnAt` = 4 янв. 19:00 UTC, `recordAt` = 8 янв. 19:00 UTC, `warned: false`; `idleSince` = 5 дек. 20:00 UTC → `warnAt` = 5 янв. 19:00 UTC (граница часа обхода); после предупреждения — `warnAt` = `studentAt`, `warned: true`; после ментора — `recordAt` = `next(mentorAt + 2 д)`; день 40 при T = 10 без предупреждения — `warnAt` = ближайший обход после `at`; простой не идёт — пусто.
- Д-15 (`student.state.test.ts`, данные). Старая запись → разбор: `abandoned` с `{mentor, by_mentor}`, `{mentor, inactivity}`, без `abandonDetails` — читаются. Новая запись → прежняя форма (копия прежней схемы в тесте): с `lapseWarnings` — успех, поле отброшено; с `{platform, inactivity}` — **отказ** (вывод спайка — тестом; поэтому откат требует обратной правки, § 10); после обратной правки `{mentor, inactivity}` — успех. Поток с `idleTermDays` прежней схемой потока — успех, поле отброшено.
- Д-16 (`student.policy.test.ts`). Строка `canMarkAbandoned` уходит из таблицы; новых правил нет.

### Домен — чтения, обход

- Д-17 (`abandonment-recipients.dqs.test.ts`). `self + voluntary` → `[{mentorId}]`; `platform + inactivity` → `[{userId}, {lapseMentorId}]`; `mentor + inactivity`, `mentor + by_mentor`, `self + inactivity`, `platform + voluntary` (`test.each`) → `[]`; потока нет — `[]`.
- Д-18 (`get-student-idle.uc.test.ts`). Студент и ментор видят `lapse` одинаково; до предупреждения — `warned: false` и даты по правилу; после — `warned: true`; ждущему итога и в незапущенном потоке — без `lapse`.
- Д-19 (`inactivity-sweep.job.test.ts`). Две записи на дне 12 в двух идущих потоках со сроками 10 и 30 — предупреждение только в первом (срок читается из своего потока); запись с `mentorAt` двухдневной давности — `abandoned {platform}` из UoW, записи `abandoned`; повтор прогона в тот же день — ничего; отказ одной записи не останавливает другую.
- П-1 (`list-abandonment-recipients.uc.test.ts`). Проводка `platform` → два адресата (ветки — Д-17).

### Код UI — `RuntimeKit`

*Экран срока (`stream-idle-term.scode.test.ts`).*

- Э-1. Данные — название и действующий срок; «14d» → `editStream {streamId, idleTerm: '14d', expectedVersion}`, переход на `streamEdit`, заметка «✅ Срок без занятий: 14 дн.»; ответ `changed: false` — «Срок не изменился: 14 дн.»; « 4W » → принят, заметка «28 дн.».
- Э-2. Не в работе (`canEditEnrollment: false`) — `write` отключено с причиной.
- Э-3. «9d», «91d», «13w», «5», пусто (`test.each`) — замечание у поля с текстом SC-11, UC не вызван.
- Э-4. `IDLE_TERM_CLOSED`, `ARCHIVED_READONLY` → экран перечитан.
- Э-5. «⬅️ Назад» → `streamEdit`, UC не вызван.

*Правка потока (`stream-edit.scode.test.ts`).*

- Э-6. «✏️ Срок без занятий» → адрес `streamIdleTerm {streamId}`; доступность: набор и идёт — да; завершён — отключено с причиной; без права — скрыто.
- Э-7 (T-DEBT-27). `editDescription`: отказ из `catches` — экран остаётся (`caught: stay`).

*Уведомления (`*.ncode.test.ts`).*

- Н-1 `lapseWarning`: поток от имени студента, дни из payload; ссылки — шаг из `next`; без `next` или отказ чтения простоя — «Моя учёба»; «🚪 Покинуть учёбу» — карточка потока из payload.
- Н-2 `lapseReported`: имя, нет — «Студент»; поток; профиль человека.
- Н-3 `studentLapsed`: поток от имени студента; ссылка — карточка потока.
- Н-4 `lapseRecorded`: имя, поток, дни из `getStudentIdle` (от ментора); отказ чтения простоя — данные без дней; ссылка — карточка студента с записью.

*Вклад «не занимается» (`student-idle-task.pcode.test.ts`).*

- З-1. `lapse.warned: false` — строка «📅 Если учёба так и будет стоять: …» с двумя датами по зоне человека; `true` — «📅 Предупреждение студенту было …; …»; `lapse` нет — пусто; `host: 'notification'` — пусто.
- З-2. Вариант «🤝 Оставить» — `effect` с «дата записи не сдвигается».

*Экран итога (`student-outcome.scode.test.ts`, `student-outcome-standing`).*

- И-1. Действий `abandon` нет ни в одном положении (`actionNames`); три итога — как прежде.
- И-2. `left` с `left_voluntarily` → `left: 'self'`; со `stopped_studying` → `'stopped'`; без признака — без поля.
- И-3. Представление (`student-outcome.view.test.ts` или снимки): тексты положения четырёх видов (§ 5.10).
- И-4 (T-DEBT-27). `StudentOutcomeStanding` для `requested` и `declined` — характеризация нынешнего ответа (экран для заявки недостижим: в составе и прогрессе заявок нет, `platform/domain/docs/stream.md:17`; итог режет UC — `NOT_COMPLETABLE`).

*Строка ухода (`study-status-lines.test.ts`).* С-1. `['stopped_studying']` → «🚪 Перестал учиться»; `['never_started', 'stopped_studying']` → «🚪 Не начинал».

*Снимки — превью бота.* Уходят 3 примера `studentRemoved`. Новые: `streamIdleTerm` — `running`, `enrolling`, `completed`; `lapseWarning` ×3, `lapseReported` ×3, `studentLapsed` ×2, `lapseRecorded` ×3 (§ 5.8); меняются `streamEdit` (новая кнопка), `studentOutcome` (`studying`, `enrolled`, `left`). Ревьюер читает diff `.snap` — только эти.

### Скрипты

- С-2 (`lapse-preview.test.ts`, временная копия фикстур). Учащийся с простоем ≥ `T − 4` — в таблице с датами; меньше — нет; ждущий итога, зачисленный, поток в наборе — нет; файлы данных после прогона — те же байты.
- С-3 (`lapse-rollback.test.ts`, временная копия). Без `--apply` — только отчёт, байты те же; с `--apply` и подтверждением — `platform → mentor` у таких записей, прочие записи и поля не тронуты, результат проходит прежнюю схему (копия из Д-15); отказ в подтверждении — без записи.

### e2e — `runners/bot/tests/e2e/streams-lapse.e2e.test.ts` (мир `streams-inactivity-e2e`, Андрей `f0f0…`, ментор Алексей 1004)

Уровень — путь человека сквозь сборку: правка потока → обход → событие → уведомление → переход; запись платформы → уход, дела, группа, окно отзывов.

- **Л-1. Срок потока (SC-11).** Алексей: карточка потока → «✏️ Изменить поток» → «✏️ Срок без занятий» → текст с «30 дн.»; «9d» → «Такой срок не подходит — …»; «10d» → «✅ Срок без занятий: 10 дн.» над «✏️ Изменить поток»; поток в домене — 10; снова «10d» → «Срок не изменился: 10 дн.». Ряды экрана срока — закрепить фактические (`rowsOf`).
- **Л-2. Цепочка до записи (SC-9).** Срок 10; часы — день 10, обход → Андрею ровно одно «Ты не занимаешься в потоке «JS Core — Поток 2» 10 дн.», ряды `[[▶️ К учёбе], [🚪 Покинуть учёбу]]` или фактические (`rowsOf`; spec — одним рядом); ментору — ничего; «▶️ К учёбе» → шаг занятия «▶️ Начать занятие»; «Назад». Карточка ментора «не занимается» — строка «📅 Предупреждение студенту было …». +2 дня, обход → Алексею одно «Андрей не занимается … 12 дн.; студенту было уведомление.» с «👤 Профиль». +2 дня, обход → Андрею «Ты перестал учиться в потоке …», Алексею «Записали «перестал учиться»: Андрей, …»; запись `abandoned`, `{platform, inactivity}`; «📋 Мои задачи» у обоих — «Ничего не ждёт»; Алексею — приглашение окна отзывов «ушёл» (перенос `mentoring.e2e.test.ts:176`–`:186`, ждать `waitUntil`, экран искать мимо приглашения); карточка студента — «🚪 Перестал учиться».
- **Л-3. Обрыв занятием.** Срок 10, предупреждение студенту; +1 день — Андрей начинает занятие; +2 дня, обход — ментору ничего; +4 — записи нет, запись учится.
- **Л-4. «🚪 Покинуть учёбу» из предупреждения.** → карточка потока → «🚪 Покинуть учёбу» → «Покинуть учёбу?» → «Да» → прощание; ментору — «покинул учёбу» (как сейчас).
- **Л-5. Экран итога без «Снять».** Алексей: студент → «🎯 Итог» — ряды без «⛔ Снять с учёбы» (`rowsOf`); у записанного платформой — «Студент перестал учиться: итог не нужен.». Добавляется в `mentoring.e2e.test.ts` вместо теста `:161`.
- **Л-6. Лежащая кнопка прежнего экрана.** Снимок беседы ментора на `studentOutcome` со ссылкой действия `abandon` и ожиданием подтверждения (`rewriteSnapshot`, приём Е-8 Ф4) → нажатие «⛔ Снять с учёбы» и «Да» прежнего подтверждения → ответ без сбоя (закрепить фактический: «Кнопка устарела.» / «Прежний экран не восстановлен…» / дефект беседы — **не сверено**, какой; `node_modules/dmg-ui/packages/chat-ui/src/conversation/conversation.types.ts:319`), запись учится, домен не вызван. Место — `stale-buttons.e2e.test.ts` или этот файл.

**Не проверяем повторно:** разбор срока — Д-1 (и Ф4 Д-1), экран — Э-3, e2e — одна неверная строка; правило цепочки по дням — Ar, e2e — один путь; права правки потока — `canEdit` (тесты политики потока, без изменений); адресаты по инициатору — Д-17; тексты уведомлений дословно — снимки; доставку «Нового дела» и закрытие дел по `abandoned` — Ф4 (`close-idle-tasks.er.test.ts:86`).

**Пересмотр тестов** (TST-08; урок ревью Ф1–Ф4 «что защищал → где покрыто»):

| Уходит | Что защищал | Где покрыто |
|---|---|---|
| `mark-abandoned.uc.test.ts` | переход по `by_mentor`/`inactivity`, `NOT_FOUND` чужой записи, право ментора/админа, одна запись из двух | поведение уходит (D-OS-23); переход `abandon` — Д-4, Д-12; «одна запись человека из двух» — Д-19 (две записи) |
| `student.ar.test.ts:261`–`:290` (`markAbandoned`) | `abandonDetails` и событие по причине; `NOT_STUDYING` из исхода | Д-4 (событие с `platform`), Д-10 |
| `student.ar.test.ts:2280`–`:2284` (`markAbandoned` закрывает занятие) | уход закрывает открытое занятие | строка таблицы меняется на `recordLapse` (Д-4) — не удаляется |
| `student.ar.test.ts:899`–`:913` (признак `removed_by_mentor`) | признак по причине | Д-13 |
| `student.policy.test.ts:60` | `canMarkAbandoned` | правило уходит |
| `abandonment-recipients.dqs.test.ts:28`–`:42` | студенту при снятии ментором | Д-17 (`platform`; прежний `mentor` — пусто) |
| `student-removed.ncode.test.ts` | поток от имени студента, причина → текст | Н-3 |
| `student-outcome.scode.test.ts` (`abandon`: доступность, подтверждение, `markAbandoned`, `NOT_STUDYING`, отказ права) | снятие с экрана итога | поведение уходит; «действия нет» — И-1; перечитывание по отказу — у итогов (прежние тесты) |
| `mentoring.e2e.test.ts:161`–`:186` | снятие с подтверждением; «ровно одно» студенту; окно «ушёл» рядом с «завершил» | поведение уходит; «ровно одно» и окно «ушёл» — Л-2 |
| `mentoring-world.test-kit.ts` — ответ `markAbandoned`, `withAbandonRefusal`-подобные | только для удалённых тестов | — |

Прочие тесты затронутых модулей — без удаления; удалённое сверх таблицы — строкой в сдаче.

## 8. Критерии приёмки фазы

Ожидаемые итоги «было» — прогоны на `70eeb8f58`.

1. `bun run check` — зелёный (гейт фазы `agent-gate`).
2. Тесты домена: цепочка по дням — срок, +2, +4 (Д-4); не короче 4 дней от предупреждения до записи при уменьшении срока (Д-5); сброс при увеличении (Д-6, Д-7); обрыв занятием (Д-8); «Оставить» не сдвигает (Д-9); нет момента начала — цепочки нет (Д-11); без двух предупреждений записи нет (Д-12). Критерий плана «молчание до момента правила в срок не идёт» **снят решением Нурболата 2026-12-15** (spec § 5): вместо него — «молчащий на выпуске дольше срока получает предупреждение на первом обходе, запись — не раньше чем через 4 дня» (Д-5) и строка проверки выпуска (§ 10).
3. Правка потока: `30d`, `4w`, `10d`, `90d` принимаются; `9d`, `91d`, `13w`, пусто — отказ, поток не меняется (Д-1, Д-3, Э-3, Л-1).
4. Уход `platform` и прежний `mentor` показываются «перестал учиться» (Д-13, С-1, И-2, Л-2).
5. `git grep -n -E "MarkAbandonedUcDef|canMarkAbandoned|markAbandoned|StudentRemovedNotificationDef|removed_by_mentor|REMOVE_AFTER_DAYS" -- platform frontend backend runners ':!*.snap' ':!runners/bot/tests/fixtures'` — пусто (было 63 строки — та же команда с `| wc -l`).
6. `LC_ALL=C.UTF-8 git grep -n -i -P "снят\p{L}* (с учёбы|ментором)|снять с учёбы|ты снят|снял тебя|снимает студента|снятие с учёбы" -- platform/ui/src platform/domain/src frontend runners/bot/src ':!*.snap'` — пусто (было 23).
7. `git grep -n "recordLapse" -- platform backend ':!*.test.ts'` — только `student.ar.ts` и `backend/stream/src/student/job/inactivity-sweep.job.ts` (человеческого входа в запись нет).
8. `bun test runners/bot/tests/e2e/streams-lapse.e2e.test.ts` — Л-1…Л-4, Л-6 зелёные; `mentoring.e2e.test.ts` (с Л-5), `streams-inactivity.e2e.test.ts`, `tasks.e2e.test.ts` — зелёные.
9. `bun run arch:check` — 0; правила фазы: MAN-04, MAN-06, MAN-08, MAN-12 (`abandon.from` и `rejects`), UI-03, UI-11, UI-36, TST-02, TST-08, TST-09, D-OS-20, D-OS-22, NM-01.
10. `bun run docs:check`, `bunx dmg-core docs --check`, `bun run docs:gen:check` — зелёные; документы § 9.
11. Скрипты: `DB_DIR=<копия data/fixtures вне data> bun run scripts/lapse-preview.ts` — таблица, код 0, файлы не изменены (С-2); `bun run scripts/lapse-rollback.ts` без `--apply` на копии — отчёт, файлы не изменены (С-3).
12. T-DEBT-27: фрагменты `stream-edit.scode` `editDescription caught: stay` и `student-outcome-standing.ts` (`requested`/`declined`) удалены из записи (Э-7, И-4); C-DEBT-112: пункт `student-outcome.screen.ts` удалён.

## 9. Документы

Места — тем же поиском, что в § 2. Цепочка срока и запись платформы живут в `platform/domain/docs/stream.md` § 6; остальные — ссылкой.

| Документ | Что |
|---|---|
| `platform/domain/docs/stream.md` | § 2 `:19` — признаки: «перестал учиться» вместо «снят ментором»; `:25` — уход: сам или записью платформы по сроку без занятий; «снят ментором» — только в прежних записях, показ — «перестал учиться»; `:86` — «уход и итог закрывают его»; § 6 `:70` — строку «студенту, которого снял ментор» заменить: сообщения записи платформы студенту и ментору, адресаты — `AbandonmentRecipientsDqs`; § 6 «Простой» — абзац «Срок без занятий»: поле потока (30, 10–90, правка — `editStream`, «со следующего обхода»), цепочка (срок → +2 → +2 от фактических предупреждений, сброс при увеличении, обрыв занятием, «Оставить» не двигает, без `idleSince` цепочки нет), запись — шаг обхода, инвариант `LAPSE_NOT_DUE`; «Снимать студента за простой ментор не будет» → «Учёбу ментор не заканчивает (D-OS-23)»; § 11 — новые файлы |
| `platform/domain/docs/peer-review.md:46` | «студент ушёл с учёбы» вместо «снят с учёбы» |
| `platform/ui/docs/streams.md` | `:60` — «Снятия с учёбы не будет» → как есть: запись платформы, уведомления цепочки (§ 6 концепции — четыре уведомления), экран срока в «✏️ Изменить поток» |
| `platform/ui/docs/mentoring.md` | `:11`, `:27` — без «снятие с учёбы»; `:33` — абзац «Снятие и ценности» → экран итога без «Снять» (D-OS-23), тексты положения по инициатору |
| `platform/ui/docs/learning.md:58` | строка «🚪 Снят ментором» — снята в Т3 Ф5 («🚪 Перестал учиться») |
| `docs/product/about/product.md:49` | `stream` — «мониторинг бездействия (дела простоя, срок потока и запись «перестал учиться», исключение из группы)» |
| `docs/product/about/voice.md:35` | из «Ещё нет в боте» убрать «состояния «перестал учиться»» |
| `docs/roadmap/debt/product.md`, D-DEBT-52 | «Суть»: убрать `student-removed.view.ts:14`, `study-status-lines.ts:84`, `student-outcome.screen.ts:125` (ушли в Т3 Ф5); остальное — Ф7 |
| `docs/roadmap/debt/code.md`, C-DEBT-112 | пункт `student-outcome.screen.ts` удалить |
| `docs/roadmap/debt/tests.md`, T-DEBT-27 | два фрагмента (§ 8 п. 12) удалить |
| `docs/decisions.md`, D-OS-23 | не затронуто: решение верно, реализация — концепции |
| комментарии кода (§ 2) | `student.policy.ts:62`–`:68`, `abandonment-recipients.dqs.ts:5`–`:13`, `student-left.notification.ts:26`–`:30`, `complete-student.uc.ts:15`, `inactivity-sweep.job.ts:5`–`:12` (оба), `outcome-availability.ts:5`–`:11`, `student-outcome.scode.ts:33`–`:46`, `mentoring-world.test-kit.ts:25`–`:30` |
| `docs/state/` | `bun run docs:gen` |
| `docs/guides/testing/release-check.md` | не в фазе: строки выпуска — задача «Строки к выпуску» (`tasks.md`), команды — § 10 |

## 10. Данные и доступ

**Данные** (data-keeper). Триггеры: новое значение словаря в записи студента; новые поля потока и записи; переход `abandon` пишет обход; уходит действие экрана, на котором лежат снимки бесед. Живые данные не читались; формат — по коду: `StudentState`, `StreamState` — `v.object` (лишние поля отбрасываются; `student.state.ts:187`, `stream.state.ts:36`), репозиторий разбирает файл целиком `v.parse(v.array(StudentArDef.state))` и первой записью переписывает весь файл (`backend/stream/src/infra/student.json-repo.ts:10`, `:75`, `:90`–`:92`).

**Спайк** (вопрос: прочитает ли прежний код запись платформы и новые поля; прогон — `/tmp/claude-1000/s/232645625252/scratchpad/spike5/spike.ts` над схемой `70eeb8f58`, код выброшен):

- `{who: 'platform', cause: 'inactivity'}` — `success: false`, «Expected ("self" | "mentor") but received "platform" @abandonDetails.who»;
- файл из двух записей, одна с `platform` — `success: false`: **прежний код не прочитает файл студентов целиком** — модуль потоков у прежней версии не работает;
- `{who: 'mentor', cause: 'inactivity'}` — `success: true` (обратная правка даёт читаемую запись);
- запись с `lapseWarnings` — `success: true`, поле отброшено.

| Поле | Было | Станет | Новый код читает старое | Старый код читает новое (откат) | Действие |
|---|---|---|---|---|---|
| поток: `idleTermDays` | нет | необязательное целое ≥ 1 | да: нет — 30 | да: отбрасывается; при первой записи потока прежним кодом теряется — после повторного подъёма срок 30 | Д-15 |
| студент: `lapseWarnings` | нет | `{studentAt, mentorAt?}` | да: нет — не предупреждён | да: отбрасывается (спайк); после повторного подъёма цепочка начнётся заново — предупреждения придут снова | Д-15 |
| студент: `abandonDetails.who` | `self` \| `mentor` | + `platform` | да; прежний `mentor` — «перестал учиться» | **нет** — файл не прочитается (спайк) | обратная правка `platform → mentor` до запуска прежнего кода (`scripts/lapse-rollback.ts`, § 5.12), иначе — вопрос 1 человеку |
| признак `removed_by_mentor` | вычисляется | `stopped_studying` | — (не хранится) | — | — |
| событие `abandoned.who` | `self` \| `mentor` | + `platform` | — | шина в процессе (`InProcOutbox`), хранимых событий нет (ревью Ф4, data-keeper); лог операций — история | — |
| снимки бесед на `studentOutcome` со ссылкой действия `abandon` и ожиданием его подтверждения (`data/conversations/`) | действие есть | действия нет | ответ — **не сверено** (Л-6 закрепляет) | — | Л-6 |
| ссылки на `studentOutcome`, карточку потока (`data/links/`) | есть | экраны и адреса прежние | да | — | — |
| кнопки лежащих «Ты снят…» | карточка потока | экран есть | открывает карточку потока | — | — |

- **Путь.** Скрипта миграции нет, лежащие записи не переписываются: прежние «снят ментором» остаются фактами, меняется показ (spec § 6). Поле срока у потоков не проставляется: нет — 30 (К-12).
- **Сколько и чьих.** `data/streams/streams.json`, `data/streams/students.json` (`runners/assembly/src/data-layout.ts:37`–`:38`), снимки бесед и ссылки — вне git (`docs/guides/ops/data.md`, «Каталоги»). Записи платформы появятся только у тех, кто дойдёт цепочку: первая — не раньше чем через 4 дня после выкатки у тех, кто на выкатке молчит не меньше срока. Сколько их — **не сверено** (живые данные; данные координатора на 2026-12-15 в плане § 5: 14 учащихся, молчат 25, 37 и 43 дня).
- **Обратимость.** Системный бэкап — шаг `deploy.sh` (`docs/guides/ops/release.md`, «Выкатка»). Откат ниже Т3: **до первой записи платформы** — обычный (теряются срок потоков, «Оставить» — Ф4, предупреждения о записи; отбрасываются, файлы читаются); **после** — бот остановлен → `bun run backup` → `bun run scripts/lapse-rollback.ts` (отчёт) → `--apply` с подтверждения Нурболата → checkout прежнего тега → `bun run data:audit` (код 0) → запуск. На прежнем коде такие записи покажутся «Снят ментором», «Ты снят…» повторно не придёт (событий нет). Безвозвратного нет: бэкап до правки.
- **Идущее (решение Нурболата 2026-12-15).** Срок — от последнего занятия: кто на день выкатки молчит не меньше 30 дней, получит предупреждение на первом обходе (19:00 UTC), запись — не раньше чем через 4 дня; не меньше 26 — запись тоже в первые дни. До выкатки (строка проверки выпуска, задача «Строки к выпуску») — список с прода, только чтение, с разрешения Нурболата: `DB_DIR=/srv/open-school/data bun run scripts/lapse-preview.ts --at <момент выкатки>` (учащиеся с `days ≥ срок − 4`, даты предупреждения и записи). Вопрос Нурболату по каждому — с рычагами, которые есть: а) по правилу; б) ментор или школа пишет человеку до выкатки; в) после выкатки, до первого обхода, — свой срок потока (до 90; для всего потока); г) после записи — возврат ментором одним действием (карточка студента). Совет к выкатке — после 19:00 UTC: до первого обхода сутки на «в».
- **Тест.** «Старая запись → разбор» и «новая → прежняя схема» — Д-15; обратная правка — С-3.

**Доступ** (security-auditor). Триггеры: новый вызывающий перехода `abandon` (система), уход операции человека, ввод человека (срок потока), новые сведения в чтении (`lapse`), скрипты с живыми данными.

| Что открыто | Сценарий злоупотребления | Чем грозит | Вероятность | Чем закрыто |
|---|---|---|---|---|
| запись «перестал учиться» | человек (ментор, админ, бот, CLI) заканчивает чужую учёбу | учёбу заканчивает не студент и не правило | низкая | UC нет: `markAbandoned` и `canMarkAbandoned` уходят (крит. 5); `recordLapse` зовёт только обход (крит. 7); агрегат отказывает без двух предупреждений `LAPSE_NOT_DUE` (Д-12) — и ошибка в Job не запишет раньше срока |
| срок потока | ментор ставит 10 дней, чтобы быстрее «вычистить» поток | записи у молчащих | низкая | граница 10 и шаги цепочки: от предупреждения до записи ≥ 4 дня у каждого (Д-5); правят те же, кто правит поток (`canEdit`, без изменений — свой круг прав для одного поля лишний, spec § 6); след — `editStream` в логе операций |
| ввод срока | `99999d`, `-5d`, длинная строка, мусор | поток без записи или вечный | низкая | `StreamIdleTermVo` в схеме UC (≤ 3 цифр, 10–90, якорная регулярка без возврата) — отказ до записи (Д-3); экран — та же схема (Э-3) |
| `getStudentIdle.lapse` | посторонний читает даты записи | — | низкая | `canSeeIdle` — сам студент или ментор потока (Ф4 Д-11); даты — о самом студенте, данные открыты по умолчанию (`docs/product/about/values.md`) |
| уведомления | чужое сообщение | — | низкая | получатели — payload события или системные запросы (`listAbandonmentRecipients`, `listStreamMentors`, `callers: ['system']`); чтения — от имени получателя |
| `lapse-preview.ts` | вывод личных данных в общий канал | утечка имён и дней | низкая | только чтение; шапка — «вывод только координатору, в общие каналы не вставлять» (как `bunx dmg-core call`, `docs/guides/ops/data.md`) |
| `lapse-rollback.ts` | запуск на живых данных без нужды | `platform → mentor` в живых записях | низкая | предпросмотр по умолчанию, `--apply` + подтверждение в терминале; шапка — бот остановлен, бэкап, подтверждение Нурболата; правка мимо операции — в лог операций не попадает, отчёт скрипта хранит координатор |

След: правка срока — `editStream` в логе операций; запись платформы и предупреждения — прогон Job обхода в том же логе.

## 11. Не покрыто платформой

- **Ссылка уведомления не открывает подтверждение действия экрана**: у действия уведомления нет `confirm` (`node_modules/dmg-ui/packages/core/src/manifest/notification-def.types.ts:91`–`:97`), ссылка ведёт на экран, не на его действие. «🚪 Покинуть учёбу» в предупреждении — ссылка на карточку потока, где та же кнопка с тем же подтверждением (на касание дальше, чем spec SC-9 «переход на подтверждение»). Обход; кандидат заявки `dmg-ui` — координатору («ссылка уведомления на действие экрана с подтверждением»).
- **Шаг поля после неверного срока** — экран `streamIdleTerm` повторит C-DEBT-117 (только «❌ Отмена» после отказа): тот же канал `dmg-ui` 0.44.0. Новой записи долга нет — дописать место в C-DEBT-117 (`stream-idle-term.screen.ts`).
- **Строка о группе** — не платформа, а проект: членство в группе студентов в домене не хранится (`platform/domain/docs/school.md` § 1), «уйдёт ли из группы» — системное чтение. Строки нет (§ 5.8); кандидат — «членство в группе студентов в домене».

## 12. Комнаты

**Предложение — две комнаты Opus по очереди, граница — контракт § 5.1–5.6 и § 5.12; гейт зелёный на границе.**

- **Комната А — домен, прикладной слой, уход старого, скрипты:** § 5.1–5.6, § 5.12; Д-1…Д-19, П-1, С-2, С-3; уход `markAbandoned` (домен, `backend`, регистрации), `canMarkAbandoned`, `StudentRemovedNotificationDef` (Def, код, представление, тест, 3 снимка, регистрации — получатели меняются, прежний код стал бы ложью), действие `abandon` экрана итога (Def, код, доступность, тест-кит, тесты, тест `mentoring.e2e.test.ts:161`; Л-5 — в Б), переименование признака `stopped_studying` во всех местах вместе со строкой «🚪 Перестал учиться» (`study-status-lines.ts`, С-1 — иначе фронт не соберётся); документы домена (`stream.md`, `peer-review.md`) и комментарии кода домена (§ 9). Сдача — § 14, «Часть А».
- **Комната Б — новый UI и e2e:** § 5.7–5.11, Э-*, Н-*, З-*, И-*, Л-* (файл `streams-lapse.e2e.test.ts` новый), снимки, документы UI и продукта § 9, D-DEBT-52, C-DEBT-112, T-DEBT-27. Начинает с «Части А» сдачи, spec не читает.
- **Граница по гейту** (урок Ф4: UI-11 краснел на границе): `editStream` и `getStudentIdle` — UC с экранами уже сейчас (`stream-edit.screen.ts:73`, вклады и экран срока Ф4) — UI-11 смотрит UC, а не поле (`node_modules/dmg-ui/docs/reference/rules.md:39`); новых UC нет; события `lapseWarning`, `lapseReported` без уведомлений в А — MAN-06 требует издателя, не подписчика (`node_modules/dmg-core/docs/reference/rules.md:124`) — **не сверено прогоном**: комната А гоняет гейт и при красном — эскалация менеджеру, обходов (`visible: false` и т. п.) не делает.
- Между комнатами у записи платформы нет сообщений и экран итога говорит «снять с учёбы можно» — только в ветке, выпуска между ними нет.
- **Одна комната** — если менеджер ценит сквозной Л-2 выше контекста (Ф4 — две, Ф2 — одна); ритм тот же.
- Ревью — отдельной комнатой после Б (reviewer, security-auditor — запись платформы и ввод срока; data-keeper — спайк и скрипты; voice — тексты § 5.7–5.10).

## 13. Риски, решения, вопросы, вердикты

### Риски

- **Порядок реакций** (`node_modules/dmg-core/docs/guides/event-reaction.md`, «Порядок реакций»). Запись платформы: дела простоя закрывают реакции на `abandoned`; карточка, открытая до их прихода, читает запись (`getStudentIdle` → `idle: false`) — «дела нет». Сообщения студенту и ментору, исключение из группы и окно отзывов — независимые реакции: порядок прихода не гарантирован (Л-2 ждёт `waitUntil`).
- **Два сообщения ментору на запись** — «Записали «перестал учиться»» и приглашение окна отзывов «ушёл», чей текст говорит «Твой подопечный … покинул обучение» (`frontend/peer-review/chat/src/shared/stream-fate-profile.ts:54`), студенту — «Ты покинул обучение…» (`:58`): для записи платформы это неправда. Было так и у «снят ментором». Ф6 заменяет приглашение ментору делом, слова судьбы — Ф6/Ф7 (вопрос менеджеру 3).
- **Сообщения в полночь школы.** Обход — 19:00 UTC (00:00 школы): предупреждения и запись приходят ночью, как дела Ф4. Не меняем (бриф Ф4 § 13).
- **Несколько сообщений одним обходом** у того, кто на выкатке молчит дольше срока без прежних отметок: «Новое дело» (5-й, 7-й день — Ф4) и предупреждение о записи. Редко: прежний обход уже ставил отметки (план § 5).
- **Даты на карточке ментора — прогноз**: бот стоял — обход сдвинется, даты тоже; дата — по ближайшему обходу, а не обещание часа.
- **Откат после первой записи** ломает чтение файла студентов прежним кодом без обратной правки (спайк) — § 10, вопрос 1.
- **Шаг поля экрана срока** — C-DEBT-117 (§ 11).

### Решено без человека

| Вопрос | Выбранное | Как переиграть |
|---|---|---|
| системная запись — UC `callers: ['system']` или шаг обхода (tech-lead, security-auditor, architect) | шаг обхода, инвариант в Ar `LAPSE_NOT_DUE`: входа для человека нет вовсе, Job зовёт UC только чужих модулей (`node_modules/dmg-core/docs/guides/job.md:18`) | дёшево: системный UC поверх `recordLapse` |
| где предупреждения о записи (data-keeper) | отдельное поле `lapseWarnings`, не виды `notices`: прежний код его отбрасывает | дёшево |
| шаг «через 2 дня» (tech-lead) | полные 2 суток от фактического предупреждения (`floor`), как `inactiveDays`; зона не нужна | дёшево: правило |
| увеличили срок — сброс (tech-lead) | обход снимает `lapseWarnings` тихо, если простой меньше нового срока; сообщения об отмене нет | дёшево |
| нет `idleSince` (tech-lead, data-keeper) | цепочки нет; пороги 5/7 — как сейчас | дёшево |
| границы в состоянии потока (data-keeper) | хранится целое ≥ 1, 10–90 — у входа | дёшево |
| срок у завершённого потока (tech-lead) | `IDLE_TERM_CLOSED`, как замок слова; у правки описания завершённого — как сейчас | дёшево |
| адресаты ухода (tech-lead UI) | поле адресата — по сообщению (`mentorId`, `userId`, `lapseMentorId`), одно правило DQS | средне: два UC |
| признак `removed_by_mentor` (architect, voice) | `stopped_studying` — граф говорит правду; признак не хранится | дёшево |
| `abandon.from` (tech-lead) | `['active']` — запись платформы только у учащегося | дёшево |
| строка о группе в «Ты перестал учиться…» (ux, voice, product) | нет строки: домен не знает членства, строка солгала бы тому, кто не вступал или остаётся по другому основанию; дверь назад сказана | дёшево: текст и чтение, когда домен узнает членство |
| «🚪 Покинуть учёбу» в предупреждении (ux) | ссылка на карточку потока с тем же подтверждением (§ 11) | дёшево после заявки `dmg-ui` |
| даты на карточке ментора — по чьей зоне (ux) | по зоне человека, как «напомню …» Ф4 | дёшево |
| текст строки после предупреждения (voice) | «📅 Предупреждение студенту было {дата}; если учёба так и будет стоять, {дата} — запишем «перестал учиться»» | дёшево |
| экран итога — тексты положения в Ф5, а не в Ф7 (product, voice) | в Ф5: «снять с учёбы можно» стало бы ложью без кнопки | — |
| `NOT_STUDYING` — подпись (voice) | «Студент уже не учится в потоке.» — общий отказ трёх действий | дёшево |
| список молчащих — скрипт (data-keeper) | `lapse-preview.ts` по правилу агрегата, а не ручной разбор JSON | дёшево |

### Вопросы

*Человеку (через координатора; затронут откат и живые данные):*

1. **Как откатить выпуск, если после первой записи «перестал учиться» что-то пойдёт не так.** Первая такая запись появится через 4 дня после выкатки у тех, кто уже молчит дольше 30 дней. Прежняя версия бота такую запись не понимает: модуль потоков у неё не прочитает файл студентов целиком — учёба, потоки, карточки не откроются ни у кого.
   - **A (рекомендую): заготовить скрипт обратной правки.** Скрипт заменяет в этих записях «записала платформа» на «снял ментор» — это прежняя версия понимает; другие поля не трогает. Сначала показывает, сколько и каких записей, применяет только с твоего подтверждения, после бэкапа и с остановленным ботом. На прежней версии эти люди покажутся «Снят ментором» — для аварии приемлемо. Цена: один скрипт и тест в этой фазе; живые данные трогаются только при откате и только с твоего «да».
   - **B: выпустить совместимую прежнюю версию до Т3.** Маленький выпуск, который только учится читать «записала платформа»; откат тогда — на него, правка данных не нужна. Цена: лишний выпуск и выкатка сейчас.
   - **C: ничего не готовить.** Откат после первой записи — только восстановлением из бэкапа до выкатки: всё, что люди сделали после выкатки (шаги, заявки, итоги), пропадёт.

   **Ответ человека (Нурболат, 2026-12-16, herald): A** — spec § 5.

*Менеджеру и координатору:*

1. **Уточнения плана** (§ 3 «Устройство», § 4 Ф5, § 6): системная запись — шаг обхода без UC (вместо «`callers: ['system']`»), инвариант `LAPSE_NOT_DUE`; поле `lapseWarnings`; события `lapseWarning`, `lapseReported`; `abandon.from: ['active']`; признак `stopped_studying`; четыре уведомления (`studentRemoved` → `studentLapsed`, + `lapseWarning`, `lapseReported`, `lapseRecorded`), экран `streamIdleTerm`; два скрипта; критерий Ф5 «молчание до момента правила в срок не идёт» — снят решением 2026-12-15, заменён § 8 п. 2; контракт «чтения вкладов» — `getStudentIdle` += `lapse`.
2. **Комнаты** — две или одна (§ 12).
3. **Слова судьбы в отзывах** («Ты покинул обучение» записанному платформой, «Твой подопечный … покинул обучение») — в бриф Ф6 (дела-отзывы) или Ф7 (поиск «уход по инициатору»).
4. **Строки к выпуску** (`tasks.md`): команда списка молчащих и рычаги решения (§ 10, «Идущее»), совет выкатывать после 19:00 UTC, порядок отката с `lapse-rollback.ts` (по ответу на вопрос 1) — в CHANGELOG «Migration».
5. **Заявка `dmg-ui`** — ссылка уведомления на действие экрана с подтверждением (§ 11): кандидат.

### Вердикты

- **tech-lead домена и прикладного слоя:** согласен — цепочка — продолжение одного правила простоя (`dueNotices`, факты `StudentIdleFacts` + срок), шаги от фактических предупреждений, инвариант записи в Ar; нового UC нет, `markAbandoned` уходит целиком; контракты `editStream`, `getStudentIdle`, адресатов названы. Замечание — уточнения плана (вопрос менеджеру 1).
- **tech-lead UI:** согласен — экран срока по образцу экрана «Оставить», кнопка на правке потока с доступностью как у слова, четыре уведомления по образцам `studentKept` и `programFinished`, вклад — одна строка и «что будет», экран итога без действия. Замечание — «🚪 Покинуть учёбу» ссылкой на карточку (§ 11), шаг поля — C-DEBT-117.
- **test-designer (домен и UI):** согласен — каждый критерий плана, уточнённый решением 2026-12-15, закреплён случаем (§ 8 со ссылками); уровни по пирамиде, e2e — один путь цепочки и правки; удалённое — таблицей «что защищал → где покрыто»; ряды — `rowsOf` (Л-1, Л-2, Л-5); двойная точка — шаблоны без точки после даты (§ 5.7, § 5.9).
- **data-keeper:** согласен — лежащие записи не переписываются, поля необязательные, прежняя схема их отбрасывает (спайк); `platform` ломает чтение прежним кодом — откат после первой записи только с обратной правкой, это вопрос 1 человеку; список молчащих — скрипт только чтения по правилу агрегата. Замечание — ответ лежащей кнопки `abandon` не сверен (Л-6).
- **security-auditor:** согласен — человеческого входа в запись «перестал учиться» нет (UC и правило уходят, `recordLapse` — только обход, крит. 7), агрегат не записывает без двух предупреждений; срок ограничен схемой UC и шагами цепочки; правят срок те же, кто правит поток; скрипты — предпросмотр и подтверждение.
- **architect:** согласен — новых связей модулей нет; события своего агрегата (MAN-08); последствия ухода — прежние реакции на `abandoned`, инициатор им не важен; час обхода — одно знание для расписания и прогноза. Замечание — плану § 3 и § 6 (вопрос менеджеру 1).
- **product (основатель):** согласен — Тимур US-2, US-6, Марина US-1, US-5 закрыты цепочкой с дверью назад; «перестал учиться» вместо «снят» и для прежних записей; ментору — даты, а не кнопка. Замечание — молчащие на выпуске: список и рычаги решения — до выкатки (§ 10), без этого К-12 не закрыт; строка о группе снята честно (§ 13).
- **ux:** замечание — «🚪 Покинуть учёбу» в предупреждении на касание дальше spec (§ 11, заявка); шаг поля после неверного срока — C-DEBT-117; в остальном путь SC-9, SC-11 сохранён, «⬅️ Назад» без правки есть, ряды закрепляются фактом (Л-1, Л-2).
- **voice (Асель):** согласен — тексты § 5.7–5.10 — из spec после голоса; новые — строка «📅 … было …» и «Учёба в потоке закончилась: итог не нужен.», подпись `NOT_STUDYING`, текст без дней у `lapseRecorded` — проверить на ревью; даты не стоят перед точкой; строки о группе нет — лучше, чем неправда.

**Ответы менеджера (2026-12-16):**
- Уточнения плана — внесены: § 3 «Обход бездействия» и «Уходит» (запись шагом обхода без UC, `LAPSE_NOT_DUE`, поле, события, уведомления, признак, скрипты), критерий Ф5 (снятый критерий заменён по § 8 п. 2), § 6 (строка системной записи).
- Комнаты — две Opus по очереди (А — домен, прикладной слой, уход старого, переименование признака, скрипты; Б — новый UI, e2e, документы UI). Если гейт на границе красный только по правилам границы — как в Ф4: `wip`-коммит, комната Б на том же дереве, итог одним коммитом; обходов не ставить.
- Вопрос 1 (откат после первой записи) — передан координатору Нурболату; до ответа — A: скрипт обратной правки заготовлен, запускается только при откате и только с «да» Нурболата (протокол опасной задачи AGENTS.md); комната его не запускает на живых данных — только тесты на копиях в памяти.
- «Ты покинул обучение» / «Твой подопечный … покинул обучение» записанному платформой (`stream-fate-profile.ts:54`, `:58`) — в Ф6 (тексты окон отзывов), задача в tasks.md.
- Строки к выпуску и порядок отката — в задачу выпуска tasks.md (CHANGELOG «Migration»).
- Кандидаты в журнал: ссылка уведомления на действие экрана с подтверждением (`dmg-ui`); членство в группе в домене (строка «из группы студентов мы тебя вывели»).

## 14. Сдача


### Комната А — домен, прикладной слой, уход старого, скрипты

**Статус:** готово. Гейт фазы `agent-gate` — зелёный (код 0, 37 с; `test` — 36.6 с): `docs:check`, `docs:links`, `docs:gen:check`, `lint`, `tslint`, `arch:check`, `gen:e2e`, `test` — ok. Граница § 12 по гейту не красная: `arch:check` — 0 нарушений (UI-11 молчит — новых UC нет; MAN-06 к событиям `lapseWarning`, `lapseReported` без подписчиков претензий не имеет). Подсказка гейта — затронут формат хранения (`stream.state.ts`, `student.state.ts`): взгляд data-keeper — Д-15 и спайк § 10.

**Сделано (по § 5.1–5.6, § 5.12):**
- срок потока: `DEFAULT_IDLE_TERM_DAYS`, `STREAM_IDLE_TERM`, `StreamIdleTermVo` (`study-term.ts`, открыты в `contract.ts`); поле `StreamState.idleTermDays` (целое ≥ 1, необязательное); `StreamAr.idleTermDays()`, `isIdleTermEditable()`; `StreamView.idleTermDays` — обязательное, действующее; правка — группа поля в `StreamEditChange`, сравнение с действующим сроком (`fieldValue`), замок `IDLE_TERM_CLOSED` (новая ошибка); `editStream` — вход `idleTerm`, `backend` переводит строку в дни (недостижимое — `INPUT_VALIDATION`);
- запись студента: `AbandonDetailsVo.who` += `platform`; поле `lapseWarnings` (`LapseWarningsVo`), не в виде записи; `InactivityFacts.idleTermDays` (`StudentIdleFacts` — из потока, потока нет — 30); `REMOVE_AFTER_DAYS` → `REPORT_AFTER_DAYS`, `LAPSE_STEP_DAYS`, `INACTIVITY_SWEEP_AT` (его берут расписание Job и прогноз); `IdleState.lapse`, тип `LapseOutlook`; признак `removed_by_mentor` → `stopped_studying`;
- цепочка в `StudentAr`: `dueNotices` отвечает и шагом цепочки (`lapseStep`: `student` | `mentor` | `reset`), `noticeInactivity` ставит/снимает `lapseWarnings` и публикует `lapseWarning`, `lapseReported`; `lapseDue`, `recordLapse` (сначала `lapseDue`, иначе `LAPSE_NOT_DUE`; затем `transition('abandon')` с `{platform, inactivity}`), `lapseOutlook` (часть `idleState`); `abandon.from: ['active']`, `rejects.enrolled: NOT_STUDYING`; сброс — `hasIdleChain`/`clearIdle` учитывают `lapseWarnings` (те же семь мест);
- события `lapseWarning`, `lapseReported`; подпись `abandoned` — «Студент ушёл с учёбы»; `NOT_STUDYING` — «Студент уже не учится в потоке.»; `LAPSE_NOT_DUE`;
- обход: `lapseDue` → `recordLapse`, иначе `needsInactivityNotice` → `noticeInactivity`; `emits` += `lapseWarning`, `lapseReported`, `abandoned`; расписание — `...INACTIVITY_SWEEP_AT`;
- чтения: `getStudentIdle` += `lapse {warnAt, warned, recordAt}`; `AbandonmentRecipientsDqs` — `self+voluntary` → `[{mentorId}]`, `platform+inactivity` → `[{userId}, {lapseMentorId}]`, прочее (в том числе прежний `mentor`) — `[]`; выход `listAbandonmentRecipients` += `lapseMentorId`;
- уход старого: `MarkAbandonedUcDef` (домен, `backend`, тест, регистрации `stream.module.ts` обоих слоёв, `contract.ts`), `canMarkAbandoned`, `StudentAr.markAbandoned`; `StudentRemovedNotificationDef` — Def, код, представление, тест, регистрации (`streams.ui-module.ts`, `platform/ui/src/index.ts`, `streams-codes.ts`, `streams-chat.views.ts`, бот, превью), 3 снимка; действие `abandon` экрана итога — Def (`catches` без `NOT_STUDYING`: `completeStudent` его не бросает), код, доступность (`OutcomeAvailability.of(access)` — одна группа, тип `OutcomeAction` ушёл), тест-кит `mentoring-world` (`withAbandonRefusal`, ответ `markAbandoned`), тесты, e2e `mentoring.e2e.test.ts` «снятие»;
- переименование признака везде: `study-status-lines.ts` — «🚪 Перестал учиться» (С-1), словари признаков `study-progress.screen.ts`, `student-card.screen.ts`, пример `mentorLeft`;
- скрипты: `scripts/lapse-preview.ts` (класс `LapsePreview`: `rows(at)`, `render`, `run`; только чтение репозиториями `be-stream`, `be-user`; факты — `StudentIdleFacts`, прогноз — `StudentAr.lapseOutlook`; `--at <ISO>`), `scripts/lapse-rollback.ts` (класс `LapseRollback`: отчёт по умолчанию, `--apply` + «да» в терминале, правка только `who` через `JsonFile`; отказ — код 1), общие `scripts/lapse.types.ts`, тест-кит `scripts/lapse-data.test-kit.ts` (свежий мир во временном каталоге ОС, `data/` не трогается);
- документы: `platform/domain/docs/stream.md` (§ 2 признаки и уход, § 6 сообщения и абзац «Срок без занятий», § 8, таблица `standing`, § 11), `platform/domain/docs/peer-review.md:46`; комментарии кода домена § 9 (`student.policy.ts`, `abandonment-recipients.dqs.ts`, `complete-student.uc.ts`, `inactivity-sweep.job.ts` обоих слоёв, `study-outcome.types.ts`); `docs/state/` — `docs:gen` (28 файлов, ушли `markAbandoned.md`, `studentRemoved.md`).

**Отступления (с причиной):**
- `recordLapse` у не учащегося отказывает `LAPSE_NOT_DUE`, а не `NOT_STUDYING`: по брифу сначала `lapseDue` (Д-10 допускает оба); `rejects` перехода объявлены (MAN-12).
- `outcomeSigns` по причине, а не по инициатору: `inactivity`/`by_mentor` → `stopped_studying` — для всех допустимых пар тот же ответ, что в Д-13; правка — одна строка.
- Тихий сброс предупреждений — не только при идущем простое (`days < T` и поле есть): обход видит только «зачислен | учится», а живое поле при меньшем простое — всегда недействительно.
- `StudentIdleFacts` открыт в `contract.ts` (с «Кто/Зачем»): скрипты видят домен только через контракт (ARC-04, `rules.md` проекта), а прогноз без фактов обхода — второе правило.
- Критерий § 8 п. 11 — на свежем мире во временном каталоге (`seedWorldFixtures` в `scratchpad`), а не на копии `data/fixtures`: менеджер запретил читать `data/`. Запуск: `DB_DIR=<scratchpad>/f5a-data/data bun run scripts/lapse-preview.ts --at 2027-01-15T12:00:00Z` — таблица (1 строка: Андрей, 129 дн.), код 0; `bun run scripts/lapse-rollback.ts` — «Записей платформы: 0», код 0; `sha256` всех файлов до и после — совпали.
- D-DEBT-52 «Суть» (по § 12 — комната Б) поправил я: удаление `student-removed.view.ts` ломало `docs:links`; три места Ф5 из «Сути» убраны, добавлена фраза «Ушли в Т3 Ф5: …».
- Описания Def, которые называли ушедшее действие, переписаны вместе с ним: экран итога (описание, `hint`, примеры), сторис `setStudentOutcome`, модуль `mentoring`, действие `result` прогресса (`study-progress.screen.ts:282`). Тексты положения в представлении (`student-outcome.view.ts:10`–`:11`), JSDoc экрана со ссылкой на закрытый долг (C-DEBT-112) и данные `left?` — не трогал (комната Б).
- `StreamView.idleTermDays` обязательное — в 7 фикстурах вида потока (`courses-invites`, `learning-world`, `mentoring-world`, `streams-world`, `peer-review-campaigns`, `get-request-questionnaire.uc.test.ts`, `profile-achievements.test.ts`) дописано `idleTermDays: 30`, иначе `tsc` красный.
- В тронутых строках убраны имена `_`: `stateView` (`student.ar.ts`) и `change()` (`edit-stream.uc.ts`) — остаток деструктуризации без переименования (biome не возражает).
- `student.policy.test.ts`: `describe.each` с одной строкой `canComplete` стал `describe`.
- Снимок превью: `--update-snapshots` переставил весь файл; diff собран заново из прежнего файла — 3 удаления `studentRemoved`, 4 изменения (`studentOutcome` `studying`, `enrolled`, `noName` без «⛔ Снять с учёбы»; `studyProgress mentorLeft` — «🚪 Перестал учиться»).

**Проверки:**
- Гейт фазы — выше (повтор после скриптов и сдачи: код 0, 37 с, `test` — 37.2 с). Шаги: `study-term`, `stream.ar`, `edit-stream.uc`, `student.state`, `stream.state`, `student.ar`, `student-idle-facts`, `abandonment-recipients.dqs`, `list-abandonment-recipients.uc`, `get-student-idle.uc`, `inactivity-sweep.job`, `study-status-lines`, `lapse-preview`, `lapse-rollback` — красные до кода (по одному: срок → поток → правка → данные → цепочка → факты → адресаты → чтение → обход → строка → скрипты), затем зелёные. `stream.state` Д-15 и `student-idle-facts` дописаны сразу после кода поля (поле понадобилось Д-2) — красный прогон у них не снят.
- `bun test` целиком — 6162 pass до скриптов; `tsc --noEmit`, `bunx biome check .` — чисто; `bun run docs:check`, `bun run docs:links` — код 0; `bun run arch:check` — 0.
- Критерий § 8 п. 5 — 0 строк; п. 7 — код: только `student.ar.ts` и `backend/stream/src/student/job/inactivity-sweep.job.ts` (плюс комментарии и `stream.md`); п. 6 — 3 строки, все вне А: `student-outcome.view.ts:10` (Б, § 5.10), `study-hub.screen.ts:100` (Б, вне списка брифа — ниже), `profile-mentoring.screen.ts:54` (оставлено, Ф7).
- Места правки по признаку: три поиска § 2 повторены после правок (команды § 2); оставшееся — списком «Оставлено комнате Б» и «оставлены» § 2.

**Мутации** (`work/works/2026-12-13-tasks-mentor/mutations.md`): `--base a012d17ae` по изменённым строкам домена и прикладного слоя (`student.ar.ts`, `stream.ar.ts`, `study-term.ts`, `student-idle-facts.ts`, `abandonment-recipients.dqs.ts`, `edit-stream.uc.ts`, `inactivity-sweep.job.ts`) — 85, убито 80, выжило 0, отсеяно 5; `stream-edit-change.ts` (`--tests stream.ar.test.ts`, `edit-stream.uc.test.ts`) — 2/2. Новые скрипты (`--all`): 39, выжило 16 → закрыто тестами 10 по делу (граница `срок − 4`, граница «первый обход», имя без профиля, `render` целиком, сообщение «файла нет»); повтор — 39, выжило 6, все шум:

| Место | Мутант | По делу или шум |
|---|---|---|
| `lapse-preview.ts:66`, `lapse-rollback.ts:66` | текст ошибки → `''` | шум: тест держит факт сообщения и код, не слова |
| `lapse-preview.ts:156`, `lapse-rollback.ts:108` | `'data'` → `''` | шум: точка входа `import.meta.main`, тест на `data/` запрещён |
| `lapse-rollback.ts:77` | «Ничего не записано.» → `''`, вызов убран | шум: отказ держат код 1 и неизменные байты |

**Удалённые тесты:**

| Что | Что защищал | Где покрыто |
|---|---|---|
| `backend/stream/src/student/uc/mark-abandoned.uc.test.ts` (4) | переход и событие по `by_mentor`; `STUDENT_NOT_FOUND`/`STREAM_NOT_FOUND`; чужой ментор — `ACCESS_DENIED`; одна запись из двух у человека | поведение ушло (D-OS-23); переход `abandon` и событие — Д-4, Д-12; «одна запись из двух» — Д-19 (две записи, срок своего потока); прав нет — входа для человека нет (крит. 5, 7) |
| `student.ar.test.ts` — describe `StudentAr.markAbandoned` (3) | `abandonDetails` и событие по причине; `NOT_STUDYING` из исхода | Д-4 (событие `platform`), Д-10, Д-12 |
| `student.ar.test.ts` — строка `markAbandoned(by_mentor)` таблицы «исход закрывает занятие» | уход закрывает открытое занятие | Д-4 «запись закрывает открытое занятие» (через `recordLapse`; таймер за 34 дня истёк — по таймеру, `record_closed` для записи платформы недостижим); `drop` и `complete` в таблице остались |
| `student.ar.test.ts` — «уход: не начал сочетается с причиной» | признак по причине, «не начал» + причина | Д-13 (`test.each` четыре пары + «не начинал» с `self` и `platform`) |
| `student.policy.test.ts` — строка `canMarkAbandoned` (4) | права снятия | правило ушло (Д-16) |
| `abandonment-recipients.dqs.test.ts` — `mentor + inactivity`, `mentor + by_mentor` → студенту (2) | сообщение студенту о снятии | поведение сменилось: прежний `mentor` → `[]` (Д-17), студенту — по `platform` (Д-17, П-1) |
| `frontend/streams/logic/src/manage-stream/student-removed.ncode.test.ts` (3) | поток от имени студента; причина → текст; ссылка на карточку потока | уведомление ушло; `studentLapsed` — Н-3 (комната Б) |
| `student-outcome.scode.test.ts` — «снятие с учёбы» (1), `NOT_STUDYING` перечитывание (1), «отказ политики при снятии» (1), строки `abandon` в «подтверждение», «по человеку», «к следующему студенту» (3), проверка «снятие доступно» у зачисленного | снятие с экрана итога | поведение ушло; подтверждение, переходы «по человеку» и «к следующему», отказ политики, перечитывание отказа домена — те же тесты на итогах (`advanced`, `NOT_COMPLETABLE`); «действия нет» — И-1 (комната Б) |
| `runners/bot/tests/e2e/mentoring.e2e.test.ts` — «снятие: подтверждение…» | снятие с подтверждением; «ровно одно» студенту; окно «ушёл» рядом с «завершил» | поведение ушло; «ровно одно» и окно «ушёл» — Л-2 (комната Б) |
| снимки `studentRemoved` `removed`, `otherStream`, `byMentor` | тексты «Ты снят…», «Ментор снял тебя…» | уведомление ушло; `studentLapsed` — снимки Б |

Тест-кит `mentoring-world`: `withAbandonRefusal` и ответ `markAbandoned` служили только удалённым тестам. Аудит тестов (`scripts/test-audit/`) — за менеджером (лист команд).

**Оставлено комнате Б (точно):**
1. § 5.7: экран `streamIdleTerm` (Def, сторис `viewStream`, код, представление, примеры `running`, `enrolling`, `completed`), кнопка «✏️ Срок без занятий» на `streamEdit` (`stream-edit.screen.ts`, `stream-edit.scode.ts` + тест, примеры); Э-1…Э-7 (T-DEBT-27 фрагмент `stream-edit.scode`); место в C-DEBT-117.
2. § 5.8: уведомления `lapseWarning`, `lapseReported`, `studentLapsed`, `lapseRecorded` — Def, код, представления, тесты Н-1…Н-4, примеры превью, регистрации (модуль UI, `index.ts`, `streams-codes.ts`, `streams-chat.views.ts`, `open-school-bot.ui-app.ts`, превью). Сейчас в ветке у записи платформы сообщений нет, события цепочки без подписчиков.
3. § 5.9: строка «📅 …» и «что будет» у «Оставить» во вкладе `studentIdleTask` (З-1, З-2).
4. § 5.10: данные `left?: 'self' | 'stopped'` (`StudentOutcomeStanding`), тексты положения (`student-outcome.view.ts:10`–`:11`), JSDoc экрана (C-DEBT-112), И-1…И-4 (T-DEBT-27 фрагмент `student-outcome-standing`), Л-5 в `mentoring.e2e.test.ts`.
5. e2e `streams-lapse.e2e.test.ts` — Л-1…Л-4, Л-6.
6. Документы § 9: `platform/ui/docs/streams.md:60`, `mentoring.md:11`, `:27`, `:33`, `learning.md:58`, `docs/product/about/product.md:49`, `voice.md:35`; C-DEBT-112, T-DEBT-27; комментарий `platform/ui/src/streams/manage-stream/student-left.notification.ts:26`–`:30` (пишет «при снятии…»: теперь для `platform` ответ — `userId`/`lapseMentorId`, поля `mentorId` нет).
7. Вне списка брифа, ловит критерий § 8 п. 6: `platform/ui/src/learning/my-study/study-hub.screen.ts:100` — описание «ушёл — сам или снят ментором», «брошенные и снятые тоже».
8. Критерии § 8 п. 3 (Э-3, Л-1), 4 (И-2, Л-2), 6, 8, 10, 12.

**Контракт для комнаты Б (факт кода):** `EditStreamUcDef` — вход `idleTerm?: string` (`StreamIdleTermVo`), ошибки += `STREAM_IDLE_TERM_CLOSED`; `GetStreamUcDef`/`StreamView` — `idleTermDays: number` всегда (признак правки — прежний `canEditEnrollment`); `GetStudentIdleUcDef` — `lapse?: {warnAt, warned, recordAt}`; `ListAbandonmentRecipientsUcDef` — элементы `{mentorId?, userId?, lapseMentorId?}`; события `StudentEvents.lapseWarning`, `lapseReported` — `{studentId, userId, streamId, days}`, `abandoned.who` += `platform`; `StudyTerm`, `STREAM_IDLE_TERM`, `StreamIdleTermVo`, `DEFAULT_IDLE_TERM_DAYS` — из `@o-scl/domain/stream/contract`; ошибка `StudentErrors.NOT_STUDYING.label` — «Студент уже не учится в потоке.» (её показывают карточка потока, экран «Оставить» и вклад студента — снимки не сдвинулись).

**Все ли крайние случаи:** да по § 7 домена (Д-1…Д-19, П-1, С-2, С-3); добавлены: граница действительности предупреждений (`T = 34` / `35` при 34 днях), округление момента предупреждения до минуты, `idleSince` ровно в 19:00, недействительное предупреждение в прогнозе, обход ровно в 19:00 для «первого обхода», 26 дней ровно (`срок − 4`), файла студентов нет. **Лишних тестов** нет: объявления (`emits`, `rejects`, описания) не тестировались (TST-09).

**Сомнения:** `firstSweep` в списке молчащих опирается на «обход раз в сутки» (`warnAt < at + сутки`) → альтернатива — открыть `nextSweep` агрегата наружу → выгода: одно знание часа; цена: ещё один вопрос Ar ради скрипта.

**Кандидаты:** `bun test --update-snapshots` переписывает файл снимков целиком с другим порядком записей — diff превью нечитаем без ручной сборки (кандидат в лист команд: как обновлять снимки, не переставляя).

**Хвосты:** § 5.12 называет репозитории и `StudentIdleFacts` для скрипта, но не говорит, что скрипту домен виден только через контракт — пришлось открыть `StudentIdleFacts`; `MemoryRepo.failOn` (сбой записи в тесте Job) искал в `node_modules/dmg-core/src` — гайд Job его не называет.

### Комната Б — новый UI, e2e, документы UI

**Статус:** готово. Гейт фазы `agent-gate` — зелёный (код 0; `test` — 48.6 с, весь прогон с ожиданием нагрузки — 109 с): `docs:check`, `docs:links`, `docs:gen:check`, `lint`, `tslint`, `arch:check`, `gen:e2e`, `test` — ok.

**Сделано (по § 5.7–5.11):**
- экран `streamIdleTerm` (`platform/ui/src/streams/view-stream/stream-idle-term.screen.ts`, сторис `viewStream`; код `frontend/streams/logic/src/view-stream/stream-idle-term.scode.ts`, представление `frontend/streams/chat/src/view-stream/stream-idle-term.view.ts`): данные из `getStream` (`title`, `idleTermDays`, `canEditEnrollment`, `version`); `write` основным — `editStream {streamId, idleTerm, expectedVersion}`, проверка поля — `StreamIdleTermVo` (`v.check` после `trim`), подпись «Срок без занятий», пример `30d`, без `hint` поля; заметки `changed` / `unchanged` с днями введённого срока (`StudyTerm`, «дн.» без своей точки); `catches` — `IDLE_TERM_CLOSED`, `ARCHIVED_READONLY`; доступность — `canEditEnrollment`, иначе отключено с причиной `IDLE_TERM_CLOSED`; примеры `running`, `enrolling`, `completed`;
- кнопка «✏️ Срок без занятий» (`editIdleTerm`) на `streamEdit`: доступность как у `editKey`, причина — `IDLE_TERM_CLOSED`; описание, `hint`, примеры экрана и строка «Срок без занятий: пока поток идёт.» в представлении;
- уведомления `lapseWarning`, `lapseReported`, `studentLapsed`, `lapseRecorded` (`platform/ui/src/streams/manage-stream/`, код и представления — по тем же путям `frontend/streams/{logic,chat}/src/manage-stream/`), тексты — spec SC-9; адресаты — payload (`userId`), `listStreamMentors` (`mentorId`), `listAbandonmentRecipients` (`userId`, `lapseMentorId`); ссылки — шаг / «Моя учёба» и карточка потока; профиль; карточка потока; карточка студента `{streamId, studentId, showLeft: true}` (сверено: без `showLeft` выбывший — `NOT_FOUND`, `student-card.scode.ts`); регистрации — модуль UI, `index.ts`, `streams-codes.ts`, `streams-chat.views.ts`, бот (`open-school-bot.ui-app.ts`), превью (11 примеров);
- вклад `studentIdleTask`: `lapseLine` после `{keepLine}` («📅 Если учёба так и будет стоять: …» / «📅 Предупреждение студенту было …; если учёба так и будет стоять, … — запишем «перестал учиться»»), по зоне человека, на уведомлении — пусто; «что будет» у «🤝 Оставить» — «…; дата записи не сдвигается»;
- экран итога: `left?: 'self' | 'stopped'` (`StudentOutcomeStanding`: `left_voluntarily` / `stopped_studying`), тексты положения четырёх видов (§ 5.10), JSDoc без закрытого долга (C-DEBT-112), примеры `left` (`self`), `stopped`, `leftUnknown`;
- «снят» вне списка брифа: описание `studyHub` (`study-hub.screen.ts:100`), комментарий примеров `profile-mentoring.screen.ts:54`, комментарий `student-left.notification.ts:26`–`:30` (адресаты по полям);
- e2e `runners/bot/tests/e2e/streams-lapse.e2e.test.ts` — Л-1…Л-6 (Л-5 — и в `mentoring.e2e.test.ts`);
- документы § 9: `platform/ui/docs/streams.md` § 7, `mentoring.md` § 1, § 4, § 7, `learning.md` (строка «Снят ментором» снята), `docs/product/about/product.md:49`, `voice.md:35`; D-DEBT-52 («Ушли в Т3 Ф5» + слова экрана итога), C-DEBT-112 (пункт и `D-DEBT-28` из признака), C-DEBT-117 (место `stream-idle-term.screen.ts` списком, корень `{keep-student,view-stream}`), T-DEBT-27 (два фрагмента § 8 п. 12 и `StudentOutcomeStanding` из списка «без своих тестов» — тест есть); `docs/state/` — `docs:gen`.

**Отступления (с причиной):**
- У `streamIdleTerm` своей кнопки «⬅️ Назад» нет (§ 5.7 её называл): превью дало ряды `[⬅️ Назад]` и `[Назад]` беседы в одной клавиатуре — два одинаковых «назад». Как у образца — экрана срока «Оставить» — «Назад» беседы; Э-5 перенесён в Л-1 («Назад» → правка потока без правки, срок прежний).
- Кнопка ввода `write` в представлении скрыта и при отключении: у завершённого потока вместо «🚫 ✍️ Новый срок» строка «Поток завершён: срок без занятий больше не меняется.» (канал ошибок домена не импортирует). Код и Э-2 держат отключение с причиной.
- Тексты уведомлений — дословно spec SC-9, без эмодзи в начале; название потока необязательно во всех четырёх (не прочиталось — без него, как `studentKept`), у `lapseReported` и `lapseRecorded` отказ чтения не отменяет сообщение (в отличие от `programFinished`). Подпись ссылки `lapseRecorded` — подпись экрана «🎓 Карточка студента».
- Л-2: на карточке студента у Андрея «🚪 Не начинал», а не «🚪 Перестал учиться»: в мире он не прошёл ни шага, «не начинал» сильнее причины (`study-status-lines.ts`, С-1). «Перестал учиться» для записи платформы в e2e — экран итога (Л-5); у начавшего — С-1, И-2.
- Л-5 разделён: ряды «🎯 Итог» без «Снять» — `mentoring.e2e.test.ts` (вместо удалённого теста); «Студент перестал учиться: итог не нужен.» — `streams-lapse.e2e.test.ts` (там часы и обход). Факт: ушедшему «🎯 Итог» не открыть с карточки и прогресса (скрыт), экран говорит это только при перечитывании — ментор открыл итог до записи, нажал «❌ Не пройден» → «Да» после неё (`NOT_COMPLETABLE` перехвачен).
- Л-4: прощание карточки потока — экран `streamLeft` («🚪 Вы покинули учёбу … Ты покинул учёбу. Жаль, что не сложилось…»; «вы» — Ф7), не текст дела Е-2.
- Ф5 З-1 назван «Ф5 З-1» (в файле уже З-1…З-7 Ф4); З-2 — ожидание варианта «🤝 Оставить» в Ф4 З-1 (`KEEP_EFFECT`), отдельного теста нет.
- `profile-mentoring.screen.ts:54` (§ 2 оставлял до Ф7) — правлен комментарий примеров: иначе критерий § 8 п. 6 не пуст; текстов бота правка не меняет.
- `StudentOutcomeStanding.of` принимает `Pick<StudentView, 'outcome' | 'enrolled'>` — свой тест без приведения типов; `IDLE_MENTOR_ADVICE` открыт из `@o-scl/ui` (его берёт представление `lapseReported`); общий тип дней цепочки — `platform/ui/src/streams/shared/lapse-data.ts`; тест-кит `mentoring-world` — признаки исхода в семени записи (`signs`).
- `learning.md`: строка известного предела о «Снят ментором» удалена (предел снят), а не помечена.

**Проверки:**
- Красный до кода: Э-1…Э-4, Э-6 (`CodeDefect: не задал done у действия editIdleTerm` — красны и прежние тесты экрана правки), Н-1…Н-4 (`TODO: реализовать загрузку`), Ф5 З-1 и прежние З-* (нет `lapseLine` в данных), И-2, И-3 — красные; затем зелёные. И-1 (действия `abandon` нет — ушло в комнате А) и И-4 (характеризация `requested`/`declined` → `studying`) — зелёные сразу, это характеризация. Л-* — записаны по фактам прогона (`rowsOf`, Л-6).
- `bun test runners/bot/tests/e2e/streams-lapse.e2e.test.ts runners/bot/tests/e2e/mentoring.e2e.test.ts runners/bot/tests/e2e/streams-inactivity.e2e.test.ts runners/bot/tests/e2e/tasks.e2e.test.ts` — 38 pass (крит. 8). Базовая линия до правок — `streams-inactivity` + `mentoring` — 11 pass.
- Крит. 3 — Э-3, Л-1; крит. 4 — И-2, Л-5 (и С-1 комнаты А); крит. 5 — 0 строк; крит. 6 — пусто (`git grep` код 1); крит. 7 — код: только `student.ar.ts` и `backend/stream/src/student/job/inactivity-sweep.job.ts`; крит. 9 — `arch:check` 0; крит. 10 — `docs:check`, `docs --check`, `docs:gen:check`, `docs:links` — ok; крит. 12 — сделано.
- Поиски § 2 повторены после правок (команды § 2): «снят» в коде и документах — только оставленное § 2 (`decisions.md`, антиобразцы `voice.md`, сам долг, лежащие кнопки Ф4, `stream-left.screen.ts:47` — Ф7) и «снятие» в других смыслах (роль, метки, ответы анкеты); «перестал учиться» — новые места концепций.
- Снимок превью: `--update-snapshots` переставил весь файл — diff собран заново из файла `HEAD` (свои записи заменены, новые дописаны в конец): 16 новых, 5 изменённых (`streamEdit` ×3 — новая кнопка, `studentOutcome` `enrolled`, `left`).

**Мутации** (`work/works/2026-12-13-tasks-mentor/mutations.md`, три строки `5a893f9ae`): изменённые строки тронутых файлов кода (`stream-edit.scode`, `student-idle-task.pcode`, `student-outcome-standing`) — 12, убито 9, выжило 0, отсеяно 3; новые файлы кода (`--all`: `stream-idle-term.scode`, четыре `*.ncode`) — 26, убито 24, выжил 1, отсеян 1; представления (`--all` + тесты превью и `student-outcome.view.test.ts`) — 43, убито 42, выжило 0, отсеян 1. Выживший:

| Место | Мутант | По делу или шум |
|---|---|---|
| `stream-idle-term.scode.ts:98` | текст ошибки → `''` | шум: ветка недостижима (ввод уже прошёл схему), тест держал бы текст дефекта |

**Удалённые тесты:** нет. Прежние тесты, где поменялось ожидаемое: Ф4 З-1 (вариант «Оставить» — «дата записи не сдвигается», `lapseLine` в данных), З-3 (`lapseLine: ''`); удалённый тест «снятие» `mentoring.e2e` (комната А) — «ровно одно» и окно «ушёл» теперь в Л-2 (тот же мир `core-education`).

**Все ли крайние случаи:** по § 7 — да; добавлены: «4W» с краями → 28 дн. в заметке, уведомление (хозяин места) без строки «📅», отказы чтения в `lapseReported` / `lapseRecorded` (имя, поток, дни — по отдельности), признаки `never_started` + `stopped_studying` → `stopped`. **Лишних тестов** нет: И-1 держит ряд действий в трёх положениях (после ухода действия `abandon` — характеризация, не дубль «прав»).

**Сомнения:**
- Л-6, факт `dmg-ui` 0.44.0: кнопка действия, которого у экрана больше нет (`abandon`), и её «Да» в снимке беседы — на каждое нажатие «дефект беседы» в логе (`error`), ответ на нажатие без текста, сообщений нет; домен не вызван, беседа жива. Мешает: человек жмёт — тишина, а лог шумит → альтернатива — ответ «Кнопка устарела.», как у ссылок старого механизма → выгода: понятный ответ и чистый лог при каждом снятом действии; цена — заявка `dmg-ui`.
- Ссылки уведомления — по ряду на ссылку (`[[▶️ К учёбе], [🚪 Покинуть учёбу]]`), spec SC-9 — одним рядом: раскладку ссылок уведомления задаёт канал, Л-2 закрепляет факт.

**Кандидаты:** заявка `dmg-ui` — ответ на нажатие кнопки снятого действия экрана из снимка беседы «Кнопка устарела.» вместо «дефекта беседы» (Л-6); прежние — ссылка уведомления на действие с подтверждением, членство в группе в домене.

**Хвосты:** формат ссылок снимка беседы (`ref` — буквы и цифры: ссылка с `-` молча даёт «Эта кнопка устарела.») нигде не описан — нашёл, распечатав снимок; бриф назвал своё действие «⬅️ Назад», а что беседа уже даёт «Назад» и они встанут рядом, видно только в превью — правило «своя кнопка назад не нужна, если её даёт беседа» стоило бы назвать в гайде экрана или в брифе по образцу «Оставить».
