# Бриф Ф4, домен. Первое слово — на 3-й день

> Вход — [plan.md](../plan.md) § 3 «Остальное в домене», § 4 Ф4, § 5, § 5а, § 6 п. 23; spec К-10, К-15, К-17, SC-3, SC-13. Сверено на `97177e544` (код = `7ac102fb9`), `dmg-core` 0.25.1. Режим — поведение сохраняется (К-15): правится только порог первого дела. Триггеры: data-keeper, security-auditor, architect — нет (§ 6, § 7).

## 1. Границы

**Файлы:** `platform/domain/src/stream/student/student.types.ts:5` (`WARN_AFTER_DAYS`); описания — `student.ar.ts:1891` (комментарий `dueNotices`), `student.events.ts:130` (`inactivityWarning`), `job/inactivity-sweep.job.ts:19`, `er/open-study-stalled-task.er.ts:14`, `stream/stream-tasks.const.ts:15`; концепция `platform/domain/docs/stream.md:75` (§ 6); `docs/state` — `bun run docs:gen`. Тесты — `student.ar.test.ts`, `backend/stream/src/student/job/inactivity-sweep.job.test.ts`.

**Вне фазы (комната UI):** вклад «Учёба стоит» (⚠️, «⏸ Пауза», остаток, «📅»), `lapseWarning` и долг обхода У1, снимки карточек и примеров, e2e, `platform/ui/src/learning/resume-study/study-stalled-task.plug.ts:25`, `:39`, `stalled-data.ts:29` («На 7-й день» — остаётся, SC-13), `platform/ui/docs/learning.md:55` («⏸ Учёба стоит»), удаление D-DEBT-57. Лист голоса — product при выпуске (`plan.md:399`), `path-principles.md` — Ф5.

**Признак:** `git grep -n -E '(^|[^0-9])5-го|5 полных|5 дней в идущем|WARN_AFTER_DAYS' -- platform backend frontend docs` на `97177e544`:
- домен — `stream.md:75`, `stream-tasks.const.ts:15`, `open-study-stalled-task.er.ts:14`, `inactivity-sweep.job.ts:19`, `student.ar.ts:45`, `:1891`, `:1903`, `student.events.ts:130`, `student.types.ts:5`; `docs/state/open-school/stream/events.md:28`, `index.md:133`, `:141`;
- UI — `study-stalled-task.plug.ts:25`, `:39`, `docs/state/openSchoolUi/learning/index.md:60`.

Проба: признак плана `5-го` без `(^|[^0-9])` ловит «в начале 15-го» (`stream.md:23`) — отсюда приставка. Вне путей: `runners/bot/tests/e2e/study-pause.e2e.test.ts:157` («пауза на день с 5-го дня» — день взятия паузы, не порог), `data/courses/steps.json:772`, `data/fullstack-js/…/steps.md:237` (контент курса). Широкий `5-й|5 дн` ловит данные тестов и снимков — не признак.

## 2. Было → станет

- Дело «Учёба стоит» студенту — с 5-го полного дня → с 3-го. Ментору — с 7-го, как было; цепочка срока, «Оставить», конец паузы — без изменений.
- Описания и концепция «с 5-го дня», «5 полных дней», «5 дней» → 3; в ER и концепции — выходы дела с «⏸ Пауза».

## 3. Что уже есть

