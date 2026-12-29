<!-- dmg-core docs gen — не править -->

# Учебный день потока

Вид: Агрегат (`aggregate`) · id: `open-school/stream/study-day`

Что школа уже сделала с днём потока: одна запись на поток и день. Ушла ли вечерняя сводка, а в понедельник — сводка прошедшей недели, и что с записями дня и прошедшей недели в polis.

Код: `platform/domain/src/stream/study-day/study-day.ar.ts`

## Связи

- ← Работает с агрегатом: [Прислать итоги дня](index.md#sendDaySummaries), [Прислать итоги недели](index.md#sendWeekSummaries), [Записать итоги дня в polis](index.md#syncStreamReports), [Записать недели групп в polis](index.md#syncStreamWeeks)

## Состав

| Вид | Узлов |
|---|---|
| [Событие](events.md) | 4 |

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
| `weekSummarySentAt` | integer | нет | Время отправки сводки прошедшей недели: только у понедельника |
| `report` | object (поля — в Def, отпечаток a2bd) | нет | Что с записью дня в polis; записи не начинали — нет поля |
| `weekReport` | object (поля — в Def, отпечаток a2bd) | нет | Что с записью прошедшей недели в polis: только у понедельника; записи не начинали — нет поля |
