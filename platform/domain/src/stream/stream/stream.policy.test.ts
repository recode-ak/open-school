import { describe, expect, it } from 'bun:test';
import { openSchoolSubject } from '@o-scl/domain/member/testing';
import { allowed } from 'dmg-core';
import { StudentAr } from '../student/student.ar';
import {
  completed,
  issued,
  STEP_1,
  STEP_2,
  stored as storedStudent,
  T0,
  USER,
} from '../student/student.fixture';
import { StreamAr } from './stream.ar';
import { MENTOR, OTHER_MENTOR, STREAM, stored } from './stream.fixture';
import { StreamPolicy } from './stream.policy';

// Перенос `policy.test.ts` (canCreate, прежний canEdit → canManage) на Policy по Def (TST-02):
// canCreate — ментор школы (откуда роль — `open-school-subject.test.ts`);
// canManage — ментор потока или модератор (организатор школы права управления не получает);
// canEdit — ментор потока, организатор школы или модератор.
// canReadContent — студент этого потока, ментор потока или модератор.

const OTHER_STREAM = '0b6f2c1e-8a4d-4f3b-9c2e-1d5a7b9e3f11';

const ctx = { stream: StreamAr.restore(stored('active')) };

const { canCreate, canManage, canDecideRequests, canEdit } = StreamPolicy.rules;

describe('StreamPolicy.canCreate', () => {
  it('ментор школы по списку — allowed', () => {
    expect(
      canCreate.evaluate(
        openSchoolSubject({ uuid: MENTOR, school: ['MENTOR'] }),
        {},
      ),
    ).toEqual(allowed);
  });

  it('модератор без списка школы — denied (как в legacy)', () => {
    expect(
      canCreate.evaluate(
        openSchoolSubject({ uuid: MENTOR, moderator: true }),
        {},
      ),
    ).toMatchObject({
      allowed: false,
      rule: 'canCreate',
    });
  });

  it('организатор школы без менторства — denied', () => {
    expect(
      canCreate.evaluate(
        openSchoolSubject({ uuid: MENTOR, school: ['ORGANIZER'] }),
        {},
      ),
    ).toMatchObject({ allowed: false, rule: 'canCreate' });
  });
});

describe('StreamPolicy.canManage', () => {
  it('ментор потока вне списка школы (по uuid) — allowed', () => {
    expect(
      canManage.evaluate(openSchoolSubject({ uuid: MENTOR }), ctx),
    ).toEqual(allowed);
  });

  it('модератор, не ментор потока — allowed', () => {
    expect(
      canManage.evaluate(
        openSchoolSubject({ uuid: OTHER_MENTOR, moderator: true }),
        ctx,
      ),
    ).toEqual(allowed);
  });

  it('чужой ментор — denied, даже ментор школы', () => {
    expect(
      canManage.evaluate(
        openSchoolSubject({ uuid: OTHER_MENTOR, school: ['MENTOR'] }),
        ctx,
      ),
    ).toMatchObject({ allowed: false, rule: 'canManage' });
  });

  it('организатор школы, не ментор потока — denied: запуск, завершение и архив ему не даны', () => {
    expect(
      canManage.evaluate(
        openSchoolSubject({ uuid: OTHER_MENTOR, school: ['ORGANIZER'] }),
        ctx,
      ),
    ).toMatchObject({ allowed: false, rule: 'canManage' });
  });
});

describe('StreamPolicy.canDecideRequests', () => {
  it('ментор потока — allowed', () => {
    expect(
      canDecideRequests.evaluate(openSchoolSubject({ uuid: MENTOR }), ctx),
    ).toEqual(allowed);
  });

  it('модератор, не ментор потока — denied: решения по заявкам не за модератором', () => {
    expect(
      canDecideRequests.evaluate(
        openSchoolSubject({ uuid: OTHER_MENTOR, moderator: true }),
        ctx,
      ),
    ).toMatchObject({ allowed: false, rule: 'canDecideRequests' });
  });
});

describe('StreamPolicy.canEdit', () => {
  it('ментор потока вне списка школы (по uuid) — allowed', () => {
    expect(canEdit.evaluate(openSchoolSubject({ uuid: MENTOR }), ctx)).toEqual(
      allowed,
    );
  });

  it('организатор школы, не ментор потока — allowed', () => {
    expect(
      canEdit.evaluate(
        openSchoolSubject({ uuid: OTHER_MENTOR, school: ['ORGANIZER'] }),
        ctx,
      ),
    ).toEqual(allowed);
  });

  it('модератор, не ментор потока — allowed', () => {
    expect(
      canEdit.evaluate(
        openSchoolSubject({ uuid: OTHER_MENTOR, moderator: true }),
        ctx,
      ),
    ).toEqual(allowed);
  });

  it('чужой ментор школы, не организатор — denied', () => {
    const decision = canEdit.evaluate(
      openSchoolSubject({ uuid: OTHER_MENTOR, school: ['MENTOR'] }),
      ctx,
    );
    expect(decision).toMatchObject({ allowed: false, rule: 'canEdit' });
  });
});

