<!-- dmg-core docs gen — не править -->

# 📝 Анкета

Вид: Экран (`screen`) · id: `openSchoolUi/streams/requestQuestionnaire`

Ответы подавшего заявку на анкету курса по вопросам: курс, имя, когда заполнена; не заполнял — строка об этом; заявку решили или чужая — одна фраза о правиле. Только чтение.

Код: `platform/ui/src/streams/view-request-questionnaire/request-questionnaire.screen.ts`, `frontend/streams/logic/src/view-request-questionnaire/request-questionnaire.scode.ts`, `frontend/streams/chat/src/view-request-questionnaire/request-questionnaire.view.ts`

## Связи

- → Читает UC: [Курс](../../open-school/course/getCourse.md), [Люди по списку uuid](../../open-school/user/getUsersByIds.md) (внешний модуль), [Анкета подавшего заявку](../../open-school/wish/getRequestQuestionnaire.md)
- ← Включает: [Анкета подавшего заявку](viewRequestQuestionnaire.md)
- ← Ведёт на экран: [📝 Анкета](index.md#enrollmentRequestTask/questionnaire)

## Свойства

- `hint`: Прочитай ответы анкеты, прежде чем решать заявку
- `examples`: shown, long, none, closed

### `params`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `studentId` | string (uuid) | да | Идентификатор записи-заявки |

Незнакомые поля — отказ.

### `data`

Вариант 1:

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `state` | "shown" | да | Анкета есть |
| `name` | string | да | Имя подавшего; профиля нет — «Студент» |
| `courseTitle` | string | нет | Название курса анкеты; не прочитано — нет |
| `completedAt` | integer | да | Время завершения анкеты |
| `answers` | object[] (поля — в Def, отпечаток 6998) | да | Ответы по вопросам в порядке анкеты |

Вариант 2:

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `state` | "none" | да | Подавший анкету курса не заполнял |
| `name` | string | да | Имя подавшего; профиля нет — «Студент» |

Вариант 3:

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `state` | "closed" | да | Отказ права: не ментор потока или заявка решена |
