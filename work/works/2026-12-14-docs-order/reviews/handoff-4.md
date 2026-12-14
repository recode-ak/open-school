# Сдача 4 — сделанное вон из планов (2026-12-14)

Исполнитель в шляпах documentalist и domain-modeler, отдельная комната; бриф — [part-4.md](../briefs/part-4.md). База — `3acd1eaea`. Правлено 14 файлов, один новый — `platform/domain/docs/peer-review.md`; листов не удалено (`git status --short`, `git diff --stat`: 65 строк добавлено, 121 снято). Коммита нет. `data/`, код приложения, `stages.md` (кроме одной ссылки), `debt/README.md`, `AGENTS.md`, `docs/product/` не тронуты.

## 1. Поиск

Команда (листы `docs/roadmap/` без `debt/` и `discussion.md`):

```
grep -rnEi --include='*.md' --exclude-dir=debt --exclude=discussion.md \
  'сделан|реализован|есть сейчас|уже (работает|есть|собирается|отвечает)|завершён|выкачен|выкатк|разобран|закрыт[ыоа]? |снят[ыоа]? |трек(ом|а|е)? `|тег `v|v[0-9]+\.[0-9]+|20[0-9]{2}-[0-9]{2}-[0-9]{2}|статус|\| есть|есть;|\(есть\)|пока |сейчас' docs/roadmap
```

До правок — 83 строки в 14 листах, после — 52. Сверх поиска каждый из 14 листов прочитан целиком: описание действующего поведения без слов-признаков (абзац «Frozen snapshot», пункты «Ключевых решений» задач) поиском не ловится.

Что осталось в 52 строках и почему:

| Род | Где | Почему оставлено |
|---|---|---|
| строки «Откуда» и даты решений Нурболата | `deferred-features.md`, `schools-system.md`, `tasks-system.md` | происхождение записи очереди — не переписывается (дополнение documentalist школы, «Перенос и удаление») |
| «сейчас X — предстоит Y» одной фразой | `tasks-system.md:37`, `:54`, `schools-system.md:16`, `:65`, `:73`, `:74`, `peer-review-system.md:13`, `:26`, `course-module-history.md:7`, `:28`, `:29` | граница, от которой отсчитывается предстоящее; без неё требование не читается |
| слово «статус» и «сделано» в замысле будущего | `sessions-system.md`, `contribution-system.md`, `metrics-conception.md`, `digital-passport.md`, `content-management.md:19`, `:46` | не о сделанном: статусы будущих сущностей |
| `stages.md` — колонка «Статус» и «(есть)» | `docs/roadmap/stages.md:13`, `:14`, `:16`, `:25`, `:26`, `:34` | бриф запрещает править лист, кроме ссылок — раздел 5 |
| факты среды во «входе» трека | `schools-system.md:97`–`:102` | не замысел модуля и нигде больше не записано — раздел 6, п. 2 |

## 2. Лист → что снято → куда ушло

