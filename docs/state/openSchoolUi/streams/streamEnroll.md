<!-- dmg-core docs gen — не править -->

# 📝 Запись на поток

Вид: Экран (`screen`) · id: `openSchoolUi/streams/streamEnroll`

Запись на поток: название и состояние набора из `GetStreamUcDef`, своя запись в потоке из `GetStudentInStreamUcDef`, кодовое слово полем и переход к подтверждению записи или заявки. Отказ чтения ника ментора — экран как без ника.

Код: `platform/ui/src/streams/enroll-in-stream/stream-enroll.screen.ts`, `frontend/streams/logic/src/enroll-in-stream/stream-enroll.scode.ts`, `frontend/streams/chat/src/enroll-in-stream/stream-enroll.view.ts`

## Связи

- → Перехватывает ошибку: [Слишком много неверных слов](../../open-school/stream/errors.md#student/STUDENT_TOO_MANY_ATTEMPTS) (field: enrollmentKey)
- → Читает UC: [Попытки записаться на поток](../../open-school/stream/getEnrollmentAttempts.md), [Поток](../../open-school/stream/getStream.md), [Запись студента в потоке](../../open-school/stream/getStudentInStream.md), [Ники Telegram пользователей](../../open-school/user/getTelegramNicks.md), [Пользователи по списку UUID](../../open-school/user/getUsersByIds.md)
- ← Включает: [Запись на поток](enrollInStream.md)
- ← Ведёт на экран: [📝 Записаться](../courses/streamInvite.md#enroll), [📝 Записаться](streamCard.md#enroll)
- ← Ведёт на экран: [Заявка отклонена](enrollmentDeclined.md)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 4 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="community"></a>👥 Группа сообщества `openSchoolUi/streams/streamEnroll/community` | Ссылка на группу сообщества школы: связь с ментором без ника в Telegram; у ментора с ником кнопки нет. | link: mentor.communityUrl |  |
| <a id="enterKey"></a>🔑 Ввести слово `openSchoolUi/streams/streamEnroll/enterKey` | Зачисляет на поток с кодовым словом (в идущем потоке подаёт заявку); ответ поля уходит входом `enrollStudent`. | hint: Отправь слово сообщением — как его выдал ментор; input: { enrollmentKey: string } | → Вызывает UC: [Записаться на поток](../../open-school/stream/enrollStudent.md)<br>→ Ведёт на экран: [✅ Запись прошла](streamEnrolled.md) |
| <a id="join"></a>📝 Записаться `openSchoolUi/streams/streamEnroll/join` | Зачисляет на поток без кодового слова (в идущем потоке подаёт заявку). | hint: Записаться на этот поток | → Вызывает UC: [Записаться на поток](../../open-school/stream/enrollStudent.md)<br>→ Ведёт на экран: [✅ Запись прошла](streamEnrolled.md) |
| <a id="toStream"></a>📋 К потоку `openSchoolUi/streams/streamEnroll/toStream` | Возврат в карточку потока — для входа по ссылке, когда пути назад нет; ушедшему из идущего потока — путь к просьбе вернуться. | hint: Вернуться к карточке потока | → Ведёт на экран: [Карточка потока](streamCard.md) |

## Свойства

- `hint`: Записаться на поток: слово от ментора — сообщением
- `primary`: enterKey
- `examples`: openKey, openJoin, withMentor, withMentorNoNick, temporary, wrongOnce, wrongTwice, exhausted, runningKey, runningJoin, requested, declined, declinedLong, declinedMarkdown, left, finished, closed, liveEnrollment, enrolledHere

### `params`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamId` | string (uuid) | да | Идентификатор потока |

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `title` | string | да | Название потока |
| `requiresEnrollmentKey` | boolean | да | Запись по кодовому слову: вместо кнопки «Записаться» — поле ввода |
| `isEnrolling` | boolean | да | Поток в наборе — запись сразу |
| `acceptsEntry` | boolean | да | Поток в наборе или идёт — вход открыт |
| `entryByRequest` | boolean | да | Поток идёт: вход заявкой, решает ментор |
| `enrolledHere` | boolean | да | Живая запись — в этом потоке: человек уже записан, запись скрыта |
| `canApply` | boolean | да | Своя запись в этом потоке не мешает записаться или подать заявку: записи нет, заявка отклонена или ушёл из потока в наборе |
| `ownCategory` | "in_progress" \| "completed" \| "abandoned" \| "requested" \| "declined" | нет | Исход своей записи в этом потоке; нет — записи в потоке не было |
| `blockReason` | string | нет | Причина, по которой записаться нельзя: вход закрыт, выбыл, завершил; нет — записаться можно или у экрана своя строка (заявка, отклонение, уже записан) |
| `declineReason` | string | нет | Причина, по которой ментор отклонил прошлую заявку |
| `mentor` | object (поля — в Def) | нет | Ментор потока для вопросов по записи; нет — профиль не прочитан или смотрит управляющий; без ника вопросы ведут в сообщество |
| `attemptsLeft` | integer | да | оставшихся попыток слова |
| `failedInSeries` | boolean | да | В текущей серии уже было неверное слово: остаток показываем, предел заранее — нет |
| `lockedUntil` | integer | нет | Время окончания блокировки записи |
