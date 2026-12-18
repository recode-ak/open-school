# Ревью: «Тексты вкладов под проверкой» (т16, т17)

**Ревьюер:** отдельная комната (Opus 5.5, high), только чтение. Снимок — `plug-texts-check-review`, detached на `df7778c4d`, свой `bun install`. Артефакт — `git diff 35bc7d1e6 df7778c4d` (8 файлов).

**Против чего:** рамка и бриф `work.md`; `docs/guides/architecture/rules.md` «Новая проверка проекта»; D-OS-22 (`docs/decisions.md:447`); формат долга — `docs/roadmap/debt/README.md`, «Долг» `node_modules/dmg-core/docs/product/queues.md`; Б-n — `docs/roadmap/debt/README.md` § 3.1; строки `.pcode`/`.scode` — `node_modules/dmg-ui/docs/reference/testing.md:19`, `node_modules/dmg-ui/docs/reference/testing.md:21`.

## Проверено (замечаний нет)

- **Красный до кода.** Старый сканер (`35bc7d1e6`) с новым тестом (`df7778c4d`), копии в scratchpad: `23 pass, 2 fail` — `(fail) … код вклада в логике модуля — в зоне, источник — снимки бота`, `(fail) … код уведомления …`. Сходится с журналом.
- **Зелёное в снимке:** `bun test scripts/snapshot-literal-scanner.test.ts frontend/peer-review/logic/src/write-fate-reviews/` — 35 pass; `bun run arch:check` — 0 нарушений.
- **Зона.** `scripts/snapshot-literal-scanner.ts:18-19` — вторая альтернатива `^frontend/[^/]+/logic/src/.+\.(?:pcode|ncode)\.test\.ts$`; `PACKAGE` даёт `frontend/<m>/logic/`, своих `.snap` у логики нет, источник — снимки бота (`:22-23`, `:82-87`). Тест: в зоне — `pcode`, `ncode` (`snapshot-literal-scanner.test.ts:57-65`); вне — `scode` и прочий тест логики (`:118-125`). `arch-check.ts` подаёт тесты логики (раскладка долга `DEBT_LAYOUT`, `frontend/*/*/src` с тестами).
- **«Новая проверка проекта»** (`rules.md:44-52`): расширение — правкой D-OS-22 и сканера, не новым правилом; тест на файлах в памяти; вызов в `arch-check` уже был; строка таблицы — `rules.md:40`.
- **Храповик.** `KNOWN_SNAPSHOT_LITERALS` (`snapshot-literal-scanner.ts:56-58`) → 3 — ровно литералы `study-stalled-task.pcode.test.ts:151,155,157` на `35bc7d1e6`. Сканер этого снимка по дереву `study-pause` (`088ca21e8`): у `study-stalled-task.pcode.test.ts` те же 3, нарушения только у старого `subject-reviews-task.pcode.test.ts:112,113,139`. По дереву `git merge-tree --write-tree df7778c4d study-pause` — 0 нарушений.
- **Граница.** `.snap` в диффе нет. Вклад `stream.studyStalled` и его тест не тронуты. С `study-pause` пересекается только `docs/roadmap/debt/code.md` (см. м2).
- **т17, средства `dmg-ui` 0.46.0** (`node_modules/dmg-ui/package.json:3`). Все ссылки верны: `plug-def.types.ts:113` — `texts: Record<string, string | readonly string[]>`; `def-text.ts:9` — `SLOT`, `:27-33` — `fill`: строка, число, иначе `''`; `plug-show.ts:60-67` — одиночный текст пропадает, только если он пуст целиком, у списка выбрасывается только целиком пустая строка. `SocketTextSpec` (`socket-def.types.ts:11-14`) веток не даёт: в нём только `required` и `many`. `service-module.md` § 3 (`:41-56`) знает только подстановку `{путь}`. Вывод «средства нет» верен.
- **Записи долга по форме.** C-DEBT-119 — Место, Признак, Корень, Причина, Триггер, Критерий снятия; T-DEBT-31 — Файлы, Дублирует, Решение, Триггер. Последние выданные ID подняты. 118 занят `study-pause`: проверено, там это C-DEBT-118.
- **Правка теста отзывов.** Слияние двух веток «кому писать» ловится (мутация из журнала). Проводку снимка судьбы в `FateEnding` держит З-3 «ушёл сам» (`subject-reviews-task.pcode.test.ts:145`: шаблон, такого случая в снимках бота нет).
- **Бриф** — 4930 знаков (≤ 10 КБ). Утверждения брифа с файл:строка сверены: `snapshot-literal-scanner.ts:15-16` на `35bc7d1e6`; `student-idle-task.pcode.ts:98-114,128-134`; `subject-reviews-task.pcode.ts:23-26,75,80-85`; `fate-ending.ts:30`; `open-school-bot-task-cards.test.ts.snap:218,234,345,351`.

