<!-- dmg-core docs gen — не править -->

# Как работает агент

Вид: Экран (`screen`) · id: `openSchoolUi/school/aboutAgent`

Кто отвечает на вопросы, что он читает, куда уходит вопрос и сколько вопросов в день.

Код: `platform/ui/src/school/how-agent-works/about-agent.screen.ts`, `frontend/school/logic/src/how-agent-works/about-agent.scode.ts`, `frontend/school/chat/src/how-agent-works/about-agent.view.ts`

## Связи

- ← Включает: [Как работает агент](howAgentWorks.md)
- ← Ведёт на экран: [Как работает агент](../agent/agent.md#toAbout), [🤖 Как работает агент](schoolHub.md#agent)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 1 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="ask"></a>Спросить `openSchoolUi/school/aboutAgent/ask` | Новый разговор с агентом. |  | → Ведёт на экран: [Агент](../agent/agent.md) |

## Свойства

- `examples`: full

### `params`

_Полей нет._

Незнакомые поля — отказ.

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `questionsPerDay` | integer | да | Вопросов в день гостю и студенту |
