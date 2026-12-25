<!-- dmg-core docs gen — не править -->

# 🤔 Что дальше?

Вид: Экран (`screen`) · id: `openSchoolUi/streams/streamNext`

Выбор выпускника после потока: учиться дальше, повторить модуль или пока не решать; показывает исход записи и текущий выбор.

Код: `platform/ui/src/streams/choose-next/stream-next.screen.ts`, `frontend/streams/logic/src/choose-next/stream-next.scode.ts`, `frontend/streams/chat/src/choose-next/stream-next.view.ts`

## Связи

- → Перехватывает ошибку: [«Дальше» доступно только при итоге «Пройден».](../../open-school/stream/errors.md#student/STUDENT_NEXT_NOT_ALLOWED), [Выбор «что дальше» — только после завершения потока](../../open-school/stream/errors.md#student/STUDENT_NOT_COMPLETED)
- → Читает UC: [Модуль](../../open-school/course/getModule.md), [Место модуля в курсе](../../open-school/course/getModulePlace.md), [Поток](../../open-school/stream/getStream.md), [Запись студента в потоке](../../open-school/stream/getStudentInStream.md)
- ← Включает: [Что дальше?](chooseNext.md)
- ← Ведёт на экран: [🤔 Что дальше?](streamCard.md#chooseNext)
- ← Ведёт на экран: [🎓 Итог по модулю](studyOutcome.md), [🎓 Итог по модулю изменён](studyOutcomeChanged.md), [Ты больше не в группе студентов](topicGroupExcluded.md), [Ты больше не в группе студентов](topicGroupExcludedOnChoice.md), [⏳ Тема потока скоро удалится](topicRemovalSoon.md)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 4 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="toStream"></a>К потоку `openSchoolUi/streams/streamNext/toStream` | Возврат в карточку потока. | hint: Вернуться к карточке потока | → Ведёт на экран: [Карточка потока](streamCard.md) |
| <a id="undecided"></a>🤔 Пока не решил `openSchoolUi/streams/streamNext/undecided` | Записывает выбор «пока не решил» — желание прошлого выбора отменяется; доступно после любого исхода завершённой записи. | hint: Останешься в группе, пока жива тема потока; приглашений не будет | → Вызывает UC: [Выбрать, что дальше](../../open-school/stream/setNextPreference.md)<br>→ Ведёт на экран: [✅ Выбор записан](streamNextChosen.md) |
| <a id="wantsNext"></a>🎯 Хочу учиться дальше `openSchoolUi/streams/streamNext/wantsNext` | Записывает выбор «учиться дальше» — появится желание следующего модуля курса и приглашение при открытии набора; доступно только при итоге «пройден». | hint: Приглашение на следующий модуль курса — останешься в группе студентов | → Вызывает UC: [Выбрать, что дальше](../../open-school/stream/setNextPreference.md)<br>→ Ведёт на экран: [✅ Выбор записан](streamNextChosen.md) |
| <a id="wantsRepeat"></a>🔁 Хочу повторить `openSchoolUi/streams/streamNext/wantsRepeat` | Записывает выбор «повторить модуль» — появится желание этого модуля и приглашение при открытии набора; доступно после любого исхода завершённой записи. | hint: Приглашение в следующий поток этого модуля — останешься в группе студентов | → Вызывает UC: [Выбрать, что дальше](../../open-school/stream/setNextPreference.md)<br>→ Ведёт на экран: [✅ Выбор записан](streamNextChosen.md) |

## Свойства

- `hint`: Остаться в группе студентов или уйти — реши сам
- `examples`: advanced, lastModule, advancedChosen, notAdvanced, unfinished, studying, abandoned, notEnrolled

### `params`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamId` | string (uuid) | да | Идентификатор потока |

Незнакомые поля — отказ.

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamTitle` | string | да | Название потока |
| `noteLabel` | string | нет | Одна строка о том, почему выбирать нечего: запись не завершена, ушёл или записи нет |
| `choiceNoteLabel` | string | нет | Одна строка о том, что даёт выбор: запись завершена |
| `nextModuleTitle` | string | нет | Название следующего модуля курса: на него придёт приглашение после «дальше»; нет — модуль последний или не прочитан |
| `isLastModule` | true | нет | Модуль последний в курсе: после «дальше» приглашать некуда |
| `topicRemovalDay` | string | нет | День удаления темы потока в зоне школы, ГГГГ-ММ-ДД: до него «не решил» держит в группе |
| `preferenceLabel` | string | нет | Текущий выбор готовой подписью; у записи без выбора подписи нет |
| `canChooseNext` | boolean | да | «Дальше» доступно: модуль пройден |
| `canChooseRepeat` | boolean | да | «Повторить» и «пока не решил» доступны: запись завершена |
