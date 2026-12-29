import { writeFile } from 'node:fs/promises';

/** Для какого polis посчитан файл: чужой `--polis` или `--school` — отказ. */
export type PlanAddress = {
  readonly polisUrl: string;
  readonly schoolPolisId: string;
};

/**
 * Файл вызовов: пишется один раз, внутри имена людей. Несёт контрольную сумму
 * всего содержимого: правка руками положила бы ссылки чужим людям.
 */
export class PlanFile<T extends PlanAddress> {
  constructor(private readonly path: string) {}

  exists(): Promise<boolean> {
    return Bun.file(this.path).exists();
  }

  async write(content: T): Promise<void> {
    const sum = PlanFile.sumOf(content);
    const text = `${JSON.stringify({ sum, ...content }, null, 1)}\n`;
    await writeFile(this.path, text, { flag: 'wx', mode: 0o600 });
  }

  /** Нет, оборван, изменён или посчитан для другого polis — исключение. */
  async read({ polisUrl, schoolPolisId }: PlanAddress): Promise<T> {
    if (!(await this.exists())) throw new Error(`файла нет: ${this.path}`);
    const { sum, ...rest }: T & { readonly sum?: string } = await Bun.file(
      this.path,
    ).json();
    // Состав держит сумма: её считали от того, что записал `write`
    const file = rest as unknown as T;
    if (sum !== PlanFile.sumOf(file)) {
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
  private static sumOf(content: PlanAddress): string {
    const text = JSON.stringify(content);
    return new Bun.CryptoHasher('sha256').update(text).digest('hex');
  }
}