- Порог — одно место: `dueNotices` `student.ar.ts:1903` (`goes = idle && days >= WARN_AFTER_DAYS`); ментору `:1910` — `goes && days >= REPORT_AFTER_DAYS` (7 > 3, не задет). Константу читает только `student.ar.ts:45` (`git grep -n WARN_AFTER_DAYS -- . ':!work'`).
- **Спайк** (копия дерева в scratchpad, `WARN_AFTER_DAYS = 3`, полный `bun test`): 6795 pass / 8 fail, из них 4 — стенд (`DataDirAudit`, копия без `data/fixtures`), 4 — по порогу: `student.ar.test.ts:1358`, `:1372`, `:1384`, `inactivity-sweep.job.test.ts:252`. Паузы Ф1–Ф3, e2e (`streams-inactivity`, `streams-lapse`, `study-pause` — 18/0), `frontend`, `scripts` — зелёные.
- D-DEBT-57 от домена ничего не ждёт: студент читает `getStudentIdle.lapse` (`get-student-idle.uc.ts:73`, правило `lapseOutlook` `student.ar.ts:706`) — то же поле, что «📅» ментора (`student-idle-task.pcode.ts:130`); «студент и ментор читают одно и то же», с `lapse` — `get-student-idle.uc.test.ts:69`, `:87`. Вклад обычного вида его не берёт (`study-stalled-task.pcode.ts:171`), вид конца паузы берёт (`:217`).
- Долг по узлам: `git grep -n -E 'inactivitySweep|WARN_AFTER|studyStalled|inactivityWarning|openStudyStalledTask' -- docs/roadmap/debt` → T-DEBT-31 (`tests.md:30`, тест вклада — триггер у комнаты UI); T-DEBT-27 строк Ф4 не называет.

## 4. Контракты

Новых форм нет. `WARN_AFTER_DAYS = 3`; `inactivityWarning.days` — от 3.

**Тексты** (смысл; слова — разработчик):
- `student.events.ts:130` — «не занимался 3 полных дня»;
- `inactivity-sweep.job.ts:19`, `stream-tasks.const.ts:15`, `student.ar.ts:1891` — «с 3-го дня»;
- `open-study-stalled-task.er.ts:14` — «не занимается 3 дня…»; выходы — к учёбе, пауза (пока есть остаток), покинуть;
- `stream.md:75` — «с 3-го дня студенту (`inactivityWarning`, дело «⚠️ Учёба стоит» с «К учёбе», «⏸ Пауза» и «Покинуть учёбу»)»; длина листа — 149 строк (DOC-01), правка внутри абзаца.

**К UI (для tech-lead UI; новых полей не нужно):**
1. «📅» обычного вида — `getStudentIdle.lapse` (`warnAt`, `warned`, `recordAt`), тем же полем и правилом, что у ментора; второй вид («Предупреждение было …») — `warned`.
2. Вариант «⏸ Пауза», остаток, «не осталось» — `getStudentIdle.pause` (`offer`, `leftDays`, `termDays`, `noneReason`).
3. `lapseWarning` уже читает `GetStudentIdleUcDef` (`lapse-warning.notification.ts:49`): строка и ссылка паузы — по `pause.offer` (`new` / `extend` / `none`).
4. «На 7-й день о простое узнает ментор» — прежний текст (SC-13); дата есть в `mentorLearnsAt`, если понадобится.

## 5. Случаи

Ритм — пачкой: 4 правки тестов → красный (4 fail) → константа → зелёный → тексты → `docs:gen`. Правка в тестах — только день и имя.

1. **Красный:** `student.ar.test.ts:1358` → «порог 3 дня: в 2 дня 23 ч сообщать нечего, в 3 дня — пора» (`at(3) − 1 ч` — нет, `at(3)` — да). Падает: при пороге 5 `at(3)` — `false`.
2. **Красный:** `:1372` «дни от последней активности по шагам»: шаг завершён `at(3)` → `at(5)` нет (2 дня), `at(6)` да, `inactivityWarning {days: 3}`. Падает: `at(6)` — `false`.
3. **Красный:** `:1384` «completedAt важнее issuedAt»: выдача `at(4)` → `at(6)` нет, `at(7)` да. Падает: `at(7)` — `false`.
4. **Красный (Job, UC):** `inactivity-sweep.job.test.ts:252` → обход на 3-й день — первая запись (`days: 3`), на 4-й — вторая (`days: 3`), отметки `T0 + 3·DAY`, `T0 + 4·DAY`; имя — «на 3-й…, на 4-й…». Падает: на 3-й день событий нет.
5. **Охранный, без правок:** Д-2 `student.ar.test.ts:1315` — ментору с 7-го, на 6-й ничего (К-15). Ручная мутация `REPORT_AFTER_DAYS` 7 → 6 и `mentorDue` без `days >= REPORT_AFTER_DAYS` — Д-2 падает (в сдачу).
6. **Охранный, без правок:** остальные тесты Т3 и пауз (спайк, § 3). Критерий: `git diff --stat 7ac102fb9 -- '*.test.ts'` — только два файла случаев 1–4.

