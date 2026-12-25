<!-- dmg-core docs gen — не править -->

# Как работает агент

Вид: Экран (`screen`) · id: `openSchoolUi/school/aboutAgent`

Кто отвечает на вопросы, что он читает, куда уходит вопрос и сколько вопросов в день.

Код: `platform/ui/src/school/how-agent-works/about-agent.screen.ts`, `frontend/school/logic/src/how-agent-works/about-agent.scode.ts`, `frontend/school/chat/src/how-agent-works/about-agent.view.ts`

## Связи

- ← Открывает экран: [Как работает агент](../../index.md#openSchoolBot/enter-aboutAgent)
- ← Вход: [Бот платформы](../../index.md#openSchoolBot)
- ← Включает: [Как работает агент](howAgentWorks.md)
- ← Ведёт на экран: [Как работает агент](../agent/agent.md#toAbout)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 2 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="ask"></a>Спросить `openSchoolUi/school/aboutAgent/ask` | Новый разговор с агентом. |  | → Ведёт на экран: [Агент](../agent/agent.md) |
| <a id="mainMenu"></a>↩️ Главное меню `openSchoolUi/school/aboutAgent/mainMenu` | Возврат в главное меню. |  |  |

## Свойства

- `examples`: full

### `params`

_Полей нет._

Незнакомые поля — отказ.

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `questionsPerDay` | integer | да | Вопросов в день гостю и студенту |

### `exits`

```json
[{"name":"mainMenu","label":"В главное меню","description":"Открываю главное меню."}]
```
