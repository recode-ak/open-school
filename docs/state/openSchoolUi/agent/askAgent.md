<!-- dmg-core docs gen — не править -->

# Спросить агента

Вид: Сторис (`story`) · id: `openSchoolUi/agent/askAgent`

Пользователь спрашивает приложение своими словами.

## Вход

- Старт: [Агент](agent.md)
- Вход приложения [Бот платформы](../../index.md#openSchoolBot) (`agent`) → [Агент](agent.md)

## Переходы

- [Агент](agent.md) → [🎓 Моя учёба](../learning/studyHub.md) (Моя учёба)

## Связи

- → Включает: [Агент](agent.md)
- → Ведёт в сторис: [Моя учёба](../learning/myStudy.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)

## Свойства

- `callers`: user
- `goal`: чтобы узнать о своём деле своими словами

### `outcomes`

```json
[{"name":"finished","label":"Разговор окончен","description":"Пользователь вышел из разговора.","exits":[{"screen":"openSchoolUi/agent/agent","exit":"finished"}],"after":"home"}]
```
