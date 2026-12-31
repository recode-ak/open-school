<!-- dmg-core docs gen — не править -->

# Отметка о круге отзывов

Вид: Агрегат (`aggregate`) · id: `open-school/peer-review/round-mark`

Что школа уже сказала о круге отзывов в polis: сообщили тем, о ком написали; напомнили не закончившим. Одна запись на круг, без слов и без имён; сам круг — в polis.

Код: `platform/domain/src/peer-review/round-mark/round-mark.ar.ts`

## Связи

- ← Работает с агрегатом: [Отзывы о человеке](listPersonReviews.md), [Отзывы потока](listStreamReviews.md), [Напомнить в последний день круга отзывов](index.md#remindLastDay), [Сказать о кругах, весть о конце которых пропала](index.md#tellMissedRounds), [Сказать утром о кругах, закрытых ночью](index.md#tellNightRounds), [Сказать о закрытом круге отзывов](index.md#tellRound)

## Состав

| Вид | Узлов |
|---|---|
| [Событие](events.md) | 3 |

## Свойства

### `state`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `uuid` | string (uuid) | да | Идентификатор сущности |
| `createdAt` | integer | да | Время создания |
| `updatedAt` | integer | да | Время изменения |
| `version` | integer | нет | Версия сущности (оптимистичная блокировка) |
| `toldAt` | integer | нет | Время когда сказали тем, о ком написали |
| `remindedAt` | integer | нет | Время когда напомнили не закончившим |
