'use strict';
const { assert, OL, wait, text, newMatch, pickGymnast } = require('./helpers');

module.exports = {
  async 'D-Note-Rechner: Hinweis bei fehlenden Elementgruppen, Übernahme der D-Note'({ base, context }) {
    const ctx = await context();
    const p = await ctx.newPage();
    await newMatch(p, base, OL);
    await p.click('[data-action=score-open][data-app=FX][data-duel="0"][data-side=home]');
    await pickGymnast(p);
    await p.click('#score-dlg [data-action=dc-open]'); await wait(p, 300);
    for (const [k, v] of [['D', '2'], ['C', '3'], ['B', '2'], ['A', '1']]) await p.fill(`[data-dc=${k}]`, v);
    // 8 Elemente sind regulär: Hinweis normal und schwarz wie „noch … möglich“
    const sum = await p.$eval('[data-dc-out=sum] span', (e) => ({ t: e.textContent, c: getComputedStyle(e).color, w: getComputedStyle(e).fontWeight }));
    assert.match(sum.t, /keine Elemente mehr möglich/);
    assert.ok(sum.c !== 'rgb(180, 83, 9)' && +sum.w < 600, '„keine Elemente mehr möglich“ normal: ' + JSON.stringify(sum));
    await p.click('[data-action=dc-ok]'); await wait(p, 300);
    assert.ok(await p.$('.modal-backdrop'), 'Hinweis: Elementgruppen fehlen');
    await p.click('.modal-backdrop [data-answer="0"]'); await wait(p, 200);
    await p.fill('[data-dc=EG]', '2,0');
    await p.click('[data-action=dc-ok]'); await wait(p, 300);
    assert.equal(await p.$eval('#score-dlg input[data-dlg=d]', (i) => i.value), '6,4');
  },

  async 'Zahlentastatur am Handy: Eingabe über die eigenen Tasten'({ base, context }) {
    const { devices } = require('playwright');
    const ctx = await context(devices['iPhone 13']);
    const p = await ctx.newPage();
    await newMatch(p, base, OL, { keypad: 'auto' });
    await p.click('[data-action=score-open][data-app=FX][data-duel="0"][data-side=home]');
    await pickGymnast(p);
    assert.ok(await p.$('#score-dlg .sd-pad'), 'Zahlentastatur sichtbar');
    for (const k of ['1', ',', '5']) await p.click(`#score-dlg [data-action=sd-key][data-k="${k}"]`);
    assert.equal(await p.$eval('#score-dlg [data-dlg=e1]', (b) => b.textContent.trim()), '1,5');
  },

  async 'Zahlentastatur: automatisches Komma (letzte Ziffer = Nachkommastelle), getipptes Komma gilt wie getippt'({ base, context }) {
    const { devices } = require('playwright');
    const p = await (await context(devices['iPhone 13'])).newPage();
    await newMatch(p, base, OL, { keypad: 'auto' });
    await p.click('[data-action=score-open][data-app=FX][data-duel="0"][data-side=home]');
    await pickGymnast(p);
    const key = async (...ks) => { for (const k of ks) await p.click(`#score-dlg [data-action=sd-key][data-k="${k}"]`); };
    const val = (f) => p.$eval(`#score-dlg [data-dlg=${f}]`, (b) => b.textContent.trim());
    await key('1', '7'); assert.equal(await val('e1'), '1,7', '„1 7“ = 1,7');
    await key('next', '8'); assert.equal(await val('e2'), '0,8', '„8“ = 0,8');
    await key('next', '4', ',', '5'); assert.equal(await val('d'), '4,5', 'getipptes Komma');
    await key('back', 'back', 'back', '1', '3', '5', '9'); assert.equal(await val('d'), '13,5', 'höchstens drei Ziffern');
    await key('prev'); assert.equal(await val('e2'), '0,8');
    // D-Note-Rechner: EG ebenso
    await p.click('#score-dlg [data-action=dc-open]'); await wait(p, 200);
    await p.click('#score-dlg [data-action=dc-field][data-dc=EG]');
    await p.click('#score-dlg [data-action=dc-key][data-k="5"]');
    assert.equal(await p.$eval('#score-dlg [data-dc=EG]', (b) => b.textContent.trim()), '0,5', 'EG „5“ = 0,5');
  },

  async 'Zahlentastatur: Taste unter dem Finger zählt sofort beim Berühren, Lücken in der Mitte geteilt'({ base, context }) {
    const { devices } = require('playwright');
    const ctx = await context(devices['iPhone 13']);
    const p = await ctx.newPage();
    await newMatch(p, base, OL, { keypad: 'auto' });
    await p.click('[data-action=score-open][data-app=FX][data-duel="0"][data-side=home]');
    await pickGymnast(p);
    const cdp = await ctx.newCDPSession(p);
    const box = (k) => p.$eval(`#score-dlg [data-action=sd-key][data-k="${k}"]`, (e) => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; });
    const val = () => p.$eval('#score-dlg [data-dlg=e1]', (b) => b.textContent.trim());
    const touch = async (x, y) => {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await wait(p, 50);
      const down = await p.$$eval('#score-dlg .sd-keys button.down', (bs) => bs.map((b) => b.getAttribute('data-k')));
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await wait(p, 200);
      return down;
    };
    const two = await box('2'), zero = await box('0'), x = (two.l + two.r) / 2, mid = (two.b + zero.t) / 2;
    assert.deepEqual(await touch(x, (two.t + two.b) / 2), ['2'], 'beim Berühren grau: genau die 2');
    assert.equal(await val(), '0,2', 'schon beim Berühren getippt, genau einmal');
    assert.deepEqual(await touch(x, mid - 1), ['2'], 'Lücke knapp über der Mitte: 2');
    assert.deepEqual(await touch(x, mid + 1), ['0'], 'Lücke knapp unter der Mitte: 0');
    assert.equal(await val(), '22,0', '„2 2 0“ = 22,0');
    await wait(p, 200);
    assert.equal(await p.$$eval('#score-dlg .sd-keys button.down', (bs) => bs.length), 0, 'nach dem Loslassen nicht mehr grau');
  },

  async 'Zahlentastatur am iPad quer: Breite bleibt beim Tippen gleich (langer Name, breiter Wert)'({ base, context }) {
    const ctx = await context({ viewport: { width: 1024, height: 768 }, hasTouch: true, isMobile: true });
    const p = await ctx.newPage();
    await newMatch(p, base, OL, { keypad: 'on' });
    await p.click('[data-action=score-open][data-app=FX][data-duel="0"][data-side=home]');
    // Turner mit dem längsten Namen wählen
    const v = await p.$eval('#score-dlg select[data-dlg=gymnast]', (s) => [...s.options].filter((o) => /^[TL]\d+-\d+$/.test(o.value) && !o.disabled)
      .sort((a, b) => b.text.length - a.text.length)[0].value);
    await p.selectOption('#score-dlg select[data-dlg=gymnast]', v); await wait(p, 150);
    const width = (sel) => p.$eval(sel, (e) => Math.round(e.getBoundingClientRect().width));
    const w0 = await width('#score-dlg .sd-pad');
    for (const k of ['1', '1', '1']) await p.click(`#score-dlg [data-action=sd-key][data-k="${k}"]`);
    assert.equal(await p.$eval('#score-dlg [data-dlg=e1]', (b) => b.textContent.trim()), '11,1');
    assert.equal(await width('#score-dlg .sd-pad'), w0, 'Tastatur bleibt ' + w0 + ' px breit');
    // D-Note-Rechner ebenso
    await p.click('#score-dlg [data-action=dc-open]'); await wait(p, 200);
    const d0 = await width('#score-dlg .dc-win .sd-pad');
    await p.click('#score-dlg [data-action=dc-field][data-dc=EG]');
    for (const k of ['1', '1', '1']) await p.click(`#score-dlg [data-action=dc-key][data-k="${k}"]`);
    assert.equal(await width('#score-dlg .dc-win .sd-pad'), d0, 'Rechner-Tastatur bleibt ' + d0 + ' px breit');
  },

  async 'Wertungsfenster am Handy: [Sturz] [Abbrechen] [Freigeben] in einer Zeile, Zahlentastatur bleibt an ihrer Stelle'({ base, context }) {
    const { devices } = require('playwright');
    for (const dev of [devices['iPhone 13'], devices['iPhone 15 Pro Max'], { viewport: { width: 360, height: 700 }, hasTouch: true, isMobile: true, deviceScaleFactor: 3 }]) {
      const p = await (await context(dev)).newPage();
      await newMatch(p, base, OL, { keypad: 'auto' });
      const open = async (app) => {
        await p.click(`[data-action=tab][data-tab=${app}]`); await wait(p, 200);
        await p.click(`[data-action=score-open][data-app=${app}][data-duel="0"][data-side=home]`); await p.waitForSelector('#score-dlg .sd-win');
        await pickGymnast(p); await wait(p, 200);
        return p.$eval('#score-dlg .sd-keys', (e) => Math.round(e.getBoundingClientRect().top));
      };
      const close = async () => { await p.click('#score-dlg [data-action=sd-cancel]'); await wait(p, 300); };
      const kFX = await open('FX'); await close();
      const kSR = await open('SR');
      const row = await p.$eval('#score-dlg .sd-btns', (r) => ({ fits: r.scrollWidth <= r.clientWidth + 1,
        btn: [...r.querySelectorAll('button')].map((b) => b.textContent.trim() + (b.scrollWidth > b.clientWidth + 1 ? '…' : '')),
        sturz: Math.round(r.querySelector('.timer-btn').getBoundingClientRect().width), rest: Math.round(r.querySelector('[data-action=sd-cancel]').getBoundingClientRect().width) }));
      assert.equal(await p.$('#score-dlg .sd-head .timer-btn'), null, 'nicht mehr oben rechts');
      assert.deepEqual(row.btn, ['Sturz', 'Abbrechen', 'Freigeben'], 'eine Zeile mit kurzen Beschriftungen');
      assert.ok(row.fits && row.sturz < row.rest, 'passt, „Sturz“ kleiner: ' + JSON.stringify(row));
      assert.equal(kSR, kFX, 'Zahlentastatur an derselben Stelle wie an einem Gerät ohne „Sturz“');
      await p.click('#score-dlg [data-action=fall-timer]'); await wait(p, 1200);
      const run = await p.$eval('#score-dlg .sd-btns', (r) => { const a = r.getBoundingClientRect(), t = r.querySelector('.timer-btn').getBoundingClientRect(); return { cover: t.left <= a.left + 1 && t.right >= a.right - 1, text: r.querySelector('.timer-btn').textContent }; });
      assert.ok(run.cover && /Stopp/.test(run.text), 'laufender Sturz über der ganzen Zeile: ' + JSON.stringify(run));
      assert.equal(await p.$eval('#score-dlg .sd-keys', (e) => Math.round(e.getBoundingClientRect().top)), kFX, 'Tastatur bleibt während des Laufs stehen');
      await p.click('#score-dlg [data-action=fall-timer]'); await wait(p, 300);
    }
    // Laptop: Beschriftung wie bisher
    const q = await (await context()).newPage();
    await newMatch(q, base, OL);
    await q.click('[data-action=score-open][data-app=FX][data-duel="0"][data-side=home]'); await q.waitForSelector('#score-dlg .sd-win');
    assert.equal(await text(q, '#score-dlg [data-action=sd-release]'), 'Wertung freigeben');
  },

  async 'Zahlentastatur: Tastenton je Gerät einstellbar, Grundeinstellung aus'({ base, context }) {
    const { devices } = require('playwright');
    const p = await (await context(devices['iPhone 13'])).newPage();
    await newMatch(p, base, OL, { keypad: 'auto' });
    await p.evaluate(() => { window.WTB_SOUND_LOG = []; });
    await p.click('[data-action=score-open][data-app=FX][data-duel="0"][data-side=home]');
    await pickGymnast(p);
    const snd = '#score-dlg input[data-dlg=keysound]';
    assert.equal(await p.$eval(snd, (i) => i.checked), false, 'Grundeinstellung aus');
    await p.click('#score-dlg [data-action=sd-key][data-k="3"]');
    assert.deepEqual(await p.evaluate(() => window.WTB_SOUND_LOG), [], 'aus: kein Ton');
    await p.click(snd);
    assert.equal(await p.evaluate(() => localStorage.getItem('wtb-tastenton')), 'on', 'auf dem Gerät gemerkt');
    await p.evaluate(() => { window.WTB_SOUND_LOG = []; });
    await p.click('#score-dlg [data-action=sd-key][data-k="4"]');
    assert.deepEqual(await p.evaluate(() => window.WTB_SOUND_LOG), ['key'], 'an: Klick beim Tastendruck');
    const h = await p.$eval('#score-dlg .sd-set', (e) => e.getBoundingClientRect().height);
    assert.ok(h < 40, 'Zeile „Zahlentastatur / Tastenton“ einzeilig (' + h + ' px)');
  }
};
