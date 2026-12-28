import { StreamRecordJsonRepo } from '../infra/stream-record.json-repo';
import type { StreamExamples } from './stream-examples';

type Polis = ConstructorParameters<typeof StreamRecordJsonRepo>[1];

/** Потоки мира без сервиса polis — как `ExampleStudentJsonRepo` со студентами. */
export class ExampleStreamJsonRepo extends StreamRecordJsonRepo {
  constructor(
    filePath: string,
    polis: Polis,
    private readonly examples: Pick<StreamExamples, 'seeded'>,
  ) {
    super(filePath, polis);
  }

  protected override async rows() {
    await this.examples.seeded();
    return super.rows();
  }
}