describe('StreamPolicy.canReadContent', () => {
  const { canReadContent } = StreamPolicy.rules;
  const stream = StreamAr.restore(stored('active'));
  const student = (userId: string, streamId = STREAM) =>
    StudentAr.restore(storedStudent('active', { userId, streamId }));

  it('студент этого потока — allowed', () => {
    expect(
      canReadContent.evaluate(openSchoolSubject({ uuid: USER }), {
        stream,
        student: student(USER),
      }),
    ).toEqual(allowed);
  });

  it('заявка в этот поток — denied: не участник материалов не читает', () => {
    const decision = canReadContent.evaluate(
      openSchoolSubject({ uuid: USER }),
      {
        stream,
        student: StudentAr.restore(
          storedStudent('requested', { userId: USER }),
        ),
      },
    );
    expect(decision).toMatchObject({
      allowed: false,
      rule: 'canReadContent',
    });
  });

  it('запись студента другого потока — denied', () => {
    const decision = canReadContent.evaluate(
      openSchoolSubject({ uuid: USER }),
      {
        stream,
        student: student(USER, OTHER_STREAM),
      },
    );
    expect(decision).toMatchObject({
      allowed: false,
      rule: 'canReadContent',
    });
  });

  it('запись чужого студента — denied', () => {
    const decision = canReadContent.evaluate(
      openSchoolSubject({ uuid: OTHER_MENTOR }),
      {
        stream,
        student: student(USER),
      },
    );
    expect(decision).toMatchObject({
      allowed: false,
      rule: 'canReadContent',
    });
  });

  it('ментор потока вне списка школы (по uuid) — allowed', () => {
    expect(
      canReadContent.evaluate(openSchoolSubject({ uuid: MENTOR }), {
        stream,
        student: undefined,
      }),
    ).toEqual(allowed);
  });

  it('модератор — allowed', () => {
    expect(
      canReadContent.evaluate(
        openSchoolSubject({ uuid: OTHER_MENTOR, moderator: true }),
        {
          stream,
          student: undefined,
        },
      ),
    ).toEqual(allowed);
  });

  it('ментор школы чужого потока без записи — denied', () => {
    const decision = canReadContent.evaluate(
      openSchoolSubject({ uuid: OTHER_MENTOR, school: ['MENTOR'] }),
      {
        stream,
        student: undefined,
      },
    );
    expect(decision).toMatchObject({
      allowed: false,
      rule: 'canReadContent',
    });
  });
});

// canReadStep (замок по прогрессу): студент потока читает шаг, только если
// шаг в его прогрессе (`StudentAr.hasIssued` — completed или issued); ментор
// потока и модератор — любой шаг. Контекст — как у canReadContent плюс `stepId`.
describe('StreamPolicy.canReadStep', () => {
  const { canReadStep } = StreamPolicy.rules;
  const stream = StreamAr.restore(stored('active'));
  const student = (
    status: Parameters<typeof storedStudent>[0],
    steps: Parameters<typeof storedStudent>[1] = {},
  ) => StudentAr.restore(storedStudent(status, { userId: USER, ...steps }));
  const progress = {
    steps: [completed(STEP_1, T0, T0), issued(STEP_2, T0)],
  };

  it('студент: шаг completed — allowed', () => {
    expect(
      canReadStep.evaluate(openSchoolSubject({ uuid: USER }), {
        stream,
        student: student('active', progress),
        stepId: STEP_1,
      }),
    ).toEqual(allowed);
  });

  it('студент: шаг issued — allowed', () => {
    expect(
      canReadStep.evaluate(openSchoolSubject({ uuid: USER }), {
        stream,
        student: student('active', progress),
        stepId: STEP_2,
      }),
    ).toEqual(allowed);
  });

  it('студент: шаг не выдан — denied', () => {
    const decision = canReadStep.evaluate(openSchoolSubject({ uuid: USER }), {
      stream,
      student: student('active', { steps: [completed(STEP_1, T0, T0)] }),
      stepId: STEP_2,
    });
    expect(decision).toMatchObject({ allowed: false, rule: 'canReadStep' });
  });

  it('студент другого потока с выданным шагом — denied', () => {
    const decision = canReadStep.evaluate(openSchoolSubject({ uuid: USER }), {
      stream,
      student: student('active', { ...progress, streamId: OTHER_STREAM }),
      stepId: STEP_1,
    });
    expect(decision).toMatchObject({ allowed: false, rule: 'canReadStep' });
  });

  it.each([
    ['ментор потока вне списка школы', openSchoolSubject({ uuid: MENTOR })],
    ['модератор', openSchoolSubject({ uuid: OTHER_MENTOR, moderator: true })],
  ])('%s: не выданный студентам шаг — allowed', (_, subject) => {
    expect(
      canReadStep.evaluate(subject, {
        stream,
        student: undefined,
        stepId: STEP_2,
      }),
    ).toEqual(allowed);
  });

  it('ментор школы чужого потока без записи — denied', () => {
    expect(
      canReadStep.evaluate(
        openSchoolSubject({ uuid: OTHER_MENTOR, school: ['MENTOR'] }),
        {
          stream,
          student: undefined,
          stepId: STEP_1,
        },
      ),
    ).toMatchObject({ allowed: false, rule: 'canReadStep' });
  });
});
