import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { StreamModuleDef } from '@o-scl/domain/stream/contract';
import * as v from 'valibot';
import {
  daysAgo,
  LapseDataDir,
  memoryIo,
  studying,
} from './lapse-data.test-kit';
import { LapseRollback } from './lapse-rollback';

// С-3: обратная правка для отката ниже Т3 — предпросмотр по умолчанию,
// применение только с `--apply` и «да» в терминале; меняет `who` записей
// платформы на `mentor` и ничего больше. Данные — временный каталог ОС.

const ID = (n: number) =>
  `0f0f0f0f-0000-4000-8000-${String(n).padStart(12, '0')}`;

const studentState = StreamModuleDef.aggregates.find(
  (aggregate) => aggregate.name === 'student',
)?.state;
if (studentState === undefined) throw new Error('Нет агрегата student');
/** Схема записи до Т3 Ф5 (копия из `student.state.test.ts`, Д-15). */
const previous = v.array(
  v.object({
    ...v.omit(studentState, ['lapseWarnings', 'abandonDetails']).entries,
    abandonDetails: v.optional(
      v.object({
        who: v.picklist(['self', 'mentor']),
        cause: v.picklist(['voluntary', 'inactivity', 'by_mentor']),
      }),
    ),
  }),
);

let data: LapseDataDir;
beforeEach(async () => {
  data = await LapseDataDir.create();
  const stream = await data.stream('active');
  const user = (await data.users())[0]?.uuid ?? '';
  const gone = (n: number, who: 'self' | 'platform') =>
    studying(ID(n), stream, user, daysAgo(40), {
      status: 'abandoned',
      abandonDetails: {
        who,
        cause: who === 'self' ? 'voluntary' : 'inactivity',
      },
      lapseWarnings: { studentAt: daysAgo(10), mentorAt: daysAgo(8) },
    });
  await data.writeStudents([
    gone(1, 'platform'),
    gone(2, 'self'),
    studying(ID(3), stream, user, daysAgo(5)),
    gone(4, 'platform'),
  ]);
});
afterEach(() => data.dispose());

describe('LapseRollback.run', () => {
  it('без --apply — отчёт: число и uuid записей платформы, байты те же, вопросов нет', async () => {
    const before = await data.fingerprint();
    const { io, out, asked } = memoryIo();

    const code = await LapseRollback.run([], data.dbDir, io);

    expect(code).toBe(0);
    expect(out.join('\n')).toContain('2');
    expect(out.join('\n')).toContain(ID(1));
    expect(out.join('\n')).toContain(ID(4));
    expect(out.join('\n')).not.toContain(ID(2));
    expect(asked).toEqual([]);
    expect(await data.fingerprint()).toEqual(before);
  });

  it('--apply и «да» — platform → mentor у этих записей, прочие записи и поля не тронуты; прежняя схема читает файл', async () => {
    const before = await data.students();
    const { io } = memoryIo(['да']);

    const code = await LapseRollback.run(['--apply'], data.dbDir, io);

    expect(code).toBe(0);
    const after = await data.students();
    expect(after).toEqual(
      before.map((record) =>
        record.uuid === ID(1) || record.uuid === ID(4)
          ? {
              ...record,
              abandonDetails: { who: 'mentor', cause: 'inactivity' },
            }
          : record,
      ),
    );
    expect(v.safeParse(previous, after).success).toBe(true);
  });

  it('файла студентов нет — сообщение и код 1', async () => {
    const { io, err } = memoryIo();

    expect(await LapseRollback.run([], `${data.dbDir}/нет`, io)).toBe(1);
    expect(err).toHaveLength(1);
  });

  it.each([['нет'], [null]])(
    '--apply и ответ %p — ничего не записано, код 1',
    async (answer) => {
      const before = await data.fingerprint();
      const { io, asked } = memoryIo(answer === null ? [] : [answer]);

      const code = await LapseRollback.run(['--apply'], data.dbDir, io);

      expect(code).toBe(1);
      expect(asked).toHaveLength(1);
      expect(await data.fingerprint()).toEqual(before);
    },
  );
});
