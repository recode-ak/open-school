import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { CardGuard, Silence, Visible } from '@o-scl/fe-app';
import {
  StepDoneScreenDef,
  StudyHubScreenDef,
  StudyStepScreenDef,
} from '@o-scl/ui';
import { type DomainError, ok, type Result } from 'dmg-core';
import {
  type ActionSteps,
  type AvailabilityFns,
  type DataOf,
  type LoadContext,
  ScreenCode,
} from 'dmg-ui';
import type { LearningSubject } from './learning-subject';
import { type StepAddress, StepCard, type StepData } from './step-card';

type Step = typeof StudyStepScreenDef;
type StudyStepExtra = Pick<DataOf<Step>, 'closedElsewhere'>;

/**
 * Код шага занятия — прохождение. Данные — общая карточка шага (`StepCard`),
 * кнопки — только занятия: на текущем шаге живой записи занятие идёт —
 * «✅ Выполнено» (`completeStep`, переход по уровню завершения) и
 * «⏹ Завершить занятие», нет — «▶️ Начать занятие». Не текущий шаг —
 * «К текущему шагу» в занятии; текущего нет — «Моя учёба».
 *
 * @see ./study-step.scode.test.ts
 */
export class StudyStepScreenCode extends ScreenCode<Step, LearningSubject> {
  override readonly actions: Partial<ActionSteps<Step, LearningSubject>> = {
    complete: {
      command: ({ params, data }) => ({
        ...StepCard.sessionInput(params, data, 'studyStep'),
        stepId: params.stepId,
      }),
      done: ({ params }, result) => {
        switch (result.level) {
          case 'step':
            return StudyStepScreenCode.stepAt(params, result.currentStepId);
          case 'lesson':
            return StepDoneScreenDef.at({
              streamId: params.streamId,
              level: 'lesson',
              projectId: params.projectId,
              lessonId: result.completedLessonId,
            });
          case 'project':
            return StepDoneScreenDef.at({
              streamId: params.streamId,
              level: 'project',
              projectId: result.completedProjectId,
              lessonId: params.lessonId,
            });
          case 'stream':
            return StepDoneScreenDef.at({
              streamId: params.streamId,
              level: 'program',
              projectId: params.projectId,
              lessonId: params.lessonId,
            });
          case 'already_completed':
            return StudyStepScreenCode.stepAt(params, params.stepId);
        }
      },
    },
    begin: {
      command: ({ params, data }) =>
        StepCard.sessionInput(params, data, 'studyStep'),
      done: ({ params }, result) => {
        const step = StudyStepScreenCode.stepAt(
          params,
          params.stepId,
          result.closedElsewhere?.streamId,
        );
        return result.pauseEnded === undefined
          ? step
          : { to: step, note: StudyStepScreenDef.notes.pauseEnded.with() };
      },
    },
    end: {
      command: ({ params, data }) =>
        StepCard.sessionInput(params, data, 'studyStep'),
      done: ({ params }) => StudyHubScreenDef.at({ streamId: params.streamId }),
    },
    toCurrent: {
      done: ({ params, data }) => {
        const current = CardGuard.required(
          data.currentStep,
          'studyStep',
          'текущего шага',
        );
        return StudyStepScreenCode.stepAt(
          {
            ...params,
            projectId: current.projectId,
            lessonId: current.lessonId,
          },
          current.stepId,
        );
      },
    },
    toStudy: {
      done: ({ params }) => StudyHubScreenDef.at({ streamId: params.streamId }),
    },
  };

  override readonly availability: Partial<
    AvailabilityFns<Step, LearningSubject>
  > = {
    complete: ({ data }) =>
      Visible.when(data.step?.completion?.sessionOpen === true),
    end: ({ data }) =>
      Visible.when(data.step?.completion?.sessionOpen === true),
    begin: ({ data }) =>
      Visible.when(data.step?.completion?.sessionOpen === false),
    toCurrent: ({ data }) => Visible.when(data.currentStep !== undefined),
    toStudy: ({ data }) =>
      Visible.when(
        data.step?.completion === undefined && data.currentStep === undefined,
      ),
  };

  /**
   * Карточка шага плюс название потока, где занятие закрыто началом или
   * возвратом этого занятия, если оно названо в адресе. Отказ чтения названия
   * строки не даёт: экран остаётся рабочим; молчит сервис — отказ. Свой поток
   * не читается — закрыть в нём нечего.
   */
  override async load({
    params,
    read,
    context,
  }: LoadContext<Step, LearningSubject>): Promise<
    Result<StepData & StudyStepExtra, DomainError>
  > {
    const card = await StepCard.load(
      read,
      context.subject?.uuid,
      params,
      'studyStep',
    );
    if (
      !card.ok ||
      card.value.step === undefined ||
      params.closedStreamId === undefined ||
      params.closedStreamId === params.streamId
    ) {
      return card;
    }
    const closed = await read(GetStreamUcDef, {
      streamId: params.closedStreamId,
    });
    if (!closed.ok) return Silence.is(closed.error) ? closed : card;
    return ok({
      ...card.value,
      closedElsewhere: { streamTitle: closed.value.title },
    });
  }

  /**
   * Адрес шага из четырёх полей: `closedStreamId` живёт только на экране, куда
   * его положило действие занятия, и дальше по шагам не едет.
   */
  private static stepAt(
    address: StepAddress,
    stepId: string,
    closedStreamId?: string,
  ) {
    return StudyStepScreenDef.at({
      streamId: address.streamId,
      projectId: address.projectId,
      lessonId: address.lessonId,
      stepId,
      ...(closedStreamId === undefined ? {} : { closedStreamId }),
    });
  }
}
