<!-- dmg-core docs gen — не править -->

# Выразить желание пройти модуль

Вид: UC (`useCase`) · id: `open-school/wish/createModuleWish` · открыт человеку

Фиксирует желание пользователя пройти отдельный модуль опубликованного курса.

Код: `platform/domain/src/wish/wish/uc/create-module-wish.uc.ts`, `backend/wish/src/wish/uc/create-module-wish.uc.ts`

## Связи

- → Вызывает UC: [Запись на модуль](../course/getModuleEnrollment.md)
- → Проверяет правило: [Модуль открыт для записи](wish.md#moduleEnrollable), [Одно активное желание на цель](wish.md#unique)
- → Отказывает ошибкой: [Желание уже выражено](errors.md#wish/WISH_ALREADY_EXISTS), [Модуль не найден](errors.md#wish/WISH_MODULE_NOT_FOUND)
- → Работает с агрегатом: [Желание](wish.md)
- ← Вызывает UC: [🎓 Хочу пройти модуль](../../openSchoolUi/courses/moduleWish.md#want)
- ← Выполняет: [Хочет учиться](../student-path/index.md#want)

## Свойства

- `type`: command
- `callers`: user
- `policy`: без ограничений

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `moduleId` | string (uuid) | да | Идентификатор модуля |

### `output`

_Полей нет._
