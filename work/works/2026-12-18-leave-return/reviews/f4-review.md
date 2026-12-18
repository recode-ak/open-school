# Ревью Ф4 «Тексты ухода и группа»

**Ревьюер:** отдельная комната, 2026-12-19. **Дифф:** `git diff f33cd83a1..05248ffbc -- . ':!work'` (коммиты `3f2f4682a`, `f87e3668d`, `d284dbc13`, `28801989a`, `db39f6476`, `436f7b0e4`, `05248ffbc`; 100 файлов). **Против чего:** бриф `briefs/4-texts.md` (со сдачей и «Правкой менеджера»), spec (SC-1, SC-2, SC-3, SC-10…SC-13; К-12…К-17; § 4; § 5 О-3; § 6 — решения по стопам Ф4 и составленные строки), план (П-5, П-7, C-DEBT-114). Режим — новое поведение.

## Вердикт

**Принять.** Блокирующих и важных находок нет. Ниже 7 заметок и 1 вопрос: в этой фазе их чинить не обязательно, решает tech-lead.

## Гейт

`CI=true bun run check` на HEAD `d7fd9fde1` (код тот же, что на `05248ffbc`; после него — только `work/`): pass, 26,5 с (`time`), **7472 pass, 0 fail**, 669 файлов, строк `Exited with code` — 0 (`grep -c "Exited with code"` по логу). Число тестов совпадает со сдачей и с «Правкой менеджера».

## Что проверено

- **Тексты дословны образцам.** Снимки бота `runners/bot/src/ui/__snapshots__/open-school-bot.preview.test.ts.snap` сверены со spec посимвольно:
  - `streamLeft left` (:1166) — SC-1 п. 2;
  - `streamEnroll left` (:1054) — SC-10;
  - `alumniReview list` (:4104) — SC-11 п. 1;
  - `alumniGroupExcluded withLink` (:5127) — SC-11;
  - `topicGroupExcluded removed` (:5185) и `topicGroupExcludedOnChoice removed` (:5218) — SC-12;
  - `streamCompleted withTopic` (:5529) — SC-13;
  - `studentLapsed afterPause` (:7107) — SC-2;
  - `pauseTerm noLeft` (:7346) — SC-3.
  
  В `open-school-bot-task-cards.test.ts.snap` четыре варианта первой строки дела «Учёба стоит» и подпись «🚪 Покинуть учёбу» совпадают с SC-3 и SC-1 п. 3. Составленные строки (`alumniGroupExcluded noDate`, `leftEnrolling` со строкой о группе, `leftWithBasis`, `withBasis`) — те, что записаны в spec § 6 и в брифе.
- **Сдвиг снимков не выходит за SC.** Список удалённых строк снимка (`git diff … .snap | grep "^-" | sort | uniq -c`):
  - 21 × `[К потоку]` — 19 примеров `streamEnroll` (стоп 1, решение A) и 2 примера `streamLeft`;
  - 4 × строка `alumniReview`;
  - 3 + 1 + 1 — старые хвосты ухода (идущий поток и набор);
  - 3 × `streamCompleted`, 3 × `[Карточка потока]`, а также `Ты уже был в этом потоке…`, `[🚫 📝 Записаться]` и строка `pauseTerm`.
  
  Других сдвигов нет: `groupOutsiderExcluded` не изменился.
- **Старых текстов нет.** Поиск командой брифа (случай 6), вне `work/` и `CHANGELOG.md`, находит только `topicRemovalSoon` (`frontend/streams/chat/src/manage-stream/topic-removal-soon.view.ts:23`, e2e `streams-topic.e2e.test.ts:425` и его снимки) — бриф велит его не трогать. Поиск шире (`напиши ментору|ментор узнает от тебя|через ментора|был в этом потоке`) находит только «напиши ментору потока» в `study-outcome-changed.view.ts:24`: это вопрос об итоге, к уходу он не относится. `lapseWarning` и сообщения ментору об уходе в дифф не попали.
- **Строка о группе — ровно по основанию.** Строку дают `getGroupStanding` → `leavesGroup = !hasBasis`. Где это сделано:
  - в коде: `stream-left.scode.ts:42-51`, `student-lapsed.ncode.ts:38,45`;
  - в видах: `stream-left.view.ts:31-37`, `student-lapsed.view.ts:27-30`.
  
  Если основание прочитать не удалось, поля нет и строки нет (тест `stream-left.scode.test.ts` «основание не прочитано»; `student-lapsed.ncode.test.ts` «отказ чтения основания»). Основание считает тот же `GroupBasesDqs`, что и при исключении. Итог ухода в деле и на экране паузы идёт без строки о группе — так решил менеджер по стопу 2 (spec § 6).
