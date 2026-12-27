'use strict';
const { assert, OL, LL, wait, text, newMatch, release, startOrder } = require('./helpers');

/** Lage eines Duells bzw. Startpaars zur Leiste und Hervorhebung in der Leiste. */
function where(p, unit) {
  return p.evaluate((u) => {
    const el = document.querySelector(`#apparatus-panel [data-unit="${u}"]`).getBoundingClientRect();
    const bar = document.querySelector('.unit-bar').getBoundingClientRect();
    return { top: Math.round(el.top), bottom: Math.round(el.bottom), barBottom: Math.round(bar.bottom), win: innerHeight,
      cur: [...document.querySelectorAll('.unit-bar .chip.cur')].map((c) => c.textContent) };
  }, unit);
}

module.exports = {
  async 'Handy hochkant (Oberliga): Duell-Leiste, Einrasten je Duell, Ergebnis in einer Zeile, Zurück nach oben'({ base, context }) {
    const { devices } = require('playwright');
    const ctx = await context(devices['iPhone 13']);
    const p = await ctx.newPage();
    await newMatch(p, base, OL);
    assert.ok(await p.evaluate(() => document.documentElement.classList.contains('unit-snap')), 'Einrasten an');
    assert.deepEqual(await p.$$eval('.unit-bar .chip', (c) => c.map((x) => x.textContent)), ['1', '2', '3', '4']);
    assert.match(await text(p, '.unit-bar'), /^Boden Duell/);
    // Duell 1 fertig → ✓, im Duell 2 erst ein Turner → ●
    for (const s of await startOrder(p, 'FX', 0)) await release(p, 'FX', 0, s, { e1: s === 'home' ? '1,0' : '1,4', e2: '1,2', d: '4,0' });
    const [first] = await startOrder(p, 'FX', 1);
    await release(p, 'FX', 1, first, { e1: '1,0', e2: '1,2', d: '4,0' });
    assert.deepEqual(await p.$$eval('.unit-bar .chip', (c) => c.map((x) => x.textContent)), ['1✓', '2●', '3', '4']);
    // fertiges Duell: Ergebnis und „✓ freigegeben“ in einer Zeile, das Duell passt unter Kopfzeile und Leiste
    const r = await p.evaluate(() => {
      const d = document.querySelector('#apparatus-panel [data-unit="0"]'), a = d.querySelector('.duel-result').getBoundingClientRect(), b = d.querySelector('.duel-actions').getBoundingClientRect();
      return { sameLine: a.bottom > b.top && b.bottom > a.top && b.left > a.left, h: d.getBoundingClientRect().height, free: innerHeight - parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) - 16 };
    });
    assert.ok(r.sameLine, 'Scorepunkte, Diff. und ✓ freigegeben nebeneinander');
    assert.ok(r.h <= r.free, `fertiges Duell passt: ${r.h} von ${r.free} px`);
    // Sprung zum Duell 3: steht oben unter der Leiste, Knopf 3 hervorgehoben
    await p.click('.unit-bar .chip[data-go="2"]'); await wait(p, 1000);
    let w = await where(p, 2);
    assert.ok(w.top >= w.barBottom && w.top <= w.barBottom + 30, 'Duell 3 oben: ' + JSON.stringify(w));
    assert.deepEqual(w.cur, ['3']);
    // weiterwischen rastet beim nächsten Duell ein
    await p.evaluate(() => window.scrollBy(0, 300)); await wait(p, 900);
    w = await where(p, 3);
    assert.ok(w.top >= w.barBottom && w.top <= w.barBottom + 30, 'eingerastet bei Duell 4: ' + JSON.stringify(w));
    // Ende: „Zurück nach oben“ sichtbar, Tipp führt ganz nach oben
    await p.evaluate(() => window.scrollBy(0, 5000)); await wait(p, 900);
    assert.ok(await p.$eval('.totop .btn', (b) => b.getBoundingClientRect().bottom <= innerHeight), '„Zurück nach oben“ erreichbar');
    await p.click('.totop .btn'); await wait(p, 1200);
    assert.equal(await p.evaluate(() => Math.round(window.scrollY)), 0);
  },

  async 'Handy hochkant (Landesliga): Übungs-Leiste 1–8 in Mannschaftsfarben, Startpaar hervorgehoben, Kachel blinkt'({ base, context }) {
    const ctx = await context({ viewport: { width: 360, height: 700 }, hasTouch: true, isMobile: true, deviceScaleFactor: 3 });
    const p = await ctx.newPage();
    await newMatch(p, base, LL);
    const bar = await p.$eval('.unit-bar', (b) => ({ fits: b.scrollWidth <= b.clientWidth + 1, n: b.querySelectorAll('.chip.p').length, ico: !!b.querySelector('.ub-ico img') }));
    assert.deepEqual(bar, { fits: true, n: 8, ico: true }, 'Leiste passt auf 360 px');
    await release(p, 'FX', 0, 'home', { e1: '1,2', e2: '1,3', d: '4,1' });
    const chips = await p.$$eval('.unit-bar .chip.p', (c) => c.map((x) => x.textContent + ':' + getComputedStyle(x).borderTopColor));
    assert.match(chips.join(' '), /✓/, 'freigegebene Übung mit ✓: ' + chips.join(' '));
    assert.notEqual(chips[0].split(':')[1], chips[1].split(':')[1], 'abwechselnd in den Farben der Mannschaften');
    await p.click('.unit-bar .chip.p:nth-of-type(5)'); await wait(p, 1000);
    const w = await where(p, 2);
    assert.ok(w.top >= w.barBottom && w.top <= w.barBottom + 30, '3. Startpaar oben: ' + JSON.stringify(w));
    assert.deepEqual(w.cur.map((t) => t.replace('✓', '')), ['5', '6'], 'beide Nummern des Startpaars hervorgehoben');
    assert.ok(await p.$('#apparatus-panel .side.flash'), 'Kachel der Übung blinkt kurz');
  },

  async 'Handy hochkant, hohes Fenster (App vom Home-Bildschirm): auch das letzte Duell bzw. Startpaar rastet oben ein'({ base, context }) {
    for (const L of [OL, LL]) {
      for (const size of [{ width: 390, height: 844 }, { width: 430, height: 932 }, { width: 360, height: 780 }]) {
        const ctx = await context({ viewport: size, hasTouch: true, isMobile: true, deviceScaleFactor: 3 });
        const p = await ctx.newPage();
        await newMatch(p, base, L);
        // ans Ende wischen: das letzte Duell bzw. Startpaar steht oben unter der Leiste und ist hervorgehoben
        await p.evaluate(() => window.scrollBy(0, 5000)); await wait(p, 900);
        const w = await where(p, 3);
        const tag = L.league + ' ' + size.width + ' × ' + size.height + ': ';
        assert.ok(w.top >= w.barBottom && w.top <= w.barBottom + 30, tag + 'letztes oben ' + JSON.stringify(w));
        assert.deepEqual(w.cur.map((t) => t.replace(/[✓●]/g, '')), L === OL ? ['4'] : ['7', '8'], tag + 'hervorgehoben');
        assert.ok(await p.$eval('.totop .btn', (b) => b.getBoundingClientRect().bottom <= innerHeight), tag + '„Zurück nach oben“ sichtbar');
        // über die Leiste direkt zum letzten
        await p.evaluate(() => window.scrollTo(0, 0)); await wait(p, 600);
        await p.click('.unit-bar .chip[data-go="3"]'); await wait(p, 1000);
        const j = await where(p, 3);
        assert.ok(j.top >= j.barBottom && j.top <= j.barBottom + 30, tag + 'Sprung zum letzten ' + JSON.stringify(j));
        await ctx.close();
      }
    }
  },

  async 'Kachelansicht überall: Leiste und Einrasten, wo das Gerät nicht passt; Handy quer ohne Einrasten; passt alles: wie bisher'({ base, context }) {
    const state = (p) => p.evaluate(() => { const r = document.documentElement, bar = document.querySelector('.unit-bar');
      return { view: r.classList.contains('unit-view'), snap: r.classList.contains('unit-snap'), shown: !!bar && getComputedStyle(bar).display !== 'none' }; });
    const cases = [
      ['iPad Air hochkant, Oberliga', { width: 820, height: 1180 }, OL, { view: true, snap: true, shown: true }],
      ['iPad Air hochkant, Landesliga (alle 4 Startpaare passen)', { width: 820, height: 1180 }, LL, { view: false, snap: false, shown: false }],
      ['iPad 10,2" quer, Oberliga', { width: 1080, height: 810 }, OL, { view: true, snap: true, shown: true }],
      ['iPad Pro hochkant, Oberliga (alles passt)', { width: 1024, height: 1366 }, OL, { view: false, snap: false, shown: false }],
      ['Handy quer, Oberliga', { width: 844, height: 390 }, OL, { view: true, snap: false, shown: true }],
      ['Laptop, Zeilenansicht', { width: 1366, height: 657 }, OL, { view: false, snap: false, shown: false }]
    ];
    for (const [name, viewport, L, want] of cases) {
      const p = await (await context({ viewport, hasTouch: true, isMobile: viewport.width < 1100 })).newPage();
      await newMatch(p, base, L); await wait(p, 300);
      assert.deepEqual(await state(p), want, name);
      if (want.view) {
        await p.click('.unit-bar .chip[data-go="2"]'); await wait(p, 1000);
        const w = await where(p, 2);
        assert.ok(w.top >= w.barBottom - 1 && w.top <= w.barBottom + 30, name + ': Sprung zum 3. ' + JSON.stringify(w));
      }
    }
  }
};
