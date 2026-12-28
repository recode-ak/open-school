<!-- dmg-core docs gen — не править -->

# Главное меню

Вид: Сторис (`story`) · id: `openSchoolUi/home/openMenu`

Человек видит приветствие и разделы школы, доступные ему по правам, и открывает нужный.

Код: `platform/ui/src/home/open-menu/open-menu.story.ts`

## Вход

- Старт: [Главное меню](homeMenu.md)
- Вход приложения [Бот платформы](../../index.md#openSchoolBot) (`start`) → [Главное меню](homeMenu.md)

## Переходы

- [Главное меню](homeMenu.md) → [Карточка курса](../courses/courseCard.md) (📖 Курсы), [🎓 Моя учёба](../learning/studyHub.md) (🎓 Моя учёба), [📋 Мои потоки](../mentoring/mentorStreams.md) (🛠️ Менторинг), [👤 Профиль](../profile/profile.md) (👤 Профиль), [Школа](../school/schoolHub.md) (🏫 Школа), [📋 На мне](../tasks/myTasks.md) (📋 На мне)

## Связи

- → Включает: [Главное меню](homeMenu.md)
- → Ведёт в сторис: [Каталог курсов](../courses/browseCourses.md), [Моя учёба](../learning/myStudy.md), [Мои потоки](../mentoring/myStreams.md), [Профиль](../profile/viewProfile.md), [Знакомство со школой](../school/exploreSchool.md), [На мне](../tasks/viewMyTasks.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)

## Свойства

- `hint`: Выбери раздел
- `callers`: user
- `goal`: чтобы выбрать, куда пойти дальше в школе
