<!-- dmg-core docs gen — не править -->

# Желание пройти модуль

Вид: Экран (`screen`) · id: `openSchoolUi/courses/moduleWish`

Модуль и состояние желания человека: хочу, отменить.

Код: `platform/ui/src/courses/wish-module/module-wish.screen.ts`, `frontend/courses/logic/src/wish-module/module-wish.scode.ts`, `frontend/courses/chat/src/wish-module/module-wish.view.ts`

## Связи

- → Перехватывает ошибку: [Желание уже выражено](../../open-school/wish/errors.md#wish/WISH_ALREADY_EXISTS), [Желание не найдено](../../open-school/wish/errors.md#wish/WISH_NOT_FOUND)
- → Читает UC: [Модуль](../../open-school/course/getModule.md), [Мои желания](../../open-school/wish/listUserWishes.md)
- ← Включает: [Желание пройти модуль](wishModule.md)
- ← Ведёт на экран: [🗑️ Отменить желание](streamInvite.md#cancelWish)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 3 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="cancel"></a>🗑️ Отменить желание `openSchoolUi/courses/moduleWish/cancel` | Отменяет выраженное желание пройти модуль. | hint: Передумал — желание можно снять; confirm: Отменить желание пройти модуль?; confirmDescription: Желание будет снято; позже его можно выразить заново. | → Вызывает UC: [Отменить желание](../../open-school/wish/cancelWish.md) |
| <a id="mainMenu"></a>↩️ Главное меню `openSchoolUi/courses/moduleWish/mainMenu` | Возврат в главное меню. |  |  |
| <a id="want"></a>🎓 Хочу пройти модуль `openSchoolUi/courses/moduleWish/want` | Фиксирует желание пройти модуль; без активного желания. | hint: Мы напишем, когда откроется набор | → Вызывает UC: [Выразить желание пройти модуль](../../open-school/wish/createModuleWish.md) |

## Свойства

- `hint`: Запишись на модуль — сообщим, когда откроется набор
- `examples`: none, expressed

### `params`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `moduleId` | string (uuid) | да | Модуль |

Незнакомые поля — отказ.

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `title` | string | да | Название курса или модуля |
| `wish` | "none" \| "expressed" \| "pending" \| "confirmed" | да | Текущее активное желание — для текста представления |
| `canWant` | boolean | да | Активного желания нет — можно выразить |
| `canResume` | boolean | да | Желание ждёт анкету — можно продолжить |
| `canCancel` | boolean | да | Активное желание можно отменить |

### `exits`

```json
[{"name":"mainMenu","label":"В главное меню","description":"Открываю главное меню."}]
```
