<!-- dmg-core docs gen — не править -->

# Выбрать, что дальше

Вид: UC (`useCase`) · id: `open-school/stream/setNextPreference` · открыт человеку

Записывает пожелание выпускника о следующем шаге обучения: учиться дальше, повторить модуль или пока не решать.

Код: `platform/domain/src/stream/student/uc/set-next-preference.uc.ts`, `backend/stream/src/student/uc/set-next-preference.uc.ts`

## Связи

- → Проверяет правило: [Прежнее действие доведено](student.md#noBegun)
- → Публикует: [Студент выбрал, что дальше](events.md#student/nextPreferenceChosen)
- → Отказывает ошибкой: [«Дальше» доступно только при итоге «Пройден».](errors.md#student/STUDENT_NEXT_NOT_ALLOWED), [Выбор «что дальше» — только после завершения потока](errors.md#student/STUDENT_NOT_COMPLETED), [Студент не найден](errors.md#student/STUDENT_NOT_FOUND), [Прошлое действие ещё записывается — попробуй через минуту](errors.md#student/STUDENT_POLIS_PENDING)
- → Работает с агрегатом: [Студент](student.md)
- ← Вызывает UC: [🤔 Пока не решил](../../openSchoolUi/streams/streamNext.md#undecided), [🎯 Хочу учиться дальше](../../openSchoolUi/streams/streamNext.md#wantsNext), [🔁 Хочу повторить](../../openSchoolUi/streams/streamNext.md#wantsRepeat)
- ← Выполняет: [Выбирает, что дальше](../student-path/index.md#next)

## Свойства

- `type`: command
- `callers`: user
- `policy`: без ограничений

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamId` | string (uuid) | да | Идентификатор потока |
| `preference` | "wants_next" \| "wants_repeat" \| "undecided" | да | пожелания о следующем шаге обучения |

### `output`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `changed` | boolean | да | Выбор что-то изменил |
