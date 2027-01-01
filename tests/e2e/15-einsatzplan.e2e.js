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

/** Ordnerzugriff (File System Access, Chrome/Edge) im Test nachgestellt: Dateien als Texte im Speicher. */
function fakeFolder(files, sub) {
  return `(() => {
    class FH { constructor(dir, name) { this.dir = dir; this.name = name; this.kind = 'file'; }
      getFile() { return Promise.resolve(new File([this.dir.files[this.name]], this.name)); }
      createWritable() { let buf = ''; const d = this.dir, n = this.name;
        return Promise.resolve({ write: (x) => (typeof x === 'string' ? Promise.resolve(x) : x.text()).then((t) => { buf += t; }), close: () => { d.files[n] = buf; return Promise.resolve(); } }); } }
    class DH { constructor(name, files, dirs) { this.name = name; this.kind = 'directory'; this.files = files; this.dirs = dirs || {}; }
      values() { const a = Object.keys(this.files).map((n) => new FH(this, n)).concat(Object.values(this.dirs)); let i = 0;
        return { next: () => Promise.resolve(i < a.length ? { done: false, value: a[i++] } : { done: true }) }; }
      getFileHandle(name, o) { if (!(name in this.files)) { if (!(o && o.create)) return Promise.reject(new DOMException('fehlt', 'NotFoundError')); this.files[name] = ''; } return Promise.resolve(new FH(this, name)); }
      queryPermission() { return Promise.resolve('granted'); } requestPermission() { return Promise.resolve('granted'); } }
    window.__dir = new DH('Oberliga 2026', ${JSON.stringify(files)}, { 'Nachträge': new DH('Nachträge', ${JSON.stringify(sub)}) });
    window.showDirectoryPicker = () => Promise.resolve(window.__dir);
  })();`;
}

const TERMINE_LL = path.join(__dirname, '..', '..', 'docs', 'daten', 'wtb-ligabericht_TERMINE_Landesliga-2027.json');

