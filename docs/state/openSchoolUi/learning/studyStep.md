<!-- dmg-core docs gen — не править -->

# Шаг занятия

Вид: Экран (`screen`) · id: `openSchoolUi/learning/studyStep`

Шаг в занятии: крошки до урока, место шага, статус, полоса урока и тело — как у шага программы, но действия — только прохождения. Данные — как у `programStep` плюс необязательная строка о занятии, закрытом в другом потоке: `contentSnapshot` из `GetStreamUcDef`, прогресс — `GetStudentProgressUcDef`, тело — `GetStreamStepUcDef`, запись — `GetStudentInStreamUcDef`. Если начало или возврат занятия закрыли занятие в другом потоке, адрес несёт этот поток (`closedStreamId`), его название читается из `getStream`, и над карточкой стоит строка «⏹ Занятие в потоке «…» завершено.»; при отказе чтения строки нет; на следующие шаги параметр не переходит. Текущий шаг живой записи: занятие идёт — «Выполнено» (`completeStep`, переход по уровню завершения) и «Завершить занятие»; занятия нет — «Начать занятие», шаг остаётся. Не текущий шаг (устаревшая кнопка, повтор отметки) — «К текущему шагу» в занятии; текущего нет (программа пройдена, запись закрыта) или шага нет — «Моя учёба». Ментор и гость сюда не ходят: им данных прохождения нет.

Код: `platform/ui/src/learning/shared/study-step.screen.ts`, `frontend/learning/logic/src/shared/study-step.scode.ts`, `frontend/learning/chat/src/shared/study-step.view.ts`

## Связи

- → Перехватывает ошибку: [Занятие уже закрыто. Начни новое в разделе «🎓 Моя учёба».](../../open-school/stream/errors.md#student/STUDENT_SESSION_NOT_OPEN), [Сначала начни занятие — шаг отмечается только внутри занятия.](../../open-school/stream/errors.md#student/STUDENT_SESSION_REQUIRED), [Отметить можно только текущий шаг.](../../open-school/stream/errors.md#student/STUDENT_STEP_NOT_CURRENT), [Учёба в этом потоке уже закончена — шаг отметить нельзя.](../../open-school/stream/errors.md#student/STUDENT_STUDY_CLOSED)
- → Читает UC: [Поток](../../open-school/stream/getStream.md), [Шаг потока](../../open-school/stream/getStreamStep.md), [Запись студента в потоке](../../open-school/stream/getStudentInStream.md), [Прогресс студента](../../open-school/stream/getStudentProgress.md)
- ← Включает: [Моя учёба](myStudy.md), [К учёбе](resumeStudy.md)
- ← Ведёт на экран: [▶️ К учёбе](pauseTerm.md#study), [▶️ Начать занятие](stepDone.md#begin), [▶️ Следующий урок](stepDone.md#nextLesson), [▶️ Следующий проект](stepDone.md#nextProject), [▶️ Продолжить занятие](studyHub.md#resumeSession), [↩️ Вернуть занятие](studyHub.md#returnSession), [▶️ Начать занятие](studyHub.md#startSession), [▶️ К учёбе](index.md#studyStalledTask/study), [▶️ Начать занятие](studyStep.md#begin), [✅ Выполнено](studyStep.md#complete), [▶️ К текущему шагу](studyStep.md#toCurrent)
- ← Ведёт на экран: [Скоро запишем «перестал учиться»](../streams/lapseWarning.md), [Ментор знает о простое](../streams/studentKept.md)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 5 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="begin"></a>▶️ Начать занятие `openSchoolUi/learning/studyStep/begin` | Открывает занятие и остаётся на том же шаге: после него доступно «Выполнено». | hint: Начать занятие, чтобы отмечать шаги | → Вызывает UC: [Начать занятие](../../open-school/stream/startSession.md)<br>→ Ведёт на экран: [Шаг занятия](studyStep.md) |
| <a id="complete"></a>✅ Выполнено `openSchoolUi/learning/studyStep/complete` | Отмечает текущий шаг выполненным: следующий шаг того же урока в занятии или итог урока, проекта, программы. | hint: Отметить шаг выполненным | → Вызывает UC: [Завершить шаг](../../open-school/stream/completeStep.md)<br>→ Ведёт на экран: [Шаг завершён](stepDone.md), [Шаг занятия](studyStep.md) |
| <a id="end"></a>⏹ Завершить занятие `openSchoolUi/learning/studyStep/end` | Закрывает идущее занятие; итог — в хабе учёбы. | hint: Закончить занятие, время перестанет идти | → Вызывает UC: [Закончить занятие](../../open-school/stream/endSession.md)<br>→ Ведёт на экран: [🎓 Моя учёба](studyHub.md) |
| <a id="toCurrent"></a>▶️ К текущему шагу `openSchoolUi/learning/studyStep/toCurrent` | Текущий шаг студента по дереву прогресса — в занятии. | hint: Продолжить с шага, на котором остановился | → Ведёт на экран: [Шаг занятия](studyStep.md) |
| <a id="toStudy"></a>🎓 Моя учёба `openSchoolUi/learning/studyStep/toStudy` | Хаб учёбы своей записи. | hint: К учёбе: занятие, программа и прогресс | → Ведёт на экран: [🎓 Моя учёба](studyHub.md) |

## Свойства

- `hint`: Шаг в занятии: прочитать и отметить выполненным
- `examples`: inSession, noSession, pausedNoSession, notCurrent, finished, afterSwitch, missing

### `params`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamId` | string (uuid) | да | Идентификатор потока |
| `projectId` | string (uuid) | да | Идентификатор проекта |
| `lessonId` | string (uuid) | да | Идентификатор урока |
| `stepId` | string (uuid) | да | Идентификатор шага |
| `closedStreamId` | string (uuid) | нет | Поток, где занятие закрыто началом или возвратом этого занятия; только для строки об этом |

Незнакомые поля — отказ.

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `step` | object (поля — в Def, отпечаток adcd) | нет | Шаг программы; нет — шага нет в снимке потока или он недоступен |
| `currentStep` | object (поля — в Def, отпечаток ad33) | нет | Текущий шаг живой записи; нет — на карточке текущего шага, программа пройдена или аудитория не студент |
| `closedElsewhere` | object (поля — в Def, отпечаток a75f) | нет | Занятие в другом потоке закрыто началом или возвратом этого занятия: название того потока для строки «Занятие в потоке … завершено» |

### `notes`

```json
[{"name":"pauseEnded","label":"⏸ Пауза закончилась — с возвращением.","description":"Начатое занятие кончило паузу: заметка над шагом."}]
```
