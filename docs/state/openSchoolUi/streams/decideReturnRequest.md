<!-- dmg-core docs gen — не править -->

# Просьба вернуться

Вид: Сторис (`story`) · id: `openSchoolUi/streams/decideReturnRequest`

Ментор из списка заявок открывает просьбу ушедшего вернуться в поток и решает: принимает — человек продолжает с того же шага, или отклоняет с причиной, которую он увидит.

Код: `platform/ui/src/streams/decide-return-request/decide-return-request.story.ts`

## Вход

- Старт: [↩️ Просьба вернуться](returnRequest.md)
- Действие [Открыть заявку](enrollmentRequests.md#open) на экране [📨 Заявки](enrollmentRequests.md) → [↩️ Просьба вернуться](returnRequest.md)

## Переходы

- [↩️ Просьба вернуться](returnRequest.md) → [👤 Профиль](../profile/profile.md) (👤 Профиль), [📨 Заявки](enrollmentRequests.md) (✅ Принять, ❌ Отклонить)

## Связи

- → Включает: [↩️ Просьба вернуться](returnRequest.md)
- → Ведёт в сторис: [Профиль](../profile/viewProfile.md), [Заявка в поток](decideEnrollmentRequest.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)
- ← Ведёт в сторис: [Заявка в поток](decideEnrollmentRequest.md)

## Свойства

- `hint`: Реши, вернуть ли человека в поток
- `callers`: user
- `goal`: чтобы решить, вернуть ли ушедшего в поток