- **`getGroupStanding` отвечает только о себе.** Вход `v.object({})` (`platform/domain/src/stream/group-participant/uc/get-group-standing.uc.ts:44`), `callers: ['user']`, `allowAll`. Человека берёт из `this.subject(caller).uuid` (`backend/stream/src/group-participant/uc/get-group-standing.uc.ts:284-286` по диффу). Форма Def — та же, что у `GetGroupInviteUcDef`. Тест «чужое основание не в счёт» держит отбор по вызывающему. Перевод `getGroupInvite` на `GroupFactsCollector.ofPerson` поведения не меняет: тесты UC прошли без правок.
- **П-7 и «тому и только тому, один раз».**
  - Отбор `GroupExclusionsDqs.decides` (`platform/domain/src/stream/group-exclusions.dqs.ts:505-513` по диффу) применяется только к записям, убранным при пересмотре. Уход и смена выбора идут как прежде: это держит тест «ушёл из потока, а прежний выпуск убран раньше — уход выводит».
  - `DismissAlumniUc` (`backend/stream/src/student/uc/dismiss-alumni.uc.ts`) убирает все записи человека одной UoW с одним `at` — гонки между двумя событиями нет.
  - Реакция исключения и получатели `alumniGroupExcluded` читают один список, поэтому исключение одно и сообщение одно. Это держат e2e `streams-alumni-review.e2e.test.ts` (у Айгуль два выпуска — одно сообщение) и DQS-тесты.
  - `topicGroupExcluded` берёт получателей из `ListStreamGroupExclusionsUcDef` — по одному на человека. В e2e выведенным приходит по одному сообщению, оставшемуся и ментору — ничего.
  - `topicGroupExcludedOnChoice`: выбор с основанием не даёт сообщения, «Пока не решил» даёт одно. Повтор того же выбора события не даёт (`student.ar.ts:1053`); человек без выбора читается как `undecided`, поэтому, нажав «Пока не решил» из сообщения о выводе, второго сообщения он не получит.
  - Мутант `<`→`<=` на `:52` действительно эквивалентный: одинаковые `uuid` отсеяны условием `other.uuid === record.uuid`.
- **Лист голоса.** `docs/product/about/voice.md` § 3: оба ✓-образца заменены текстами SC-3 и SC-2, `lapseWarning` (строка 61) не тронут. Новые тексты не спорят с правилом 5 «без приговоров»: человеку — «выводит», «выведет»; «исключит» — только в служебной строке организатору.
- **Регресс Ф2–Ф3 и прежних путей группы.** Ниже — что стало с прежними частями.
  - `groupOutsiderExcluded` переведён на `GROUP_EXCLUDED_TEXTS`, текст и снимки не изменились.
  - Реакции сообщества в `runners/bot/src/ui/open-school-student-group.community.ts` не тронуты; новое в них — только меньше лишних целей у `alumniRemovalExclusion`.
  - e2e Ф3 (`streams-reenroll`) правлен только подписью «📋 К потоку».
  - Гейт зелёный.
- **Тесты держат поведение.** Удалённых тестов нет. Изменённые перечислены в таблице сдачи, каждый сверен по диффу.
  - `stream-enroll.scode.test.ts`: защиту «отключены текстом LEFT_THIS_STREAM» заменило «кнопки скрыты, „К потоку“ доступна». Строку отказа держит тест данных `stream-enroll.scode.test.ts:222-228` и снимок `streamEnroll left`.
  - Тест вида `alumniGroupExcluded` «дня нет» удалён по «Правке менеджера»: поведение сменилось, ветку держит снимок `noDate`.
- **Брифу соответствует.** Сверено по пунктам контракта:
  - уведомления лежат в папках своих сторис (`review-alumni/`, `choose-next/` — у обеих есть `*.story.ts`), C-DEBT-114 выполнен для новых;
  - регистрации есть: UI-модуль, коды, виды, приложение бота, полнота таблицы превью;
  - концепции правлены: `platform/domain/docs/school.md` § 3, `stream.md` § 6, `platform/ui/docs/streams.md` § 5;
  - `docs/state` перегенерирован, шаг `docs:gen:check` зелёный.
  
  Отступления сдачи — два уведомления вместо одного (у `NotificationDef` одно событие) и хвост из двух частей — названы и приняты менеджером.

## Находки

