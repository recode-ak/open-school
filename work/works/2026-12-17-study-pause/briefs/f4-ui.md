# Бриф Ф4, UI. «⏸ Пауза» в деле «Учёба стоит» и в предупреждении

> Вход — [plan.md](../plan.md) § 3 «UI: устройство», § 4 Ф4 «UI», § 5, § 5а, § 6 п. 18; домен — [f4-domain.md](./f4-domain.md) § 4 «К UI», § 9, § 10; тексты — spec SC-3, SC-4, SC-9 шаг 3, SC-13; К-2, К-10, К-12, К-17. Сверено на `ee1792b47`, `dmg-ui` 0.46.0. Режим — новое поведение; без паузы — сохраняется (К-15).

## 1. Границы

**Узлы:** `openSchoolUi/learning/studyStalledTask`, `openSchoolUi/streams/lapseWarning`; цель ссылки — `openSchoolUi/learning/pauseTerm` (не меняется).

**Файлы:** `platform/ui/src/learning/resume-study/{study-stalled-task.plug.ts,stalled-data.ts}`, `frontend/learning/logic/src/resume-study/study-stalled-task.pcode{,.test}.ts`; `platform/ui/src/streams/manage-stream/lapse-warning.notification.ts`, `frontend/streams/{logic,chat}/src/manage-stream/lapse-warning.{ncode,ncode.test,view}.ts`; снимки `runners/bot/src/ui/` (превью, карточки дел); e2e `study-pause`, ожидания `streams-inactivity` Е-1 (`:69`, `:218`, `:225`) и `streams-lapse` Л-2 (`:268`); `scripts/snapshot-literal-scanner.ts:53-61`; реестры долга и документы § 7.

**Вне фазы:** перевод тестов вклада и `streams-inactivity` целиком — т15; лист голоса (`voice.md:41`) — product при выпуске (`plan.md:399`); `studentKept` — Ф6; домен.

**Признаки** (на `ee1792b47`): `git grep -n -E '(^|[^0-9])5-го|5 полных|5 дней в идущем' -- platform backend frontend docs` → `plug.ts:25`, `:39`, `docs/state/openSchoolUi/learning/index.md:60`; `git grep -n "⏸ Учёба в потоке" -- platform/ui/src frontend` → `stalled-data.ts:9`, `pcode.test.ts:146`, `:171`; `git grep -n "⏸ Учёба стоит" -- platform docs ':!docs/state'` → `platform/ui/docs/learning.md:55`, `tasks.md:11`, `product.md:141`, `:144` (D-DEBT-57), `voice.md:41` (вне фазы).

## 2. Было → станет

- Дело обычного вида: «⏸ …», два выхода → «⚠️ …», «⏸ Пауза» при остатке, остаток или «не осталось», «📅» двух видов (SC-3).
- `lapseWarning`: две ссылки → при `offer ≠ none` строка паузы и «⏸ Пауза» между «К учёбе» и «Покинуть учёбу» (SC-4; в день после паузы — «можно продлить паузу», SC-9 шаг 3).

## 3. Что уже есть

- Вид конца паузы (Ф2): остаток и «📅» — `study-stalled-task.pcode.ts:210-228`, данные — `getStudentIdle.pause`, `.lapse` (тем же полем «📅» ментора, `student-idle-task.pcode.ts:127`); тексты — `PAUSE_TEXTS.left`/`noneLeft` (`pause-data.ts:8`, `:10`), `STALLED_TEXTS.lapseAhead`/`lapseWarned`.
- Вариант `pause` и переход на `pauseTerm` уже есть (`plug.ts:144`, `pcode.ts:75`); видимость — только у конца паузы (`pcode.ts:84`).
- В деле `offer: none` — только `no_left`: дело ждёт при `studyGoes` (`student.ar.ts:1765`), прочие причины `pauseBlock` (`:1678-1682`) не наступают.
- Образцы тестов: «📅» и хозяин-уведомление — `student-idle-task.pcode.test.ts:191-247`; `TaskCaseHost.caseOf` (`frontend/app/src/task-case-host.test-kit.ts:149`); e2e — `study-pause.e2e.test.ts:133` (`world.settled()`, `openTasksOf`).
- Долг: D-DEBT-57 (`product.md:139`), T-DEBT-31 (`tests.md:30`) — закрываются; C-DEBT-119 (`code.md:178`) — расширяется.

