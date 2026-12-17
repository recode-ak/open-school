<!-- dmg-core docs gen — не править -->

# Пауза в учёбе

Вид: Сторис (`story`) · id: `openSchoolUi/learning/takePause`

Студент говорит, что какое-то время учиться не сможет: берёт паузу на неделю, две недели, остаток или свой срок — или продлевает идущую. Пока пауза идёт, о простое не пишут; занятие кончает паузу.

Код: `platform/ui/src/learning/take-pause/take-pause.story.ts`

## Вход

- Старт: [⏸ Пауза](pauseTerm.md)
- Действие [⏸ Продлить паузу](studyHub.md#extendPause) на экране [🎓 Моя учёба](studyHub.md) → [⏸ Пауза](pauseTerm.md)
- Действие [⏸ Пауза](studyHub.md#pause) на экране [🎓 Моя учёба](studyHub.md) → [⏸ Пауза](pauseTerm.md)

## Переходы

- [⏸ Пауза](pauseTerm.md) → [🎓 Моя учёба](studyHub.md) (🎓 Моя учёба), [Шаг занятия](studyStep.md) (▶️ К учёбе)

## Связи

- → Включает: [⏸ Пауза](pauseTerm.md)
- → Ведёт в сторис: [Моя учёба](myStudy.md), [К учёбе](resumeStudy.md)
- → Направляет исход: [🎓 Моя учёба](studyHub.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)
- ← Ведёт в сторис: [Моя учёба](myStudy.md)

## Свойства

- `hint`: Возьми паузу в учёбе, пока не до неё
- `callers`: user
- `goal`: чтобы школа не писала о простое, пока учиться не получается

### `outcomes`

```json
[{"name":"paused","label":"Пауза взята","description":"Студент взял или продлил паузу: хаб записи потока с заметкой о дне конца паузы.","exits":[{"screen":"openSchoolUi/learning/pauseTerm","exit":"taken"},{"screen":"openSchoolUi/learning/pauseTerm","exit":"extended"}],"after":{"screen":"openSchoolUi/learning/studyHub","from":{"streamId":"streamId"}}},{"name":"left","label":"Учёба покинута","description":"Паузы не осталось, и студент покинул учёбу: хаб записи потока с заметкой итога.","exits":[{"screen":"openSchoolUi/learning/pauseTerm","exit":"left"}],"after":{"screen":"openSchoolUi/learning/studyHub","from":{"streamId":"streamId"}}}]
```
