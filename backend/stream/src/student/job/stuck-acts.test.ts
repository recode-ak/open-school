import { describe, expect, it } from 'bun:test';
import type { StreamMark, StudentMark } from '@o-scl/domain/stream';
import { STREAM, STUDENT, T0, USER } from '../uc/student-uc.fixture';
import { StuckActs } from './stuck-acts';

// Какими словами администратору названо действие. Когда ошибка уходит и
// сколько раз — `finish-polis-steps.job.test.ts`.

const HOUR = 60 * 60_000;
const NOW = T0 + 2 * HOUR;

type StreamAct = NonNullable<StreamMark['begun']>['action'];
type StudentAct = NonNullable<StudentMark['begun']>['action'];

const streamMark = (action?: StreamAct): StreamMark => ({
  uuid: STREAM,
  schoolId: STREAM,
  title: 'Основы',
  version: 1,
  ...(action && { begun: { action, at: T0, by: USER, calledAt: T0 } }),
});
const studentMark = (action: StudentAct): StudentMark => ({
  uuid: STUDENT,
  streamId: STREAM,
  userId: USER,
  version: 1,
  begun: { action, at: T0, calledAt: T0 },
});
const said = (act: string) => [
  `Начатое действие не доводится: ${act} «Основы» висит 2 ч`,
];

describe('StuckActs — действие словами администратора', () => {
  it.each<[StreamAct, string]>([
    ['create', 'создание потока'],
    ['activate', 'запуск потока'],
    ['complete', 'завершение потока'],
  ])('поток: %s — «%s»', (action, words) => {
    const acts = new StuckActs([streamMark(action)], [], NOW).all();

    expect(acts.map(({ text }) => text)).toEqual(said(words));
  });

  it.each<[StudentAct, string]>([
    ['enroll', 'запись в поток'],
    ['reenroll', 'запись в поток'],
    ['approve', 'приём по заявке в поток'],
    ['reinstate', 'возврат в поток'],
    ['drop', 'выход студента из потока'],
    ['abandon', 'запись «перестал учиться» в потоке'],
    ['advance', 'исход студента в потоке'],
    ['notAdvance', 'исход студента в потоке'],
    ['markUnfinished', 'исход студента в потоке'],
  ])('студент: %s — «%s»', (action, words) => {
    const acts = new StuckActs(
      [streamMark()],
      [studentMark(action)],
      NOW,
    ).all();

    expect(acts.map(({ text }) => text)).toEqual(said(words));
  });
});
