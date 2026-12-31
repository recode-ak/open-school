import { cpSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import {
  DATA_FILES,
  RoundsMovedMark,
  STREAM_RECORDS_FILE,
  STUDENT_RECORDS_FILE,
  U7_SCHOOL_STATIC,
} from '@o-scl/assembly';
import { DerivedPolisIds, StreamExamples } from '@o-scl/be-stream';
import type { AnyUseCaseDef, Caller } from 'dmg-core';
import type { ModuleFacades } from 'dmg-core/app';
import { MemoryLogger } from 'dmg-core/testing';
import { FoundPolisUcDef } from 'open-polis/polis';
import {
  registerWorld,
  seedWorldFixtures,
  type WorldDefinition,
} from '../../runners/bot/tests/worlds';
import type { SchoolStaff } from './full-world.types';
import type { PolisEyes } from './polis-eyes';

const BASIS = 'Посев тестового мира';

type StreamRow = {
  readonly uuid: string;
  readonly title: string;
  readonly number?: number;
  readonly mentorId?: string;
};

/** Командная строка polis: операция, ввод, чьим именем; ответ — вывод. */
export type PolisCli = (
  operation: string,
  input: unknown,
  person: string,
) => Promise<string>;

/** Посев мира в каталог бота и в живой polis — его же операциями. */
export class WorldSeed {
  private readonly school = U7_SCHOOL_STATIC.polis;
  private readonly staff: readonly string[];

  constructor(
    private readonly dbDir: string,
    private readonly world: WorldDefinition,
    staff: SchoolStaff,
  ) {
    this.staff = [...staff.mentors, ...staff.organizers];
  }

  /**
   * Каталог бота на момент `at`. Людей отдаёт сервис: их файл уходит в `people`,
   * у бота его не остаётся. `isMarked` — оставить `world.json`: production с ним
   * не стартует, а dev-режим хранит в нём часы.
   */
  async files(at: number, people: string, isMarked: boolean): Promise<void> {
    registerWorld(this.world);
    await seedWorldFixtures({
      worldName: this.world.name,
      targetDir: this.dbDir,
      anchorDate: new Date(at),
    });
    const users = join(this.dbDir, DATA_FILES.user);
    cpSync(users, people);
    rmSync(users);
    if (!isMarked) rmSync(join(this.dbDir, 'world.json'));
  }

  /**
   * Полис школы — командой polis до запуска сервиса: `registerPolis` в договоре
   * для приложений нет. Своего id он не берёт, а бот знает id школы из кода,
   * поэтому школа стоит внутри полиса мира: `foundPolis` id принимает.
   */
  async schoolPolis(cli: PolisCli): Promise<void> {
    const base = { basis: BASIS, leaderId: this.leader };
    const world = await cli(
      'polis.registerPolis',
      { ...base, name: 'Тестовый мир' },
      this.leader,
    );
    const parentId = /"polisId":\s*"([^"]+)"/.exec(world)?.[1];
    if (parentId === undefined) throw new Error(`registerPolis: ${world}`);
    const mentors = this.streams().flatMap((it) => it.mentorId ?? []);
    const others = new Set([...this.staff, ...mentors]);
    others.delete(this.leader);
    await cli(
      'polis.foundPolis',
      {
        ...base,
        parentId,
        polisId: this.school.id,
        kind: 'company',
        name: U7_SCHOOL_STATIC.name,
        ownerApp: 'open-school',
        organizerIds: [...others],
      },
      this.leader,
    );
  }

  /** Отметка о переносе отзывов и анкет: без неё production о кругах молчит. */
  async roundsMoved(at: number, polisUrl: string): Promise<void> {
    const numbers = { rounds: 0, reviews: 0, questionnaires: 0, answers: 0 };
    await new RoundsMovedMark(this.dbDir).place({ at, polisUrl, numbers });
  }

  /** Полис каждого потока, его проект, набор и участие. */
  async streamPolises(polis: PolisEyes): Promise<void> {
    const { school } = this;
    for (const { uuid, title, number, mentorId } of this.streams()) {
      if (mentorId === undefined) continue;
      await polis.must(
        FoundPolisUcDef,
        {
          basis: BASIS,
          leaderId: mentorId,
          parentId: school.id,
          polisId: new DerivedPolisIds(school.id, uuid).polisId,
          kind: 'project',
          name: `${school.namePrefix}/${title} - ${number ?? uuid}`,
          ownerApp: 'open-school',
        },
        this.leader,
      );
    }
    const at = (file: string) => join(this.dbDir, file);
    const logger = new MemoryLogger();
    await new StreamExamples({
      streams: { from: at(DATA_FILES.stream), halves: at(STREAM_RECORDS_FILE) },
      students: {
        from: at(DATA_FILES.student),
        halves: at(STUDENT_RECORDS_FILE),
      },
      schoolPolisId: school.id,
      facades: {
        call: (def: AnyUseCaseDef, input: never, caller: Caller) =>
          polis.call(def, input, caller),
      } as unknown as ModuleFacades,
      logger,
    }).seeded();
    // Посев мира предупреждает и идёт дальше; здесь пропуск — уже не тот мир
    const missed = logger.records.filter((it) => it.level === 'warn');
    if (missed.length > 0) {
      throw new Error(`Посев polis: ${JSON.stringify(missed, null, 2)}`);
    }
  }

  private get leader(): string {
    const [leader] = this.staff;
    if (leader === undefined) throw new Error('Посев: у школы нет ментора');
    return leader;
  }

  private streams(): readonly StreamRow[] {
    const file = join(this.dbDir, DATA_FILES.stream);
    return JSON.parse(readFileSync(file, 'utf8'));
  }
}
