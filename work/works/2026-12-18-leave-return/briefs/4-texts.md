# Бриф Ф4 «Тексты ухода и группа»

**Вход:** [spec.md](../spec.md) — SC-1, SC-2 (текст), SC-3, SC-10…SC-13; критерии К-12…К-17; модель — § 4 (лента п. 5–7, строки `getGroupStanding`, уведомления, `LEFT_THIS_STREAM`); раздел 5 О-3 (решение Нурболата). [plan.md](../plan.md) — §§ 1 (П-5, П-7), 2 (C-DEBT-114), «Ф4». Ф2 и Ф3 сданы. Режим — новое поведение. Образцы текста утверждены: дословно из spec, сдвиг — стоп.

**Навыки:** домен и прикладной — `node_modules/dmg-core/docs/guides/index.md`; UI и каналы — `node_modules/dmg-ui/docs/guides/index.md`; правила — `docs/guides/architecture/rules.md` (D-OS-20 — повтор текстов, D-OS-22 — литералы в `expect`). Код — классы с ответственностью и API, типы — в `*.types.ts`.

## Контракт

### Домен и прикладной (`stream`)

- **`GetGroupStandingUcDef`** (`getGroupStanding`, участник группы, `type: 'query'`, `callers: ['user']`, `allowAll`, вход `{}` — только о себе): вывод `{ hasBasis: boolean }` по `GroupBasesDqs` записей вызывающего и фактов школы (тот же сборщик фактов, что у `ListGroupExclusionsUc`). Реализация — `backend/stream/src/group-participant/uc/`.
- **`StudentErrors.LEFT_THIS_STREAM.label`** — `Ты уже учился в этом потоке — попросись обратно на карточке потока, решит ментор` (SC-10; `description` — тоже).

### UI

Тексты — одной строкой на все места (константы в `platform/ui/src/streams/shared/idle-data.ts`, `learning/resume-study/stalled-data.ts`, `learning/shared/pause-data.ts`); повтор ловит D-OS-20.

- **Хвост ухода** `DROP_STUDY_AFTER` (идущий поток) — SC-1 п. 2: `Прогресс сохранён, ментору придёт уведомление.` + строка о группе (если `hasBasis` нет) + `Захочешь вернуться: в этот поток — попросись обратно на карточке потока, решит ментор; в другой — открой курс и выбери поток.` Строка о группе: `Группа студентов школы — для тех, кто учится, поэтому бот выводит тебя из неё; вернёшься в поток — войдёшь снова.` Набор (Ф3) — его хвост + та же строка о группе.
- **`streamLeft`** — читает `getGroupStanding`; кнопка «К потоку» → `[📋 К потоку]` (SC-1 п. 2).
- **Итог ухода** в деле «Учёба стоит» и на экране паузы — `🚪 Ты покинул учёбу в потоке «…».` + хвост (без строки о группе, если заметке дела её не прочитать — тогда стоп с вариантами); подпись кнопки дела — SC-1 п. 3.
- **Первые строки** дела «Учёба стоит» (4 варианта) и экрана паузы — SC-3.
- **`studentLapsed`** — текст SC-2 целиком (строка о группе по `getGroupStanding` от имени получателя), кнопка `[📋 Карточка потока]`; кнопка просьбы — уже из Ф2.
- **`streamEnroll`** у ушедшего в идущем потоке — SC-10: без `[🚫 📝 Записаться]`, `[📋 К потоку]`.
- **`alumniGroupExcluded`** (новое, сторис `review-alumni`, C-DEBT-114) на `alumniRemoved`, получатели — `ListGroupExclusionsUcDef`; текст SC-11 с О-3 (`… ты окончил 02.06.2026 — спасибо, что учился в нём.`); ссылка — `getGroupRequestLink` (нет — без строки «попросись обратно кнопкой ниже», образец `groupOutsiderExcluded noLink`); `[Школа]`.
- **`topicGroupExcluded`** (новое; сторис — где живёт удаление темы или новая папка со своей сторис) на `topicRemoved` (получатели `ListStreamGroupExclusionsUcDef`) и на `nextPreferenceChosen` (получатели `ListGroupExclusionsUcDef`, пусто — тишина); текст SC-12; `[🤔 Что дальше?]` (экран выбора этого потока), `[Школа]`.
- **П-7.** Два `alumniRemoved` одного человека — одно сообщение: получатели по человеку с отбором «вывод состоялся этим событием» или иной способ без двойной отправки — решить первым шагом, записать в отчёт.
- **`alumniReview`** — строка SC-11 п. 1.
- **`streamCompleted`** (`withTopic`) — текст SC-13; `noTopic` — как есть.

