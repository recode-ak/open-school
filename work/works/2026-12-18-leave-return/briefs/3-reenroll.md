# Бриф Ф3 «Повторная запись в наборе»

**Вход:** [spec.md](../spec.md) — SC-9, К-11; модель — § 4 (лента п. 4, строки `reenroll`, `notLeftThisStream`, `EnrollStudentUcDef`, `peer-review`, `wish`); раздел 5 О-1 (тексты набора — решение координатора). [plan.md](../plan.md) — § 1 (П-4, П-4а), § 5 (таблица данных, строка `reenroll`), «Ф3». Ф2 сдана: в записи есть `returnRequest`. Режим — новое поведение. Образцы текста — дословно из spec, сдвиг — стоп.

**Навыки:** домен и прикладной — `node_modules/dmg-core/docs/guides/index.md`; UI — `node_modules/dmg-ui/docs/guides/index.md`; правила — `docs/guides/architecture/rules.md`. Код — классы с ответственностью и API, типы — в `*.types.ts`.

## Контракт

### Домен

- **Переход** `reenroll`: `abandoned → enrolled` в `StudentArDef.transitions` (отказы прочих статусов — как у соседей). Метод `StudentAr.reenroll(at)`: `enrolledAt = at`, снять `abandonDetails` и `returnRequest`, событие `enrolled` (тот же payload, что у `create`; `moduleId` — от вызывающего, как у `create`). Шагов у ушедшего в наборе нет (`create` — `steps: []`); есть — стоп (значит, путь иной, чем в spec).
- **Правило** `notLeftThisStream` — отказ только в идущем потоке; в наборе ушедший проходит. Описание правила и `EnrollStudentUcDef.description` — обновить.
- **`peer-review`** (П-4а, решение architect — не новое место D-41): `closeLeftCampaign` и `closeReviewTasks` — `on` дополняется `StudentEvents.enrolled`. Кампании «ушёл» нет — успех без записи (как сейчас для `reinstated`). Описания реакций — обновить.

### Прикладной

- `EnrollStudentUc` в наборе: есть ушедшая запись этого потока у вызывающего (`OwnStudentDqs`) — `reenroll` её, а не `create`; вывод `{ outcome: 'enrolled', studentId: <прежний> }`. Кодовое слово и попытки — как при первой записи.
- Реакции `peer-review` — реализации на `enrolled`.
- Потребители `enrolled` (`bunx dmg-core show open-school/stream/student/enrolled`: `cancelOutsiderTasks`, `wish/fulfillWish`, уведомление `studentEnrolled`) — тестом прикладного: повторная `enrolled` той же записи безвредна (П-4).

### UI

- `streamCard` в наборе у ушедшего: строка `🚪 Ты покинул учёбу в этом потоке — записаться снова можно, пока идёт набор.` над кнопками, кнопка `[📝 Записаться]` (как у новичка).
- Прощание `streamLeft` в наборе: хвост `Ментору придёт уведомление. Захочешь вернуться: в этот поток — запишись снова на карточке потока, пока идёт набор; в другой — открой курс и выбери поток.` (без «Прогресс сохранён»). Признак «набор» — из `getStream`. Строка о группе — Ф4, сюда не входит.
- Экран записи в наборе у ушедшего — как у новичка (отказа нет).

## Случаи для тестов

1. `reenroll`: `abandoned` → `enrolled`, `enrolledAt`, сняты `abandonDetails` и `returnRequest`, событие `enrolled`; другие статусы — отказ.
2. `notLeftThisStream`: набор — проходит; идущий — `LEFT_THIS_STREAM`.
3. `enrollStudent` в наборе ушедшим: та же запись, `outcome: 'enrolled'`, `studentId` прежний; новой записи нет; кодовое слово неверно — попытка учтена, запись не тронута.
4. `peer-review`: ушёл в наборе → окно «ушёл» и дело ментору; записался снова → окно закрыто, дело закрыто; новая запись без кампании — ничего.
5. `wish/fulfillWish`, `cancelOutsiderTasks`, `studentEnrolled` на повторной `enrolled` — без вреда (дубли, ошибки).
6. Снимки: карточка в наборе у ушедшего, прощание в наборе. Разница до `-u` — в отчёт.
7. e2e — «записался → ушёл до старта → записался снова → запуск → учится» по образцу `runners/bot/tests/e2e/stream-lifecycle.e2e.test.ts`.

