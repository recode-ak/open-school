<!-- dmg-core docs gen — не править -->

# Занятие закрыто по таймеру

Вид: Уведомление (`notification`) · id: `openSchoolUi/learning/sessionTimedOut`

Студенту сообщают, что занятие закрыто по бездействию, и сколько времени его можно вернуть.

Код: `platform/ui/src/learning/my-study/session-timed-out.notification.ts`, `frontend/learning/logic/src/my-study/session-timed-out.ncode.ts`, `frontend/learning/chat/src/my-study/session-timed-out.view.ts`

## Получатели

из payload события, поля `userId`

## Связи

- → Ведёт на экран: [🎓 Моя учёба](studyHub.md)
- → Уведомляется событием: [Занятие закрыто по таймеру](../../open-school/stream/events.md#student/sessionTimedOut)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)

## Состав

| Вид | Узлов |
|---|---|
| Действие уведомления | 1 |

## Действие уведомления

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="return"></a>↩️ Я занимался — вернуть `openSchoolUi/learning/sessionTimedOut/return` | Студент возвращает занятие, закрытое по таймеру, пока не прошёл срок возврата. | reply: ↩️ Занятие возвращено: перерыв засчитан. Таймер начался заново. | → Перехватывает ошибку: [Возвращать нечего: занятие не было закрыто по таймеру.](../../open-school/stream/errors.md#student/STUDENT_NOTHING_TO_RETURN), [Вернуть занятие уже нельзя: прошло больше 3 часов. Начни новое — «🎓 Моя учёба».](../../open-school/stream/errors.md#student/STUDENT_RETURN_EXPIRED), [Ты уже начал новое занятие — прошлое вернуть нельзя.](../../open-school/stream/errors.md#student/STUDENT_SESSION_SUPERSEDED), [Учёба в этом потоке уже закончена — шаг отметить нельзя.](../../open-school/stream/errors.md#student/STUDENT_STUDY_CLOSED)<br>→ Вызывает UC: [Вернуть занятие](../../open-school/stream/returnSession.md) |

## Свойства

- `examples`: default

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `durationMinutes` | integer | да | Полных минут занятия |
| `steps` | integer | да | Шагов, отмеченных студентом в занятии |
| `idleMinutes` | integer | да | Минут без действий до автозакрытия |
| `returnMinutes` | integer | да | Минут после автозакрытия, в течение которых занятие можно вернуть |

### `notes`

```json
[{"name":"pauseEnded","label":"⏸ Пауза закончилась — с возвращением.","description":"Возврат занятия кончил паузу: заметка после ответа действия."}]
```