**Не проверяем:** тексты описаний — держит снимок `docs/state` (`docs:gen:check`); первая ночь — Ф7.

**Мутации** — да (порог): `bunx dmg-core mutate --base 7ac102fb9 --report work/works/2026-12-17-study-pause/mutations.md --tests platform/domain/src/stream/student/student.ar.test.ts backend/stream/src/student/job/inactivity-sweep.job.test.ts`; выжившие в строках описаний — «держит снимок».

**Критерии:**
- `bun test platform/domain/src/stream/student backend/stream/src/student` — зелёный; `bun run tslint`; biome затронутых файлов;
- `bun run docs:gen`, затем `docs:gen:check`, `docs:links`, `bunx dmg-core docs --check` — чисто;
- после домена `git grep -n -E '(^|[^0-9])5-го|5 полных|5 дней в идущем' -- platform/domain backend docs/state/open-school` — пусто; после обеих комнат — то же по `platform backend frontend docs`;
- `git grep -n WARN_AFTER_DAYS -- . ':!work'` — три строки, значение 3.

## 6. Данные

Триггера нет: формат записи и поля не меняются. Первая ночь — отметки и дела прежних видов у 3–4-дневных (`plan.md` § 5 «Идущее»); решено A (§ 6 п. 23) — кода «с даты выпуска» нет; число сверяет Ф7 (`pause-preview`).

## 7. Доступ

Триггера нет: вызывающих, политик и полей чтений фаза не добавляет.

## 8. Решено без человека, риски, вопросы

**Решено без человека:**
1. Признак — `(^|[^0-9])5-го` (проба § 1). Критерий — по `platform backend frontend docs`; `runners` и `data` вне его: имя e2e — день паузы, `data` — контент курса. Переиграть дёшево.
2. Т3, зелёные при пороге 3 (Д-2 `:1315`, `:1349`, `inactivity-sweep.job.test.ts:47`), не правятся, хотя в именах «5-й день»: они держат цепочку, а не порог (К-15). Переименовать — дёшево.
3. ER и концепция называют третий выход «⏸ Пауза», концепция — значок ⚠️ (вклад UI Ф4). Переиграть дёшево.

**Риски.** Комната UI выберет другой значок — строку `stream.md:75` правит она же, концепция с вкладом в одном выпуске.

**Вопросы менеджеру:**
1. **D-DEBT-57.** Критерий снятия — «тест вклада и снимок» (`docs/roadmap/debt/product.md:139`), их делает комната UI, ей и удалять запись в своём коммите. Строка домена в `tasks.md:50` («D-DEBT-57») — только подтверждение данных (§ 3). Критерий плана «`git grep "D-DEBT-57" -- docs` — только журнал и архив» не выполнится: шапка «Последний выданный ID: D-DEBT-57» (`product.md:7`) остаётся (`numbering.md:9`). Предлагаю критерий: «только `product.md:7`». Согласен? *(Ответ § 9: да — «только журнал, архив и шапка `product.md:7`».)*

## 9. Вердикты

**Менеджер:** вопрос § 8 — да: D-DEBT-57 удаляет комната UI своим коммитом, критерий — «`git grep D-DEBT-57 -- docs` — только журнал, архив и шапка `product.md:7`»; «Решено без человека» 1–3 — принято; data-keeper, security-auditor — триггеров нет, не зовём.

- **tech-lead UI:** замечание — данных хватает, новых полей нет, правило домена UI не считает; граница § 1 верна (`study-stalled-task.plug.ts:25`, `:39`; `docs/state/openSchoolUi/learning/index.md:60` уходит `docs:gen` комнаты UI). → tech-lead домена: § 4 п. 3 — «без `current`» лишнее, `lapseWarning` выбирает строку только по `offer` (`new` / `extend` / `none`). → менеджеру (бриф UI): обычный вид дела получает только `offer: new` или `none` (`no_left`) — видимость `pause` по `offer === 'new'` (`study-stalled-task.pcode.ts:84`), `leftLine`/`lapseLine` — общим методом с видом конца паузы, `calmLine` по `offer` (К-12); `lapseWarning` — `offer`, `leftDays` в данные, `PauseTermScreenDef` в статические `links()` Def (`lapse-warning.notification.ts:67`) и в `links()` кода между «К учёбе» и «Покинуть», описание `:46`; «узнает ментор» — прежний `mentorSoon`; без зоны человека «📅» нет.

