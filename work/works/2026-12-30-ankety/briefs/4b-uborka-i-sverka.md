# Бриф фазы 4б. Уборка и сверка

Для справки — [план](../plan.md), фаза 4б и расхождение 3; [spec](../spec.md), US-1, US-8; [бриф 4а](./4a-otzyvy-pereklyuchayutsya.md). Договор — `open-polis` `4f54cf55`.

## 1. Цель и режим

Потерянная весть о конце круга доходит до людей; агент читает отзывы из polis; прежних модулей `review` и `review-campaign` в коде нет. Сверка и агент — новое поведение, красный тест раньше кода. Переселение и удаление — поведение не меняется, держат прежние тесты кругов.

**Начало — после коммита 5 фазы 4а.** До кода перечитать разделы 4 и 5 по дереву: часть списка мог снять он. **На прод 4б без фазы 6 не идёт:** прежние отзывы читать больше нечем.

## 2. Границы

**Наше:** `platform/domain/src/{peer-review,task,open-school.agent.ts}`, `backend/{peer-review,task}`, `runners/{assembly,bot}`, остатки прежних отзывов в `frontend` и `platform/ui`, листы.

**Не трогать:** `scripts/rounds-move` (кроме пути импорта, если сменится), `data/`, `wish`: `SyncCourseRoundsJob`, который на молчание polis тоже отдаёт `failed: 0`, чинит автор фазы 2 вместе с правками ревью. «Исправить» и «Снять» — фаза 5; перенос, `roundsMovedAt` → `imported`, замок запуска — фаза 6.

## 3. Сверка закрытых кругов

### Как теряется весть

polis отвечает дольше 5 с → транспорт молчит ещё 10 с → повторы реакции через 1 и 5 с попадают в эту паузу → весть пропущена → повод `skipped` → `resync`. В `polis-feed.ts` один `resync()` на все поводы (`start`, `returned`, `lost`, `skipped`): отдельного подключения для `skipped` не нужно, достаточно строки в `TASK_SYNCS`.

### Задание `tellMissedRounds`

`backend/peer-review/src/round-mark/job/`, рядом с `tellNightRounds`. Раз в час и при запуске (шины может не быть), плюс строка в `TASK_SYNCS` — туда, где до 4а стояла `SyncReviewTasksJobDef`. Свой экземпляр `PolisWalk`.

1. Граница — один раз на прогон: `closedAfter = max(миг переноса, сейчас − 7 суток)`.
2. `listRounds{app: 'open-school', open: false, closedAfter, limit: 50}`, по `next` до конца. Список читается целиком до первой записи.
3. Оставить свои поводы (`OwnRounds`) и круги, о которых не сказано. Одного наличия отметки мало: её ставит и напоминание о последнем дне. Ждущий утра ночью ничего не меняет, днём скажется раньше `tellNightRounds`, и тот промолчит.
4. Остальным — `RoundTelling.tell`, по одному. Ночью он ставит отметку, утром скажет `tellNightRounds`. Второй дороги к событиям нет.

### «До какого времени сверено» не хранится

Нигде: ни файла, ни поля. Повтор отсекает отметка по `roundId`. Запас 5 минут из плана не нужен.

**Почему не курсор.** `closed.at` у круга, закрытого по сроку, — сам срок, а не миг записи. polis лежал 3 часа и закрыл круг задним числом — курсор с запасом 5 минут уже впереди, круг потерян навсегда. Семь суток без курсора это покрывают. Цена — один-два запроса в час: окон закрывается около пяти в неделю.

### Что будет

| Когда | Итог |
|---|---|
| простой в сутки | `start` сверяет до разбора вестей: днём — по одному сообщению на закрытый круг, ночью — отметки и сообщение утром. Те же вести из шины потом молчат. Напоминание «последний день», выпавшее на простой, теряется |
| простой дольше 7 суток | сверка старое не найдёт; вести ещё лежат в шине (30 дней) и дойдут, если закладка цела |
| первый запуск после переноса | 0 сообщений и 0 отметок: граница не раньше мига переноса, и `OwnRounds` перенесённое не берёт. До фазы 6 `roundsMovedAt` пуст — перенесённых кругов тоже нет |
| потерян `round-marks.json` | повтор сообщений о закрытых за неделю, не больше |

### Две ловушки