module.exports = {
  async 'Ligabericht mit Ordner: liest alle Dateien selbst ein, neuere Fassung zählt, Termine als Datei im Ordner, löscht nichts'({ base, context }) {
    const ctx = await context({ viewport: { width: 1280, height: 900 } });
    const p = await ctx.newPage();
    await newMatch(p, base, OL);
    const tpl = (await dbMatches(p))[0];
    const t1 = '2026-11-02T10:00:00.000Z', t2 = '2026-11-03T10:00:00.000Z';
    const files = { 'a.json': fileOf(tpl, 'a', '2026-09-19', 'T1', 'T2', 300, t1), 'b.json': fileOf(tpl, 'b', '2026-09-26', 'T2', 'T3', 300, t1), 'notiz.json': '{"hallo":1}' };
    const sub = { 'c.json': fileOf(tpl, 'c', '2026-10-10', 'T3', 'T1', 300, t1) };
    const r = await ctx.newPage();
    await r.addInitScript(fakeFolder(files, sub));
    await r.goto(base + 'bericht.html'); await r.waitForSelector('#rp-league option', { state: 'attached' }); await wait(r, 300);
    await r.click('[data-rp-dir=pick]'); await wait(r, 800);
    assert.match(await r.textContent('#rp-msg'), /Ordner „Oberliga 2026“: 3 Wettkämpfe eingelesen/, 'auch der Unterordner: ' + await r.textContent('#rp-msg') + ' / ' + await r.textContent('#rp-folder'));
    assert.equal(await r.$eval('#rp-year', (x) => x.value), '2026', 'Saison des neuesten Wettkampfs im Ordner');
    assert.match(await r.textContent('#rp-folder'), /verbunden/);
    assert.equal(await r.$('#rp-played [data-rp-del]'), null, 'kein „Entfernen“ – der Bericht löscht keine Dateien');
    assert.ok(await r.evaluate(() => 'wtb-ligabericht_TERMINE.json' in window.__dir.files), 'Termindatei im Ordner angelegt');
    // Termin eintragen → steht in der Datei im Ordner
    await r.fill('#rp-up-date', '2026-11-21'); await r.selectOption('#rp-up-home', 'T6'); await r.selectOption('#rp-up-guest', 'T7');
    await r.fill('#rp-up-time', '15:00'); await r.fill('#rp-up-venue', 'Sporthalle Musterstadt');
    await r.click('#rp-up-form button[type=submit]'); await wait(r, 600);
    const term = await r.evaluate(() => JSON.parse(window.__dir.files['wtb-ligabericht_TERMINE.json']));
    assert.deepEqual(term.upcoming.map((u) => [u.date, u.time, u.venue]), [['2026-11-21', '15:00', 'Sporthalle Musterstadt']]);
    // Korrigierte Fassung hineinziehen: wird neben die alte in den Ordner kopiert, die neuere zählt
    await r.setInputFiles('#rp-files', { name: 'a.json', mimeType: 'application/json', buffer: Buffer.from(fileOf(tpl, 'a', '2026-09-19', 'T1', 'T2', -300, t2)) }); await wait(r, 800);
    assert.deepEqual(await r.evaluate(() => Object.keys(window.__dir.files).sort()), ['a (2).json', 'a.json', 'b.json', 'notiz.json', 'wtb-ligabericht_TERMINE.json']);
    const res = await r.$$eval('#uebersicht .rb-sec:first-child tbody tr', (rs) => rs.map((x) => x.innerText.replace(/\s+/g, ' ').trim()));
    assert.match(res[0], /19\.09\.2026 KTS Mettingen TSV Kierspe 1 .* 0 : 2/, 'neuere Fassung (Kierspe gewinnt): ' + res[0]);
    // Datei aus dem Ordner verschieben (hier: löschen) und neu einlesen → Wettkampf weg
    await r.evaluate(() => { delete window.__dir.dirs['Nachträge'].files['c.json']; });
    await r.click('[data-rp-dir=reload]'); await wait(r, 800);
    assert.match(await r.textContent('#rp-msg'), /2 Wettkämpfe eingelesen/);
    // Trennen: wieder Browserspeicher, „Entfernen“ wieder da
    await r.click('[data-rp-dir=off]'); await wait(r, 300);
    assert.ok(await r.$('#rp-played [data-rp-del]'), 'ohne Ordner wieder „Entfernen“');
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
    assert.equal(saved.version, 2);
    assert.deepEqual(saved.judges.map((j) => j.league + ' ' + j.year), ['landesliga 2027', 'landesliga 2027', 'landesliga 2027']);
    // Oberliga 2027: eigener, leerer Pool
    await r.click('[data-rp-mode=kr]'); await r.selectOption('#rp-league', 'oberliga'); await wait(r, 200); await r.selectOption('#rp-year', '2027'); await wait(r, 300);
    assert.match(await r.textContent('#rp-kr-table'), /Für Oberliga 2027 sind noch keine Kampfrichter angelegt/);
    assert.equal(await r.$$eval('#rp-kr-assign tbody tr:not(.kr-hints)', (t) => t.length), 1, 'nur der Oberliga-Termin');
    // frischer Bericht: direkt im Einsatzplan einlesen („Termine einlesen …“ dort) – springt auf Landesliga 2027
    const q = await (await context({ viewport: { width: 1366, height: 900 } })).newPage();
    await q.goto(base + 'bericht.html'); await q.waitForSelector('#rp-league option', { state: 'attached' }); await wait(q, 300);
    await q.click('[data-rp-mode=kr]'); await wait(q, 200);
    assert.ok(await q.isVisible('label:has(#rp-kr-up-load)'), 'Knopf im Einsatzplan sichtbar');
    await q.setInputFiles('#rp-kr-up-load', { name: 'sicherung.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(saved)) }); await wait(q, 500);
    assert.equal(await q.textContent('#rp-msg'), '11 Termine eingelesen: 10 für Landesliga 2027 (angezeigt), 1 für Oberliga 2027. Dazu 3 Kampfrichter.');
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
