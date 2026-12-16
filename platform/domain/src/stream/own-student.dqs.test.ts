import { describe, expect, it } from 'bun:test';
import { OwnStudentDqs } from './own-student.dqs';
import { StudentAr } from './student/student.ar';
import { DAY, STREAM, stored, T0 } from './student/student.fixture';
import type { StudentState } from './student/student.state';

// Своя запись в потоке: записи пользователя уже отобраны вызывающим
// (`findByUser`), DQS выбирает среди них запись потока — самую новую по
// `enrolledAt` (её же берут команда выбора «что дальше» и запрос чтения) и
// упорядочивает все записи для списка «мои записи».

const OTHER_STREAM = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const UUIDS = [
  'a1111111-1111-4111-8111-111111111111',
  'a2222222-2222-4222-8222-222222222222',
  'a3333333-3333-4333-8333-333333333333',
  'a4444444-4444-4444-8444-444444444444',
];

/** Запись с отдельным uuid, потоком и моментом зачисления. */
const record = (
  index: number,
  extra: { streamId?: string; enrolledAt?: number } = {},
  status: StudentState['status'] = 'advanced',
) =>
  StudentAr.restore(
    stored(status, {
      uuid: UUIDS[index] as string,
      streamId: extra.streamId ?? STREAM,
      enrolledAt: extra.enrolledAt ?? T0,
    }),
  );

describe('OwnStudentDqs.inStream', () => {
  it('записи другого потока не берёт — undefined', () => {
    const elsewhere = record(0, { streamId: OTHER_STREAM });

    expect(new OwnStudentDqs([elsewhere]).inStream(STREAM)).toBeUndefined();
  });

  it('среди записей разных потоков выбирает запись нужного', () => {
    const elsewhere = record(0, {
      streamId: OTHER_STREAM,
      enrolledAt: T0 + DAY,
    });
    const here = record(1);

    expect(new OwnStudentDqs([elsewhere, here]).inStream(STREAM)).toBe(here);
  });

  it('несколько записей потока — самая новая по enrolledAt, порядок во входе не важен', () => {
    const older = record(0, { enrolledAt: T0 }, 'abandoned');
    const newest = record(1, { enrolledAt: T0 + 2 * DAY });
    const middle = record(2, { enrolledAt: T0 + DAY });

    expect(new OwnStudentDqs([older, newest, middle]).inStream(STREAM)).toBe(
      newest,
    );
    expect(new OwnStudentDqs([middle, older, newest]).inStream(STREAM)).toBe(
      newest,
    );
  });

  it('статус не важен: свежая выбывшая запись важнее старой живой', () => {
    const live = record(0, { enrolledAt: T0 }, 'active');
    const left = record(1, { enrolledAt: T0 + DAY }, 'abandoned');

    expect(new OwnStudentDqs([left, live]).inStream(STREAM)).toBe(left);
  });
});

describe('OwnStudentDqs.ordered', () => {
  const uuidsOf = (records: readonly StudentAr[]) =>
    records.map((r) => r.view().uuid);

  it('живая запись первой, затем остальные по enrolledAt убыванию; законченные итогом или уходом включены', () => {
    const live = record(0, { enrolledAt: T0 }, 'active');
    const graduate = record(1, { enrolledAt: T0 + 2 * DAY }, 'advanced');
    const left = record(2, { enrolledAt: T0 + DAY }, 'abandoned');
    const removed = StudentAr.restore(
      stored('abandoned', {
        uuid: UUIDS[3] as string,
        enrolledAt: T0 + 3 * DAY,
        abandonDetails: { who: 'mentor', cause: 'by_mentor' },
      }),
    );

    const result = new OwnStudentDqs([left, graduate, removed, live]).ordered();

    expect(uuidsOf(result)).toEqual(uuidsOf([live, removed, graduate, left]));
  });

  it('несколько живых: порядок между ними — по enrolledAt убыванию', () => {
    const older = record(0, { enrolledAt: T0 }, 'enrolled');
    const newer = record(1, { enrolledAt: T0 + DAY }, 'active');

    expect(uuidsOf(new OwnStudentDqs([older, newer]).ordered())).toEqual(
      uuidsOf([newer, older]),
    );
  });

  it('равный enrolledAt — по uuid по возрастанию, порядок входа не важен', () => {
    const first = record(0, { enrolledAt: T0 }, 'advanced');
    const second = record(1, { enrolledAt: T0 }, 'not_advanced');

    expect(uuidsOf(new OwnStudentDqs([first, second]).ordered())).toEqual(
      uuidsOf([first, second]),
    );
    expect(uuidsOf(new OwnStudentDqs([second, first]).ordered())).toEqual(
      uuidsOf([first, second]),
    );
  });
});
