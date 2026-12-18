# Ревью Ф5 — «Пауза» — одно значение (коммит `82816c572`)

*reviewer, отдельная комната. Режим: новое поведение; без паузы поведение сохраняется (К-15), кроме слов SC-14 и К-5а. Смотрел `git diff 9d652aa6d 82816c572` на снимке коммита (`/tmp/claude-1000/s/052267376325/scratchpad/review-f5`, detached, свой `node_modules`). Против чего: бриф `briefs/f5.md` (§ 1–12; утверждения § 13 проверены, а не приняты), `plan.md` § 3 («Чтения», контракт, «UI: устройство»), § 4 Ф5, § 5, § 5а; spec SC-12, SC-14, К-5, К-5а, К-11, К-15.*

## Что проверено

- **Полный гейт на снимке** — `flock /tmp/open-school-check.lock bun run check`, выход 0, 34 с:
  - `docs:check` — 191 документ, `docs:links` — 2313, `docs:gen:check` — 308 файлов, расхождений нет;
  - `lint` — 2344 файла, `tslint` — 0, `arch:check` — 0 по open-school и project (D-OS-20, D-OS-22);
  - `gen:e2e` — 5/0; `test` — 6857 pass / 0 fail, 530 снимков.
  
  `bunx dmg-core docs --check` — чисто. После всех прогонов `git status` снимка: только `bun.lock` от `bun install` снимка, снимки не записаны (`-u` и `--ci` не запускал).
- **Критерий data-keeper — на коммите:**
  - `git diff ef6251943 82816c572 -- platform/ui/src | grep '^-' | grep -E "name:|params|^-    [a-zA-Z]+: \{$"` — пусто;
  - `git diff --stat 9d652aa6d 82816c572 -- '*.state.ts'` — пусто;
  - `git grep -E "lagReason|LagReason|LagInfo|standing|afterPause|pauseLastDay" 82816c572 -- '*.state.ts' 'backend/**/infra/**' '*.events.ts' '*.event.ts'` — пусто. `LagReasonVo` живёт только в `LagInfoVo` и `StudentCardVo` (`student.types.ts:212`, `:229`, `:317`), а их берут только выходы чтений и DQS. В `data/` ключа `lagReason` нет.
  - Из Def убраны только значения перечней в данных экранов (`pause`, `longPause`). Данные экрана в снимке беседы не лежат (plan § 5).
- **Признаки § 1 после фазы** (на `82816c572`):
  - узкий признак старого слова, `longPause`, «⏸» не паузы — пусто;
  - `git grep -n "⏸" -- frontend platform/ui/src ':!*.test.ts' ':!*.snap'` — 61 строка, все просмотрены: каждая про паузу студента (вариант и экран срока, «На паузе по», «Паузы в потоке», «Была пауза», уведомление ментору, значок `paused`), один JSDoc `program-marks.ts:15` объясняет, почему «📍»;
  - документный признак — только `decisions.md:452` (имя работы);
  - `'pause'` — 8 строк паузы, ровно список брифа;
  - `git grep -n "study-progress" -- docs/roadmap/debt/code.md` — пусто; запись C-DEBT-112 на месте (`code.md:118`); `\bS0[2-7]\b` в `frontend/learning` — пусто.
- **Проба признака в обе стороны.**
  - *Лишнее:* узкий признак «пауза по ${…}» (`stream-compare.view.ts:24`) не берёт. «Пауза в учёбе» без «⚠️» — подпись сторис `takePause` и комментарии тестов паузы, это пауза.
  - *Тем же знанием, мимо признака* (PCRE `долг\S* пауз|пауз\S* \d+ дн|пауза в учёбе:|пауза или темп` по всему дереву без `work`, `authoring`, `CHANGELOG`, снимков; `\bpause\b` в `frontend/{streams,app,profile,mentoring}`; потребители `standing`, `lagLevel`, `lagReason`, `hoursSinceLastActivity`): старого смысла не осталось.
  - Найдено другое: сортировка «по последнему занятию» ставит запись на паузе по часам простоя без пауз (п. 4) и вторая сборка «не считая паузы по» (п. 3).
