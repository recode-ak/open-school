import { beforeEach, describe, expect, it } from 'bun:test';
import { openSchoolSubject } from '@o-scl/domain/member/testing';
import { StreamAr } from '@o-scl/domain/stream';
import { StreamModuleDef } from '@o-scl/domain/stream/contract';
import { UserCaller } from 'dmg-core';
import { expectOk, testUuid } from 'dmg-core/testing';
import { studentState } from '../../student/uc/student-uc.fixture';
import { GetStreamUc } from './get-stream.uc';
import {
  anonymous,
  makeEnv,
  mentor,
  moderator,
  organizer,
  otherMentor,
  REQ,
  STREAM,
  state,
  student,
  system,
} from './stream-uc.fixture';

// F-43 (D-72): UI решает по признакам готового ответа, не по `status` из view.
// canActivate/canComplete/canArchive = право управления И переход допустим по
// Def; isEnrolling — «поток в наборе» (не зависит от права управления).
// canEditDescription = право правки (ментор потока, организатор,
// модератор) И поток не в архиве; canEditEnrollment — право правки И слово правится (набор или идёт).

/** Ментор школы по списку, но не ментор этого потока. */
const schoolMentor = new UserCaller(
  openSchoolSubject({
    uuid: '99999999-9999-4999-8999-999999999990',
    school: ['MENTOR'],
  }),
);

let env: ReturnType<typeof makeEnv>;
const uc = () => new GetStreamUc(env.deps, StreamModuleDef);
beforeEach(() => {
  env = makeEnv();
});

describe('GetStreamUc — признаки для UI', () => {
  it('управляющий: признаки совпадают с вопросами Ar', async () => {
    env.streams.seed(state('enrollment'));

    const view = expectOk(await uc().handle({ streamId: STREAM }, mentor, REQ));

    const ar = StreamAr.restore(state('enrollment'));
    expect(view).toMatchObject({
      canManage: true,
      canActivate: ar.canActivate(),
      canComplete: ar.canComplete(),
      canArchive: ar.canArchive(),
      isEnrolling: ar.isEnrolling(),
    });
  });

  // Каждый признак — своя строка `canManage && …`: статус подобран так, чтобы
  // вопрос Ar был «да», а право — нет.
  it.each([
    ['enrollment', 'canActivate'],
    ['active', 'canComplete'],
    ['completed', 'canArchive'],
  ] as const)(
    'неуправляющий (чужой ментор), поток %s: %s false при допустимом переходе',
    async (status, flag) => {
      env.streams.seed(state(status));

      const view = expectOk(
        await uc().handle({ streamId: STREAM }, otherMentor, REQ),
      );

      expect(view.canManage).toBe(false);
      expect(view[flag]).toBe(false);
    },
  );

  it('студент, поток в наборе: isEnrolling true без права управления', async () => {
    env.streams.seed(state('enrollment'));

    const view = expectOk(
      await uc().handle({ streamId: STREAM }, student, REQ),
    );

    expect(view).toMatchObject({
      canManage: false,
      canActivate: false,
      isEnrolling: true,
    });
  });
});

describe('GetStreamUc — acceptsEntry: вход по записи или заявке', () => {
  it('признак от Ar, не от права: ментор и студент видят одно и то же в идущем потоке', async () => {
    env.streams.seed(state('active'));

    const asMentor = expectOk(
      await uc().handle({ streamId: STREAM }, mentor, REQ),
    );
    const asStudent = expectOk(
      await uc().handle({ streamId: STREAM }, student, REQ),
    );

    expect(asMentor.acceptsEntry).toBe(true);
    expect(asStudent.acceptsEntry).toBe(true);
  });
});

describe('GetStreamUc — isEnrolling и acceptsEntry по статусам', () => {
  it.each([
    ['enrollment', true, true],
    ['active', false, true],
    ['completed', false, false],
    ['archived', false, false],
  ] as const)(
    'статус %s: isEnrolling=%s, acceptsEntry=%s',
    async (status, isEnrolling, acceptsEntry) => {
      env.streams.seed(state(status));

      const view = expectOk(
        await uc().handle({ streamId: STREAM }, student, REQ),
      );

      expect(view).toMatchObject({ isEnrolling, acceptsEntry });
    },
  );
});