## Находки

### з1. C-DEBT-119 охватывает не все строки, которые собирает код вклада — замечание

- **Место:** `docs/roadmap/debt/code.md`, запись C-DEBT-119 (Место, Признак). В брифе это `work.md`, «т17 → Строки в коде».
- **Что не так.** Вне записи остались строки того же вида:
  - `frontend/peer-review/logic/src/write-mentee-review/mentor-review-task.pcode.ts:81`: `ending: FateEnding.of(card).mentorTail()`. Это ветки текста в коде (`frontend/peer-review/logic/src/shared/fate-ending.ts:19-27`: «: модуль …», «: студент покинул учёбу», «: студент перестал учиться», `''`). Они уходят в Def подстановкой `{ending}` (`platform/ui/src/peer-review/write-mentee-review/mentor-review-task.plug.ts:49`). Класс тот же, что у взятого в запись `endingLine`, а Признак `…Line:` поле `ending:` не видит.
  - `frontend/streams/logic/src/decide-enrollment-request/enrollment-request-task.pcode.ts:115-117`: `questionnaireLine` — «строка есть при значении».
  - `frontend/questionnaire/logic/src/fill-questionnaire/questionnaire-task.pcode.ts:79-82`: `about` (ветка `UNNAMED` / `ofCourse`) и `courseLine` (есть при значении). Слова здесь в константах `platform/ui` (`platform/ui/src/streams/shared/request-questionnaire-data.ts:6`, `platform/ui/src/questionnaire/shared/questionnaire-data.ts:98`), но ветка в коде вклада, и UI-44 её не видит.
- **Почему.** Рамка т17 перечисляет поля с «…», бриф и запись называют два файла без причины, по которой исключены остальные. Критерий снятия «признака в Месте нет» выполнится, а строки в коде останутся. Поиск по понятию дал бы все: `grep -nE '^\s+[a-zA-Z]+(Line)?:' frontend/*/logic/src/**/*.pcode.ts` и чтение `data`.
- **Предложение.** Расширить Место и Признак (`mentor-review-task.pcode.ts` — `ending:`; `enrollment-request-task.pcode.ts` — `questionnaireLine:`; `questionnaire-task.pcode.ts` — `courseLine:`, `about:`) и Корень (`frontend/*/logic/src/**/*.pcode.ts`). Либо в записи и брифе строкой назвать, почему они вне долга. В кандидат заявки `dmg-ui` добавить пример `mentorTail`: ветка по полю данных одним хвостом шаблона.
- **Причина:** не применено. → менеджер работы (tech-lead).

### з2. Обоснование «`scode` вне зоны» в D-OS-22 не сходится с разведкой — замечание

- **Место:** `docs/decisions.md:454` («в `scode` и прочих тестах логики — имена и подписи мира… Разведка… — 41 литерал»).
- **Что не так.** Повторил разведку: этот сканер, зона — все `frontend/*/logic/src/**/*.test.ts`, дерево `35bc7d1e6`. Литералов 42, а не 41; в `pcode` — 6, в `ncode` — 0 (сходится). Не всё, что вне `pcode`, — имена мира. Есть строки, которые считает сам код экрана и которые снимок показывает дословно:
  - `frontend/streams/logic/src/view-stream/stream-card.scode.test.ts:99,152,466` — «🟡 Набор открыт», «🔵 Идёт обучение» (`statusLabel`);
  - `frontend/streams/logic/src/view-stream-students/student-card.scode.test.ts:191`;
  - `frontend/courses/logic/src/answer-invite/stream-invite.scode.test.ts:234` — «Набор на поток закрыт» (причина недоступности);
  - `frontend/learning/logic/src/my-study/study-hub.scode.test.ts:744-745` — «Покинул учёбу», «Перестал учиться»;
  - `frontend/streams/logic/src/choose-next/stream-next.scode.test.ts:127,147,161` — «Пока не решил».

  По природе это то же, что `askLine` вклада: строка из кода в поле данных.
