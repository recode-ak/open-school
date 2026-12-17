<!-- dmg-core docs gen — не править -->

# К учёбе

Вид: Сторис (`story`) · id: `openSchoolUi/learning/resumeStudy`

Студент возвращается к учёбе с текущего шага: шаг занятия с «▶️ Начать занятие», отметка шага и итог урока, проекта или программы — как в «Моей учёбе».

Код: `platform/ui/src/learning/resume-study/resume-study.story.ts`

## Вход

- Старт: [Шаг занятия](studyStep.md)
- Уведомление [Скоро запишем «перестал учиться»](../streams/lapseWarning.md), событие [Студенту: скоро запишем «перестал учиться»](../../open-school/stream/events.md#student/lapseWarning) → [Шаг занятия](studyStep.md)
- Уведомление [Ментор оставил в потоке](../streams/studentKept.md), событие [Ментор оставил студента в потоке](../../open-school/stream/events.md#student/mentorKept) → [Шаг занятия](studyStep.md)
- Действие [▶️ К учёбе](pauseTerm.md#study) на экране [⏸ Пауза](pauseTerm.md) → [Шаг занятия](studyStep.md)
- Действие [▶️ Продолжить занятие](studyHub.md#resumeSession) на экране [🎓 Моя учёба](studyHub.md) → [Шаг занятия](studyStep.md)
- Действие [↩️ Вернуть занятие](studyHub.md#returnSession) на экране [🎓 Моя учёба](studyHub.md) → [Шаг занятия](studyStep.md)
- Действие [▶️ Начать занятие](studyHub.md#startSession) на экране [🎓 Моя учёба](studyHub.md) → [Шаг занятия](studyStep.md)
- Вариант [▶️ К учёбе](index.md#studyStalledTask/study) на экране [📋 Мои задачи](../tasks/myTasks.md) → [Шаг занятия](studyStep.md)

## Переходы

- [Шаг завершён](stepDone.md) → [🎓 Моя учёба](studyHub.md) (⏹ Завершить занятие, 🎓 Моя учёба), [Шаг занятия](studyStep.md) (▶️ Начать занятие, ▶️ Следующий урок, ▶️ Следующий проект)
- [Шаг занятия](studyStep.md) → [Шаг завершён](stepDone.md) (✅ Выполнено), [🎓 Моя учёба](studyHub.md) (⏹ Завершить занятие, 🎓 Моя учёба), [Шаг занятия](studyStep.md) (▶️ Начать занятие, ✅ Выполнено, ▶️ К текущему шагу)

## Связи

- → Включает: [Шаг завершён](stepDone.md), [Шаг занятия](studyStep.md)
- → Ведёт в сторис: [Моя учёба](myStudy.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)
- ← Ведёт в сторис: [Пауза в учёбе](takePause.md)

## Свойства

- `hint`: Вернись к учёбе с того шага, где остановился
- `callers`: user
- `goal`: чтобы продолжить учёбу с того места, где остановился