## Случаи для тестов

1. `getGroupStanding`: учится в другом потоке / роль школы / решение организатора / хочет дальше — `hasBasis: true`; только ушедшая запись — `false`; чужого спросить нельзя (вход пуст).
2. Хвост и строка о группе: есть основание — строки нет; нет — есть; набор и идущий — свои хвосты.
3. `alumniGroupExcluded`: вывод состоялся — одно сообщение; основание осталось — нет; две записи-выпускника — одно (П-7); без ссылки — без строки и кнопки.
4. `topicGroupExcluded`: удаление темы — адресаты списка; смена выбора после удаления — один адресат; выбор с основанием — тишина.
5. Снимки бота: прощание (с группой, без, набор), итог дела, первые строки дела и паузы, `studentLapsed` (с группой, без, после паузы), экран записи у ушедшего, `alumniGroupExcluded` (с ссылкой, без), `topicGroupExcluded`, `alumniReview`, `streamCompleted`. Разница до `-u` — в отчёт; сверх SC — стоп.
6. Старые тексты — поиском, не по памяти: `grep -rn "напиши ментору, в другой\|ментор узнает об этом от тебя\|вернуться потом в другой поток\|вернуться можно через ментора\|Вернуться можно по ссылке с заявкой\|и бот исключит тебя из группы студентов.$" --exclude-dir=node_modules .` — правятся в коде, тестах, `docs/`, кроме `CHANGELOG.md`, `work/`. `topicRemovalSoon` («…и бот исключит тебя из группы студентов.») — **не трогать** (вне SC).

## Границы и документы

- Не трогать: `lapseWarning` (образец ✓ голоса), сообщения ментору об уходе, `topicRemovalSoon`.
- Лист голоса `docs/product/about/voice.md` § 3 — два ✓-образца («Студент не занимается 3 дня», «(факт) Ты перестал учиться…») заменить текстами SC-3 и SC-2 (spec, саммари «Лист голоса»).
- Концепции модулей (`platform/domain/docs/stream.md`, `school.md` — группа), концепции UI (`platform/ui/docs/`); `docs/state/` — `bun run docs:gen`.
- Мутации — `bunx dmg-core mutate --base <SHA базы Ф4> --report work/works/2026-12-18-leave-return/mutations.md <изменённые файлы>`.

## Что сдать