| Лист | Что снято | Где это знание теперь или почему не нужно |
|---|---|---|
| `deferred-features.md` | шапка «что откладывают треки перехода…» и строка «Статус» (переходы закрыты, что отменено и сделано 2026-12-05) | история: git. «Назначение» — «что работы отложили… при своём условии „Когда“» |
| | § 1 «Учёт учебного времени — реализовано треком `study-time`» | занятие и время шага — `platform/domain/docs/stream.md` § 8 |
| | § 2 «Несколько курсов — сделано треком `multi-enrollment`» | D-OS-15 (`docs/decisions.md:347`), `platform/domain/docs/stream.md` § 2; требования «по школе» уже стоят в `schools-system.md`, «Требования к треку модуля школ» |
| | § 3: три пункта «сделано» («ждёт итога», «🏁 программа пройдена», слова монитора) | `platform/domain/docs/stream.md` § 4 и § 5; уведомление — `platform/ui/src/streams/manage-stream/program-finished.notification.ts` |
| | (осталось) открытый пункт Р6-1 стал § 1 — сверен: «Поток завершён», тема и напоминание лежат в UI-модуле `streams` (`platform/ui/src/streams/manage-stream/stream-completed.notification.ts`, `stream-topic-finished.notification.ts`, `topic-removal-soon.notification.ts`) | разделы перенумерованы: 1 — уведомления конца потока, 2 — необязательная анкета, 3 — структурный текст; ссылка `stages.md:27` поправлена на § 3 |
| `my-profile.md` | строка «Статус: первая очередь сделана треком…» и «spec и итог первого трека — git, тег» | `platform/ui/docs/profile.md` § 2–5, имя и ник — `platform/domain/docs/user.md` § 2–3 |
| | «Сняты до выкатки», «Код снятого (модуль `messages`…) — в git» | D-OS-18 называет снятый модуль (`docs/decisions.md:391`); причина и условие возврата оставлены |
| | «Первая очередь — экраны, где решают о человеке (…)», «с трека `profile-cards_20261210`» | `platform/ui/docs/profile.md` § 5 — ссылкой |
| `tasks-system.md` | шапка «v4», «Сделано — Т1 (…), Т2 (…)» | заменено строкой «Что есть — концепции `task`, `tasks`, `questionnaire` § 6, D-OS-19»; история — `work/archive/` |
| | «Хаос кнопок… сняты переходом на `dmg-ui`», «для организатора снято в Т1, для анкеты — в Т2» | история; зачем «Мои задачи» — `platform/ui/docs/tasks.md` § 1 |
| | **«Дорогой выход: „Покинуть учёбу“ доступно только через 5 дней бездействия (Т3)»** | не подтверждается кодом: кнопка видна при любой живой записи — `frontend/streams/logic/src/view-stream/stream-card.scode.ts:150`; расхождение уже записано хвостом Т3 (`work/works/2026-12-13-tasks-mentor/journal.md:17`) |
| | «Задача — конверт…»: вид, исполнитель-человек, ключ, тексты не хранятся | `platform/domain/docs/task.md` § 2; оставлено будущее: окно жизни с Т4, «рендерит канал» (D-79) |
| | «Завершение по критерию, а не по „Выполнено“», исходы | `platform/domain/docs/task.md` § 3 (последний абзац) и § 5 |
| | «Быстрые действия», «Кнопки карточки — двух родов» | `platform/ui/docs/tasks.md` § 4; «Снять с учёбы» — в сценарии Т3 ниже по листу |
| | «Повтор ситуации обновляет задачу», «Рождение задачи — реакция владельца, сверка» | `platform/domain/docs/task.md` § 4 и § 3; пример «7 → 9 дней» остался в сценарии Т3, шаг 1 |
| `schools-system.md` | шапка «трек school-config — git, тег; ближайший шаг — хаб „Школа“» (устарела: хаб есть) | «Что есть — `platform/domain/docs/school.md`, `platform/ui/docs/school.md`»; `schoolId` у потока — `platform/domain/src/stream/stream/stream.state.ts:38` |
| | «организаторы заданы списком в коде сборки… и в нём уже есть Нурболат» | `platform/domain/docs/school.md` § 6 — ссылкой |
| | «До модуля школ „Моя учёба“ показывает все записи…», «домен уже отвечает (`isStudentOf`, `liveIn`)» | D-OS-15, пункты «Экраны» и «Вопросы о записях» (`docs/decisions.md:347`) — ссылкой |
| | «Эволюция»: строки 1–2 «завершён» | школа из сборки — `school.md` § 5–6, хаб — `platform/ui/docs/school.md`; шаги перенумерованы 1–4 (ссылок на номера шагов нет: `grep -rn 'schools-system' docs platform --include='*.md'`) |
| | «сделаны треком `streams-group-wizard`» | `school.md` § 1 и § 2 — ссылкой |
| | «Решено — часовой пояс… сделано треком `timezones`» | D-90 (`docs/decisions.md:125`), выбор зоны — `platform/ui/docs/profile.md` § 2 |
| | «трек `school-config` (git, тег)», «хаб (трек `school-hub_20260928`, архив)» в «Связанных» | история; вместо второго — ссылка на концепцию хаба |
| `content-management.md` | раздел «Есть сейчас» | статусы, снимок, вопросы курса, этапы — `platform/domain/docs/course.md` § 2, § 3, § 5; синхронизация идущего потока — `course.md` § 6, `stream.md` § 3, D-85; скрипты — `docs/guides/ops/data.md:25`. «Нет: `basedOn`, операций автора, fork, Import/Export» перенесено в «Назначение» |
| | абзац «Frozen snapshot…» — описание действующего снимка | `platform/domain/docs/course.md` § 3 — ссылкой с одной строкой следствия для автора |
| | «(старые authoring-команды удалены)» | история |
| `metrics/peer-review-system.md` | «Реализован первый этап…», решения 2–6 (контекст `stream_fate`, отзыв на пару, исход-проекция, срок окна, создание реакцией), «терминология», описание UI и «прежняя спека — в git» | новая концепция `platform/domain/docs/peer-review.md` — раздел 3; UI — состояние `docs/state/openSchoolUi/peer-review/` |
| | в «Приглашения — задачи»: имена уведомлений, «трек `peer-review-dmg-ui`, 2026-11-27» | концепция § 7; история |
| | (осталось) видение мероприятий, три решения развития (не агрегатор; общий каркас; анкетная фиксация), три пункта «Что предстоит» | раздел «Техдолг и развитие» назван «Что предстоит»: долга в нём нет |
| `metrics/metrics-system.md` | «Пока в нём только схемы навыков (`platform/domain/src/dossier`)» | ссылкой на `docs/state/open-school/dossier/index.md` — там та же фраза в описании модуля |
| | «Прежний проактив с кнопками `invite` снят со старым механизмом UI (2026-12-07)» | история |