- **Почему.** Решение держит границу зоны на доводе, который разведка не подтверждает. Следующий читатель D-OS-22 решит, что у `scode` литералов снимка нет.
- **Предложение.** Переформулировать: «в `scode` — имена мира и значения, которые считает сам код экрана (его строка в `dmg-ui` `testing.md:19`: своя доступность, значения полей); граница `pcode` ↔ `scode` — …», и исправить число на 42. Вопрос «`scode`-значения, которые снимок повторяет дословно, — тоже под D-OS-22?» — кандидатом координатору, вне рамки этой работы.
- **Причина:** не применено. → менеджер работы; кандидат — координатору.

### з3. Имя первого теста шире проверки (Б-16) — замечание

- **Место:** `frontend/peer-review/logic/src/write-fate-reviews/subject-reviews-task.pcode.test.ts:102` (имя: «данные — итог учёбы, «кому писать» несколько…») при `:117-118` (`endingLine: expect.stringContaining(STREAM_TITLE)`, `askLine: expect.any(String)`).
- **Что не так.** После правки тест не проверяет ни «несколько», ни итог учёбы, только подстановку названия и то, что строка есть. Признак Б-16 «имя шире проверки» (`docs/roadmap/debt/README.md:56`).
- **Предложение.** Убрать из имени «итог учёбы» и «несколько» (ветку держит второй тест и снимки), либо вернуть проверку смыслом.
- → менеджер работы.

### з4. Направление ветки «кому писать» на уровне кода вклада не держится — заметка

- **Место:** `subject-reviews-task.pcode.test.ts:143` (`expect(askLineOf(screen)).not.toBe(askLineOf(many))`).
- **Что не так.** Перестановка веток `total > 1 ? ASK.one : ASK.many` (`subject-reviews-task.pcode.ts:81`) проходит оба теста: строки всё равно различны. Журнал проверял только слияние веток (`ASK.many : ASK.many`). Направление держит только снимок карточек бота: случаи total = 3 и total = 1 (`open-school-bot-task-cards.test.ts.snap:213-218`, `:229-234`) на настоящих кодах (`open-school-bot-task-cards.test.ts:529`, `OpenSchoolBotCodes.ofSet`). Поломку поймают, но уровнем выше. Строка `.pcode` (`dmg-ui` `testing.md:21`) относит «значения полей по показу» к тесту кода вклада.
- **Предложение.** Достаточно строки в шапке теста: «какая ветка у скольких адресатов — снимки карточек, случаи … и …». Альтернатива — признак смыслом без литерала снимка. Решает tech-lead.

### м1. Ожидания `noticeLine` уходят от D-OS-22 только из-за числа дней — мелочь

- **Место:** `subject-reviews-task.pcode.test.ts:122`, `:149-151` («напиши отзывы, окно открыто 6 дн», «напиши отзыв ментору, окно открыто 7 дн»).
- **Что не так.** В снимке те же фразы с «5 дн» (`open-school-bot-task-cards.test.ts.snap:345`, `:351`). Смени `daysLeft` мира на 5 — `arch:check` станет красным. По смыслу это проверка признака ветки и подстановки дней, шапка теста так и говорит. Действий не требует: на случай будущей правки мира.

### м2. Слияние с `study-pause` даст конфликт в `docs/roadmap/debt/code.md` — мелочь

- **Место:** `docs/roadmap/debt/code.md:7` («Последний выданный ID») и хвост файла (C-DEBT-119 против C-DEBT-118 «Паузы»).
- **Что.** `git merge-tree --write-tree df7778c4d study-pause` — «КОНФЛИКТ (содержимое)» только в этом файле. Разрешение: обе записи, последний ID — C-DEBT-119. Сканер на дереве слияния — 0 нарушений. → координатору, к порядку слияния.

### м3. Сдача — не по форме `implementation.md` «Сдача» — мелочь

- **Место:** `work.md`, «Журнал» (строка «т16, т17 — тесты и код»).
- **Что не так.** Статус, красный, мутация теста отзывов и «снимки без изменений» в журнале есть. Нет ответов «все ли крайние случаи; нет ли лишних тестов», строки «мутации сканера: … / нет: причина» (фаза меняет правило — регулярку зоны), повтора поиска мест после правок с командой (он вскрыл бы з1), «сомнений» и «хвостов».
- **Предложение.** Дописать в журнал или итог при закрытии.