## 4. Контракты

**Вклад.** `STALLED_TEXTS.title` — «⚠️ Учёба в потоке «{streamTitle}» стоит {days} дн.»; + `calmPause` — «Если сейчас не до неё — это нормально: можно взять паузу или покинуть учёбу и вернуться потом в другой поток.» (SC-3); `calm` — при `offer: none`. `stalledLines` получает зону: `calmLine` по `offer`, `leftLine` и `lapseLine` — **общими методами с видом конца паузы** (`leftDays > 0` → `left`, иначе `noneLeft`; «📅» по `warned`, без зоны или без `lapse` — пусто). **По В1 — B:** новый вариант `take` («⏸ Пауза», «что будет» — SC-3: «выберешь срок; пока она идёт, о простое не напишем»; `to` `pauseTerm`) — обычный вид при `offer === 'new'`; `pause` и `extend` вида конца паузы — как есть. Def: описание и JSDoc — «с 3-го дня»; описания `calmLine`, `leftLine`, `lapseLine` — под оба вида. Прежние ключи вариантов, `name`, поля `data` — без изменений.

**`lapseWarning`.** `data` + `pause?: { offer: 'new' | 'extend', leftDays }` — только при удачном чтении и `offer ≠ none`. `links()` Def — + `{ screen: PauseTermScreenDef, label: '⏸ Пауза' }` перед карточкой потока; кода — `PauseTermScreenDef.at({ streamId, studentId })` между «К учёбе» и карточкой при `data.pause`. Вид — после строки «Через 2 дня…»: «Если сейчас не до учёбы — можно взять паузу: в потоке на неё осталось {N} дн.» / «…можно продлить паузу…» по `offer`. Описание Def — + строка и ссылка паузы. Примеры + `pause` (SC-4) и `pauseExtend` (SC-9 шаг 3: «не считая паузы по 1 янв.», 16 дн.); прежние — без изменений.

**C-DEBT-120** (`code.md`, шапка → C-DEBT-120): ссылка паузы всегда «⏸ Пауза». Место — `platform/ui/src/streams/manage-stream/lapse-warning.notification.ts`; Признак — `screen: PauseTermScreenDef`; Корень — `platform/ui/src/**/*.notification.ts` (второй случай — `studentKept` Ф6 — краснеет ARC-12); Причина — `node_modules/dmg-ui/packages/core/src/manifest/notification-def.ts:108` (подпись — первой ссылки на экран), У1; Триггер — второй случай подписи по данным или ответ `dmg-ui` на DISC-UI-81; Критерий снятия — «⏸ Продлить паузу» в предупреждении дня после паузы (SC-9 шаг 3), признака в Месте нет.

**C-DEBT-119:** Место + `frontend/learning/logic/src/resume-study/study-stalled-task.pcode.ts` (`calmLine`, `leftLine`, `lapseLine`, заголовок по виду); Признак — группа + `calm|left`; Корень — `frontend/{streams,peer-review,questionnaire,learning}/logic/src/**/*.pcode.ts`; фраза «в Место не взят…» в Причине — снять. Проба (`git grep -E` на `ee1792b47` по всем `frontend/*/logic/src/**/*.pcode.ts`) — только файлы Места.

**T-DEBT-31:** З-8 — смыслом (§ 5, 6); `KNOWN_SNAPSHOT_LITERALS` → `{}`, комментарий `:53-58`; запись `tests.md:30-34` — удалить; упоминания — `docs/decisions.md:452`, `docs/guides/architecture/rules.md:40` (храповик пуст, без ID). **D-DEBT-57** — удалить `product.md:139-144`.

## 5. Случаи

Пачкой; красный — «нет варианта, строки, ссылки, поля».

