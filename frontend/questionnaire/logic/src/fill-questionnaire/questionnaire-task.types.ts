/** Анкета дела по его `refs`; не по схеме вида — нет. */
export type AnketaOf = (refs: Readonly<Record<string, string>>) =>
  | {
      readonly questionnaireId: string;
      readonly courseId?: string | undefined;
    }
  | undefined;
