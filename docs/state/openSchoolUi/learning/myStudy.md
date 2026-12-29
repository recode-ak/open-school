<!-- dmg-core docs gen — не править -->

# Моя учёба

Вид: Сторис (`story`) · id: `openSchoolUi/learning/myStudy`

Человек открывает свою учёбу: поток, где учится, состояние записи и прогресс модуля, список прошлых записей или «записей нет». Отсюда — занятие на текущем шаге (шаг занятия: отметка шагов и итог урока, проекта, программы), программа модуля для чтения, карточка потока и каталог потоков.

Код: `platform/ui/src/learning/my-study/my-study.story.ts`

## Вход

- Старт: [🎓 Моя учёба](studyHub.md)
- Вход приложения [Бот платформы](../../index.md#openSchoolBot) (`study`) → [🎓 Моя учёба](studyHub.md)
- Уведомление [Итог дня](daySummary.md), событие [Пора прислать студенту итог дня](../../open-school/stream/events.md#study-day/studentSummaryDue) → [🎓 Моя учёба](studyHub.md)
- Уведомление [Занятие скоро закроется](sessionReminder.md), событие [Занятие скоро закроется](../../open-school/stream/events.md#student/sessionReminder) → [🎓 Моя учёба](studyHub.md)
- Уведомление [Занятие закрыто по таймеру](sessionTimedOut.md), событие [Занятие закрыто по таймеру](../../open-school/stream/events.md#student/sessionTimedOut) → [🎓 Моя учёба](studyHub.md)
- Уведомление [Итог недели](weekSummary.md), событие [Пора прислать студенту итог недели](../../open-school/stream/events.md#study-day/studentWeekSummaryDue) → [🎓 Моя учёба](studyHub.md)
- Уведомление [Заявка принята](../streams/enrollmentApproved.md), событие [Заявка в идущий поток принята](../../open-school/stream/events.md#student/requestApproved) → [🎓 Моя учёба](studyHub.md)
- Уведомление [Скоро запишем «перестал учиться»](../streams/lapseWarning.md), событие [Студенту: скоро запишем «перестал учиться»](../../open-school/stream/events.md#student/lapseWarning) → [🎓 Моя учёба](studyHub.md)
- Уведомление [Скоро запишем «перестал учиться»](../streams/lapseWarning.md), событие [Студенту: скоро запишем «перестал учиться»](../../open-school/stream/events.md#student/lapseWarning) → [Шаг занятия](studyStep.md)
- Уведомление [🚀 Поток начался](../streams/streamLaunched.md), событие [Поток запущен](../../open-school/stream/events.md#stream/launched) → [🎓 Моя учёба](studyHub.md)
- Уведомление [Ментор знает о простое](../streams/studentKept.md), событие [Ментор выбрал, когда напомнить](../../open-school/stream/events.md#student/mentorKept) → [🎓 Моя учёба](studyHub.md)
- Уведомление [Ментор знает о простое](../streams/studentKept.md), событие [Ментор выбрал, когда напомнить](../../open-school/stream/events.md#student/mentorKept) → [Шаг занятия](studyStep.md)
- Уведомление [Возврат в поток](../streams/studentReinstated.md), событие [Студент возвращён в поток](../../open-school/stream/events.md#student/reinstated) → [🎓 Моя учёба](studyHub.md)
- Действие [Моя учёба](../agent/agent.md#toStudy) на экране [Агент](../agent/agent.md) → [🎓 Моя учёба](studyHub.md)
- Действие [🎓 Моя учёба](../home/homeMenu.md#study) на экране [Главное меню](../home/homeMenu.md) → [🎓 Моя учёба](studyHub.md)
- Действие [▶️ К учёбе](pauseTerm.md#study) на экране [⏸ Пауза](pauseTerm.md) → [Шаг занятия](studyStep.md)
- Действие [🎓 Моя учёба](pauseTerm.md#toStudy) на экране [⏸ Пауза](pauseTerm.md) → [🎓 Моя учёба](studyHub.md)
- Действие [⬅️ К студенту](../mentoring/studentHistory.md#toStudent) на экране [📜 История шагов](../mentoring/studentHistory.md) → [📊 Прогресс студента](studyProgress.md)
- Действие [📖 Программа модуля](../streams/streamCard.md#program) на экране [Карточка потока](../streams/streamCard.md) → [📖 Программа модуля](streamProgram.md)
- Действие [📊 Прогресс](../streams/studentCard.md#progress) на экране [🎓 Карточка студента](../streams/studentCard.md) → [📊 Прогресс студента](studyProgress.md)
- Вариант [▶️ К учёбе](index.md#studyStalledTask/study) на экране [📋 На мне](../tasks/myTasks.md) → [Шаг занятия](studyStep.md)
- Исход сторис [Пауза в учёбе](takePause.md) → [🎓 Моя учёба](studyHub.md)
- Исход сторис [Запись на поток](../streams/enrollInStream.md) → [🎓 Моя учёба](studyHub.md)

## Переходы

- [Урок программы](programLesson.md) → [Урок программы](programLesson.md) (След. урок ▶️, ◀️ Пред. урок), [Шаг программы](programStep.md) (Открыть шаг, ▶️ К текущему шагу), [📖 Программа модуля](streamProgram.md) (📖 К программе)
- [Проект программы](programProject.md) → [Урок программы](programLesson.md) (Открыть урок), [Проект программы](programProject.md) (След. проект ▶️, ◀️ Пред. проект), [Шаг программы](programStep.md) (▶️ К текущему шагу), [📖 Программа модуля](streamProgram.md) (📖 К программе)
- [Шаг программы](programStep.md) → [Урок программы](programLesson.md) (📖 К уроку), [Шаг программы](programStep.md) (След. шаг ▶️, ◀️ Пред. шаг, ▶️ К текущему шагу), [📖 Программа модуля](streamProgram.md) (📖 К программе), [🎓 Моя учёба](studyHub.md) (🎓 Моя учёба)
- [Шаг завершён](stepDone.md) → [🎓 Моя учёба](studyHub.md) (⏹ Завершить занятие, 🎓 Моя учёба), [Шаг занятия](studyStep.md) (▶️ Начать занятие, ▶️ Следующий урок, ▶️ Следующий проект)
- [📖 Программа модуля](streamProgram.md) → [Проект программы](programProject.md) (Открыть проект), [Шаг программы](programStep.md) (▶️ К текущему шагу), [Карточка потока](../streams/streamCard.md) (⬅️ К потоку)
- [🎓 Моя учёба](studyHub.md) → [⏸ Пауза](pauseTerm.md) (⏸ Продлить паузу, ⏸ Пауза), [📖 Программа модуля](streamProgram.md) (📖 Программа модуля), [🎓 Моя учёба](studyHub.md) (⏹ Завершить занятие, Открыть поток, 🗂 Мои потоки), [📊 Прогресс студента](studyProgress.md) (📊 Мой прогресс), [Шаг занятия](studyStep.md) (▶️ Продолжить занятие, ↩️ Вернуть занятие, ▶️ Начать занятие), [💬 Мои отзывы](../peer-review/reviewHub.md) (✍️ Написать отзывы), [Карточка потока](../streams/streamCard.md) (📋 Поток), [📚 Потоки курсов](../streams/streamCatalog.md) (📚 Потоки)
- [📊 Прогресс студента](studyProgress.md) → [🎓 Моя учёба](studyHub.md) (⬅️ К учёбе), [📜 История шагов](../mentoring/studentHistory.md) (📜 История шагов), [🎯 Итог](../mentoring/studentOutcome.md) (🎯 Итог), [Карточка потока](../streams/streamCard.md) (📋 Поток)
- [Шаг занятия](studyStep.md) → [Шаг завершён](stepDone.md) (✅ Выполнено), [🎓 Моя учёба](studyHub.md) (⏹ Завершить занятие, 🎓 Моя учёба), [Шаг занятия](studyStep.md) (▶️ Начать занятие, ✅ Выполнено, ▶️ К текущему шагу)

## Связи

- → Включает: [Урок программы](programLesson.md), [Проект программы](programProject.md), [Шаг программы](programStep.md), [Шаг завершён](stepDone.md), [📖 Программа модуля](streamProgram.md), [🎓 Моя учёба](studyHub.md), [📊 Прогресс студента](studyProgress.md), [Шаг занятия](studyStep.md)
- → Ведёт в сторис: [Пауза в учёбе](takePause.md), [Прогресс студента](viewStudentProgress.md), [Итог студента](../mentoring/setStudentOutcome.md), [История шагов](../mentoring/viewStudentHistory.md), [Отзывы](../peer-review/writeReviews.md), [Каталог потоков](../streams/browseStreams.md), [Поток](../streams/viewStream.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)
- ← Ведёт в сторис: [Спросить агента](../agent/askAgent.md), [Главное меню](../home/openMenu.md), [К учёбе](resumeStudy.md), [Пауза в учёбе](takePause.md)

## Свойства

- `hint`: Открой свою учёбу
- `callers`: user
- `goal`: чтобы увидеть свою запись, её состояние и продолжить учёбу с текущего шага

### `outcomes`

```json
[{"name":"mainMenu","label":"В главное меню","description":"Человек открывает главное меню из хаба учёбы.","exits":[{"screen":"openSchoolUi/learning/studyHub","exit":"mainMenu"},{"screen":"openSchoolUi/learning/studyProgress","exit":"mainMenu"}],"after":"home"}]
```
