import { beforeEach, describe, expect, it } from 'bun:test';
import type { StudentState } from '@o-scl/domain/stream/testing';
import { testUuid } from 'dmg-core/testing';
import { CARD, CART, SHOP } from '../polis/study-program.fixture';
import { StudentRepoFake } from '../student/student.repo.fake';
import { IN_CART, on, RECORD, studentState } from './study-past.fixture';
import { StudyPastRecords } from './study-past-records';

// Ссылки пишут в живые записи школы: меняется только учёба, и только у записи,
// которая с плана не изменилась.

const AT = on('2026-12-29');
const LINKS = {
  studentId: RECORD,
  version: 5,
  links: {
    goals: [
      {
        goalId: testUuid('цель'),
        projects: [
          {
            goalId: testUuid('цель 1'),
            projectId: CARD,
            closed: true as const,
          },
          { goalId: testUuid('цель 2'), projectId: SHOP },
        ],
      },
    ],
    lesson: { lessonId: CART, since: on('2026-06-05') },
  },
};

let repo: StudentRepoFake;
let records: StudyPastRecords;
const state = async () =>
  (await repo.findById(RECORD))?.snapshot() as StudentState;

beforeEach(async () => {
  repo = new StudentRepoFake();
  repo.seed(studentState('active', IN_CART));
  records = new StudyPastRecords(repo, () => AT);
});

describe('StudyPastRecords', () => {
  it('пишет ссылки один раз и больше ничего не меняет', async () => {
    const before = await state();
    const item = { ...LINKS, version: before.version };

    expect(await records.link(item)).toBe('written');
    expect(await records.hasLinks(item)).toBe(true);
    const after = await state();
    expect(after).toEqual({
      ...before,
      ...item.links,
      goals: [...item.links.goals],
      version: before.version + 1,
      updatedAt: AT,
    } as StudentState);

    expect(await records.link(item)).toBe('already');
    expect(await state()).toEqual(after);
  });

  it('запись ушла вперёд или пропала — не пишет', async () => {
    const before = await state();
    const item = { ...LINKS, version: before.version + 1 };

    expect(await records.link(item)).toBe('changed');
    expect(await records.link({ ...item, studentId: testUuid(9) })).toBe(
      'changed',
    );
    expect(await records.hasLinks(item)).toBe(false);
    expect(await state()).toEqual(before);
  });

  it('версии — всех записей, и непрочитанных', async () => {
    const [mark] = await records.versions();
    expect(mark).toEqual({
      studentId: RECORD,
      version: (await state()).version,
    });
  });
});
