import type {
  CampaignAuthorRole,
  StudentLeftBy,
  StudentOutcome,
} from '@o-scl/domain/peer-review/contract';
import type { TextBuilder } from 'dmg-ui/chat-ui';
import type {
  AskPromptInput,
  CampaignProfile,
  ProfileRecipientRole,
} from './campaign-profiles.types';

/**
 * Профиль судьбы студента потока. Парные тексты «роль — исход» нейтральны по
 * тону; «завершил и прошёл» и «завершил и не прошёл» читаются одним текстом.
 * Уход записанного платформой («перестал учиться», `leftBy: 'stopped'`) — свои
 * слова; ушедшему сам и окну без снимка — прежние.
 */
export class StreamFateProfile implements CampaignProfile {
  listHeader(text: TextBuilder, title: string): TextBuilder {
    return text.bold(`✍️ Отзывы — поток «${title}»`);
  }

  askHeader(text: TextBuilder, title: string): TextBuilder {
    return text.bold(`✍️ Отзыв — поток «${title}»`);
  }

  recipientLabel(
    role: ProfileRecipientRole,
    myRole: CampaignAuthorRole,
  ): string {
    if (role === 'mentor') return 'Ментор';
    return myRole === 'subject' ? 'Одногруппник' : 'Студент';
  }

  hubCardTitle(title: string): string {
    return `Поток «${title}»`;
  }

  hubSubjectLabel(no: number, title: string): string {
    return `${no}. Поток «${title}»`;
  }

  hubMentorLabel(no: number, subjectName: string | undefined): string {
    return `${no}. Отзыв: ${subjectName ?? 'студент'}`;
  }

  hubCardText(
    myRole: CampaignAuthorRole,
    subjectOutcome: StudentOutcome,
    subjectName: string | undefined,
    leftBy?: StudentLeftBy,
  ): string {
    const name = subjectName ?? 'студент';
    const stopped = leftBy === 'stopped';
    if (myRole === 'mentor') {
      if (StreamFateProfile.completed(subjectOutcome)) {
        return `Ты был ментором этого потока. Твой подопечный ${name} завершил обучение — выдай ему отзыв: как проявлялся, что удалось, что стоит подтянуть.`;
      }
      return stopped
        ? `Ты был ментором этого потока. Твой подопечный ${name} перестал учиться — поделись наблюдениями: что можно было сделать иначе.`
        : `Ты был ментором этого потока. Твой подопечный ${name} покинул обучение — поделись наблюдениями: что можно было сделать иначе.`;
    }
    switch (subjectOutcome) {
      case 'dropped':
        return stopped
          ? 'Ты перестал учиться в этом потоке. Оставь отзыв ментору — что помогало, что мешало: школа учтёт это, а желающие пройти обучение смогут лучше понимать, что их ожидает.'
          : 'Ты покинул обучение. Оставь отзыв ментору — что помогало, что мешало: школа учтёт это, а желающие пройти обучение смогут лучше понимать, что их ожидает.';
      case 'never_started':
        return 'Ты записался, но не начал обучение. Расскажи, что остановило твоё обучение: это будет полезно школе, ментору и тем, кто хочет начать обучение в нашей школе.';
      default:
        return 'Ты завершил обучение. Поделись впечатлениями об учёбе — это помогает участникам расти, а также станет частью цифрового профиля студента и ментора.';
    }
  }