## 10. Сдача

**Статус:** готово, гейт фазы — за менеджером. Сделано всё из § 4 и случаи 1–6. Ритм — пачкой (§ 5). Работа шла на базе `7ac102fb9`, рабочая копия, без коммита. Новых тестов нет — правлены день и имя в четырёх тестах Т3.

**Красные запуски** (`bun test student.ar.test.ts inactivity-sweep.job.test.ts` после правки тестов, до константы — 322 pass / 4 fail):

| Случай | Тест | Падение |
|---|---|---|
| 1 | `student.ar.test.ts` «порог 3 дня…» | `at(3)`: `Expected: true, Received: false` |
| 2 | `student.ar.test.ts` «дни считаются от последней активности по шагам» | `at(6)`: `Expected: true, Received: false` |
| 3 | `student.ar.test.ts` «completedAt важнее issuedAt» | `at(7)`: `Expected: true, Received: false` |
| 4 | `inactivity-sweep.job.test.ts` «…на 3-й день… на 4-й…» | на 3-й день событий нет (`Received` — `[]`) |

Падения — по существу (порог 5), а не из-за опечатки. После `WARN_AFTER_DAYS = 3`: `bun test platform/domain/src/stream/student backend/stream/src/student` — 866/0.

**Охранные — ручные мутации** (каждая правка возвращена, `git diff` кода — только константа и комментарий):
- 5, Д-2 — прогон `bun test platform/domain/src/stream/student/student.ar.test.ts`. `REPORT_AFTER_DAYS` 7 → 6 — 2 fail (Д-2 и «состояние простоя»). `mentorDue` без `days >= REPORT_AFTER_DAYS` (`student.ar.ts:1910`) — 3 fail (Д-2 и ещё два). В двух файлах брифа выходит 3 и 7 fail (ревью, заметка 2).
- Порог — прогон `bun test platform/domain/src/stream/student/student.ar.test.ts backend/stream/src/student/job/inactivity-sweep.job.test.ts`. `WARN_AFTER_DAYS` 3 → 2 — 5 fail, 3 → 4 — 4 fail (случаи 1–4).
- 6. `git diff --stat 7ac102fb9 -- '*.test.ts'` — только два файла случаев 1–4.

**Отступления от брифа:** нет.

**Проверки** (шаг, не гейт):
- `test:w`: `platform/domain` 1740/0, `backend/stream` 708/0;
- e2e `streams-inactivity`, `streams-lapse`, `study-pause` — 18/0;
- `bun run tslint` — 0 ошибок;
- biome 8 затронутых файлов — чисто;
- `docs:gen` записал 2 файла (`docs/state/open-school/stream/events.md`, `index.md`);
- `docs:gen:check`, `docs:links`, `arch:check`, `bunx dmg-core docs --check` — чисто;
- полный `bun test` — гейт, не запускал.

**Места правки по признаку:**
- `git grep -n -E '(^|[^0-9])5-го|5 полных|5 дней в идущем' -- platform/domain backend docs/state/open-school` — пусто.
- По `platform backend frontend docs` остаются только места комнаты UI: `study-stalled-task.plug.ts:25`, `:39`, `docs/state/openSchoolUi/learning/index.md:60`.
- `git grep -n WARN_AFTER_DAYS -- . ':!work'` — три строки, значение 3.

**Мутации** — строка в `mutations.md`: `--base 7ac102fb9` с `--tests` двух файлов, 0 мутантов. Мутатор не трогает числовой литерал константы, а описания и комментарий — тексты. Порог держат ручные мутации выше.

