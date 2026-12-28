<!-- dmg-core docs gen — не править -->

# Взаимные проверки

Карта графа: что есть и кто с кем связан. Логики внутри узлов (ветвления, порядок проверок), значений (сроки, лимиты), текстов интерфейса, вызовов вне графа (скрипты) и тестов здесь нет — они в коде, путь — строка «Код:».

Вид: Модуль (`module`) · id: `open-school/peer-review`

Кампании и рецензии взаимных проверок студентов.

Код: `platform/domain/src/peer-review/peer-review.module.ts`, `backend/peer-review/src/peer-review.module.ts`

## Связи

- → Зависит от: [Потоки](../stream/index.md), [Задачи](../task/index.md), [Пользователи](../user/index.md) (внешний модуль)

## Состав

| Вид | Узлов |
|---|---|
| Агрегат | 2 |
| UC | 10 |
| Реакция на событие | 4 |
| Задание | 2 |
| Доменное правило | 2 |
| [Событие](events.md) | 3 |
| [Ошибка](errors.md) | 5 |

## Агрегат

| Узел | Описание | Свойства |
|---|---|---|
| [Отзыв](review.md) `review` | Текстовый отзыв одного участника кампании о другом: пара (кампания, автор, адресат) уникальна, повтор перезаписывает текст. |  |
| [Кампания отзывов](review-campaign.md) `review-campaign` | Окно сбора отзывов о судьбе студента потока: субъект и ментор пишут соученикам и друг другу, пока окно не закроется по времени или досрочно — возвратом ушедшего студента в поток. |  |

## UC

| Узел | Описание | Свойства |
|---|---|---|
| [Написать отзыв](createReview.md) `createReview` | Записывает отзыв автора окна об адресате; повтор той же пары перезаписывает текст. | type: command; callers: user |
| [Адресаты отзывов в кампании](getCampaignRecipients.md) `getCampaignRecipients` | Адресаты отзывов автора в окне кампании с отметкой «мой отзыв уже есть», роль автора, ментор, исход субъекта и остаток окна. | type: query; callers: user |
| [Мои кампании отзывов](getMyCampaigns.md) `getMyCampaigns` | Живые кампании отзывов, где пользователь — субъект окна или ментор потока: роль, как кончилась учёба, остаток окна и прогресс отзывов. | type: query; callers: user |
| [Мой отзыв адресату](getMyReview.md) `getMyReview` | Текст моего отзыва адресату в кампании, если он уже написан. | type: query; callers: user |
| [Поводы отзывов](getReviewOccasions.md) `getReviewOccasions` | Кампании отзывов по id: контекст, субъект, исход, ментор и момент итога — повод в карточке отзыва. | type: query; callers: user |
| [Мои отзывы в окне к закрытию](getWindowMiss.md) `getWindowMiss` | Роль автора в окне отзывов, поток и субъект окна, момент закрытия и сколько отзывов написано из положенных; видит автор окна. | type: query; callers: user |
| [Отзывы о человеке](listReviewsAbout.md) `listReviewsAbout` | Плоский список отзывов, адресованных указанному человеку; можно сузить потоком и ролью адресата. | type: query; callers: user |
| [Факты отзывов скоупа](listScopeFacts.md) `listScopeFacts` | Есть ли в скоупе отзывы и сколько их. | type: query; callers: user |
| [Отзывы скоупов](listScopeReviews.md) `listScopeReviews` | Отзывы списка скоупов по адресатам: группы в порядке первого появления, внутри — по времени создания. | type: query; callers: user |
| [Кому сказать о закрытом окне](listWindowMissers.md) `listWindowMissers` | Исполнитель задачи окна отзывов, закрытого сроком, если он написал не всем своим адресатам; задача другого вида или написано всё — пусто. | type: query; callers: system |

## Реакция на событие

