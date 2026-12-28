import {
  AcceptGroupLeaveUcDef,
  SchoolStudentDqs,
  type StreamModuleDef,
  type StudentAr,
} from '@o-scl/domain/stream';
import { type Identified, ok } from 'dmg-core';
import {
  type ParsedInputOf,
  type UnitOfWork,
  UseCaseFromDef,
} from 'dmg-core/app';
import type { StreamDeps } from '../../stream.module';

type Input = ParsedInputOf<typeof AcceptGroupLeaveUcDef>;
type Loaded = { readonly students: readonly StudentAr[] };

/**
 * Уход из группы студентов школы: событие `leftGroup` на каждой живой записи
 * студента в потоках школы (по сообщению ментору потока). Выбывшему и не
 * студенту — пустой успех: уход из группы не уход с потока, статус записи не
 * меняется. Начатая запись пропускается (D-DEBT-65): сигнал не повторится, и отказ
 * лишил бы сообщения и менторов других потоков.
 */
export class AcceptGroupLeaveUc extends UseCaseFromDef<
  typeof AcceptGroupLeaveUcDef,
  StreamDeps,
  Loaded,
  Identified
> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(AcceptGroupLeaveUcDef, deps, module);
  }

  /** Живые записи пользователя в потоках школы (`SchoolStudentDqs.liveIn`). */
  protected async load({ userId }: Input) {
    const { streams, students } = this.resolve;
    const records = await students.findByUser(userId);
    const found = await streams.findByIds([
      ...new Set(records.map((record) => record.view().streamId)),
    ]);
    const live = new SchoolStudentDqs(records, found).liveIn(
      this.resolve.schoolId,
    );
    return ok({ students: live.filter((it) => it.begun() === undefined) });
  }

  protected async execute(_: Input, { students }: Loaded, uow: UnitOfWork) {
    const at = this.now();
    for (const student of students) {
      const noted = student.noteLeftGroup(at);
      if (!noted.ok) return noted;
      uow.register(student, this.resolve.students);
    }
    return ok({});
  }
}
