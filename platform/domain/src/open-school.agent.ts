import { AgentManifest } from 'dmg-core/agent';
import { GetMeUcDef } from './member/contract';
import {
  GetStreamProgressUcDef,
  GetStudentHistoryUcDef,
  GetStudentProgressUcDef,
  GetUserStudyUcDef,
  ListOwnStudentsUcDef,
} from './stream/contract';
import { GetUsersByIdsUcDef } from './user/contract';

/** Вопросов в день гостю и студенту; день — по поясу школы. */
export const QUESTIONS_PER_DAY = 20;

/**
 * Паспорт агента: какие чтения ему открыты и куда ведут кнопки под ответом.
 * Права у операций свои — агент зовёт их от имени спросившего. Помеченное в
 * агрегате поле модель не видит.
 */
export const OpenSchoolAgentManifest = AgentManifest.define({
  operations: [
    GetMeUcDef,
    GetUsersByIdsUcDef,
    ListOwnStudentsUcDef,
    GetStudentProgressUcDef,
    GetStudentHistoryUcDef,
    GetUserStudyUcDef,
    GetStreamProgressUcDef,
  ],
  places: { study: 'Моя учёба' },
});
