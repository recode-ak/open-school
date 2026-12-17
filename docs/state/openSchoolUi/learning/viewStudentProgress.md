<!-- dmg-core docs gen — не править -->

# Прогресс студента

Вид: Сторис (`story`) · id: `openSchoolUi/learning/viewStudentProgress`

Человек смотрит, как идёт учёба студента: шаги и проекты модуля, текущий этап, темп, состояние записи, отставание и последнее занятие. Ментор потока отсюда ставит итог, историю шагов открывает любой, студент возвращается в свою учёбу, остальные идут в карточку потока.

Код: `platform/ui/src/learning/view-student-progress/view-student-progress.story.ts`

## Вход

- Старт: [📊 Прогресс студента](studyProgress.md)
- Действие [📊 Мой прогресс](studyHub.md#toProgress) на экране [🎓 Моя учёба](studyHub.md) → [📊 Прогресс студента](studyProgress.md)
- Действие [⬅️ К студенту](../mentoring/studentHistory.md#toStudent) на экране [📜 История шагов](../mentoring/studentHistory.md) → [📊 Прогресс студента](studyProgress.md)
- Действие [📊 Прогресс](../streams/studentCard.md#progress) на экране [🎓 Карточка студента](../streams/studentCard.md) → [📊 Прогресс студента](studyProgress.md)

## Переходы

- [📊 Прогресс студента](studyProgress.md) → [🎓 Моя учёба](studyHub.md) (⬅️ К учёбе), [📜 История шагов](../mentoring/studentHistory.md) (📜 История шагов), [🎯 Итог](../mentoring/studentOutcome.md) (🎯 Итог), [Карточка потока](../streams/streamCard.md) (📋 Поток)

## Связи

- → Включает: [📊 Прогресс студента](studyProgress.md)
- → Ведёт в сторис: [Итог студента](../mentoring/setStudentOutcome.md), [История шагов](../mentoring/viewStudentHistory.md), [Поток](../streams/viewStream.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)
- ← Ведёт в сторис: [Моя учёба](myStudy.md), [История шагов](../mentoring/viewStudentHistory.md), [Студенты потока](../streams/viewStreamStudents.md)

## Свойства

- `hint`: Как идёт учёба студента
- `callers`: user
- `goal`: чтобы увидеть, как продвигается студент, и решить, что делать дальше

### `outcomes`

```json
[{"name":"mainMenu","label":"В главное меню","description":"Человек открывает главное меню с экрана прогресса.","exits":[{"screen":"openSchoolUi/learning/studyProgress","exit":"mainMenu"}],"after":"home"}]
```
