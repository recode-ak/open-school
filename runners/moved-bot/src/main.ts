import { CrashLog } from '@o-scl/assembly/crash-log';
import { Api, Bot, InlineKeyboard } from 'grammy';
import { MovedBot } from './moved-bot';
import { MovedBotStart } from './moved-bot-start';

/**
 * Процесс старого бота `@u7_school_bot` (D-DEBT-38): на любое действие в
 * личке — «бот переехал». Окружение — `.env.production` основного бота:
 * `OLD_BOT_TOKEN` — токен старого бота, `BOT_TOKEN` — нового (его username
 * берётся из `getMe`). Приём апдейтов — long polling: `bot.start` снимает
 * вебхук старого токена сам. Снять — `pm2 delete o-school-moved-bot`,
 * удалить каталог и строку `pm2.config.cjs`.
 *
 * Ошибки старта наружу — только `MovedBotStart.failure`: исходная ошибка
 * сети несёт адрес с токеном и попала бы в лог pm2. Непойманное, в том числе
 * сбой последнего `getUpdates` при остановке, печатает `CrashLog`.
 */
const crash = new CrashLog();
crash.install();

const start = new MovedBotStart(process.env);
const tokens = start.tokens();
const startFailure = (step: string) => (error: unknown) => {
  throw new Error(`moved-bot: ${step} — ${start.failure(error)}`);
};

const target = await new Api(tokens.next)
  .getMe()
  .catch(startFailure('getMe нового бота'));
const moved = new MovedBot({ username: target.username });
const bot = new Bot(tokens.old);

bot.use(async (ctx) => {
  const reply = moved.reply(ctx.update);
  if (reply === undefined) return;
  if (reply.press !== undefined) {
    await ctx.api
      .answerCallbackQuery(reply.press.id, { text: reply.press.notice })
      .catch((error) =>
        console.warn(`moved-bot: нажатие — ${start.failure(error)}`),
      );
  }
  await ctx.api.sendMessage(reply.chatId, reply.text, {
    reply_markup: new InlineKeyboard().url(reply.button.text, reply.button.url),
  });
});
// Человек заблокировал старый бот и т. п. — строка в лог, процесс живёт.
bot.catch((err) =>
  console.warn(`moved-bot: ответ — ${start.failure(err.error)}`),
);

process.once('SIGINT', () => void bot.stop());
process.once('SIGTERM', () => void bot.stop());

await bot
  .start({
    allowed_updates: ['message', 'edited_message', 'callback_query'],
    onStart: (me) =>
      console.info(`moved-bot: @${me.username} → @${target.username}, polling`),
  })
  .catch(startFailure('polling старого бота'));

crash.started();