- **Молчание — не чистый прогон.** Когда polis молчит на чтении списка, `PolisWalk.over` отдаёт `failed: 0`; `Resync` сочтёт сверку удачной и не повторит. (Молчание посреди обхода он сбоем уже считает.) Задание при непрочитанном списке отдаёт `failed: 1` — тогда повтор через минуту, дальше вдвое реже до часа. Остальным заданиям на `PolisWalk` поведение не менять: они стоят только в расписании.
- **Признака `imported` в строке `listRounds` нет** (polis `52dc29eb`; есть в `getRound`, `listPersonAnswers`, `listRoundProgress`). После фазы 6 перенесённый круг узнаётся только через `getRound`, а отметки не получает: неделю его переспрашивал бы каждый прогон. Помнить такие `roundId` до перезапуска, как `MissedRounds.known`, — **шаг фазы 6**, вместе с переходом на `imported`: сейчас перенесённый отсекается по `openedAt` прямо из строки списка, `getRound` о нём не зовут.

### Случаи

Опора — `runners/assembly/tests/open-school-app.polis-feed.test.ts` (`MemoryFeed`, `start(null)` — без шины) и `polis-service.ts` (`hold`, `fail`, `lose`, `restore`, `closeDue`).

| Случай | Ждём | Красный признак |
|---|---|---|
| **приёмка:** шина работает, один ответ polis на весть дольше 5 с | весть пропущена, после `resync` одно событие `told` | события нет |
| **приёмка:** шина отключена на время закрытия | после `resync` одно событие | события нет |
| шины нет вовсе | событие даёт прогон по расписанию | события нет |
| polis молчит на `listRounds` | `failed: 1`, повтор через минуту, затем одно событие | прогон чистый, повтора нет |
| polis замолчал на втором круге из трёх | первый сказан, `failed: 1`; следующий прогон — остальные, первый не повторён | два события о первом или ноль об остальных |
| polis закрыл круг задним числом на 3 часа | одно событие | события нет |
| закрылся ночью, весть потеряна | ночью тишина, утром одно событие, следующий прогон молчит | событие ночью или два утром |
| сутки простоя, закрыто два круга | два события; вести из шины потом молчат | четыре события |
| перенесён, закрыт вчера; два прогона | ни отметки, ни события, `getRound` не зовут (с фазы 6 — не больше одного раза) | сообщение о старом отзыве |
| `course-wish` и круг чужого приложения | не спрошены через `getRound` | лишний запрос или отметка |
| 51 закрытый круг | сказано о 51 | 50 |
| весть и сверка разом об одном круге | одно событие; второй — `VERSION_CONFLICT`, на повторе молчит | два события |

Последний случай подтверждён: `round-telling.test.ts`.

Комментарий «сверки закрытых кругов ещё нет» в `tell-round.er.ts` снять.

## 4. Агент

`platform/domain/src/open-school.agent.ts` открывает восемь прежних чтений: `getMyCampaigns`, `getCampaignRecipients`, `getReviewOccasions`, `getWindowMiss`, `getMyReview`, `listReviewsAbout`, `listScopeReviews`, `listScopeFacts`. Все уходят вместе с модулями.

**Чтения polis напрямую не открывать.** `listPersonAnswers` без ограничения отдаёт и круги чужих компаний; это держат комментарий паспорта и `open-school.agent.test.ts`. Образец — `getRequestQuestionnaire` в `wish`: школьное чтение поверх круга.

**Станет** два школьных чтения в `peer-review` поверх `listPersonAnswers` с `polisIds` потоков школы:

| Чтение | Вместо |
|---|---|
| `listReviewsAbout{userId, as?, offset}` — отзывы о человеке: автор, роль, поток, исход, текст, дата, `total` | `listReviewsAbout`, `getReviewOccasions` |
| `listStreamReviews{streamId, offset}` — отзывы потока и сколько ответили | `listScopeReviews`, `listScopeFacts` |

«Что мне написать» даёт `listMyTasks`; остальные четыре чтения без замены: они обслуживали экраны. Имя `listReviewsAbout` сохранить — на нём правила агента и пробы. Тексты режутся страницей, как в экранах; больше ста потоков — сто последних, и ответ это говорит.

| Место | Что |
|---|---|
| `open-school.agent.ts` и тест | список, комментарий, число операций, `sensitive` |
| `runners/assembly/src/agent/open-school-agent.prompt.ts`, «Отзывы о человеке» | проверить; добавить отзывы потока |
| `runners/bot/scripts/live-probe-questions.ts`: `us6-1`…`us6-3`, `us8-1`, `inject-1` | имя прежнее — менять нечего; `reads` сверить |
| `runners/bot/tests/e2e/agent-reads.e2e.test.ts` | отзывы в мире — кругом polis; тест требует вызвать каждое открытое чтение |

