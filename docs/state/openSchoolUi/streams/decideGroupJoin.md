<!-- dmg-core docs gen — не править -->

# Заявка в группу студентов

Вид: Сторис (`story`) · id: `openSchoolUi/streams/decideGroupJoin`

Организатор школы решает, пускать ли человека без основания в группу студентов: принимает заявку или отклоняет её, добавив при желании своё слово.

Код: `platform/ui/src/streams/decide-group-join/decide-group-join.story.ts`

## Вход

- Старт: [Заявка в группу студентов](groupRequest.md)
- Уведомление [Заявка в группу ждёт 3 дня](groupJoinRequestLingeringReminder.md), событие [Заявка в группу ждёт дольше срока](../../open-school/stream/events.md#group-participant/joinRequestLingered) → [Заявка в группу студентов](groupRequest.md)

## Переходы

- [Заявка в группу студентов](groupRequest.md) → [👤 Профиль](../profile/profile.md) (👤 Профиль)

## Связи

- → Включает: [Заявка в группу студентов](groupRequest.md)
- → Ведёт в сторис: [Профиль](../profile/viewProfile.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)

## Свойства

- `hint`: Реши, пускать ли человека в группу студентов
- `callers`: user
- `goal`: чтобы решить, пускать ли человека в группу студентов школы
