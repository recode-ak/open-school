<!-- dmg-core docs gen — не править -->

# Запись о дне или неделе студента

Вид: Агрегат (`aggregate`) · id: `open-school/stream/student-report`

Что с записью школы о дне или неделе студента в polis — в цели учебного проекта или в цели студента: ждёт, лежит, просят стереть, стёрта.

Код: `platform/domain/src/stream/student-report/student-report.ar.ts`

## Связи

- ← Работает с агрегатом: [Записать дни студентов в polis](index.md#syncStudentReports), [Записать недели студентов в polis](index.md#syncStudentWeeks)

## Свойства

### `state`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `uuid` | string (uuid) | да | Идентификатор сущности |
| `createdAt` | integer | да | Время создания |
| `updatedAt` | integer | да | Время изменения |
| `version` | integer | нет | Версия сущности (оптимистичная блокировка) |
| `studentId` | string (uuid) | да | Идентификатор записи студента |
| `streamId` | string (uuid) | да | Идентификатор потока |
| `kind` | string | нет | Куда запись: projectDay — день в цель учебного проекта, studentDay — день в цель студента, projectWeek и studentWeek — туда же неделя; нет — день в цель проекта, начатый v0.40.0 или раньше |
| `projectId` | string (uuid) | нет | Идентификатор учебного проекта — только у записи в цели проекта |
| `goalId` | string (uuid) | да | Идентификатор цели в polis |
| `day` | string | да | День школы — ГГГГ-ММ-ДД; у недели — её последний день |
| `report` | object (поля — в Def, отпечаток a2bd) | да | Что с записью в polis |
