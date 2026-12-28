import { writeFile } from 'node:fs/promises';
import type { StudyPastArgs, StudyPastFile } from './study-past.types';

/** Файл вызовов: пишется один раз, внутри имена людей. */
export class StudyPastPlanFile {
  constructor(private readonly path: string) {}

  exists(): Promise<boolean> {
    return Bun.file(this.path).exists();
  }

  async write(content: StudyPastFile): Promise<void> {
    const text = `${JSON.stringify(content, null, 1)}\n`;
    await writeFile(this.path, text, { flag: 'wx', mode: 0o600 });
  }

  /** Нет, оборван или посчитан для другого polis — исключение. */
  async read({
    polisUrl,
    schoolPolisId,
  }: StudyPastArgs): Promise<StudyPastFile> {
    if (!(await this.exists())) throw new Error(`файла нет: ${this.path}`);
    const file: StudyPastFile = await Bun.file(this.path).json();
    if (file.polisUrl !== polisUrl || file.schoolPolisId !== schoolPolisId) {
      throw new Error(
        `файл посчитан для ${file.polisUrl}, полис школы ${file.schoolPolisId}`,
      );
    }
    return file;
  }
}
