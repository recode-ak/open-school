<!-- dmg-core docs gen — не править -->

# Пауза в учёбе

Вид: Сторис (`story`) · id: `openSchoolUi/learning/takePause`

Студент говорит, что какое-то время учиться не сможет: берёт паузу на неделю, две недели, остаток или свой срок — или продлевает идущую или кончившуюся сегодня. Пока пауза идёт, о простое не пишут; занятие кончает паузу.

Код: `platform/ui/src/learning/take-pause/take-pause.story.ts`

## Вход

- Старт: [⏸ Пауза](pauseTerm.md)
- Уведомление [Скоро запишем «перестал учиться»](../streams/lapseWarning.md), событие [Студенту: скоро запишем «перестал учиться»](../../open-school/stream/events.md#student/lapseWarning) → [⏸ Пауза](pauseTerm.md)
- Уведомление [Ментор знает о простое](../streams/studentKept.md), событие [Ментор выбрал, когда напомнить](../../open-school/stream/events.md#student/mentorKept) → [⏸ Пауза](pauseTerm.md)
- Действие [⏸ Продлить паузу](studyHub.md#extendPause) на экране [🎓 Моя учёба](studyHub.md) → [⏸ Пауза](pauseTerm.md)
- Действие [⏸ Пауза](studyHub.md#pause) на экране [🎓 Моя учёба](studyHub.md) → [⏸ Пауза](pauseTerm.md)
- Вариант [⏸ Продлить паузу](index.md#studyStalledTask/extend) на экране [📋 Мои задачи](../tasks/myTasks.md) → [⏸ Пауза](pauseTerm.md)
- Вариант [⏸ Пауза](index.md#studyStalledTask/pause) на экране [📋 Мои задачи](../tasks/myTasks.md) → [⏸ Пауза](pauseTerm.md)
- Вариант [⏸ Пауза](index.md#studyStalledTask/take) на экране [📋 Мои задачи](../tasks/myTasks.md) → [⏸ Пауза](pauseTerm.md)

## Переходы

- [⏸ Пауза](pauseTerm.md) → [🎓 Моя учёба](studyHub.md) (🎓 Моя учёба), [Шаг занятия](studyStep.md) (▶️ К учёбе)

## Связи

- → Включает: [⏸ Пауза](pauseTerm.md)
- → Ведёт в сторис: [Моя учёба](myStudy.md), [К учёбе](resumeStudy.md)
- → Направляет исход: [🎓 Моя учёба](studyHub.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)
- ← Ведёт в сторис: [Моя учёба](myStudy.md)

## Свойства

- `hint`: Возьми паузу в учёбе, пока не до неё
- `callers`: user
- `goal`: чтобы школа не писала о простое, пока учиться не получается

### `outcomes`

```json
[{"name":"paused","label":"Пауза взята","description":"Студент взял, продлил паузу или вернул прежний конец («как было»): хаб записи потока с заметкой о дне конца паузы; ментору сообщат — «Ментор получит сообщение.»; было предупреждение — ещё строка с датами цепочки после паузы.","exits":[{"screen":"openSchoolUi/learning/pauseTerm","exit":"taken"},{"screen":"openSchoolUi/learning/pauseTerm","exit":"takenWarned"},{"screen":"openSchoolUi/learning/pauseTerm","exit":"extended"},{"screen":"openSchoolUi/learning/pauseTerm","exit":"extendedWarned"},{"screen":"openSchoolUi/learning/pauseTerm","exit":"again"},{"screen":"openSchoolUi/learning/pauseTerm","exit":"againWarned"},{"screen":"openSchoolUi/learning/pauseTerm","exit":"takenTold"},{"screen":"openSchoolUi/learning/pauseTerm","exit":"takenWarnedTold"},{"screen":"openSchoolUi/learning/pauseTerm","exit":"extendedTold"},{"screen":"openSchoolUi/learning/pauseTerm","exit":"extendedWarnedTold"}],"after":{"screen":"openSchoolUi/learning/studyHub","from":{"streamId":"streamId"}}},{"name":"left","label":"Учёба покинута","description":"Паузы не осталось, и студент покинул учёбу: хаб записи потока с заметкой итога.","exits":[{"screen":"openSchoolUi/learning/pauseTerm","exit":"left"}],"after":{"screen":"openSchoolUi/learning/studyHub","from":{"streamId":"streamId"}}}]
```
