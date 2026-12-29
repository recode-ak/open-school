<!-- dmg-core docs gen — не править -->

# Студент

Вид: Агрегат (`aggregate`) · id: `open-school/stream/student`

Участие пользователя в потоке: зачисление или заявка в идущий поток, прохождение шагов модуля и исход (пройден, пройден, но не освоен, не пройден или ушёл).

Код: `platform/domain/src/stream/student/student.ar.ts`

## Связи

- ← Работает с агрегатом: [Принять уход из группы студентов](acceptGroupLeave.md), [Принять заявку в поток](approveEnrollmentRequest.md), [Завершить шаг](completeStep.md), [Указать исход студента](completeStudent.md), [Продолжить занятие](continueSession.md), [Отклонить заявку в поток](declineEnrollmentRequest.md), [Отклонить просьбу вернуться](declineReturnRequest.md), [Убрать выпускников из группы](dismissAlumni.md), [Выйти из потока](dropStudent.md), [Закончить занятие](endSession.md), [Записаться на поток](enrollStudent.md), [Стереть запись о своём дне в polis](eraseStudentReport.md), [Доделать действия, на которые polis не ответил](index.md#finishPolisSteps), [Запись студента](getStudent.md), [История шагов студента](getStudentHistory.md), [Простой студента](getStudentIdle.md), [Запись студента в потоке](getStudentInStream.md), [Прогресс студента](getStudentProgress.md), [Сколько ждёт запись](getStudentWait.md), [Учёба человека](getUserStudy.md), [Мониторинг бездействующих студентов](index.md#inactivitySweep), [Оставить выпускников в группе](keepAlumni.md), [Напомнить ментору позже](keepStudent.md), [Пересмотр выпускников](listAlumniReview.md), [Кто ждёт по задаче](listCaseWaiters.md), [Заявки в поток](listEnrollmentRequests.md), [Кого исключить из группы студентов](listGroupExclusions.md), [Мои записи](listOwnStudents.md), [Записи о своих днях в polis](listStudentReports.md), [У кого кончилась учёба](listStudyEndings.md), [Кого известить о выводе после смены выбора](listTopicChoiceExclusions.md), [Вернуть студента в поток](reinstateStudent.md), [Попроситься обратно в поток](requestReturn.md), [Вернуть занятие](returnSession.md), [Мониторинг занятий](index.md#sessionSweep), [Выбрать, что дальше](setNextPreference.md), [Начать занятие](startSession.md), [Сверить задачи по записям студентов](index.md#syncStudentTasks), [Сверить уроки с polis](index.md#syncStudyLessons), [Взять паузу в учёбе](takePause.md)

## Состав

| Вид | Узлов |
|---|---|
| Доменное правило | 12 |
| [Событие](events.md) | 28 |
| [Ошибка](errors.md) | 44 |

## Доменное правило

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="attemptsAvailable"></a>Попытки не исчерпаны `open-school/stream/student/attemptsAvailable` | После трёх неверных слов подряд запись закрывается на время; смена кодового слова потока блокировку снимает. |  | → Отказывает ошибкой: [Слишком много неверных слов](errors.md#student/STUDENT_TOO_MANY_ATTEMPTS)<br>← Проверяет правило: [Записаться на поток](enrollStudent.md) |
| <a id="noBegun"></a>Прежнее действие доведено `open-school/stream/student/noBegun` | Запись студента не меняют, пока прежнее действие с ней записывается в polis. |  | → Отказывает ошибкой: [Прошлое действие ещё записывается — попробуй через минуту](errors.md#student/STUDENT_POLIS_PENDING)<br>← Проверяет правило: [Принять заявку в поток](approveEnrollmentRequest.md), [Завершить шаг](completeStep.md), [Указать исход студента](completeStudent.md), [Продолжить занятие](continueSession.md), [Отклонить заявку в поток](declineEnrollmentRequest.md), [Отклонить просьбу вернуться](declineReturnRequest.md), [Убрать выпускников из группы](dismissAlumni.md), [Выйти из потока](dropStudent.md), [Закончить занятие](endSession.md), [Записаться на поток](enrollStudent.md), [Оставить выпускников в группе](keepAlumni.md), [Напомнить ментору позже](keepStudent.md), [Вернуть студента в поток](reinstateStudent.md), [Попроситься обратно в поток](requestReturn.md), [Вернуть занятие](returnSession.md), [Выбрать, что дальше](setNextPreference.md), [Начать занятие](startSession.md), [Взять паузу в учёбе](takePause.md) |
| <a id="noPendingRequest"></a>Нет ждущей заявки в поток `open-school/stream/student/noPendingRequest` | Повторно подать заявку в поток нельзя, пока ментор не решил по прежней. |  | → Отказывает ошибкой: [Заявка уже подана — ментор ещё не решил](errors.md#student/STUDENT_REQUEST_PENDING)<br>← Проверяет правило: [Записаться на поток](enrollStudent.md) |
| <a id="notFinishedThisStream"></a>Не проходил этот поток `open-school/stream/student/notFinishedThisStream` | Записаться в поток нельзя, если пользователь его уже прошёл (любой исход модуля). |  | → Отказывает ошибкой: [Ты уже прошёл этот поток — записаться в него снова нельзя](errors.md#student/STUDENT_FINISHED_THIS_STREAM)<br>← Проверяет правило: [Записаться на поток](enrollStudent.md) |
| <a id="notLeftThisStream"></a>Не выбывал из идущего потока `open-school/stream/student/notLeftThisStream` | Записаться в идущий поток нельзя, если пользователь из него уже выбыл: вернуть может только ментор. В наборе выбывший записывается снова той же записью. |  | → Отказывает ошибкой: [Ты уже учился в этом потоке — попросись обратно на карточке потока, решит ментор](errors.md#student/STUDENT_LEFT_THIS_STREAM)<br>← Проверяет правило: [Записаться на поток](enrollStudent.md) |
| <a id="notStreamMentor"></a>Не ментор потока `open-school/stream/student/notStreamMentor` | Ментор потока не записывается в него студентом. |  | → Отказывает ошибкой: [Ты ведёшь этот поток — записаться в него студентом нельзя](errors.md#student/STUDENT_MENTOR_CANNOT_ENROLL)<br>← Проверяет правило: [Записаться на поток](enrollStudent.md) |
| <a id="notStudyingThisStream"></a>Не учится в этом потоке `open-school/stream/student/notStudyingThisStream` | Записаться в поток нельзя, если в нём у пользователя уже есть живая запись — зачислен или учится. |  | → Отказывает ошибкой: [Ты уже учишься в этом потоке](errors.md#student/STUDENT_STUDYING_THIS_STREAM)<br>← Проверяет правило: [Записаться на поток](enrollStudent.md) |
| <a id="prerequisitePassed"></a>Предыдущий модуль пройден `open-school/stream/student/prerequisitePassed` | Зачислить на модуль можно, только если пройден предыдущий модуль курса (если он есть). |  | → Отказывает ошибкой: [Сначала пройди предыдущий модуль курса](errors.md#student/STUDENT_PREREQUISITE_NOT_PASSED)<br>← Проверяет правило: [Записаться на поток](enrollStudent.md) |
| <a id="streamHasSteps"></a>В потоке есть шаги `open-school/stream/student/streamHasSteps` | Зачислить можно только в поток, в снимке контента которого есть шаг. |  | → Отказывает ошибкой: [В потоке нет доступных шагов](errors.md#student/STUDENT_NO_STEPS)<br>← Проверяет правило: [Принять заявку в поток](approveEnrollmentRequest.md), [Записаться на поток](enrollStudent.md) |
| <a id="streamOpen"></a>Поток открыт `open-school/stream/student/streamOpen` | Записаться можно в поток в наборе или идущий: в наборе — зачисление, в идущем — заявка ментору. |  | → Отказывает ошибкой: [Набор на поток закрыт.](errors.md#student/STUDENT_ENROLLMENT_CLOSED)<br>← Проверяет правило: [Принять заявку в поток](approveEnrollmentRequest.md), [Записаться на поток](enrollStudent.md) |
| <a id="streamRunning"></a>Поток идёт `open-school/stream/student/streamRunning` | Вернуть выбывшего студента можно только в идущий поток: не в наборе, не в завершённый и не в архивный. |  | → Отказывает ошибкой: [Вернуть студента можно, пока поток идёт](errors.md#student/STUDENT_RETURN_CLOSED)<br>← Проверяет правило: [Вернуть студента в поток](reinstateStudent.md) |
| <a id="streamRunningForReturn"></a>Поток идёт — для просьбы вернуться `open-school/stream/student/streamRunningForReturn` | Попроситься обратно можно только в идущий поток: не в наборе, не в завершённый и не в архивный. |  | → Отказывает ошибкой: [Поток уже не идёт — вернуться в него нельзя](errors.md#student/STUDENT_RETURN_REQUEST_CLOSED)<br>← Проверяет правило: [Попроситься обратно в поток](requestReturn.md) |

## Свойства

### `state`

| Поле | Тип | Обязательное | Описание | Метка |
|---|---|---|---|---|
| `uuid` | string (uuid) | да | Идентификатор сущности |  |
| `createdAt` | integer | да | Время создания |  |
| `updatedAt` | integer | да | Время изменения |  |
| `version` | integer | нет | Версия сущности (оптимистичная блокировка) |  |
| `streamId` | string (uuid) | да | Идентификатор потока |  |
| `userId` | string (uuid) | да | Идентификатор пользователя |  |
| `enrolledAt` | integer | да | Время зачисления |  |
| `activeSince` | integer | нет | Время начала учёбы после одобрения заявки или возврата |  |
| `status` | "enrolled" \| "active" \| "abandoned" \| "advanced" \| "not_advanced" \| "unfinished" \| "requested" \| "declined" | да | Статус студента: зачислен, учится, ушёл, исход модуля (пройден; пройден, но не освоен; не пройден), заявка в идущий поток или отклонённая заявка |  |
| `declineReason` | string | нет | Причина отклонения заявки: ставит ментор потока при отказе |  |
| `abandonDetails` | object (поля — в Def, отпечаток 01e8) | нет | Детали ухода студента |  |
| `returnRequest` | object (поля — в Def, отпечаток 3813) | нет | Просьба ушедшего вернуться в поток |  |
| `completionDetails` | object (поля — в Def, отпечаток 958a) | нет | Детали завершения модуля потока |  |
| `completedAt` | integer | нет | Время завершения модуля |  |
| `firstOutcomeAt` | integer | нет | Время первой постановки исхода |  |
| `outcomeBy` | string (uuid) | нет | Идентификатор поставившего исход |  |
| `stays` | object[] (поля — в Def, отпечаток 1efa) | нет | Периоды участия от старых к новым; открыт только последний |  |
| `begun` | object (поля — в Def, отпечаток 832f) | нет | Действие, начатое в polis и ещё не записанное в школе |  |
| `goals` | object[] (поля — в Def, отпечаток c503) | нет | Цели студента в polis от старых к новым |  |
| `lesson` | object (поля — в Def, отпечаток 4ed7) | нет | Урок, открытый в polis |  |
| `alumniReview` | object (поля — в Def, отпечаток 532a) | нет | Решение организатора о выпускнике |  |
| `currentStepId` | string (uuid) | да | Идентификатор текущего шага |  |
| `steps` | object[] (поля — в Def, отпечаток a070) | да | Шаги студента |  |
| `notices` | object[] (поля — в Def, отпечаток 2d94) | нет | Отметки простоя: студенту / ментору сообщено в этот простой |  |
| `mentorKeep` | object (поля — в Def, отпечаток 34d6) | нет | Решение ментора «Оставить»: держится до сброса цепочки |  |
| `lapseWarnings` | object (поля — в Def, отпечаток 2454) | нет | Предупреждения о записи «перестал учиться» в этот простой |  |
| `studySessions` | object[] (поля — в Def, отпечаток ff16) | нет | Занятия студента по времени начала; открытым бывает только последнее | внутри: служебное |
| `pauses` | object[] (поля — в Def, отпечаток 45e3) | нет | Паузы в учёбе по времени взятия; идёт только последняя |  |

### `statuses`

```json
{"enrolled":{"label":"Зачислен"},"active":{"label":"Учится"},"abandoned":{"label":"Ушёл"},"advanced":{"label":"Пройден"},"not_advanced":{"label":"Пройден, но не освоен"},"unfinished":{"label":"Не пройден"},"requested":{"label":"Заявка"},"declined":{"label":"Заявка отклонена"}}
```

### `transitions`

```json
{"approve":{"from":["requested"],"to":"active","rejects":{"enrolled":"STUDENT_REQUEST_NOT_PENDING","active":"STUDENT_REQUEST_NOT_PENDING","abandoned":"STUDENT_REQUEST_NOT_PENDING","advanced":"STUDENT_REQUEST_NOT_PENDING","not_advanced":"STUDENT_REQUEST_NOT_PENDING","unfinished":"STUDENT_REQUEST_NOT_PENDING","declined":"STUDENT_REQUEST_NOT_PENDING"}},"decline":{"from":["requested"],"to":"declined","rejects":{"enrolled":"STUDENT_REQUEST_NOT_PENDING","active":"STUDENT_REQUEST_NOT_PENDING","abandoned":"STUDENT_REQUEST_NOT_PENDING","advanced":"STUDENT_REQUEST_NOT_PENDING","not_advanced":"STUDENT_REQUEST_NOT_PENDING","unfinished":"STUDENT_REQUEST_NOT_PENDING","declined":"STUDENT_REQUEST_NOT_PENDING"}},"activate":{"from":["enrolled"],"to":"active","rejects":{"active":"STUDENT_NOT_ENROLLED","abandoned":"STUDENT_NOT_ENROLLED","advanced":"STUDENT_NOT_ENROLLED","not_advanced":"STUDENT_NOT_ENROLLED","unfinished":"STUDENT_NOT_ENROLLED","requested":"STUDENT_NOT_ENROLLED","declined":"STUDENT_NOT_ENROLLED"}},"drop":{"from":["enrolled","active"],"to":"abandoned","rejects":{"abandoned":"STUDENT_NOT_STUDYING","advanced":"STUDENT_NOT_STUDYING","not_advanced":"STUDENT_NOT_STUDYING","unfinished":"STUDENT_NOT_STUDYING","requested":"STUDENT_NOT_STUDYING","declined":"STUDENT_NOT_STUDYING"}},"abandon":{"from":["active"],"to":"abandoned","rejects":{"enrolled":"STUDENT_NOT_STUDYING","abandoned":"STUDENT_NOT_STUDYING","advanced":"STUDENT_NOT_STUDYING","not_advanced":"STUDENT_NOT_STUDYING","unfinished":"STUDENT_NOT_STUDYING","requested":"STUDENT_NOT_STUDYING","declined":"STUDENT_NOT_STUDYING"}},"reinstate":{"from":["abandoned"],"to":"active","rejects":{"enrolled":"STUDENT_NOT_ABANDONED","active":"STUDENT_NOT_ABANDONED","advanced":"STUDENT_NOT_ABANDONED","not_advanced":"STUDENT_NOT_ABANDONED","unfinished":"STUDENT_NOT_ABANDONED","requested":"STUDENT_NOT_ABANDONED","declined":"STUDENT_NOT_ABANDONED"}},"reenroll":{"from":["abandoned"],"to":"enrolled","rejects":{"enrolled":"STUDENT_NOT_ABANDONED","active":"STUDENT_NOT_ABANDONED","advanced":"STUDENT_NOT_ABANDONED","not_advanced":"STUDENT_NOT_ABANDONED","unfinished":"STUDENT_NOT_ABANDONED","requested":"STUDENT_NOT_ABANDONED","declined":"STUDENT_NOT_ABANDONED"}},"advance":{"from":["active","advanced","not_advanced","unfinished"],"to":"advanced","rejects":{"enrolled":"STUDENT_NOT_COMPLETABLE","abandoned":"STUDENT_NOT_COMPLETABLE","requested":"STUDENT_NOT_COMPLETABLE","declined":"STUDENT_NOT_COMPLETABLE"}},"notAdvance":{"from":["active","advanced","not_advanced","unfinished"],"to":"not_advanced","rejects":{"enrolled":"STUDENT_NOT_COMPLETABLE","abandoned":"STUDENT_NOT_COMPLETABLE","requested":"STUDENT_NOT_COMPLETABLE","declined":"STUDENT_NOT_COMPLETABLE"}},"markUnfinished":{"from":["active","advanced","not_advanced","unfinished"],"to":"unfinished","rejects":{"enrolled":"STUDENT_NOT_COMPLETABLE","abandoned":"STUDENT_NOT_COMPLETABLE","requested":"STUDENT_NOT_COMPLETABLE","declined":"STUDENT_NOT_COMPLETABLE"}}}
```
