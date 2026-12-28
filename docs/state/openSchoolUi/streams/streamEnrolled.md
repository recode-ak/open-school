<!-- dmg-core docs gen — не править -->

# ✅ Запись прошла

Вид: Экран (`screen`) · id: `openSchoolUi/streams/streamEnrolled`

Подтверждение записи: название потока, дата начала и ссылка школы в группу студентов — для своей записи этого потока (`GetStudentInStreamUcDef`); у заявки — только название и «ждёт решения».

Код: `platform/ui/src/streams/enroll-in-stream/stream-enrolled.screen.ts`, `frontend/streams/logic/src/enroll-in-stream/stream-enrolled.scode.ts`, `frontend/streams/chat/src/enroll-in-stream/stream-enrolled.view.ts`

## Связи

- → Читает UC: [Ссылка в группу студентов](../../open-school/stream/getGroupInvite.md), [Поток](../../open-school/stream/getStream.md), [Запись студента в потоке](../../open-school/stream/getStudentInStream.md)
- ← Включает: [Запись на поток](enrollInStream.md)
- ← Ведёт на экран: [🔑 Ввести слово](streamEnroll.md#enterKey), [📝 Записаться](streamEnroll.md#join)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 4 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="joinGroup"></a>👥 Войти в группу `openSchoolUi/streams/streamEnrolled/joinGroup` | Ссылка школы в группу студентов с заявкой — у записи в учёбе; адреса нет (заявка в идущий поток) — кнопки нет. | link: enrolled.groupInviteUrl |  |
| <a id="mainMenu"></a>↩️ Главное меню `openSchoolUi/streams/streamEnrolled/mainMenu` | Возврат в главное меню. | hint: Вернуться в главное меню и выбрать другой раздел |  |
| <a id="toStream"></a>К потоку `openSchoolUi/streams/streamEnrolled/toStream` | Возврат в карточку потока — для входа по ссылке, когда пути назад нет. | hint: Вернуться к карточке потока | → Ведёт на экран: [Карточка потока](streamCard.md) |
| <a id="toStudy"></a>🎓 Моя учёба `openSchoolUi/streams/streamEnrolled/toStudy` | Хаб учёбы — только когда запись своя и учится или зачислена: уводит в учёбу кнопкой меню «🎓 Моя учёба». | hint: Открыть учёбу: первый шаг и программа модуля |  |

## Свойства

- `hint`: Запись прошла: когда начинается учёба и как войти в группу студентов
- `examples`: withGroup, withoutGroup, accepted, groupSilent, requested, notEnrolled

### `params`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamId` | string (uuid) | да | Идентификатор потока |

Незнакомые поля — отказ.

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `enrolled` | object \| object (поля — в Def, отпечаток 5b3a) | нет | Своя запись этого потока; нет — запись не найдена или недоступна |

### `exits`

```json
[{"name":"study","label":"В мою учёбу","description":"Открываю твою учёбу."},{"name":"mainMenu","label":"В главное меню","description":"Открываю главное меню."}]
```