Ссылки, поправленные вслед: `docs/roadmap/index.md` (подписи `peer-review-system.md` и `my-profile.md` — о предстоящем), `metrics-conception.md:34`, `digital-passport.md:98`, `schools-system.md` («Связанные») — на концепцию модуля; `backend/dossier/README.md` — «см. концепцию, § 1» вело на снятый раздел: теперь концепция `peer-review` § 7, а замысел досье — `metrics-system.md`.

Без правок, сделанного нет: `sessions-system.md`, `contribution-system.md`, `metrics-conception.md` (кроме ссылки), `digital-passport.md` (кроме ссылки).

## 3. Новая концепция `platform/domain/docs/peer-review.md`

75 строк, форма соседей (`task.md`, `user.md`): «Назначение», «Текущее состояние», восемь разделов. Названа в `platform/domain/docs/index.md`. Запись D-DEBT-50 поправлена: «у шести доменных модулей из восьми (нет `dossier`, `wish`)», фраза о замысле в планах и хвост триггера сняты.

Пути — от `platform/domain/src/peer-review/` (далее `D/`) и `backend/peer-review/src/` (далее `B/`).

| Утверждение концепции | Источник |
|---|---|
| зависит от `user` и `stream`; от `questionnaire` и `task` — нет | `D/peer-review.module.ts:27` |
| повод один — контекст `stream_fate` | `D/shared/campaign-fields.ts:34` |
| субъект и скоуп кампании; частное контекста — в `payload` | `D/review-campaign/review-campaign.state.ts:27`, `:28`, `:34` |
| кампания запоминает исход субъекта и ментора | `D/review-campaign/review-campaign.state.ts:6` |
| у завершившего адресаты — завершившие и учащиеся, без него и ушедших | `D/review-campaign/student-fate.dqs.ts:38` |
| у ушедшего адресуемых соучеников нет | `D/review-campaign/student-fate.dqs.ts:53` |
| соученики не повторяются, среди них нет субъекта и ментора | `D/review-campaign/review-campaign.ar.ts:63` |
| авторы окна — субъект и ментор, прочие не авторы | `D/review-campaign/review-campaign.ar.ts:238`, право — `D/review-campaign/review-campaign.policy.ts:9`, `D/review/review.policy.ts:9` |
| субъект → соученики и ментор; ментор → субъект | `D/review-campaign/review-campaign.ar.ts:248` |
| правило адресата читает тот же агрегат | `D/review/review.rules.ts:38` |
| исход — четыре значения, «ещё учится» нет | `D/shared/campaign-fields.ts:10`, `:7` |
| «прошёл» только при `advanced`; «не начал» — по `neverStarted` | `D/review-campaign/student-fate.dqs.ts:34`, `:44` |
| вид судьбы выводится из исхода | `D/shared/campaign-fields.ts:25` |
| исход читают уведомления и карточка отзыва | `platform/ui/src/peer-review/write-reviews/subject-invited.notification.ts:25`, `frontend/app/src/review-card.ts:114` |
| кампанию создаёт реакция на «завершил» и «снят с учёбы», читает состав потока | `D/review-campaign/er/create-student-campaign.er.ts:23`, `:25` |
| ключ (скоуп, субъект, вид); повтор — успех без записи | `D/review-campaign/review-campaign.rules.ts:23`, `D/review-campaign/review-campaign.ar.ts:203`, `B/review-campaign/er/create-student-campaign.er.ts:59` |
| окно 7 суток от открытия, срок хранится | `D/review-campaign/constants.ts:5`, `D/review-campaign/review-campaign.ar.ts:135` |
| статуса «закрыта» нет, закрыто по моменту | `D/review-campaign/review-campaign.ar.ts:222` |
| возврат закрывает окно «ушёл», события нет | `D/review-campaign/er/close-left-campaign.er.ts:17`, `:20`; `B/review-campaign/er/close-left-campaign.er.ts:30`; `D/review-campaign/review-campaign.ar.ts:162` |
| нет состава потока — предупреждение и выход | `B/review-campaign/er/create-student-campaign.er.ts:71` |
| реакции на завершение потока нет | `D/peer-review.module.ts:39` |
| поток завершается при итоге у каждой записи | `platform/domain/src/stream/stream/uc/complete-stream.uc.ts:23` |
| отзыв — на тройку, повтор перезаписывает текст | `D/review/review.state.ts:49`, `B/review/uc/create-review.uc.ts:78` |
| писать можно, пока окно открыто | `D/review/review.rules.ts:20`, `D/review/uc/create-review.uc.ts:29` |
| направление и снимок исхода автора; у ментора снимка нет | `D/review/review.state.ts:58`, `:59`; `D/review/review-draft.dqs.ts:25` |
| событие — только первая запись | `D/review/review.ar.ts:72`, `D/review/review.events.ts:8` |
| чтения отзывов — любому пользователю | `allowAll`: `D/review/uc/list-reviews-about.uc.ts:24`, `list-scope-reviews.uc.ts:23`, `list-scope-facts.uc.ts:14`, `D/review-campaign/uc/get-review-occasions.uc.ts:23` |
| адресаты окна — только автору окна; «мои кампании» — свои | `D/review-campaign/uc/get-campaign-recipients.uc.ts:26`, `B/review-campaign/uc/get-my-campaigns.uc.ts:48` |
| приглашения и «новый отзыв» — уведомления UI на события модуля | `subject-invited.notification.ts:19`, `mentor-invited.notification.ts:16`, `review-received.notification.ts:18` (каталог `platform/ui/src/peer-review/`) |
| `dossier` — агрегация, связей с ним пока нет | `platform/domain/src/dossier/dossier.module.ts:9`, описание модуля в `docs/state/open-school/dossier/index.md` |
| смена исхода ментором кампанию не трогает | реакций на `outcomeChanged` нет: `D/peer-review.module.ts:39`; событие — `platform/domain/src/stream/student/student.events.ts:66` |
| почему отзывы открыты и не модерируются | `docs/product/about/values.md:33` |

