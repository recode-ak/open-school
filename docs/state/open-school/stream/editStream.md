<!-- dmg-core docs gen — не править -->

# Изменить поток

Вид: UC (`useCase`) · id: `open-school/stream/editStream` · открыт человеку

Меняет название, тексты, место, момент старта, кодовое слово и срок без занятий потока в пределах, которые допускает его статус. Перенос старта сначала снимает или открывает в polis дело «Запустить поток».

Код: `platform/domain/src/stream/stream/uc/edit-stream.uc.ts`, `backend/stream/src/stream/uc/edit-stream.uc.ts`

## Связи

- → Вызывает UC: [Закрыть задачу приложения](../projects/closeAppTask.md) (внешний модуль), [Открыть задачу приложения](../projects/openAppTask.md) (внешний модуль)
- → Проверяет правило: [Поток сохранён](stream.md#noBegunStream), [Старт не в прошлом](stream.md#startNotInPast), [Название свободно](stream.md#titleFree)
- → Публикует: [Дата старта перенесена](events.md#stream/startRescheduled)
- → Отказывает ошибкой: [Поток в архиве — его не меняют](errors.md#stream/STREAM_ARCHIVED_READONLY), [Набор закрыт — дату старта больше не поменять](errors.md#stream/STREAM_ENROLLMENT_FIELDS_LOCKED), [Поток завершён — кодовое слово больше не меняют](errors.md#stream/STREAM_ENROLLMENT_KEY_CLOSED), [Срок без занятий меняется, пока поток не завершён](errors.md#stream/STREAM_IDLE_TERM_CLOSED), [Поток не найден](errors.md#stream/STREAM_NOT_FOUND), [Поток ещё сохраняется — попробуй через минуту](errors.md#stream/STREAM_POLIS_PENDING), [Время старта уже прошло — укажи дату и время позже текущих](errors.md#stream/STREAM_START_IN_PAST), [Поток с таким названием уже есть. Выбери другое название.](errors.md#stream/STREAM_TITLE_TAKEN)
- → Работает с агрегатом: [Поток](stream.md)
- ← Вызывает UC: [🗑️ Убрать слово](../../openSchoolUi/streams/streamEdit.md#clearKey), [✏️ Описание](../../openSchoolUi/streams/streamEdit.md#editDescription), [✏️ Кодовое слово](../../openSchoolUi/streams/streamEdit.md#editKey), [✏️ Дата старта](../../openSchoolUi/streams/streamEdit.md#editStart), [✍️ Новый срок](../../openSchoolUi/streams/streamIdleTerm.md#write)
- ← Выполняет: [Программа предупреждает, что учёба закончится](../idle/index.md#lapse), [Запускает поток](../mentor-stream/index.md#launch), [Ведёт поток](../mentor-stream/index.md#lead), [Набирает студентов](../mentor-stream/index.md#recruit)

## Свойства

- `type`: command
- `callers`: user
- `policy`: `canEdit` — Ментор потока, организатор школы или модератор: `isStreamMentor` — Ментор потока или `isSchoolOrganizer` — Организатор школы или `isModerator` — Модератор; отказ: «Недостаточно прав для правки потока»

### `input`

| Поле | Тип | Обязательное | Описание | Метка |
|---|---|---|---|---|
| `streamId` | string (uuid) | да | Идентификатор сущности |  |
| `title` | string | нет | Заголовок потока |  |
| `description` | string | нет | Описание потока |  |
| `goal` | string \| null | нет | Цель обучения; null — очистить |  |
| `result` | string \| null | нет | Результат обучения; null — очистить |  |
| `rules` | string \| null | нет | Правила прохождения; null — очистить |  |
| `targetAudience` | string \| null | нет | Целевая аудитория; null — очистить |  |
| `additional` | string \| null | нет | Дополнительные материалы; null — очистить |  |
| `venue` | string \| null | нет | Место встречи потока; null — убрать |  |
| `startDate` | integer | нет | Время начала потока |  |
| `enrollmentKey` | string \| null | нет | Кодовое слово для зачисления; null — убрать | чувствительное |
| `idleTerm` | string | нет | Срок без занятий: 30d — тридцать дней, 4w — четыре недели; от 10d до 90d |  |
| `expectedVersion` | integer | нет | Версия потока, которую видел клиент |  |

### `output`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `changed` | boolean | да | Правка что-то изменила |
