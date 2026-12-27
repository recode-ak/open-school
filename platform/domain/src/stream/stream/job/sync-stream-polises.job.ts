import { GetModuleTitleUcDef } from '@o-scl/domain/course/contract';
import {
  AddParticipantUcDef,
  CloseEnrollmentUcDef,
  EndParticipationUcDef,
  EnterPolisUcDef,
  FoundPolisUcDef,
  GetParticipantsUcDef,
  GetPolisUcDef,
  JoinPolisUcDef,
  LeaveParticipationUcDef,
  OpenEnrollmentUcDef,
  SetOutcomeUcDef,
} from '@o-scl/domain/polis/contract';
import {
  CompleteProjectUcDef,
  CreateProjectUcDef,
  GetProjectUcDef,
} from '@o-scl/domain/projects/contract';
import { JobDef } from 'dmg-core';
import { StudentArDef } from '../../student/student.ar';
import { StreamArDef } from '../stream.ar';

const EVERY_MS = 5 * 60_000;

/**
 * Сверка потоков школы с их полисами: каждый поток — проект-полис внутри U7
 * School, студенты — его участники. Чего polis не знает, видно из сравнения
 * (`StreamPolisDcs`), поэтому очереди отправок нет: сбой связи и оборванный
 * прогон досылает следующий. Каждый шаг — от имени того, кто сделал это в
 * школе. Школа без настройки polis не сверяется.
 */
export const SyncStreamPolisesJobDef = JobDef.define({
  name: 'syncStreamPolises',
  label: 'Сверить потоки с polis',
  description:
    'При старте и раз в 5 минут досылает в polis то, что изменилось в потоках: заводит полис и проект потока, открывает и закрывает набор, вносит приходы, уходы и исходы студентов, закрывает проект завершённого потока. Молчит polis — школа работает, изменения дойдут следующим прогоном.',
  schedule: { kind: 'interval', intervalMs: EVERY_MS, runAtStart: true },
  scans: [StreamArDef, StudentArDef],
  calls: [
    GetModuleTitleUcDef,
    GetPolisUcDef,
    GetParticipantsUcDef,
    GetProjectUcDef,
    FoundPolisUcDef,
    CreateProjectUcDef,
    EnterPolisUcDef,
    OpenEnrollmentUcDef,
    JoinPolisUcDef,
    AddParticipantUcDef,
    LeaveParticipationUcDef,
    EndParticipationUcDef,
    CloseEnrollmentUcDef,
    SetOutcomeUcDef,
    CompleteProjectUcDef,
  ],
  emits: [],
});
