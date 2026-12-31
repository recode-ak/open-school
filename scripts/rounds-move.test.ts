import { afterEach, describe, expect, it } from 'bun:test';
import { readdir, stat } from 'node:fs/promises';
import { SCHOOL_APP } from '@o-scl/domain/projects/contract';
import {
  CloseRoundUcDef,
  FinishAnswerUcDef,
  GetRoundUcDef,
  OpenRoundUcDef,
  QuestionnairesModuleDef,
  SaveAnswerUcDef,
} from '@o-scl/domain/questionnaires/contract';
import { UserCaller } from 'dmg-core';
import { expectOk, useTempDir } from 'dmg-core/testing';
import { company } from 'open-polis/connect';
import { PolisService } from '../runners/assembly/tests/polis-service';
import { PolisLink } from './polis-link';
import { RoundsMoveRun } from './rounds-move';
import { OldRecordFiles } from './rounds-move/old-records';
import example from './rounds-move/rounds.example.json';
import {
  EXPORTED_AT,
  MENTOR,
  oldWindow,
  putRecords,
  SCHOOL_POLIS,
  sample,
} from './rounds-move/rounds-move.test-kit';
import type {
  MovedFile,
  MovedRound,
  OldRecords,
} from './rounds-move/rounds-move.types';
import { memoryIo } from './script-io.test-kit';

// Выгрузка целиком: из прежних файлов — в файл переноса. Случаи по родам записей —
// рядом, в `./rounds-move/`.

const dir = useTempDir('rounds-move-');
const places = RoundsMoveRun.placesOf(SCHOOL_POLIS);
const { polis } = RoundsMoveRun.terminalPorts();

const run = async (name = 'rounds.json', now = EXPORTED_AT) => {
  const { io, out, err } = memoryIo();
  const file = dir().file(name);
  const ports = { io, places, polis, now: () => now };
  const code = await RoundsMoveRun.run(['export', file], dir().path, ports);
  return { code, file, out: out.join('\n'), err: err.join('\n') };
};
const put = (records: OldRecords) => putRecords(dir().path, records);
const readFile = (file: string): Promise<MovedFile> => Bun.file(file).json();

describe('rounds-move export', () => {
  it('образец для polis — ровно то, что выгружает скрипт', async () => {
    await put(sample());
    const { code, file, err } = await run();

    expect({ code, err }).toEqual({ code: 0, err: '' });
    expect(await readFile(file)).toEqual(example as unknown as MovedFile);
  });

  it('файл читает только хозяин; в выводе — числа', async () => {
    await put(sample());
    const { file, out } = await run();

    expect((await stat(file)).mode & 0o777).toBe(0o600);
    expect(out.split('\n')).toEqual([
      'Кругов: 10',
      'Окон: 4 — написали все: 1, вышел срок: 3; пустых: 1',
      'Отзывов: 6',
      'Анкет: 6 — законченных: 3, прерванных: 2, идущих: 1',
      'Ответов в анкетах: 31, в файле — 31',
      'Персональных: 6',
      'Окон, чей id сменился: 4',
      'Снято ответов на скрытые вопросы: 0',
      'Ждущих желаний с кончившейся анкетой: законченных — 0, прерванных — 0',
      `Файл: ${file}, права 600`,
    ]);
  });

  it('персональны анкеты и только они', async () => {
    await put(sample());
    const { rounds } = await readFile((await run()).file);

    for (const round of rounds) {
      const isQuestionnaire = round.occasion.kind === 'course-wish';
      expect('personal' in round).toBe(isQuestionnaire);
    }
  });

  it('порядок записей в прежних файлах на выгрузку не влияет', async () => {
    const { windows, reviews, questionnaires } = sample();
    await put(sample());
    const first = await run('first.json');
    await put({
      windows: windows.toReversed(),
      reviews: reviews.toReversed(),
      questionnaires: questionnaires.toReversed(),
    });
    const second = await run('second.json');

    expect(await Bun.file(second.file).text()).toBe(
      await Bun.file(first.file).text(),
    );
  });

  it('готовый файл не перезаписывает', async () => {
    await put(sample());
    const { file } = await run();
    const before = await Bun.file(file).text();
    const again = await run();

    expect(again.code).toBe(1);
    expect(again.err).toContain('EEXIST');
    expect(await readdir(dir().path)).not.toContain('rounds.json.part');
    expect(await Bun.file(file).text()).toBe(before);
  });

  it('отказы — сразу все, файла нет; слов и имён в них нет', async () => {
    const { windows, reviews, questionnaires } = sample();
    const [first] = questionnaires;
    const open = oldWindow('идёт', 'студент', { expiresAt: EXPORTED_AT + 1 });
    const likert = { ...first, kind: 'likert' } as unknown as typeof first;
    const alien = { ...first, ownerInfo: {} } as unknown as typeof first;
    const twin = oldWindow('близнец', 'студент');
    await put({
      windows: [...windows, open, twin],
      reviews,
      questionnaires: [likert, alien].flatMap((it) => (it ? [it] : [])),
    });
    const { code, file, out, err } = await run();

    expect({ code, out }).toEqual({ code: 1, out: '' });
    expect(await Bun.file(file).exists()).toBe(false);
    expect(err.split('\n').map((line) => line.split(' — ').at(-1))).toEqual([
      'Не переносится записей: 5. Файл не собран',
      'запись не читается: kind',
      'запись не читается: ownerInfo.courseId',
      'окно ещё открыто',
      ...['один круг на две записи', 'один круг на две записи'],
    ]);
    // Оператор ищет прежние записи: id нового круга ему ничего не скажет
    for (const { uuid } of [open, twin, ...windows.slice(1, 2)]) {
      expect(err).toContain(uuid);
    }
  });

  it('битый файл — отказ с путём: слов из него в выводе нет', async () => {
    await put(sample());
    const path = dir().file(OldRecordFiles.REVIEWS);
    await Bun.write(path, '[{ "text": секрет }]');
    const { code, err } = await run();

    expect({ code, err }).toEqual({
      code: 1,
      err: `файл не разобран: ${path}`,
    });
  });

  it('прежнего файла нет — отказ, а не пустая выгрузка', async () => {
    await put(sample());
    await Bun.file(dir().file(OldRecordFiles.REVIEWS)).delete();
    const { code, err } = await run();

    expect(code).toBe(1);
    expect(err).toContain('файла нет');
  });

  it('без каталога или файла не запускается', async () => {
    const { io, err } = memoryIo();
    const ports = { io, places, polis, now: () => EXPORTED_AT };

    expect(await RoundsMoveRun.run(['export', 'f'], undefined, ports)).toBe(1);
    expect(await RoundsMoveRun.run(['export'], dir().path, ports)).toBe(1);
    expect(err.join('\n')).toContain('DB_DIR обязателен');
    expect(err.join('\n')).toContain('rounds-move.ts export <файл>');
  });
});

