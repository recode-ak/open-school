<!-- dmg-core docs gen — не править -->

# Получить анкету

Вид: UC (`useCase`) · id: `open-school/questionnaire/getQuestionnaire`

Возвращает анкету с ответами и состоянием. Читает респондент или модератор.

Код: `platform/domain/src/questionnaire/questionnaire/uc/get-questionnaire.uc.ts`, `backend/questionnaire/src/questionnaire/uc/get-questionnaire.uc.ts`

## Связи

- → Отказывает ошибкой: [Анкета не найдена](errors.md#questionnaire/QUESTIONNAIRE_NOT_FOUND)
- → Работает с агрегатом: [Анкета](questionnaire.md)

## Свойства

- `type`: query
- `callers`: user
- `policy`: `canAccess` — Респондент или модератор: `isRespondent` — Респондент анкеты или `isModerator` — Модератор; отказ: «Нет доступа к анкете»

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `questionnaireId` | string (uuid) | да | Анкета |

### `output`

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