  listIntro(
    text: TextBuilder,
    myRole: CampaignAuthorRole,
    subjectOutcome: StudentOutcome,
    subjectName: string | undefined,
    leftBy?: StudentLeftBy,
  ): TextBuilder {
    const name = subjectName ?? 'студент';
    const stopped = leftBy === 'stopped';
    if (myRole === 'mentor') {
      if (StreamFateProfile.completed(subjectOutcome)) {
        return text
          .text(
            `Ты был ментором этого потока. Выдай отзыв о подопечном — ${name}: как он проявлялся в учёбе, что удалось, что стоит подтянуть.`,
          )
          .paragraph()
          .text(
            'Отзыв станет частью его цифрового профиля: следующие менторы и работодатели увидят, с чем он справляется.',
          );
      }
      return text
        .text(
          stopped
            ? `Ты был ментором этого потока. Подопечный ${name} перестал учиться — поделись наблюдениями: что удавалось, что можно было сделать иначе.`
            : `Ты был ментором этого потока. Подопечный ${name} покинул обучение — поделись наблюдениями: что удавалось, что можно было сделать иначе.`,
        )
        .paragraph()
        .text(
          `Школе это поможет лучше поддерживать студентов, а ${name} — вернуться, когда будет готов.`,
        );
    }
    switch (subjectOutcome) {
      case 'dropped':
        return text.text(
          stopped
            ? 'Ты перестал учиться в этом потоке. Ментору и школе будет полезно понять, что помогало, а что мешало. Честный отзыв — лучший вклад в школу: тем, кто только выбирает обучение, он подскажет, чего от него ожидать.'
            : 'Ты покинул обучение в этом потоке. Ментору и школе будет полезно понять, что помогало, а что мешало. Честный отзыв — лучший вклад в школу: тем, кто только выбирает обучение, он подскажет, чего от него ожидать.',
        );
      case 'never_started':
        return text.text(
          'Ты записался на поток, но не начал обучение. Расскажи, что тебя остановило: школа это учтёт и уберёт барьеры, а тем, кто раздумывает начинать, твой отзыв поможет принять решение с открытыми глазами.',
        );
      default:
        return text
          .text(
            'Ты завершил обучение в этом потоке. Расскажи о совместной учёбе: что запомнилось, что было полезно, что можно улучшить. Пиши кому хочешь и сколько хочешь.',
          )
          .paragraph()
          .text(
            'Отзыв одногруппникам поможет увидеть, что у них хорошо получается, а что стоит подтянуть. Если кто-то помог, с кем-то было приятно сотрудничать — или наоборот, опыт был неприятным, — всё это полезно и им, и тем, кто будет с ними работать.',
          )
          .paragraph()
          .text(
            'Отзыв ментору поможет понять, что у него получается, а что нет. А потенциальным студентам — понять, подходит ли им этот ментор.',
          );
    }
  }

  askPrompt(text: TextBuilder, input: AskPromptInput): TextBuilder {
    const { myRole, recipientRole, name, subjectOutcome } = input;
    text.text('Предлагаем разделить отзыв на две части.').paragraph();
    if (recipientRole === 'student') {
      text
        .text('Сначала — ')
        // Заголовок части — по роли адресата, как «Отзыв для ментора:»: его
        // копируют без правки, а читатель видит отзыв уже под именем адресата.
        .code('Отзыв для студента:')
        .text(
          myRole === 'mentor'
            ? ` как ${name} проявлял(а) себя в учёбе — сильные стороны, чего удалось достичь за поток.`
            : ` расскажи, как ${name} проявил(а) себя в учёбе — профессиональные, командные и личностные качества. Не обязательно перечислять всё — пиши то, что считаешь важным, и правду.`,
        )
        .paragraph()
        .text('Затем с новой строки — ')
        .code(
          myRole === 'mentor'
            ? 'Рекомендация по развитию:'
            : 'Как с ним работать:',
        )
        .text(
          myRole === 'mentor'
            ? ' что стоит подтянуть и в каком направлении расти.'
            : ' короткую рекомендацию тем, кто будет учиться или работать рядом.',
        );
      return text;
    }
    switch (subjectOutcome) {
      case 'dropped':
        return text
          .text('Сначала — ')
          .code('Отзыв для ментора:')
          .text(
            ' почему забросил(а) учёбу, что помогало, что мешало, какие пожелания школе и ментору.',
          )
          .paragraph()
          .text('Затем с новой строки — ')
          .code('Следует ожидать от курса:')
          .text(' твою рекомендацию тем, кто хочет выбрать это обучение.');
      case 'never_started':
        return text
          .text('Сначала — ')
          .code('Что остановило:')
          .text(' почему так и не начал(а) учёбу, что не совпало с ожиданиями.')
          .paragraph()
          .text('Затем с новой строки — ')
          .code('Моя рекомендация:')
          .text(' что стоит знать школе и тем, кто выбирает обучение.');
      default:
        return text
          .text('Сначала — ')
          .code('Отзыв для ментора:')
          .text(' что помогало учиться, что мешало, чего не хватило.')
          .paragraph()
          .text('Затем с новой строки — ')
          .code('Моя рекомендация студентам:')
          .text(' кому и почему подойдёт этот ментор.');
    }
  }

  /** Студент завершил поток: прошёл или нет — тексты не различают. */
  private static completed(outcome: StudentOutcome): boolean {
    return outcome === 'completed_passed' || outcome === 'completed_not_passed';
  }
}
