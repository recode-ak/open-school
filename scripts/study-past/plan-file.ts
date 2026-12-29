import { writeFile } from 'node:fs/promises';
import type { StudyPastArgs, StudyPastFile } from './study-past.types';

/**
 * Файл вызовов: пишется один раз, внутри имена людей. Несёт контрольную сумму
 * всего содержимого: правка руками положила бы ссылки чужим людям.
 */
export class StudyPastPlanFile {
  constructor(private readonly path: string) {}

  exists(): Promise<boolean> {
    return Bun.file(this.path).exists();
  }

  async write(content: StudyPastFile): Promise<void> {
    const sum = StudyPastPlanFile.sumOf(content);
    const text = `${JSON.stringify({ sum, ...content }, null, 1)}\n`;
    await writeFile(this.path, text, { flag: 'wx', mode: 0o600 });
  }

  /** Нет, оборван, изменён или посчитан для другого polis — исключение. */
  async read({
    polisUrl,
    schoolPolisId,
  }: StudyPastArgs): Promise<StudyPastFile> {
    if (!(await this.exists())) throw new Error(`файла нет: ${this.path}`);
    const { sum, ...file }: StudyPastFile & { readonly sum?: string } =
      await Bun.file(this.path).json();
    if (sum !== StudyPastPlanFile.sumOf(file)) {
      throw new Error(
        `файл изменён после plan, контрольная сумма не сошлась: ${this.path}`,
      );
    }
    if (file.polisUrl !== polisUrl || file.schoolPolisId !== schoolPolisId) {
      throw new Error(
        `файл посчитан для ${file.polisUrl}, полис школы ${file.schoolPolisId}`,
      );
    }
    return file;
  }

  /** Порядок полей и записей — часть содержимого: разбор JSON его хранит. */
  private static sumOf(content: StudyPastFile): string {
    const text = JSON.stringify(content);
    return new Bun.CryptoHasher('sha256').update(text).digest('hex');
  }
}
