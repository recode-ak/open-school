import {
  MINUTE_MS,
  StreamModuleDef,
  StudentReportArDef,
  StudyDayArDef,
} from '@o-scl/domain/stream';
import { JobDef, ModuleDef } from 'dmg-core';

// Описания недельных заданий — черновик до тега polis с `recordAppWeek`: в
// домене Def вне модуля не бывает (MAN-06), а в модуль рано. С тегом — в домен
// рядом с дневными, интервал и час — из `study-day.const.ts`.

/**
 * Записи о неделях групп в «Отчётности» polis: с понедельника 0:00 — о
 * прошедшей неделе каждого потока, где занимались, в его полис. Отметка — в
 * записи понедельника (`StudyDayAr`).
 */
export const SyncStreamWeeksJobDef = JobDef.define({
  name: 'syncStreamWeeks',
  label: 'Записать недели групп в polis',
  description:
    'Раз в 10 минут: прошедшая неделя потока, слова о группе без имён и минут, — в полис потока, если кто-то занимался; никто — строка в журнале; конец урока ещё ждёт polis — запись ждёт его, но не дольше последнего прогона до 5:00 понедельника; начатое и не подтверждённое — повтор до следующего понедельника, потом пропуск с записью в журнал.',
  schedule: {
    kind: 'interval',
    intervalMs: 10 * MINUTE_MS,
    alignUtc: true,
  },
  scans: [StudyDayArDef],
  calls: [],
  emits: [],
});

/**
 * Записи о неделях студентов в «Отчётности» polis: с понедельника 0:00 — о
 * прошедшей неделе в цель каждого учебного проекта, где сделаны шаги, и в цель
 * студента. Отдельно от дней и от недели группы: сбой одних не держит других.
 */
export const SyncStudentWeeksJobDef = JobDef.define({
  name: 'syncStudentWeeks',
  label: 'Записать недели студентов в polis',
  description:
    'Раз в 10 минут: прошедшая неделя студента — по записи в цель каждого учебного проекта, где он сделал шаги, и одна в цель студента, без минут; конец урока ещё ждёт polis — запись ждёт его до конца понедельника; начатое и не подтверждённое — повтор до следующего понедельника, потом пропуск с записью в журнал.',
  schedule: {
    kind: 'interval',
    intervalMs: 10 * MINUTE_MS,
    alignUtc: true,
  },
  scans: [StudentReportArDef],
  calls: [],
  emits: [],
});

/** Модуль потоков вместе с недельными заданиями: в сборке их пока нет. */
export const WeeksModuleDef = ModuleDef.define({
  name: StreamModuleDef.name,
  label: StreamModuleDef.label,
  description: StreamModuleDef.description,
  dependsOn: StreamModuleDef.dependsOn,
  aggregates: StreamModuleDef.aggregates,
  useCases: StreamModuleDef.useCases,
  reactions: StreamModuleDef.reactions,
  jobs: [
    ...StreamModuleDef.jobs,
    SyncStreamWeeksJobDef,
    SyncStudentWeeksJobDef,
  ],
});
