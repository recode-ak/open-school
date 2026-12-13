<!-- dmg-core docs gen — не править -->

# Заявка принята

Вид: Уведомление (`notification`) · id: `openSchoolUi/streams/enrollmentApproved`

Студенту сообщают, что ментор принял его заявку в идущий поток: название потока (не прочиталось — текст без него); кнопка «Войти в группу» (если школа задала ссылку); ссылка «🎓 Начать учёбу» на «Моя учёба» с записью этого потока; у каждой кнопки — строка, что за ней.

Код: `platform/ui/src/streams/decide-enrollment-request/enrollment-approved.notification.ts`, `frontend/streams/logic/src/decide-enrollment-request/enrollment-approved.ncode.ts`, `frontend/streams/chat/src/decide-enrollment-request/enrollment-approved.view.ts`

## Получатели

из payload события, поля `userId`

## Связи

- → Ведёт на экран: [🎓 Моя учёба](../learning/studyHub.md)
- → Уведомляется событием: [Заявка в идущий поток принята](../../open-school/stream/events.md#student/requestApproved)
- → Читает UC: [Ссылка в группу студентов](../../open-school/stream/getGroupInvite.md), [Поток](../../open-school/stream/getStream.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)

## Состав

| Вид | Узлов |
|---|---|
| Действие уведомления | 1 |

## Действие уведомления

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="joinGroup"></a>👥 Войти в группу `openSchoolUi/streams/enrollmentApproved/joinGroup` | Ссылка школы в группу студентов с заявкой; адреса нет — кнопки нет. | link: inviteUrl |  |

## Свойства

- `examples`: approved, noLink, long, markdown, noTitle

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamTitle` | string | нет | Название потока |
| `inviteUrl` | string | нет | Ссылка школы в группу студентов с заявкой; домен её не отдал — поля нет |

### `linkLabels`

```json
{"openSchoolUi/learning/studyHub":"🎓 Начать учёбу"}
```