**Крайние случаи:** граница порога (2 дня 23 ч / 3 дня), отсчёт от шага и от выдачи, две записи с разным началом, ментору с 7-го (6-й — ничего). **Лишних тестов нет:**
- случай 1 держит границу;
- 2 — отсчёт от завершения шага и `days` события;
- 3 — максимум активности;
- 4 — свой отсчёт у каждой записи в Job;
- Д-2 — порог ментора.

Удалённых тестов нет.

**Сомнения ревьюеру:**
1. В Д-2 (`student.ar.test.ts:1315`), `:1349` и `inactivity-sweep.job.test.ts:47` в именах «5-й день» — решено без человека, п. 2. Мешает: читатель может принять 5-й день за порог. Альтернатива — сдвинуть данные на 3-й день. Цена — правка зелёной характеризации против К-15.
2. В описании ER (`open-study-stalled-task.er.ts:14`) пауза названа «пока она осталась в потоке» (К-12). Вид дела конца паузы предлагает и продление — описание этого не различает.

**Хвосты:**
- У `dmg-core mutate` нет мутаций числовых литералов (порог, граница; список `SWAPS` — `node_modules/dmg-core/src/cli/mutate/mutants.ts:31`). Правка константы даёт 0 мутантов, защиту видно только ручной мутацией. Кандидат заявки `dmg-core` — координатору.
- Признак плана `5-го` ловил «15-го». Проба признака до брифа это показала (лист tech-lead проекта, «Признак поиска… с пробой») — правило сработало.

### После ревью

Правки по `reviews/f4-domain-review.md` на базе `f52b00d10`, без коммита.

- **П. 1 — «5/7» → «3/7»:** `platform/domain/docs/stream.md:79`, `platform/domain/src/stream/student/student.ar.ts:311`, `job/inactivity-sweep.job.ts:10`.
  - Признак шире: `git grep -n -E '5/7|пят(и|ый|ого|ом)|(^|[^0-9.,])5 (дн|полн|сут)|(^|[^0-9])5-(й|го|м)|5 или 7|5 и 7' -- platform/domain backend docs/state/open-school docs/decisions.md docs/guides`, плюс `пять|порог\w* 5|5 дней|5d\b`.
  - Новых мест порога в прод-коде и документах нет. Остальное — имена и данные тестов (ниже), примеры срока `5d` (`study-term.ts`) и «пяти текстов» (`stream-fields.ts:82`) — не порог.
- **Тот же класс в тестах.** Комментарии `student.ar.test.ts:2965`, `inactivity-sweep.job.test.ts:302` и имя Д-11 (`student.ar.test.ts:3128`): «отметки 5/7» → «отметки студента и ментора». Данные `sentAt` там — 5-й и 7-й день, поэтому «3/7» рядом с ними читалось бы как расхождение.
- **Сомнение 1 — имена переименованы, данные не тронуты** (К-15 — о поведении):
  - Д-2 → «первый обход на 5-й день (порог пройден) — …»;
  - `:1349` → «обход пропустил дни с 3-го по 6-й — на 7-й обе отметки…»;
  - `inactivity-sweep.job.test.ts:47` → «…первый обход на 5-й день — два inactivityWarning…».
  - «Решено без человека», п. 2 переигран так.
- **Сомнение 2:** описание ER — «взять или продлить паузу (пока она осталась в потоке)»; `docs:gen` переписал `docs/state/open-school/stream/index.md`.
- **Заметки 2–3** — к числам ручных мутаций дописаны команды прогона, хвост `mutate` уточнён (выше).
- **Проверки:**
  - `test:w` `platform/domain` 1740/0, `backend/stream` 708/0;
  - `tslint` — 0 ошибок;
  - biome 5 файлов — чисто;
  - `docs:gen:check`, `docs:links`, `bunx dmg-core docs --check` — чисто;
  - `git grep -n -E '(^|[^0-9])5-го|5 полных|5 дней в идущем|5/7' -- platform backend frontend docs` — пусто.
  - Мутации не повторял: правка — комментарии, имена тестов и текст описания.
- **Хвост (tech-lead).** Проба признака в брифе ловила лишнее («15-го»), но не другие записи числа («5/7»; она есть в `reviews/facts.md:104`). Проба должна идти в обе стороны: что признак снимает лишнего и какими ещё словами записано то же знание.
