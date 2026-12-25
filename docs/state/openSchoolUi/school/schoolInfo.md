<!-- dmg-core docs gen — не править -->

# О школе

Вид: Экран (`screen`) · id: `openSchoolUi/school/schoolInfo`

Адрес и контакты школы.

Код: `platform/ui/src/school/explore-school/school-info.screen.ts`, `frontend/school/logic/src/explore-school/school-info.scode.ts`, `frontend/school/chat/src/explore-school/school-info.view.ts`

## Связи

- ← Включает: [Знакомство со школой](exploreSchool.md)
- ← Ведёт на экран: [ℹ️ Инфо](schoolHub.md#info)

## Свойства

- `examples`: withSite, noSite

### `params`

_Полей нет._

Незнакомые поля — отказ.

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `name` | string | да | Название школы |
| `description` | string | да | Описание школы |
| `address` | string | да | Адрес школы |
| `phone` | string | да | Телефон школы |
| `site` | string (uri) | нет | Сайт школы, если есть |
