<!-- dmg-core docs gen — не править -->

# Создать поток

Вид: UC (`useCase`) · id: `open-school/stream/createStream` · открыт человеку

Создаёт поток по модулю курса с набором студентов, расходует следующий номер школы (UC в название его не подставляет) и фиксирует снимок контента модуля.

Код: `platform/domain/src/stream/stream/uc/create-stream.uc.ts`, `backend/stream/src/stream/uc/create-stream.uc.ts`

## Связи

- → Вызывает UC: [Снимок контента модуля](../course/getModuleSnapshot.md), [Название модуля](../course/getModuleTitle.md), [Завести полис внутри](../polis/foundPolis.md) (внешний модуль), [Полис](../polis/getPolis.md) (внешний модуль), [Открыть набор](../polis/openEnrollment.md) (внешний модуль), [Завести проект](../projects/createProject.md) (внешний модуль)
- → Проверяет правило: [Старт не в прошлом](stream.md#startNotInPast), [Название свободно](stream.md#titleFree)
- → Публикует: [Поток создан](events.md#stream/created)
- → Отказывает ошибкой: [Модуль не найден](../course/errors.md#module/MODULE_NOT_FOUND), [Полис закрыт](../polis/errors.md#polis/POLIS_CLOSED) (внешний модуль), [Человек не найден](../polis/errors.md#polis/POLIS_PERSON_UNKNOWN) (внешний модуль), [Внутри дела ещё открыто](../projects/errors.md#project/PROJECT_INSIDE_OPEN) (внешний модуль), [Выполненным не закрыть: принято не всё или не сказано, что приняли](../projects/errors.md#project/PROJECT_STAGES_NOT_ACCEPTED) (внешний модуль), [Создать поток может организатор школы в polis. Попроси организатора школы добавить тебя](errors.md#stream/STREAM_NOT_ORGANIZER), [Ответ задерживается. Мы доделаем сами, а не выйдет — напишем. Нажимать ещё раз не нужно](errors.md#stream/STREAM_POLIS_SILENT), [Время старта уже прошло — укажи дату и время позже текущих](errors.md#stream/STREAM_START_IN_PAST), [Поток с таким названием уже есть. Выбери другое название.](errors.md#stream/STREAM_TITLE_TAKEN)
- → Работает с агрегатом: [Поток](stream.md)
- ← Вызывает UC: [📝 Создать поток](../../openSchoolUi/streams/streamCreate.md#create)
- ← Выполняет: [Решает открыть поток](../mentor-stream/index.md#plan), [Ждёт набора](../student-path/index.md#open)

## Свойства

- `type`: command
- `callers`: user
- `policy`: `canCreate` — Ментор школы; отказ: «Создать поток может ментор школы»

### `input`

| Поле | Тип | Обязательное | Описание | Метка |
|---|---|---|---|---|
| `title` | string | да | Заголовок потока |  |
| `description` | string | да | Описание потока |  |
| `moduleId` | string (uuid) | да | Идентификатор модуля потока |  |
| `startDate` | integer | да | Время начала потока |  |
| `venue` | string | нет | Место встречи потока: адрес или ссылка; нет — не указано |  |
| `goal` | string | нет | Цель обучения |  |
| `result` | string | нет | Результат обучения |  |
| `rules` | string | нет | Правила прохождения |  |
| `additional` | string | нет | Дополнительные материалы |  |
| `targetAudience` | string | нет | Целевая аудитория |  |
| `enrollmentKey` | string | нет | Кодовое слово для зачисления; не задано — запись свободная | чувствительное |

### `output`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamId` | string (uuid) | да | Идентификатор сущности |
