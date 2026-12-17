import { createHash } from 'node:crypto';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { DATA_FILES } from '@o-scl/assembly';
import type { StreamState, StudentState } from '@o-scl/domain/stream/testing';
import { seedWorldFixtures } from '../runners/bot/tests/worlds';
import type { LapseScriptIo } from './lapse.types';

const DAY = 24 * 60 * 60 * 1000;

/** Момент расчёта тестов: 15 янв. 2027, 12:00 UTC — до обхода 19:00. */
export const AT = Date.UTC(2027, 0, 15, 12);

/**
 * Каталог данных для тестов скриптов срока: свежий мир `core-education` во
 * временном каталоге ОС (не `data/`), поверх — записи студентов под случай.
 * Каталог удаляет `dispose`.
 */
export class LapseDataDir {
  private constructor(readonly dir: string) {}

  static async create(): Promise<LapseDataDir> {
    const dir = await mkdtemp(join(tmpdir(), 'lapse-'));
    await seedWorldFixtures({
      targetDir: join(dir, 'data'),
      cacheDir: join(dir, 'cache'),
      force: true,
    });
    return new LapseDataDir(dir);
  }

  /** Каталог данных (`DB_DIR`). */
  get dbDir(): string {
    return join(this.dir, 'data');
  }

  async dispose(): Promise<void> {
    await rm(this.dir, { recursive: true, force: true });
  }

  /** Поток мира в статусе `status` (первый такой). */
  async stream(status: StreamState['status']): Promise<StreamState> {
    const streams = await this.json<StreamState[]>(DATA_FILES.stream);
    const found = streams.find((stream) => stream.status === status);
    if (found === undefined) throw new Error(`В мире нет потока ${status}`);
    return found;
  }

  /** Пользователи мира: их `uuid` и имена. */
  async users(): Promise<{ uuid: string; name: string }[]> {
    return this.json(DATA_FILES.user);
  }

  /** Записи студентов файла целиком заменяются этими. */
  async writeStudents(students: readonly StudentState[]): Promise<void> {
    await Bun.write(
      join(this.dbDir, DATA_FILES.student),
      JSON.stringify(students, undefined, 2),
    );
  }

  async students(): Promise<Record<string, unknown>[]> {
    return this.json(DATA_FILES.student);
  }

  /** Отпечаток всех файлов каталога данных: «байты те же». */
  async fingerprint(): Promise<Record<string, string>> {
    const out: Record<string, string> = {};
    const walk = async (dir: string): Promise<void> => {
      for (const entry of await readdir(dir, { withFileTypes: true })) {
        const path = join(dir, entry.name);
        if (entry.isDirectory()) await walk(path);
        else {
          const bytes = await readFile(path);
          out[relative(this.dbDir, path)] = createHash('sha256')
            .update(bytes)
            .digest('hex');
        }
      }
    };
    await walk(this.dbDir);
    return out;
  }

  private async json<T>(file: string): Promise<T> {
    return Bun.file(join(this.dbDir, file)).json();
  }
}

/** Запись студента «учится» в потоке `streamId` с моментом начала простоя `idleSince`. */
export const studying = (
  uuid: string,
  stream: StreamState,
  userId: string,
  idleSince: number,
  extra: Partial<StudentState> = {},
): StudentState => ({
  uuid,
  streamId: stream.uuid,
  userId,
  enrolledAt: idleSince,
  activeSince: idleSince,
  status: 'active',
  currentStepId: firstStep(stream),
  steps: [],
  createdAt: idleSince,
  updatedAt: idleSince,
  version: 0,
  ...extra,
});

/** Все шаги снимка потока пройдены в `at`: запись ждёт итога. */
export const allStepsDone = (stream: StreamState, at: number) =>
  stream.contentSnapshot.flatMap((project) =>
    project.lessons.flatMap((lesson) =>
      lesson.stepIds.map((stepId) => ({
        stepId,
        status: 'completed' as const,
        issuedAt: at,
        completedAt: at,
      })),
    ),
  );

const firstStep = (stream: StreamState): string => {
  const step = stream.contentSnapshot[0]?.lessons[0]?.stepIds[0];
  if (step === undefined) throw new Error('У потока мира нет шагов');
  return step;
};

/** Дней назад от `AT`. */
export const daysAgo = (days: number) => AT - days * DAY;

/** Ввод-вывод в память; ответы на вопросы — по порядку. */
export function memoryIo(answers: string[] = []) {
  const out: string[] = [];
  const err: string[] = [];
  const asked: string[] = [];
  const io: LapseScriptIo = {
    log: (line) => out.push(line),
    error: (line) => err.push(line),
    prompt: (question) => {
      asked.push(question);
      return answers.shift() ?? null;
    },
  };
  return { io, out, err, asked };
}