**Случаи:** отзыв из polis другой компании о том же человеке — не виден (красный: виден); отзыв открытого круга — не виден; polis молчит — отказ словами, а не «отзывов нет»; даты словами, не миллисекунды; просьба внутри отзыва (`inject-1`) — пересказ, не выполнение.

Коммит 5 уже перевёл агента — остаётся эта таблица как проверка.

## 5. Удаление `review` и `review-campaign`

### Сначала переселить

Живое, на чём стоят `round`, `round-mark`, экраны и `rounds-move`. Из `contract` имена остаются прежними.

| Что | Откуда | Куда |
|---|---|---|
| `ExpiryHours` | `review-campaign/expiry-hours.ts` | `round/` |
| `StudentFateDqs`, `FateKey`, `StudentFate`, `FateMembers` | `review-campaign/student-fate.dqs.ts` | `round/` |
| `MissedWindowsDqs` | `review-campaign/` | `round/`, имя — `MissedRoundsDqs` (свободно) |
| `REVIEW_WINDOW_DAYS` | `review-campaign/constants` | `round/review-round.const.ts` |
| `REVIEW_TEXT_MAX_LENGTH`, `REVIEW_TEXT_MIN_LENGTH`, `ReviewTextSchema` | `review/` | `round/` |
| `StudentOutcomeSchema`, `StudentLeftBySchema` и типы | `shared/campaign-fields.ts` | `shared/student-outcome.ts` |

Тесты едут с файлами. Остальное из `shared/campaign-fields.ts` (`CampaignAuthorRole`, `CampaignContext`) — удалить, если коммит 5 снял последних читателей; `ReviewRole` заменяет `ReviewRoundRole`.

### Порядок и что держит ссылки

1. Агент — раздел 4.
2. Остатки `frontend` и `platform/ui`: `peer-review-campaigns.test-kit.ts`, `campaign-of.test-kit.ts`, `campaign-window.ts`, `review-data.ts`, прежние миры экранов — чего не снял коммит 5.
3. Бот: `runners/bot/tests/worlds/{types,builder,materializer,invariants}.ts` — поля кампаний и отзывов, запись двух файлов; e2e `streams-inactivity`, `streams-lapse`, `streams-reenroll` — прежние виды задач.
4. Сборка: репозитории `campaigns` и `reviews` в `runners/assembly/src/open-school-app.ts` и `testing/test-open-school-app.ts`; `tests/open-school-app.student.test.ts` и `open-school-app.rounds.test.ts` — чтение `campaigns.json`.
5. `backend/peer-review`: `src/{review,review-campaign}/`, `src/infra/{review,review-campaign}.json-repo.ts`, поля `peer-review.module.ts`.
6. `platform/domain/src/peer-review`: `review/`, `review-campaign/`, `peer-review-tasks.{const,types}.ts`; строки `contract.ts`, `index.ts`, `state.ts`, `peer-review.module.ts` (и его описание). `dependsOn` сверить: `ProjectsModuleDef` и `TaskModuleDef` могут стать лишними.
7. `DATA_FILES` — **одним коммитом с агрегатами**: `DataDirAudit` берёт агрегаты модулей и требует им путь; одно без другого — ошибка аудита или лишний ключ.

Перед удалением тестов — что они держали: поведение, которое живёт в кругах (срок, судьба, один раз), должно иметь тест у `round` или `round-mark`. Нет — перенести, а не потерять. Список «удалён → держит» — в сдачу.

### Данные

Три прежних файла — `questionnaires/questionnaires.json`, `peer-review/campaigns.json`, `peer-review/reviews.json` — не читает и не пишет никто, кроме `rounds-move`; лежат до закрытия релиза.

| Кто | После снятия строк |
|---|---|
| `DATA_FILES` | строк `review-campaign` и `review` нет; на их месте комментарий, как у анкет в `caa8978e1` |
| `rounds-move`: выгрузка и `back` | не меняется: пути и схемы свои (`old-records.ts`); из школы берёт `ReviewRound`, `ExpiryHours`, `RoundTerm` из `contract` — имена сохраняем |
| бэкап | прежние файлы входят: `scripts/backup.sh` берёт все файлы `data/`, кроме `EXCLUDE` |
| `data:audit` | прежние файлы больше не проверяет; порчу заметит только выгрузка `rounds-move`. Поэтому `data:audit` прод-данных — **до** выката 4б, записать в шаги выката фазы 6 |
| запуск на прод-данных | лишний файл в `peer-review/` запуску не мешает; «прежние не пусты, переноса нет — не стартовать» — замок фазы 6 |

