<!-- dmg-core docs gen — не править -->

# 🎓 Моя учёба

Вид: Экран (`screen`) · id: `openSchoolUi/learning/studyHub`

Хаб учёбы: что человек делает в своих записях. Запись выбирает правило по порядку: `all` — список всех потоков, где человек был студентом, ушедшие тоже, и в ответе они уже идут живой первой, затем свежие сверху; `streamId` из его записей — эта запись; живая запись одна — она открывается сразу, без списка; живых две и больше — список; запись одна — она; записей несколько и живой нет — список; записей нет — «записей нет» и «📚 Потоки». Одна строка на поток: повторная запись того же потока в списке не появляется второй строкой. Состояние записи: учится — есть текущий шаг; программа пройдена, итога нет — ждёт итог ментора; итог — «пройден» / «пройден, но не освоен» / «не пройден»; к итогу добавляется «поток завершён», когда поток закрыт; ушёл — покинул учёбу сам или перестал учиться, у прежней записи без признака — учёба закончилась. Занятие: блок занятия есть только у живой записи со шагом; идёт — есть открытое занятие, и тогда «Продолжить занятие» и «Завершить занятие»; занятия нет — «Начать занятие»; окно возврата — последнее занятие закрыто по таймеру и срок возврата не истёк, — ещё «Вернуть занятие»; восстановленное занятие «последним» не считается. У остальных состояний — чтение: программа модуля и карточка потока. «🗂 Мои потоки» — когда потоков больше одного. «✍️ Написать отзывы» — когда у человека открыто окно о нём самом (человек — субъект окна) с адресатами: дверь не зависит от выбранной записи и режима, а отказ чтения окон скрывает только её.

Код: `platform/ui/src/learning/my-study/study-hub.screen.ts`, `frontend/learning/logic/src/my-study/study-hub.scode.ts`, `frontend/learning/chat/src/my-study/study-hub.view.ts`

## Связи

