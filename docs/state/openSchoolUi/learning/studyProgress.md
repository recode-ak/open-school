<!-- dmg-core docs gen — не править -->

# 📊 Прогресс студента

Вид: Экран (`screen`) · id: `openSchoolUi/learning/studyProgress`

Общий экран прогресса записи студента: шаги и проекты модуля, текущий проект и урок, типичное время на шаг, шаги по диапазонам времени на шаг (числа, без оценок), дата записи и дни в обучении, состояние записи, положение (без занятий — дни, с какой даты, если счёт не от последнего занятия, и «не считая паузы»; на паузе — по какой день), паузы в потоке и последнее занятие; последней строкой — кто это видит: прогресс и историю шагов видят все в школе. Адрес — запись студента; поток берётся из прогресса записи. Данные — `GetStudentProgressUcDef` (запись, модуль, проекты, карточка, признак «ждёт итога»), поток — `GetStreamUcDef`. Аудитория по ответам UC: `student` — своя запись (`GetStudentInStreamUcDef` вернул эту же запись), `mentor` — `canManage` потока записи, `guest` — все прочие (студент того же потока на чужой записи, ментор другого потока, организатор). Имя студента — `GetUsersByIdsUcDef`, только не студенту. Закрытая запись видна как живая. «📜 История шагов» — всем аудиториям (история публична); скрытые действия: «Итог» — только ментору и не выбывшему, «К учёбе» — только студенту. Записи нет — отказ домена.

Код: `platform/ui/src/learning/shared/study-progress.screen.ts`, `frontend/learning/logic/src/shared/study-progress.scode.ts`, `frontend/learning/chat/src/shared/study-progress.view.ts`

## Связи

- → Читает UC: [Поток](../../open-school/stream/getStream.md), [Запись студента в потоке](../../open-school/stream/getStudentInStream.md), [Прогресс студента](../../open-school/stream/getStudentProgress.md), [Люди по списку uuid](../../open-school/user/getUsersByIds.md) (внешний модуль)
- ← Включает: [Моя учёба](myStudy.md), [Прогресс студента](viewStudentProgress.md)
- ← Ведёт на экран: [📊 Мой прогресс](studyHub.md#toProgress), [⬅️ К студенту](../mentoring/studentHistory.md#toStudent), [📊 Прогресс](../streams/studentCard.md#progress)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 5 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="history"></a>📜 История шагов `openSchoolUi/learning/studyProgress/history` | История шагов студента: когда выдан и пройден каждый шаг, время на шаг; публична, видна всем аудиториям. | hint: Когда и какие шаги прошёл студент | → Ведёт на экран: [📜 История шагов](../mentoring/studentHistory.md) |
| <a id="mainMenu"></a>↩️ Главное меню `openSchoolUi/learning/studyProgress/mainMenu` | Возврат в главное меню. | hint: Вернуться в главное меню и выбрать другой раздел |  |
| <a id="result"></a>🎯 Итог `openSchoolUi/learning/studyProgress/result` | Экран итога студента: поставить или сменить итог по модулю; только ментору потока, выбывшему не показывается. | hint: Поставить итог по модулю | → Ведёт на экран: [🎯 Итог](../mentoring/studentOutcome.md) |
| <a id="toStream"></a>📋 Поток `openSchoolUi/learning/studyProgress/toStream` | Карточка потока записи. | hint: Карточка потока: что дальше, участники и отзывы | → Ведёт на экран: [Карточка потока](../streams/streamCard.md) |
| <a id="toStudy"></a>⬅️ К учёбе `openSchoolUi/learning/studyProgress/toStudy` | Хаб учёбы с записью этого потока; только студенту записи. | hint: Вернуться к учёбе | → Ведёт на экран: [🎓 Моя учёба](studyHub.md) |

## Свойства

- `hint`: Как идёт учёба студента: шаги, проекты, текущий этап и темп
- `primary`: result
- `examples`: full, noCurrent, noTime, withSessions, noClosed, noSessions, paused, guestStudying, guestProgramDone, guestLeft, mentorStudying, mentorProgramDone, mentorOutcome, mentorLeft

### `params`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `studentId` | string (uuid) | да | Идентификатор записи студента |

Незнакомые поля — отказ.

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `audience` | "student" \| "mentor" \| "guest" | да | Кто смотрит: студент этой записи, ментор её потока или гость |
| `streamId` | string (uuid) | да | Поток записи |
| `student` | object (поля — в Def, отпечаток 7365) | да | Студент записи: имя, состояние и признаки исхода записи |
| `status` | object (поля — в Def, отпечаток c60d) | нет | Строка положения учёбы; нет — запись не учится (итог, ушёл, ждёт старта потока) |
| `pauses` | object (поля — в Def, отпечаток c922) | нет | Паузы в потоке — у любой записи, где они были, и при итоге, и у ушедшей (К-11); не было — нет |
| `lastActivity` | object (поля — в Def, отпечаток f114) | нет | Последнее занятие; нет — запись не учится или занятий ещё не было |
| `progress` | object (поля — в Def, отпечаток d050) | да | Прогресс записи студента |

### `exits`

```json
[{"name":"mainMenu","label":"В главное меню","description":"Открываю главное меню."}]
```
