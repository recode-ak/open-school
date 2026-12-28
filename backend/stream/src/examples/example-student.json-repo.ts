import { StudentRecordJsonRepo } from '../infra/student-record.json-repo';
import type { ParticipationExamples } from './participation-examples';

type Polis = ConstructorParameters<typeof StudentRecordJsonRepo>[1];

/**
 * Студенты мира без сервиса polis: перед первым чтением примеры занесены в
 * polis в памяти, а файл половин записан заново. Дальше — обычный репозиторий.
 */
export class ExampleStudentJsonRepo extends StudentRecordJsonRepo {
  constructor(
    filePath: string,
    polis: Polis,
    private readonly examples: ParticipationExamples,
  ) {
    super(filePath, polis);
  }

  protected override async rows() {
    await this.examples.seeded();
    return super.rows();
  }
}