**Расхождения планов с кодом, которые концепция пишет по коду:** прежний лист называл ключ кампании `(scopeId, subjectId)` — «одно окно на участника на поток»; в коде ключ включает вид судьбы, у вернувшегося и завершившего два окна. Досрочного закрытия окна возвратом в прежнем листе не было.

**Не сверено (вывод, а не строка кода):** «событие судьбы у каждого участника уже было» к завершению потока — следует из правила `studentsSettled` и того, что `abandoned` и `completed` публикуются при смене статуса (`platform/domain/src/stream/student/student.ar.ts:655`, `:707`, `:750`); доставка события реакции во времени не проверялась. «Смена исхода кампанию не трогает» записано как известный предел: замысел это или пробел — не знаю, раздел 6.

## 4. `course-module-history.md` — что устарело (содержание не тронуто)

| Место | Что по коду | Вывод |
|---|---|---|
| условие отсрочки «до окончания перехода на новую архитектуру» | фраза снята третьей частью (`git show 3acd1eaea -- docs/roadmap/course-module-history.md`), переход закрыт | причины откладывать в листе больше нет — в очередь или снять, решает product |
| § 1 «реализация пока — равенство id» | верно: `backend/course/src/course/uc/get-same-modules.uc.ts:30` | не устарело |
| § 2 «реализация вопросов `course` по истории» | контракты вопросов уже есть (D-65, `docs/decisions.md:81`; `ls platform/domain/src/course/course/uc`): меняется реализация, а не появляются вопросы | лист этого не говорит — объём трека меньше, чем читается |
| § 2 «старые id из снимков продолжают отдавать контент» | уже действует: шаг снимка читается независимо от статуса — `platform/domain/docs/course.md` § 3, D-85 | вторая половина пункта сделана; каскадной архивации нет (команд у агрегатов курса нет: UC — только чтения) |
| § 4 «перенос прогресса на новую версию модуля посреди потока — не нужен» | синхронизация идущего потока с текущей версией того же модуля есть: `platform/domain/src/stream/stream/uc/sync-stream-content.uc.ts`, `docs/guides/ops/data.md:26` | устарело наполовину: не сделан только перевод на модуль с другим id |
| § 4 «курс любого статуса виден любому» | верно: `listCourses` — `allowAll`, статус — фильтр входа (`platform/domain/src/course/course/uc/list-courses.uc.ts:21`) | не устарело |
| лист целиком | три его темы повторены в `platform/domain/docs/course.md` § 7 (происхождение, архив каскадом, видимость) и в `content-management.md` («`basedOn`», fork, publish-replace) | своё у листа — только § 3, варианты А, Б, В хранения истории |

