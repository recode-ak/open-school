<!-- dmg-core docs gen — не править -->

# Учебный день потока

Вид: Агрегат (`aggregate`) · id: `open-school/stream/study-day`

Что школа уже сделала с днём потока: одна запись на поток и день. Сейчас — ушла ли вечерняя сводка.

Код: `platform/domain/src/stream/study-day/study-day.ar.ts`

## Связи

- ← Работает с агрегатом: [Прислать итоги дня](index.md#sendDaySummaries)

## Состав

| Вид | Узлов |
|---|---|
| [Событие](events.md) | 2 |

## Свойства

### `state`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `uuid` | string (uuid) | да | Идентификатор сущности |
| `createdAt` | integer | да | Время создания |
| `updatedAt` | integer | да | Время изменения |
| `version` | integer | нет | Версия сущности (оптимистичная блокировка) |
| `streamId` | string (uuid) | да | Идентификатор потока |
| `day` | string | да | День школы — ГГГГ-ММ-ДД |
| `summarySentAt` | integer | нет | Время отправки вечерней сводки |