## Риски

- `enrolledAt` прежний теряется (как у `reinstate`) — план § 5, принято.
- Порядок реакций: `abandoned` → `createStudentCampaign` и `enrolled` → `closeLeftCampaign` могут разойтись во времени (кампания создаётся позже закрытия) — проверь, что `createStudentCampaign` не открывает окно у записи, которая уже снова «зачислен» (читает запись при создании?). Не так — стоп с вариантами.

## Границы и документы

- Не трогать: просьба (Ф2), тексты ухода и группа (Ф4).
- Концепция `platform/domain/docs/stream.md` (уход в наборе) и `platform/domain/docs/peer-review.md` (если описывает закрытие окна «ушёл»); `docs/state/` — `bun run docs:gen`.
- Мутации — `bunx dmg-core mutate --base <SHA базы Ф3> --report work/works/2026-12-18-leave-return/mutations.md <изменённые файлы>`.

## Что сдать

- `CI=true bun run check` — pass; время и число тестов.
- Отклонения, убыль тестов — списком.
- Коммиты в `leave-return`, сообщения на русском, `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Push нет.
- Отчёт — разделом «Сдача исполнителя Ф3» в конце файла; менеджеру — коротко.

## Стоп и вопрос менеджеру

- Текст сверх образцов, сдвиг снимков сверх SC.
- Шаги у ушедшего в наборе; другое поле или миграция.
- Новая связь модулей (кроме подписки реакций `peer-review` выше).
- `node_modules` не править; деструктивный git — нет; `data/` — не трогать.

### Сдача исполнителя Ф3

**Статус:** готово, кроме одного вопроса — риск «Порядок реакций» из брифа сработал (стоп, «Сомнения» п. 1); остальная работа от ответа не зависит и сделана. Коммиты: `e181264f9` (домен и прикладной `stream`), `55e11c33d` (`peer-review`, сборочный тест), `fc3c4137a` (UI, снимки, e2e), `398972759` (тест выжившего мутанта, строки мутаций); этот раздел — следующим коммитом.

**Сделано.**
- Домен: переход `reenroll` (`abandoned → enrolled`, отказы прочих статусов — `NOT_ABANDONED`, как у `reinstate`) и `StudentAr.reenroll(moduleId, at)`: `enrolledAt = at`, сняты `abandonDetails` и `returnRequest`, событие `enrolled` с тем же payload, что у `create` (`student.ar.ts`, переход — после `reinstate`, метод — перед `requestReturn`). Правило `notLeftThisStream` отказывает только в идущем потоке (`stream.isRunning()`), описание правила и `EnrollStudentUcDef.description` обновлены.
- Прикладной: `EnrollStudentUc.execute` — в наборе своя запись потока (`OwnStudentDqs.inStream`) с категорией «ушёл» → `reenroll`, вывод `{ outcome: 'enrolled', studentId: <прежний> }`; кодовое слово и попытки — прежним путём до выбора (`backend/stream/src/student/uc/enroll-student.uc.ts`).
- `peer-review`: `closeLeftCampaign`, `closeReviewTasks` — `on` дополнен `StudentEvents.enrolled`, описания Def и классов обновлены; `CloseReviewTasksEr` различает ветку по `peer-review.review.created`, прочие события (возврат, запись снова) — `onLeftClosed`.
- UI: карточка — поле `leftInEnrollment` (`StreamCardFields`), строка `LeftLines.enrolling()` над кнопками, «📝 Записаться» видна; прощание — поле `isEnrolling` из `getStream`, хвост `DROP_STUDY_AFTER_ENROLLING` (`platform/ui/src/streams/shared/idle-data.ts`); экран записи — у ушедшего в наборе нет причины отказа, `canApply` истинно (`StreamEnrollScreenCode.canApply`). Примеры `streamCard leftEnrolling`, `streamLeft leftEnrolling`.
- Документы: `platform/domain/docs/stream.md` § 2 (уход: «ушёл до старта» — запись снова), `platform/domain/docs/peer-review.md` (окно «ушёл» закрывает и повторная запись, дела — там же); `docs/state/` — `bun run docs:gen` (10 файлов).
- e2e `runners/bot/tests/e2e/streams-reenroll.e2e.test.ts`: записался → ушёл до старта (дела окна «ушёл» гостю и ментору) → прощание → «К потоку» → строка и «📝 Записаться» → та же запись «зачислен», дела окна сняты, ментору «Новый студент» второй раз → запуск → `active`, шаг выдан.

**Отступления:**
1. **Отказ `reenroll` в UC недостижим** — запись выбрана по категории «ушёл», переход принимает только её: `throw` с `biome-ignore` ERR-01 по образцу соседних веток того же `execute`, а не `NOT_ABANDONED` в `errors` UC (контракт не расширяется ошибкой, которой нет; `backend/stream/src/student/uc/enroll-student.uc.ts:168-176`).
2. **Новое поле данных карточки** `leftInEnrollment` (бриф поле не называл): `left` описывает идущий и закрытый поток (как ушёл, прогресс, просьба) — в наборе из него нужна одна строка.
3. **Пример `streamLeft left`** получил `isEnrolling: false` — текст снимка прежний.
4. **Сборочный тест** `runners/assembly/tests/open-school-app.student.test.ts` (сверх «тестом прикладного»): только на настоящей шине видны и подписка `peer-review` на `enrolled`, и все четыре потребителя второй `enrolled` одним прогоном; на уровне ER повтор `enrolled` у `fulfillWish` уже был (`fulfill-wish.er.test.ts:230`).

**Проверки.**
- `CI=true bun run check`: база (`952bec77e`, прогон Ф2) — 7395 тестов (сдача Ф2); итог на `fc3c4137a` — 27.3 с, 7424 теста, 0 fail, все шаги без `Exited with code`. Первый прогон того же дерева — красный `tslint` и `gen:e2e` (отказ `reenroll` не из `errors` UC) → отступление 1.
- Красные до кода: домен — 10 fail `TypeError: ar.reenroll is not a function` (`student.ar.reenroll.test.ts`) и 1 «ожидался Ok, получена ошибка STUDENT_LEFT_THIS_STREAM» (правило в наборе); прикладной — 3 fail: `studentId` новой записи вместо прежнего (`Expected "aaaaaaaa-…", Received "01df0a63-…"`) и payload события; `peer-review` — 1 fail `closeReviewTasks` на `enrolled` (`closes()` пуст: событие ушло в ветку отзыва); UI — 5 fail: прощание без `isEnrolling` (2), карточка без `leftInEnrollment` (1), экран записи — `blockReason` `LEFT_THIS_STREAM` вместо пусто (1) и `join` отключена (1).
- Зелёные сразу (страж, не новое поведение): «слово неверно — попытка учтена, запись не тронута» (UC), «новая запись — кампании нет, ничего» (обе ER). `closeLeftCampaign` на `enrolled` в рантайме зелёный сразу — реакция читает те же поля payload; красный по типам: без `enrolled` в `on` — `tsc` TS2345 `"stream.student.enrolled"` не `"stream.student.reinstated"` (`close-left-campaign.er.test.ts:163,178`; проверено, убрав `enrolled` из `on`).
- Сборочный тест и e2e написаны после кода; красный проверен откатом подписки: без `enrolled` в `on` обеих реакций — `expiresAt` окна +7 дн. (`Expected <= now`); без него у `closeReviewTasks` — e2e падает на `settledTaskKinds` (дело «напиши отзыв» у гостя осталось).
- Снимки: `CI=true` до `-u` — прежние не сдвинулись, падала только полнота таблицы (`streamCard leftEnrolling`, `streamLeft leftEnrolling` не в таблице), после строк таблицы — 2 fail «Snapshot creation is disabled». `-u` переставил весь `.snap` — порядок возвращён скриптом по `git show HEAD:…`, разница — ровно две новые записи. Тексты — дословно О-1: карточка `🚪 Ты покинул учёбу в этом потоке — записаться снова можно, пока идёт набор.` и `[📝 Записаться]`; прощание `Ментору придёт уведомление. Захочешь вернуться: в этот поток — запишись снова на карточке потока, пока идёт набор; в другой — открой курс и выбери поток.`
- Шаги у ушедшего в наборе: нет — `create` `steps: []` (`student.ar.ts:339-363`), `drop` шагов не выдаёт, выдаёт запуск (`stream-launch.dcs.ts:40-50`); e2e: после запуска один шаг `issued`.
- Потребители `enrolled` (`bunx dmg-core show open-school/stream/student/enrolled`): `cancelOutsiderTasks`, `wish/fulfillWish`, уведомление `studentEnrolled`; на повторной `enrolled` — успех у всех реакций (сборочный тест), ментору «Новый студент» ещё раз (e2e, SC-9 — «как при записи»).

**Мутации** — `mutations.md`, 2 строки Ф3: 35 мутантов, убито 24, выжило 7, отсеяно типами 4; ложный 1 — текст `throw` недостижимой ветки (`enroll-student.uc.ts:172`). Файлы: `student.ar.ts`, `student.rules.ts`, `backend/stream/…/enroll-student.uc.ts`, `backend/peer-review/…/close-review-tasks.er.ts`, `stream-card.scode.ts`, `stream-left.scode.ts`, `stream-enroll.scode.ts`, `left-lines.ts`, `stream-card.view.ts`, `stream-left.view.ts`. Перепрогон видов и экрана записи со снимками бота (`--tests`) — 16 / 14 / 0 / 2.

**Пробелы:**
1. `stream-enroll.scode.ts:105` `&&`→`||` — `canApply` прошедшего в наборе и ушедшего из идущего не проверялся → `canApply: false` в двух тестах `stream-enroll.scode.test.ts` (`398972759`).
2. 5 выживших в видах (`left-lines.ts:40`, `stream-card.view.ts:135-136`, `stream-left.view.ts:25`) — снимки бота не в выборке инструмента по графу; со снимками убиты (строка 2).

**Удалённые и изменённые тесты.** Удалённых нет.

| Тест | Что защищал | Почему изменён |
|---|---|---|
| `student.rules.test.ts` «выбывший из этого потока — LEFT_THIS_STREAM» | отказ выбывшему | поток — идущий: в наборе теперь ok (новый тест рядом) |
| `student.rules.test.ts` «выбыл из другого потока — ok», «advanced — ok» | ветки `belongsToStream` и категории | поток — идущий: в наборе правило проходит всегда, тест стал бы зелёным при сломанной ветке |
| `stream-enroll.scode.test.ts` «выбыл — LEFT_THIS_STREAM» (данные и доступность) | отказ ушедшему на экране записи | поток — идущий; в наборе — новые тесты «как новичок»; + `canApply: false` |
| `stream-enroll.scode.test.ts` «запись потока завершена (advanced)» | данные прошедшего | + `canApply: false` (мутант) |
| `stream-card.scode.test.ts` «поток в наборе: left нет…» | набор без `left` | + `leftInEnrollment` и доступность «Записаться» |
| `stream-left.scode.test.ts` «поток прочитан — название» | данные прощания | + `isEnrolling` |
| `open-school-bot.preview.test.ts` — таблица снимков | полнота снимков | две новые строки |
| `close-left-campaign.er.test.ts` — помощник `seeded` | кампания пары | исход `never_started` (уход в наборе) |

**Сомнения.**
1. **Стоп по риску «Порядок реакций».** `createStudentCampaign` читает состав потока при создании (`backend/peer-review/src/review-campaign/er/create-student-campaign.er.ts:62-67`), но статус субъекта не смотрит: `StudentFateDqs.forAbandoned` берёт из состава только `neverStarted` (`student-fate.dqs.ts:55-64`). Реакции шина зовёт, не дожидаясь их (`node_modules/dmg-core/docs/guides/event-reaction.md:74`). Если `enrolled` повторной записи обгонит создание кампании по `abandoned`, `closeLeftCampaign` не найдёт окна, а кампания создастся после — у снова зачисленного открыто окно «ушёл» с исходом «забросил» (он уже не «ушёл» → `neverStarted` ложь) и дела «напиши отзыв» ментору и студенту до истечения окна (7 дн.).
   - **A (рекомендую): страж в `createStudentCampaign`.** Субъект в прочитанном составе уже не «ушёл» — кампании нет, успех без записи. Одна ветка и тест ER в `peer-review`, связь та же (состав уже читается); закрывает ту же гонку и у возврата ментором. Цена: правка `peer-review` сверх подписки — бриф её не называет. Откат дешёвый.
   - **B: принять риск строкой долга.** Окно гонки — миллисекунды внутри процесса (реакция стартует сразу после фиксации ухода), а повторная запись — минимум три нажатия человека (прощание → карточка → экран записи → «Записаться»); тот же риск уже есть у возврата («событие обогнало создание», `platform/domain/src/peer-review/review-campaign/er/close-left-campaign.er.ts:5-12`, тот же текст и до Ф3). Последствие при срабатывании — лишнее окно и два дела на 7 дн.
   - **C: своё событие `reenrolled`** — гонку не снимает (та же асинхронность), не рекомендую.
2. Отступление 2 (`leftInEnrollment`) — за менеджером: новое поле экрана.

**Хвосты.**
- Ф4: строка о группе в прощании набора (бриф Ф4: «Набор (Ф3) — его хвост + та же строка о группе»).
- DISC-OS-55 (второй уход окна «ушёл» не открывает) задевает и путь «ушёл в наборе → записался → ушёл снова»: без ментора он стал проще — в итог работы.

#### Ответ на стоп

Решение менеджера — вариант A (отступления 1–4 приняты). `722125498`:
- `StudentFateDqs.stillLeft({ studentId })` — запись события ухода в прочитанном составе всё ещё «ушёл»; записи нет в составе — «ушёл», как прежде (`platform/domain/src/peer-review/review-campaign/student-fate.dqs.ts`).
- `CreateStudentCampaignEr`: событие `abandoned`, а запись уже «зачислен» или «учится» (повторная запись в наборе, возврат ментором) — успех без кампании и без события (`backend/peer-review/src/review-campaign/er/create-student-campaign.er.ts`). Описание Def и JSDoc обеих сторон (`createStudentCampaign`, `closeLeftCampaign`) — гонка закрыта и при возврате ментором; концепция `platform/domain/docs/peer-review.md` § «Открывает реакция»; `docs/state` — `bun run docs:gen`.
- Красные до кода: 4 fail `stillLeft is not a function` (`student-fate.dqs.test.ts`), 2 fail ER «запись в составе — enrolled / active» — кампания создана (`Expected [] , Received [ {…} ]`); «запись — abandoned → кампания never_started» — зелёный сразу (страж прежнего пути).
- Гейт `CI=true bun run check` на дереве `722125498` — 26.7 с, 7431 тест, 0 fail, все шаги без `Exited with code`.

#### Правки ревью

По `reviews/f3-review.md`; V2, V3, V5 не правил (решение менеджера: в итог).

- **V1** `9f794ed1b` — тест ER «completed, запись события в составе — advanced → кампания «завершил» создана» (`create-student-campaign.er.test.ts`, запись субъекта со `studentId` события). Убивает мутант без `!isCompleted &&` (`create-student-campaign.er.ts:82`): ручная мутация — этот тест падает (1 fail, кампании нет), без мутации — 17 pass.
- **Мутации** по ответу на стоп — `mutations.md`, строка `9f794ed1b`: `--base 77a9aec05`, `student-fate.dqs.ts` и `create-student-campaign.er.ts` — 8 мутантов, убито 8, выжило 0.
- **Гейт** `CI=true bun run check` на дереве `9f794ed1b` — 27.4 с, 7432 теста, 0 fail, все шаги без `Exited with code`.