- `CI=true bun run check` — pass; время и число тестов.
- Отклонения, убыль тестов — списком.
- Коммиты в `leave-return`, сообщения на русском, `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Push нет.
- Отчёт — разделом «Сдача исполнителя Ф4» в конце файла; менеджеру — коротко.

## Стоп и вопрос менеджеру

- Текст сверх образцов, сдвиг снимков сверх SC.
- Строку о группе негде прочитать (заметка дела, уведомление) без новой связи.
- Новое поле, миграция, новая связь модулей.
- `node_modules` не править; деструктивный git — нет; `data/` — не трогать.

### Сдача исполнителя Ф4

**Статус:** готово; два вопроса менеджеру («Сомнения» п. 1, 2) — работа от ответа не зависит, оба варианта по умолчанию сделаны, откат дешёвый. Коммиты: `3f2f4682a` (домен и прикладной `stream`), `f87e3668d` (UI, снимки, e2e), `d284dbc13` (лист голоса, концепции, `docs/state`); этот раздел и строки мутаций — следующим коммитом.

**Сделано.**
- **П-7 — решение первым шагом:** отбор в `GroupExclusionsDqs` (`platform/domain/src/stream/group-exclusions.dqs.ts:37,46-54`): у записи, убранной при пересмотре, цель исключения есть, только если её убрали последней среди убранных записей человека (в один момент — с меньшим `uuid`); уход и смена выбора — как прежде. Один список и для реакции исключения, и для получателей `alumniGroupExcluded`: два `alumniRemoved` — одно исключение и одно сообщение. Вопрос к записи — `StudentAr.alumniRemovedAt()` (`student.ar.ts:487`).
- Домен и прикладной: `GetGroupStandingUcDef` (`group-participant/uc/get-group-standing.uc.ts`, `allowAll`, вход `{}`, вывод `{ hasBasis }`) и UC; загрузка записей и фактов вызывающего — общая с `getGroupInvite`: `GroupFactsCollector.ofPerson` (`backend/stream/src/group-participant/group-facts.collector.ts:78`). `LEFT_THIS_STREAM` — `label` SC-10, `description` переписан.
- UI, тексты — константы: `DROP_STUDY_AFTER` и `DROP_STUDY_AFTER_ENROLLING` стали `{ kept, back }`, строка о группе — `GROUP_LEAVE_LINE` (`platform/ui/src/streams/shared/idle-data.ts`); SC-3 — `stalled-data.ts` (4 варианта), `pause-data.ts` (`noneLeftNext`); подпись и итог «🚪 Покинуть учёбу» дела — `study-stalled-task.plug.ts`, итог экрана паузы — `pause-term.screen.ts` (выход `left`).
- `streamLeft`: читает `getGroupStanding` после ухода, поле `leavesGroup`; «📋 К потоку»; примеры `left` (с группой), `leftWithBasis` (без), `leftEnrolling` (набор, с группой).
- `studentLapsed`: читает `getGroupStanding` от имени получателя, текст SC-2, ссылка «📋 Карточка потока»; примеры `lapsed`, `withBasis`, `afterPause`, `long`.
- `streamEnroll` у ушедшего из идущего потока: «Записаться» и слово скрыты (`StreamEnrollScreenCode.leftRunning`, `stream-enroll.scode.ts:114`), «📋 К потоку».
- Новые уведомления: `alumniGroupExcluded` (`review-alumni/`, `alumniRemoved`, получатели `ListGroupExclusionsUcDef`; поток — `getStream`, день выпуска — `getStudentProgress.progress.graduatedAt` по зоне получателя, ссылка — `getGroupRequestLink`); `topicGroupExcluded` (`topicRemoved`, `ListStreamGroupExclusionsUcDef`) и `topicGroupExcludedOnChoice` (`nextPreferenceChosen`, `ListGroupExclusionsUcDef`) — в `choose-next/` (ссылка на её экран «🤔 Что дальше?», критерий C-DEBT-114), данные и ссылки — общий `TopicExclusionData`, текст — `TopicGroupExcludedText`. Общие слова трёх сообщений о выводе — `GROUP_EXCLUDED_TEXTS` (`shared/student-group-data.ts`), `groupOutsiderExcluded` переведён на них без смены текста. Регистрации: UI-модуль, коды, виды, приложение бота.
- `alumniReview` — строка SC-11 п. 1; `streamCompleted` с темой — SC-13, `noTopic` — как есть.
- Документы: `voice.md` § 3 — оба ✓-образца (SC-3, SC-2); концепции `platform/domain/docs/stream.md` § 6, `school.md` § 3 (о выводе человек узнаёт, П-7, выпускник, пересмотр), `platform/ui/docs/streams.md` (места уведомлений); `docs/state` — `bun run docs:gen` (30 файлов + `getGroupStanding.md`).
- Поиск старых текстов (случай 6, команда брифа): вне `work/` и `CHANGELOG.md` остались только снимки `topicRemovalSoon` (не трогать).

**Отступления:**
1. **Два уведомления вместо одного `topicGroupExcluded`:** у `NotificationDef` одно событие (`node_modules/dmg-ui/packages/core/src/manifest/notification-def.types.ts:125`) — второй повод (`nextPreferenceChosen`) — `topicGroupExcludedOnChoice`, тот же текст и данные.
2. **Хвост ухода — всегда две строки** («прогресс и ментор [+ группа]» / «Захочешь вернуться…»), как в SC-1 п. 2 и SC-2, и без строки о группе (`leftWithBasis`, `studentLapsed withBasis` — новые примеры). В деле и на экране паузы — одной строкой, как было.
3. **Составленные строки (сверх SC):** `topicGroupExcluded` без дня завершения потока — «Тема потока «…» удалена.» (поле `completedAt` необязательно); `alumniGroupExcluded` без названия или дня выпуска — без предложения о выпуске (новых слов нет); поток не прочитан — `topicGroupExcluded*` не уходит (как `streamCompleted`). Снимков с ними нет.
4. **`getGroupInvite` — общая загрузка** (`ofPerson`) вместо своей; тесты UC без правок.
5. **Подпись «📋 К потоку» на всём экране `streamEnroll`** — «Сомнения» п. 1.
6. **e2e сверх брифа** (бриф e2e не называл): вывод после «Убрать» с двумя записями-выпускниками у Айгуль (мир пересмотра — второй давний поток), после удаления темы, смена выбора после удаления, строка о группе в прощании и «перестал учиться».

**Проверки.**
- `CI=true bun run check` на дереве `d284dbc13` — 27 с, 7472 теста, 0 fail, все шаги без `Exited with code` (база 7432 — гейт Ф3). Первый прогон — DOC-01 (`stream.md` 151 строка из 150) и таймаут `arch:check`-теста 5316 мс под нагрузкой; лист сжат, повтор — pass.
- Красные до кода: UC — `Cannot find module './get-group-standing.uc'`; DQS П-7 — 2 fail (`Expected []`, получена цель) «обе убраны одним нажатием», «убраны в разные дни»; `streamLeft` — 2 fail (нет `leavesGroup`); `studentLapsed` — 5 fail (нет `leavesGroup`, нет чтения `getGroupStanding`); `streamEnroll` — 1 fail (лишнее действие записи у ушедшего); `alumniGroupExcluded`, `topicGroupExcluded*` — `Cannot find module` кода. Зелёные сразу (стражи): «вторая запись держит выпуск — пусто», «уход при давно убранном выпуске — цель», «основание не прочитано — поля нет», «отказ чтения основания — без строки».
- Тексты: константы правлены до прогона снимков; красным служил прогон `CI=true` до `-u` (ниже). Тест кода дела З-10 (`study-stalled-task.pcode.test.ts`) и вида прощания — правлены после смены констант.
- e2e написаны после кода; красный проверен откатом: без отбора П-7 — у Айгуль 2 сообщения (`Expected length: 1, Received length: 2`); без `topicGroupExcluded*` в приложении бота — оба теста темы падают. Тесты видов на ветки без названия/дня — после кода, их ветки держат мутанты (строка 2 мутаций).
- **Снимки** (`CI=true` до `-u`, 37 изменённых + полнота таблицы): дело «Учёба стоит» ×5 — первая строка SC-3 и подпись SC-1 п. 3; `pauseTerm noLeft` — SC-3; `streamLeft left`, `leftEnrolling` — SC-1 п. 2 и хвост О-1 со строкой о группе, «📋 К потоку»; `streamEnroll left` — SC-10 дословно (без «🚫 📝 Записаться»); `streamEnroll` ×18 прочих — только `[К потоку]` → `[📋 К потоку]` (п. 1 «Сомнений»); `alumniReview` ×4 — SC-11 п. 1; `studentLapsed` ×3 — SC-2 дословно; `streamCompleted` ×3 (`withTopic`, `long`, `markdown`) — SC-13. Новые 12: `streamLeft leftWithBasis`, `studentLapsed withBasis`, `alumniGroupExcluded` ×4 (SC-11 дословно; `noLink` — без строки и кнопки), `topicGroupExcluded` ×3, `topicGroupExcludedOnChoice` ×3 (SC-12 дословно). `-u` переставил оба `.snap` — порядок возвращён скриптом по `git show HEAD:…`, разница — только изменённые и новые записи.
- `tsc --noEmit`, `biome check .`, `arch:check` — чисто.

**Мутации** — `mutations.md`, 2 строки Ф4 (`--base f33cd83a1`): логика — 37 мутантов, убито 35, выжил 1 (ложный: `group-exclusions.dqs.ts:52` `<`→`<=` — равных `uuid` у разных записей нет, своя отсеяна строкой выше), отсеян типами 1; виды беседы со снимками бота (`--tests`) — 26/26. Файлы логики (12): `group-exclusions.dqs.ts`, `student.ar.ts`, `get-group-standing.uc.ts`, `get-group-invite.uc.ts`, `group-facts.collector.ts`, `stream-left.scode.ts`, `student-lapsed.ncode.ts`, `stream-enroll.scode.ts`, `alumni-group-excluded.ncode.ts`, `topic-exclusion-data.ts`, `topic-group-excluded.ncode.ts`, `topic-group-excluded-on-choice.ncode.ts`; виды (7): `stream-left.view.ts`, `student-lapsed.view.ts`, `alumni-group-excluded.view.ts`, `topic-group-excluded-text.ts`, `stream-completed.view.ts`, `alumni-review.view.ts`, `group-outsider-excluded.view.ts`.

**Пробелы:** нет.

**Удалённые и изменённые тесты.** Удалённых нет.

| Тест | Что защищал | Почему изменён |
|---|---|---|
| `stream-left.scode.test.ts` — два теста данных | данные прощания | + `leavesGroup` (мир — `withGroupStanding`) |
| `stream-left.view.test.ts` | прощание без названия | хвост — две части `{ kept, back }` |
| `student-lapsed.ncode.test.ts` — 4 теста | данные и чтения | + `leavesGroup` и чтение `getGroupStanding` |
| `stream-enroll.scode.test.ts` «выбывший из идущего потока — отключены текстом LEFT_THIS_STREAM» | отказ ушедшему | SC-10: кнопок записи нет — «скрыты, «К потоку» доступна»; строку держит тест данных |
| `study-stalled-task.pcode.test.ts` З-10 | заметка итога ухода | литерал → константы `DROP_STUDY_AFTER` (новый текст, D-OS-22) |
| `group-exclusions.dqs.test.ts` | — | новые случаи П-7 |
| `open-school-bot.preview.test.ts` — таблица, «слово набирают сразу» | полнота снимков, подпись | 12 строк; «📋 К потоку» |
| `streams-topic.e2e.test.ts` «срок темы… никому ничего не пишут» | удаление темы и исключение | К-15: выведенным — одно сообщение, остальным ничего |
| `streams-alumni-review.e2e.test.ts` | «Убрать выбранных» | мир — второй выпуск у Айгуль; + сообщения (К-14, П-7) |
| `streams-enroll.e2e.test.ts`, `streams-reenroll.e2e.test.ts` | путь к карточке | подпись «📋 К потоку» на экране записи и прощании |
| `streams-lapse.e2e.test.ts` Л-3, Л-4 | «перестал учиться», прощание | + строка о группе |

**Сомнения.**
1. **Стоп: сдвиг снимков сверх SC — «📋 К потоку» на всём экране записи.** SC-10 показывает `[📋 К потоку]` у ушедшего; действие у экрана одно — подпись сменилась во всех 19 примерах (18 — только значок). «📋 К потоку» уже у `streamNextChosen`, `returnRequestSent`, `returnDeclined`; «Вы записаны» — без значка, как было.
   - **A (сделано, рекомендую):** значок на всём экране — одно действие, одна подпись. Откат — одна строка `stream-enroll.screen.ts` и 19 снимков.
   - **B:** вернуть «К потоку» всем, включая ушедшего, — отступ от SC-10 в одном значке.
   - **C:** второе действие только для ушедшего — дубль, не рекомендую.
2. **Стоп: строку о группе негде прочитать в заметке дела и на экране паузы.** Итог дела — шаблон `done` вклада по данным показа, прочитанным до ухода (запись ещё учится — основание есть); итог паузы — текст выхода. Сделано по брифу: заметка — «🚪 Ты покинул учёбу…» + хвост без строки о группе (К-13 требует её на прощании и в «перестал учиться»).
   - **A (сделано, рекомендую):** так и оставить.
   - **B:** чтение «основание без этой записи» (вход `getGroupStanding` с потоком-исключением) и поле в данных вклада и выхода — новый вход контракта и прогноз до ухода; не рекомендую.
3. **День выпуска у старых записей:** `graduatedAt` = `completedAt ?? updatedAt` (`student.ar.ts`, то же — строка «выпуск» пересмотра, `alumni-review.dqs.ts:70`); у записи без `completedAt` после «Убрать» `updatedAt` — момент «Убрать», и сообщение скажет «окончил <сегодня>». Сколько таких записей на проде — не сверено (живые данные не читаю).
4. **Смена выбора на убранной записи:** `choosePreference` разрешён любому выпускнику (`student.ar.ts:1046`); убранный при пересмотре, сменив выбор, получит `topicGroupExcludedOnChoice` «Тема потока удалена…», даже если тема жива (он уже получил `alumniGroupExcluded`). Редкий край — в итог.
5. Две записи убраны одним нажатием — сообщение называет поток записи с меньшим `uuid`.

**Хвосты.**
- Подтверждение «Убрать выбранных» (`alumni-review.screen.ts:56`) говорит «вернуться они смогут по ссылке с заявкой» — правда, вне SC; не трогал.
- C-DEBT-114: `studentLapsed`, `streamCompleted` остались в `manage-stream/` (план § 2, строка в итог); новые уведомления — в папках своих сторис.

#### Правка менеджера

Решения менеджера: стоп 1 — A, стоп 2 — A, отступления приняты; «Сомнения» п. 4 — в итог. Правка — «Сомнения» п. 3: `db39f6476`.

- `alumniGroupExcluded` берёт день выпуска только из `completedAt` записи (`getStudentProgress.student.completedAt`), а не из `graduatedAt` домена (у старой записи — `updatedAt`, после «Убрать» — сегодня): `frontend/streams/logic/src/review-alumni/alumni-group-excluded.ncode.ts`. Без дня — «Поток «…» ты окончил — спасибо, что учился в нём.» (составлено из О-3, образец менеджера), без названия — по-прежнему без предложения (`alumni-group-excluded.view.ts`).
- Красный до кода: тест кода «у записи нет completedAt — данные без graduatedDay» — 1 fail (лишнее поле `graduatedDay` из `updatedAt`); снимок нового примера `noDate` — «Snapshot creation is disabled» под `CI=true`. Тест вида: случай «дня выпуска нет — без предложения» удалён (поведение сменилось, ветку «без дня» держит снимок `noDate`), «названия нет» остался.
- Снимки: новый `alumniGroupExcluded noDate` — текст образца дословно; прежние не сдвинулись, порядок `.snap` прежний.
- Мутации — `mutations.md`, строка `db39f6476`: 3 мутанта, убито 3.
- Гейт `CI=true bun run check` на `db39f6476` — 26 с, 7472 теста, 0 fail, все шаги без `Exited with code`.

#### Правки ревью

Ревью `reviews/f4-review.md` — «принять»; правки V1, V3, V6, V7 — `733151679`. V2, V4, V5, V8 — в итог, не правил.

- **V1.** Отбор — в получателях: `topicGroupExcludedOnChoice` читает новый `ListTopicChoiceExclusionsUcDef` (system, вход `studentId`, выход как у `listGroupExclusions`). Он отдаёт тот же вывод, но только если тема потока записи удалена — `GroupExclusionsDqs.afterTopicRemoval()` по `facts.removedTopicStreamIds` (новых связей и полей нет); тема жива — пусто, сообщения нет. Загрузка записи и фактов — общая `GroupFactsCollector.ofRecord`, `ListGroupExclusionsUc` переведён на неё (его тесты не менялись). Красный до кода: тесты DQS — 3 fail «afterTopicRemoval is not a function»; тест UC — «Cannot find module».
- **V3.** Описания `ListGroupExclusionsUcDef` (вход `alumniRemoved`, П-7: только последняя убранная запись) и реакции `alumniRemovalExclusion` (одна цель, сообщение — `alumniGroupExcluded`).
- **V6.** Примеры двух поводов — класс `TopicGroupExcludedExamples` (`topic-group-excluded-data.ts`, `of(payload)`), свободной функции нет.
- **V7.** Тип данных — один `TopicGroupExcluded` в `platform/ui/src/streams/choose-next/topic-group-excluded.types.ts`, экспорт из `platform/ui`; локальные `TopicExclusion` в логике и виде удалены.
- Снимки: под `CI=true` разницы нет, `-u` не нужен.
- Мутации — `mutations.md`, строка `733151679`: 7 мутантов, убито 7.
- Гейт `CI=true bun run check` на `733151679` — 29 с, 7478 тестов, 0 fail, все шаги без `Exited with code`.
