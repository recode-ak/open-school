<!-- dmg-core docs gen — не править -->

# 📨 Заявка в поток

Вид: Экран (`screen`) · id: `openSchoolUi/streams/enrollmentRequest`

Заявка человека в идущий поток: название потока, имя подавшего с ником-ссылкой (без ника — только имя), момент подачи и действия «Принять» с подтверждением, «Отклонить» с обязательной причиной и «Профиль» подавшего; решённая заявка показывает итог. Отказ чтения ника — экран как без ника.

Код: `platform/ui/src/streams/decide-enrollment-request/enrollment-request.screen.ts`, `frontend/streams/logic/src/decide-enrollment-request/enrollment-request.scode.ts`, `frontend/streams/chat/src/decide-enrollment-request/enrollment-request.view.ts`

## Связи

- → Перехватывает ошибку: [Студент не найден](../../open-school/stream/errors.md#student/STUDENT_NOT_FOUND), [Заявка уже рассмотрена](../../open-school/stream/errors.md#student/STUDENT_REQUEST_NOT_PENDING)
- → Читает UC: [Поток](../../open-school/stream/getStream.md), [Заявки в поток](../../open-school/stream/listEnrollmentRequests.md), [Ники Telegram пользователей](../../open-school/user/getTelegramNicks.md), [Пользователи по списку UUID](../../open-school/user/getUsersByIds.md)
- ← Включает: [Заявка в поток](decideEnrollmentRequest.md)
- ← Ведёт на экран: [Открыть заявку](enrollmentRequests.md#open)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 3 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="approve"></a>✅ Принять `openSchoolUi/streams/enrollmentRequest/approve` | Принимает заявку: человек начинает учиться в потоке с первого шага, ему уходит сообщение; после решения — список заявок. | hint: Пустить человека в поток — он получит сообщение; confirm: Принять заявку?; confirmDescription: Студент получит сообщение и начнёт учиться в потоке с первого шага. | → Вызывает UC: [Принять заявку в поток](../../open-school/stream/approveEnrollmentRequest.md)<br>→ Ведёт на экран: [📨 Заявки](enrollmentRequests.md) |
| <a id="decline"></a>❌ Отклонить `openSchoolUi/streams/enrollmentRequest/decline` | Отклоняет заявку с причиной, которую увидит заявитель; он может подать заявку снова. Без отдельного подтверждения: подтверждением служит ввод причины. После решения — список заявок. | hint: Отказать — укажи причину, студент получит сообщение; input: { reason: string } | → Вызывает UC: [Отклонить заявку в поток](../../open-school/stream/declineEnrollmentRequest.md)<br>→ Ведёт на экран: [📨 Заявки](enrollmentRequests.md) |
| <a id="profile"></a>👤 Профиль `openSchoolUi/streams/enrollmentRequest/profile` | Профиль подавшего заявку: имя, достижения, связь с ним; видна, пока заявка ждёт решения и профиль прочитан. | hint: Посмотреть профиль | → Ведёт на экран: [👤 Профиль](../profile/profile.md) |

## Свойства

- `hint`: Реши, принять ли заявку в идущий поток
- `primary`: approve
- `examples`: pending, noNick, temporary, noProfile, decided, long

### `params`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamId` | string (uuid) | да | Идентификатор потока |
| `studentId` | string (uuid) | да | Идентификатор записи-заявки |

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamTitle` | string | да | Название потока |
| `applicant` | object (поля — в Def) | нет | Подавший заявку; профиль не найден или заявка решена — нет |
| `requestedAt` | integer | нет | Время подачи заявки |
| `pending` | boolean | да | Заявка ждёт решения; решена или адрес чужой — нет |
| `decisionLabel` | string | нет | Строка итога решённой заявки; ждёт решения — поля нет |
