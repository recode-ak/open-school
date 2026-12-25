<!-- dmg-core docs gen — не править -->

# Закончить разговор

Вид: UC (`useCase`) · id: `open-school/agent/endTalk` · открыт человеку

Следующий вопрос начнёт разговор заново.

## Связи

- → Работает с агрегатом: [Разговор](talk.md)
- ← Вызывает UC: [Вернуться в меню](../../openSchoolUi/agent/agent.md#finish)

## Свойства

- `type`: command
- `callers`: user
- `personal`: true
- `policy`: без ограничений

### `input`

_Полей нет._

### `output`

_Полей нет._
