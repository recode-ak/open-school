<!-- dmg-core docs gen — не править -->

# Обновить контент потока

Вид: UC (`useCase`) · id: `open-school/stream/syncStreamContent`

Применяет актуальный снимок модуля к потоку и пересчитывает прогресс подтверждённых студентов.

Код: `platform/domain/src/stream/stream/uc/sync-stream-content.uc.ts`, `backend/stream/src/stream/uc/sync-stream-content.uc.ts`

## Связи

- → Вызывает UC: [Снимок контента модуля](../course/getModuleSnapshot.md)
- → Проверяет правило: [Поток сохранён](stream.md#noBegunStream), [Записи студентов сохранены](stream.md#noBegunStudents)
- → Публикует: [Контент потока обновлён](events.md#stream/contentSynced)
- → Отказывает ошибкой: [Модуль не найден](../course/errors.md#module/MODULE_NOT_FOUND), [Контент потока нельзя обновить: поток завершён или в архиве.](errors.md#stream/STREAM_CONTENT_NOT_SYNCABLE), [Поток не найден](errors.md#stream/STREAM_NOT_FOUND), [Поток ещё сохраняется — попробуй через минуту](errors.md#stream/STREAM_POLIS_PENDING), [Записи студентов ещё сохраняются — попробуй через минуту](errors.md#stream/STREAM_STUDENTS_BEGUN), [Список затронутых студентов изменился или не подтверждён. Проверь предпросмотр ещё раз.](errors.md#stream/STREAM_SYNC_NEEDS_CONFIRMATION), [Нельзя обновить контент: новая версия удаляет шаг, на котором стоят студенты.](errors.md#stream/STREAM_SYNC_REMOVES_CURRENT_STEP)
- → Работает с агрегатом: [Поток](stream.md)

## Свойства

- `type`: command
- `callers`: user
- `policy`: `canManage` — Ментор потока или модератор: `isStreamMentor` — Ментор потока или `isModerator` — Модератор; отказ: «Недостаточно прав для управления потоком»

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamId` | string (uuid) | да | Идентификатор потока |
| `confirmedStudentIds` | string (uuid)[] | да | Студенты, чьё изменение прогресса подтверждено |
| `expectedVersion` | integer | нет | Версия потока, которую видел клиент |

### `output`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `mode` | "replace" \| "sync" | да | replace — без студентов (набор), sync — с пересчётом |
| `credited` | object[] (поля — в Def, отпечаток d185) | да | Зачтённые шаги по студентам |
