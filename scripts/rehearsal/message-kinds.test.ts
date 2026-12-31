import { describe, expect, it } from 'bun:test';
import { join } from 'node:path';
import { useTempDir } from 'dmg-core/testing';
import { MessageKinds } from './message-kinds';

// Чем послано сообщение — без его слов: по отметке беседы «об этом событии
// этим уведомлением уже сказано» и журналу операций.

const dir = useTempDir('rehearsal-kinds-');
const REPO = join(import.meta.dir, '../..');
const DIGEST = 'openSchoolUi/tasks/tasksReminder';
const INVITE = 'openSchoolUi/questionnaire/questionnaireContinue';

const keyOf = (notification: string, eventId: string) =>
  new Bun.CryptoHasher('sha256')
    .update(JSON.stringify([notification, eventId]))
    .digest('hex');
const talk = (person: string, notified?: readonly string[]) =>
  Bun.write(
    dir().file(`conversations/open-school-bot/${person}.json`),
    JSON.stringify({ person, ...(notified && { notified }) }),
  );
const op = (name: string, events: readonly (readonly [string, string])[]) => ({
  ...{ kind: 'job', op: name, result: { ok: true } },
  events: events.map(([event, eventId]) => ({ name: event, eventId })),
});

describe('MessageKinds', () => {
  it('сообщение — задание и уведомление; чего в этом прогоне не было — мимо', async () => {
    await talk('вторая', [keyOf(DIGEST, 'e2'), keyOf(DIGEST, 'давнее')]);
    await talk('первый', [keyOf(INVITE, 'e3'), keyOf(DIGEST, 'e1')]);
    await talk('молчун');
    const kinds = await MessageKinds.of(REPO, dir().path);

    const sent = await kinds.sent([
      op('remindTasks', [
        ['task.task-mark.remindersDue', 'e1'],
        ['task.task-mark.reminded', 'e4'],
        ['task.task-mark.remindersDue', 'e2'],
      ]),
      op('remindCourseQuestionnaires', [['wish.wish.reminded', 'e3']]),
    ]);

    const asked =
      'remindCourseQuestionnaires → questionnaire/questionnaireContinue';
    const digest = 'remindTasks → tasks/tasksReminder';
    expect(sent).toEqual([
      { kind: asked, person: 'первый', isAsked: true },
      { kind: digest, person: 'вторая', isAsked: false },
      { kind: digest, person: 'первый', isAsked: false },
    ]);
  });

  it('бесед ещё нет — никому и не писали', async () => {
    const kinds = await MessageKinds.of(REPO, dir().path);
    expect(await kinds.sent([])).toEqual([]);
  });
});
