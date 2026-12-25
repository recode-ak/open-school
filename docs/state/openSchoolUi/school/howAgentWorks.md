<!-- dmg-core docs gen — не править -->

# Как работает агент

Вид: Сторис (`story`) · id: `openSchoolUi/school/howAgentWorks`

Человек читает, кто отвечает на вопросы, что он видит и куда уходит вопрос.

Код: `platform/ui/src/school/how-agent-works/how-agent-works.story.ts`

## Вход

- Старт: [Как работает агент](aboutAgent.md)
- Вход приложения [Бот платформы](../../index.md#openSchoolBot) (`aboutAgent`) → [Как работает агент](aboutAgent.md)
- Действие [Как работает агент](../agent/agent.md#toAbout) на экране [Агент](../agent/agent.md) → [Как работает агент](aboutAgent.md)

## Переходы

- [Как работает агент](aboutAgent.md) → [Агент](../agent/agent.md) (Спросить)

## Связи

- → Включает: [Как работает агент](aboutAgent.md)
- → Ведёт в сторис: [Спросить агента](../agent/askAgent.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)
- ← Ведёт в сторис: [Спросить агента](../agent/askAgent.md)

## Свойства

- `hint`: Кто отвечает и куда уходят вопросы
- `callers`: user
- `goal`: чтобы решить, спрашивать ли агента и верить ли ответу

### `outcomes`

```json
[{"name":"mainMenu","label":"В главное меню","description":"Человек открывает главное меню.","exits":[{"screen":"openSchoolUi/school/aboutAgent","exit":"mainMenu"}],"after":"home"}]
```
