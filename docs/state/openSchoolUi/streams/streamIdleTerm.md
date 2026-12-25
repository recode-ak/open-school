<!-- dmg-core docs gen — не править -->

# ✏️ Срок без занятий

Вид: Экран (`screen`) · id: `openSchoolUi/streams/streamIdleTerm`

Срок без занятий потока: сколько дней студент может не заниматься до предупреждения, что ждёт дальше (через 2 дня — ментору, ещё через 2 — запись «перестал учиться»; занятие всё отменяет). Новый срок — сообщением (`30d`, `4w`, от 10d до 90d; неверный — замечание отдельным сообщением, экран на месте); правка — `editStream` с версией потока, после — «Изменить поток» с заметкой «срок изменён» или «не изменился». Пока поток не завершён; у завершённого ввод отключён с причиной.

Код: `platform/ui/src/streams/view-stream/stream-idle-term.screen.ts`, `frontend/streams/logic/src/view-stream/stream-idle-term.scode.ts`, `frontend/streams/chat/src/view-stream/stream-idle-term.view.ts`

## Связи

- → Перехватывает ошибку: [Поток в архиве — его не меняют](../../open-school/stream/errors.md#stream/STREAM_ARCHIVED_READONLY), [Срок без занятий меняется, пока поток не завершён](../../open-school/stream/errors.md#stream/STREAM_IDLE_TERM_CLOSED)
- → Читает UC: [Поток](../../open-school/stream/getStream.md)
- ← Включает: [Поток](viewStream.md)
- ← Ведёт на экран: [✏️ Срок без занятий](streamEdit.md#editIdleTerm)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 1 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="write"></a>✍️ Новый срок `openSchoolUi/streams/streamIdleTerm/write` | Ментор пишет новый срок сообщением: число и буква — `30d` (дни) или `4w` (недели), от 10d до 90d; неверный срок — замечание отдельным сообщением, экран на месте, ввод ждёт снова. Правка — `editStream` с версией потока; после — «Изменить поток» с заметкой. | hint: Напиши новый срок сообщением; input: { idleTerm: string } | → Вызывает UC: [Изменить поток](../../open-school/stream/editStream.md)<br>→ Ведёт на экран: [✏️ Изменить поток](streamEdit.md) |

## Свойства

- `hint`: Через сколько дней молчания — предупреждение и запись «перестал учиться»
- `primary`: write
- `examples`: running, enrolling, completed

### `params`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamId` | string (uuid) | да | Идентификатор потока |

Незнакомые поля — отказ.

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `title` | string | да | Название потока |
| `idleTermDays` | integer | да | Действующий срок без занятий потока в днях |
| `canEditEnrollment` | boolean | да | Человек вправе править поток и поток в наборе или идёт — срок можно менять; иначе ввод отключён с причиной |
| `version` | integer | да | Версия потока: форма правки несёт её в `editStream` |

### `notes`

```json
[{"name":"changed","label":"✅ Срок без занятий: {days} дн.","description":"После правки: срок изменён, «Изменить поток» перед видом.","data":{"type":"object","properties":{"days":{"type":"integer","minimum":1,"description":"Срок без занятий в днях — введённый, не строка ввода"}},"required":["days"],"$schema":"http://json-schema.org/draft-07/schema#"}},{"name":"unchanged","label":"Срок не изменился: {days} дн.","description":"После правки тем же сроком: поток не изменён, «Изменить поток» перед видом.","data":{"type":"object","properties":{"days":{"type":"integer","minimum":1,"description":"Срок без занятий в днях — введённый, не строка ввода"}},"required":["days"],"$schema":"http://json-schema.org/draft-07/schema#"}}]
```
