import type { StepView } from '@o-scl/domain/course/contract';
import {
  type GetStreamStepUcDef as GetStreamStepUc,
  GetStreamStepUcDef,
} from '@o-scl/domain/stream/contract';
import { CardGuard, ProgramTitle } from '@o-scl/fe-app';
import type { ProgramPlaceData, ProgramStepScreenDef } from '@o-scl/ui';
import {
  type DomainError,
  type InputOf,
  type OutputOf,
  ok,
  type Result,
} from 'dmg-core';
import type { DataOf } from 'dmg-ui';
import { type ProgramRead, ProgramSource } from './program-source';
import type { ProgramTree } from './program-tree';

/** Данные карточки шага — общие у `programStep` и `studyStep` (`ProgramStepData`). */
export type StepData = DataOf<typeof ProgramStepScreenDef>;
type Card = NonNullable<StepData['step']>;
type StepPlace = Card['place'];
type StepBody = Card['body'];

/** Адрес шага — параметры обоих экранов карточки. */
export type StepAddress = {
  readonly streamId: string;
  readonly projectId: string;
  readonly lessonId: string;
  readonly stepId: string;
};

/** Чтение карточки: чтения программы и тело шага. */
export type StepRead = ProgramRead &
  ((
    uc: typeof GetStreamStepUc,
    input: InputOf<typeof GetStreamStepUc>,
  ) => Promise<Result<OutputOf<typeof GetStreamStepUc>, DomainError>>);

/** Предел названия предка в крошках: длиннее — обрезано по слову. */
const MAX_CRUMB_LENGTH = 34;

/**
 * Карточка шага: одна загрузка на два экрана — шаг программы (чтение) и шаг
 * занятия (прохождение); статусы не пересчитываются (DOM-18). Гостю, шагу не
 * из снимка и закрытому деревом шагу данных нет; `completion` — только на
 * текущем шаге живой записи. Кнопки выбирает код экрана.
 *
 * @see ./study-step.scode.test.ts
 */
export class StepCard {
  private constructor() {}

  /** Данные карточки по адресу шага; `screen` — имя экрана для сообщений охраны. */
  static async load(
    read: StepRead,
    subject: string | undefined,
    params: StepAddress,
    screen: string,
  ): Promise<Result<StepData, DomainError>> {
    const source = await ProgramSource.read(read, subject, params.streamId);
    if (!source.ok) return source;
    const currentStep = StepCard.currentStep(source.value, params);
    const at = source.value.step(
      params.projectId,
      params.lessonId,
      params.stepId,
    );
    if (at === undefined || source.value.audience === 'guest') {
      return ok(currentStep === undefined ? {} : { currentStep });
    }
    const tree =
      source.value.audience === 'student'
        ? CardGuard.required(source.value.tree, screen, 'уровня программы')
        : undefined;
    const place =
      tree === undefined
        ? at.place
        : StepCard.openPlace(tree, params, at.place);
    if (place === undefined) {
      return ok(currentStep === undefined ? {} : { currentStep });
    }
    const step = await read(GetStreamStepUcDef, {
      streamId: params.streamId,
      stepId: params.stepId,
    });
    if (!step.ok) return step;
    const card: Card = {
      crumbs: [
        {
          level: 'project',
          title: StepCard.crumb(at.project.projectTitle),
          position: at.projectPlace.position,
        },
        {
          level: 'lesson',
          title: StepCard.crumb(at.lesson.lessonTitle),
          position: at.lessonPlace.position,
        },
      ],
      title: ProgramTitle.clean(step.value.description),
      place,
      body: StepCard.body(step.value),
    };
    if (tree === undefined) {
      return ok({
        step: card,
        ...(currentStep === undefined ? {} : { currentStep }),
      });
    }
    const node = CardGuard.required(
      tree.step(params.projectId, params.lessonId, params.stepId),
      screen,
      'шага дерева',
    );
    const lesson = CardGuard.required(
      tree.lesson(params.projectId, params.lessonId),
      screen,
      'урока дерева',
    );
    const student = source.value.student;
    return ok({
      step: {
        ...card,
        status: node.status,
        ...(source.value.stopped(node.status) ? { stopped: true } : {}),
        lessonProgress: {
          completed: lesson.completedSteps,
          total: lesson.totalSteps,
        },
        ...(student?.inProgress === true && node.status === 'current'
          ? {
              completion: {
                studentId: student.uuid,
                sessionOpen: source.value.session?.open !== undefined,
                ...(source.value.pauseLastDay === undefined
                  ? {}
                  : { pauseLastDay: source.value.pauseLastDay }),
              },
            }
          : {}),
      },
      ...(currentStep === undefined ? {} : { currentStep }),
    });
  }

  /** Текущий шаг живой записи, когда он не совпадает с шагом карточки. */
  private static currentStep(
    source: ProgramSource,
    params: { readonly stepId: string },
  ) {
    const current = source.currentStep();
    return current === undefined || current.stepId === params.stepId
      ? undefined
      : current;
  }

  /** Место шага для студента; `undefined` — шаг закрыт деревом. */
  private static openPlace(
    tree: ProgramTree,
    params: {
      readonly projectId: string;
      readonly lessonId: string;
      readonly stepId: string;
    },
    place: ProgramPlaceData,
  ): StepPlace | undefined {
    const node = tree.step(params.projectId, params.lessonId, params.stepId);
    if (node === undefined || node.status === 'locked') return undefined;
    const next =
      place.nextId === undefined
        ? undefined
        : tree.step(params.projectId, params.lessonId, place.nextId);
    return {
      position: place.position,
      ...(place.prevId === undefined ? {} : { prevId: place.prevId }),
      ...(next === undefined || next.status === 'locked'
        ? {}
        : { nextId: next.stepId }),
    };
  }

  /** Название предка в крошке: очищено и подогнано до 34 знаков. */
  private static crumb(title: string): string {
    return ProgramTitle.fit(ProgramTitle.clean(title), MAX_CRUMB_LENGTH);
  }

  /** Тело шага: текст как есть, код с языком, файл — только именем. */
  private static body(step: StepView): StepBody {
    switch (step.kind) {
      case 'text':
        return { kind: 'text', text: step.content ?? '' };
      case 'code':
        return {
          kind: 'code',
          code: step.code,
          ...(step.language === undefined ? {} : { language: step.language }),
        };
      case 'file':
        return { kind: 'file', fileName: step.file.name };
    }
  }

  /** Карточка из данных действия: без неё действие шага — дефект кода. */
  static card(data: StepData, screen: string): Card {
    return CardGuard.required(data.step, screen, 'уровня программы');
  }

  /** Вход действий занятия: запись студента из данных шага, поток из адреса. */
  static sessionInput(
    params: { readonly streamId: string },
    data: StepData,
    screen: string,
  ): { readonly studentId: string; readonly streamId: string } {
    return {
      studentId: CardGuard.required(
        StepCard.card(data, screen).completion?.studentId,
        screen,
        'записи студента',
      ),
      streamId: params.streamId,
    };
  }
}
