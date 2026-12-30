<!-- dmg-core docs gen — не править -->

# Взаимные проверки

Карта графа: что есть и кто с кем связан. Логики внутри узлов (ветвления, порядок проверок), значений (сроки, лимиты), текстов интерфейса, вызовов вне графа (скрипты) и тестов здесь нет — они в коде, путь — строка «Код:».

Вид: Модуль (`module`) · id: `open-school/peer-review`

Кампании и рецензии взаимных проверок студентов.

Код: `platform/domain/src/peer-review/peer-review.module.ts`, `backend/peer-review/src/peer-review.module.ts`

## Связи

- → Зависит от: [Полис (open-polis)](../polis/index.md) (внешний модуль), [Проекты (open-polis)](../projects/index.md) (внешний модуль), [Анкеты (open-polis)](../questionnaires/index.md) (внешний модуль), [Потоки](../stream/index.md), [Задачи](../task/index.md), [Пользователи](../user/index.md) (внешний модуль)

## Состав

| Вид | Узлов |
|---|---|
| Агрегат | 3 |
| UC | 12 |
| Реакция на событие | 3 |
| Задание | 6 |
| Доменное правило | 2 |
| [Событие](events.md) | 6 |
| [Ошибка](errors.md) | 5 |

## Агрегат

| Узел | Описание | Свойства |
|---|---|---|
| [Отзыв](review.md) `review` | Текстовый отзыв одного участника кампании о другом: пара (кампания, автор, адресат) уникальна, повтор перезаписывает текст. |  |
| [Кампания отзывов](review-campaign.md) `review-campaign` | Окно сбора отзывов о судьбе студента потока: субъект и ментор пишут соученикам и друг другу, пока окно не закроется по времени или досрочно — возвратом ушедшего студента в поток. |  |
| [Отметка о круге отзывов](round-mark.md) `round-mark` | Что школа уже сказала о круге отзывов в polis: сообщили тем, о ком написали; напомнили не закончившим. Одна запись на круг, без слов и без имён; сам круг — в polis. |  |

## UC

| Узел | Описание | Свойства |
|---|---|---|
| [Написать отзыв](createReview.md) `createReview` | Записывает отзыв автора окна об адресате; повтор той же пары перезаписывает текст. Написано всем — задача автора сначала закрывается в polis: он молчит — отзыв не записан. | type: command; callers: user |
| [Адресаты отзывов в кампании](getCampaignRecipients.md) `getCampaignRecipients` | Адресаты отзывов автора в окне кампании с отметкой «мой отзыв уже есть», роль автора, ментор, исход субъекта и остаток окна. | type: query; callers: user |
| [Мои кампании отзывов](getMyCampaigns.md) `getMyCampaigns` | Живые кампании отзывов, где пользователь — субъект окна или ментор потока: роль, как кончилась учёба, остаток окна и прогресс отзывов. | type: query; callers: user |
| [Мой отзыв адресату](getMyReview.md) `getMyReview` | Текст моего отзыва адресату в кампании, если он уже написан. | type: query; callers: user |
| [Поводы отзывов](getReviewOccasions.md) `getReviewOccasions` | Кампании отзывов по id: контекст, субъект, исход, ментор и момент итога — повод в карточке отзыва. | type: query; callers: user |
| [Мои отзывы в окне к закрытию](getWindowMiss.md) `getWindowMiss` | Роль автора в окне отзывов, поток и субъект окна, момент закрытия и сколько отзывов написано из положенных; видит автор окна. | type: query; callers: user |
| [Отзывы о человеке](listPersonReviews.md) `listPersonReviews` | Что о человеке написали в потоках школы, когда он или соученик закончил учёбу: кто, когда, по какому поводу и сколько ответило. Только из закрытых кругов: пока круг открыт, его отзывов не видит никто. Имена — отдельным чтением. Длинный список — страницами. | type: query; callers: user |
| [Отзывы о человеке](listReviewsAbout.md) `listReviewsAbout` | Плоский список отзывов, адресованных указанному человеку; можно сузить потоком и ролью адресата. | type: query; callers: user |
| [Факты отзывов скоупа](listScopeFacts.md) `listScopeFacts` | Есть ли в скоупе отзывы и сколько их. | type: query; callers: user |
| [Отзывы скоупов](listScopeReviews.md) `listScopeReviews` | Отзывы списка скоупов по адресатам: группы в порядке первого появления, внутри — по времени создания. | type: query; callers: user |
| [Отзывы потока](listStreamReviews.md) `listStreamReviews` | Что участники потока написали друг о друге: кто, о ком, когда, по какому поводу и сколько ответило. Только из закрытых кругов: пока круг открыт, его отзывов не видит никто. Имена — отдельным чтением. Длинный список — страницами. | type: query; callers: user |
| [Кому сказать о закрытом окне](listWindowMissers.md) `listWindowMissers` | Исполнитель задачи окна отзывов, закрытого сроком, если он написал не всем своим адресатам; задача другого вида или написано всё — пусто. | type: query; callers: system |

