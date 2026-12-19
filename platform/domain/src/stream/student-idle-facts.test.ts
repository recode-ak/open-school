import { describe, expect, it } from 'bun:test';
import { StreamAr } from './stream/stream.ar';
import {
  STEP_1,
  STEP_2,
  stored as streamStored,
} from './stream/stream.fixture';
import { StudentAr } from './student/student.ar';
import { completed, stored, T0 } from './student/student.fixture';
import { StudentIdleFacts } from './student-idle-facts';

// Факты простоя записи по её потоку — одни для обхода, сверки, «Напомнить позже» и
// чтения простоя: поток идёт, запись не ждёт итога по снимку потока, срок без
// занятий — потока.
describe('StudentIdleFacts.of', () => {
  const learner = StudentAr.restore(
    stored('active', { steps: [completed(STEP_1, T0, T0)] }),
  );
  const finished = StudentAr.restore(
    stored('active', {
      steps: [completed(STEP_1, T0, T0), completed(STEP_2, T0, T0)],
    }),
  );
  const running = StreamAr.restore(streamStored('active'));

  it('идущий поток, программа не пройдена — простой может идти', () => {
    expect(StudentIdleFacts.of(running, learner)).toEqual({
      streamRunning: true,
      awaitsOutcome: false,
      idleTermDays: 30,
    });
  });

  it('срок без занятий — свой срок потока', () => {
    const own = StreamAr.restore(streamStored('active', { idleTermDays: 14 }));
    expect(StudentIdleFacts.of(own, learner).idleTermDays).toBe(14);
  });

  describe('учится с запуска потока (правило «не начинал», SC-8)', () => {
    const launched = StreamAr.restore(
      streamStored('active', { launchedAt: T0 }),
    );
    const since = (activeSince: number) =>
      StudentAr.restore(stored('active', { activeSince }));

    it('записан до запуска — activeSince равен моменту запуска: признак есть', () => {
      expect(StudentIdleFacts.of(launched, since(T0)).fromLaunch).toBe(true);
    });

    it('принят в идущий поток или возвращён — activeSince позже запуска: признака нет', () => {
      expect(
        StudentIdleFacts.of(launched, since(T0 + 1)).fromLaunch,
      ).toBeUndefined();
    });

    it('поток запущен до поля launchedAt — признака нет', () => {
      expect(
        StudentIdleFacts.of(running, since(T0)).fromLaunch,
      ).toBeUndefined();
    });
  });

  it('все шаги снимка пройдены — ждёт итога', () => {
    expect(StudentIdleFacts.of(running, finished).awaitsOutcome).toBe(true);
  });

  it('поток в наборе или не найден — не идёт', () => {
    const recruiting = StreamAr.restore(streamStored('enrollment'));
    expect(StudentIdleFacts.of(recruiting, learner).streamRunning).toBe(false);
    expect(StudentIdleFacts.of(undefined, learner)).toEqual({
      streamRunning: false,
      awaitsOutcome: false,
      idleTermDays: 30,
    });
  });
});
