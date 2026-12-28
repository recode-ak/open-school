import { GetModulePrerequisiteUcDef } from '@o-scl/domain/course/contract';
import { allowAll, F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { ENROLLMENT_KEY_MEANING } from '../../shared/stream-fields';
import { StreamErrors } from '../../stream/stream.errors';
import { StudentArDef } from '../student.ar';
import { StudentErrors } from '../student.errors';
import { StudentEvents } from '../student.events';
import { StudentRules } from '../student.rules';
import {
  STUDENT_POLIS_CALLS,
  STUDENT_POLIS_REFUSALS,
} from '../student-polis.const';

/** Исход ввода кодового слова: записан, подана заявка или слово неверно. */
const EnrollOutcomeVo = v.variant('outcome', [
  v.object({
    outcome: v.pipe(v.literal('enrolled'), v.description('Исход: записан')),
    studentId: F.uuid('записи студента'),
  }),
  v.object({
    outcome: v.pipe(
      v.literal('requested'),
      v.description('Исход: поток идёт — подана заявка ментору'),
    ),
    studentId: F.uuid('записи-заявки'),
  }),
  v.object({
    outcome: v.pipe(
      v.literal('wrong_key'),
      v.description('Исход: неверное кодовое слово, попытка учтена'),
    ),
    attemptsLeft: F.int('оставшихся попыток'),
    lockedUntil: v.optional(F.timestamp('окончания блокировки записи')),
  }),
]);

/**
 * Зачисление на поток в наборе или заявка в идущий: студент — сам вызывающий
 * (`userId` не во входе), поэтому `allowAll`. В наборе — запись `enrolled`
 * (ушедший до старта — та же запись снова, `reenroll`), в идущем — заявка
 * `requested`, решение за ментором.
 */
export const EnrollStudentUcDef = UseCaseDef.define({
  name: 'enrollStudent',
  label: 'Записаться на поток',
  description:
    'Зачисляет вызывающего на поток в наборе или подаёт заявку в идущий: проверяет, что он не выбывал из идущего потока, не проходил поток, не ждёт решения по заявке и не учится в этом потоке, блокировку после неверных слов, допуск к модулю и наличие шагов; кодовое слово сверяет последним. Ушедший из потока в наборе записывается снова той же записью.',
  type: 'command',
  aggregate: StudentArDef,
  callers: ['user'],
  visible: true,
  policy: allowAll,
  // Закрытому потоку слово не важно — это правило первое; ментору не важно
  // ни слово, ни остальное — второе. Затем окончательные факты о записях
  // этого потока (выбывал из идущего, прошёл, ждёт заявка, уже учится) — раньше временной блокировки.
  // Дальше: попытки, допуск, шаги; слово сверяется в
  // `execute` последним, отказ правила попытку не тратит.
  rules: [
    StudentRules.rules.streamOpen,
    StudentRules.rules.notStreamMentor,
    StudentRules.rules.noBegun,
    StudentRules.rules.notLeftThisStream,
    StudentRules.rules.notFinishedThisStream,
    StudentRules.rules.noPendingRequest,
    StudentRules.rules.notStudyingThisStream,
    StudentRules.rules.attemptsAvailable,
    StudentRules.rules.prerequisitePassed,
    StudentRules.rules.streamHasSteps,
  ],
  calls: [...STUDENT_POLIS_CALLS, GetModulePrerequisiteUcDef],
  input: v.object({
    streamId: F.uuid('потока'),
    enrollmentKey: F.meaning(
      F.sensitive(
        v.pipe(
          v.optional(v.string()),
          v.description('Кодовое слово потока, если оно задано'),
        ),
      ),
      {
        label: ENROLLMENT_KEY_MEANING.label,
        hint: 'Слово выдаёт ментор потока — символ в символ',
      },
    ),
  }),
  output: EnrollOutcomeVo,
  errors: [
    StudentErrors.POLIS_PENDING,
    StreamErrors.POLIS_PENDING,
    StudentErrors.POLIS_SILENT,
    ...STUDENT_POLIS_REFUSALS,
    StreamErrors.NOT_FOUND,
    StudentErrors.ENROLLMENT_CLOSED,
    StudentErrors.LEFT_THIS_STREAM,
    StudentErrors.FINISHED_THIS_STREAM,
    StudentErrors.REQUEST_PENDING,
    StudentErrors.STUDYING_THIS_STREAM,
    StudentErrors.TOO_MANY_ATTEMPTS,
    StudentErrors.MENTOR_CANNOT_ENROLL,
    StudentErrors.PREREQUISITE_NOT_PASSED,
    StudentErrors.NO_STEPS,
  ],
  emits: [StudentEvents.enrolled, StudentEvents.requested],
});