1. Обычный вид при остатке (`NO_PAUSE`): действия `study`, `take`, `drop` (`caseOf`); `calmLine` — `STALLED_TEXTS.calmPause`, `leftLine` — `PAUSE_TEXTS.left` (30 из 30), `title` — `STALLED_TEXTS.title`. Красный: нет `take`.
2. Без остатка (`none`, `no_left`): `study`, `drop`; `leftLine` — `noneLeft`, `calmLine` — `calm`. Красный: `leftLine` пуст.
3. «📅» (`it.each`): `warned: false` — обе даты наперёд, `true` — «было …»; regex по дням (образец `student-idle-task.pcode.test.ts:191`); `lapse` нет — пусто. Красный: `lapseLine` пуст.
4. Хозяин «уведомление» (`host: 'notification'`): `lapse` есть — `lapseLine` пуст.
5. `take` обычного вида → `pauseTerm` своей записи, UC не вызван — строка в `test.each` `:413`; у конца паузы `take` нет — строки `test.each` `:376` (варианты по `offer`) прежние.
6. Прежние тесты вклада: З-8 первый — без `toEqual` карточки: действия через `caseOf`, строки — константами вне `expect`, чтения по разу (T-DEBT-31); З-8 второй, З-9 — ожидания `lines`/`facts` под пояснение и остаток; «вариантов паузы нет: они — Ф4» (`:402`) — удалить (→ случай 1).
7. `lapseWarning` код: `offer: new` и `extend` — `pause` в данных, ссылки `[шаг, pauseTerm, карточка]`; `none` и отказ чтения простоя — ни поля, ни ссылки. Н-1 — ожидания с `pause` (`NO_PAUSE` — `new`). Красный: ссылки нет.
8. Превью (`-u` только его файла): + `lapseWarning pause`, `pauseExtend`; прочие записи — без изменений.
9. Карточки дел (`-u` только их файла): «ментор ещё не знает…» + `lapse` — ⚠️, пояснение, остаток, «📅», «⏸ Пауза» (`take`); записи конца паузы — без изменений; «минимум…» + `no_left` — ⚠️, «не осталось». Имена случаев и «📋 Новое дело» — прежние.
10. e2e `study-pause`: 5-й день, обход → «Новое дело» «учёба … стоит» → «▶️ К задаче» → «⏸ Пауза» → «Неделя» → итог; `await world.settled()`; `openTasksOf` — 0. Литералы — вне `expect`.
11. e2e прежние — только ожидания, которые меняет фаза: Е-1 — заголовок ⚠️, ряд `[TO_STUDY, PAUSE, DROP]`; Л-2 — ряды `[[TO_STUDY], [PAUSE], [DROP]]`.

Не повторяем: `offer` и прогноз — домен; тексты — снимки. **Мутации** — да (видимость, выбор строк, ссылка): `bunx dmg-core mutate --base ee1792b47 --report work/works/2026-12-17-study-pause/mutations.md --tests <тесты случаев 1–7>`.

## 6. Критерии приёмки

Случаи 1–11 зелёные; признаки § 1 — пусто (кроме `voice.md:41`); `git grep -n "lapse-warning.notification" -- docs/roadmap/debt/code.md` — запись C-DEBT-120; `git grep -n "D-DEBT-57" -- docs` — только `product.md:7`; `git grep -n "T-DEBT-31" -- . ':!work'` — пусто; `bunx dmg-core show openSchoolUi/streams/lapseWarning` — 4 ссылки, среди них `openSchoolUi/learning/pauseTerm`; data-keeper на коммите: `git diff ef6251943 <коммит> -- platform/ui/src | grep '^-' | grep -E "name:|params|^-    [a-zA-Z]+: \{$"` — пусто; `bun run tslint`, `bun run arch:check` (ARC-12, D-OS-22), `bun run docs:gen`, `bunx dmg-core docs --check`; UI-13, UI-44, D-OS-20, D-OS-22.

## 7. Документы

`platform/ui/docs/learning.md:55` — «⚠️ Учёба стоит», «⏸ Пауза» обычного вида, остаток, «📅»; `:17` — вход `takePause` + ссылка `lapseWarning`; `platform/ui/docs/streams.md:60` — ссылка «⏸ Пауза» в предупреждении; `platform/ui/docs/tasks.md:11` — ⚠️; `stream.md:75` — уже ⚠️ (домен); долг § 4; `docs:gen`.

## 8. Не покрыто платформой

Подпись ссылки по данным — обход, C-DEBT-120. Ветки текста вклада — C-DEBT-119 (R-63).

## 9. Данные, доступ

**data-keeper — нет:** `name`, `params`, ключи вариантов и действий прежние; ссылка — на прежний экран; данных уведомления в снимке беседы нет (plan § 5). **security-auditor — нет:** новых вызывающих нет; остаток — `getStudentIdle` от имени студента-получателя (`canSeeIdle`); `pauseTerm` — `canPause` (plan § 5а).

