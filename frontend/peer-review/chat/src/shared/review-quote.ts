import { type TextLimit, TextTrimmer } from 'dmg-ui/chat-ui';
import { QUOTE_MAX } from './review-texts';

/** Записанный текст в кавычках над вводом нового: длинный — с «…». */
export class ReviewQuote {
  private constructor() {}

  /** `limit` — сколько знаков берёт сообщение с кнопками: нужна его мера. */
  static of(text: string, { unit }: TextLimit): string {
    const trimmer = new TextTrimmer({ max: QUOTE_MAX, unit });
    return `«${trimmer.trimString(text)}»`;
  }
}
