import { beforeEach, describe, expect, mock, spyOn, test } from 'bun:test';
import { AIService } from './ai-service';

type Completion = { choices: { message: { content: string } }[] };

/** Ответ DeepSeek API в моке `openai`: задаёт каждый тест, порядок тестов не важен. */
let create: () => Promise<Completion>;

// Мокаем библиотеку openai для DeepSeek API — один раз на файл
mock.module('openai', () => {
  return {
    default: class {
      chat = { completions: { create: () => create() } };
    },
  };
});

describe('AIService', () => {
  beforeEach(() => {
    create = async () => {
      throw new Error('ответ API не задан тестом');
    };
  });

  test('should call DeepSeek API and return summary', async () => {
    create = async () => ({
      choices: [{ message: { content: 'This is a summary.' } }],
    });
    const service = new AIService('test-api-key');
    const summary = await service.getSummary('Lesson Title', 'Lesson Content');

    expect(summary).toBe('This is a summary.');
  });

  test('should handle API errors', async () => {
    create = async () => {
      throw new Error('API Error');
    };

    const errorSpy = spyOn(console, 'error').mockImplementation(() => {});
    const service = new AIService('test-key');
    const summary = await service.getSummary('Title', 'Content');
    expect(summary).toBeNull();
    expect(errorSpy).toHaveBeenCalledWith('Error fetching summary: API Error');
    errorSpy.mockRestore();
  });
});