| Узел | Описание | Свойства | Связи | Код |
|---|---|---|---|---|
| <a id="closeLeftCampaign"></a>Закрыть окно отзывов об уходе вернувшегося `open-school/peer-review/closeLeftCampaign` | Когда ушедший студент возвращается в поток или снова записывается в него в наборе, окно отзывов о его уходе закрывается в этот момент; написанные отзывы остаются, новые в этом окне не принимаются. У новой записи окна об уходе нет — ничего не меняется. |  | → Подписана на: [Студент зачислен](../stream/events.md#student/enrolled), [Студент возвращён в поток](../stream/events.md#student/reinstated)<br>→ Работает с агрегатом: [Кампания отзывов](review-campaign.md)<br>← Выполняет: [Пишут отзывы](../review/index.md#writing) | `platform/domain/src/peer-review/review-campaign/er/close-left-campaign.er.ts`, `backend/peer-review/src/review-campaign/er/close-left-campaign.er.ts` |
| <a id="closeReviewTasks"></a>Закрыть задачи окна отзывов `open-school/peer-review/closeReviewTasks` | Когда ментор написал отзыв о подопечном, его задача закрывается как решённая; когда студент написал отзывы всем адресатам окна — его задача тоже; когда ушедший студент вернулся в поток или снова записался в него в наборе, обе задачи окна об уходе снимаются. |  | → Вызывает UC: [Закрыть задачи](../task/closeTasks.md)<br>→ Подписана на: [Отзыв записан впервые](events.md#review/created), [Студент зачислен](../stream/events.md#student/enrolled), [Студент возвращён в поток](../stream/events.md#student/reinstated) | `platform/domain/src/peer-review/review-campaign/er/close-review-tasks.er.ts`, `backend/peer-review/src/review-campaign/er/close-review-tasks.er.ts` |
| <a id="createStudentCampaign"></a>Создать кампанию по судьбе студента `open-school/peer-review/createStudentCampaign` | Когда студент завершил модуль потока или ушёл с него, открывается окно отзывов о его судьбе для него самого и ментора; повтор того же вида судьбы для пары (поток, студент) кампанию не создаёт, а вернувшийся и завершивший студент получает окно «завершил» рядом с прежним окном «ушёл». Если к моменту создания ушедший уже снова записался в наборе или возвращён ментором, окно «ушёл» не открывается. |  | → Вызывает UC: [Состав потока](../stream/getStreamMembers.md)<br>→ Публикует: [Кампания отзывов создана](events.md#review-campaign/created)<br>→ Подписана на: [Студент ушёл с учёбы](../stream/events.md#student/abandoned), [Студент завершил модуль потока](../stream/events.md#student/completed)<br>→ Работает с агрегатом: [Кампания отзывов](review-campaign.md)<br>← Выполняет: [Открывается окно отзывов](../review/index.md#opened) | `platform/domain/src/peer-review/review-campaign/er/create-student-campaign.er.ts`, `backend/peer-review/src/review-campaign/er/create-student-campaign.er.ts` |
| <a id="openReviewTasks"></a>Открыть задачи окна отзывов `open-school/peer-review/openReviewTasks` | Когда открылось окно отзывов о судьбе студента потока, ментору открывается задача написать отзыв о подопечном, а самому студенту — написать отзывы ментору и соученикам. |  | → Вызывает UC: [Открыть задачи](../task/openTasks.md)<br>→ Подписана на: [Кампания отзывов создана](events.md#review-campaign/created)<br>← Выполняет: [Открывается окно отзывов](../review/index.md#opened) | `platform/domain/src/peer-review/review-campaign/er/open-review-tasks.er.ts`, `backend/peer-review/src/review-campaign/er/open-review-tasks.er.ts` |

## Задание

| Узел | Описание | Свойства | Связи | Код |
|---|---|---|---|---|
| <a id="openMissedWindows"></a>Открыть пропущенные окна отзывов `open-school/peer-review/openMissedWindows` | Раз в час открывает окна отзывов, которые не открылись сразу после исхода или ухода, — если с него не прошло 7 дней. Вернувшимся и тем, у кого такое окно уже было, не открывает. |  | → Вызывает UC: [Состав потока](../stream/getStreamMembers.md), [У кого кончилась учёба](../stream/listStudyEndings.md)<br>→ Публикует: [Кампания отзывов создана](events.md#review-campaign/created)<br>→ Работает с агрегатом: [Кампания отзывов](review-campaign.md)<br>← Выполняет: [Открывается окно отзывов](../review/index.md#opened) | `platform/domain/src/peer-review/review-campaign/job/open-missed-windows.job.ts`, `backend/peer-review/src/review-campaign/job/open-missed-windows.job.ts` |
| <a id="syncReviewTasks"></a>Сверить задачи по окнам отзывов `open-school/peer-review/syncReviewTasks` | При старте и раз в сутки приводит задачи живых окон отзывов к написанному: заводит недостающие со сроком — концом окна, закрывает неактуальные без события. Задачи истёкших окон закрывает по сроку утренняя сводка задач. |  | → Вызывает UC: [Сверить задачи вида](../task/syncTasks.md)<br>→ Работает с агрегатом: [Кампания отзывов](review-campaign.md) | `platform/domain/src/peer-review/review-campaign/job/sync-review-tasks.job.ts`, `backend/peer-review/src/review-campaign/job/sync-review-tasks.job.ts` |