- → Перехватывает ошибку: [Возвращать нечего: занятие не было закрыто по таймеру.](../../open-school/stream/errors.md#student/STUDENT_NOTHING_TO_RETURN), [Вернуть занятие уже нельзя: прошло больше 3 часов. Начни новое — «🎓 Моя учёба».](../../open-school/stream/errors.md#student/STUDENT_RETURN_EXPIRED), [Занятие уже закрыто. Начни новое в разделе «🎓 Моя учёба».](../../open-school/stream/errors.md#student/STUDENT_SESSION_NOT_OPEN), [Ты уже начал новое занятие — прошлое вернуть нельзя.](../../open-school/stream/errors.md#student/STUDENT_SESSION_SUPERSEDED), [Учёба в этом потоке уже закончена — шаг отметить нельзя.](../../open-school/stream/errors.md#student/STUDENT_STUDY_CLOSED)
- → Читает UC: [Мои кампании отзывов](../../open-school/peer-review/getMyCampaigns.md), [Прогресс студента](../../open-school/stream/getStudentProgress.md), [Мои записи](../../open-school/stream/listOwnStudents.md)
- ← Открывает экран: [Моя учёба](../../index.md#openSchoolBot/enter-study)
- ← Вход: [Бот платформы](../../index.md#openSchoolBot)
- ← Включает: [Моя учёба](myStudy.md)
- ← Ведёт на экран: [🎓 Моя учёба](../home/homeMenu.md#study), [🎓 Моя учёба](programStep.md#toStudy), [⏹ Завершить занятие](stepDone.md#end), [🎓 Моя учёба](stepDone.md#toStudy), [⏹ Завершить занятие](studyHub.md#endSession), [Открыть поток](studyHub.md#open), [🗂 Мои потоки](studyHub.md#toAll), [⬅️ К учёбе](studyProgress.md#toStudy), [⏹ Завершить занятие](studyStep.md#end), [🎓 Моя учёба](studyStep.md#toStudy)
- ← Ведёт на экран: [Занятие скоро закроется](sessionReminder.md), [Занятие закрыто по таймеру](sessionTimedOut.md), [Заявка принята](../streams/enrollmentApproved.md), [Скоро запишем «перестал учиться»](../streams/lapseWarning.md), [Ментор оставил в потоке](../streams/studentKept.md), [Возврат в поток](../streams/studentReinstated.md)
- ← Направляет исход: [Запись на поток](../streams/enrollInStream.md)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 12 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="endSession"></a>⏹ Завершить занятие `openSchoolUi/learning/studyHub/endSession` | Закрывает идущее занятие; итог — в хабе. | hint: Закончить занятие, время перестанет идти | → Вызывает UC: [Закончить занятие](../../open-school/stream/endSession.md)<br>→ Ведёт на экран: [🎓 Моя учёба](studyHub.md) |
| <a id="mainMenu"></a>↩️ Главное меню `openSchoolUi/learning/studyHub/mainMenu` | Возврат в главное меню. | hint: Вернуться в главное меню и выбрать другой раздел |  |
| <a id="open"></a>Открыть поток `openSchoolUi/learning/studyHub/open` | Открывает запись потока из строки списка. | hint: Выбери поток — увидишь свою запись в нём; input: { streamId: string (uuid) } | → Ведёт на экран: [🎓 Моя учёба](studyHub.md) |
| <a id="resumeSession"></a>▶️ Продолжить занятие `openSchoolUi/learning/studyHub/resumeSession` | Продолжает занятие — идущее или начатое без шагов: текущий шаг учащегося. | hint: Продолжить занятие с текущего шага | → Вызывает UC: [Начать занятие](../../open-school/stream/startSession.md)<br>→ Ведёт на экран: [Шаг занятия](studyStep.md) |
| <a id="returnSession"></a>↩️ Вернуть занятие `openSchoolUi/learning/studyHub/returnSession` | Возвращает закрытое по таймеру занятие, пока не прошёл срок возврата. | hint: Занятие закрылось само, а ты занимался — вернуть его | → Вызывает UC: [Вернуть занятие](../../open-school/stream/returnSession.md)<br>→ Ведёт на экран: [Шаг занятия](studyStep.md) |
| <a id="startSession"></a>▶️ Начать занятие `openSchoolUi/learning/studyHub/startSession` | Открывает занятие и текущий шаг учащегося. | hint: Начать занятие и открыть текущий шаг | → Вызывает UC: [Начать занятие](../../open-school/stream/startSession.md)<br>→ Ведёт на экран: [Шаг занятия](studyStep.md) |
| <a id="toAll"></a>🗂 Мои потоки `openSchoolUi/learning/studyHub/toAll` | Список всех записей человека, включая закрытые. | hint: Посмотреть остальные свои потоки | → Ведёт на экран: [🎓 Моя учёба](studyHub.md) |
| <a id="toProgram"></a>📖 Программа модуля `openSchoolUi/learning/studyHub/toProgram` | Программа модуля потока: проекты, уроки и шаги. | hint: Посмотреть, что ещё предстоит пройти | → Ведёт на экран: [📖 Программа модуля](streamProgram.md) |
| <a id="toProgress"></a>📊 Мой прогресс `openSchoolUi/learning/studyHub/toProgress` | Прогресс этой записи: шаги, проекты, текущий этап и темп. Есть у записи любого состояния. | hint: Сколько пройдено и как идёт учёба | → Ведёт на экран: [📊 Прогресс студента](studyProgress.md) |
| <a id="toStream"></a>📋 Поток `openSchoolUi/learning/studyHub/toStream` | Карточка потока своей записи — когда учёба кончилась (программа пройдена, итог, ушёл); у итога там «Что дальше?». Учащемуся — через «Мой прогресс». | hint: Карточка потока: что дальше, участники и отзывы | → Ведёт на экран: [Карточка потока](../streams/streamCard.md) |
| <a id="toStreams"></a>📚 Потоки `openSchoolUi/learning/studyHub/toStreams` | Каталог потоков школы — записи ещё нет. | hint: Выбрать поток и записаться на него | → Ведёт на экран: [📚 Потоки курсов](../streams/streamCatalog.md) |
| <a id="writeReviews"></a>✍️ Написать отзывы `openSchoolUi/learning/studyHub/writeReviews` | Хаб отзывов: открытые окна, где человек пишет отзывы ментору и одногруппникам. | hint: Открыто окно отзывов — расскажи о менторе и одногруппниках | → Ведёт на экран: [💬 Мои отзывы](../peer-review/reviewHub.md) |

## Свойства

- `hint`: Твоя учёба: текущий шаг, программа модуля и твои потоки
- `examples`: sessionNone, sessionOpen, sessionTimedOut, sessionLast, sessionReconstructed, waiting, programDone, advanced, notAdvanced, unfinished, streamEnded, left, leftStopped, twoLive, all, withReviews, empty

### `params`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamId` | string (uuid) | нет | Показать запись этого потока из списка; нет — правило выбора записи |
| `all` | boolean | нет | Показать список всех потоков человека; нет — правило выбора записи |

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `record` | object (поля — в Def) | нет | Выбранная запись — режим записи |
| `records` | object[] (поля — в Def) | нет | Строки списка записей — режим списка; пусто — записей нет |
| `hasMany` | boolean | да | Потоков у человека больше одного — доступна «🗂 Мои потоки» |
| `hasReviews` | boolean | да | Открыто окно о нём самом (человек — субъект окна) с адресатами — доступна «✍️ Написать отзывы» |

### `exits`

```json
[{"name":"mainMenu","label":"В главное меню","description":"Открываю главное меню."}]
```
