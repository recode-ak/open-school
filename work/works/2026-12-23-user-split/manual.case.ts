import type { ChatCase } from 'dmg-ui/tg-bot/testing';

/**
 * Приёмка т49: экраны, которые теперь собирают человека из двух записей —
 * учётной записи и участника. Мир — `organizer-tasks`. Первое сообщение нового
 * человека и закрытую личку кейс не держит: их проверяют до панели
 * (`tasks.md`, «Закрытие»).
 */
export const chatCase: ChatCase = {
  title: 'т49: человек и участник',
  version: 1,
  steps: [
    // Свой профиль: имя и дата — из учётной записи, ника в своей карточке нет.
    {
      who: 'guest',
      path: ['/start', 'Профиль'],
      expect: 'Гость',
      absent: '@',
    },
    { who: 'author', path: ['/start', 'Профиль'], expect: 'Автор курсов' },
    // Дела заводит суточный обход.
    { clock: '+1d', to: 'school-organizer', until: 'Аскар' },
    // Дела организатора: ник и имя из учётной записи.
    {
      who: 'school-organizer',
      path: ['/start', 'Мои задачи (2)'],
      expect: ['Аскар', '@askar_zh'],
      expectBtn: 'Весь список',
    },
    {
      who: 'school-organizer',
      press: 'Весь список',
      expect: ['Участники без основания', '@askar_zh'],
    },
    // Чужая карточка: ник ссылкой.
    {
      who: 'school-organizer',
      path: ['/start', 'Мои задачи (2)', 'Профиль'],
      expect: ['Аскар Жумабаев', '@askar_zh'],
    },
    // Студент и ментор — имена на карточках потока.
    {
      who: 'dev',
      path: ['/start', 'Менторинг', 'JS Core — Поток 2', 'Студенты'],
      expect: 'Андрей',
    },
  ],
};
