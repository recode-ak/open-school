import {
  ProgramTitle,
  StudyRecordStates,
  StudyStatus,
  Visible,
} from '@o-scl/fe-app';
import {
  StreamCardScreenDef,
  StudentHistoryScreenDef,
  StudentOutcomeScreenDef,
  StudyHubScreenDef,
  StudyProgressScreenDef,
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
import { ProgressSource } from './progress-source';

type Progress = typeof StudyProgressScreenDef;
type ProgressData = DataOf<Progress>;

/**
 * Код общего экрана прогресса студента: адрес — запись студента, поток
 * берётся из её прогресса; статус и паузы в потоке — `StudyStatus` по
 * карточке и паузе записи. Видят все; аудиторию и имя даёт
 * `ProgressSource`, состояние записи — `StudyRecordStates` (то же, что в
 * хабе). Числа переносит домен, экран чистит названия проекта и урока;
 * проценты полос и слова диапазонов времени считает вид. «Итог» — только ментору потока и
 * не выбывшему, «История шагов» — всем (история публична), «К учёбе» — только
 * студенту.
 *
 * @see ./study-progress.scode.test.ts
 */
export class StudyProgressScreenCode extends ScreenCode<
  Progress,
  LearningSubject
> {
  override readonly actions: Partial<ActionSteps<Progress, LearningSubject>> = {
    toStudy: {
      done: ({ data }) => StudyHubScreenDef.at({ streamId: data.streamId }),
    },
    toStream: {
      done: ({ data }) => StreamCardScreenDef.at({ streamId: data.streamId }),
    },
    result: {
      done: ({ params, data }) =>
        StudentOutcomeScreenDef.at({
          streamId: data.streamId,
          studentId: params.studentId,
        }),
    },
    history: {
      done: ({ params, data }) =>
        StudentHistoryScreenDef.at({
          streamId: data.streamId,
          studentId: params.studentId,
        }),
    },
    mainMenu: { done: () => StudyProgressScreenDef.exits.mainMenu.with() },
  };

  override readonly availability: Partial<
    AvailabilityFns<Progress, LearningSubject>
  > = {
    toStudy: ({ data }) => Visible.when(data.audience === 'student'),
    result: ({ data }) =>
      Visible.when(data.audience === 'mentor' && data.student.state !== 'left'),
  };

  override async load({
    params,
    read,
  }: LoadContext<Progress, LearningSubject>): Promise<
    Result<ProgressData, DomainError>
  > {
    const source = await ProgressSource.read(read, params.studentId);
    if (!source.ok) return source;
    const { audience, streamId, student, calc, title, name } = source.value;
    const card = calc.card;
    const state = StudyRecordStates.of(student, calc.awaitsOutcome);
    const project = card.currentProject;
    return ok({
      audience,
      streamId,
      student: {
        ...(name === undefined ? {} : { name }),
        state,
        signs: student.outcome.signs,
      },
      ...StudyStatus.of(state, card, calc.pause),
      progress: {
        title,
        module: { completed: calc.module.completed, total: calc.module.total },
        projects: {
          completed: calc.projects.completed,
          total: calc.projects.total,
        },
        ...(project === undefined
          ? {}
          : {
              currentProject: {
                title: ProgramTitle.clean(project.title),
                completed: project.progress.completed,
                total: project.progress.total,
              },
            }),
        ...(card.currentLesson === undefined
          ? {}
          : {
              currentLesson: {
                title: ProgramTitle.clean(card.currentLesson.title),
              },
            }),
        ...(card.medianTimeMinutes === null
          ? {}
          : { medianMinutes: card.medianTimeMinutes }),
        stepTimes: card.stepTimeBands,
        enrolledAt: student.enrolledAt,
        ...(calc.days === undefined ? {} : { days: calc.days }),
        sessions: {
          count: card.sessions.count,
          closed: card.sessions.closed,
          unclosed: card.sessions.unclosed,
        },
      },
    });
  }
}
