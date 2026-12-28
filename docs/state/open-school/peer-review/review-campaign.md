<!-- dmg-core docs gen — не править -->

# Кампания отзывов

Вид: Агрегат (`aggregate`) · id: `open-school/peer-review/review-campaign`

Окно сбора отзывов о судьбе студента потока: субъект и ментор пишут соученикам и друг другу, пока окно не закроется по времени или досрочно — возвратом ушедшего студента в поток.

Код: `platform/domain/src/peer-review/review-campaign/review-campaign.ar.ts`

## Связи

- ← Работает с агрегатом: [Закрыть окно отзывов об уходе вернувшегося](index.md#closeLeftCampaign), [Создать кампанию по судьбе студента](index.md#createStudentCampaign), [Адресаты отзывов в кампании](getCampaignRecipients.md), [Мои кампании отзывов](getMyCampaigns.md), [Поводы отзывов](getReviewOccasions.md), [Мои отзывы в окне к закрытию](getWindowMiss.md), [Кому сказать о закрытом окне](listWindowMissers.md), [Открыть пропущенные окна отзывов](index.md#openMissedWindows), [Сверить задачи по окнам отзывов](index.md#syncReviewTasks)

## Состав

| Вид | Узлов |
|---|---|
| [Событие](events.md) | 1 |
| [Ошибка](errors.md) | 3 |

## Свойства

### `state`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `uuid` | string (uuid) | да | Идентификатор сущности |
| `createdAt` | integer | да | Время создания |
| `updatedAt` | integer | да | Время изменения |
| `version` | integer | нет | Версия сущности (оптимистичная блокировка) |
| `context` | "stream_fate" | да | Контекст кампании: окно судьбы студента потока |
| `scopeId` | string (uuid) | да | Идентификатор скоупа кампании (для stream_fate — потока) |
| `subjectId` | string (uuid) | да | Идентификатор субъекта окна — студента, чьё событие открыло окно |
| `expiresAt` | integer | да | Время закрытия окна сбора отзывов |
| `participants` | string (uuid)[] | да | Адресуемые соученики: без субъекта и ментора, без дублей |
| `payload` | object (поля — в Def, отпечаток ecec) | да | Специфика окна: исход субъекта, ментор и как кончилась учёба |
