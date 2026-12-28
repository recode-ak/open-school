import { StreamRecordJsonRepo } from '../infra/stream-record.json-repo';
import { StudentRecordJsonRepo } from '../infra/student-record.json-repo';
import type { HalfFiles, SwitchRead, SwitchSource } from './polis-switch.types';

/**
 * Половины из файлов вместе с polis — репозиториями новой версии, как их
 * прочтёт бот, но состояния целиком: сравнивают и возвращают каждое поле.
 */
export class HalvesJsonRepo {
  private readonly streams: StreamRecordJsonRepo;
  private readonly students: StudentRecordJsonRepo;

  constructor({ streamFile, studentFile }: HalfFiles, source: SwitchSource) {
    this.streams = new StreamRecordJsonRepo(streamFile, source);
    this.students = new StudentRecordJsonRepo(studentFile, source);
  }

  async read(): Promise<SwitchRead> {
    const streams = await this.streams.findAll();
    const marks = await this.students.marks();
    const students = await this.students.findByStreams([
      ...new Set(marks.map(({ streamId }) => streamId)),
    ]);
    const all = [...(await this.streams.marks()), ...marks];
    const found = new Set([...streams, ...students].map(({ uuid }) => uuid));
    return {
      streams: streams.map((it) => it.snapshot()),
      students: students.map((it) => it.snapshot()),
      problems: all.flatMap(({ uuid, begun }) => {
        if (begun) return [`${uuid}: начато и не закончено: ${begun.action}`];
        return found.has(uuid) ? [] : [`${uuid}: вместе с polis не читается`];
      }),
    };
  }
}