## 10. Решено без человека

1. Остаток — по `leftDays`: иное `none` в деле не наступает (§ 3) → дёшево.
2. `pause`, `extend` — прежние условия; `take` — обычный вид и `offer: new` (В1 — B) → дёшево.
3. `long` прежний: строка паузы до лимита не доводит → дёшево.
4. Корень C-DEBT-120 — все уведомления: второй случай ловит машина → дёшево.

**Риск:** остаток в предупреждении — на момент доставки.

## 11. Вопросы менеджеру

- **В1.** «Что будет» варианта `pause` статично на оба вида, а spec различает: SC-3 — «выберешь срок; пока она идёт, о простое не напишем», SC-9 — «…; это будет новая пауза». **A (рекомендую):** текст SC-3 на оба; в снимке карточек меняется строка случая «конец паузы, назавтра» (новизна сказана в пояснении «снова взять паузу»). B — свой вариант `take` для обычного вида (второй вариант на тот же экран). C — «новая пауза» на оба: обычный вид расходится с SC-3.
- **В2.** Ожидания Е-1 и Л-2 (случай 11) — в Ф4: без них e2e красные; перевод — т15. Согласен?

## 12. Вердикты

**Менеджер:** В1 — **B**: свой вариант `take` (обычный вид, текст SC-3) рядом с прежним `pause` (вид конца паузы со следующего дня, текст SC-9 — без изменений): оба текста утверждённой spec держатся, снимок Ф2 не меняется; новый ключ варианта законен (критерий data-keeper — не удаляются ключи). A менял бы утверждённый текст SC-9 без его владельца (ux, voice) → переиграть на A — дёшево, через ux. В2 — да: в Е-1 и Л-2 правятся только ожидания, которые сдвигает фаза (⚠️, ряд с «⏸ Пауза»), + по ревью домена Е-1 `streams-inactivity.e2e.test.ts:102`, `:203` «5-й день» как день первого дела → 3-й день (или имя); перевод — т15. C-DEBT-120, расширение C-DEBT-119, закрытие T-DEBT-31 (с упоминаниями `decisions.md:452`, `rules.md:40`, комментарий сканера) и удаление D-DEBT-57 — принято. data-keeper, security-auditor — не зовём (`name`, `params`, прежние ключи целы; новых вызывающих и сведений нет). Размер 10 343 знака — принят с остатком (R-56).

## 13. Сдача

**Статус:** готово, гейт фазы — за менеджером; без коммита. Сделано § 4 (по В1 — B: вариант `take`), случаи 1–11, документы § 7, долг (C-DEBT-120 заведён, C-DEBT-119 расширен, T-DEBT-31 и D-DEBT-57 удалены). Домен не тронут.

**Красные запуски** (описание — шаг 2, раньше тестов):

| Случай | Команда | Падение |
|---|---|---|
| 1–6 | `bun test frontend/learning/logic/src/resume-study/study-stalled-task.pcode.test.ts` | первый прогон — 25 fail: `CodeDefect: код вклада не задал go варианту-переходу take` (отказ загрузки маскирует всё); после проводки `go.take` — 9 fail: З-8 ×2, З-9 (пояснение без паузы, остатка нет), конец паузы ×3 и `no_left` (`take` виден без условия), «📅» ×2 (`lapseLine` пуст) |
| 7 | `bun test frontend/streams/logic/src/manage-stream/lapse-warning.ncode.test.ts` | 5 fail: нет `pause` в данных, нет `pauseTerm` в ссылках |
| 8 | `bun test runners/bot/src/ui/open-school-bot.preview.test.ts` | 1 fail «полнота»: `lapseWarning pause`, `pauseExtend` вне таблицы |
| 9 | `bun test runners/bot/src/ui/open-school-bot-task-cards.test.ts` | 2 fail — две карточки `stream.studyStalled` |
| 11 | e2e `streams-inactivity`, `streams-lapse` | Е-1, Л-2: ряды без «⏸ Пауза», заголовок «⏸» |
| 10 | e2e зелёный с первого прогона (после кода) | ручная мутация `take` → `Visible.when(false)`: «нет кнопки «⏸ Пауза» в чате»; ссылка `pauseTerm` снята из `links()` кода — Л-2 падает |

