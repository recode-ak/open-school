<!-- dmg-core docs gen — не править -->

# Приглашение на поток

Вид: Экран (`screen`) · id: `openSchoolUi/courses/streamInvite`

Поток, на который открыт набор для желающего: цель, старт, ментор, запись и отмена желания. Отказ чтения ника — экран как без ника у ментора.

Код: `platform/ui/src/courses/answer-invite/stream-invite.screen.ts`, `frontend/courses/logic/src/answer-invite/stream-invite.scode.ts`, `frontend/courses/chat/src/answer-invite/stream-invite.view.ts`

## Связи

- → Читает UC: [Курс](../../open-school/course/getCourse.md), [Модуль](../../open-school/course/getModule.md), [Поток](../../open-school/stream/getStream.md), [Ники Telegram пользователей](../../open-school/user/getTelegramNicks.md), [Пользователи по списку UUID](../../open-school/user/getUsersByIds.md), [Мои желания](../../open-school/wish/listUserWishes.md)
- ← Включает: [Приглашение на поток](answerInvite.md)
- ← Ведёт на экран: [Открылся набор](wishInvited.md)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 4 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="cancelWish"></a>🗑️ Отменить желание `openSchoolUi/courses/streamInvite/cancelWish` | Открывает экран желания цели, где желание отменяется; доступно при активном желании. | hint: Передумал — желание снимается на экране желания | → Ведёт на экран: [Желание пройти курс](courseWish.md), [Желание пройти модуль](moduleWish.md) |
| <a id="community"></a>👥 Группа сообщества `openSchoolUi/courses/streamInvite/community` | Ссылка на группу сообщества школы: связь с ментором без ника в Telegram; у ментора с ником кнопки нет. | link: mentor.communityUrl |  |
| <a id="enroll"></a>📝 Записаться `openSchoolUi/courses/streamInvite/enroll` | Открывает экран записи на поток; доступно, пока поток в наборе или идёт. | hint: Запишись на поток, пока набор открыт | → Ведёт на экран: [📝 Запись на поток](../streams/streamEnroll.md) |
| <a id="mainMenu"></a>↩️ Главное меню `openSchoolUi/courses/streamInvite/mainMenu` | Возврат в главное меню. | hint: Вернуться в главное меню |  |

## Свойства

- `hint`: Открылся набор на поток — запишись или отмени желание
- `examples`: course, module, temporary, noMentor, running, closed

### `params`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamId` | string (uuid) | да | Поток |
| `kind` | "course" \| "module" | да | Вид цели желания — курс или модуль |
| `targetId` | string (uuid) | да | Курс или модуль цели желания |

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `kind` | "course" \| "module" | да | Вид цели желания — курс или модуль |
| `title` | string | да | Название курса или модуля цели |
| `stream` | string | да | Название потока |
| `start` | integer | да | Старт потока, момент в миллисекундах |
| `requiresEnrollmentKey` | boolean | да | Для записи нужен ключ набора, его выдаёт ментор |
| `isEnrolling` | boolean | да | Поток в наборе — запись открыта сразу |
| `acceptsEntry` | boolean | да | Поток в наборе или идёт — вход открыт; в идущем вход заявкой, решает ментор |
| `mentor` | object (поля — в Def) | нет | Ментор потока; нет — профиля нет |
| `canCancel` | boolean | да | Активное желание можно отменить |

### `exits`

```json
[{"name":"mainMenu","label":"В главное меню","description":"Открываю главное меню."}]
```
