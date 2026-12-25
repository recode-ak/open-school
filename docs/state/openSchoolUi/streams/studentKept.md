<!-- dmg-core docs gen — не править -->

# Ментор знает о простое

Вид: Уведомление (`notification`) · id: `openSchoolUi/streams/studentKept`

Студенту сообщают, что ментор знает, что учёба стоит, и может написать (название потока — не прочиталось, без него); строка «📅» — даты предупреждения и записи «перестал учиться», если учёба так и будет стоять; пока пауза осталась в потоке — «можно взять паузу» и остаток. Ссылки — «▶️ К учёбе» (шаг занятия текущего шага, без него — «Моя учёба») и «⏸ Пауза» (экран срока паузы, пока она осталась).

Код: `platform/ui/src/streams/keep-student/student-kept.notification.ts`, `frontend/streams/logic/src/keep-student/student-kept.ncode.ts`, `frontend/streams/chat/src/keep-student/student-kept.view.ts`

## Получатели

из payload события, поля `userId`

## Связи

- → Ведёт на экран: [⏸ Пауза](../learning/pauseTerm.md), [🎓 Моя учёба](../learning/studyHub.md), [Шаг занятия](../learning/studyStep.md)
- → Уведомляется событием: [Ментор выбрал, когда напомнить](../../open-school/stream/events.md#student/mentorKept)
- → Читает UC: [Поток](../../open-school/stream/getStream.md), [Простой студента](../../open-school/stream/getStudentIdle.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)

## Свойства

- `examples`: withStep, afterWarning, noPauseLeft, toHub, long

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamTitle` | string | нет | Название потока |
| `next` | object (поля — в Def, отпечаток 4bb9) | нет | Адрес текущего шага — ссылка на шаг занятия; нет — ссылка на «Моя учёба» |
| `lapse` | object (поля — в Def, отпечаток 3415) | нет | Даты цепочки срока — строка «📅»; прогноза нет или простой не прочитан — строки нет |
| `pause` | object (поля — в Def, отпечаток cc96) | нет | Пауза в потоке осталась — строка о ней и ссылка «⏸ Пауза»; не осталось или простой не прочитан — ни строки, ни ссылки |

### `linkLabels`

```json
{"openSchoolUi/learning/studyStep":"▶️ К учёбе","openSchoolUi/learning/studyHub":"▶️ К учёбе","openSchoolUi/learning/pauseTerm":"⏸ Пауза"}
```