## 5. Не сделано и почему

- **`docs/roadmap/stages.md`** — колонка «Статус» карты модулей («есть», «отзывы есть; анкеты — дальше», «заготовка»), «бот… (есть)», «срез web в `dmg-ui` есть», «отзывы есть» в таблице инициатив: бриф разрешает править только ссылки. Лист сам называет себя «только будущее» — расхождение осталось.
- **Листы не удалялись:** предстоящее осталось в каждом.
- **Замысел будущего не сокращался**, где действующая часть вплетена в правило на будущее: `content-management.md` («archived ≠ hidden», «Связи — по id», D-64 и D-65 в одной фразе с допуском по предку), `metrics-system.md` («Анкета — чистый движок», «Запуск анкеты — прямой путь»), три канала и «Сейчас уведомление шлёт владелец» в `tasks-system.md`. Резать — значит переписывать замысел.
- **Хвост Т3** `work/works/2026-12-13-tasks-mentor/journal.md:17` («Дорогой выход» расходится с кодом — поправить при закрытии) исполнен здесь; журнал чужой работы не правил.

## 6. Сомнения

1. **«Домен peer-review не меняется»** (`peer-review-system.md`, «Приглашения — задачи») спорит с D-OS-19: дело открывает владелец из своих реакций, значит `peer-review` получит зависимость от `task`. Фраза — замысел, не тронута; решит Т3 (ответ Нурболата 4: «все возможности написать отзыв — делом», `work/works/2026-12-13-tasks-mentor/journal.md`).
2. **Факты среды в `schools-system.md`, «Создание школы — вход»:** id служебных тем прода и теста, состав тестовых групп, поведение закрепа и смена id при переходе в супергруппу. Это не сделанное продуктом и не замысел модуля; больше нигде не записано (`grep -rn 'community-test' docs platform --include='*.md'` — только планы). Оставлено как вводные трека. Если стенд — знание tester, место ему в `docs/guides/testing/`; перенос не делал.
3. **Название концепции — «Отзывы».** Паспорт домена называет модуль «Взаимные проверки» (`platform/domain/src/peer-review/peer-review.module.ts:25`), UI-модуль — «Отзывы», в коде рядом живёт «рецензия». Взято слово, которым говорят экраны и планы; `label` модуля — правка кода, вне этой работы.
4. **`backend/dossier/README.md`** держит историю («бывш. `metrics`», «перенесённые из `peer-review` схемы») — поправлены только две ссылки.
5. **Заголовок `deferred-features.md`** оставлен («вход трека „Дискуссионное и отложенное“»): есть ли такой трек в замысле сейчас — не знаю; «Назначение» переписано нейтрально.

## 7. Вопросы человеку

1. **`course-module-history.md` — в очередь или снять** (раздел 4): отсрочка кончилась, две трети листа повторены в концепции курсов и в `content-management.md`. Варианты: взять трек в очередь как есть; свести лист к § 3 (где хранить историю) и влить в `content-management.md`; снять до первой реальной замены модуля.
2. **Смена исхода ментором после открытия окна отзывов:** сейчас слова приглашения и подпись автора у отзыва остаются по первому исходу. Так задумано или исход в окне должен догонять? Затронуты студент (подпись «не прошёл» у отзыва после исправленного итога) и читатели отзывов.
3. **`stages.md` — статусы «есть»** в листе «только будущее»: убрать колонку или оставить картой модулей — решение о форме листа product.

## 8. Проверки (мой прогон, 2026-12-14)

- `bun run docs:links` — 2122 файла вместе с этой сдачей, нарушений нет (повторён после последней правки; в полном прогоне до сдачи — 2121).
- `bunx dmg-core docs --check` — нарушений нет, документов — 175 (повторён после последней правки).
- `bun run arch:check` — нарушений 0.
- `flock /tmp/open-school-check.lock bun run check` — код выхода 0: `docs:gen:check` — расхождений нет (297 файлов), `lint` — 2197 файлов без правок, `tslint` — чисто, `gen:e2e` — 5 тестов, `test` — 5834 теста в 574 файлах, 0 падений, 464 снимка. Последняя правка после прогона — одна цифра раздела в ссылке концепции (`values.md` § 3 → § 4), проверена `docs:links` и `docs --check`.
