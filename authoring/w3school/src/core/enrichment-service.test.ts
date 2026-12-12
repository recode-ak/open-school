import { afterAll, beforeAll, describe, expect, spyOn, test } from 'bun:test';
import { mkdtempSync } from 'node:fs';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { AIService } from './ai-service';
import { EnrichmentService } from './enrichment-service';

describe('EnrichmentService', () => {
  const TEST_OUTPUT_DIR = mkdtempSync(join(tmpdir(), 'w3s-enrich-'));
  // Прогресс обогащения — вывод CLI, в тестах не нужен
  const logSpy = spyOn(console, 'log').mockImplementation(() => {});

  beforeAll(async () => {
    await mkdir(join(TEST_OUTPUT_DIR, 'html'), { recursive: true });
    const syllabus = [
      {
        topic: 'Basic',
        lessons: [{ title: 'Intro', url: 'url', fileName: 'intro.md' }],
      },
    ];
    await writeFile(
      join(TEST_OUTPUT_DIR, 'html', 'syllabus.json'),
      JSON.stringify(syllabus),
    );
    await writeFile(
      join(TEST_OUTPUT_DIR, 'html', 'intro.md'),
      'Lesson content',
    );
  });

  afterAll(async () => {
    logSpy.mockRestore();
    await rm(TEST_OUTPUT_DIR, { recursive: true, force: true });
  });

  test('should enrich course with AI summaries', async () => {
    const aiService = new AIService('key');
    const getSummarySpy = spyOn(aiService, 'getSummary').mockResolvedValue(
      'AI Summary',
    );

    const service = new EnrichmentService(TEST_OUTPUT_DIR, aiService);
    await service.enrichCourse('html');

    const updatedSyllabus = JSON.parse(
      await readFile(join(TEST_OUTPUT_DIR, 'html', 'syllabus.json'), 'utf-8'),
    );
    expect(updatedSyllabus[0].lessons[0].summary).toBe('AI Summary');
    expect(getSummarySpy).toHaveBeenCalled();

    getSummarySpy.mockClear();
    // Повторный запуск должен пропустить
    await service.enrichCourse('html');
    expect(getSummarySpy).not.toHaveBeenCalled();

    getSummarySpy.mockRestore();
  });
});
