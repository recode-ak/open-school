import type { GetStudentProgressUcDef } from '@o-scl/domain/stream/contract';
import type { DomainError, OutputOf, Result } from 'dmg-core';
import type {
  LeftHow,
  LeftRecord,
  ReturnLeftView,
  ReturnProgress,
} from './return-left.types';

/** Строка ухода по тому, кто его начал: сам, платформа по сроку, прочее (старое «снят ментором»). */
const HOW = { self: 'self', platform: 'lapsed', mentor: 'other' } as const;

type Progress = Result<OutputOf<typeof GetStudentProgressUcDef>, DomainError>;

/**
 * Как ушёл и прогресс ушедшего — одно знание для карточки потока (своя
 * запись) и решения ментора (задача и экран просьбы): `abandonDetails.who` и
 * «пройдено из» модуля как есть (DOM-18). Сведений об уходе нет — нейтрально
 * (`other`); отказ чтения прогресса — без прогресса: решение важнее
 * подробностей. Молчащий сервис сюда не доходит: им отказывает вызывающий.
 */
export class ReturnLeft {
  private constructor() {}

  /** Как ушёл — по записи. */
  static how(record: LeftRecord | undefined): LeftHow {
    const who = record?.abandonDetails?.who;
    return who === undefined ? 'other' : HOW[who];
  }

  /** «Пройдено из» модуля по ответу `getStudentProgress`; отказ или расчётов нет — нет. */
  static progress(progress: Progress | undefined): ReturnProgress | undefined {
    const module = progress?.ok ? progress.value.progress?.module : undefined;
    return module === undefined
      ? undefined
      : { completed: module.completed, total: module.total };
  }

  /** Как ушёл и прогресс по одному ответу `getStudentProgress` (запись в нём же). */
  static of(progress: Progress): ReturnLeftView {
    const done = ReturnLeft.progress(progress);
    return {
      how: ReturnLeft.how(progress.ok ? progress.value.student : undefined),
      ...(done === undefined ? {} : { progress: done }),
    };
  }
}
