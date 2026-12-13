<!-- dmg-core docs gen — не править -->

# 🛑 Кандидат на снятие

Вид: Экран (`screen`) · id: `openSchoolUi/streams/removeCandidate`

Студент без активности: название потока, имя и свежие дни из чтений, действие «Снять с учёбы» с подтверждением при правах и учащемся студенте, возврат к карточке потока.

Код: `platform/ui/src/streams/manage-stream/remove-candidate.screen.ts`, `frontend/streams/logic/src/manage-stream/remove-candidate.scode.ts`, `frontend/streams/chat/src/manage-stream/remove-candidate.view.ts`

## Связи

- → Перехватывает ошибку: [Нельзя снять студента с учёбы: он уже не учится.](../../open-school/stream/errors.md#student/STUDENT_NOT_STUDYING)
- → Читает UC: [Поток](../../open-school/stream/getStream.md), [Дни без активности студента](../../open-school/stream/getStudentInactivity.md), [Пользователи по списку UUID](../../open-school/user/getUsersByIds.md)
- ← Включает: [Управление потоком](manageStream.md)
- ← Ведёт на экран: [Кандидат на снятие](candidateNotice.md)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 2 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="markAbandoned"></a>⚠️ Снять с учёбы `openSchoolUi/streams/removeCandidate/markAbandoned` | Снимает студента с учёбы за бездействие: причина снятия `inactivity`, студент получает уведомление; после снятия — карточка потока. | hint: Снять студента с учёбы за бездействие; confirm: Снять студента с учёбы за бездействие?; confirmDescription: Студент будет исключён из группы студентов и получит уведомление. | → Вызывает UC: [Снять студента с учёбы](../../open-school/stream/markAbandoned.md)<br>→ Ведёт на экран: [Карточка потока](streamCard.md) |
| <a id="toStream"></a>К потоку `openSchoolUi/streams/removeCandidate/toStream` | Возврат к карточке потока — для входа по ссылке, когда студента не снимают. | hint: Вернуться к карточке потока | → Ведёт на экран: [Карточка потока](streamCard.md) |

## Свойства

- `hint`: Посмотри, сколько студент не занимается, и реши, снимать ли его
- `primary`: markAbandoned
- `examples`: candidate, viewer, alreadyGone, noName, long

### `params`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamId` | string (uuid) | да | Идентификатор потока |
| `studentId` | string (uuid) | да | Идентификатор записи студента |

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamTitle` | string | да | Название потока |
| `studentName` | string | нет | Имя студента; профиль не найден — поля нет |
| `days` | integer | да | Полных дней без активности студента |
| `inProgress` | boolean | да | Студент учится сейчас — снимать есть кого |
| `canManage` | boolean | да | Человек управляет потоком: ментор или администратор |
