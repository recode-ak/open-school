<!-- dmg-core docs gen — не править -->

# Запись о дне студента

Вид: Агрегат (`aggregate`) · id: `open-school/stream/student-report`

Что с записью школы о дне студента в цели его учебного проекта в polis: ждёт, лежит, просят стереть, стёрта.

Код: `platform/domain/src/stream/student-report/student-report.ar.ts`

## Связи

- ← Работает с агрегатом: [Записать дни студентов в polis](index.md#syncStudentReports)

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
| `projectId` | string (uuid) | да | Идентификатор учебного проекта |
| `goalId` | string (uuid) | да | Идентификатор цели проекта в polis |
| `day` | string | да | День школы — ГГГГ-ММ-ДД |
| `report` | object (поля — в Def, отпечаток a2bd) | да | Что с записью в polis |