const isDone = ({ closed }: MovedRound) => closed?.by === 'all';

describe('настоящий polis принимает каждый круг образца', () => {
  const leader = { personId: MENTOR, name: 'Ментор' };
  const { rounds } = example as unknown as MovedFile;
  let polis: PolisService | undefined;
  afterEach(() => polis?.stop());

  const link = () => {
    const polisIds = [...new Set(rounds.map(({ polisId }) => polisId))];
    const companies = polisIds.map((polisId) =>
      company({
        polisId,
        name: `Полис ${polisId}`,
        ownerApp: SCHOOL_APP,
        leader,
      }),
    );
    polis = new PolisService(companies, Date.now);
    return new PolisLink(polis.source.url, QuestionnairesModuleDef, 'test');
  };

  /** Тот же круг живыми командами: слова задачи — любые, срок ещё впереди. */
  const replay = async (api: PolisLink, round: MovedRound) => {
    const {
      app: _,
      openedAt: __,
      closed,
      answers,
      expiresAt,
      ...input
    } = round;
    const asked = input.asked.map((each) => ({
      ...each,
      task: { kind: 'test', text: 'Ответить', refs: {} },
    }));
    const { opened } = expectOk(
      await api.call(OpenRoundUcDef, { ...input, asked }),
    );
    expect(opened).toBe(true);
    let isClosed = false;
    for (const { askedId, said, finishedAt } of answers) {
      const uuid = asked.find((it) => it.askedId === askedId)?.personId ?? '';
      const by = new UserCaller({ type: 'user', uuid } as never);
      for (const { at: ___, ...each } of said) {
        expectOk(await api.call(SaveAnswerUcDef, { askedId, ...each }, by));
      }
      if (finishedAt === undefined) continue;
      const done = await api.call(FinishAnswerUcDef, { askedId }, by);
      isClosed = expectOk(done).roundClosed;
    }
    expect(isClosed).toBe(isDone(round));
    if (closed?.by === 'app') {
      const { reason } = closed;
      const { roundId } = round;
      expectOk(await api.call(CloseRoundUcDef, { roundId, reason }));
    }
  };

  it('вопросы, ветки, порядок ответов и «все закончили» сходятся', async () => {
    const api = link();
    for (const round of rounds) await replay(api, round);

    // Слова круга открыты, когда закончили все: они те же, что в файле
    for (const { roundId, answers } of rounds.filter(isDone)) {
      const { answers: told } = expectOk(
        await api.call(GetRoundUcDef, { roundId }),
      );
      expect(told?.map(({ askedId, said }) => ({ askedId, said }))).toEqual(
        answers.map(({ askedId, said }) => ({
          askedId,
          said: said.map(({ at: _, ...each }) => each),
        })),
      );
    }
  });
});
