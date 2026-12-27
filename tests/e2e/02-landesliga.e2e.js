'use strict';
const { assert, LL, wait, text, newMatch, release, openBoard, dbMatches } = require('./helpers');

module.exports = {
  async 'Übungen einzeln freigegeben, beste drei zählen, Streichwertung, Mannschaftsabzug'({ base, context }) {
    const ctx = await context();
    const p = await ctx.newPage();
    const hash = await newMatch(p, base, LL);
    const bp = await openBoard(ctx, base, hash);
    const d = ['4,0', '3,5', '3,0', '4,5'];
    for (let i = 0; i < 4; i++) {
      await release(p, 'FX', i, 'home', { e1: '1,0', e2: '1,0', d: d[i] });
      if (i === 0) {
        await bp.waitForSelector('#score-flash.show', { timeout: 3000 });
        assert.ok(!(await bp.$('.cur-duel.empty')), 'jede Übung erscheint sofort auf der Tafel');
      }
    }
    const m = (await dbMatches(p))[0];
    assert.equal(m.apparatus.FX.duels.length, 4);
    // Wertungen 13,0 / 12,5 / 12,0 / 13,5 → beste drei = 39,00, gestrichen wird 12,00
    await wait(bp, 200);
    assert.match(await text(bp, '.gb-big'), /39,00/);
    assert.ok(await p.$('#apparatus-panel .struck[data-key="FX-2-home"]'), 'Streichwertung markiert');
    // Mannschaftsabzug
    await p.click('[data-action=deduction][data-side=home]');
    await p.fill('.modal-backdrop input', '1,00');
    await p.click('.modal-backdrop button[type=submit]');
    await wait(p, 600);
    assert.match(await text(bp, '.gb-big'), /38,00/, 'Abzug mindert die Gesamtpunktzahl');
  },

  async 'Mannschaftslisten Saison 2027: fünf Mannschaften mit Turnern, kurzer Name La-Ki/Gleidorf, alte Wettkämpfe behalten den Namen'({ base, context }) {
    const p = await (await context()).newPage();
    await newMatch(p, base, LL);
    const tpl = (await dbMatches(p))[0];
    await p.evaluate((m) => new Promise((res) => {
      const q = indexedDB.open('turnwettkampf');
      q.onsuccess = () => { const tx = q.result.transaction('matches', 'readwrite'); tx.objectStore('matches').put(Object.assign({}, m, { id: 'alt-l1', homeTeamId: 'L1', guestTeamId: 'L4', date: '2026-03-14' })); tx.oncomplete = () => res(); };
    }), tpl);
    await p.goto(base + '#/landesliga/new'); await p.reload(); await p.waitForSelector('select[name=home]');
    const opts = await p.$$eval('select[name=home] option', (os) => os.filter((o) => o.value).map((o) => o.textContent));
    assert.deepEqual(opts, ['TuS Leopoldshöhe 2', 'TV Jahn Plettenberg', 'TuS Stockum', 'SG Coesfeld', 'SG La-Ki/Gleidorf']);
    await p.goto(base + '#/landesliga/teams'); await p.waitForSelector('.team-card');
    const first = await p.$$eval('.team-card', (cs) => cs.map((c) => c.querySelector('.team-title').textContent + ': ' + c.querySelector('input[data-gym="1"]').value + ' (' + c.querySelectorAll('input[data-gym]').length + ')'));
    // (Leopoldshöhe und Plettenberg: Nr. 1–4 hat der Test beim Anlegen selbst benannt)
    assert.deepEqual(first.slice(2), ['TuS Stockum: Davidovich, Daniel (20)', 'SG Coesfeld: Sandscheper, Simon (20)', 'SG La-Ki/Gleidorf: Krämer, Bastian (20)'], 'Nr. 1 je Mannschaft: ' + first.join(' / '));
    assert.equal(await p.$eval('input[data-team=L2][data-gym="5"]', (i) => i.value), 'Zimmermann, Jan');
    assert.equal(await p.$eval('input[data-team=L3][data-gym="14"]', (i) => i.value), 'Becker, Marlon', 'gemeldete Reihenfolge = Startnummer');
    assert.equal(await p.$eval('input[data-team=L5][data-gym="10"]', (i) => i.value), '', 'nach dem letzten gemeldeten Turner frei');
    await p.goto(base + '#/landesliga'); await p.waitForSelector('.match-link');
    assert.match(await p.$eval('main', (e) => e.innerText), /TSV Kierspe 2[\s\S]*SG Wünnenberg\/\s*Elsen|SG Wünnenberg\/\s*Elsen[\s\S]*TSV Kierspe 2/, 'älterer Wettkampf zeigt die Vereinsnamen');
  }
};