## Реакция на событие

| Узел | Описание | Свойства | Связи | Код |
|---|---|---|---|---|
| <a id="closeLeftCampaign"></a>Закрыть окно отзывов об уходе вернувшегося `open-school/peer-review/closeLeftCampaign` | Когда ушедший студент возвращается в поток или снова записывается в него в наборе, окно отзывов о его уходе закрывается в этот момент; написанные отзывы остаются, новые в этом окне не принимаются, задачи о них отменяются. У новой записи окна об уходе нет — ничего не меняется. |  | → Вызывает UC: [Закрыть задачу приложения](../projects/closeAppTask.md) (внешний модуль)<br>→ Подписана на: [Студент зачислен](../stream/events.md#student/enrolled), [Студент возвращён в поток](../stream/events.md#student/reinstated)<br>→ Работает с агрегатом: [Кампания отзывов](review-campaign.md)<br>← Выполняет: [Пишут отзывы](../review/index.md#writing) | `platform/domain/src/peer-review/review-campaign/er/close-left-campaign.er.ts`, `backend/peer-review/src/review-campaign/er/close-left-campaign.er.ts` |
| <a id="createStudentCampaign"></a>Создать кампанию по судьбе студента `open-school/peer-review/createStudentCampaign` | Когда студент завершил модуль потока или ушёл с него, открывается окно отзывов о его судьбе для него самого и ментора; повтор того же вида судьбы для пары (поток, студент) кампанию не создаёт, а вернувшийся и завершивший студент получает окно «завершил» рядом с прежним окном «ушёл». Если к моменту создания ушедший уже снова записался в наборе или возвращён ментором, окно «ушёл» не открывается. Ментору и студенту сразу открываются задачи об отзывах. |  | → Вызывает UC: [Открыть задачу приложения](../projects/openAppTask.md) (внешний модуль), [Состав потока](../stream/getStreamMembers.md)<br>→ Публикует: [Кампания отзывов создана](events.md#review-campaign/created)<br>→ Подписана на: [Студент ушёл с учёбы](../stream/events.md#student/abandoned), [Студент завершил модуль потока](../stream/events.md#student/completed)<br>→ Работает с агрегатом: [Кампания отзывов](review-campaign.md)<br>← Выполняет: [Открывается окно отзывов](../review/index.md#opened) | `platform/domain/src/peer-review/review-campaign/er/create-student-campaign.er.ts`, `backend/peer-review/src/review-campaign/er/create-student-campaign.er.ts` |
| <a id="tellRound"></a>Сказать о закрытом круге отзывов `open-school/peer-review/tellRound` | На весть polis «круг закрыт» читает круг; повод — судьба студента — ставит отметку и на каждого, о ком написали, выпускает одно событие. Ночью событий нет, только отметка: утром скажет `tellNightRounds`. Круг другого приложения или с другим поводом, перенесённый круг и повтор вести ничего не меняют. |  | → Вызывает UC: [Круг целиком](../questionnaires/getRound.md) (внешний модуль)<br>→ Публикует: [Круг отзывов закрылся без «Готово»](events.md#round-mark/missed), [О человеке сказали в круге отзывов](events.md#round-mark/told)<br>→ Подписана на: [Круг закрыт](../questionnaires/events.md#round/closed) (внешний модуль)<br>→ Работает с агрегатом: [Отметка о круге отзывов](round-mark.md) | `platform/domain/src/peer-review/round-mark/er/tell-round.er.ts`, `backend/peer-review/src/round-mark/er/tell-round.er.ts` |

## Задание

| Узел | Описание | Свойства | Связи | Код |
|---|---|---|---|---|
| <a id="closeReturnedRounds"></a>Закрыть круги вернувшихся `open-school/peer-review/closeReturnedRounds` | Раз в час сверяет открытые круги отзывов об уходе с составом потока и закрывает круг того, кто снова учится: не позже часа после того, как polis ответил. Потока нет — круг не трогает. |  | → Вызывает UC: [Закрыть круг](../questionnaires/closeRound.md) (внешний модуль), [Ход открытых кругов](../questionnaires/listRoundProgress.md) (внешний модуль), [Состав потока](../stream/getStreamMembers.md) | `platform/domain/src/peer-review/round-mark/job/close-returned-rounds.job.ts`, `backend/peer-review/src/round-mark/job/close-returned-rounds.job.ts` |
| <a id="openMissedWindows"></a>Открыть пропущенные окна отзывов `open-school/peer-review/openMissedWindows` | Раз в час открывает окна отзывов, которые не открылись сразу после исхода или ухода, — если с него не прошло 3 дня. Вернувшимся и тем, у кого такое окно уже было, не открывает. |  | → Вызывает UC: [Открыть задачу приложения](../projects/openAppTask.md) (внешний модуль), [Состав потока](../stream/getStreamMembers.md), [У кого кончилась учёба](../stream/listStudyEndings.md)<br>→ Публикует: [Кампания отзывов создана](events.md#review-campaign/created)<br>→ Работает с агрегатом: [Кампания отзывов](review-campaign.md)<br>← Выполняет: [Открывается окно отзывов](../review/index.md#opened) | `platform/domain/src/peer-review/review-campaign/job/open-missed-windows.job.ts`, `backend/peer-review/src/review-campaign/job/open-missed-windows.job.ts` |
| <a id="remindLastDay"></a>Напомнить в последний день круга отзывов `open-school/peer-review/remindLastDay` | Раз в час с 9:00 до 21:00 по школе ищет в polis круги отзывов, до конца которых не больше суток, и говорит каждому, кто не нажал «Готово»: ещё не писал или не отправил. Один раз на круг; ночью не делает ничего. |  | → Вызывает UC: [Ход открытых кругов](../questionnaires/listRoundProgress.md) (внешний модуль)<br>→ Публикует: [Последний день круга отзывов](events.md#round-mark/lastDay)<br>→ Работает с агрегатом: [Отметка о круге отзывов](round-mark.md) | `platform/domain/src/peer-review/round-mark/job/remind-last-day.job.ts`, `backend/peer-review/src/round-mark/job/remind-last-day.job.ts` |
| <a id="syncReviewTasks"></a>Сверить задачи по окнам отзывов `open-school/peer-review/syncReviewTasks` | Раз в час приводит задачи об отзывах в polis к открытым окнам: заводит недостающие, закрывает лишние — отменой, а задачи истёкших окон — по сроку и только с 9:00 до 21:00 по школе. |  | → Вызывает UC: [Закрыть задачу приложения](../projects/closeAppTask.md) (внешний модуль), [Открытые задачи приложения](../projects/listAppTasks.md) (внешний модуль), [Сверить задачи приложения](../projects/syncAppTasks.md) (внешний модуль)<br>→ Работает с агрегатом: [Кампания отзывов](review-campaign.md) | `platform/domain/src/peer-review/review-campaign/job/sync-review-tasks.job.ts`, `backend/peer-review/src/review-campaign/job/sync-review-tasks.job.ts` |
| <a id="tellMissedRounds"></a>Сказать о кругах, весть о конце которых пропала `open-school/peer-review/tellMissedRounds` | Раз в час, при запуске и после пропуска вестей берёт в polis круги отзывов, закрытые за неделю, и о тех, по которым школа ещё не сказала, говорит тем, о ком написали. Ночью событий нет, только отметка: утром скажет `tellNightRounds`. Круги с другим поводом и перенесённые не трогает. Список прочитать не вышло — прогон с отказом: его повторят. |  | → Вызывает UC: [Круг целиком](../questionnaires/getRound.md) (внешний модуль), [Круги](../questionnaires/listRounds.md) (внешний модуль)<br>→ Публикует: [Круг отзывов закрылся без «Готово»](events.md#round-mark/missed), [О человеке сказали в круге отзывов](events.md#round-mark/told)<br>→ Работает с агрегатом: [Отметка о круге отзывов](round-mark.md) | `platform/domain/src/peer-review/round-mark/job/tell-missed-rounds.job.ts`, `backend/peer-review/src/round-mark/job/tell-missed-rounds.job.ts` |
| <a id="tellNightRounds"></a>Сказать утром о кругах, закрытых ночью `open-school/peer-review/tellNightRounds` | Раз в час с 9:00 до 21:00 по школе берёт отметки о кругах отзывов, по которым ещё не сказано, читает эти круги в polis и о закрытых говорит тем, о ком написали. Ночью не делает ничего. |  | → Вызывает UC: [Круг целиком](../questionnaires/getRound.md) (внешний модуль)<br>→ Публикует: [Круг отзывов закрылся без «Готово»](events.md#round-mark/missed), [О человеке сказали в круге отзывов](events.md#round-mark/told)<br>→ Работает с агрегатом: [Отметка о круге отзывов](round-mark.md) | `platform/domain/src/peer-review/round-mark/job/tell-night-rounds.job.ts`, `backend/peer-review/src/round-mark/job/tell-night-rounds.job.ts` |
