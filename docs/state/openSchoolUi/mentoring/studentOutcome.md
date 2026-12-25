<!-- dmg-core docs gen — не править -->

# 🎯 Итог

Вид: Экран (`screen`) · id: `openSchoolUi/mentoring/studentOutcome`

Итог студента по модулю: три итога по словарю («Пройден», «Пройден, но не освоен», «Не пройден»). Каждый итог — с подтверждением: студент получит сообщение. Заголовок «Итог» или «Сменить итог» (итог уже есть, он показан строкой «Сейчас»). Без права управлять потоком действий нет; зачисленному, не начавшему, итоги отключены с причиной домена; у ушедшего итоги скрыты. Запись должна быть из потока адреса.

Код: `platform/ui/src/mentoring/set-student-outcome/student-outcome.screen.ts`, `frontend/mentoring/logic/src/set-student-outcome/student-outcome.scode.ts`, `frontend/mentoring/chat/src/set-student-outcome/student-outcome.view.ts`

## Связи

- → Перехватывает ошибку: [Нельзя завершить студента: он не учится.](../../open-school/stream/errors.md#student/STUDENT_NOT_COMPLETABLE), [Студент не найден](../../open-school/stream/errors.md#student/STUDENT_NOT_FOUND)
- → Читает UC: [Поток](../../open-school/stream/getStream.md), [Прогресс студента](../../open-school/stream/getStudentProgress.md), [Люди по списку uuid](../../open-school/user/getUsersByIds.md) (внешний модуль)
- ← Включает: [Итог студента](setStudentOutcome.md)
- ← Ведёт на экран: [🎯 Итог](../learning/studyProgress.md#result), [🏁 Поставить итог](index.md#outcomeDueTask/outcome), [🎯 Итог](../streams/studentCard.md#result)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 4 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="advanced"></a>✅ Пройден `openSchoolUi/mentoring/studentOutcome/advanced` | Итог «пройден»; нужны права на поток и учащийся или завершённый студент. Студент получает сообщение; после — назад, откуда пришли, с заметкой; итоги подряд — карточка следующего студента. | hint: Студент прошёл модуль; confirm: Поставить итог «Пройден»?; confirmDescription: Студент получит сообщение об итоге. | → Вызывает UC: [Указать исход студента](../../open-school/stream/completeStudent.md)<br>→ Ведёт на экран: [🎓 Карточка студента](../streams/studentCard.md) |
| <a id="notAdvanced"></a>🟡 Пройден, но не освоен `openSchoolUi/mentoring/studentOutcome/notAdvanced` | Итог «пройден, но не освоен»; те же условия, что у «Пройден». Студент получает сообщение; после — назад, откуда пришли, с заметкой; итоги подряд — карточка следующего студента. | hint: Студент прошёл модуль, но не освоил его; confirm: Поставить итог «Пройден, но не освоен»?; confirmDescription: Студент получит сообщение об итоге. | → Вызывает UC: [Указать исход студента](../../open-school/stream/completeStudent.md)<br>→ Ведёт на экран: [🎓 Карточка студента](../streams/studentCard.md) |
| <a id="toStudent"></a>⬅️ К студенту `openSchoolUi/mentoring/studentOutcome/toStudent` | Возврат к карточке студента того входа, откуда пришли: «по потоку» или «по человеку». | hint: Вернуться к студенту | → Ведёт на экран: [🎓 Карточка студента](../streams/studentCard.md) |
| <a id="unfinished"></a>❌ Не пройден `openSchoolUi/mentoring/studentOutcome/unfinished` | Итог «не пройден»; те же условия, что у «Пройден». Студент получает сообщение; после — назад, откуда пришли, с заметкой; итоги подряд — карточка следующего студента. | hint: Студент не прошёл модуль; confirm: Поставить итог «Не пройден»?; confirmDescription: Студент получит сообщение об итоге. | → Вызывает UC: [Указать исход студента](../../open-school/stream/completeStudent.md)<br>→ Ведёт на экран: [🎓 Карточка студента](../streams/studentCard.md) |

## Свойства

- `hint`: Поставь итог по модулю
- `examples`: studying, completed, enrolled, left, stopped, leftUnknown, noName, viewer

### `params`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamId` | string (uuid) | да | Идентификатор потока записи |
| `studentId` | string (uuid) | да | Идентификатор записи студента |
| `nextStudentId` | string (uuid) | нет | Идентификатор записи следующего студента карточки; после итога открывается он (итоги подряд) |
| `userId` | string (uuid) | нет | Идентификатор человека — пришли из карточки «по человеку»: возврат в неё; нет — в карточку «по потоку» |

Незнакомые поля — отказ.

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamTitle` | string | да | Название потока |
| `studentName` | string | нет | Имя студента; нет — профиль не найден |
| `state` | "enrolled" \| "studying" \| "completed" \| "left" | да | Положение записи: зачислен и не начал, учится, итог поставлен, ушёл |
| `left` | "self" \| "stopped" | нет | Как ушёл ушедший: self — покинул учёбу сам, stopped — перестал учиться; нет — прежняя запись без признака |
| `current` | "advanced" \| "not_advanced" \| "unfinished" | нет | Поставленный итог; есть, когда запись завершена |
| `canManage` | boolean | да | Человек управляет потоком: ментор потока или модератор |

### `exits`

```json
[{"name":"set","label":"✅ Итог поставлен: {name} — модуль {words}.","description":"Студент получит сообщение.","data":{"type":"object","properties":{"name":{"type":"string","description":"Имя студента; профиля нет — «Студент»"},"words":{"type":"string","description":"Итог словами: «пройден», «пройден, но не освоен», «не пройден»"}},"required":["name","words"],"$schema":"http://json-schema.org/draft-07/schema#"}},{"name":"changed","label":"✅ Итог изменён: {name} — модуль {words}.","description":"Студент получит сообщение.","data":{"type":"object","properties":{"name":{"type":"string","description":"Имя студента; профиля нет — «Студент»"},"words":{"type":"string","description":"Итог словами: «пройден», «пройден, но не освоен», «не пройден»"}},"required":["name","words"],"$schema":"http://json-schema.org/draft-07/schema#"}}]
```