- **Снимок превью против `9d652aa6d`.** Скрипт сравнивает записи `exports[...]`: было 479, стало 483.
  - снятых записей нет;
  - изменено 13 — ровно список случая 17;
  - добавлено 4: `studyProgress paused` — после `noSessions`, `studentCard byStreamPaused`, `byStreamIdleSince` — после `byStreamStudyingGuest`, `byPersonLeftPauses` — после `byPersonLeft`;
  - порядок прежних записей тот же;
  - строки диффа: −23 / +118 (без пустых; `numstat` 147 / 23).
  
  Снятые строки — только прежний смысл: «⏸ Остановился», «Пауза в учёбе»/«Долгая пауза», «· пауза N дн.», прежняя легенда, «⏸ Срок без занятий». `profileMentoring` и карточки дел не тронуты, другие `.snap` в диффе отсутствуют.
- **Граф полными id** (`bunx dmg-core show …`):
  - `open-school/stream/getStreamProgress` — читают `streamCompare`, `studentCard`;
  - `open-school/stream/getStudentProgress` — 13 читателей, среди них `studyProgress`, `studentCard`;
  - `open-school/stream/getStreamMembers` — `scopeReviews`, `streamCard` и `createStudentCampaign`; поля `lag` они не читают;
  - `open-school/stream/getUserMentoring` — только `profileMentoring`;
  - `openSchoolUi/streams/streamCompare`, `openSchoolUi/streams/studentCard`, `openSchoolUi/learning/studyProgress`, `openSchoolUi/profile/profileMentoring` — новых рёбер нет, фаза рёбра не меняет.
- **Тексты против spec, слово в слово:**
  - SC-12 п. 1 (`streamCompare standing`): «🛑 … · без занятий 10 дн., не считая паузы», «⚠️ … · без занятий 4 дн.», «⏸ Марина Ким — 40% · пауза по 27 мая» после «🏃». Легенда «🛑 долго без занятий · … · ⚠️ без занятий или темп ниже, чем у группы · 🏃 учится в темпе · ⏸ на паузе».
  - SC-12 п. 2 (`byStreamPaused`): «📚 учатся: 16 (из них ⏳ ждут итога: 1, ⏸ на паузе: 1)», «Студент 4 из 18: ⏸ Марина Ким», «Статус: ⏸ на паузе по 27 мая», «⏸ Паузы в потоке: 2, всего 18 дн. из 30», «📅 Последнее занятие: 3 дн. назад». Дней простоя и темпа нет.
  - SC-12 п. 3 (`studyProgress paused`): «⏸ На паузе по 27 мая» первой строкой, затем паузы в потоке и последнее занятие.
  - SC-12 ui, К-5а (`byStreamIdleSince`): «🛑 Без занятий: 12 дн., с 13 мая, не считая паузы по 27 мая», «с» идёт первой.
  - К-11 (`byPersonLeftPauses`): строка пауз у ушедшего под «Статус».
  - SC-14: «⚠️/🛑 Без занятий: N дн.», «📍 Остановился здесь», «✏️ Срок без занятий в потоке …», легенда. `path-principles.md:50` и `decisions.md:284`–`:285` — «Без занятий».
- **К-5а у учащихся без паузы (исключение К-15).** Для записи без паузы фаза меняет только:
  - слова SC-14;
  - «, с <дата>» у `idle`/`longIdle` при `idleFromStudy` — на карточке и в «Моём прогрессе»; в составе «с» нет (`stream-compare.scode.ts:146`–`:161`).

  Положение, ранг и медиана без пауз прежние: `pauseAt` и `pauseInIdle` у них `undefined`. Изменённые записи снимков без паузы различаются только словами. Верно, и больше ничего не изменилось.
- **Публичные чтения (plan § 5а).**
  - `StreamProgressRowVo` несёт `standing`, `progress`, `lag` (+`afterPause`) и `pauseLastDay`, менторских полей в нём нет.
  - `getStudentProgress` держит охранный тест `get-student-progress.uc.test.ts:384`–`:398`: `mentorLearnsAt`, `mentorFromLastDay`, `mentorToldLastDay`, `keepEnds` закрыты на `res`, `res.progress` и `res.progress.card`. `pauseInIdleLastDay` закрыт на двух верхних уровнях и открыт в `card`, по вердикту § 12. Тест зелёный в гейте.
