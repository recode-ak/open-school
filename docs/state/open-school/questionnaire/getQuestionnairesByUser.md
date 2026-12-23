<!-- dmg-core docs gen — не править -->

# Получить анкеты пользователя

Вид: UC (`useCase`) · id: `open-school/questionnaire/getQuestionnairesByUser` · открыт человеку

Возвращает анкеты респондента. Свой список читает сам пользователь, чужой — модератор. Необязательные фильтры: статус, вид, курс.

Код: `platform/domain/src/questionnaire/questionnaire/uc/get-questionnaires-by-user.uc.ts`, `backend/questionnaire/src/questionnaire/uc/get-questionnaires-by-user.uc.ts`

## Связи

- → Работает с агрегатом: [Анкета](questionnaire.md)
- ← Читает UC: [Желание пройти курс](../../openSchoolUi/courses/courseWish.md)

## Свойства

- `type`: query
- `callers`: user
- `policy`: `canListFor` — Свой список или модератор: `isSelf` — Свой список или `isModerator` — Модератор; отказ: «Нет доступа к списку анкет пользователя»

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `userId` | string (uuid) | да | Респондент |
| `status` | "invited" \| "in_progress" \| "completed" \| "abandoned" | нет | Только анкеты в этом статусе |
| `kind` | "standard" \| "likert" | нет | Только анкеты этого вида |
| `courseId` | string (uuid) | нет | Только анкеты этого курса (`ownerInfo.courseId`) |

### `output`

Массив:

Вариант 1:

| Поле | Тип | Обязательное | Описание | Метка |
|---|---|---|---|---|
| `uuid` | string (uuid) | да | Идентификатор сущности |  |
| `createdAt` | integer | да | Время создания |  |
| `updatedAt` | integer | да | Время изменения |  |
| `version` | integer | нет | Версия сущности (оптимистичная блокировка) |  |
| `respondentId` | string (uuid) | да | Идентификатор респондента |  |
| `status` | "invited" \| "in_progress" \| "completed" \| "abandoned" | да | Статус анкеты |  |
| `currentQuestionCode` | string \| null | да | Код текущего вопроса; null — вопроса нет (приглашение или завершение) |  |
| `answers` | object \| object[] | да | Полученные ответы | внутри: чувствительное |
| `ownerInfo` | object | да | Данные владельца анкеты; известный ключ — `courseId` (выборка анкет по курсу, курс дела «Завершить анкету», чтение ответов анкеты курса), прочее модуль не толкует и передаёт как есть |  |
| `awaitingClarification` | true | нет | Ждётся уточнение к выбранному варианту текущего вопроса; ключа нет — шага нет |  |
| `completedAt` | integer \| null | да | Когда анкета завершена; null — не завершена |  |
| `abandonReason` | "by_user" \| "timeout" | нет | Причина прерывания анкеты |  |
| `kind` | "standard" | да | Вид анкеты: обычная |  |
| `questionPool` | object (поля — в Def) | да | Пул вопросов обычной анкеты |  |

Служебные поля (нужны приложению, предмет не описывают):

| Поле | Тип | Обязательное | Описание | Метка |
|---|---|---|---|---|
| `continueInvitedAt` | integer | нет | Когда отправлено первое напоминание продолжить анкету (сутки простоя) |  |
| `continueReinvitedAt` | integer | нет | Когда отправлено второе напоминание продолжить анкету (неделя простоя) |  |

Вариант 2:

| Поле | Тип | Обязательное | Описание | Метка |
|---|---|---|---|---|
| `uuid` | string (uuid) | да | Идентификатор сущности |  |
| `createdAt` | integer | да | Время создания |  |
| `updatedAt` | integer | да | Время изменения |  |
| `version` | integer | нет | Версия сущности (оптимистичная блокировка) |  |
| `respondentId` | string (uuid) | да | Идентификатор респондента |  |
| `status` | "invited" \| "in_progress" \| "completed" \| "abandoned" | да | Статус анкеты |  |
| `currentQuestionCode` | string \| null | да | Код текущего вопроса; null — вопроса нет (приглашение или завершение) |  |
| `answers` | object \| object[] | да | Полученные ответы | внутри: чувствительное |
| `ownerInfo` | object | да | Данные владельца анкеты; известный ключ — `courseId` (выборка анкет по курсу, курс дела «Завершить анкету», чтение ответов анкеты курса), прочее модуль не толкует и передаёт как есть |  |
| `awaitingClarification` | true | нет | Ждётся уточнение к выбранному варианту текущего вопроса; ключа нет — шага нет |  |
| `completedAt` | integer \| null | да | Когда анкета завершена; null — не завершена |  |
| `abandonReason` | "by_user" \| "timeout" | нет | Причина прерывания анкеты |  |
| `kind` | "likert" | да | Вид анкеты: likert |  |
| `questionPool` | object (поля — в Def) | да | Пул likert-вопросов |  |

Служебные поля (нужны приложению, предмет не описывают):

| Поле | Тип | Обязательное | Описание | Метка |
|---|---|---|---|---|
| `continueInvitedAt` | integer | нет | Когда отправлено первое напоминание продолжить анкету (сутки простоя) |  |
| `continueReinvitedAt` | integer | нет | Когда отправлено второе напоминание продолжить анкету (неделя простоя) |  |
