<!-- dmg-core docs gen — не править -->

# Поток

Вид: Агрегат (`aggregate`) · id: `open-school/stream/stream`

Поток обучения по модулю курса: набор, занятия, завершение и архив.

Код: `platform/domain/src/stream/stream/stream.ar.ts`

## Связи

- ← Работает с агрегатом: [Запустить поток](activateStream.md), [Напомнить об удалении тем потоков](index.md#announceTopicRemovals), [Отправить поток в архив](archiveStream.md), [Завершить поток](completeStream.md), [Создать поток](createStream.md), [Создать тему потока](index.md#createStreamTopic), [Изменить поток](editStream.md), [Стереть запись потока в polis](eraseStreamRecord.md), [Доделать действия, на которые polis не ответил](index.md#finishPolisSteps), [Итоги курса](getCourseOutcomes.md), [Использование курса](getCourseUsage.md), [Поток](getStream.md), [Кодовое слово потока](getStreamEnrollmentKey.md), [Шаги уроков потока](getStreamLessonSteps.md), [Состав потока](getStreamMembers.md), [Наличие потока](getStreamPresence.md), [Прогресс студентов потока](getStreamProgress.md), [Шаг потока](getStreamStep.md), [Менторство человека](getUserMentoring.md), [Кого известить об уходе студента](listAbandonmentRecipients.md), [Менторы курса](listCourseMentors.md), [Карточки потоков](listStreamCards.md), [Кого исключить после удаления темы потока](listStreamGroupExclusions.md), [Получатели групповых уведомлений потока](listStreamGroupRecipients.md), [Учащиеся потока](listStreamLearners.md), [Ментор потока](listStreamMentors.md), [Записи потока в polis](listStreamRecords.md), [Место сообщения о завершении потока](listStreamTopicPlaces.md), [Потоки](listStreams.md), [Кому предупреждение о завершении потока](listTopicWarningRecipients.md), [Отметить тему потока завершённой](index.md#markStreamTopicFinished), [Сказать ментору о дне старта](index.md#noticeStreamStarts), [Предпросмотр обновления контента потока](previewStreamContentSync.md), [Удалить темы потоков по сроку](index.md#removeStreamTopics), [Обновить контент потока](syncStreamContent.md), [Сверить задачи по потокам](index.md#syncStreamTasks), [Сверить уроки с polis](index.md#syncStudyLessons)

## Состав

| Вид | Узлов |
|---|---|
| Доменное правило | 5 |
| [Событие](events.md) | 9 |
| [Ошибка](errors.md) | 19 |

## Доменное правило

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="noBegunStream"></a>Поток сохранён `open-school/stream/stream/noBegunStream` | Поток не меняют, пока прежнее действие с ним записывается в polis. |  | → Отказывает ошибкой: [Поток ещё сохраняется — попробуй через минуту](errors.md#stream/STREAM_POLIS_PENDING)<br>← Проверяет правило: [Запустить поток](activateStream.md), [Завершить поток](completeStream.md), [Изменить поток](editStream.md), [Обновить контент потока](syncStreamContent.md) |
| <a id="noBegunStudents"></a>Записи студентов сохранены `open-school/stream/stream/noBegunStudents` | Поток не запускают, не завершают и не обновляют его контент, пока хоть одна запись его студента ждёт polis. |  | → Отказывает ошибкой: [Записи студентов ещё сохраняются — попробуй через минуту](errors.md#stream/STREAM_STUDENTS_BEGUN)<br>← Проверяет правило: [Запустить поток](activateStream.md), [Завершить поток](completeStream.md), [Обновить контент потока](syncStreamContent.md) |
| <a id="startNotInPast"></a>Старт не в прошлом `open-school/stream/stream/startNotInPast` | Момент старта не раньше текущего; проверяется только изменённый старт. |  | → Отказывает ошибкой: [Время старта уже прошло — укажи дату и время позже текущих](errors.md#stream/STREAM_START_IN_PAST)<br>← Проверяет правило: [Создать поток](createStream.md), [Изменить поток](editStream.md) |
| <a id="studentsSettled"></a>У всех студентов есть исход `open-school/stream/stream/studentsSettled` | Поток завершается, только если ни один студент не учится и не ждёт старта, а заявок без решения нет: ментор указал исход каждому и решил по заявкам. |  | → Отказывает ошибкой: [Нельзя завершить поток: есть студенты без итога или заявки без решения. Сначала поставь итог каждому и реши по заявкам.](errors.md#stream/STREAM_STUDENTS_IN_PROGRESS)<br>← Проверяет правило: [Завершить поток](completeStream.md) |
| <a id="titleFree"></a>Название свободно `open-school/stream/stream/titleFree` | Такого названия нет у другого потока школы, в том числе завершённого, архивного и ещё сохраняемого; регистр и лишние пробелы не в счёт. Проверяется только новое название. |  | → Отказывает ошибкой: [Поток с таким названием уже есть. Выбери другое название.](errors.md#stream/STREAM_TITLE_TAKEN)<br>← Проверяет правило: [Создать поток](createStream.md), [Изменить поток](editStream.md) |

## Свойства

### `state`

| Поле | Тип | Обязательное | Описание | Метка |
|---|---|---|---|---|
| `uuid` | string (uuid) | да | Идентификатор сущности |  |
| `createdAt` | integer | да | Время создания |  |
| `updatedAt` | integer | да | Время изменения |  |
| `version` | integer | нет | Версия сущности (оптимистичная блокировка) |  |
| `schoolId` | string (uuid) | да | Идентификатор школы |  |
| `mentorId` | string (uuid) | да | Идентификатор ментора потока |  |
| `moduleId` | string (uuid) | да | Идентификатор модуля потока |  |
| `title` | string | да | Заголовок потока |  |
| `description` | string | да | Описание потока |  |
| `startDate` | integer | да | Время начала потока |  |
| `venue` | string | нет | Место встречи потока: адрес или ссылка; нет — не указано |  |
| `status` | "enrollment" \| "active" \| "completed" \| "archived" | да | Статус потока: набор, идёт, завершён, в архиве |  |
| `goal` | string | нет | Цель обучения |  |
| `result` | string | нет | Результат обучения |  |
| `rules` | string | нет | Правила прохождения |  |
| `additional` | string | нет | Дополнительные материалы |  |
| `targetAudience` | string | нет | Целевая аудитория |  |
| `enrollmentKey` | string | нет | Кодовое слово для зачисления | чувствительное |
| `idleTermDays` | integer | нет | Срок без занятий в днях: столько дней молчания до предупреждения студенту; нет — 30 |  |
| `completedAt` | integer | нет | Время завершения потока |  |
| `launchedAt` | integer | нет | Время запуска потока |  |
| `number` | integer | нет | Номер потока в школе |  |
| `launchedBy` | string (uuid) | нет | Идентификатор запустившего поток |  |
| `completedBy` | string (uuid) | нет | Идентификатор завершившего поток |  |
| `topic` | object (поля — в Def, отпечаток d9d6) | нет | Тема потока в группе студентов: ссылка и момент, с которого её удаляет Job | внутри: служебное |
| `topicRemovedAt` | integer | нет | Время удаления темы потока |  |
| `begun` | object (поля — в Def, отпечаток 6d70) | нет | Действие, начатое в polis и ещё не записанное в школе |  |
| `contentSnapshot` | object[] (поля — в Def, отпечаток d569) | да | Снимок контента модуля на момент создания потока |  |

Служебные поля (нужны приложению, предмет не описывают):

| Поле | Тип | Обязательное | Описание | Метка |
|---|---|---|---|---|
| `enrollmentKeyChangedAt` | integer | нет | Время последней смены кодового слова |  |

### `statuses`

```json
{"enrollment":{"label":"Набор"},"active":{"label":"Идёт"},"completed":{"label":"Завершён"},"archived":{"label":"В архиве"}}
```

### `transitions`

```json
{"activate":{"from":["enrollment"],"to":"active","rejects":{"active":"STREAM_NOT_ENROLLING","completed":"STREAM_NOT_ENROLLING","archived":"STREAM_NOT_ENROLLING"}},"complete":{"from":["active"],"to":"completed","rejects":{"enrollment":"STREAM_NOT_ACTIVE","completed":"STREAM_NOT_ACTIVE","archived":"STREAM_NOT_ACTIVE"}},"archive":{"from":["completed"],"to":"archived","rejects":{"enrollment":"STREAM_NOT_COMPLETED","active":"STREAM_NOT_COMPLETED","archived":"STREAM_ALREADY_ARCHIVED"}}}
```
