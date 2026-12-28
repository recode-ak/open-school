/** Что примерам нужно от записей людей, потоков и студентов каталога. */
export type ExampleRow = {
  readonly uuid: string;
  readonly name?: string;
  readonly title?: string;
  readonly number?: number;
  readonly mentorId?: string;
  readonly userId?: string;
};
