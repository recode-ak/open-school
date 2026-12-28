import { describe, expect, test } from 'bun:test';
import { CourseModuleDef } from '@o-scl/domain/course/contract';
import { StreamModuleDef } from '@o-scl/domain/stream/contract';
import type { AnyModuleDef, AnyUseCaseDef } from 'dmg-core';
import { BotOnlyCommands } from './bot-only-commands';

const uc = (module: AnyModuleDef, name: string): AnyUseCaseDef => {
  const def = module.useCases.find((d) => d.name === name);
  if (!def) throw new Error(`нет UC ${name}`);
  return def;
};

describe('BotOnlyCommands: команды, чей эффект в Telegram делает только бот', () => {
  const commands = BotOnlyCommands.openSchool();

  test('createStream — тема потока заводится только ботом', () => {
    expect(commands.botEventOf(uc(StreamModuleDef, 'createStream'))).toBe(
      'stream.stream.created',
    );
  });

  test('completeStudent — через цепочку реакций (окно отзывов → задачи отзывов) доходит до «Новой задачи», его доставляет бот', () => {
    expect(
      commands.botEventsOf(uc(StreamModuleDef, 'completeStudent')),
    ).toContain('task.task-mark.opened');
  });

  test('editStream — перенос старта сверяет задачу «пора запустить»: через openTasks цепочка доходит до «Новой задачи» (реакция открывает тихо, но признак — объявленные события)', () => {
    expect(commands.botEventsOf(uc(StreamModuleDef, 'editStream'))).toContain(
      'task.task-mark.opened',
    );
  });

  test('activateStream — «поток начался» студентам доставляет только бот', () => {
    expect(
      commands.botEventsOf(uc(StreamModuleDef, 'activateStream')),
    ).toContain('stream.stream.launched');
  });

  test('чтение и команды без выхода в Telegram — разрешены', () => {
    for (const name of ['listStreams', 'getStream', 'archiveStream']) {
      expect(commands.botEventOf(uc(StreamModuleDef, name))).toBeUndefined();
    }
    expect(
      commands.botEventOf(uc(CourseModuleDef, 'listCourses')),
    ).toBeUndefined();
  });
});
