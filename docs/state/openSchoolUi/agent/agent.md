<!-- dmg-core docs gen — не править -->

# Агент

Вид: Экран (`screen`) · id: `openSchoolUi/agent/agent`

Разговор с агентом: вопрос своими словами и ответ.

## Связи

- → Перехватывает ошибку: `dmg-core/VERSION_CONFLICT`
- → Читает UC: [Ответ агента](../../open-school/agent/getAnswer.md)
- ← Открывает экран: [Спросить агента](../../index.md#openSchoolBot/enter-agent)
- ← Вход: [Бот платформы](../../index.md#openSchoolBot)
- ← Включает: [Спросить агента](askAgent.md)
- ← Ведёт на экран: [Спросить](../school/aboutAgent.md#ask)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 8 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="ask"></a>Спросить `openSchoolUi/agent/agent/ask` | Задаёт агенту вопрос. | hint: напиши вопрос сообщением; input: { text: string } | → Вызывает UC: [Спросить агента](../../open-school/agent/ask.md) |
| <a id="finish"></a>Вернуться в меню `openSchoolUi/agent/agent/finish` | Заканчивает разговор. | back: true | → Вызывает UC: [Закончить разговор](../../open-school/agent/endTalk.md) |
| <a id="toAbout"></a>Как работает агент `openSchoolUi/agent/agent/toAbout` | Переход по ответу агента: Как работает агент. |  | → Ведёт на экран: [Как работает агент](../school/aboutAgent.md) |
| <a id="toCourses"></a>Курсы `openSchoolUi/agent/agent/toCourses` | Переход по ответу агента: Курсы. |  | → Ведёт на экран: [Карточка курса](../courses/courseCard.md) |
| <a id="toProfile"></a>Профиль `openSchoolUi/agent/agent/toProfile` | Переход по ответу агента: Профиль. |  | → Ведёт на экран: [👤 Профиль](../profile/profile.md) |
| <a id="toStreams"></a>Мои потоки `openSchoolUi/agent/agent/toStreams` | Переход по ответу агента: Мои потоки. |  | → Ведёт на экран: [📋 Мои потоки](../mentoring/mentorStreams.md) |
| <a id="toStudy"></a>Моя учёба `openSchoolUi/agent/agent/toStudy` | Переход по ответу агента: Моя учёба. |  | → Ведёт на экран: [🎓 Моя учёба](../learning/studyHub.md) |
| <a id="toTasks"></a>Мои задачи `openSchoolUi/agent/agent/toTasks` | Переход по ответу агента: Мои задачи. |  | → Ведёт на экран: [📋 Мои задачи](../tasks/myTasks.md) |

## Свойства

- `primary`: ask
- `examples`: invitation, answer, failed, changed

### `params`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `fresh` | boolean | нет | Начать разговор заново |
| `outcome` | "failed" \| "changed" | нет | Чем кончился вопрос без ответа |

Незнакомые поля — отказ.

### `data`

Вариант 1:

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `say` | "invitation" | да | Приглашение спросить |

Вариант 2:

| Поле | Тип | Обязательное | Описание | Метка |
|---|---|---|---|---|
| `say` | "answer" | да | Ответ агента |  |
| `answer` | object (поля — в Def, отпечаток 43aa) | да | Последний ответ; разговора нет — пусто | внутри: чувствительное |

Вариант 3:

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `say` | "failed" | да | Ответить не получилось |

Вариант 4:

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `say` | "changed" | да | Разговор изменился |

### `talk`

```json
{"end":"finish"}
```

### `exits`

```json
[{"name":"finished","label":"Разговор окончен"}]
```
