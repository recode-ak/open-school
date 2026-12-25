<!-- dmg-core docs gen — не править -->

# 📦 Модуль потока

Вид: Экран (`screen`) · id: `openSchoolUi/streams/streamModulePick`

Опубликованные модули курсов строками: выбор модуля ведёт на форму нового потока; список можно обновить, выйти — к «Моим потокам».

Код: `platform/ui/src/streams/new-stream/stream-module-pick.screen.ts`, `frontend/streams/logic/src/new-stream/stream-module-pick.scode.ts`, `frontend/streams/chat/src/new-stream/stream-module-pick.view.ts`

## Связи

- → Читает UC: [Модули](../../open-school/course/listModules.md)
- ← Открывает экран: [Новый поток](../../index.md#openSchoolBot/enter-newStream)
- ← Вход: [Бот платформы](../../index.md#openSchoolBot)
- ← Включает: [Новый поток](newStream.md)
- ← Ведёт на экран: [➕ Создать поток](../mentoring/mentorStreams.md#create), [⬅️ Другой модуль](streamCreate.md#otherModule)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 3 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="myStreams"></a>📋 Мои потоки `openSchoolUi/streams/streamModulePick/myStreams` | Список потоков ментора. | hint: Вернуться к списку своих потоков | → Ведёт на экран: [📋 Мои потоки](../mentoring/mentorStreams.md) |
| <a id="pick"></a>Выбрать модуль `openSchoolUi/streams/streamModulePick/pick` | Форма нового потока по модулю из строки списка. | hint: Выбери модуль — поток возьмёт из него описание и правила; input: { moduleId: string (uuid) } | → Ведёт на экран: [📝 Новый поток](streamCreate.md) |
| <a id="refresh"></a>🔄 Обновить список `openSchoolUi/streams/streamModulePick/refresh` | Перечитывает опубликованные модули. | hint: Перечитать список модулей |  |

## Свойства

- `hint`: Выбери модуль, по которому откроется поток
- `examples`: modules, empty

### `params`

_Полей нет._

Незнакомые поля — отказ.

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `modules` | object[] (поля — в Def, отпечаток c223) | да | Опубликованные модули — строки и кнопки перехода; пусто — модулей нет |