Охранные с первого прогона: хозяин «уведомление» — «📅» нет (держит `mutate`, 0 выживших); `take` → `pauseTerm` — проводка.

**Отступления:**
- По В1 — B вместо контракта § 4 «видимость `pause` по `offer`»: `take` — `pauseLastDay === undefined && offer === 'new'`, `pause` и `extend` — прежние.
- В описании и примере `lapseWarning` нет ID долга: ARC-12 пускает ID в код только в `biome-ignore`; там «долг кода» / «подпись ссылки одна на экран».
- Е-1 (`streams-inactivity`): по ревью домена переименован («первый обход на 5-й день (порог — 3-й)»), комментарии `:38`, `:195`; сдвиг на 3-й день не делал — он сдвигает данные всего файла (ментор, «Оставить»), это т15.
- `open-school-bot.preview.test.ts` — две строки таблицы снимков (иначе тест полноты).

**Снимки** (`-u` по одному файлу, порядок записей — из `HEAD`: `/tmp/claude-1000/s/665462691447/scratchpad/snapmerge.py`; `-u` переставлял записи `studentIdle` «после паузы» — возвращены на место):
- карточки дел: изменены 2 записи, снятых строк 4 — оба заголовка «⏸ Учёба…» → «⚠️», пояснение без паузы → с паузой, ряд `[▶️ К учёбе] [🚪 Покинуть учёбу]` → с «⏸ Пауза»; добавлены строки остатка, «📅», «⏸ Пауза — …»; «📋 Новое дело» и записи конца паузы — без изменений;
- превью: снятых строк 0, добавлено 2 записи (`lapseWarning pause`, `pauseExtend`), прочие без изменений.

**Проверки** (шаг): `lint`, `tslint`, `arch:check` (0), `docs:check`, `docs:links`, `docs:gen:check` — чисто; `docs:gen` — 6 файлов `docs/state`; `test:w` — `frontend/learning/logic` 354/0, `frontend/streams/logic` 716/0, `frontend/streams/chat` 39/0, `frontend/learning/chat` 69/0, `platform/ui` 2/0; `scripts/snapshot-literal-scanner.test.ts` 25/0; `bun test runners/bot/src/ui/` + e2e `study-pause`, `streams-lapse`, `streams-inactivity`, `tasks`, `study-hub` — 901/0, 526 снимков. Полный `bun test` — гейт, не запускал.

**Критерии § 6** (рабочая копия): признаки § 1 — пусто, кроме `voice.md:41`; C-DEBT-120 — `code.md:187`; `D-DEBT-57` — только `product.md:7`; `T-DEBT-31` вне `work` — пусто; `bunx dmg-core show openSchoolUi/streams/lapseWarning` — 4 ссылки, с `openSchoolUi/learning/pauseTerm`; data-keeper — команда § 6 по рабочей копии пусто (на коммите — за менеджером).

**Мутации** (`mutations.md`, 2 строки): код вклада и `lapseWarning` — 17/15/0, 2 отсеяно типами; вид `lapseWarning` — 1/1/0 + ручная мутация выбора «продлить»/«взять» — 2 fail. Описания и тексты Def — держат снимки.

**Ответы.** Крайние случаи: остаток есть / нет (`no_left`); «📅» до и после предупреждения, без прогноза, без зоны; вид конца паузы — `take` скрыт при любом `offer`; предупреждение — `new`, `extend`, `none`, отказ чтения, без шага. Лишних тестов нет: удалён «вариантов паузы нет: они — Ф4» (поведение сменилось → случай 1); тексты — снимки, выбор — тесты кода, путь — один новый e2e.

**Сомнения ревьюеру:**
1. Два варианта с подписью «⏸ Пауза» (`take`, `pause`) на один экран — видны по виду дела взаимоисключающе; ревью стоит проверить, что вместе их не бывает (условие по `pauseLastDay`).
2. `leftLine` при `offer: none` с остатком > 0 показал бы «осталось N» без варианта — в деле недостижимо (§ 3), кодом не охранено.

**Хвосты:**
- Новый вариант-переход без `go` ломает загрузку всего вклада (`CodeDefect`) и маскирует красные — как в Ф3 (UI-06): лист брифа не напоминает «новый вариант → проводка до красных».
- `bun test -u` переставляет записи и в снимке карточек дел, не только в превью.