- **Ручные мутации — 35.** Скрипт `/tmp/claude-1000/s/052267376325/scratchpad/f5r-mut/run.py`, список — `muts.json` рядом: копия файла → замена → целевые тесты → возврат копией. Убиты 33, выжили 2: U2 (находка 1) и S2 (сомнение 2).

  | # | Мутация | Итог |
  |---|---|---|
  | D1 | `standing`: пауза раньше «ждёт итога» | убит — охранный «программа пройдена на паузе» |
  | D2 | `standing`: строка `paused` снята | убит, 3 fail |
  | D3 | `standing`: пауза раньше ухода и итога | убит |
  | D4 | `RANK.paused` 4 → 2 | убит — порядок «после идущих в темпе» |
  | D5 | медиана: запись на паузе снова в медиане | убит — «вне медианы… pace» |
  | D6 | медиана: условие паузы наоборот | убит, 4 fail |
  | D7 | `afterPause` всегда | убит, 2 fail |
  | D8 / D9 | `idleFromStudy` всегда `true` / всегда `false` | убиты |
  | D10 | `idleFrom` = `lastStudyAt` | убит |
  | D11 | `pauseLastDay` на день позже | убит |
  | D12 / D13 | `paused` не в `studying` / `sum` не складывает `paused` | убиты |
  | U1 | `StudyStatus`: `critical` раньше паузы | убит |
  | **U2** | **`StudyStatus`: пауза раньше `programDone`** (`study-status.ts:66`–`:69` переставлены) | **выжил** — находка 1 |
  | U3 | `from` без `idleFromStudy` | убит |
  | U4 / U5 | паузы в потоке при `count > 1` / не у итога и ушедшего | убиты |
  | U6 | `details`: `paused` не скрыт | убит |
  | U7 | приставки: «не считая» раньше «с» | убит |
  | U8 | паузы в потоке после последнего занятия | убит |
  | U9 | `headline` без паузы | убит |
  | U10 / U11 | разбивка: без «на паузе» / «на паузе: 0» пишется | убиты |
  | S1 | заметка `paused` снята | убит |
  | **S2** | **`stream-compare.scode.ts:148` `&&` → `\|\|`** | **выжил** — эквивалентный, сомнение 2 |
  | S3 | `afterPause` в заметку не переносится | убит |
  | S4 | `pace` получает заметку `idle` | убит — «заметки нет: темп ниже группы» |
  | S5 / S6 | `studentCard` / `studyProgress` не передают паузу записи | убиты |
  | S7 | `paused` после `passed` в легенде | убит |
  | V1 | вид: «, не считая паузы» не пишется | убит — снимок `streamCompare standing` |
  | V2 | слово легенды `paused` | убит — снимок |
  | V3 | `headline` карточки без `status` | убит — снимок `byStreamPaused` |
- **Доказательства сдачи.** Красные запуски лежат файлами в `/tmp/claude-1000/s/052267376325/scratchpad/red/`, числа совпали со сдачей: domain 87/19, UC 26/2, app 26/45, streams 145/13, learning 38/6, превью 539/5, e2e 5/1. Охранный случай 7 зелёный с первого прогона, его держит D1. Строки `mutations.md` сходятся со сдачей; ранги — ручной мутацией, что я повторил (D4).
- **Удалённые тесты** — нет: `git diff … -- '*.test.ts' | grep -E "^[-+]\s*(it|test|describe)"` показывает только переименования под новые слова и новые тесты.
- **Документы § 7:**
  - `stream.md` — ровно 150 строк (DOC-01): `paused` в таблице `:110`, порядок, `idle`/`afterPause`, сводка `:114`, «Промежутки между потоками»;
  - `decisions.md:284`–`:285`, `path-principles.md:50`, C-DEBT-112;
  - `docs/state` — по `docs:gen:check`.

## Находки

### Важное → developer

1. **Важное.** Правило «ждёт итога сильнее паузы» в UI не держит ни один тест: мутант U2 выжил.
   - **Где:** `frontend/app/src/study-status.ts:66`–`:69`. `StudyStatus` выводит `paused` сам из `pause.current`, а не из доменного `standing`. Порядок «`programDone` → пауза» — вторая копия правила `StudentProgressDqs.standing` (`student-progress.dqs.ts:117`–`:118`), а охранный случай 7 брифа стоит только на домене (`stream-progress.dqs.test.ts`, «охранный: программа пройдена на паузе»).
   - **Мутация:** переставить строки `:66` и `:67`–`:69`. `bun test` в `frontend/app` — 212 pass / 0 fail.
   - **Сценарий поломки:** запись прошла программу на паузе (зачёт синхронизацией, случай 7), в «📊 Моём прогрессе» вместо «⏳ Программа пройдена, ждёт итога» — «⏸ На паузе по …». На карточке это не видно: `headline` берёт `state`, `details` прячет `paused`. Значок карточки (`⏳` от домена) и строка «Моего прогресса» тогда разойдутся.
   - **Правило:** бриф § 10 п. 3 (ждёт итога сильнее паузы); reviewer — «тесты ловят поломку поведения».
   - **Правка:** одна строка `test.each` в `study-status.test.ts`: `programDone` + `PAUSED` → `{ status: { kind: 'awaitsOutcome' }, pauses: …, lastActivity: … }`. Красный — на мутанте U2.
   - **Причина:** `не на пути` — случаи брифа 7 и 9 разведены по слоям, и что UI повторяет порядок, бриф не назвал.