describe('GetStreamUc — canDecideRequests и canReinstate: только ментор потока', () => {
  it('ментор потока в идущем потоке: оба true', async () => {
    env.streams.seed(state('active'));

    const view = expectOk(await uc().handle({ streamId: STREAM }, mentor, REQ));

    expect(view).toMatchObject({
      canDecideRequests: true,
      canReinstate: true,
    });
  });

  it('модератор, не ментор: оба false, canManage остаётся true', async () => {
    env.streams.seed(state('active'));

    const view = expectOk(
      await uc().handle({ streamId: STREAM }, moderator, REQ),
    );

    expect(view).toMatchObject({
      canManage: true,
      canDecideRequests: false,
      canReinstate: false,
    });
  });

  it.each([
    ['студент', student],
    ['гость', anonymous],
    ['организатор школы', organizer],
    ['ментор школы, не потока', schoolMentor],
  ] as const)('%s в идущем потоке: оба false', async (_, caller) => {
    env.streams.seed(state('active'));

    const view = expectOk(await uc().handle({ streamId: STREAM }, caller, REQ));

    expect(view).toMatchObject({
      canDecideRequests: false,
      canReinstate: false,
    });
  });

  it.each(['completed', 'archived'] as const)(
    'ментор, поток %s (не идёт): canReinstate false, canDecideRequests true',
    async (status) => {
      env.streams.seed(state(status));

      const view = expectOk(
        await uc().handle({ streamId: STREAM }, mentor, REQ),
      );

      expect(view).toMatchObject({
        canDecideRequests: true,
        canReinstate: false,
      });
    },
  );

  it('признак «идёт» — от Ar, не от acceptsEntry: в наборе вход открыт, а вернуть нельзя', async () => {
    env.streams.seed(state('enrollment'));

    const view = expectOk(await uc().handle({ streamId: STREAM }, mentor, REQ));

    expect(view).toMatchObject({ acceptsEntry: true, canReinstate: false });
  });
});

describe('GetStreamUc — признаки правки', () => {
  // Матрица статусов — у `StreamAr.edit` (замки правки), роли — `StreamPolicy.canEdit`;
  // здесь — какой замок к какому признаку подключён.
  it('поток завершён: текст правится, слово — нет', async () => {
    env.streams.seed(state('completed'));

    const view = expectOk(await uc().handle({ streamId: STREAM }, mentor, REQ));

    expect(view).toMatchObject({
      canEditDescription: true,
      canEditEnrollment: false,
    });
  });

  // Право есть у ментора потока, модератора и организатора: статус закрывает
  // признак — по строке на различие вопросов Ar (`isDescriptionEditable`,
  // `isEnrollmentKeyEditable`) и на подмену роли через `||`.
  it.each([
    ['ментор потока', 'enrollment', true, true, mentor],
    ['ментор потока', 'active', true, true, mentor],
    ['ментор потока', 'completed', true, false, mentor],
    ['ментор потока', 'archived', false, false, mentor],
    ['модератор', 'archived', false, false, moderator],
    ['организатор школы', 'archived', false, false, organizer],
  ] as const)(
    '%s вправе править, статус %s: признаки правки по замкам Ar',
    async (_who, status, text, key, caller) => {
      env.streams.seed(state(status));

      const view = expectOk(
        await uc().handle({ streamId: STREAM }, caller, REQ),
      );

      expect(view).toMatchObject({
        canEditDescription: text,
        canEditEnrollment: key,
      });
    },
  );

  it('чужой ментор не вправе: оба признака false даже в наборе', async () => {
    env.streams.seed(state('enrollment'));

    const view = expectOk(
      await uc().handle({ streamId: STREAM }, otherMentor, REQ),
    );

    expect(view).toMatchObject({
      canEditDescription: false,
      canEditEnrollment: false,
    });
  });

  it('система (уведомление в место): только чтение — все признаки false', async () => {
    env.streams.seed(state('enrollment'));

    const view = expectOk(await uc().handle({ streamId: STREAM }, system, REQ));

    expect(view).toMatchObject({
      canManage: false,
      canActivate: false,
      canComplete: false,
      canArchive: false,
      canEditDescription: false,
      canEditEnrollment: false,
    });
  });

  it('организатор школы: править может, управлять потоком — нет (canManage не расширен)', async () => {
    env.streams.seed(state('enrollment'));

    const view = expectOk(
      await uc().handle({ streamId: STREAM }, organizer, REQ),
    );

    expect(view).toMatchObject({
      canManage: false,
      canActivate: false,
      canComplete: false,
      canArchive: false,
      canEditDescription: true,
      canEditEnrollment: true,
    });
  });
});

