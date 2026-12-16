<!-- dmg-core docs gen — не править -->

# Итог студента

Вид: Сторис (`story`) · id: `openSchoolUi/mentoring/setStudentOutcome`

Ментор потока ставит студенту итог по модулю или меняет его; каждое решение подтверждается, студент получает сообщение. После итога — туда, откуда пришёл; итоги подряд — карточка следующего.

Код: `platform/ui/src/mentoring/set-student-outcome/set-student-outcome.story.ts`

## Вход

- Старт: [🎯 Итог](studentOutcome.md)
- Действие [🎯 Итог](../learning/studyProgress.md#result) на экране [📊 Прогресс студента](../learning/studyProgress.md) → [🎯 Итог](studentOutcome.md)
- Действие [🎯 Итог](../streams/studentCard.md#result) на экране [🎓 Карточка студента](../streams/studentCard.md) → [🎯 Итог](studentOutcome.md)
- Вариант [🏁 Поставить итог](index.md#outcomeDueTask/outcome) на экране [📋 Мои задачи](../tasks/myTasks.md) → [🎯 Итог](studentOutcome.md)

## Переходы

- [🎯 Итог](studentOutcome.md) → [🎓 Карточка студента](../streams/studentCard.md) (✅ Пройден, 🟡 Пройден, но не освоен, ⬅️ К студенту, ❌ Не пройден)

## Связи

- → Включает: [🎯 Итог](studentOutcome.md)
- → Ведёт в сторис: [Студенты потока](../streams/viewStreamStudents.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)
- ← Ведёт в сторис: [Моя учёба](../learning/myStudy.md), [Прогресс студента](../learning/viewStudentProgress.md), [Студенты потока](../streams/viewStreamStudents.md)

## Свойства

- `hint`: Поставь итог по модулю
- `callers`: user
- `goal`: чтобы зафиксировать результат студента, а студент о нём узнал

### `outcomes`

```json
[{"name":"decided","label":"Итог поставлен","description":"Ментор поставил или сменил итог: возврат туда, откуда пришёл, с заметкой итога.","exits":[{"screen":"openSchoolUi/mentoring/studentOutcome","exit":"set"},{"screen":"openSchoolUi/mentoring/studentOutcome","exit":"changed"}],"after":"back"}]
```
