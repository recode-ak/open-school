// Прототип «живого прогона» (2026-12-08, трек stream-late-enrollment):
// скрипт для вкладки web.telegram.org (версия /k/) с открытым чатом тестового
// бота. Встраивается агентом через Claude in Chrome (javascript_tool) — целиком,
// затем кейс (`stream-late-enrollment.case.js`). Не рабочий код open-school:
// описание — `docs/guides/testing/live-run.md`.
//
// Устройство:
//  - `__bot` — помощник: читает сообщения чата из DOM web Telegram
//    (`.bubbles-inner .bubble`, кнопки `.reply-markup-button`), нажимает кнопку
//    по тексту (последнюю в чате или внутри сообщения с заданным текстом),
//    печатает и отправляет сообщение. Держится на разметке web Telegram /k/.
//  - `__walkLoad(title, build)` — исполнитель с панелью: кейс — список шагов,
//    шаг выполняется по «⏭ Дальше» / Ctrl+Enter, ждёт ответ бота и проверяет
//    ожидание; ошибка — шаг ✗, повтор только перепроверяет (действие уже
//    выполнено); «✓ Засчитать» — ручное «верно»; замечание — Ctrl+Space,
//    сохраняется с шагом, персоной, экраном и кнопками (`localStorage`).
//  - Хуки вместо внешних каналов: `__walk.on.step / note / finish`.
//  - Итог для агента: `__walk.report()` — отметки шагов, ошибки, замечания.
(() => {
  // —— помощник чата ——
  const bot = {
    wait: (ms = 1800) => new Promise((r) => setTimeout(r, ms)),
    bubbles: () =>
      [...document.querySelectorAll('.bubbles-inner .bubble')].filter(
        (b) => !b.classList.contains('service'),
      ),
    lastIncoming() {
      return this.bubbles()
        .filter((b) => !b.classList.contains('is-out'))
        .at(-1);
    },
    buttonsOf: (b) =>
      [...(b?.querySelectorAll('.reply-markup-button') ?? [])].map((x) =>
        x.innerText.trim(),
      ),
    down() {
      const s = document.querySelector('.bubbles .scrollable-y');
      if (s) s.scrollTop = s.scrollHeight;
    },
    /** Текст без эмодзи и пробелов по краям: в `innerText` кнопок web Telegram эмодзи нет, а кейс может их написать. */
    plain: (t) =>
      String(t)
        .replace(/\p{Extended_Pictographic}|\u{FE0F}|\u{200D}|\u{20E3}/gu, '')
        .replace(/\s+/g, ' ')
        .trim(),
    /** Последняя кнопка с текстом (сравнение без эмодзи). */
    press(label) {
      label = this.plain(label);
      const all = [
        ...document.querySelectorAll('.bubbles-inner .reply-markup-button'),
      ];
      const b =
        all.filter((x) => x.innerText.trim() === label).at(-1) ??
        all.filter((x) => x.innerText.includes(label)).at(-1);
      if (!b) return false;
      b.click();
      return true;
    },
    /** Кнопка `label` (или первая) в последнем сообщении, где есть `contains`. */
    pressIn(contains, label) {
      const m = this.bubbles()
        .filter((x) => x.innerText.includes(contains))
        .at(-1);
      if (!m) return 'нет сообщения';
      const btns = [...m.querySelectorAll('.reply-markup-button')];
      const t = label
        ? btns.find((x) => x.innerText.includes(this.plain(label)))
        : btns.find((x) => !x.querySelector('a'));
      if (!t) return 'нет кнопки';
      t.click();
      return 'ok';
    },
    async send(text) {
      const input = document.querySelector(
        '.input-message-input[contenteditable="true"]',
      );
      input.focus();
      document.execCommand('insertText', false, text);
      await this.wait(200);
      document.querySelector('.btn-send').click();
    },
    snap() {
      const b = this.bubbles();
      return `${b.length}|${b.at(-1)?.innerText ?? ''}`;
    },
    /** Ждёт изменения чата (до 5 с), затем ещё 0,7 с — бот правит сообщения. */
    async settle(before) {
      for (let t = 0; t < 25 && this.snap() === before; t++)
        await this.wait(200);
      await this.wait(700);
      this.down();
    },
    async poll(f, ms = 4000) {
      for (let t = 0; t < ms / 200; t++) {
        if (f()) return true;
        await this.wait(200);
      }
      return f();
    },
    toast: () =>
      [...document.querySelectorAll('.toast, [class*="toast"]')]
        .map((x) => x.innerText.trim())
        .filter(Boolean)
        .join(' | '),
  };
  window.__bot = bot;

  // —— построитель кейса ——
  const builder = (names) => {
    const steps = [];
    let cur;
    const who = () => names[cur] ?? cur;
    return {
      steps,
      persona(k) {
        cur = k;
        steps.push({
          who: who(),
          kind: 'persona',
          arg: k,
          label: `/persona ${k}`,
        });
      },
      send(t, o = {}) {
        steps.push({
          who: who(),
          kind: 'send',
          arg: t,
          label: `ввести «${t}»`,
          ...o,
        });
      },
      press(t, o = {}) {
        steps.push({
          who: who(),
          kind: 'press',
          arg: t,
          label: `«${t}»`,
          ...o,
        });
      },
      pressIn(m, t, o = {}) {
        steps.push({
          who: who(),
          kind: 'pressIn',
          arg: m,
          btn: t,
          label: `«${t ?? 'кнопка'}» в «${m.slice(0, 28)}…»`,
          ...o,
        });
      },
      /** Шаг руками человека (второй аккаунт, группа): действия нет, «Дальше» — когда сделано; ожидания проверяются в этом чате. */
      manual(whoName, t, o = {}) {
        steps.push({
          who: whoName,
          kind: 'manual',
          arg: t,
          label: `✋ ${t}`,
          ...o,
        });
      },
      /** `/start`, затем кнопки по очереди; опции — у последнего шага. */
      path(...xs) {
        const o = typeof xs.at(-1) === 'object' ? xs.pop() : {};
        this.send('/start');
        xs.forEach((x, i) => {
          this.press(x, i === xs.length - 1 ? o : {});
        });
      },
    };
  };

  // —— исполнитель с панелью ——
  window.__walkLoad = (title, build, names = {}) => {
    const c = builder(names);
    build(c);
    const S = c.steps;
    document.getElementById('__walk')?.remove();
    const el = document.createElement('div');
    el.id = '__walk';
    el.style.cssText =
      'position:fixed;left:8px;top:8px;bottom:8px;width:340px;z-index:99999;background:#fff;border-radius:10px;box-shadow:0 2px 12px rgba(0,0,0,.25);display:flex;flex-direction:column;font:13px/1.35 system-ui,sans-serif;color:#222';
    el.innerHTML = `<div style="padding:10px;border-bottom:1px solid #ddd"><b>${title}</b>
      <div id="__wstat" style="margin:6px 0;color:#555"></div>
      <button id="__wnext" style="font-size:15px;padding:6px 14px;cursor:pointer">⏭ Дальше</button>
      <span style="color:#888">Ctrl+Enter · замечание: Ctrl+Space</span>
      <div style="margin-top:6px"><button id="__waccept" style="padding:6px 10px;cursor:pointer">✓ Засчитать</button>
      <span style="color:#888"> — если проверка спорит, а на экране всё верно</span></div></div>
      <div id="__wlist" style="overflow:auto;flex:1;padding:6px 4px"></div>
      <div style="padding:8px 10px;border-top:1px solid #ddd">
      <textarea id="__wnote" rows="3" placeholder="Замечание к текущему шагу (Ctrl+Enter — сохранить)" style="width:100%;box-sizing:border-box;font:13px system-ui;resize:vertical"></textarea>
      <button id="__wsave" style="margin-top:4px;padding:4px 10px;cursor:pointer">💬 Сохранить замечание</button>
      <span id="__wncount" style="color:#555"></span>
      <div id="__wnlist" style="max-height:120px;overflow:auto;margin-top:4px;font-size:12px"></div></div>`;
    document.body.appendChild(el);
    const $ = (id) => el.querySelector(`#${id}`);
    const key = `__walkNotes:${title}`;
    const W = {
      S,
      i: 0,
      busy: false,
      log: [],
      notes: JSON.parse(localStorage.getItem(key) || '[]'),
      on: { step: () => {}, note: () => {}, finish: () => {} },
    };
    window.__walk = W;
    const esc = (t) => String(t).replace(/</g, '&lt;');
    const render = () => {
      $('__wlist').innerHTML = S.map((s, k) => {
        const mark = s.err ? '✗' : k < W.i ? '✓' : k === W.i ? '▶' : '·';
        const bg = s.err ? '#fde2e2' : k === W.i ? '#fff3c4' : 'transparent';
        const grey = k < W.i && !s.err ? 'color:#999' : '';
        return `<div id="__ws${k}" style="padding:3px 6px;border-radius:4px;background:${bg};${grey}">${mark} ${k + 1}. <b>${s.who}</b>: ${esc(s.label)}${s.note ? ` <i style="color:#a60">${esc(s.note)}</i>` : ''}${s.err ? `<div style="color:#c00">${esc(s.err)}</div>` : ''}${s.res ? `<div style="color:#070">${esc(s.res)}</div>` : ''}</div>`;
      }).join('');
      $(`__ws${W.i}`)?.scrollIntoView({ block: 'center' });
      $('__wstat').textContent =
        W.i >= S.length
          ? 'Кейс пройден'
          : W.busy
            ? `Выполняю шаг ${W.i + 1}…`
            : `Следующий: шаг ${W.i + 1} из ${S.length}`;
      $('__wncount').textContent = `замечаний: ${W.notes.length}`;
      $('__wnlist').innerHTML = W.notes
        .map((n) => `<div>📝 шаг ${n.step} (${n.who}): ${esc(n.comment)}</div>`)
        .join('');
    };
    const act = async (s) => {
      if (s.kind === 'manual') return;
      if (s.kind === 'persona') return bot.send(`/persona ${s.arg}`);
      if (s.kind === 'send') return bot.send(s.arg);
      if (s.kind === 'press') {
        // Экран может прийти правкой сообщения: кнопки появляются позже — ждём до 4 с.
        if (!(await bot.poll(() => bot.press(s.arg))))
          throw new Error(`нет кнопки «${s.arg}»`);
        return;
      }
      let r = '';
      await bot.poll(() => {
        r = bot.pressIn(s.arg, s.btn ?? undefined);
        return r === 'ok';
      });
      if (r !== 'ok') throw new Error(`${r} («${s.arg.slice(0, 30)}»)`);
    };
    const verify = async (s, wasErr) => {
      const tail = (n) => bot.bubbles().slice(-n);
      if (
        s.kind === 'persona' &&
        !(await bot.poll(() =>
          tail(2).some((b) => b.innerText.includes('Теперь ты')),
        ))
      )
        throw new Error('бот не переключил персону');
      if (
        s.until &&
        !(await bot.poll(() =>
          (bot.lastIncoming()?.innerText ?? '').includes(s.until),
        ))
      )
        throw new Error(`не нашёл «${s.until}»`);
      if (
        s.expect &&
        !(await bot.poll(() =>
          tail(4).some((b) => b.innerText.includes(s.expect)),
        ))
      )
        throw new Error(`нет текста «${s.expect}»`);
      const m = bot.lastIncoming();
      const txt = m?.innerText ?? '';
      const bs = bot.buttonsOf(m);
      if (s.absent && txt.includes(s.absent))
        throw new Error(`есть «${s.absent}», а не должно`);
      const hasBtn = () =>
        bot
          .buttonsOf(bot.lastIncoming())
          .some((x) => x.includes(bot.plain(s.expectBtn)));
      if (s.expectBtn && !(await bot.poll(hasBtn)))
        throw new Error(`нет кнопки «${s.expectBtn}»`);
      if (s.absentBtn && bs.some((x) => x.includes(bot.plain(s.absentBtn))))
        throw new Error(`есть кнопка «${s.absentBtn}», а не должно`);
      if (s.expect || s.absent || s.expectBtn || s.absentBtn)
        s.res = `проверка ✓${wasErr ? ' (перепроверка)' : ''}`;
      return { txt, bs };
    };
    W.next = async () => {
      if (W.busy || W.i >= S.length) return;
      W.busy = true;
      const s = S[W.i];
      const wasErr = s.err;
      s.err = undefined;
      render();
      try {
        let toast = '';
        if (!s.acted) {
          const before = bot.snap();
          await act(s);
          s.acted = true;
          if (s.toast)
            for (let t = 0; t < 15 && !toast; t++) {
              await bot.wait(150);
              toast = bot.toast();
            }
          await bot.settle(before);
          if (s.until)
            for (
              let n = 0;
              n < 5 && !(bot.lastIncoming()?.innerText ?? '').includes(s.until);
              n++
            ) {
              const b2 = bot.snap();
              bot.press(s.arg);
              await bot.settle(b2);
            }
        }
        const { txt, bs } = await verify(s, wasErr);
        if (s.toast) s.res = toast ? `тост: «${toast}»` : 'тост не пойман';
        W.log.push({
          k: W.i + 1,
          who: s.who,
          step: s.label,
          screen: txt,
          buttons: bs,
          toast,
        });
        W.on.step(W.log.at(-1));
        W.i++;
        if (W.i >= S.length) W.on.finish(W.report());
      } catch (e) {
        s.err = `${e.message}${s.acted ? ' — действие выполнено; Ctrl+Enter перепроверит' : ''}`;
        W.log.push({
          k: W.i + 1,
          who: s.who,
          step: s.label,
          error: e.message,
          screen: bot.lastIncoming()?.innerText ?? '',
        });
      }
      W.busy = false;
      render();
    };
    W.accept = () => {
      const s = S[W.i];
      if (!s) return;
      s.res = `засчитан вручную${s.err ? ` (было: ${s.err.split(' — ')[0]})` : ''}`;
      s.err = undefined;
      s.manual = true;
      W.log.push({ k: W.i + 1, who: s.who, step: s.label, manual: true });
      W.i++;
      render();
      if (W.i >= S.length) W.on.finish(W.report());
    };
    W.addNote = (text) => {
      if (!text.trim()) return;
      const m = bot.lastIncoming();
      const n = {
        step: W.i + 1,
        who: S[Math.max(0, W.i - 1)]?.who,
        done: S[W.i - 1]?.label,
        next: S[W.i]?.label,
        screen: m?.innerText ?? '',
        buttons: bot.buttonsOf(m),
        at: new Date().toLocaleTimeString(),
        comment: text.trim(),
      };
      W.notes.push(n);
      localStorage.setItem(key, JSON.stringify(W.notes));
      W.on.note(n);
      render();
    };
    W.report = () => ({
      done: W.i,
      total: S.length,
      marks: S.map((s, k) =>
        s.err || s.res
          ? `${k + 1}. ${s.who}: ${s.label} → ${s.err ? `ОШИБКА ${s.err}` : s.res}`
          : null,
      ).filter(Boolean),
      notes: W.notes,
    });
    const ta = $('__wnote');
    $('__wnext').onclick = () => W.next();
    $('__waccept').onclick = () => W.accept();
    $('__wsave').onclick = () => {
      W.addNote(ta.value);
      ta.value = '';
    };
    if (window.__wkey)
      window.removeEventListener('keydown', window.__wkey, true);
    window.__wkey = (e) => {
      if (!e.ctrlKey) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        if (document.activeElement === ta && ta.value.trim()) {
          W.addNote(ta.value);
          ta.value = '';
          ta.blur();
        } else W.next();
      } else if (e.code === 'Space') {
        e.preventDefault();
        e.stopPropagation();
        ta.focus();
      }
    };
    window.addEventListener('keydown', window.__wkey, true);
    render();
    return `${S.length} шагов`;
  };
})();
