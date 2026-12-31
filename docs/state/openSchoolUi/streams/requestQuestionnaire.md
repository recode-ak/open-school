<!-- dmg-core docs gen — не править -->

# 📝 Анкета

Вид: Экран (`screen`) · id: `openSchoolUi/streams/requestQuestionnaire`

Ответы подавшего заявку на анкету курса по вопросам: курс, имя, когда заполнена; ответы стёр или не заполнял — строка об этом; читать нельзя — кому она видна. Только чтение.

Код: `platform/ui/src/streams/view-request-questionnaire/request-questionnaire.screen.ts`, `frontend/streams/logic/src/view-request-questionnaire/request-questionnaire.scode.ts`, `frontend/streams/chat/src/view-request-questionnaire/request-questionnaire.view.ts`

## Связи

- → Читает UC: [Курс](../../open-school/course/getCourse.md), [Люди по списку uuid](../../open-school/user/getUsersByIds.md) (внешний модуль), [Анкета подавшего заявку](../../open-school/wish/getRequestQuestionnaire.md)
- ← Включает: [Анкета подавшего заявку](viewRequestQuestionnaire.md)
- ← Ведёт на экран: [📝 Анкета](index.md#enrollmentRequestTask/questionnaire)

## Свойства

- `hint`: Прочитай ответы анкеты, прежде чем решать заявку
- `examples`: shown, long, erased, none, closed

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
| `answers` | object[] (поля — в Def, отпечаток 7a61) | да | Ответы по вопросам в порядке анкеты |

Вариант 2:

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `state` | "erased" | да | Анкету заполнил, а ответы стёр |
| `name` | string | да | Имя подавшего; профиля нет — «Студент» |
| `courseTitle` | string | нет | Название курса анкеты; не прочитано — нет |
| `erasedAt` | integer | да | Время стирания ответов |

Вариант 3:

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `state` | "none" | да | Подавший анкету курса не заполнял |
| `name` | string | да | Имя подавшего; профиля нет — «Студент» |

Вариант 4:

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `state` | "closed" | да | Читать нельзя: заявку решили или она чужая |