| № | Важность | Место | Что | Основание |
|---|---|---|---|---|
| V1 | заметка → tech-lead | `frontend/streams/chat/src/choose-next/topic-group-excluded-text.ts:45-49`, `platform/ui/src/streams/choose-next/topic-group-excluded-on-choice.notification.ts` | Выпускник, убранный при пересмотре, может сменить выбор: `choosePreference` требует только `isGraduate()` (`student.ar.ts:1046`), а основание выпускника у убранной записи снято (`student.ar.ts:480`). Тогда он получит `topicGroupExcludedOnChoice` «Тема потока «…» удалена: поток закончился …», хотя тема может быть жива, а «выбери «Хочу учиться дальше» — кнопка ниже» придёт сразу после того, как он это выбрал. Это «Сомнения» п. 4 сдачи; менеджер отправил его в итог. | лист voice, «Обещание»; сценарий поломки — ложный факт в сообщении человеку. Прошу записать долгом с триггером, а не только строкой итога: случай достижим с карточки потока |
| V2 | заметка → tech-lead | `platform/domain/src/stream/group-exclusions.dqs.ts:52` | Две записи, убранные одним нажатием: вывод «засчитывает» запись с меньшим `uuid`, поэтому сообщение называет поток случайной записи, а не последнего выпуска («Сомнения» п. 5). В e2e у Айгуль совпало с ожидаемым `OLD_TITLE` только из-за порядка детерминированных `uuid`. | SC-11 («дата выпуска — запись»): какую запись называть, spec не говорит. Дешёвое правило — при равном `at` брать запись с более поздним выпуском; решать tech-lead'у |
| V3 | заметка → tech-lead | `runners/bot/src/ui/open-school-student-group.community.ts:136` | Описание реакции `alumniRemovalExclusion` («может быть две записи-выпускника: повтор безвреден, исключение идемпотентно») устарело. После П-7 повтора нет: цель даёт одна запись. Рядом `platform/domain/src/stream/student/uc/list-group-exclusions.uc.ts:8` перечисляет входы только из `abandoned` и `nextPreferenceChosen` — без `alumniRemoved` (это было и раньше) и без новых получателей-уведомлений. Описания идут в `docs/state`. | reviewer, «что рядом должно было измениться, но не изменилось» |
| V4 | заметка → tech-lead (вне SC) | `platform/ui/src/streams/review-alumni/alumni-review.screen.ts:50,56` | Подтверждение «Убрать выбранных» и описание действия обещают «вернуться они смогут по ссылке с заявкой», хотя ссылки у школы может не быть (ветка `noLink` SC-11). Строку экрана с тем же смыслом SC-11 п. 1 заменил. Исполнитель записал это хвостом. | voice, «Обещание»; кандидат в очередь |
| V5 | заметка → менеджер | `frontend/streams/chat/src/review-alumni/alumni-group-excluded.view.test.ts`, `frontend/streams/chat/src/choose-next/topic-group-excluded-text.test.ts`; e2e Ф4 | Новые тесты видов и e2e написаны после кода. Сдача это называет и даёт замену: мутанты (строка 2 `mutations.md`) и красный прогон через откат для e2e. Строки красного запуска до кода у тестов видов нет. | дополнение reviewer проекта, «Доказательства на месте»; не блокирует — отступление названо и закрыто мутантами |
| V6 | заметка → менеджер | `platform/ui/src/streams/choose-next/topic-group-excluded-data.ts:32` | `topicGroupExcludedExamples` — свободная функция-фабрика примеров без строки обоснования. | AGENTS.md, «свободная функция — только с обоснованием» |
| V7 | заметка → менеджер | `frontend/streams/chat/src/choose-next/topic-group-excluded-text.ts:5`, `frontend/streams/logic/src/choose-next/topic-exclusion-data.ts:17` | Тип `TopicExclusion` объявлен дважды и не в `*.types.ts`. Можно вывести его из `TopicGroupExcludedData` (`v.InferOutput`) или вынести в один файл типов. `PersonBasis` в `group-facts.collector.ts` повторяет уже принятую в этом файле манеру. | AGENTS.md, «типы — в `*.types.ts`»; «Дубли» |
| V8 | вопрос → менеджер | `frontend/streams/logic/src/enroll-in-stream/stream-enroll.scode.ts:114` | Ушедший с ждущей просьбой (Ф2) на экране записи видит «попросись обратно на карточке потока», хотя уже попросился. Карточка покажет «⏳ … ждёт решения» — тупика нет, но строка неточна. SC-10 этот край не различает. Взять кандидатом? | SC-10, К-4; край «повтор» |

**Кандидат в машинную проверку:** нет — заметки V3–V7 разные и от фазы к фазе не повторяются.

## Не просмотрено целиком

Сгенерированные `docs/state/**` (их сверяет шаг `docs:gen:check`) и снимки `streamEnroll` ×18, где меняется только подпись: их сверял по сводке удалённых строк, а не по каждому примеру.
