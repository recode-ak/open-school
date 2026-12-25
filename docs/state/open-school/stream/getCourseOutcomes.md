<!-- dmg-core docs gen — не править -->

# Итоги курса

Вид: UC (`useCase`) · id: `open-school/stream/getCourseOutcomes`

Чем кончилась учёба по курсу: сколько начали и с каким исходом. Только законченные потоки; идущие, набор и заявки не посчитаны.

Код: `platform/domain/src/stream/stream/uc/get-course-outcomes.uc.ts`, `backend/stream/src/stream/uc/get-course-outcomes.uc.ts`

## Связи

- → Вызывает UC: [Курс](../course/getCourse.md)
- → Отказывает ошибкой: [Курс не найден](../course/errors.md#course/COURSE_NOT_FOUND)
- → Работает с агрегатом: [Поток](stream.md)
- ← Читает для агента: [Спросить агента](../agent/ask.md)

## Свойства

- `type`: query
- `callers`: user, guest
- `policy`: без ограничений

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `courseId` | string (uuid) | да | Идентификатор курса |

### `output`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `started` | integer | да | Начали: участия в законченных потоках; человек в двух потоках — дважды. Равно сумме исходов |
| `passed` | integer | да | Пройден: ментор засчитал модуль |
| `notMastered` | integer | да | Пройден, но не освоен |
| `unfinished` | integer | да | Не пройден: такой итог поставил ментор |
| `noOutcome` | integer | да | Без итога: поток закончен, а ментор итог не поставил; прошёл ли человек, неизвестно — это не «не пройден» |
| `left` | object (поля — в Def, отпечаток 7150) | да | Ушедшие и почему |
