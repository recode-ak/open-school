<!-- dmg-core docs gen — не править -->

# Возврат в поток

Вид: Уведомление (`notification`) · id: `openSchoolUi/streams/studentReinstated`

Студенту сообщают, что ментор вернул его в идущий поток: название потока (не прочиталось — текст без него) и сохранённый прогресс «пройдено N из M шагов» (если прогресс не прочитан — без него); кнопка «Войти в группу» (если школа задала ссылку); ссылка «🎓 Продолжить учёбу» на «Моя учёба» с записью этого потока; у каждой кнопки — строка, что за ней.

Код: `platform/ui/src/streams/reinstate-student/student-reinstated.notification.ts`, `frontend/streams/logic/src/reinstate-student/student-reinstated.ncode.ts`, `frontend/streams/chat/src/reinstate-student/student-reinstated.view.ts`

## Получатели

из payload события, поля `userId`

## Связи

- → Ведёт на экран: [🎓 Моя учёба](../learning/studyHub.md)
- → Уведомляется событием: [Студент возвращён в поток](../../open-school/stream/events.md#student/reinstated)
- → Читает UC: [Ссылка в группу студентов](../../open-school/stream/getGroupInvite.md), [Поток](../../open-school/stream/getStream.md), [Прогресс студента](../../open-school/stream/getStudentProgress.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)

## Состав

| Вид | Узлов |
|---|---|
| Действие уведомления | 1 |

## Действие уведомления

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="joinGroup"></a>👥 Войти в группу `openSchoolUi/streams/studentReinstated/joinGroup` | Ссылка школы в группу студентов с заявкой; адреса нет — кнопки нет. | link: inviteUrl |  |

## Свойства

- `examples`: reinstated, onRequest, noLink, noProgress, long, markdown, noTitle

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `onRequest` | boolean | нет | Ментор принял просьбу человека вернуться — «ментор принял твою просьбу»; нет — «ментор вернул тебя» |
| `streamTitle` | string | нет | Название потока |
| `progress` | object (поля — в Def, отпечаток 04ec) | нет | Сохранённый прогресс по модулю; нет — не прочитан |
| `inviteUrl` | string | нет | Ссылка школы в группу студентов с заявкой; домен её не отдал — поля нет |

### `linkLabels`

```json
{"openSchoolUi/learning/studyHub":"🎓 Продолжить учёбу"}
```
