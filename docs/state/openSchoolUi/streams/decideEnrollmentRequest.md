<!-- dmg-core docs gen — не править -->

# Заявка в поток

Вид: Сторис (`story`) · id: `openSchoolUi/streams/decideEnrollmentRequest`

Ментор с карточки потока открывает список заявок и решает, пускать ли человека в идущий поток: принимает заявку с подтверждением или отклоняет её, указав причину, которую увидит заявитель.

Код: `platform/ui/src/streams/decide-enrollment-request/decide-enrollment-request.story.ts`

## Вход

- Старт: [📨 Заявки](enrollmentRequests.md)
- Действие [✅ Принять](returnRequest.md#approve) на экране [↩️ Просьба вернуться](returnRequest.md) → [📨 Заявки](enrollmentRequests.md)
- Действие [❌ Отклонить](returnRequest.md#decline) на экране [↩️ Просьба вернуться](returnRequest.md) → [📨 Заявки](enrollmentRequests.md)
- Действие [📨 Заявки](streamCard.md#requests) на экране [Карточка потока](streamCard.md) → [📨 Заявки](enrollmentRequests.md)

## Переходы

- [📨 Заявка в поток](enrollmentRequest.md) → [👤 Профиль](../profile/profile.md) (👤 Профиль), [📨 Заявки](enrollmentRequests.md) (✅ Принять, ❌ Отклонить)
- [📨 Заявки](enrollmentRequests.md) → [📨 Заявка в поток](enrollmentRequest.md) (Открыть заявку), [↩️ Просьба вернуться](returnRequest.md) (Открыть заявку), [Карточка потока](streamCard.md) (⬅️ К потоку)

## Связи

- → Включает: [📨 Заявка в поток](enrollmentRequest.md), [📨 Заявки](enrollmentRequests.md)
- → Ведёт в сторис: [Профиль](../profile/viewProfile.md), [Просьба вернуться](decideReturnRequest.md), [Поток](viewStream.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)
- ← Ведёт в сторис: [Просьба вернуться](decideReturnRequest.md), [Поток](viewStream.md)

## Свойства

- `hint`: Реши, принять ли заявку в идущий поток
- `callers`: user
- `goal`: чтобы решить, пускать ли человека в идущий поток
