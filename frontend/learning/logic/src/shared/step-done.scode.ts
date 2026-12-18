import { CardGuard, ProgramTitle, Visible } from '@o-scl/fe-app';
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
import { ProgramSource } from './program-source';

type Done = typeof StepDoneScreenDef;
type DoneData = DataOf<Done>;

/**
 * Код экрана «шаг завершён»: уровень завершения и адрес пришли в
 * параметрах, остальное экран считает заново. Уровень проверяется по снимку
 * потока: урока или проекта нет — данных нет (адрес устарел), а не ошибка;
 * прогресс — из дерева (DOM-18), поэтому старая ссылка открывается так же, как
 * свежая, а `next` — текущий шаг дерева. `next` есть только у живой записи:
 * ушедшему студенту итог виден, а идти ему некуда. Дальше ведёт занятие:
 * идёт — «Следующий урок» или «Завершить занятие», закрыто — «Начать
 * занятие» на `next` (кончило паузу — с заметкой); без `next` — «Моя учёба».
 *
 * @see ./step-done.scode.test.ts
 */
export class StepDoneScreenCode extends ScreenCode<Done, LearningSubject> {
  override readonly actions: Partial<ActionSteps<Done, LearningSubject>> = {
    nextLesson: {
      done: ({ params, data }) =>
        StepDoneScreenCode.toNext(params.streamId, data),
    },
    nextProject: {
      done: ({ params, data }) =>
        StepDoneScreenCode.toNext(params.streamId, data),
    },
    begin: {
      command: StepDoneScreenCode.sessionInput,
      done: ({ params, data }, result) => {
        const step = StepDoneScreenCode.toNext(
          params.streamId,
          data,
          result.closedElsewhere?.streamId,
        );
        // Занятие кончило паузу — заметка над шагом, как у хаба (SC-8).
        return result.pauseEnded === undefined
          ? step
          : { to: step, note: StepDoneScreenDef.notes.pauseEnded.with() };
      },
    },
    end: {
      command: StepDoneScreenCode.sessionInput,
      done: ({ params }) => StudyHubScreenDef.at({ streamId: params.streamId }),
    },
    toStudy: {
      done: ({ params }) => StudyHubScreenDef.at({ streamId: params.streamId }),
    },
  };

  override readonly availability: Partial<
    AvailabilityFns<Done, LearningSubject>
  > = {
    nextLesson: ({ data }) =>
      Visible.when(
        data.done?.next !== undefined &&
          data.done.level === 'lesson' &&
          data.done.sessionOpen,
      ),
    nextProject: ({ data }) =>
      Visible.when(
        data.done?.next !== undefined &&
          data.done.level === 'project' &&
          data.done.sessionOpen,
      ),
    begin: ({ data }) =>
      Visible.when(
        data.done?.next !== undefined && data.done.sessionOpen === false,
      ),
    end: ({ data }) => Visible.when(data.done?.sessionOpen === true),
    toStudy: ({ data }) => Visible.when(data.done?.next === undefined),
  };

  override async load({
    params,
    read,
    context,
  }: LoadContext<Done, LearningSubject>): Promise<
    Result<DoneData, DomainError>
  > {
    const source = await ProgramSource.read(
      read,
      context.subject?.uuid,
      params.streamId,
    );
    if (!source.ok) return source;
    if (source.value.audience !== 'student') return ok({});
    const tree = CardGuard.required(
      source.value.tree,
      'stepDone',
      'дерева прогресса',
    );
    const module = CardGuard.required(
      source.value.module,
      'stepDone',
      'прогресса модуля',
    );
    const next = source.value.currentStep();
    const studentId = CardGuard.required(
      source.value.student,
      'stepDone',
      'записи студента',
    ).uuid;
    const sessionOpen = source.value.session?.open !== undefined;
    switch (params.level) {
      case 'lesson': {
        const lesson = source.value.lesson(params.projectId, params.lessonId);
        if (lesson === undefined) return ok({});
        if (
          tree.lesson(params.projectId, params.lessonId)?.status !== 'completed'
        ) {
          return ok({ stale: true });
        }
        return ok({
          done: {
            level: 'lesson',
            title: ProgramTitle.clean(lesson.lesson.lessonTitle),
            module,
            project: CardGuard.required(
              tree.projectSteps(params.projectId),
              'stepDone',
              'прогресса проекта',
            ),
            ...(next === undefined ? {} : { next }),
            studentId,
            sessionOpen,
          },
        });
      }
      case 'project': {
        const project = source.value.project(params.projectId);
        if (project === undefined) return ok({});
        if (tree.project(params.projectId)?.status !== 'completed') {
          return ok({ stale: true });
        }
        return ok({
          done: {
            level: 'project',
            title: ProgramTitle.clean(project.project.projectTitle),
            module,
            ...(next === undefined ? {} : { next }),
            studentId,
            sessionOpen,
          },
        });
      }
      case 'program': {
        if (tree.current() !== undefined) return ok({ stale: true });
        const closed = source.value.session?.last;
        return ok({
          done: {
            level: 'program',
            module,
            studentId,
            sessionOpen,
            ...(closed?.closedBy === 'program_end'
              ? {
                  closed: {
                    durationMinutes: closed.durationMinutes,
                    steps: closed.steps,
                  },
                }
              : {}),
          },
        });
      }
    }
  }

  /** Вход действий занятия: запись студента из данных итога, поток из адреса. */
  private static sessionInput({
    params,
    data,
  }: {
    readonly params: { readonly streamId: string };
    readonly data: DoneData;
  }): { readonly studentId: string; readonly streamId: string } {
    return {
      studentId: CardGuard.required(
        data.done?.studentId,
        'stepDone',
        'записи студента',
      ),
      streamId: params.streamId,
    };
  }

  /** Переход «Следующий урок» и «Начать занятие»: текущий шаг — он же `next`. */
  private static toNext(
    streamId: string,
    data: DoneData,
    closedStreamId?: string,
  ) {
    const next = CardGuard.required(
      data.done?.next,
      'stepDone',
      'следующего шага',
    );
    return StudyStepScreenDef.at({
      streamId,
      projectId: next.projectId,
      lessonId: next.lessonId,
      stepId: next.stepId,
      ...(closedStreamId === undefined ? {} : { closedStreamId }),
    });
  }
}
