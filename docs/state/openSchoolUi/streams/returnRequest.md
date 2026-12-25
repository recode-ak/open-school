<!-- dmg-core docs gen — не править -->

# ↩️ Просьба вернуться

Вид: Экран (`screen`) · id: `openSchoolUi/streams/returnRequest`

Просьба ушедшего вернуться в идущий поток: кто, как и когда ушёл, прошлый отказ, прогресс, сколько ждёт; «Принять» с подтверждением, «Отклонить» с обязательной причиной и «Профиль»; решённая просьба показывает итог. Отказ чтения человека — экран без него.

Код: `platform/ui/src/streams/decide-return-request/return-request.screen.ts`, `frontend/streams/logic/src/decide-return-request/return-request.scode.ts`, `frontend/streams/chat/src/decide-return-request/return-request.view.ts`

## Связи

- → Перехватывает ошибку: [Нельзя вернуть студента: вернуть можно только того, кто покинул учёбу или перестал учиться](../../open-school/stream/errors.md#student/STUDENT_NOT_ABANDONED), [Студент не найден](../../open-school/stream/errors.md#student/STUDENT_NOT_FOUND), [Вернуть студента можно, пока поток идёт](../../open-school/stream/errors.md#student/STUDENT_RETURN_CLOSED), [Просьба уже рассмотрена](../../open-school/stream/errors.md#student/STUDENT_RETURN_NOT_PENDING)
- → Читает UC: [Поток](../../open-school/stream/getStream.md), [Прогресс студента](../../open-school/stream/getStudentProgress.md), [Заявки в поток](../../open-school/stream/listEnrollmentRequests.md), [Люди по списку uuid](../../open-school/user/getUsersByIds.md) (внешний модуль)
- ← Включает: [Просьба вернуться](decideReturnRequest.md)
- ← Ведёт на экран: [Открыть заявку](enrollmentRequests.md#open)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 3 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="approve"></a>✅ Принять `openSchoolUi/streams/returnRequest/approve` | Возвращает человека в поток (`reinstateStudent`): продолжит с того же шага, ему уходит сообщение; после решения — список заявок. | hint: Студент снова учится с прежним прогрессом и получит сообщение; confirm: Принять просьбу?; confirmDescription: Студент получит сообщение и продолжит с того же шага, прогресс сохранён. | → Вызывает UC: [Вернуть студента в поток](../../open-school/stream/reinstateStudent.md)<br>→ Ведёт на экран: [📨 Заявки](enrollmentRequests.md) |
| <a id="decline"></a>❌ Отклонить `openSchoolUi/streams/returnRequest/decline` | Отклоняет просьбу с причиной, которую увидит человек; попроситься снова он может. Подтверждение — ввод причины. После решения — список заявок. | hint: Отказать — укажи причину, студент получит сообщение; input: { reason: string } | → Вызывает UC: [Отклонить просьбу вернуться](../../open-school/stream/declineReturnRequest.md)<br>→ Ведёт на экран: [📨 Заявки](enrollmentRequests.md) |
| <a id="profile"></a>👤 Профиль `openSchoolUi/streams/returnRequest/profile` | Профиль попросившегося: имя, достижения, связь с ним; видна, пока просьба ждёт и профиль прочитан. | hint: Посмотреть профиль | → Ведёт на экран: [👤 Профиль](../profile/profile.md) |

## Свойства

- `hint`: Реши, вернуть ли человека в поток
- `primary`: approve
- `examples`: pending, again, bare, decided

### `params`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamId` | string (uuid) | да | Идентификатор потока |
| `studentId` | string (uuid) | да | Идентификатор записи ушедшего |

Незнакомые поля — отказ.

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamTitle` | string | да | Название потока |
| `person` | object (поля — в Def, отпечаток 5e21) | нет | Попросившийся; профиль не найден или просьба решена — нет |
| `left` | object (поля — в Def, отпечаток 7927) | нет | Как и когда ушёл; просьба решена — нет |
| `lastDecline` | object (поля — в Def, отпечаток 47d0) | нет | Прошлый отказ по просьбе (О-2); не было — нет |
| `progress` | object (поля — в Def, отпечаток 4c61) | нет | Прогресс по модулю; не прочитан — поля нет |
| `waiting` | object (поля — в Def, отпечаток e88c) | нет | Сколько ждёт просьба; решена — нет |
| `pending` | boolean | да | Просьба ждёт решения; решена или адрес чужой — нет |
