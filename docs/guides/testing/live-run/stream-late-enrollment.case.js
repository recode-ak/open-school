// Кейс живого прогона трека stream-late-enrollment (образец формата):
// встраивается после manual-walk.prototype.js. Мир — core-education
// (`bun run dev:fixtures`), персоны — dev-список бота (`/persona`; `author` нет).
__walkLoad(
  'Ручная проверка — stream-late-enrollment',
  (c) => {
    const P2 = 'JS Core — Поток 2';
    c.persona('dev');
    c.path('Менторинг', P2, 'Изменить', 'Кодовое слово');
    c.send('late1', { expect: 'Кодовое слово: «late1»' });
    c.persona('guest');
    c.path('Школа', 'Потоки', P2, 'Записаться');
    c.send('late1', { expect: 'Заявка отправлена' });
    c.press('К потоку');
    c.press('Записаться', { expect: 'Заявка подана' });
    c.persona('dev');
    c.pressIn(
      'Новое дело: Гость просится в поток «JS Core — Поток 2»',
      'К задаче',
      {
        expect: 'Гость просится в поток',
      },
    );
    c.press('Принять', { expect: 'Принять заявку?' });
    c.press('Да', { expect: 'Заявка принята' });
    c.persona('guest');
    c.pressIn('Ментор принял тебя');
    c.persona('candidate');
    c.path('Школа', 'Потоки', P2, 'Записаться');
    c.send('late1', { expect: 'Заявка отправлена' });
    c.persona('dev');
    c.path('Менторинг', P2, 'Заявки', 'Кандидат');
    c.press('Отклонить');
    c.send('Нет мест в группе');
    c.persona('candidate');
    c.pressIn('Ментор отклонил');
    c.persona('dmitry');
    c.path('Школа', 'Потоки', P2, 'Записаться');
    c.send('late1', { expect: 'Заявка отправлена' });
    c.persona('admin');
    c.path('Школа', 'Потоки', P2, 'Студенты', {
      absent: 'Заявки',
      note: 'ждём: блока заявок нет',
    });
    c.persona('dev');
    c.path('Менторинг', P2, 'Студенты', { expect: 'Заявки: 1' });
    c.persona('andrey');
    c.path('Школа', 'Потоки', P2, 'Покинуть учёбу');
    c.press('Да');
    c.persona('admin');
    c.path('Школа', 'Потоки', P2, 'Студенты', 'Показать выбывших');
    c.press('След.', {
      until: 'Андрей',
      absentBtn: 'Вернуть в поток',
      note: 'ждём: «Вернуть» нет',
    });
    c.persona('dev');
    c.path('Менторинг', P2, 'Студенты', 'Показать выбывших');
    c.press('След.', { until: 'Андрей', expectBtn: 'Вернуть в поток' });
    c.press('Вернуть в поток');
    c.press('Да');
    c.persona('andrey');
    c.pressIn('ментор вернул тебя', null, { expect: 'Поток идёт' });
    c.persona('candidate');
    c.path('Школа', 'Потоки', 'JS Core — Поток 5', 'Записаться');
    c.send('secret123', { expect: 'Запись на поток прошла' });
    c.persona('marina');
    c.path('Школа', 'Потоки', P2, 'Записаться');
    c.press('Ввести слово', {
      toast: true,
      note: 'ждём тост: «уже прошёл поток»',
    });
  },
  {
    dev: 'Алексей',
    guest: 'Гость',
    candidate: 'Кандидат',
    dmitry: 'Дмитрий',
    admin: 'Админ',
    andrey: 'Андрей',
    marina: 'Марина',
  },
);
