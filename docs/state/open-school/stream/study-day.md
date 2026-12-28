<!-- dmg-core docs gen — не править -->

# Учебный день потока

Вид: Агрегат (`aggregate`) · id: `open-school/stream/study-day`

Что школа уже сделала с днём потока: одна запись на поток и день. Ушла ли вечерняя сводка и что с записью дня в polis.

Код: `platform/domain/src/stream/study-day/study-day.ar.ts`

## Связи

- ← Работает с агрегатом: [Прислать итоги дня](index.md#sendDaySummaries), [Записать итоги дня в polis](index.md#syncStreamReports)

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
| `report` | object (поля — в Def, отпечаток a2bd) | нет | Что с записью дня в polis; записи не начинали — нет поля |
