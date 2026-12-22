import { afterEach, beforeEach, describe, expect, spyOn, test } from 'bun:test';
import { existsSync } from 'node:fs';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { OpenSchoolWorld } from '../tests/helpers/open-school-world';
import type { SchoolWorld } from '../tests/helpers/open-school-world.types';
import { ChatCaseCommand } from './chat-case-command';

// Прохождение кейса и скрипт панели — `tests/e2e/stream-late-enrollment.e2e.test.ts`.

let dir: string;

beforeEach(async () => {
  dir = await mkdtemp(path.join(tmpdir(), 'chat-case-'));
});

afterEach(() => rm(dir, { recursive: true, force: true }));

const caseFile = async (name: string, text: string): Promise<string> => {
  const file = path.join(dir, name);
  await writeFile(file, text);
  return file;
};

const PROBE = `export const chatCase = {
  title: 'Проба',
  version: 1,
  steps: [
    { who: 'guest', say: '/start', expectBtn: 'Школа' },
    { who: 'guest', press: 'Школа', expect: 'Такого текста нет' },
  ],
};`;

describe('ChatCaseCommand', () => {
  test('шаг не сошёлся — неудача с номером шага и стенограмма вместе с ним, мир убран', async () => {
    const command = await ChatCaseCommand.load(
      await caseFile('probe.case.ts', PROBE),
    );

    const opened: SchoolWorld[] = [];
    const create = OpenSchoolWorld.create;
    using spy = spyOn(OpenSchoolWorld, 'create').mockImplementation(
      async (...args) => {
        const world = await create(...args);
        opened.push(world);
        return world;
      },
    );

    const { transcript, failure } = await command.walk('core-education');

    expect(failure).toContain('шаг 2');
    expect(failure).toContain('Такого текста нет');
    expect(transcript).toContain('### 2.');
    expect(
      opened.map((world) => existsSync(world.core.app.fixtures.dbDir)),
    ).toEqual([false]);
    expect(spy).toHaveBeenCalledTimes(1);
  });

  test('мира нет — отказ со списком миров', async () => {
    const command = await ChatCaseCommand.load(
      await caseFile('world.case.ts', PROBE),
    );

    await expect(command.walk('нет-такого')).rejects.toThrow(
      /«нет-такого».*core-education/,
    );
  });

  test('файла нет или он без chatCase — отказ с путём', async () => {
    const empty = await caseFile('empty.case.ts', 'export const other = 1;');

    await expect(ChatCaseCommand.load(empty)).rejects.toThrow(
      `«${empty}» не экспортирует chatCase`,
    );
    await expect(
      ChatCaseCommand.load(path.join(dir, 'absent.ts')),
    ).rejects.toThrow('absent.ts» нет');
  });
});
