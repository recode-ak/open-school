<!-- dmg-core docs gen — не править -->

# Ошибки — [Курсы](index.md)

Связь «Перехватывает ошибку» — у экрана или действия уведомления свой ответ на этот отказ; без неё человек видит текст ошибки. Граф не знает доступности действий: отказ без перехвата может до человека не дойти — действие скрыто или недоступно (код экрана).

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="course/COURSE_NOT_FOUND"></a>Курс не найден `open-school/course/course/COURSE_NOT_FOUND` | Курса с таким идентификатором нет. | kind: not_found; payload: { courseId: string (uuid) — Идентификатор курса } | ← Отказывает ошибкой: [Курс](getCourse.md), [Итоги курса](../stream/getCourseOutcomes.md), [Использование курса](../stream/getCourseUsage.md) |
| <a id="lesson/LESSON_NOT_FOUND"></a>Урок не найден `open-school/course/lesson/LESSON_NOT_FOUND` | Урока с таким идентификатором нет. | kind: not_found; payload: { lessonId: string (uuid) — Идентификатор урока } | ← Отказывает ошибкой: [Урок](getLesson.md) |
| <a id="module/MODULE_NOT_FOUND"></a>Модуль не найден `open-school/course/module/MODULE_NOT_FOUND` | Модуля с таким идентификатором нет. | kind: not_found; payload: { moduleId: string (uuid) — Идентификатор модуля } | ← Отказывает ошибкой: [Урок](getLesson.md), [Модуль](getModule.md), [Снимок контента модуля](getModuleSnapshot.md), [Название модуля](getModuleTitle.md), [Шаг](getStep.md), [Создать поток](../stream/createStream.md), [Использование курса](../stream/getCourseUsage.md), [Предпросмотр обновления контента потока](../stream/previewStreamContentSync.md), [Обновить контент потока](../stream/syncStreamContent.md) |
| <a id="step/STEP_NOT_FOUND"></a>Шаг не найден `open-school/course/step/STEP_NOT_FOUND` | Шага с таким идентификатором нет. | kind: not_found; payload: { stepId: string (uuid) — Идентификатор шага } | ← Отказывает ошибкой: [Шаг](getStep.md), [Шаг потока](../stream/getStreamStep.md) |
