<!-- dmg-core docs gen — не править -->

# ⏸ Пауза

Вид: Экран (`screen`) · id: `openSchoolUi/learning/pauseTerm`

Студент берёт паузу в учёбе или продлевает идущую или кончившуюся сегодня. Вид — по чтению `getStudentIdle` (`pause.offer`): взять — что даёт пауза, остаток в потоке, дни готовых сроков, свой срок сообщением (`5d`, `2w`, от 1d до остатка); продлить (на паузе, в день после неё, в день, когда её кончило занятие): нынешний или прошлый последний день, «Ещё неделя», «Ещё две недели» встык, а после занятия — «Как было — по …» и сроки от сегодня; у взятия — с какого дня паузы ментор получит сообщение, дни без занятий в счёте, прошлая пауза этого простоя и предупреждение, если были; у продления (кроме кончившейся занятием) — что ментор получит сообщение с новой датой или с какого дня получит; нельзя — строка причины: идёт занятие, программа пройдена, поток не начался, учёба закончилась; паузы не осталось — «▶️ К учёбе» и «🚪 Покинуть учёбу». Готовые сроки: неделя и две недели — когда помещаются в остаток, «Остаток — N дн.» — когда он меньше двух недель и не неделя или человек просил больше остатка. Решение — `takePause` (продление — с концом, который видел человек); итог — заметка над хабом записи: взял, продлил или «снова на паузе», ментору сообщат — «Ментор получит сообщение.», после предупреждения — со строкой «📅» дат цепочки после паузы. Больше остатка — тот же экран с заметкой и кнопкой остатка; пауза уже изменилась — свежий вид с заметкой; прочий ожидаемый отказ — свежий вид.

Код: `platform/ui/src/learning/take-pause/pause-term.screen.ts`, `frontend/learning/logic/src/take-pause/pause-term.scode.ts`, `frontend/learning/chat/src/take-pause/pause-term.view.ts`

## Связи

