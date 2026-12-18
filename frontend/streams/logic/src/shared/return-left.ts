import type { GetStudentProgressUcDef } from '@o-scl/domain/stream/contract';
import type { DomainError, OutputOf, Result } from 'dmg-core';
import type { ReturnLeftView } from './return-left.types';

/** Строка ухода по тому, кто его начал: сам, платформа по сроку, прочее (старое «снят ментором»). */
const HOW = { self: 'self', platform: 'lapsed', mentor: 'other' } as const;

/**
 * Как ушёл попросившийся и его прогресс — для решения ментора (дело и экран
 * просьбы) по ответу `getStudentProgress`: `abandonDetails.who` и «пройдено
 * из» модуля как есть (DOM-18). Отказ чтения или сведений нет — уход
 * нейтрально (`other`), без прогресса: решение важнее подробностей.
 */
export class ReturnLeft {
  private constructor() {}

  static of(
    progress: Result<OutputOf<typeof GetStudentProgressUcDef>, DomainError>,
  ): ReturnLeftView {
    if (!progress.ok) return { how: 'other' };
    const who = progress.value.student.abandonDetails?.who;
    const module = progress.value.progress?.module;
    return {
      how: who === undefined ? 'other' : HOW[who],
      ...(module === undefined
        ? {}
        : { progress: { completed: module.completed, total: module.total } }),
    };
  }
}
