import { beforeEach, describe, expect, it } from 'bun:test';
import { StreamModuleDef } from '@o-scl/domain/stream/contract';
import type { Caller } from 'dmg-core';
import { expectOk } from 'dmg-core/testing';
import type { StreamUser } from '../../stream.module';
import { GetStudentInStreamUc } from './get-student-in-stream.uc';
import {
  makeEnv,
  owner,
  REQ,
  STREAM,
  STUDENT,
  stranger,
  studentState,
} from './student-uc.fixture';

// Своя запись в потоке — для карточки (`canChooseNext`) и экрана «Что дальше?».
// Нет записи — пустой ответ, не ошибка. Запись выбирает `OwnStudentDqs`: та же
// самая новая запись потока, что и в `setNextPreference`; выбор среди записей,
// чужие потоки и статусы — `own-student.dqs.test.ts`.

let env: ReturnType<typeof makeEnv>;
const ask = (caller: Caller<StreamUser> = owner, streamId = STREAM) =>
  new GetStudentInStreamUc(env.deps, StreamModuleDef).handle(
    { streamId },
    caller,
    REQ,
  );

beforeEach(() => {
  env = makeEnv();
});

describe('GetStudentInStreamUc', () => {
  it('своя запись потока: вид студента с исходом и выбором', async () => {
    env.seedStudents(
      studentState('advanced', {
        completionDetails: { nextPreference: 'wants_repeat' },
      }),
    );

    const res = expectOk(await ask());

    expect(res.student).toMatchObject({
      uuid: STUDENT,
      streamId: STREAM,
      status: 'advanced',
      passed: true,
      outcome: { category: 'completed' },
      completionDetails: { nextPreference: 'wants_repeat' },
    });
  });

  it('ушедший с просьбой вернуться: ждёт — дата подачи; прошлый отказ — дата и причина (сам человек)', async () => {
    env.seedStudents(
      studentState('abandoned', {
        abandonDetails: { who: 'self', cause: 'voluntary' },
        returnRequest: {
          at: 30,
          leftAt: 10,
          declined: { at: 20, reason: 'Поток ушёл далеко вперёд' },
        },
      }),
    );

    const res = expectOk(await ask());

    expect(res.returnRequest).toEqual({
      pendingAt: 30,
      lastDecline: { at: 20, reason: 'Поток ушёл далеко вперёд' },
    });
  });

  it('просьба отклонена — только прошлый отказ; просьб не было — поля нет', async () => {
    env.seedStudents(
      studentState('abandoned', {
        returnRequest: {
          at: 10,
          leftAt: 5,
          declined: { at: 20, reason: 'Нет' },
        },
      }),
    );
    expect(expectOk(await ask()).returnRequest).toEqual({
      lastDecline: { at: 20, reason: 'Нет' },
    });

    env = makeEnv();
    env.seedStudents(studentState('abandoned'));
    expect('returnRequest' in expectOk(await ask())).toBe(false);
  });

  it('записи в потоке нет — пустой ответ, не ошибка', async () => {
    env.seedStudents();

    expect(expectOk(await ask())).toEqual({});
  });

  it('чужой вызывающий не видит запись владельца', async () => {
    env.seedStudents(studentState('advanced'));

    expect(expectOk(await ask(stranger))).toEqual({});
  });
});
