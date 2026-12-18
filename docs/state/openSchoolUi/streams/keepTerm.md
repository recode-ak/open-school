<!-- dmg-core docs gen — не править -->

# 🤝 Оставить

Вид: Экран (`screen`) · id: `openSchoolUi/streams/keepTerm`

Ментор потока оставляет студента, который не занимается: «Через неделю», «Через две недели», «🔕 Не напоминать» или свой срок сообщением (`5d`, `2w`, от 1d до 8w; неверный — замечание над видом экрана, ввод ждёт снова). Решение — `keepStudent`; выход — заметка с датой напоминания или «напоминать не буду» перед верхом пути. Состояние — по чтению `getStudentIdle`: дело не ждёт решения (студент на паузе — по какой день, снова занимается, ушёл или запись не видна, ждёт итога, уже решено) — строка состояния без кнопок решения; отказ решения с тем же смыслом перечитывает экран.

Код: `platform/ui/src/streams/keep-student/keep-term.screen.ts`, `frontend/streams/logic/src/keep-student/keep-term.scode.ts`, `frontend/streams/chat/src/keep-student/keep-term.view.ts`

## Связи

- → Перехватывает ошибку: [Решение «Оставить» уже принято](../../open-school/stream/errors.md#student/STUDENT_ALREADY_KEPT), [Студент прошёл программу и ждёт итога](../../open-school/stream/errors.md#student/STUDENT_AWAITS_OUTCOME), [Студент снова занимается](../../open-school/stream/errors.md#student/STUDENT_IDLE_RESUMED), [Студент не найден](../../open-school/stream/errors.md#student/STUDENT_NOT_FOUND), [Студент уже не учится в потоке.](../../open-school/stream/errors.md#student/STUDENT_NOT_STUDYING), [Студент на паузе — решать не о чем.](../../open-school/stream/errors.md#student/STUDENT_ON_PAUSE)
- → Читает UC: [Простой студента](../../open-school/stream/getStudentIdle.md), [Пользователи по списку UUID](../../open-school/user/getUsersByIds.md)
- ← Включает: [Оставить студента](keepStudent.md)
- ← Ведёт на экран: [🤝 Оставить](index.md#studentIdleTask/keep)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 4 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="silent"></a>🔕 Не напоминать `openSchoolUi/streams/keepTerm/silent` | Оставляет студента в потоке без напоминания: новое дело придёт, только если он вернётся к учёбе и снова перестанет заниматься. | hint: Не напоминать об этом простое | → Вызывает UC: [Оставить студента в потоке](../../open-school/stream/keepStudent.md) |
| <a id="twoWeeks"></a>Через две недели `openSchoolUi/streams/keepTerm/twoWeeks` | Оставляет студента в потоке и напомнит через две недели, если учёба так и будет стоять. | hint: Напомню через две недели, если не начнёт заниматься | → Вызывает UC: [Оставить студента в потоке](../../open-school/stream/keepStudent.md) |
| <a id="week"></a>Через неделю `openSchoolUi/streams/keepTerm/week` | Оставляет студента в потоке и напомнит через неделю, если учёба так и будет стоять. | hint: Напомню через неделю, если не начнёт заниматься | → Вызывает UC: [Оставить студента в потоке](../../open-school/stream/keepStudent.md) |
| <a id="write"></a>✍️ Свой срок `openSchoolUi/streams/keepTerm/write` | Ментор пишет свой срок сообщением: число и буква — `5d` (дни) или `2w` (недели), от 1d до 8w; неверный срок — замечание над видом экрана, ввод ждёт снова. | hint: Напиши срок: 5d — пять дней, 2w — две недели; input: { remindIn: string } | → Вызывает UC: [Оставить студента в потоке](../../open-school/stream/keepStudent.md) |

## Свойства

- `hint`: Выбери, когда напомнить, если учёба так и будет стоять
- `primary`: write
- `examples`: open, paused, resumed, left, awaitsOutcome, kept

### `params`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamId` | string (uuid) | да | Идентификатор потока |
| `studentId` | string (uuid) | да | Идентификатор записи студента |

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `name` | string | да | Имя студента; профиля нет — «Студент» |
| `state` | "open" \| "paused" \| "resumed" \| "left" \| "awaitsOutcome" \| "kept" | да | Состояние дела «не занимается»: open — ждёт решения; paused, resumed, left, awaitsOutcome, kept — решать уже не нужно |
| `lastDay` | string | нет | Последний день идущей паузы — ГГГГ-ММ-ДД дня школы; у состояния paused |

### `exits`

```json
[{"name":"keptUntil","label":"✅ {name} остаётся в потоке.","description":"Не начнёт заниматься — напомню {date}","data":{"type":"object","properties":{"name":{"type":"string","description":"Имя студента; профиля нет — «Студент»"},"date":{"type":"string","description":"День напоминания по зоне человека с точкой конца фразы: «27 дек.», «27 мая.»"}},"required":["name","date"],"$schema":"http://json-schema.org/draft-07/schema#"}},{"name":"keptQuiet","label":"✅ {name} остаётся в потоке.","description":"Напоминать не буду. Вернётся к учёбе и снова не будет заниматься неделю — придёт новое дело.","data":{"type":"object","properties":{"name":{"type":"string","description":"Имя студента; профиля нет — «Студент»"}},"required":["name"],"$schema":"http://json-schema.org/draft-07/schema#"}}]
```
