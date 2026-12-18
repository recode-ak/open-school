<!-- dmg-core docs gen — не править -->

# Студент на паузе

Вид: Уведомление (`notification`) · id: `openSchoolUi/streams/pauseReported`

Ментору потока сообщают, что студент на паузе — по какой день, — или что сообщённый конец паузы сдвинулся («продлена» / «изменена», было → стало), или что он снова на паузе после прошлой в том же простое. Со 2-й паузы в потоке и со 2-го продления — совет связаться вместо «решать ничего не нужно». Когда придёт дело, если не вернётся; закрыто ли его дело «не занимается»; как сдвинулась обещанная запись «перестал учиться»; паузы в потоке. Даты и счёт из чтения — только пока пауза та же. Ссылка «👤 Профиль» студента.

Код: `platform/ui/src/streams/shared/pause-reported.notification.ts`, `frontend/streams/logic/src/shared/pause-reported.ncode.ts`, `frontend/streams/chat/src/shared/pause-reported.view.ts`

## Получатели

выход UC [Ментор потока](../../open-school/stream/listStreamMentors.md) (ребро `recipients`), вход: `streamId` ← payload `streamId`; поля выхода `mentorId`

## Связи

- → Ведёт на экран: [👤 Профиль](../profile/profile.md)
- → Уведомляется событием: [Ментору сообщено: студент на паузе](../../open-school/stream/events.md#student/pauseReported)
- → Читает UC: [Поток](../../open-school/stream/getStream.md), [Простой студента](../../open-school/stream/getStudentIdle.md), [Пользователи по списку UUID](../../open-school/user/getUsersByIds.md)
- → Получатели из UC: [Ментор потока](../../open-school/stream/listStreamMentors.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)

## Свойства

- `examples`: paused, extended, extendedAdvice, changed, secondPause, again, record, stale, long

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `studentName` | string | нет | Имя студента; профиль не найден — поля нет |
| `streamTitle` | string | нет | Название потока |
| `kind` | "paused" \| "again" \| "extended" \| "changed" | да | Первая строка: на паузе; снова на паузе после прошлой в этом простое; сообщённый конец сдвинут позже (продлена) или раньше (изменена) |
| `lastDay` | string | да | Последний день паузы — ГГГГ-ММ-ДД дня школы |
| `wasDay` | string | нет | Прежний день: сообщённый ментору конец (продлена, изменена) или последний день прошлой паузы (снова на паузе) — ГГГГ-ММ-ДД дня школы |
| `advice` | boolean | да | Совет связаться вместо «решать ничего не нужно»: 2-я пауза в потоке или 2-е продление |
| `caseDay` | string | нет | Когда придёт дело «не занимается», если учёба так и будет стоять — ГГГГ-ММ-ДД дня школы |
| `idleClosed` | true | нет | Дело «не занимается» ждало — пауза его закрыла |
| `record` | object (поля — в Def) | нет | Ментора предупреждали о записи «перестал учиться» — было → стало |
| `pauses` | object (поля — в Def) | нет | Строка «⏸ Паузы в потоке»: при сдвиге сообщённого конца и со 2-й паузы |

### `linkLabels`

```json
{"openSchoolUi/profile/profile":"👤 Профиль"}
```
