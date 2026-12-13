<!-- dmg-core docs gen — не править -->

# Заявка в группу студентов

Вид: Экран (`screen`) · id: `openSchoolUi/streams/groupRequest`

Заявка человека без основания войти в группу студентов: имя с ником-ссылкой (без ника — только имя), момент подачи, причина и действия «Принять», «Отклонить» (шаг необязательного слова организатора вместо подтверждения) и «Профиль» подавшего; строка о закрытом личном чате, если бот не сможет написать подавшему; решённая заявка показывает итог.

Код: `platform/ui/src/streams/decide-group-join/group-request.screen.ts`, `frontend/streams/logic/src/decide-group-join/group-request.scode.ts`, `frontend/streams/chat/src/decide-group-join/group-request.view.ts`

## Связи

- → Перехватывает ошибку: [Участник группы не найден](../../open-school/stream/errors.md#group-participant/GROUP_PARTICIPANT_NOT_FOUND), [Заявка уже решена](../../open-school/stream/errors.md#group-participant/GROUP_PARTICIPANT_REQUEST_NOT_PENDING)
- → Читает UC: [Заявка на вход в группу](../../open-school/stream/getGroupJoinRequest.md), [Пользователи по списку UUID](../../open-school/user/getUsersByIds.md)
- ← Включает: [Заявка в группу студентов](decideGroupJoin.md)
- ← Ведёт на экран: [Заявка в группу студентов](groupJoinRequest.md), [Заявка в группу ждёт 3 дня](groupJoinRequestLingeringReminder.md)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 3 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="approve"></a>✅ Принять `openSchoolUi/streams/groupRequest/approve` | Принимает заявку: человека пускают в группу студентов, он остаётся в ней по решению организатора. | hint: Пустить в группу студентов школы | → Вызывает UC: [Одобрить заявку на вход в группу](../../open-school/stream/approveJoinRequest.md) |
| <a id="decline"></a>❌ Отклонить `openSchoolUi/streams/groupRequest/decline` | Отклоняет заявку: человека в группу не пускают, бот пишет ему причину и слово организатора, если оно есть; подтверждение — шаг слова, кнопка «Отклонить без слова» пропускает слово и отклоняет. | hint: Отказать — бот напишет ему причину; input: { note: string } | → Вызывает UC: [Отклонить заявку на вход в группу](../../open-school/stream/declineJoinRequest.md) |
| <a id="profile"></a>👤 Профиль `openSchoolUi/streams/groupRequest/profile` | Профиль подавшего заявку: имя, достижения, связь с ним; видна, когда профиль прочитан. | hint: Посмотреть профиль | → Ведёт на экран: [👤 Профиль](../profile/profile.md) |

## Свойства

- `hint`: Реши, пускать ли человека в группу студентов
- `primary`: approve
- `examples`: pending, noNick, temporary, noProfile, approved, declined, closed, closedNoNick, long

### `params`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `participantId` | string (uuid) | да | Идентификатор участника группы |

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `applicant` | object (поля — в Def) | нет | Подавший заявку; профиль не найден — поля нет |
| `requestedAt` | integer | да | Время подачи заявки |
| `status` | "pending" \| "approved" \| "declined" | да | статуса заявки на вход в группу |
| `decisionLabel` | string | нет | Строка итога решённой заявки; ждёт решения — поля нет |
| `directClosed` | boolean | да | Личный чат подавшего с ботом закрыт — бот не сможет ему написать |
