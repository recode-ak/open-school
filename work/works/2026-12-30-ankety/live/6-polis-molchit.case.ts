import type { ChatCase } from 'dmg-ui/tg-bot/testing';

/**
 * polis молчит, когда человек заканчивает анкету: отказ словами, ответы целы,
 * после возврата та же кнопка доводит дело до конца. Перед восьмым шагом
 * ведущий даёт в другом терминале `bun run world:restart polis 40`, перед
 * девятым ждёт ответа команды «polis поднят». Часы не двигает.
 */
export const chatCase: ChatCase = {
  title:
    '6. polis молчит на «Готово»: отказ словами, после возврата всё на месте',
  version: 1,
  steps: [
    {
      who: 'candidate',
      path: [
        '/start',
        'Курсы',
        ...['След. курс ▶️', 'След. курс ▶️'],
        'След. курс ▶️',
      ],
      expect: 'Тест. Курс',
      expectBtn: 'Хочу пройти курс',
    },
    {
      who: 'candidate',
      pressIn: ['Тест. Курс', 'Хочу пройти курс'],
      expect: 'В анкете 3 вопроса.',
    },
    { who: 'candidate', press: 'Начать анкету', expect: 'Вопрос 1 из 3' },
    { who: 'candidate', press: '1', expect: 'Вопрос 2 из 3' },
    {
      who: 'candidate',
      say: 'Освоить профессию',
      expect: ['Вопрос 3 из 3', 'Как удобнее учиться?'],
    },
    { who: 'candidate', press: '1', expect: '[x] Вечером' },
    { who: 'candidate', press: 'След. ▶️', expectBtn: 'Готово' },
    // Здесь ведущий останавливает polis
    {
      who: 'candidate',
      press: 'Готово',
      expect: 'Сейчас не получилось. Попробуй ещё раз через несколько минут.',
    },
    // Здесь ждём «polis поднят»
    { who: 'candidate', press: 'Готово', expect: 'Экран обновился' },
    { who: 'candidate', press: 'Пред.', expect: '[x] Вечером' },
    { who: 'candidate', press: 'След. ▶️', expectBtn: 'Готово' },
    {
      who: 'candidate',
      press: 'Готово',
      to: 'dev',
      expect: ['Кандидат: желание пройти курс', 'подтверждено анкетой'],
    },
    { who: 'candidate', press: 'К курсу', expect: 'Анкета пройдена' },
  ],
};
