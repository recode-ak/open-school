<!-- dmg-core docs gen — не править -->

# 📚 Потоки курсов

Вид: Экран (`screen`) · id: `openSchoolUi/streams/streamCatalog`

Потоки школы списком со значком статуса, переключатели завершённых и архивных, переход на карточку потока.

Код: `platform/ui/src/streams/browse-streams/stream-catalog.screen.ts`, `frontend/streams/logic/src/browse-streams/stream-catalog.scode.ts`, `frontend/streams/chat/src/browse-streams/stream-catalog.view.ts`

## Связи

- → Читает UC: [Потоки](../../open-school/stream/listStreams.md)
- ← Включает: [Каталог потоков](browseStreams.md)
- ← Ведёт на экран: [📚 Потоки](../learning/studyHub.md#toStreams), [📚 Потоки](../school/schoolHub.md#streams)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 5 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="mainMenu"></a>↩️ Главное меню `openSchoolUi/streams/streamCatalog/mainMenu` | Возврат в главное меню. | hint: Вернуться в главное меню и выбрать другой раздел |  |
| <a id="onlyActual"></a>🔵 Только активные `openSchoolUi/streams/streamCatalog/onlyActual` | Возвращает каталог к набору и идущим потокам. | hint: Скрыть завершённые и архивные потоки |  |
| <a id="open"></a>Открыть поток `openSchoolUi/streams/streamCatalog/open` | Карточка потока из строки списка. | hint: Выбери поток — в карточке его программа и запись; input: { streamId: string (uuid) } | → Ведёт на экран: [Карточка потока](streamCard.md) |
| <a id="showArchived"></a>⚫ Вкл. архивированные `openSchoolUi/streams/streamCatalog/showArchived` | Показывает каталог вместе с архивными потоками. | hint: Посмотреть и архивные потоки |  |
| <a id="showCompleted"></a>🟢 Вкл. завершённые `openSchoolUi/streams/streamCatalog/showCompleted` | Показывает каталог вместе с завершёнными потоками. | hint: Посмотреть и завершённые потоки |  |

## Свойства

- `hint`: Выбери поток школы и посмотри, что в нём учат
- `examples`: actual, empty, emptyHidden, allShown

### `params`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `completed` | boolean | нет | Показать завершённые потоки; нет — скрыты |
| `archived` | boolean | нет | Показать архивные потоки; нет — скрыты |

Незнакомые поля — отказ.

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streams` | object[] (поля — в Def, отпечаток 3c54) | да | Потоки каталога — строки и кнопки перехода; пусто — потоков нет |
| `legend` | string | да | Легенда пометок статуса — строка под списком |
| `moreCompleted` | boolean | да | Есть завершённые потоки, не показанные — доступно «🟢 Вкл. завершённые» |
| `moreArchived` | boolean | да | Есть архивные потоки, не показанные — доступно «⚫ Вкл. архивированные» |
| `onlyActual` | boolean | да | Показаны завершённые или архивные, включать больше нечего — доступно «🔵 Только активные» |

### `exits`

```json
[{"name":"mainMenu","label":"В главное меню","description":"Открываю главное меню."}]
```
