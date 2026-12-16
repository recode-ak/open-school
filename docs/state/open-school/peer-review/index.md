<!-- dmg-core docs gen — не править -->

# Взаимные проверки

Карта графа: что есть и кто с кем связан. Логики внутри узлов (ветвления, порядок проверок), значений (сроки, лимиты), текстов интерфейса, вызовов вне графа (скрипты) и тестов здесь нет — они в коде, путь — строка «Код:».

Вид: Модуль (`module`) · id: `open-school/peer-review`

Кампании и рецензии взаимных проверок студентов.

Код: `platform/domain/src/peer-review/peer-review.module.ts`, `backend/peer-review/src/peer-review.module.ts`

## Связи

- → Зависит от: [Потоки](../stream/index.md), [Пользователи](../user/index.md)

## Состав

| Вид | Узлов |
|---|---|
| Агрегат | 2 |
| UC | 8 |
| Реакция на событие | 2 |
| Доменное правило | 2 |
| [Событие](events.md) | 2 |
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
| [Мои кампании отзывов](getMyCampaigns.md) `getMyCampaigns` | Живые кампании отзывов, где пользователь — субъект окна или ментор потока: роль, остаток окна и прогресс отзывов. | type: query; callers: user |
| [Мой отзыв адресату](getMyReview.md) `getMyReview` | Текст моего отзыва адресату в кампании, если он уже написан. | type: query; callers: user |
| [Поводы отзывов](getReviewOccasions.md) `getReviewOccasions` | Кампании отзывов по id: контекст, субъект, исход, ментор и момент итога — повод в карточке отзыва. | type: query; callers: user |
| [Отзывы о человеке](listReviewsAbout.md) `listReviewsAbout` | Плоский список отзывов, адресованных указанному человеку; можно сузить потоком и ролью адресата. | type: query; callers: user |
| [Факты отзывов скоупа](listScopeFacts.md) `listScopeFacts` | Есть ли в скоупе отзывы и сколько их. | type: query; callers: user |
| [Отзывы скоупов](listScopeReviews.md) `listScopeReviews` | Отзывы списка скоупов по адресатам: группы в порядке первого появления, внутри — по времени создания. | type: query; callers: user |

## Реакция на событие

| Узел | Описание | Свойства | Связи | Код |
|---|---|---|---|---|
| <a id="closeLeftCampaign"></a>Закрыть окно отзывов об уходе вернувшегося `open-school/peer-review/closeLeftCampaign` | Когда ушедший студент возвращается в поток, окно отзывов о его уходе закрывается в момент возврата; написанные отзывы остаются, новые в этом окне не принимаются. |  | → Подписана на: [Студент возвращён в поток](../stream/events.md#student/reinstated)<br>→ Работает с агрегатом: [Кампания отзывов](review-campaign.md) | `platform/domain/src/peer-review/review-campaign/er/close-left-campaign.er.ts`, `backend/peer-review/src/review-campaign/er/close-left-campaign.er.ts` |
| <a id="createStudentCampaign"></a>Создать кампанию по судьбе студента `open-school/peer-review/createStudentCampaign` | Когда студент завершил модуль потока или ушёл с него, открывается окно отзывов о его судьбе для него самого и ментора; повтор того же вида судьбы для пары (поток, студент) кампанию не создаёт, а вернувшийся и завершивший студент получает окно «завершил» рядом с прежним окном «ушёл». |  | → Вызывает UC: [Состав потока](../stream/getStreamMembers.md)<br>→ Публикует: [Кампания отзывов создана](events.md#review-campaign/created)<br>→ Подписана на: [Студент ушёл с учёбы](../stream/events.md#student/abandoned), [Студент завершил модуль потока](../stream/events.md#student/completed)<br>→ Работает с агрегатом: [Кампания отзывов](review-campaign.md) | `platform/domain/src/peer-review/review-campaign/er/create-student-campaign.er.ts`, `backend/peer-review/src/review-campaign/er/create-student-campaign.er.ts` |
