<!-- dmg-core docs gen — не править -->

# Кого исключить после удаления темы потока

Вид: UC (`useCase`) · id: `open-school/stream/listStreamGroupExclusions`

Кого исключить из группы студентов школы после удаления темы потока: его выпускников, у которых нет другого основания остаться; основание есть или тема жива — пусто.

Код: `platform/domain/src/stream/stream/uc/list-stream-group-exclusions.uc.ts`, `backend/stream/src/stream/uc/list-stream-group-exclusions.uc.ts`

## Связи

- → Работает с агрегатом: [Поток](stream.md)
- ← Читает UC: [Исключить выпускников после удаления темы потока](../../index.md#openSchoolBot/reaction-topicRemovalExclusion)
- ← Получатели из UC: [Ты больше не в группе студентов](../../openSchoolUi/streams/topicGroupExcluded.md)

## Свойства

- `type`: query
- `callers`: system
- `policy`: без ограничений

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamId` | string (uuid) | да | Идентификатор потока |

### `output`

Массив:

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `community` | "students" | да | Ключ сообщества группы студентов школы |
| `person` | string (uuid) | да | Идентификатор исключаемого |
