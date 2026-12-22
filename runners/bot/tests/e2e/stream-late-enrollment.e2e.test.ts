import { expect, test } from 'bun:test';
import path from 'node:path';
import { ChatCaseCommand } from '../../scripts/chat-case-command';
import { chatCase } from './stream-late-enrollment.case';

// Образец кейса живого прогона: держит формат, команды и сам путь «запись в
// идущий поток» всех ролей. Ветки заявки — `streams-enroll.e2e.test.ts`.

const FILE = path.join(import.meta.dir, 'stream-late-enrollment.case.ts');

test('образцовый кейс проходит в мире: в стенограмме все его шаги, панель получает тот же кейс', async () => {
  const command = await ChatCaseCommand.load(FILE);

  const { transcript, failure } = await command.walk('core-education');

  expect(failure).toBeUndefined();
  expect(transcript.match(/^### \d+\./gm)).toHaveLength(chatCase.steps.length);
  // Панель берёт кейс JSON-данными: `<` в них экранирован, здесь его нет
  expect(command.live()).toContain(JSON.stringify(chatCase));
});
