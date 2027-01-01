'use strict';
const fs = require('fs');
const path = require('path');
const { assert, OL, wait, newMatch, dbMatches } = require('./helpers');

/** Vollständig geturnter Wettkampf als Einzelsicherung (wie in 12-ligabericht). */
function fileOf(tpl, id, date, home, guest, vorsprung, updatedAt) {
  const m = JSON.parse(JSON.stringify(tpl));
  Object.assign(m, { id, date, homeTeamId: home, guestTeamId: guest, status: 'final', updatedAt });
  Object.values(m.apparatus).forEach((app) => app.duels.forEach((d, i) => ['home', 'guest'].forEach((k) => {
    Object.assign(d[k], { gymnastId: (k === 'home' ? home : guest) + '-' + (i + 1), number: i + 1, name: 'Turner ' + (i + 1), d: 4000, e1: k === 'home' ? 1000 - vorsprung : 1000, e2: 1000, nd: 0, dns: false, zero: false });
  })));
  return JSON.stringify({ format: 'turnwettkampf-match', version: 2, exportedAt: updatedAt, league: 'oberliga', teams: { home, guest }, match: m });
}

/**
 * Ordnerzugriff (File System Access, Chrome/Edge) im Test nachgestellt: mehrere Ordner (spec: Schlüssel → { name, files, dirs }),
 * Dateien als Texte im Speicher. window.__next: welcher Ordner beim nächsten „Ordner wählen“ kommt; window.__perm: Zugriff
 * ('granted' bzw. 'prompt' = vom Browser entzogen, Lesen und Schreiben scheitern dann).
 */
function fakeFolders(spec) {
  return `(() => {
    const perm = () => window.__perm || 'granted';
    const deny = () => Promise.reject(new DOMException('kein Zugriff', 'NotAllowedError'));
    class FH { constructor(dir, name) { this.dir = dir; this.name = name; this.kind = 'file'; }
      getFile() { return perm() === 'granted' ? Promise.resolve(new File([this.dir.files[this.name]], this.name)) : deny(); }
      createWritable() { if (perm() !== 'granted') return deny(); let buf = ''; const d = this.dir, n = this.name;
        return Promise.resolve({ write: (x) => (typeof x === 'string' ? Promise.resolve(x) : x.text()).then((t) => { buf += t; }), close: () => { d.files[n] = buf; return Promise.resolve(); } }); } }
    class DH { constructor(name, files, dirs) { this.name = name; this.kind = 'directory'; this.files = files || {}; this.dirs = {};
        Object.keys(dirs || {}).forEach((k) => { this.dirs[k] = new DH(k, dirs[k].files, dirs[k].dirs); }); }
      values() { if (perm() !== 'granted') return { next: deny }; const a = Object.keys(this.files).map((n) => new FH(this, n)).concat(Object.values(this.dirs)); let i = 0;
        return { next: () => Promise.resolve(i < a.length ? { done: false, value: a[i++] } : { done: true }) }; }
      getFileHandle(name, o) { if (perm() !== 'granted') return deny();
        if (!(name in this.files)) { if (!(o && o.create)) return Promise.reject(new DOMException('fehlt', 'NotFoundError')); this.files[name] = ''; }
        return Promise.resolve(new FH(this, name)); }
      isSameEntry(other) { return Promise.resolve(other === this); }
      queryPermission() { return Promise.resolve(perm()); } requestPermission() { window.__perm = 'granted'; return Promise.resolve('granted'); } }
    const spec = ${JSON.stringify(spec)};
    window.__dirs = {};
    Object.keys(spec).forEach((k) => { window.__dirs[k] = new DH(spec[k].name, spec[k].files, spec[k].dirs); });
    window.showDirectoryPicker = () => Promise.resolve(window.__dirs[window.__next]);
  })();`;
}

const TERMINE_LL = path.join(__dirname, '..', '..', 'docs', 'daten', 'wtb-ligabericht_TERMINE_Landesliga-2027.json');

