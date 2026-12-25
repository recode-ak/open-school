import type { ChatCase } from 'dmg-ui/tg-bot/testing';

const NO_TEXT = 'Сейчас я не жду текста';

/**
 * Живая проверка подъёма `dmg-ui` 0.62.0: карточки справки, `/help` на другом
 * экране, ответ на лишний текст и на негодный ввод отдельным сообщением.
 */
export const chatCase: ChatCase = {
  title: 'Справка карточками',
  version: 1,
  steps: [
    {
      who: 'andrey',
      path: ['/start', '❓ Помощь'],
      expect: 'Как работать с ботом · 1 из 2',
      expectBtn: 'След. ▶️',
    },
    {
      who: 'andrey',
      press: 'След. ▶️',
      expect: ['Работа с агентом · 2 из 2', '20 вопросов в день'],
      expectBtn: 'Спросить',
    },
    {
      who: 'andrey',
      press: '◀️ Пред.',
      expect: 'Как работать с ботом · 1 из 2',
    },
    { who: 'andrey', press: 'Вернуться', expectBtn: '❓ Помощь' },
    {
      who: 'andrey',
      path: ['/start', '👤 Профиль'],
      expectBtn: '🕐 Часовой пояс',
    },
    {
      who: 'andrey',
      say: '/help',
      expect: 'Справка: 👤 Профиль',
      expectBtn: 'Как работать с ботом',
    },
    { who: 'andrey', path: ['/start', '🏫 Школа'], expectBtn: 'Назад' },
    { who: 'andrey', say: 'просто текст', expect: NO_TEXT },
    {
      who: 'andrey',
      path: ['/start', '👤 Профиль', '🕐 Часовой пояс'],
      expect: 'Часовой пояс',
    },
    { who: 'andrey', say: 'Foo/Bar', expect: 'Не знаю такой зоны' },
  ],
};
