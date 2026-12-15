<!-- dmg-core docs gen — не править -->

# Оставить студента

Вид: Сторис (`story`) · id: `openSchoolUi/streams/keepStudent`

Ментор потока оставляет студента, который не занимается: выбирает, когда напомнить, если учёба так и будет стоять, — или не напоминать до нового простоя.

Код: `platform/ui/src/streams/keep-student/keep-student.story.ts`

## Вход

- Старт: [🤝 Оставить](keepTerm.md)
- Вариант [🤝 Оставить](index.md#studentIdleTask/keep) на экране [📋 Мои задачи](../tasks/myTasks.md) → [🤝 Оставить](keepTerm.md)

## Связи

- → Включает: [🤝 Оставить](keepTerm.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)

## Свойства

- `hint`: Оставь студента в потоке и выбери, когда напомнить
- `callers`: user
- `goal`: чтобы не терять студента, который пока не занимается, и вспомнить о нём в выбранный срок

### `outcomes`

```json
[{"name":"kept","label":"Студент оставлен","description":"Ментор оставил студента — со сроком напоминания или без: возврат к «Моим задачам» с заметкой итога.","exits":[{"screen":"openSchoolUi/streams/keepTerm","exit":"keptUntil"},{"screen":"openSchoolUi/streams/keepTerm","exit":"keptQuiet"}],"after":"back"}]
```