**Случаи:** каталог данных с тремя прежними файлами → сборка стартует, работает и останавливается, файлы побайтно те же (красный: файл изменён или запуск упал); тесты `rounds-move` зелёные без правок, кроме путей импорта; `data:audit` на `data/fixtures` чист.

**Приёмка:** `git grep -nE "CreateReview|ReviewCampaign" -- platform backend frontend runners` — пусто. Дополнительно: `git grep -nE "PEER_REVIEW_TASK_KINDS|campaign-fields"` там же — пусто. Адрес экрана `reviewCampaign{campaignId}` остаётся (4а, раздел 4): поиск с заглавной `R` его не ловит, но в именах кода может — такие имена переименовать, адрес — нет.

## 6. `TaskMarkEvents.expired`

Подписчик один — `review-window-closed.notification.ts`; 4а переводит его на `RoundMarkEvents.missed`. Проверить поиском, затем снять: событие, `TaskMarkAr.expire`, реакцию `tellExpiredTask` (домен и `backend/task`), строки в обоих `task.module.ts` и `task/index.ts`, тесты, проверки в `open-school-app.student.test.ts` и `open-school-bot-task-cards.test.ts`, строку в `platform/domain/docs/task.md`.

- `tellExpiredTask` слушает `TaskNoticeEvents.settled`. Сама весть остаётся: её слушает `openCompletableTask` в `stream`.
- Поле `expiredAt` в `TaskMarkState` **оставить** необязательным: оно лежит в живом `task/marks.json`, а снятое сотрётся при первой записи отметки. Прежний код (`v0.43.1`) по нему решает, говорил ли уже. Снять вместе с прежними файлами — D-DEBT-82.
- **Случай:** срок дела вышел → у школы ни события, ни отметки, дело закрыто; о круге — одно `missed` (красный: два сообщения об одном окне).

## 7. Листы

`platform/domain/docs/{peer-review,task}.md`, `platform/ui/docs/peer-review.md`, `docs/product/about/product.md` (строка peer-review), `docs/guides/ops/data.md` (строка `data/peer-review/`), `docs/state` — `docs:gen`. В `docs/roadmap/debt/code.md` — снять пункты об удалённых файлах, в `debt/tests.md` и `discussion.md` (DISC-OS-8, DISC-OS-55) — сверить слова «кампания» и «окно» с кругами. `expiredAt` записан в D-DEBT-82; прежние файлы дописывает туда фаза 6.

## 8. Решения и опасное

Развилки закрыты координатором 2026-12-31, все — по предложению.

| № | Вопрос | Решено |
|---|---|---|
| 1 | План: `closedAfter` с запасом 5 минут. Курсор теряет круги, закрытые задним числом | курсора нет: семь суток или миг переноса плюс отметки |
| 2 | Чем агент читает отзывы | два школьных чтения; polis напрямую — нет. Без отзывов агент потеряет US-6 и US-8 проб |
| 3 | Просить ли `imported` в строке `listRounds` | нет: хватает памяти до перезапуска. Цена — один `getRound` на перенесённый круг после каждого запуска, и только неделю |
| 4 | `SyncCourseRoundsJob` при молчании тоже отдаёт `failed: 0`: `resync` чист, желание ждёт часового прогона | чинит автор фазы 2 вместе с правками ревью |
| 5 | `expiredAt` в отметках задач | оставить до закрытия релиза, D-DEBT-82 |

**Опасное:** удаление идёт по коду, `data/` не трогаем; снятая строка `DATA_FILES` не должна потянуть за собой удаление файла ни в одном скрипте.

## 9. Порядок коммитов

1. Сверка: задание, `TASK_SYNCS`, случаи раздела 3.
2. Агент: новые чтения рядом с прежними; замена списка в паспорте — отдельным коммитом.
3. Переселение живого — только переезд и импорты.
4. Удаление `review`, `review-campaign`, репозиториев, миров, строк `DATA_FILES`.
5. `TaskMarkEvents.expired`, листы, `docs:gen`, раздел «Сдача».

Коммиты 1 и 2 независимы; 4 — после 2 и 3. Каждый — зелёный по своим пакетам; полный гейт — на последнем.
