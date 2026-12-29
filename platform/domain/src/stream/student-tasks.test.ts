import { describe, expect, it } from 'bun:test';
import { testUuid } from 'dmg-core/testing';
import * as v from 'valibot';
import { StreamAr } from './stream/stream.ar';
import { stored as streamStored } from './stream/stream.fixture';
import type { StreamState } from './stream/stream.state';
import { StreamTaskRefs } from './stream-tasks.const';
import { StudentAr } from './student/student.ar';
import {
  completed,
  DAY,
  MENTOR,
  STEP_1,
  STEP_2,
  STREAM,
  STUDENT,
  stored,
  T0,
  USER,
} from './student/student.fixture';
import type { StudentState } from './student/student.state';
import { StudentTasks } from './student-tasks';

// Когда идёт простой и ждут ли его дела — `StudentIdleChain`, ждёт ли запись
// итога — `StudentProgressDqs`: их ветки в их тестах.

const POLIS = testUuid(900);
const PASSED = [completed(STEP_1, T0, T0 + 5), completed(STEP_2, T0, T0 + 9)];
const WARNED = { kind: 'inactivity_warn_student', sentAt: T0 + 1 } as const;
const REPORTED = { kind: 'inactivity_warn_mentor', sentAt: T0 + 2 } as const;
const IDLE = { notices: [WARNED, REPORTED] };
const ASKED = { returnRequest: { at: T0 + 3, leftAt: T0 } };

const student = (
  status: StudentState['status'],
  extra: Partial<StudentState> = {},
) => StudentAr.restore(stored(status, extra));
const rule = (
  status: StreamState['status'] = 'active',
  extra: Partial<StreamState> = {},
) => new StudentTasks(StreamAr.restore(streamStored(status, extra)), POLIS);

type TaskName = keyof typeof StreamTaskRefs;
/** Ожидаемое дело; `refs` — по схеме вида: ею их разбирает карточка. */
const task = (
  name: TaskName,
  text: string,
  since: number,
  person = MENTOR,
) => ({
  ...{ kind: `stream.${name}`, text, since },
  key: STUDENT,
  refs: v.parse(StreamTaskRefs[name], {
    studentId: STUDENT,
    userId: USER,
    streamId: STREAM,
  }),
  personIds: [person],
  polisId: POLIS,
});
const STALLED = task('studyStalled', 'Решить, как быть с учёбой', T0 + 1, USER);
const AWAY = task('studentIdle', 'Спросить студента, нужна ли помощь', T0 + 2);
const outcomeDue = (since: number) =>
  task('outcomeDue', 'Поставить итог студенту', since);

describe('StudentTasks: что ждёт', () => {
  it('заявка в поток — ментору, с подачи; имён в тексте нет', () => {
    expect(rule().waiting(student('requested'))).toEqual([
      task('enrollmentRequest', 'Разобрать заявку в поток', T0),
    ]);
  });

  it('просьба ушедшего вернуться — ментору, с её подачи', () => {
    expect(rule().waiting(student('abandoned', ASKED))).toEqual([
      task('returnRequest', 'Решить, вернуть ли студента в поток', T0 + 3),
    ]);
  });

  it('простой — студенту и ментору, каждому со своей отметки обхода', () => {
    expect(rule().waiting(student('active', IDLE))).toEqual([STALLED, AWAY]);
  });

  it.each([
    ['обход ещё не отметил', rule(), {}, []],
    [
      'ментор решил «Напомнить позже» — отметка старше решения',
      rule(),
      { ...IDLE, mentorKeep: { at: T0 + 3, until: T0 + DAY } },
      [STALLED],
    ],
    [
      'программа пройдена — вместо простоя итог',
      rule(),
      { ...IDLE, steps: PASSED },
      [outcomeDue(T0 + 9)],
    ],
    ['поток ещё в наборе', rule('enrollment'), IDLE, []],
  ])('простой: %s', (_, of, extra, expected) => {
    expect(of.waiting(student('active', extra))).toEqual(expected);
  });

  it.each([
    ['программа пройдена', {}, T0 + 9],
    ['после возврата — с него', { activeSince: T0 + DAY }, T0 + DAY],
  ])('итог — ментору: %s', (_, extra, since) => {
    const passed = student('active', { steps: PASSED, ...extra });
    expect(rule().waiting(passed)).toEqual([outcomeDue(since)]);
  });

  it.each(['enrolled', 'advanced', 'declined'] as const)(
    'запись «%s» — ждать нечего',
    (status) => {
      expect(rule().waiting(student(status, IDLE))).toEqual([]);
    },
  );
});

