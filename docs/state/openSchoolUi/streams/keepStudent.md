<!-- dmg-core docs gen — не править -->

# Напомнить позже

Вид: Сторис (`story`) · id: `openSchoolUi/streams/keepStudent`

Ментор потока выбирает, когда ему напомнить о студенте, который не занимается, если учёба так и будет стоять, — или не напоминать до нового простоя; дата записи «перестал учиться» не сдвигается.

Код: `platform/ui/src/streams/keep-student/keep-student.story.ts`

## Вход

- Старт: [⏰ Напомнить позже](keepTerm.md)
- Вариант [⏰ Напомнить позже](index.md#studentIdleTask/keep) на экране [📋 Мои задачи](../tasks/myTasks.md) → [⏰ Напомнить позже](keepTerm.md)

## Связи

- → Включает: [⏰ Напомнить позже](keepTerm.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)

## Свойства

- `hint`: Выбери, когда напомнить тебе о студенте
- `callers`: user
- `goal`: чтобы вспомнить о студенте, который пока не занимается, в выбранный срок

### `outcomes`

```json
[{"name":"kept","label":"Напоминание выбрано","description":"Ментор выбрал срок напоминания или «не напоминать»: возврат к «Моим задачам» с заметкой итога и датой записи.","exits":[{"screen":"openSchoolUi/streams/keepTerm","exit":"keptUntil"},{"screen":"openSchoolUi/streams/keepTerm","exit":"keptQuiet"}],"after":"back"}]
```