### Заметки → developer (по желанию)

2. **Заметка.** У UC `GetStreamProgressUcDef` осталось старое описание: `platform/domain/src/stream/stream/uc/get-stream-progress.uc.ts:16` — «Студенты потока с положением (отстаёт, ждёт итога, завершил, ушёл)…», «на паузе» нет. Его показывает узел графа (`bunx dmg-core show open-school/stream/getStreamProgress`). Описание `students` (`stream-progress.types.ts`) и `docs/state` фаза поправила, а это пропустила. Одно слово.
3. **Заметка, дубль.** «, не считая паузы по <день>» теперь собирается в двух местах:
   - `PauseExcept.inner` (`frontend/streams/chat/src/shared/pause-except.ts:27`–`:33`);
   - `StudyStatusLines.idleDays` (`frontend/app/src/study-status-lines.ts:146`–`:151`).
   
   Сборка одинаковая: `DefText.fill(LAPSE_PAUSE_TEXTS.exceptPause, { date: LocalZone.shortDay(…) })`. JSDoc `PauseExcept` (`:6`) говорит «одно место, где шаблоны `LAPSE_PAUSE_TEXTS` становятся текстом» — после фазы это неправда. Текст не копирован (D-OS-20 молчит по делу), копирована сборка. `fe-app` ниже `streams/chat` и импортировать оттуда не может. Есть два пути: перенести `PauseExcept` в `frontend/app` рядом с `PausesInStream` («строка пауз — `fe-app`», plan § 3 «Слова») и брать его в обоих местах; либо хотя бы поправить JSDoc.

### Менеджеру / tech-lead

4. **Вопрос tech-lead'у.** Сортировка «📅 По последнему занятию» ставит запись на паузе не по дате последнего занятия.
   - **Где:** `StudentSort.rank` (`frontend/streams/logic/src/shared/student-sort.ts:59`–`:65`) сортирует по `lag.hoursSinceLastActivity`, а это `idleMs` без дней пауз (`student.ar.ts:1875`). На паузе это число стоит: часы молчания до паузы.
   - **Что видно:** запись «молчал 2 дня, затем 20 дней на паузе» встанет как молчавшая 2 дня, выше занимавшихся 3 дня назад.
   - **Против чего:** spec SC-12 ui: «“по последнему занятию” — та же строка, место — по дате последнего занятия».
   - **Чьё это:** расхождение пришло с Ф2 (`idleMs`). Бриф Ф5 о сортировке молчит, снимок `streamCompare activity` записи на паузе не содержит. И до работы порядок шёл по последней активности (с выдачей шага и возвратом), а не по занятию.
   - **Решить:** принять «по часам без пауз» и поправить строку spec курсивом, или сортировать по `lastStudyAt` (полем строки состава) — тогда фазой позже.

## Сомнения сдачи — мнение

1. **`paused` без `lastDay` даёт «по »** (`study-status-lines.ts:156`–`:157`, `stream-compare.view.ts:24`).
   - Ветка недостижима: домен даёт `pauseLastDay` строки ровно при `standing: 'paused'` (`stream-progress.dqs.ts:111`–`:121`, оба направления держат тесты «на паузе при critical…» и «без паузы последнего дня нет»). `StudyStatus` берёт `lastDay` из `pause.current` (обязательное поле).
   - Необязательным поле делает плоская схема Def (`StudyStatusFields`).
   - Альтернатива — `v.variant` по `kind` в Def: обязательный `lastDay` у `paused`, и пустая строка уходит. Цена — сложнее схема двух экранов и типы вида, а проект держит простые типы.
   - **Мнение:** оставить как есть. Пустая строка вместо исключения для недостижимой ветки — приемлемо.
2. **Мутант `stream-compare.scode.ts:148` `&&` → `||` эквивалентный — согласен.**
   - Мутант (S2) отличается от кода только в двух состояниях: `paused` без `pauseLastDay` и `pauseLastDay` без `paused`. Домен не даёт ни того, ни другого (см. п. 1), и оба направления держат доменные тесты.
   - Второй конъюнкт нужен для сужения типа (`lastDay: string` в заметке). Тест на невозможное состояние был бы подгонкой.