describe('StudentTasks: что меняет команда', () => {
  const idle = student('active', IDLE);
  const studying = student('active');

  it.each([
    ['student', 'done', 'cancelled'],
    ['mentor', 'cancelled', 'done'],
    ['app', 'cancelled', 'cancelled'],
  ] as const)(
    'решил %s: дело студента — %s, дело ментора — %s',
    (by, own, mentors) => {
      expect(rule().change(idle, studying, by)).toEqual({
        closing: [
          { kind: STALLED.kind, key: STUDENT, outcome: own },
          { kind: AWAY.kind, key: STUDENT, outcome: mentors },
        ],
        opening: [],
      });
    },
  );

  it('ничего не изменилось — ни одного вызова', () => {
    const same = { closing: [], opening: [] };
    expect(rule().change(idle, idle.copy(), 'student')).toEqual(same);
  });

  it('новое дело — громко; тому, кто сам его открыл, — тихо', () => {
    const passed = student('active', { steps: PASSED });
    const { opening } = rule().change(studying, passed, 'student');
    expect(opening).toEqual([outcomeDue(T0 + 9)]);
    const { opening: own } = rule().change(studying, passed, 'mentor');
    expect(own).toEqual([{ ...outcomeDue(T0 + 9), quiet: true }]);
  });

  it('тем же обходом предупредили о записи — это дело тихо: сообщение уже есть', () => {
    const lapseWarnings = { studentAt: T0 + 1, mentorAt: T0 + 2 };
    const warned = student('active', { ...IDLE, lapseWarnings });
    expect(rule().change(studying, warned, 'app').opening).toEqual([
      { ...STALLED, quiet: true },
      { ...AWAY, quiet: true },
    ]);
    const old = student('active', {
      ...IDLE,
      lapseWarnings: { studentAt: T0 },
    });
    expect(rule().change(studying, old, 'app').opening).toEqual([
      STALLED,
      AWAY,
    ]);
  });

  it('ждут с нового мига — прежнее дело снять, новое открыть', () => {
    const again = student('active', {
      notices: [{ ...REPORTED, sentAt: T0 + DAY }],
    });
    const before = student('active', { notices: [REPORTED] });
    expect(rule().change(before, again, 'app')).toEqual({
      closing: [{ kind: AWAY.kind, key: STUDENT, outcome: 'cancelled' }],
      opening: [{ ...AWAY, since: T0 + DAY }],
    });
  });
});

describe('StudentTasks: поток больше не завершить', () => {
  const NOT_COMPLETABLE = {
    kind: 'stream.completable',
    key: STREAM,
    outcome: 'cancelled',
  } as const;
  const gone = student('abandoned');

  it.each([
    ['подана заявка', undefined, student('requested')],
    ['ушедший просится обратно', gone, student('abandoned', ASKED)],
    ['ушедшего вернули', gone, student('active')],
  ])('%s — «Завершить поток» снято', (_, before, after) => {
    const { closing } = rule().change(before, after, 'student');
    expect(closing).toEqual([NOT_COMPLETABLE]);
  });

  it('держал и до того, а поток в наборе завершать рано — снимать нечего', () => {
    const { closing } = rule().change(
      student('active'),
      student('active'),
      'student',
    );
    expect(closing).toEqual([]);
    const enrolled = rule('enrollment').change(
      undefined,
      student('enrolled'),
      'student',
    );
    expect(enrolled.closing).toEqual([]);
  });
});
