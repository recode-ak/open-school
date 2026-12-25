<!-- dmg-core docs gen — не править -->

# Место модуля в курсе

Вид: UC (`useCase`) · id: `open-school/course/getModulePlace` · открыт человеку

Место модуля в программе опубликованного курса: соседи по порядку и этап; модуль вне курсов — пусто. Система спрашивает следующий модуль для желания после выбора «учиться дальше».

Код: `platform/domain/src/course/course/uc/get-module-place.uc.ts`, `backend/course/src/course/uc/get-module-place.uc.ts`

## Связи

- → Работает с агрегатом: [Курс](course.md)
- ← Читает для агента: [Спросить агента](../agent/ask.md)
- ← Вызывает UC: [Желание по выбору «что дальше»](../wish/index.md#wishFromNextChoice)
- ← Читает UC: [🤔 Что дальше?](../../openSchoolUi/streams/streamNext.md), [✅ Выбор записан](../../openSchoolUi/streams/streamNextChosen.md), [🎓 Итог по модулю](../../openSchoolUi/streams/studyOutcome.md)

## Свойства

- `type`: query
- `callers`: user, guest, system
- `policy`: без ограничений

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `moduleId` | string (uuid) | да | Идентификатор модуля |

### `output`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `courseId` | string (uuid) | да | Идентификатор курса |
| `isFirst` | boolean | да | Модуль первый в программе курса |
| `isLast` | boolean | да | Модуль последний в программе курса |
| `prevModuleId` | string (uuid) | нет | Модуль, который идёт перед этим |
| `nextModuleId` | string (uuid) | нет | Модуль, который идёт после этого |
| `stage` | object (поля — в Def, отпечаток cad3) | нет | Этап курса, в который входит модуль |