- → Перехватывает ошибку: [Студент прошёл программу и ждёт итога](../../open-school/stream/errors.md#student/STUDENT_AWAITS_OUTCOME), [Студент уже не учится в потоке.](../../open-school/stream/errors.md#student/STUDENT_NOT_STUDYING), [Пауза уже изменилась — экран обновлён.](../../open-school/stream/errors.md#student/STUDENT_PAUSE_CHANGED), [Такой срок не подходит — в потоке на паузу осталось меньше.](../../open-school/stream/errors.md#student/STUDENT_PAUSE_TOO_LONG), [Сейчас идёт занятие — паузу можно взять, когда завершишь занятие.](../../open-school/stream/errors.md#student/STUDENT_SESSION_RUNNING), [Поток ещё не начался — занятия откроются со стартом.](../../open-school/stream/errors.md#student/STUDENT_STREAM_NOT_STARTED)
- → Читает UC: [Поток](../../open-school/stream/getStream.md), [Простой студента](../../open-school/stream/getStudentIdle.md)
- ← Включает: [Пауза в учёбе](takePause.md)
- ← Ведёт на экран: [⏸ Продлить паузу](studyHub.md#extendPause), [⏸ Пауза](studyHub.md#pause), [⏸ Продлить паузу](index.md#studyStalledTask/extend), [⏸ Пауза](index.md#studyStalledTask/pause), [⏸ Пауза](index.md#studyStalledTask/take)
- ← Ведёт на экран: [Скоро запишем «перестал учиться»](../streams/lapseWarning.md), [Ментор знает о простое](../streams/studentKept.md)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 5 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="drop"></a>🚪 Покинуть учёбу `openSchoolUi/learning/pauseTerm/drop` | Паузы не осталось: студент сам покидает учёбу в потоке (`dropStudent`) — то же подтверждение и итог, что у дела «Учёба стоит». | hint: Выйти из потока — прогресс останется; confirm: Покинуть учёбу?; confirmDescription: Прогресс сохранится, но ментор больше не будет тебя сопровождать. | → Вызывает UC: [Выйти из потока](../../open-school/stream/dropStudent.md) |
| <a id="study"></a>▶️ К учёбе `openSchoolUi/learning/pauseTerm/study` | Паузы не осталось: шаг занятия текущего шага (сторис `resumeStudy`). | hint: Вернуться к учёбе с того шага, где остановился | → Ведёт на экран: [Шаг занятия](studyStep.md) |
| <a id="term"></a>Срок паузы `openSchoolUi/learning/pauseTerm/term` | Берёт или продлевает паузу готовым сроком строки (`takePause`): неделя, две недели, остаток или «как было» — прежний конец паузы, кончившейся занятием сегодня. | hint: Выбери, на сколько уходишь на паузу; input: { term: string } | → Вызывает UC: [Взять паузу в учёбе](../../open-school/stream/takePause.md) |
| <a id="toStudy"></a>🎓 Моя учёба `openSchoolUi/learning/pauseTerm/toStudy` | Хаб учёбы записи — когда паузу взять нельзя. | hint: К своей учёбе в этом потоке | → Ведёт на экран: [🎓 Моя учёба](studyHub.md) |
| <a id="write"></a>✍️ Свой срок `openSchoolUi/learning/pauseTerm/write` | Студент пишет свой срок сообщением: `5d` (дни) или `2w` (недели), от 1d до остатка; не по формату — замечание над видом экрана, ввод ждёт снова; больше остатка — отказ домена. | hint: Напиши срок: 5d — пять дней, 2w — две недели; input: { term: string } | → Вызывает UC: [Взять паузу в учёбе](../../open-school/stream/takePause.md) |

## Свойства

- `hint`: Скажи, на сколько тебя не будет: пока пауза идёт, не пишем, что учёба стоит
- `primary`: write
- `examples`: open, short, over, extend, openMay, extendQuiet, dayAfter, studied, idleDays, afterPause, afterPauseWarned, warned, noLeft, session, awaitsOutcome, notStarted, notStudying

### `params`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamId` | string (uuid) | да | Идентификатор потока |
| `studentId` | string (uuid) | да | Идентификатор записи студента |
| `over` | true | нет | Человек просил срок больше остатка: кнопка остатка — при любом остатке |

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `title` | string | да | Название потока |
| `view` | "new" \| "extend" \| "none" | да | Вид экрана: взять паузу, продлить идущую или кончившуюся сегодня, или паузу взять нельзя |
| `reason` | "not_studying" \| "not_started" \| "awaits_outcome" \| "session" \| "no_left" | нет | Почему паузу взять нельзя — у вида `none` |
| `ended` | "term" \| "study" | нет | Вид «продлить» без идущей паузы: она кончилась сегодня сроком (день после) или занятием |
| `lastDay` | string | нет | Последний день продлеваемой паузы (идёт или кончилась сегодня) — ГГГГ-ММ-ДД дня школы |
| `until` | integer | нет | Время конца продлеваемой паузы, который видит человек: `seenUntil` |
| `before` | string | нет | Последний день прошлой паузы в этом простое — у вида «взять»: «Пауза была по …» — ГГГГ-ММ-ДД дня школы |
| `days` | integer | нет | Дней без занятий в счёте, без дней паузы — у вида «взять», если они есть и их уже считали: студенту пришло «Учёба стоит» в этот простой, была пауза в нём или предупреждение о записи |
| `warnedDay` | string | нет | День предупреждения о записи «перестал учиться» в этом простое — у вида «взять» — ГГГГ-ММ-ДД дня школы |
| `mentorFromLastDay` | string | нет | С какого последнего дня паузы ментор получит сообщение (не раньше сегодня) — у видов «взять» и «продлить» — ГГГГ-ММ-ДД дня школы |
| `mentorKnows` | true | нет | Ментору уже сообщено о нынешнем простое — сообщение о паузе придёт при любом сроке; у вида «взять» |
| `mentorToldLastDay` | string | нет | Последний день продлеваемой паузы, уже сообщённый ментору: сдвиг ему придёт сообщением с новой датой — ГГГГ-ММ-ДД дня школы |
| `left` | integer | да | Сколько дней паузы осталось в потоке |
| `term` | integer | да | Сколько дней паузы можно за поток |
| `terms` | object[] (поля — в Def) | да | Готовые сроки кнопками; нельзя взять паузу — пусто |
| `next` | object (поля — в Def) | нет | Текущий шаг — «▶️ К учёбе»; нет — кнопки нет |

### `exits`

```json
[{"name":"taken","label":"⏸ Ты на паузе по {date}","description":"{none}","data":{"type":"object","properties":{"streamId":{"type":"string","format":"uuid","description":"Идентификатор потока записи — хаб после итога"},"date":{"type":"string","description":"Последний день паузы с точкой конца фразы: «23 дек.», «27 мая.»"},"none":{"const":"","description":"Второй строки итога нет — всегда пусто"}},"required":["streamId","date","none"],"$schema":"http://json-schema.org/draft-07/schema#"}},{"name":"takenWarned","label":"⏸ Ты на паузе по {date}","description":"📅 Если и после паузы учёба будет стоять: {warnAt} — предупреждение, {recordAt} — запишем, что ты перестал учиться.","data":{"type":"object","properties":{"streamId":{"type":"string","format":"uuid","description":"Идентификатор потока записи — хаб после итога"},"date":{"type":"string","description":"Последний день паузы с точкой конца фразы"},"warnAt":{"type":"string","description":"День нового предупреждения по зоне человека, если не вернётся к концу паузы"},"recordAt":{"type":"string","description":"День записи «перестал учиться» по зоне человека, если не вернётся к концу паузы"}},"required":["streamId","date","warnAt","recordAt"],"$schema":"http://json-schema.org/draft-07/schema#"}},{"name":"takenTold","label":"⏸ Ты на паузе по {date} Ментор получит сообщение.","description":"{none}","data":{"type":"object","properties":{"streamId":{"type":"string","format":"uuid","description":"Идентификатор потока записи — хаб после итога"},"date":{"type":"string","description":"Последний день паузы с точкой конца фразы: «23 дек.», «27 мая.»"},"none":{"const":"","description":"Второй строки итога нет — всегда пусто"}},"required":["streamId","date","none"],"$schema":"http://json-schema.org/draft-07/schema#"}},{"name":"takenWarnedTold","label":"⏸ Ты на паузе по {date} Ментор получит сообщение.","description":"📅 Если и после паузы учёба будет стоять: {warnAt} — предупреждение, {recordAt} — запишем, что ты перестал учиться.","data":{"type":"object","properties":{"streamId":{"type":"string","format":"uuid","description":"Идентификатор потока записи — хаб после итога"},"date":{"type":"string","description":"Последний день паузы с точкой конца фразы"},"warnAt":{"type":"string","description":"День нового предупреждения по зоне человека, если не вернётся к концу паузы"},"recordAt":{"type":"string","description":"День записи «перестал учиться» по зоне человека, если не вернётся к концу паузы"}},"required":["streamId","date","warnAt","recordAt"],"$schema":"http://json-schema.org/draft-07/schema#"}},{"name":"extended","label":"⏸ Пауза продлена: по {date}","description":"{none}","data":{"type":"object","properties":{"streamId":{"type":"string","format":"uuid","description":"Идентификатор потока записи — хаб после итога"},"date":{"type":"string","description":"Последний день паузы с точкой конца фразы: «23 дек.», «27 мая.»"},"none":{"const":"","description":"Второй строки итога нет — всегда пусто"}},"required":["streamId","date","none"],"$schema":"http://json-schema.org/draft-07/schema#"}},{"name":"extendedWarned","label":"⏸ Пауза продлена: по {date}","description":"📅 Если и после паузы учёба будет стоять: {warnAt} — предупреждение, {recordAt} — запишем, что ты перестал учиться.","data":{"type":"object","properties":{"streamId":{"type":"string","format":"uuid","description":"Идентификатор потока записи — хаб после итога"},"date":{"type":"string","description":"Последний день паузы с точкой конца фразы"},"warnAt":{"type":"string","description":"День нового предупреждения по зоне человека, если не вернётся к концу паузы"},"recordAt":{"type":"string","description":"День записи «перестал учиться» по зоне человека, если не вернётся к концу паузы"}},"required":["streamId","date","warnAt","recordAt"],"$schema":"http://json-schema.org/draft-07/schema#"}},{"name":"extendedTold","label":"⏸ Пауза продлена: по {date} Ментор получит сообщение.","description":"{none}","data":{"type":"object","properties":{"streamId":{"type":"string","format":"uuid","description":"Идентификатор потока записи — хаб после итога"},"date":{"type":"string","description":"Последний день паузы с точкой конца фразы: «23 дек.», «27 мая.»"},"none":{"const":"","description":"Второй строки итога нет — всегда пусто"}},"required":["streamId","date","none"],"$schema":"http://json-schema.org/draft-07/schema#"}},{"name":"extendedWarnedTold","label":"⏸ Пауза продлена: по {date} Ментор получит сообщение.","description":"📅 Если и после паузы учёба будет стоять: {warnAt} — предупреждение, {recordAt} — запишем, что ты перестал учиться.","data":{"type":"object","properties":{"streamId":{"type":"string","format":"uuid","description":"Идентификатор потока записи — хаб после итога"},"date":{"type":"string","description":"Последний день паузы с точкой конца фразы"},"warnAt":{"type":"string","description":"День нового предупреждения по зоне человека, если не вернётся к концу паузы"},"recordAt":{"type":"string","description":"День записи «перестал учиться» по зоне человека, если не вернётся к концу паузы"}},"required":["streamId","date","warnAt","recordAt"],"$schema":"http://json-schema.org/draft-07/schema#"}},{"name":"again","label":"⏸ Ты снова на паузе по {date}","description":"{none}","data":{"type":"object","properties":{"streamId":{"type":"string","format":"uuid","description":"Идентификатор потока записи — хаб после итога"},"date":{"type":"string","description":"Последний день паузы с точкой конца фразы: «23 дек.», «27 мая.»"},"none":{"const":"","description":"Второй строки итога нет — всегда пусто"}},"required":["streamId","date","none"],"$schema":"http://json-schema.org/draft-07/schema#"}},{"name":"againWarned","label":"⏸ Ты снова на паузе по {date}","description":"📅 Если и после паузы учёба будет стоять: {warnAt} — предупреждение, {recordAt} — запишем, что ты перестал учиться.","data":{"type":"object","properties":{"streamId":{"type":"string","format":"uuid","description":"Идентификатор потока записи — хаб после итога"},"date":{"type":"string","description":"Последний день паузы с точкой конца фразы"},"warnAt":{"type":"string","description":"День нового предупреждения по зоне человека, если не вернётся к концу паузы"},"recordAt":{"type":"string","description":"День записи «перестал учиться» по зоне человека, если не вернётся к концу паузы"}},"required":["streamId","date","warnAt","recordAt"],"$schema":"http://json-schema.org/draft-07/schema#"}},{"name":"left","label":"🚪 Ты покинул учёбу в потоке «{title}».","description":"Прогресс сохранён, ментору придёт уведомление. Захочешь вернуться: в этот поток — напиши ментору, в другой — открой курс и выбери поток.","data":{"type":"object","properties":{"streamId":{"type":"string","format":"uuid","description":"Идентификатор потока записи — хаб после итога"},"title":{"type":"string","description":"Название потока"}},"required":["streamId","title"],"$schema":"http://json-schema.org/draft-07/schema#"}}]
```

### `notes`

```json
[{"name":"tooLong","label":"Такой срок не подходит — в потоке на паузу осталось {leftDays} дн.","description":"Срок больше остатка паузы в потоке: тот же экран, кнопка остатка — при любом остатке.","data":{"type":"object","properties":{"leftDays":{"type":"integer","description":"Сколько дней паузы осталось в потоке"}},"required":["leftDays"],"$schema":"http://json-schema.org/draft-07/schema#"}},{"name":"changed","label":"ℹ️ Пауза уже изменилась — экран обновлён.","description":"Пауза изменилась после того, как человек открыл экран (двойное нажатие, старый экран): свежий вид."}]
```
