<!-- dmg-core docs gen — не править -->

# ⏰ Напомнить позже

Вид: Экран (`screen`) · id: `openSchoolUi/streams/keepTerm`

Ментор потока выбирает, когда ему напомнить о студенте, который не занимается: «Через неделю», «Через две недели», «🔕 Не напоминать» или свой срок сообщением (`5d`, `2w`, от 1d до 8w; неверный — замечание отдельным сообщением, экран на месте, ввод ждёт снова). Над сроками — что напоминание только для ментора и дата записи «перестал учиться», которую оно не сдвигает (после предупреждения — и его день), совет предложить студенту паузу с её остатком (не осталось — сказано это) и дни готовых сроков. Решение — `keepStudent`; выход — заметка с датой напоминания или «напоминать не буду», той же датой записи и «студенту отправлено сообщение» перед верхом пути. Состояние — по чтению `getStudentIdle`: задача не ждёт решения (студент на паузе — по какой день, снова занимается, ушёл или запись не видна, ждёт итога, уже решено) — строка состояния без кнопок решения; отказ решения с тем же смыслом перечитывает экран.

Код: `platform/ui/src/streams/keep-student/keep-term.screen.ts`, `frontend/streams/logic/src/keep-student/keep-term.scode.ts`, `frontend/streams/chat/src/keep-student/keep-term.view.ts`

## Связи

- → Перехватывает ошибку: [Напоминание уже выбрано](../../open-school/stream/errors.md#student/STUDENT_ALREADY_KEPT), [Студент прошёл программу и ждёт итога](../../open-school/stream/errors.md#student/STUDENT_AWAITS_OUTCOME), [Студент снова занимается](../../open-school/stream/errors.md#student/STUDENT_IDLE_RESUMED), [Студент не найден](../../open-school/stream/errors.md#student/STUDENT_NOT_FOUND), [Студент уже не учится в потоке.](../../open-school/stream/errors.md#student/STUDENT_NOT_STUDYING), [Студент на паузе — решать не о чем.](../../open-school/stream/errors.md#student/STUDENT_ON_PAUSE)
- → Читает UC: [Простой студента](../../open-school/stream/getStudentIdle.md), [Люди по списку uuid](../../open-school/user/getUsersByIds.md) (внешний модуль)
- ← Включает: [Напомнить позже](keepStudent.md)
- ← Ведёт на экран: [⏰ Напомнить позже](index.md#studentIdleTask/keep)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 4 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="silent"></a>🔕 Не напоминать `openSchoolUi/streams/keepTerm/silent` | Без напоминания: новая задача придёт, только если студент вернётся к учёбе и снова перестанет заниматься; дата записи «перестал учиться» не сдвигается. | hint: Не напоминать об этом простое | → Вызывает UC: [Напомнить ментору позже](../../open-school/stream/keepStudent.md) |
| <a id="twoWeeks"></a>Через две недели `openSchoolUi/streams/keepTerm/twoWeeks` | Напомнит ментору через две недели, если учёба так и будет стоять; дата записи «перестал учиться» не сдвигается. | hint: Напомню через две недели, если не начнёт заниматься | → Вызывает UC: [Напомнить ментору позже](../../open-school/stream/keepStudent.md) |
| <a id="week"></a>Через неделю `openSchoolUi/streams/keepTerm/week` | Напомнит ментору через неделю, если учёба так и будет стоять; дата записи «перестал учиться» не сдвигается. | hint: Напомню через неделю, если не начнёт заниматься | → Вызывает UC: [Напомнить ментору позже](../../open-school/stream/keepStudent.md) |
| <a id="write"></a>✍️ Свой срок `openSchoolUi/streams/keepTerm/write` | Ментор пишет свой срок сообщением: число и буква — `5d` (дни) или `2w` (недели), от 1d до 8w; неверный срок — замечание отдельным сообщением, экран на месте, ввод ждёт снова. | hint: Напиши срок: 5d — пять дней, 2w — две недели; input: { remindIn: string } | → Вызывает UC: [Напомнить ментору позже](../../open-school/stream/keepStudent.md) |

## Свойства

- `hint`: Выбери, когда напомнить тебе, если учёба так и будет стоять
- `primary`: write
- `examples`: open, afterWarning, noPauseLeft, paused, resumed, left, awaitsOutcome, kept

### `params`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamId` | string (uuid) | да | Идентификатор потока |
| `studentId` | string (uuid) | да | Идентификатор записи студента |

Незнакомые поля — отказ.

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `name` | string | да | Имя студента; профиля нет — «Студент» |
| `state` | "open" \| "paused" \| "resumed" \| "left" \| "awaitsOutcome" \| "kept" | да | Состояние задачи «не занимается»: open — ждёт решения; paused, resumed, left, awaitsOutcome, kept — решать уже не нужно |
| `lastDay` | string | нет | Последний день идущей паузы — ГГГГ-ММ-ДД дня школы; у состояния paused |
| `recordDay` | string | нет | День записи «перестал учиться»; у состояния open — ГГГГ-ММ-ДД по зоне человека |
| `warnedDay` | string | нет | День предупреждения студенту, которое было в этот простой; у open — ГГГГ-ММ-ДД по зоне человека |
| `remindWeek` | string | нет | День напоминания «Через неделю»; у open — ГГГГ-ММ-ДД по зоне человека |
| `remindTwoWeeks` | string | нет | День напоминания «Через две недели»; у open — ГГГГ-ММ-ДД по зоне человека |
| `pause` | object (поля — в Def, отпечаток 8248) | нет | Пауза студента у open: можно взять — совет с остатком; не осталось — это и срок потока; нельзя по другой причине — нет |

### `exits`

```json
[{"name":"keptUntil","label":"✅ Напомню {date}, если {name} не начнёт заниматься.","description":"Запись «перестал учиться» — {record}, как была. Студенту отправлено сообщение.","data":{"type":"object","properties":{"name":{"type":"string","description":"Имя студента; профиля нет — «Студент»"},"date":{"type":"string","description":"День напоминания по зоне человека: «17 янв.», «27 мая»"},"record":{"type":"string","description":"День записи «перестал учиться» по зоне человека: «17 янв.», «27 мая»"}},"required":["name","date","record"],"$schema":"http://json-schema.org/draft-07/schema#"}},{"name":"keptQuiet","label":"✅ Напоминать не буду.","description":"Запись «перестал учиться» — {record}, как была. Студенту отправлено сообщение.","data":{"type":"object","properties":{"record":{"type":"string","description":"День записи «перестал учиться» по зоне человека: «17 янв.», «27 мая»"}},"required":["record"],"$schema":"http://json-schema.org/draft-07/schema#"}}]
```
