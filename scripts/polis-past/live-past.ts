import { join, resolve } from 'node:path';
import {
  DATA_FILES,
  polisSource,
  U7_SCHOOL_ID,
  U7_SCHOOL_STATIC,
} from '@o-scl/assembly';
import {
  type PastNow,
  type PastStep,
  type PastStreamAbout,
  PastStreams,
} from '@o-scl/be-stream';
import {
  CourseModuleDef,
  GetModuleTitleUcDef,
} from '@o-scl/domain/course/contract';
import { NUR_UUID, ScriptApp } from '../_app';
import { warnOnlyLogger } from '../_course-client';
import { TerminalIo } from '../terminal-io';
import { PolisLink } from './polis-link';
import type {
  LivePastInput,
  PastRow,
  PastSchool,
  PolisPastPorts,
} from './polis-past.types';

/**
 * Прошлые потоки школы и polis по адресу: что в нём уже есть и чего не хватает.
 * Адреса нет — как если бы polis о потоках не знал.
 */
export class LivePast {
  private constructor(
    readonly past: PastStreams,
    private readonly input: LivePastInput,
    private readonly app: ScriptApp,
    private readonly link: PolisLink,
  ) {}

  /** Порты запуска из терминала. */
  static terminalPorts(): PolisPastPorts {
    return {
      io: new TerminalIo(),
      open: (dbDir, url) =>
        ScriptApp.create({
          dbDir,
          logger: warnOnlyLogger,
          openPolis: polisSource(url),
        }),
      wait: (ms) => Bun.sleep(ms),
      now: () => Date.now(),
    };
  }

  /** Потоки каталога: polis для них не нужен. */
  static async read(
    { dbDir, schoolPolisId, leftFile, files }: LivePastInput,
    { now }: Pick<PolisPastPorts, 'now'>,
  ): Promise<PastStreams> {
    return PastStreams.read({
      streamFile: files?.streamFile ?? join(resolve(dbDir), DATA_FILES.stream),
      studentFile:
        files?.studentFile ?? join(resolve(dbDir), DATA_FILES.student),
      schoolId: U7_SCHOOL_ID,
      schoolPolisId,
      moverId: NUR_UUID,
      lastBefore: U7_SCHOOL_STATIC.streamNumberBase,
      at: now(),
      ...(leftFile !== undefined && { leftFile }),
    });
  }

  static async open(
    input: LivePastInput,
    ports: Omit<PolisPastPorts, 'io'>,
  ): Promise<LivePast> {
    const past = await LivePast.read(input, ports);
    const app = await ports.open(input.dbDir, input.polisUrl);
    const link = new PolisLink(app, ports.wait);
    return new LivePast(past, input, app, link);
  }

  async rows(streams: readonly PastStreamAbout[]): Promise<PastRow[]> {
    const rows: PastRow[] = [];
    for (const about of streams) rows.push(await this.row(about));
    return rows;
  }

  async row(about: PastStreamAbout): Promise<PastRow> {
    const name = await this.name(about);
    const now = await this.now(about);
    return { about, name, plan: this.past.plan(about.streamId, name, now) };
  }

  perform(step: PastStep) {
    return this.link.perform(step);
  }

  /** Полис школы; не назван — нет. */
  async school(): Promise<PastSchool | undefined> {
    const { polisUrl, schoolPolisId } = this.input;
    if (polisUrl === undefined) return undefined;
    const school = await this.link.school(schoolPolisId);
    if (!school.ok) {
      throw new Error(`полис школы не прочитан: ${school.error.code}`);
    }
    return school.value;
  }

  private async now({ ids }: PastStreamAbout): Promise<PastNow | undefined> {
    if (this.input.polisUrl === undefined) return undefined;
    const now = await this.link.read(ids);
    if (!now.ok) throw new Error(`polis не прочитан: ${now.error.code}`);
    return now.value;
  }

  private async name({ streamId, moduleId }: PastStreamAbout): Promise<string> {
    // Название модуля отдаётся только приложению, не человеку.
    const module = await this.app.runAsApp(
      'polis-past',
      CourseModuleDef,
      GetModuleTitleUcDef,
      { moduleId },
    );
    if (!module.ok) throw new Error(`модуль потока: ${module.error.code}`);
    return this.past.name(
      streamId,
      U7_SCHOOL_STATIC.polis.namePrefix,
      module.value.title,
    );
  }
}
