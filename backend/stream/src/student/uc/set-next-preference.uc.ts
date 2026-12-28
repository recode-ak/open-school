import {
  OwnStudentDqs,
  SetNextPreferenceUcDef,
  type StreamModuleDef,
  type StudentAr,
  StudentErrors,
} from '@o-scl/domain/stream';
import { type Caller, ok } from 'dmg-core';
import {
  type ParsedInputOf,
  type UnitOfWork,
  UseCaseFromDef,
} from 'dmg-core/app';
import type { StreamDeps, StreamUser } from '../../stream.module';

/** Загруженное — своя запись в потоке и модуль потока: правило выбора, запись, событие. */
type Loaded = {
  readonly student: StudentAr;
  readonly moduleId: string;
  /** Что операция меняет — контекст правила `noBegun`. */
  readonly touched: readonly StudentAr[];
};

type Input = ParsedInputOf<typeof SetNextPreferenceUcDef>;

/**
 * Выбор «что дальше»: запись находится по субъекту и потоку (`OwnStudentDqs`) —
 * id записи во входе нет, чужую не назвать. Можно ли выбрать это значение,
 * решает `StudentAr.choosePreference`; здесь — поиск записи и модуля потока,
 * вызов домена и запись через UoW.
 */
export class SetNextPreferenceUc extends UseCaseFromDef<
  typeof SetNextPreferenceUcDef,
  StreamDeps,
  Loaded,
  StreamUser
> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(SetNextPreferenceUcDef, deps, module);
  }

  protected async load({ streamId }: Input, caller: Caller<StreamUser>) {
    const students = await this.resolve.students.findByUser(
      this.subject(caller).uuid,
    );
    const student = new OwnStudentDqs(students).inStream(streamId);
    if (student === undefined) return StudentErrors.NOT_FOUND.err();
    // Модуль записи не хранится — его даёт поток (событие несёт его желаниям).
    // Потока у записи нет только при порче данных: для вызывающего — «записи нет».
    const stream = await this.resolve.streams.findById(streamId);
    if (stream === undefined) return StudentErrors.NOT_FOUND.err();
    return ok({
      student,
      moduleId: stream.view().moduleId,
      touched: [student],
    });
  }

  protected async execute(
    { preference }: Input,
    { student, moduleId }: Loaded,
    uow: UnitOfWork,
  ) {
    const chosen = student.choosePreference(preference, moduleId, this.now());
    if (!chosen.ok) return chosen;
    if (chosen.value === 'unchanged') return ok({ changed: false });
    uow.register(student, this.resolve.students);
    return ok({ changed: true });
  }
}