module.exports = {
  async 'Ordner je Liga und Saison: fremde Ordner abgelehnt, Browser und Ordner zusammengeführt, ohne Zugriff nichts verloren'({ base, context }) {
    const ctx = await context({ viewport: { width: 1280, height: 900 } });
    const p = await ctx.newPage();
    await newMatch(p, base, OL);
    const tpl = (await dbMatches(p))[0];
    const t1 = '2026-11-02T10:00:00.000Z', t2 = '2026-11-03T10:00:00.000Z';
    // alte gemeinsame Termindatei (Beta 87/88) mit Einträgen mehrerer Saisons
    const oldCommon = JSON.stringify({ format: 'wtb-ligabericht-termine', version: 2, exportedAt: '2026-12-20T10:00:00.000Z', judges: [],
      upcoming: [{ id: 'x1', league: 'oberliga', date: '2026-11-21', homeTeamId: 'T6', guestTeamId: 'T7', venue: 'Alte Halle' },
        { id: 'x2', league: 'landesliga', date: '2027-01-30', homeTeamId: 'L5', guestTeamId: 'L7', venue: 'gehört nicht hierher' }] });
    const OLF = 'wtb-ligabericht_TERMINE_Oberliga-2026.json', LLF = 'wtb-ligabericht_TERMINE_Landesliga-2027.json';
    const spec = {
      ol: { name: 'Oberliga 2026', files: { 'a.json': fileOf(tpl, 'a', '2026-09-19', 'T1', 'T2', 300, t1), 'b.json': fileOf(tpl, 'b', '2026-09-26', 'T2', 'T3', 300, t1),
        'alt.json': fileOf(tpl, 'z', '2025-10-11', 'T1', 'T3', 300, t1), 'notiz.json': '{"hallo":1}', 'wtb-ligabericht_TERMINE.json': oldCommon },
        dirs: { 'Nachträge': { files: { 'c.json': fileOf(tpl, 'c', '2026-10-10', 'T3', 'T1', 300, t1) } } } },
      kopie: { name: 'Kopie', files: { 'b.json': fileOf(tpl, 'b', '2026-09-26', 'T2', 'T3', 300, t1) } },
      ll: { name: 'Landesliga 2027', files: {} }
    };
    const r = await ctx.newPage();
    await r.addInitScript(fakeFolders(spec));
    await r.goto(base + 'bericht.html'); await r.waitForSelector('#rp-league option', { state: 'attached' }); await wait(r, 300);
    const sel = () => r.evaluate(() => document.getElementById('rp-league').value + ' ' + document.getElementById('rp-year').value);
    const season = async (l, y) => { await r.selectOption('#rp-league', l); await wait(r, 200); await r.selectOption('#rp-year', String(y)); await wait(r, 600); };
    const pick = async (k) => { await r.evaluate((x) => { window.__next = x; }, k); await r.click('[data-rp-dir=pick]'); await wait(r, 800); };
    const files = (k) => r.evaluate((x) => Object.keys(window.__dirs[x].files).sort(), k);
    const json = (k, n) => r.evaluate(([x, y]) => JSON.parse(window.__dirs[x].files[y]), [k, n]);
    const m = () => r.textContent('#rp-msg');
    const names = () => r.$$eval('#rp-kr-table input[data-kr-rename]', (t) => t.map((x) => x.value));

    // Oben: Liga, Saison, Speicherort und Sicherung – darunter erst der Umschalter
    assert.ok(await r.evaluate(() => {
      const a = document.querySelector('.rp-season'), b = document.querySelector('.rp-modes');
      return !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) && a.contains(document.getElementById('rp-folder')) && a.contains(document.getElementById('rp-up-load'));
    }), 'Liga und Saison vor der Bereichswahl');

    // Im Browser (noch ohne Ordner): Termine Landesliga 2027, Kampfrichterin mit Verfügbarkeit und Einteilung
    await r.setInputFiles('#rp-up-load', { name: 't.json', mimeType: 'application/json', buffer: fs.readFileSync(TERMINE_LL) }); await wait(r, 500);
    assert.equal(await sel(), 'landesliga 2027');
    await r.click('[data-rp-mode=kr]'); await wait(r, 200);
    assert.ok(await r.isVisible('#rp-folder [data-rp-dir=pick]'), 'Ordner auch im Einsatzplan wählbar');
    await r.fill('#rp-kr-name', 'Anna Alt'); await r.click('#rp-kr-form button[type=submit]'); await wait(r, 300);
    const A = await r.$eval('[data-kr-want]', (x) => x.getAttribute('data-kr-want'));
    await r.click(`[data-kr-id="${A}"][data-kr-day="2027-01-30"]`); await wait(r, 200);
    await r.selectOption('#rp-kr-assign tbody tr:not(.kr-hints) >> nth=0 >> select[data-kr-set=e1]', A); await wait(r, 300);

    // Oberliga 2026 (Vorjahr ist wählbar): Ordner „Oberliga 2026“
    await season('oberliga', 2026);
    await pick('ol');
    assert.equal(await m(), 'Ordner „Oberliga 2026“ (Oberliga 2026): 3 Wettkämpfe, 1 Termin, 0 Kampfrichter. Aus der Termindatei im Ordner übernommen: 1 Termin(e) neu. ' +
      'Nicht berücksichtigt (andere Saison): 1× Oberliga 2025.');
    assert.deepEqual(await files('ol'), ['a.json', 'alt.json', 'b.json', 'notiz.json', 'wtb-ligabericht_TERMINE.json', OLF]);
    assert.equal(await r.evaluate(() => window.__dirs.ol.files['wtb-ligabericht_TERMINE.json']), oldCommon, 'alte Datei bleibt unverändert');
    const olf = await json('ol', OLF);
    assert.deepEqual([olf.league, olf.year, olf.upcoming.length, olf.upcoming[0].venue], ['oberliga', 2026, 1, 'Alte Halle'], 'nur die Einträge dieser Saison');
    assert.equal(await r.$$eval('#rp-played td.act', (t) => t.filter((x) => x.textContent === 'im Ordner').length), 3);
    assert.equal(await r.$('#rp-played [data-rp-del]'), null, 'der Bericht löscht keine Dateien');

    // Landesliga 2027: derselbe Ordner bzw. einer mit Daten der Oberliga 2026 → abgelehnt; ein leerer → verbunden
    await season('landesliga', 2027);
    await pick('ol');
    assert.match(await m(), /Der Ordner „Oberliga 2026“ ist schon für Oberliga 2026 verbunden\. Bitte für Landesliga 2027 einen eigenen Ordner wählen\./);
    await pick('kopie');
    assert.match(await m(), /Der Ordner „Kopie“ enthält Daten von Oberliga 2026\. Bitte für Landesliga 2027 einen eigenen Ordner wählen/);
    assert.deepEqual(await files('kopie'), ['b.json'], 'nichts hineingeschrieben');
    assert.match(await r.textContent('#rp-folder'), /Speicherort für Landesliga 2027: nur dieser Browser/);
    await pick('ll');
    assert.equal(await m(), 'Ordner „Landesliga 2027“ (Landesliga 2027): 0 Wettkämpfe, 10 Termine, 1 Kampfrichter.');
    let llf = await json('ll', LLF);
    assert.deepEqual([llf.upcoming.length, llf.judges.map((j) => j.name), llf.upcoming.filter((u) => u.e1 === A).length], [10, ['Anna Alt'], 1], 'Browserdaten im Ordner');

    // Änderung → sofort in der Termindatei im Ordner
    await r.click('[data-rp-mode=bericht]'); await wait(r, 200);
    await r.fill('[data-rp-venue="ll2027-01"]', 'Neue Halle'); await r.press('[data-rp-venue="ll2027-01"]', 'Tab'); await wait(r, 400);
    llf = await json('ll', LLF);
    assert.equal(llf.upcoming.find((u) => u.id === 'll2027-01').venue, 'Neue Halle');

    // Wettkampfdatei der Oberliga 2026 hineinziehen, während Landesliga 2027 gewählt ist → in den Ordner „Oberliga 2026“
    await r.setInputFiles('#rp-files', { name: 'a.json', mimeType: 'application/json', buffer: Buffer.from(fileOf(tpl, 'a', '2026-09-19', 'T1', 'T2', -300, t2)) }); await wait(r, 800);
    assert.equal(await m(), 'Eingelesen: 1 aktualisiert – Oberliga 2026. 1 Datei in den Ordner „Oberliga 2026“ kopiert.');
    assert.equal(await sel(), 'oberliga 2026');
    assert.ok((await files('ol')).includes('a (2).json'), 'neben die ältere Fassung');

    // Zugriff vom Browser entzogen: Änderungen bleiben im Browser …
    await season('landesliga', 2027);
    await r.click('[data-rp-mode=kr]'); await wait(r, 200);
    await r.evaluate(() => { window.__perm = 'prompt'; });
    await r.fill('#rp-kr-name', 'Clara Chor'); await r.click('#rp-kr-form button[type=submit]'); await wait(r, 500);
    assert.match(await m(), /Kein Zugriff mehr auf den Ordner „Landesliga 2027“/);
    assert.ok(await r.isVisible('[data-rp-dir=again]'), '„wieder verbinden“');
    // … während ein anderer Rechner die Termindatei im Ordner ändert (späterer Ort für ll2027-02, neuer Kampfrichter)
    await r.evaluate((n) => {
      const f = JSON.parse(window.__dirs.ll.files[n]), later = new Date(Date.now() + 60000).toISOString();
      const u = f.upcoming.find((x) => x.id === 'll2027-02'); u.venue = 'Halle vom anderen Rechner'; u.ts.venue = later;
      f.judges.push({ id: 'kB', league: 'landesliga', year: 2027, name: 'Bernd Bein', avail: { '2027-02-13': true }, ts: { _rev: later, name: later, 'avail:2027-02-13': later } });
      window.__dirs.ll.files[n] = JSON.stringify(f);
    }, LLF);
    await r.click('[data-rp-dir=again]'); await wait(r, 800);
    assert.match(await m(), /Aus der Termindatei im Ordner übernommen: 1 Termin\(e\) aktualisiert, 1 Kampfrichter neu\./);
    assert.deepEqual(await names(), ['Anna Alt', 'Bernd Bein', 'Clara Chor'], 'beides da');
    llf = await json('ll', LLF);
    assert.deepEqual(llf.judges.filter((j) => !j.deletedAt).map((j) => j.name).sort(), ['Anna Alt', 'Bernd Bein', 'Clara Chor']);
    assert.deepEqual(['ll2027-01', 'll2027-02'].map((id) => llf.upcoming.find((u) => u.id === id).venue), ['Neue Halle', 'Halle vom anderen Rechner']);
    assert.equal(llf.upcoming.filter((u) => u.e1 === A).length, 1, 'Einteilung bleibt');
    // wie nach einem Neustart: ohne Zugriff geändert, beim nächsten Öffnen der Saison mit Zugriff selbst übernommen
    await r.evaluate(() => { window.__perm = 'prompt'; });
    const C = await r.$eval('#rp-kr-table tr:has(input[value="Clara Chor"]) [data-kr-want]', (x) => x.getAttribute('data-kr-want'));
    await r.click(`[data-kr-id="${C}"][data-kr-day="2027-02-13"]`); await wait(r, 400);
    await r.evaluate(() => { window.__perm = 'granted'; });
    await season('oberliga', 2026); await season('landesliga', 2027);
    llf = await json('ll', LLF);
    assert.ok(llf.judges.find((j) => j.name === 'Clara Chor').avail['2027-02-13'], 'Verfügbarkeit im Ordner');

    // Oberliga 2026: Datei aus dem Ordner genommen → „Neu einlesen“ entfernt den Wettkampf
    await season('oberliga', 2026);
    await r.click('[data-rp-mode=bericht]'); await wait(r, 200);
    await r.evaluate(() => { delete window.__dirs.ol.dirs['Nachträge'].files['c.json']; });
    await r.click('[data-rp-dir=reload]'); await wait(r, 800);
    assert.match(await m(), /1 Wettkampf ist nicht mehr im Ordner und wurde entfernt\./);
    assert.equal(await r.$$eval('#rp-played tbody tr', (t) => t.length), 2);
    // ohne Zugriff eingelesene Wettkampfdatei wartet und kommt beim Wiederverbinden in den Ordner
    await r.evaluate(() => { window.__perm = 'prompt'; });
    await r.setInputFiles('#rp-files', { name: 'd.json', mimeType: 'application/json', buffer: Buffer.from(fileOf(tpl, 'd', '2026-10-24', 'T4', 'T7', 300, t1)) }); await wait(r, 800);
    assert.match(await r.textContent('#rp-folder'), /1 Wettkampf wartet/);
    await r.click('[data-rp-dir=again]'); await wait(r, 800);
    assert.match(await m(), /1 Wettkampf aus dem Browser in den Ordner übernommen/);
    assert.ok((await files('ol')).includes('d.json'));
    // Trennen: alles bleibt im Browser, die Dateien bleiben im Ordner
    const before = await files('ol');
    await r.click('[data-rp-dir=off]'); await wait(r, 400);
    assert.match(await m(), /Ordner „Oberliga 2026“ getrennt – Oberliga 2026 wird nur noch im Browser gespeichert/);
    assert.equal(await r.$$eval('#rp-played [data-rp-del]', (t) => t.length), 3, 'wieder „Entfernen“');
    assert.deepEqual(await files('ol'), before);
  },

  async 'Termine einlesen löscht nichts: erneutes Einlesen, ältere Sicherung, neuere Datei eines anderen Rechners, gelöschte Termine'({ base, context }) {
    const ctx = await context({ viewport: { width: 1366, height: 900 }, acceptDownloads: true });
    const r = await ctx.newPage();
    await r.goto(base + 'bericht.html'); await r.waitForSelector('#rp-league option', { state: 'attached' }); await wait(r, 300);
    const m = () => r.textContent('#rp-msg');
    const load = async (buf) => { await r.setInputFiles('#rp-up-load', { name: 't.json', mimeType: 'application/json', buffer: buf }); await wait(r, 500); };
    const kv = () => r.evaluate(() => new Promise((res) => { const q = indexedDB.open('wtb-ligabericht', 1); q.onsuccess = () => { const s = q.result.transaction('kv').objectStore('kv'), a = s.get('upcoming'), b = s.get('judges'); a.onsuccess = () => { b.onsuccess = () => res({ up: a.result, judges: b.result }); }; }; }));
    const up = async (id) => (await kv()).up.find((u) => u.id === id);
    await load(fs.readFileSync(TERMINE_LL));
    // Ergänzungen: Ort und Beginn geändert, Kampfrichterin eingeteilt, ein Termin gelöscht
    await r.fill('[data-rp-venue="ll2027-01"]', 'Neue Halle'); await r.press('[data-rp-venue="ll2027-01"]', 'Tab'); await wait(r, 300);
    await r.fill('[data-rp-time="ll2027-03"]', '16:30'); await r.press('[data-rp-time="ll2027-03"]', 'Tab'); await wait(r, 300);
    await r.click('#rp-upcoming tr:has([data-rp-venue="ll2027-10"]) [data-rp-undel]'); await wait(r, 300);
    await r.click('[data-rp-mode=kr]'); await r.fill('#rp-kr-name', 'Anna Alt'); await r.click('#rp-kr-form button[type=submit]'); await wait(r, 300);
    const A = await r.$eval('[data-kr-want]', (x) => x.getAttribute('data-kr-want'));
    await r.selectOption('#rp-kr-assign tbody tr:not(.kr-hints) >> nth=1 >> select[data-kr-set=e1]', A); await wait(r, 300);
    const assigned = (await kv()).up.filter((u) => u.e1 === A).map((u) => u.id);
    assert.equal(assigned.length, 1);
    // 1) dieselbe Termindatei noch einmal: nichts geht verloren, der gelöschte Termin bleibt gelöscht
    await load(fs.readFileSync(TERMINE_LL));
    assert.equal(await m(), '10 Termine für Landesliga 2027 eingelesen: 9 schon vorhanden, 1 hier gelöscht (bleibt gelöscht).');
    assert.equal((await up('ll2027-01')).venue, 'Neue Halle');
    assert.equal((await up('ll2027-03')).time, '16:30');
    assert.equal((await up(assigned[0])).e1, A);
    assert.equal(await r.$$eval('#rp-kr-assign tbody tr:not(.kr-hints)', (t) => t.length), 9);
    // 2) eigene Sicherung von jetzt, danach weiter geändert – die ältere Sicherung überschreibt nichts
    const [dl] = await Promise.all([r.waitForEvent('download'), r.click('#rp-up-save')]);
    assert.equal(dl.suggestedFilename(), 'wtb-ligabericht_TERMINE_Landesliga-2027.json');
    const saved = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
    assert.deepEqual([saved.version, saved.league, saved.year, saved.judges.length], [3, 'landesliga', 2027, 1]);
    await r.click('[data-rp-mode=bericht]');
    await r.fill('[data-rp-venue="ll2027-01"]', 'Dritte Halle'); await r.press('[data-rp-venue="ll2027-01"]', 'Tab'); await wait(r, 300);
    await load(Buffer.from(JSON.stringify(saved)));
    assert.equal(await m(), 'Alle 9 Termine für Landesliga 2027 waren schon vorhanden. Dazu 1 Kampfrichter (schon vorhanden).');
    assert.equal((await up('ll2027-01')).venue, 'Dritte Halle');
    // 3) Datei eines anderen Rechners mit späterer Änderung: die gilt, alles andere bleibt
    const other = JSON.parse(JSON.stringify(saved));
    const o3 = other.upcoming.find((u) => u.id === 'll2027-04'); o3.venue = 'Halle vom anderen Rechner'; o3.ts.venue = new Date(Date.now() + 60000).toISOString();
    await load(Buffer.from(JSON.stringify(other)));
    assert.equal(await m(), '9 Termine für Landesliga 2027 eingelesen: 1 aktualisiert, 8 schon vorhanden. Dazu 1 Kampfrichter (schon vorhanden).');
    assert.deepEqual([(await up('ll2027-04')).venue, (await up('ll2027-01')).venue, (await up(assigned[0])).e1], ['Halle vom anderen Rechner', 'Dritte Halle', A]);
    // 4) gelöschten Termin wieder eintragen: kommt mit seinen alten Angaben zurück
    await r.fill('#rp-up-date', '2027-04-17'); await r.selectOption('#rp-up-home', 'L2'); await r.selectOption('#rp-up-guest', 'L5');
    await r.click('#rp-up-form button[type=submit]'); await wait(r, 400);
    const back = await up('ll2027-10');
    assert.ok(back && back.venue, 'wieder da, mit Ort: ' + JSON.stringify(back));
    assert.equal(await r.$$eval('#rp-upcoming tbody tr', (t) => t.length), 10);
  },

  async 'Daten aus Beta 88: bleiben erhalten, bekommen Änderungszeiten, alter Ordner ist neu zu wählen'({ base, context }) {
    const ctx = await context({ viewport: { width: 1280, height: 900 } });
    const r = await ctx.newPage();
    await r.goto(base + 'bericht.html'); await r.waitForSelector('#rp-league option', { state: 'attached' }); await wait(r, 300);
    // Stand wie in Beta 88: Termine mit Einteilung, Kampfrichterin mit Verfügbarkeit, ohne Änderungszeiten; ein verbundener Ordner
    const ups = JSON.parse(fs.readFileSync(TERMINE_LL, 'utf8')).upcoming;
    ups[0].e1 = 'k1'; ups[0].venue = 'Von Hand geänderte Halle';
    await r.evaluate(([u]) => new Promise((res) => {
      const q = indexedDB.open('wtb-ligabericht', 1);
      q.onsuccess = () => { const t = q.result.transaction('kv', 'readwrite'), s = t.objectStore('kv');
        s.put(u, 'upcoming'); s.put([{ id: 'k1', league: 'landesliga', year: 2027, name: 'Anna Alt', wanted: 3, note: 'nur samstags', avail: { '2027-01-30': true } }], 'judges');
        s.put({ kind: 'directory', name: 'Oberliga 2026' }, 'dir'); t.oncomplete = res; };
    }), [ups]);
    await r.evaluate(() => { localStorage.setItem('wtb-bericht-liga', 'landesliga'); localStorage.setItem('wtb-bericht-jahr', '2027'); });
    await r.reload(); await r.waitForSelector('#rp-league option', { state: 'attached' }); await wait(r, 500);
    assert.match(await r.textContent('#rp-msg'), /Jede Liga und Saison hat ihren eigenen Ordner\. Der bisher verbundene Ordner „Oberliga 2026“ ist deshalb nicht mehr verbunden/);
    assert.match(await r.textContent('#rp-folder'), /nur dieser Browser/);
    await r.click('[data-rp-mode=kr]'); await wait(r, 300);
    assert.deepEqual(await r.$$eval('#rp-kr-table input[data-kr-rename]', (t) => t.map((x) => x.value)), ['Anna Alt']);
    assert.equal(await r.$eval(`select[data-kr-set=e1][data-kr-up="${ups[0].id}"]`, (x) => x.selectedOptions[0].textContent), 'Anna Alt', 'Einteilung da');
    // die Termindatei von damals (ohne Einteilung) noch einmal: Einteilung, Ort und Kampfrichterin bleiben
    await r.setInputFiles('#rp-up-load', { name: 't.json', mimeType: 'application/json', buffer: fs.readFileSync(TERMINE_LL) }); await wait(r, 500);
    assert.equal(await r.textContent('#rp-msg'), 'Alle 10 Termine für Landesliga 2027 waren schon vorhanden.');
    const kv = await r.evaluate(() => new Promise((res) => { const q = indexedDB.open('wtb-ligabericht', 1); q.onsuccess = () => { const s = q.result.transaction('kv').objectStore('kv'), a = s.get('upcoming'), b = s.get('judges'); a.onsuccess = () => { b.onsuccess = () => res({ up: a.result, j: b.result, dir: null }); }; }; }));
    const u0 = kv.up.find((u) => u.id === ups[0].id);
    assert.deepEqual([u0.e1, u0.venue, !!u0.ts && !!u0.ts.e1], ['k1', 'Von Hand geänderte Halle', true]);
    assert.deepEqual([kv.j[0].wanted, kv.j[0].note, kv.j[0].avail['2027-01-30'], !!kv.j[0].ts], [3, 'nur samstags', true, true]);
  },

  async 'Liga und Saison: nach dem Einlesen und bei leerer Auswahl (z. B. nach dem Jahreswechsel) zeigt der Bericht die passende Saison'({ base, context }) {
    const ctx = await context({ viewport: { width: 1280, height: 900 } });
    const p = await ctx.newPage();
    await newMatch(p, base, OL);
    const tpl = (await dbMatches(p))[0];
    const t1 = '2026-11-02T10:00:00.000Z';
    const r = await ctx.newPage();
    await r.goto(base + 'bericht.html'); await r.waitForSelector('#rp-league option', { state: 'attached' }); await wait(r, 300);
    const sel = () => r.evaluate(() => document.getElementById('rp-league').value + ' ' + document.getElementById('rp-year').value);
    // Wettkämpfe zweier Saisons: angezeigt wird die des neuesten
    await r.setInputFiles('#rp-files', [
      { name: 'a.json', mimeType: 'application/json', buffer: Buffer.from(fileOf(tpl, 'a', '2025-10-11', 'T1', 'T2', 300, t1)) },
      { name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(fileOf(tpl, 'b', '2026-09-19', 'T2', 'T3', 300, t1)) },
      { name: 'c.json', mimeType: 'application/json', buffer: Buffer.from(fileOf(tpl, 'c', '2026-09-26', 'T3', 'T1', 300, t1)) }
    ]); await wait(r, 800);
    assert.equal(await r.textContent('#rp-msg'), 'Eingelesen: 3 neu – 2 für Oberliga 2026 (angezeigt), 1 für Oberliga 2025.');
    assert.equal(await sel(), 'oberliga 2026');
    // Termine Landesliga 2027 → dorthin
    await r.setInputFiles('#rp-up-load', { name: 'termine.json', mimeType: 'application/json', buffer: fs.readFileSync(TERMINE_LL) }); await wait(r, 500);
    assert.equal(await sel(), 'landesliga 2027');
    // Oberliga 2027 von Hand gewählt (noch leer): bleibt, solange man dort ist
    await r.selectOption('#rp-league', 'oberliga'); await wait(r, 300);
    assert.equal(await sel(), 'oberliga 2027');
    // Neu öffnen (wie nach dem Jahreswechsel mit leerer Saison): Ligabericht springt auf die Saison des neuesten Wettkampfs
    await r.reload(); await r.waitForSelector('#rp-league option', { state: 'attached' }); await wait(r, 500);
    assert.equal(await sel(), 'oberliga 2026');
    // In den Einsatzplan wechseln: Oberliga 2026 hat dort nichts → Saison des nächsten Termins (Landesliga 2027)
    await r.click('[data-rp-mode=kr]'); await wait(r, 300);
    assert.equal(await sel(), 'landesliga 2027');
    assert.equal(await r.$$eval('#rp-kr-assign tbody tr:not(.kr-hints)', (t) => t.length), 10);
    // zurück in den Ligabericht: Landesliga 2027 hat Termine → bleibt
    await r.click('[data-rp-mode=bericht]'); await wait(r, 300);
    assert.equal(await sel(), 'landesliga 2027');
    // Einsatzplan mit angelegten Kampfrichtern in einer Saison ohne Termine: bleibt (dort wird gerade geplant)
    await r.click('[data-rp-mode=kr]'); await wait(r, 200);
    await r.selectOption('#rp-league', 'oberliga'); await wait(r, 200); await r.selectOption('#rp-year', '2027'); await wait(r, 200);
    await r.fill('#rp-kr-name', 'Anna Alt'); await r.click('#rp-kr-form button[type=submit]'); await wait(r, 300);
    await r.click('[data-rp-mode=bericht]'); await wait(r, 200);
    assert.equal(await sel(), 'oberliga 2026', 'Ligabericht: Oberliga 2027 ohne Wettkämpfe → 2026');
    await r.selectOption('#rp-year', '2027'); await wait(r, 200);
    await r.click('[data-rp-mode=kr]'); await wait(r, 300);
    assert.equal(await sel(), 'oberliga 2027', 'Einsatzplan: Pool mit Kampfrichtern bleibt');
  },

  async 'Kampfrichter-Einsatzplan: Pool je Liga und Saison, Verfügbarkeit, Einteilung mit Hinweisen, PDF nur mit der Einteilung'({ base, context }) {
    const ctx = await context({ viewport: { width: 1366, height: 900 }, acceptDownloads: true });
    const r = await ctx.newPage();
    await r.goto(base + 'bericht.html'); await r.waitForSelector('#rp-league option', { state: 'attached' }); await wait(r, 300);
    // Termine Landesliga 2027 (mit Beginn und Ort) einlesen – der Bericht steht auf Oberliga 2026 und springt selbst auf Landesliga 2027
    const sel = () => r.evaluate(() => [document.getElementById('rp-league').value, document.getElementById('rp-year').value, document.querySelectorAll('#rp-upcoming tbody tr').length]);
    assert.deepEqual((await sel()).slice(0, 2), ['oberliga', String(new Date().getFullYear())]);
    await r.setInputFiles('#rp-up-load', { name: 'termine.json', mimeType: 'application/json', buffer: fs.readFileSync(TERMINE_LL) }); await wait(r, 500);
    assert.equal(await r.textContent('#rp-msg'), '10 Termine für Landesliga 2027 eingelesen.');
    assert.deepEqual(await sel(), ['landesliga', '2027', 10], 'gleich sichtbar');
    assert.match(await r.$eval('#rp-upcoming tbody tr', (t) => t.innerHTML), /value="14:00"[\s\S]*Sporthalle Stockum/, 'Beginn und Ort in der Terminliste');
    await r.setInputFiles('#rp-up-load', { name: 'termine.json', mimeType: 'application/json', buffer: fs.readFileSync(TERMINE_LL) }); await wait(r, 500);
    assert.equal(await r.textContent('#rp-msg'), 'Alle 10 Termine für Landesliga 2027 waren schon vorhanden.');
    // dazu ein Oberliga-Termin am selben Tag
    await r.selectOption('#rp-league', 'oberliga'); await wait(r, 200);
    await r.fill('#rp-up-date', '2027-01-30'); await r.selectOption('#rp-up-home', 'T1'); await r.selectOption('#rp-up-guest', 'T2');
    await r.click('#rp-up-form button[type=submit]'); await wait(r, 500);
    await r.selectOption('#rp-league', 'landesliga'); await wait(r, 200); await r.selectOption('#rp-year', '2027'); await wait(r, 300);
    await r.click('[data-rp-mode=kr]'); await wait(r, 300);
    for (const n of ['Anna Alt', 'Bernd Bein', 'Clara Chor']) { await r.fill('#rp-kr-name', n); await r.click('#rp-kr-form button[type=submit]'); await wait(r, 200); }
    const id = (n) => r.$eval(`#rp-kr-table tr:has(input[data-kr-rename][value="${n}"]) [data-kr-want]`, (i) => i.getAttribute('data-kr-want'));
    const names = (pg) => pg.$$eval('#rp-kr-table input[data-kr-rename]', (t) => t.map((x) => x.value));
    const A = await id('Anna Alt'), B = await id('Bernd Bein'), C = await id('Clara Chor');
    // 7 Wettkampftage der Landesliga (zwei Spiele am 30.01. teilen sich die Spalte; der Oberliga-Termin gehört nicht dazu)
    const days = await r.$$eval('#rp-kr-table th.kr-day', (t) => t.map((x) => x.innerText.replace(/\s+/g, ' ').trim()));
    assert.equal(days.length, 7, days.join(' | '));
    assert.equal(days[0], '30.01. 2 Wettkämpfe');
    const cell = (j, d) => `[data-kr-id="${j}"][data-kr-day="${d}"]`;
    for (const d of ['2027-01-30', '2027-02-13', '2027-03-06']) await r.click(cell(A, d));
    await r.click(cell(B, '2027-01-30')); await wait(r, 200);
    await r.fill(`[data-kr-want="${A}"]`, '1'); await r.press(`[data-kr-want="${A}"]`, 'Tab'); await wait(r, 200);
    await r.fill(`[data-kr-note="${A}"]`, 'nur samstags'); await r.press(`[data-kr-note="${A}"]`, 'Tab'); await wait(r, 200);
    const row = (i) => `#rp-kr-assign tbody tr:not(.kr-hints) >> nth=${i}`;
    // 30.01. 14:00 Stockum – La-Ki: oben die verfügbaren (Anna, Bernd), darunter Clara „nicht verfügbar“
    const opts = await r.$eval(`${'#rp-kr-assign tbody tr:not(.kr-hints)'} select[data-kr-set=e1]`, (s) => ({ top: [...s.children].filter((o) => o.tagName === 'OPTION').map((o) => o.textContent), rest: [...s.querySelectorAll('optgroup option')].map((o) => o.textContent) }));
    assert.deepEqual(opts, { top: ['– noch offen –', '– niemand (im PDF ein Strich) –', 'Anna Alt', 'Bernd Bein'], rest: ['Clara Chor (nicht verfügbar)'] });
    await r.selectOption(`${row(0)} >> select[data-kr-set=e1]`, A); await wait(r, 300);
    assert.match(await r.textContent(cell(A, '2027-01-30')), /E1/, 'eingeteilter Tag als E1 markiert');
    await r.click(cell(A, '2027-01-30')); await wait(r, 200);
    assert.match(await r.textContent('#rp-msg'), /erst die Einteilung aufheben/);
    // zweites Spiel am 30.01.: Anna steht unten („schon eingeteilt“); trotzdem gewählt → Hinweise
    await r.selectOption(`${row(1)} >> select[data-kr-set=e1]`, A); await wait(r, 300);
    const hints = await r.$$eval('#rp-kr-assign tr.kr-hints', (t) => t.map((x) => x.innerText.replace(/\s+/g, ' ').trim()).join(' | '));
    assert.match(hints, /Anna Alt an diesem Tag zweimal eingeteilt/);
    assert.match(hints, /Anna Alt: mehr Einsätze als gewünscht \(2 von 1\)/);
    assert.match(hints, /E1 fehlt/);
    assert.doesNotMatch(hints, /E2/, 'E2 darf leer bleiben');
    await r.selectOption(`${row(1)} >> select[data-kr-set=e1]`, C); await wait(r, 300);
    assert.match(await r.$$eval('#rp-kr-assign tr.kr-hints', (t) => t.map((x) => x.innerText).join(' ')), /Clara Chor an diesem Tag nicht verfügbar/);
    await r.selectOption(`${row(0)} >> select[data-kr-set=e2]`, B); await wait(r, 300);
    // 13.02.: E1 Anna, E2 bewusst niemand (z. B. hat gefehlt) → im PDF ein Strich
    await r.selectOption(`${row(2)} >> select[data-kr-set=e1]`, A); await r.selectOption(`${row(2)} >> select[data-kr-set=e2]`, 'none'); await wait(r, 300);
    // PDF: nur die Einteilung, ohne Bemerkungen
    const plan = await r.$$eval('#einsatzplan tbody tr', (t) => t.map((x) => x.innerText.replace(/\s+/g, ' ').trim()));
    assert.equal(plan.length, 10);
    assert.match(plan[0], /^30\.01\.2027 14:00 TuS Stockum – SG La-Ki\/Gleidorf Sporthalle Stockum, Pferdebachstr\. 253, 58454 Witten Anna Alt Bernd Bein$/, plan[0]);
    assert.match(plan[2], /Coesfeld Anna Alt –$/, 'E2 bewusst niemand: Strich – ' + plan[2]);
    const cells = await r.$$eval('#einsatzplan tbody tr', (t) => t.map((x) => [...x.children].slice(-2).map((c) => c.textContent)));
    assert.deepEqual(cells[3], ['', ''], 'noch offen: leer (kein „–“, kein „kein E2“)');
    assert.deepEqual(cells[1], ['Clara Chor', ''], 'E2 noch offen: leer');
    assert.doesNotMatch(await r.textContent('#einsatzplan'), /nur samstags|von 1|verfügbar/, 'ohne Bemerkungen, Wünsche, Verfügbarkeit');
    assert.equal(await r.textContent('#einsatzplan .rb-h span'), 'E1 = Oberkampfrichter', 'ohne „E2 = Kampfrichter“');
    // Name nachträglich ändern: Verfügbarkeit und Einteilung bleiben, Auswahl und PDF zeigen den neuen Namen
    const ren = async (from, to) => { const f = `#rp-kr-table input[data-kr-rename][value="${from}"]`; await r.fill(f, to); await r.press(f, 'Tab'); await wait(r, 300); };
    await ren('Bernd Bein', 'Bernd  Beinhart ');
    assert.equal(await r.textContent('#rp-msg'), '„Bernd Bein“ heißt jetzt „Bernd Beinhart“.');
    assert.deepEqual(await names(r), ['Anna Alt', 'Bernd Beinhart', 'Clara Chor']);
    assert.match(await r.textContent(cell(B, '2027-01-30')), /E2/, 'Einteilung bleibt');
    assert.match(await r.$eval(`${row(0)} >> select[data-kr-set=e2]`, (x) => x.selectedOptions[0].textContent), /^Bernd Beinhart/);
    assert.match((await r.$$eval('#einsatzplan tbody tr', (t) => t[0].innerText)), /Anna Alt\s+Bernd Beinhart$/);
    await ren('Bernd Beinhart', 'Anna Alt');
    assert.match(await r.textContent('#rp-msg'), /„Anna Alt“ ist für Landesliga 2027 schon angelegt – „Bernd Beinhart“ bleibt/);
    assert.deepEqual(await names(r), ['Anna Alt', 'Bernd Beinhart', 'Clara Chor']);
    await ren('Bernd Beinhart', '  ');
    assert.match(await r.textContent('#rp-msg'), /Der Name darf nicht leer sein – „Bernd Beinhart“ bleibt/);
    await ren('Bernd Beinhart', 'Bernd Bein');
    const pdf = (await r.pdf({ preferCSSPageSize: true, printBackground: true })).toString('latin1');
    assert.equal((pdf.match(/\/Type\s*\/Page[^s]/g) || []).length, 1, 'eine Seite');
    // Sichern und in einem frischen Bericht wieder einlesen: Kampfrichter und Einteilung kommen mit
    const [dl] = await Promise.all([r.waitForEvent('download'), (async () => { await r.click('[data-rp-mode=bericht]'); await r.click('#rp-up-save'); })()]);
    const saved = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
    assert.equal(saved.version, 3);
    assert.deepEqual(saved.judges.map((j) => j.league + ' ' + j.year), ['landesliga 2027', 'landesliga 2027', 'landesliga 2027']);
    // Oberliga 2027: eigener, leerer Pool
    await r.click('[data-rp-mode=kr]'); await r.selectOption('#rp-league', 'oberliga'); await wait(r, 200); await r.selectOption('#rp-year', '2027'); await wait(r, 300);
    assert.match(await r.textContent('#rp-kr-table'), /Für Oberliga 2027 sind noch keine Kampfrichter angelegt/);
    assert.equal(await r.$$eval('#rp-kr-assign tbody tr:not(.kr-hints)', (t) => t.length), 1, 'nur der Oberliga-Termin');
    // frischer Bericht: direkt im Einsatzplan einlesen („Termine einlesen …“ dort) – springt auf Landesliga 2027
    const q = await (await context({ viewport: { width: 1366, height: 900 } })).newPage();
    await q.goto(base + 'bericht.html'); await q.waitForSelector('#rp-league option', { state: 'attached' }); await wait(q, 300);
    await q.click('[data-rp-mode=kr]'); await wait(q, 200);
    assert.ok(await q.isVisible('label:has(#rp-up-load)'), '„Termine einlesen …“ auch im Einsatzplan sichtbar (oben)');
    await q.setInputFiles('#rp-up-load', { name: 'sicherung.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(saved)) }); await wait(q, 500);
    assert.equal(await q.textContent('#rp-msg'), '10 Termine für Landesliga 2027 eingelesen. Dazu 3 Kampfrichter (3 neu).');
    assert.deepEqual(await q.evaluate(() => [document.getElementById('rp-league').value, document.getElementById('rp-year').value]), ['landesliga', '2027']);
    assert.match((await q.$$eval('#einsatzplan tbody tr', (t) => t[0].innerText)), /Anna Alt\s+Bernd Bein$/);
    assert.deepEqual(await names(q), ['Anna Alt', 'Bernd Bein', 'Clara Chor']);
    // Namen in einen anderen Pool (hier Oberliga 2027) übernehmen: nur die Namen, ohne Verfügbarkeit und Einteilung
    await q.selectOption('#rp-league', 'oberliga'); await wait(q, 200); await q.selectOption('#rp-year', '2027'); await wait(q, 300);
    assert.match(await q.textContent('#rp-kr-table'), /Für Oberliga 2027 sind noch keine Kampfrichter angelegt/);
    await q.selectOption('#rp-kr-from', 'landesliga|2027'); await q.click('[data-kr-copy]'); await wait(q, 400);
    assert.deepEqual(await names(q), ['Anna Alt', 'Bernd Bein', 'Clara Chor']);
    assert.match(await q.textContent('#rp-msg'), /3 Name\(n\) aus Landesliga 2027 übernommen/);
    assert.equal(await q.$$eval('#rp-kr-table td.kr-cell.av, #rp-kr-table td.kr-cell.job', (c) => c.length), 0, 'ohne Verfügbarkeit und Einteilung');
  }
};