### в1. Вопрос: правка `work.md` в рабочей копии

- **Место:** незакоммиченная правка `work.md:30` в копии `plug-texts-check`: ссылки `def-text.ts:27-33`, `plug-show.ts:60-67` разбиты на одиночные строки.
- **Вопрос.** Если причина — проверка документов (диапазон не годится), то C-DEBT-119 в `docs/roadmap/debt/code.md` («Причина») те же диапазоны сохранил. Если правка вкусовая — не важно.

## Вердикт

Принять после правок: з1–з3 малые, правятся документами и именем теста; з4 — строкой в шапке или решением tech-lead'а; м1–м3 — по желанию; м2 — к слиянию. Блокирующих нет.

**reviewer:** замечание — C-DEBT-119 охватывает не все строки, которые собирает код вклада (`mentor-review-task.pcode.ts:81` `ending`, `enrollment-request-task.pcode.ts:115-117`, `questionnaire-task.pcode.ts:79-82`); обоснование «`scode` вне зоны» и число 41 в D-OS-22 (`docs/decisions.md:454`) расходятся с повторённой разведкой (42; статусы и причины, которые считает код экрана); имя теста `subject-reviews-task.pcode.test.ts:102` шире проверки (Б-16) → менеджеру работы (tech-lead); вопрос о `scode` в зоне — кандидат координатору

## Сверка правок

Коммит `2ab566bdc` (`git diff df7778c4d 2ab566bdc`). Проверки в рабочей копии на `2ab566bdc`: `bun test scripts/snapshot-literal-scanner.test.ts frontend/peer-review/logic/src/write-fate-reviews/subject-reviews-task.pcode.test.ts` — 35 pass, 0 fail; `bun run arch:check` — 0 нарушений.

| Находка | Правка | Итог |
|---|---|---|
| з1 | C-DEBT-119 (`docs/roadmap/debt/code.md`): Место — пять вкладов, Признак — `^\s+((stalled\|keep\|lapse\|notice\|ask\|ending\|questionnaire\|course)Line\|ending\|about):`, Корень — `frontend/{streams,peer-review,questionnaire}/logic/src/**/*.pcode.ts`. Поиск по Признаку в Корне — 11 строк, все в пяти файлах Места; `arch:check` — 0 (вне Места признака нет). Бриф `work.md`, «Строки в коде», дополнен | закрыта |
| з2 | `docs/decisions.md:454`: 42 литерала (`pcode` 6, `ncode` 0, `scode` 30, прочие 6); строки кода экрана названы, `scode` вне зоны — отдельной работой, кандидат координатору. Разведка брифа исправлена так же | закрыта |
| з3 | Имя теста `subject-reviews-task.pcode.test.ts:104` — «итог учёбы о потоке, строка «кому писать»»: совпадает с проверкой (`stringContaining(STREAM_TITLE)`, `expect.any(String)`) | закрыта |
| з4 | Шапка теста `subject-reviews-task.pcode.test.ts:35-37`: направление ветки держит снимок карточек бота на настоящем коде вклада | закрыта |
| м3 | `work.md`, «Сдача»: статус и отступление, проверки, места правки с командой поиска, крайние случаи, лишние тесты, мутации с причиной, сомнения, хвосты | закрыта |
| в1 | Ответ — DOC-04 не разбирает диапазоны; в C-DEBT-119 «Причина» ссылки разбиты на одиночные строки (`def-text.ts:27`, `plug-show.ts:60`), `docs:check` — 0 по сдаче | закрыт |

Остаток — мелочь, к слиянию не мешает:
- `work.md:23` («Решение (tech-lead)») по-прежнему говорит «`scode` и прочие тесты логики — вне зоны, как было (имена мира)». Это расходится с исправленной «Разведкой» строкой выше: можно дописать «и строки кода экрана — кандидат координатору».

Принято без отметки: м1 — оставлено с причиной в «Сдаче»; м2 (конфликт `code.md` со `study-pause`) — у координатора.

**reviewer:** согласен — з1–з4, м3, в1 закрыты коммитом `2ab566bdc` (C-DEBT-119 на пять вкладов, признак сверен поиском и `arch:check` — 0; D-OS-22 — 42 и довод о `scode`; имя и шапка теста отзывов; «Сдача»; ссылки в C-DEBT-119); тесты сканера и вклада — 35 pass; остаток — мелочь `work.md:23`