3. **`idleFromStudy` буквально по К-5а (`idleSince ≠ lastStudyAt`) — согласен.**
   - `idleSince` = max(`lastActivityAt`, `activeSince`), а `lastActivityAt` отличается от `lastStudyAt` только выдачей шага (`student.ar.ts:578`–`:585`, `:620`–`:628`). Отметка шага выдаёт следующий тем же `at` (`student.ar.ts:1117`–`:1123`), поэтому обычное занятие даёт `false`.
   - `true` получается при возврате, запуске, одобрении и выдаче шага без занятия — ровно список К-5а и решения § 10 п. 2.
   - Запись без занятий: `true` и «с <дата запуска>», строки «Последнее занятие» нет. Так и задумано.

## Отступления сдачи — мнение

1. `standing(at, lag?)` и `computeStudentCard(at, day, lag?)` — верно: необязательный аргумент последним, `at` первым, как у остальных методов DQS.
2. `@o-scl/kernel` в `frontend/app` — внутренний пакет, не библиотека. ARC-14 держит `arch:check` (0), `bun install --frozen-lockfile` чисто. Согласен.
3. `study-status-data.ts` в `learning/shared` для `studentCard` (`streams`) — прецедент есть: `studentCard` уже берёт `StudyProgressScreenDef` и `StudyRecordState` оттуда. Согласен.
4. `exceptPauseShort` рядом с `exceptPause` — это и есть бриф § 4, а не отступление.
5. Даты примеров: май 2027 в карточке и прогрессе, а пример `streamCompare` — `2026-05-27`. Внутри одного экрана примеры согласованы, на вид это не влияет. Согласен.
6. `byStreamPaused` — `place(3, 18)` и сводка 18/16/2/1/1 — сходится с SC-12 п. 2.
7. Охранный тест прогресса уточнён по вердикту § 12 без ослабления: прежний список стал строже (+`keepEnds`, +уровень `card`).

## Хвосты сдачи

- **`bun test -u` переставляет записи снимка** — третий случай (Ф4 UI: карточки дел, превью). Согласен вынести в наблюдения или заявку. Порядок сейчас держит только ручной скрипт.
- **`noteText` — свободная функция** (`stream-compare.view.ts:21`–`:29`). Фаза выросла её с одной строки до трёх ветвей. Обоснование в JSDoc есть, правило проекта соблюдено. Если ветвей станет больше, кандидат — класс слов заметки рядом с `StandingLegend`.

## Не просмотрено целиком

- `docs/state/**` — через `show` и `docs:gen:check`.
- `work/**` из диффа: `journal.md`, `plan.md` — только строки диффа; `mutations.md` — 4 новые строки.
- `streams-students-world.test-kit.ts`, `learning-world.test-kit.ts`, `profile-world.test-kit.ts` — только дифф.
- `student-reinstated.ncode.test.ts`, `window-card.test.ts`, `student-card.view.test.ts`, `program-step.scode.test.ts`, `stream-program.scode.test.ts` — только дифф (по одной строке).
- Домен — `student.ar.ts:575`–`:660`, `:1060`–`:1150`, `:1785`–`:1800`, `:1868`–`:1950`.
- Целиком прочитаны: дифф домена и UC; `study-status.ts`, `study-status-lines.ts`, `study-status.types.ts`, `study-status-data.ts`, `stream-breakdown-lines.ts`, `student-sort.ts`, `pause-except.ts`; тесты `study-status-lines.test.ts`, `study-status.test.ts` (начало и хвост); дифф Def `streamCompare`, `studentCard`, `studyProgress`, `profileMentoring`; дифф снимков.

**reviewer:** замечание — бриф Ф5 выполнен:
- случаи 1–17;
- признаки § 1 пусты, `'pause'` — 8 строк паузы;
- критерий data-keeper пуст, `*.state.ts` не тронуты;
- снимки — 13 изменённых по случаю 17 и 4 новых, порядок прежний;
- тексты SC-12 и SC-14 слово в слово;
- К-5а у учащихся без паузы — только «с <дата>» и слова;
- менторских ключей в публичном нет;
- полный гейт зелёный.

Одно важное (п. 1): правило «ждёт итога сильнее паузы» в `StudyStatus` не держит ни один тест, мутант U2 выжил. Нужен один тест в этой фазе — developer. Заметки 2–3 — по желанию, вопрос 4 — tech-lead'у.
