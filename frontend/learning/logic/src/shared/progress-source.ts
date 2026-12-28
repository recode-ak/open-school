import {
  GetStreamUcDef,
  GetStudentInStreamUcDef,
  GetStudentProgressUcDef,
  StreamErrors,
  type StudentView,
} from '@o-scl/domain/stream/contract';
import type { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { People, Silence } from '@o-scl/fe-app';
import { type DomainError, err, ok, type Result } from 'dmg-core';
import type { ReadPort } from 'dmg-ui';
import type { ProgramAudience } from './program-source';
import type { ProgressCalc, ProgressSourceData } from './progress-source.types';

/** Чтения, на которых стоит прогресс: запись с расчётами, поток, своя запись и имя. */
type ProgressUcs =
  | typeof GetStreamUcDef
  | typeof GetStudentInStreamUcDef
  | typeof GetStudentProgressUcDef
  | typeof GetUsersByIdsUcDef;

/** Чтение прогресса: те же query UC, что объявлены в `reads` экрана. */
export type ProgressRead = ReadPort<{ readonly reads: ProgressUcs[] }>;

/**
 * Источник экрана прогресса студента: запись по `studentId`, её поток,
 * аудитория и имя. Права — только из ответов UC: ментор — `canManage`,
 * студент — `getStudentInStream` вернул эту же запись, прочие — гости.
 * Ответ без расчётов — отказ «поток не найден».
 */
export class ProgressSource implements ProgressSourceData {
  readonly audience: ProgramAudience;
  readonly streamId: string;
  readonly student: StudentView;
  readonly calc: ProgressCalc;
  readonly title: string;
  readonly name?: string;

  private constructor(data: ProgressSourceData) {
    this.audience = data.audience;
    this.streamId = data.streamId;
    this.student = data.student;
    this.calc = data.calc;
    this.title = data.title;
    this.name = data.name;
  }

  /**
   * Читает запись с расчётами, поток, свою запись актора (кроме ментора) и
   * имя студента (кроме самого студента). Запись не найдена — отказ домена до
   * остальных чтений; имя не нашлось — экран открыт без него.
   */
  static async read(
    read: ProgressRead,
    studentId: string,
  ): Promise<Result<ProgressSource, DomainError>> {
    const progress = await read(GetStudentProgressUcDef, { studentId });
    if (!progress.ok) return progress;
    const student = progress.value.student;
    const streamId = student.streamId;
    const stream = await read(GetStreamUcDef, { streamId });
    if (!stream.ok) return stream;
    const calc = progress.value.progress;
    if (calc === undefined) {
      return err(StreamErrors.NOT_FOUND.make({ streamId }));
    }
    const title = stream.value.title;
    const base = { streamId, student, calc, title };
    if (stream.value.canManage) {
      const name = await ProgressSource.nameOf(read, student.userId);
      return ok(new ProgressSource({ ...base, audience: 'mentor', name }));
    }
    const own = await read(GetStudentInStreamUcDef, { streamId });
    // Кто смотрит, неизвестно: вид гостя студенту был бы неправдой.
    if (!own.ok && Silence.is(own.error)) return own;
    // Прочий отказ чтения своей записи не закрывает экран: зритель — гость.
    if (own.ok && own.value.student?.uuid === student.uuid) {
      return ok(new ProgressSource({ ...base, audience: 'student' }));
    }
    const name = await ProgressSource.nameOf(read, student.userId);
    return ok(new ProgressSource({ ...base, audience: 'guest', name }));
  }

  /** Имя человека; профиля нет или чтение отказало — `undefined`. */
  private static async nameOf(
    read: ProgressRead,
    userId: string,
  ): Promise<string | undefined> {
    // Имя — украшение экрана: отказ чтения не закрывает его и в данные не идёт (ERR-07).
    const people = await People.readOrNone(read, [userId]);
    return people.nameOf(userId);
  }
}
