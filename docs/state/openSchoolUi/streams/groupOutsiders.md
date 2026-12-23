<!-- dmg-core docs gen — не править -->

# Участники без основания

Вид: Экран (`screen`) · id: `openSchoolUi/streams/groupOutsiders`

Вошедшие в группу студентов без основания: имя, ник и момент входа, у кого личный чат с ботом закрыт — пометка ✉️; у каждого человека «Исключить» и «Оставить» с подтверждением. Оставленного больше не спрашивают, пока он не выйдет из группы. Отказ чтения ника — строки как без ника, отказ чтения закрытых чатов — без пометок.

Код: `platform/ui/src/streams/review-outsiders/group-outsiders.screen.ts`, `frontend/streams/logic/src/review-outsiders/group-outsiders.scode.ts`, `frontend/streams/chat/src/review-outsiders/group-outsiders.view.ts`

## Связи

- → Перехватывает ошибку: [У участника появилось основание — решать нечего](../../open-school/stream/errors.md#group-participant/GROUP_PARTICIPANT_HAS_BASIS), [Участник группы не найден](../../open-school/stream/errors.md#group-participant/GROUP_PARTICIPANT_NOT_FOUND), [Участник уже не в списке](../../open-school/stream/errors.md#group-participant/GROUP_PARTICIPANT_NOT_OUTSIDER)
- → Читает UC: [У кого закрыта личка бота](../../open-school/member/listClosedChannels.md), [Участники без основания](../../open-school/stream/listGroupOutsiders.md), [Ники Telegram пользователей](../../open-school/user/getTelegramNicks.md), [Пользователи по списку UUID](../../open-school/user/getUsersByIds.md)
- ← Включает: [Участники без основания](reviewOutsiders.md)
- ← Ведёт на экран: [📋 Весь список](index.md#groupOutsiderTask/list)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 2 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="exclude"></a>🚪 Исключить `openSchoolUi/streams/groupOutsiders/exclude` | Исключает выбранного участника из группы студентов; бот пишет ему причину и как вернуться. | hint: Вывести из группы — бот напишет ему почему; input: { participantId: string (uuid) }; confirm: Исключить участника из группы студентов школы?; confirmDescription: Человек выйдет из группы. Бот напишет ему: он больше не в группе, группа — для студентов, менторов и организаторов школы, и как вернуться. | → Вызывает UC: [Исключить постороннего из группы](../../open-school/stream/excludeOutsider.md) |
| <a id="keep"></a>✅ Оставить `openSchoolUi/streams/groupOutsiders/keep` | Оставляет выбранного участника в группе студентов: решение организатора — его основание, больше о нём не спрашивают. | hint: Оставить человека в группе студентов; input: { participantId: string (uuid) }; confirm: Оставить в группе студентов школы?; confirmDescription: Больше спрашивать о нём не буду. | → Вызывает UC: [Оставить участника без основания](../../open-school/stream/keepOutsider.md) |

## Свойства

- `hint`: Реши, кого исключить из группы, а кого оставить
- `examples`: list, empty, closedChat, long

### `params`

_Полей нет._

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `outsiders` | object[] (поля — в Def) | да | Участники без основания в порядке показа |

### `notes`

```json
[{"name":"excluded","label":"🚪 Участник исключён из группы студентов: {name}.","description":"После «Исключить»: человек выведен из группы, список перечитан.","data":{"type":"object","properties":{"name":{"type":"string","description":"Имя участника из строки списка; профиля нет — «без имени»"}},"required":["name"],"$schema":"http://json-schema.org/draft-07/schema#"}},{"name":"kept","label":"✅ Участник оставлен в группе студентов: {name}.","description":"После «Оставить»: решение организатора — основание человека, список перечитан.","data":{"type":"object","properties":{"name":{"type":"string","description":"Имя участника из строки списка; профиля нет — «без имени»"}},"required":["name"],"$schema":"http://json-schema.org/draft-07/schema#"}},{"name":"notOutsider","label":"ℹ️ Решать уже не нужно: {name} — решение уже принято, человек вышел из группы или теперь учится.","description":"Отказ «уже не в списке» (`NOT_OUTSIDER`): решил другой организатор, человек вышел из группы или получил основание; список перечитан.","data":{"type":"object","properties":{"name":{"type":"string","description":"Имя участника из строки списка; профиля нет — «без имени»"}},"required":["name"],"$schema":"http://json-schema.org/draft-07/schema#"}},{"name":"hasBasis","label":"ℹ️ Решать уже не нужно: {name} теперь учится или работает в школе.","description":"Отказ «появилось основание» (`HAS_BASIS`): человек теперь учится или работает в школе; список перечитан.","data":{"type":"object","properties":{"name":{"type":"string","description":"Имя участника из строки списка; профиля нет — «без имени»"}},"required":["name"],"$schema":"http://json-schema.org/draft-07/schema#"}},{"name":"notFound","label":"ℹ️ Решать уже не нужно: {name} — участник группы не найден.","description":"Отказ «участника нет» (`NOT_FOUND`): записи участника группы нет; список перечитан.","data":{"type":"object","properties":{"name":{"type":"string","description":"Имя участника из строки списка; профиля нет — «без имени»"}},"required":["name"],"$schema":"http://json-schema.org/draft-07/schema#"}}]
```
