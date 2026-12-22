<!-- dmg-core docs gen — не править -->

# Отметить личный канал

Вид: UC (`useCase`) · id: `open-school/member/setDirectChannel`

Записывает, можно ли писать человеку в личку бота: open — написал боту, blocked — заблокировал бота или не открыл новый бот после переезда; тот же признак состояние не меняет.

Код: `platform/domain/src/member/member/uc/set-direct-channel.uc.ts`, `backend/member/src/member/uc/set-direct-channel.uc.ts`

## Связи

- → Работает с агрегатом: [Участник](member.md)

## Свойства

- `type`: command
- `callers`: user
- `policy`: без ограничений

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `directChannel` | "open" \| "blocked" | да | Можно ли писать человеку в личку бота: open — да; blocked — нет: бот заблокирован или не открыт. Нет поля — неизвестно, считается open |

### `output`

_Полей нет._
