import {
  GetStreamUcDef,
  GetStudentProgressUcDef,
  type ModuleOutcome,
  StudentErrors,
} from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { StudentCardScreenDef, StudentOutcomeScreenDef } from '@o-scl/ui';
import { type DomainError, err, ok, type Result } from 'dmg-core';
import {
  type ActionSteps,
  type AvailabilityFns,
  type DataOf,
  type LoadContext,
  ScreenCode,
  type Transition,
} from 'dmg-ui';
import type { MentoringSubject } from '../mentoring-subject';
import { OutcomeAvailability } from './outcome-availability';
import { StudentOutcomeStanding } from './student-outcome-standing';

type Screen = typeof StudentOutcomeScreenDef;
type Params = LoadContext<Screen, MentoringSubject>['params'];

/** Итоги экрана: действие → итог домена. */
const OUTCOME_OF: Readonly<
  Record<'advanced' | 'notAdvanced' | 'unfinished', ModuleOutcome>
> = {
  advanced: 'advanced',
  notAdvanced: 'not_advanced',
  unfinished: 'unfinished',
};

/**
 * Код экрана «Итог»: права — `canManage` потока адреса, положение записи —
 * ответ `GetStudentProgressUcDef`; экран ничего не считает за домен (D-72,
 * DOM-18). Запись другого потока, чем в адресе, — «студент не найден»: права
 * проверены на адресный поток, и чужая запись под них не подпадает. Три
 * итога — один комплект и для постановки, и для смены. После успеха — карточка студентов: следующий студент, если
 * адрес его назвал (итоги ставят подряд), иначе текущий; «К студенту» ведёт на
 * текущего. Человек в адресе — пришли из карточки «по человеку»: и возврат, и
 * переход после успеха — в неё. Отказы домена, о которых
 * кнопка не знала, перехвачены: адрес перечитывается и показывает новое
 * положение.
 *
 * @see ./student-outcome.scode.test.ts
 */
export class StudentOutcomeScreenCode extends ScreenCode<
  Screen,
  MentoringSubject
> {
  override readonly actions: Partial<ActionSteps<Screen, MentoringSubject>> = {
    advanced: this.outcomeStep('advanced'),
    notAdvanced: this.outcomeStep('notAdvanced'),
    unfinished: this.outcomeStep('unfinished'),
    toStudent: {
      done: ({ params }) => this.cardOf(params, params.studentId),
    },
  };

  override readonly availability: Partial<
    AvailabilityFns<Screen, MentoringSubject>
  > = {
    advanced: ({ data }) => OutcomeAvailability.of(data),
    notAdvanced: ({ data }) => OutcomeAvailability.of(data),
    unfinished: ({ data }) => OutcomeAvailability.of(data),
  };

  override async load({
    params,
    read,
  }: LoadContext<Screen, MentoringSubject>): Promise<
    Result<DataOf<Screen>, DomainError>
  > {
    const progress = await read(GetStudentProgressUcDef, {
      studentId: params.studentId,
    });
    if (!progress.ok) return progress;
    const student = progress.value.student;
    if (student.streamId !== params.streamId) {
      return err(StudentErrors.NOT_FOUND.make());
    }
    const stream = await read(GetStreamUcDef, { streamId: params.streamId });
    if (!stream.ok) return stream;
    const canManage = stream.value.canManage;

    // Имя — украшение экрана, не условие: отказ чтения не закрывает его (ERR-07).
    const users = await read(GetUsersByIdsUcDef, { userIds: [student.userId] });
    const studentName = users.ok
      ? users.value.find((user) => user.uuid === student.userId)?.name
      : undefined;
    return ok({
      streamTitle: stream.value.title,
      ...(studentName === undefined ? {} : { studentName }),
      ...StudentOutcomeStanding.of(student),
      canManage,
    });
  }

  /** Шаги постановки итога: команда, прогресс после успеха, перечитывание при отказе. */
  private outcomeStep(
    action: keyof typeof OUTCOME_OF,
  ): ActionSteps<Screen, MentoringSubject>[typeof action] {
    return {
      command: ({ params }) => ({
        streamId: params.streamId,
        studentId: params.studentId,
        outcome: OUTCOME_OF[action],
      }),
      done: ({ params }) => this.afterOutcome(params),
      caught: ({ params }) => this.reread(params),
    };
  }

  /** После успеха — карточка следующего студента, если адрес его назвал, иначе текущего. */
  private afterOutcome(params: Params): Transition {
    return this.cardOf(params, params.nextStudentId ?? params.studentId);
  }

  /** Карточка записи `studentId` входа, откуда пришли: «по человеку» или «по потоку». */
  private cardOf(params: Params, studentId: string): Transition {
    return params.userId === undefined
      ? StudentCardScreenDef.at({ streamId: params.streamId, studentId })
      : StudentCardScreenDef.at({ userId: params.userId, studentId });
  }

  private reread(params: Params): Transition {
    return StudentOutcomeScreenDef.at(params);
  }
}