// «Пора запустить» — правило потока (`StreamAr.startDue`, ветки — в
// `stream.ar.start-due.test.ts`); здесь — проводка: день школы из зоны
// сборки, «сейчас» — часы UC. Старт фикстуры — 01.06.2026 17:00 по школе,
// «пора» — с 09:00 школы (04:00 UTC).
describe('GetStreamUc — признак «пора запустить» (startDue)', () => {
  const DUE = Date.UTC(2026, 5, 1, 4);
  const NEXT_SCHOOL_DAY = Date.UTC(2026, 5, 1, 19);

  const startDueAt = async (
    at: number,
    status: 'enrollment' | 'active' = 'enrollment',
    caller: typeof mentor | typeof anonymous = mentor,
  ) => {
    env.streams.seed(state(status));
    env.ctx.setNow(at);
    const view = expectOk(await uc().handle({ streamId: STREAM }, caller, REQ));
    return 'startDue' in view ? view.startDue : 'нет поля';
  };

  it('до момента «пора» — поля нет', async () => {
    expect(await startDueAt(DUE - 1)).toBe('нет поля');
  });

  it('в день старта с 09:00 школы — today', async () => {
    expect(await startDueAt(DUE)).toBe('today');
  });

  it('назавтра по школе — past', async () => {
    expect(await startDueAt(NEXT_SCHOOL_DAY)).toBe('past');
  });

  it('поток не в наборе — поля нет', async () => {
    expect(await startDueAt(NEXT_SCHOOL_DAY, 'active')).toBe('нет поля');
  });

  it('гость — как остальные поля потока: признак есть', async () => {
    expect(await startDueAt(DUE, 'enrollment', anonymous)).toBe('today');
  });
});

// «Кто мешает завершить» (SC-4): состав — `StreamMembersDqs.blockers` (ветки —
// в его тесте); здесь — кому отдаётся: только при `canComplete` (право
// управления и поток идёт). Записи читаются только тогда.
describe('GetStreamUc — completionBlockers', () => {
  let reads = 0;

  const seed = (status: 'enrollment' | 'active' | 'completed') => {
    env.streams.seed(state(status));
    env.students.seed(
      studentState('active', { uuid: testUuid(1), userId: testUuid(11) }),
      studentState('advanced', { uuid: testUuid(2), userId: testUuid(12) }),
      studentState('requested', { uuid: testUuid(3), userId: testUuid(13) }),
    );
    reads = 0;
    env.students.findByStream = async (id) => {
      reads += 1;
      return env.students.findByStreams([id]);
    };
  };

  it.each([
    ['ментор потока', mentor],
    ['модератор', moderator],
  ] as const)('%s, поток идёт: без итога и число заявок', async (_, caller) => {
    seed('active');

    const view = expectOk(await uc().handle({ streamId: STREAM }, caller, REQ));

    expect(view.completionBlockers).toEqual({
      withoutOutcome: [testUuid(11)],
      requests: 1,
    });
    expect(reads).toBe(1);
  });

  it.each([
    ['гость', anonymous],
    ['студент', student],
    ['организатор школы', organizer],
    ['чужой ментор', otherMentor],
  ] as const)(
    '%s, поток идёт: поля нет, записи не читаются',
    async (_, caller) => {
      seed('active');

      const view = expectOk(
        await uc().handle({ streamId: STREAM }, caller, REQ),
      );

      expect('completionBlockers' in view).toBe(false);
      expect(reads).toBe(0);
    },
  );

  it.each(['enrollment', 'completed'] as const)(
    'ментор, поток %s (не идёт): поля нет, записи не читаются',
    async (status) => {
      seed(status);

      const view = expectOk(
        await uc().handle({ streamId: STREAM }, mentor, REQ),
      );

      expect('completionBlockers' in view).toBe(false);
      expect(reads).toBe(0);
    },
  );

  it('ментор, все с итогом: пусто и 0 — завершать можно', async () => {
    env.streams.seed(state('active'));
    env.students.seed(studentState('advanced'));
    env.students.findByStream = async (id) => env.students.findByStreams([id]);

    const view = expectOk(await uc().handle({ streamId: STREAM }, mentor, REQ));

    expect(view.completionBlockers).toEqual({
      withoutOutcome: [],
      requests: 0,
    });
  });
});
