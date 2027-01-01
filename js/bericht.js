/*
 * Ligabericht für den Ligaleiter (bericht.html): Sicherungsdateien der Wettkämpfe einlesen, kommende Wettkämpfe
 * eintragen und je Liga und Saison (Kalenderjahr) ein PDF erstellen – Saisonübersicht mit allen Wettkämpfen und der
 * Tabelle, dahinter die Wettkampfprotokolle. Rechenlogik (js/scoring.js) und Protokolle (js/app.js im Berichtsmodus,
 * window.WTBReport) sind dieselben wie in der App. Gespeichert wird nur in diesem Browser (IndexedDB „wtb-ligabericht“).
 */
(function () {
  'use strict';

  var S = window.Scoring;
  var R = window.WTBReport;
  var SB = window.SecureBackup;
  var esc = R.esc;
  var MATCH_FORMAT = 'turnwettkampf-match', BACKUP_FORMAT = 'turnwettkampf-backup', UP_FORMAT = 'wtb-ligabericht-termine';

  var st = { records: [], teams: [], upcoming: [], judges: [], league: null, year: null, mode: 'bericht', dir: null, dirOk: false };
  // Ordner (Chrome/Edge): Wettkampfdateien darin werden selbst eingelesen; Termine und Kampfrichter stehen in dieser Datei
  var TERMINE_FILE = 'wtb-ligabericht_TERMINE.json';
  var FS_OK = typeof window.showDirectoryPicker === 'function';

  // ---------- Speicher (eigene Datenbank, unabhängig von der App) ----------

  var dbp = null;
  function db() {
    if (!dbp) {
      dbp = new Promise(function (res, rej) {
        var q = indexedDB.open('wtb-ligabericht', 1);
        q.onupgradeneeded = function () { q.result.createObjectStore('kv'); };
        q.onsuccess = function () { res(q.result); };
        q.onerror = function () { rej(q.error); };
      });
    }
    return dbp;
  }
  function kvGet(k) {
    return db().then(function (d) {
      return new Promise(function (res, rej) {
        var r = d.transaction('kv').objectStore('kv').get(k);
        r.onsuccess = function () { res(r.result); };
        r.onerror = function () { rej(r.error); };
      });
    });
  }
  function kvPut(k, v) {
    return db().then(function (d) {
      return new Promise(function (res, rej) {
        var t = d.transaction('kv', 'readwrite');
        t.objectStore('kv').put(v, k);
        t.oncomplete = function () { res(); };
        t.onerror = function () { rej(t.error); };
      });
    });
  }
  /** Im Browser speichern; mit Termine-Änderung (withTermine) zusätzlich die Termindatei im verbundenen Ordner schreiben. */
  function saveAll(withTermine) {
    var p = Promise.all([kvPut('records', st.records), kvPut('teams', st.teams), kvPut('upcoming', st.upcoming), kvPut('judges', st.judges)]);
    return withTermine ? p.then(writeTermine) : p;
  }

  /** Termine (mit Beginn, Ort, kampflos, Einteilung) und Kampfrichter als eine Datei. */
  function termineData() {
    return { format: UP_FORMAT, version: 2, exportedAt: new Date().toISOString(), upcoming: st.upcoming, judges: st.judges };
  }
  function pref(k, v) {
    try { if (v === undefined) return localStorage.getItem('wtb-bericht-' + k); localStorage.setItem('wtb-bericht-' + k, v); } catch (e) { return null; }
    return null;
  }

  // ---------- Hilfen ----------

  function $(id) { return document.getElementById(id); }
  function yearOf(date) { var y = /^(\d{4})-/.exec(date || ''); return y ? parseInt(y[1], 10) : null; }
  function leagueOf(key) { return R.leagues.filter(function (l) { return l.key === key; })[0] || R.leagues[0]; }
  function classic(league) { return leagueOf(league).model === 'classic'; }
  function stamp(m) { return m.updatedAt || m.createdAt || ''; }
  function sameFixture(a, b) { return a.league === b.league && a.date === b.date && a.homeTeamId === b.homeTeamId && a.guestTeamId === b.guestTeamId; }
  /** Begegnung einer Zeile: eingelesener Wettkampf oder Termin. */
  function fixOf(x) { return x.m || x.up; }
  function today() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function msg(html, err) { $('rp-msg').innerHTML = html ? '<span class="' + (err ? 'err' : '') + '">' + html + '</span>' : ''; }

  /** Namen aus Gesamtsicherungen und Einzelsicherungen bekanntmachen (Einzelsicherungen enthalten nur die Namen). */
  function syncTeams() {
    var names = {};
    st.records.forEach(function (r) {
      if (r.names) { names[r.match.homeTeamId] = r.names.home; names[r.match.guestTeamId] = r.names.guest; }
    });
    R.setTeams(st.teams, names);
  }

  // ---------- Liga und Saison der eingelesenen Daten anzeigen ----------

  /** Einträge ({ league, date }) nach Liga und Saison gruppieren, die größte Gruppe zuerst. */
  function groupsOf(items) {
    var g = {};
    items.forEach(function (x) {
      var y = yearOf(x && x.date);
      if (!y || !x.league) return;
      var k = x.league + '|' + y;
      g[k] = g[k] || { league: x.league, year: y, n: 0 };
      g[k].n++;
    });
    return Object.keys(g).map(function (k) { return g[k]; })
      .sort(function (a, b) { return b.n - a.n || b.year - a.year || a.league.localeCompare(b.league); });
  }
  function groupLabel(g) { return esc(leagueOf(g.league).short) + ' ' + g.year; }
  function sameGroup(a, b) { return !!a && !!b && a.league === b.league && a.year === b.year; }
  /** Liga und Saison des Eintrags mit dem spätesten Datum. */
  function newestGroup(items) {
    var x = items.filter(function (i) { return i && i.league && yearOf(i.date); })
      .reduce(function (a, b) { return !a || b.date > a.date ? b : a; }, null);
    return x ? { league: x.league, year: yearOf(x.date) } : null;
  }
  /** Liga und Saison des nächsten Termins (ab heute), sonst des letzten. */
  function nextTerminGroup(ups) {
    var t = today(), list = ups.filter(function (u) { return u && u.league && yearOf(u.date); })
      .sort(function (a, b) { return a.date.localeCompare(b.date); });
    var u = list.filter(function (x) { return x.date >= t; })[0] || list[list.length - 1];
    return u ? { league: u.league, year: yearOf(u.date) } : null;
  }
  function showGroup(g) {
    if (!g) return false;
    var changed = g.league !== st.league || g.year !== st.year;
    st.league = g.league; st.year = g.year;
    pref('liga', st.league); pref('jahr', String(st.year));
    return changed;
  }
  /** „Oberliga 2026“ bzw. „3 für Oberliga 2026 (angezeigt), 1 für Landesliga 2026“. */
  function whereText(items, shown) {
    var gs = groupsOf(items);
    if (!gs.length) return '';
    if (gs.length === 1) return groupLabel(gs[0]);
    gs.sort(function (a, b) { return (sameGroup(b, shown) ? 1 : 0) - (sameGroup(a, shown) ? 1 : 0); });
    return gs.map(function (g) { return g.n + ' für ' + groupLabel(g) + (sameGroup(g, shown) ? ' (angezeigt)' : ''); }).join(', ');
  }
  function recordItems() { return st.records.map(function (r) { return { league: r.match.league || R.leagues[0].key, date: r.match.date }; }); }
  /**
   * Zeigt der gewählte Bereich für Liga und Saison nichts (z. B. nach dem Jahreswechsel), auf die passende Saison springen:
   * im Ligabericht die des neuesten Wettkampfs, im Einsatzplan die des nächsten Termins – zuerst in der gewählten Liga.
   * Eine gewählte Liga und Saison mit Daten bleibt, wie sie ist.
   */
  function ensureVisible() {
    var here = function (x) { return (x.league || R.leagues[0].key) === st.league && yearOf(x.date) === st.year; };
    var recs = recordItems(), ups = st.upcoming;
    if (st.mode === 'kr') {
      if (ups.some(here) || st.judges.some(function (j) { return j.league === st.league && j.year === st.year; })) return false;
      var mine = ups.filter(function (u) { return u.league === st.league; });
      return showGroup(nextTerminGroup(mine.length ? mine : ups));
    }
    if (recs.some(here) || ups.some(here)) return false;
    var own = recs.filter(function (r) { return r.league === st.league; });
    var ownUp = ups.filter(function (u) { return u.league === st.league; });
    return showGroup(newestGroup(own) || nextTerminGroup(ownUp) || newestGroup(recs) || nextTerminGroup(ups));
  }

  // ---------- Einlesen ----------

  /** Einen Wettkampf aufnehmen; doppelte (gleiche Kennung oder gleiche Begegnung am selben Tag): der neueste Stand zählt. */
  function addMatch(m, names, file, counts) {
    if (!m || !m.id || !m.apparatus || !m.homeTeamId || !m.guestTeamId) { counts.bad++; return; }
    m = R.prepare(JSON.parse(JSON.stringify(m)));
    if (counts.seen) counts.seen.push({ league: m.league || R.leagues[0].key, date: m.date });
    var rec = { match: m, names: names || null, file: file, importedAt: new Date().toISOString() };
    var dup = st.records.filter(function (r) { return r.match.id === m.id || sameFixture(r.match, m); });
    if (dup.length) {
      var newest = dup.reduce(function (a, b) { return stamp(a.match) >= stamp(b.match) ? a : b; });
      if (stamp(newest.match) > stamp(m)) { counts.older++; return; }
      st.records = st.records.filter(function (r) { return dup.indexOf(r) < 0; });
      counts.updated++;
    } else counts.added++;
    st.records.push(rec);
  }

  function readFiles(files) {
    var counts = { added: 0, updated: 0, older: 0, bad: 0, seen: [] }, errors = [];
    var list = Array.prototype.slice.call(files || []);
    if (!list.length) return;
    if (st.dir && st.dirOk) return copyIntoDir(list);
    return list.reduce(function (p, f) {
      return p.then(function () {
        return f.text().then(function (text) {
          var obj;
          try { obj = JSON.parse(text); } catch (e) { throw new Error('kein gültiges JSON'); }
          if (SB && SB.isEncrypted(obj)) {
            var pw = window.prompt('„' + f.name + '“ ist verschlüsselt. Bitte Passwort eingeben:');
            if (!pw) throw new Error('verschlüsselt, kein Passwort');
            return SB.decryptJSON(obj, pw);
          }
          return obj;
        }).then(function (data) {
          if (data && data.format === MATCH_FORMAT) { addMatch(data.match, data.teams, f.name, counts); return; }
          if (data && data.format === BACKUP_FORMAT && Array.isArray(data.matches)) {
            (data.teams || []).forEach(function (t) {
              if (!t || !t.id) return;
              st.teams = st.teams.filter(function (x) { return x.id !== t.id; }).concat([t]);
            });
            data.matches.forEach(function (m) { addMatch(m, null, f.name, counts); });
            return;
          }
          throw new Error('keine Sicherungsdatei der WTB-Liga');
        }).catch(function (e) { errors.push(esc(f.name) + ': ' + esc(e.message)); });
      });
    }, Promise.resolve()).then(function () {
      syncTeams();
      return saveAll();
    }).then(function () {
      var parts = [];
      if (counts.added) parts.push(counts.added + ' neu');
      if (counts.updated) parts.push(counts.updated + ' aktualisiert');
      if (counts.older) parts.push(counts.older + ' älter als der vorhandene Stand – nicht übernommen');
      if (counts.bad) parts.push(counts.bad + ' ungültig');
      // Liga und Saison der eingelesenen Wettkämpfe gleich anzeigen (bei mehreren die des neuesten)
      var shown = newestGroup(counts.seen), where = whereText(counts.seen, shown);
      showGroup(shown);
      msg((parts.length ? 'Eingelesen: ' + parts.join(', ') + (where ? ' – ' + where : '') + '.' : '') + (errors.length ? '<br>Nicht eingelesen: ' + errors.join('; ') : ''), errors.length && !parts.length);
      renderAll();
    });
  }

  // ---------- Ordner (Chrome/Edge): Wettkampfdateien selbst einlesen, Termine darin speichern ----------

  function fileText(h) { return h.getFile().then(function (f) { return f.text(); }); }

  /** Alle .json-Dateien im Ordner und in Unterordnern (zwei Ebenen) – z. B. „Oberliga 2026/…“. */
  function listJson(dir, prefix, depth) {
    var out = [], it = dir.values();
    function next() {
      return it.next().then(function (r) {
        if (r.done) return out;
        var e = r.value;
        if (e.kind === 'file' && /\.json$/i.test(e.name)) out.push({ name: e.name, path: prefix + e.name, handle: e });
        if (e.kind === 'directory' && depth < 2) return listJson(e, prefix + e.name + '/', depth + 1).then(function (sub) { out = out.concat(sub); return next(); });
        return next();
      });
    }
    return next();
  }

  /**
   * Den verbundenen Ordner einlesen: Die Wettkämpfe sind genau die Dateien darin; die Termindatei gilt für Termine und
   * Kampfrichter. jump: 'newest' (Ordner gewählt) = auf die Saison des neuesten Wettkampfs springen; eine Liste
   * ({ league, date }, hineinkopierte Dateien) = auf deren Saison springen; sonst nur, wenn die Auswahl leer ist.
   */
  function readDir(jump) {
    var counts = { added: 0, updated: 0, older: 0, bad: 0 }, errors = [], termine = null;
    return listJson(st.dir, '', 0).then(function (files) {
      st.records = [];
      return files.reduce(function (p, f) {
        return p.then(function () {
          return fileText(f.handle).then(function (text) {
            var data = JSON.parse(text);
            if (f.path === TERMINE_FILE) { termine = data; return; }
            if (data && data.format === MATCH_FORMAT) { addMatch(data.match, data.teams, f.path, counts); return; }
            if (data && data.format === BACKUP_FORMAT && Array.isArray(data.matches)) {
              (data.teams || []).forEach(function (t) { if (t && t.id) st.teams = st.teams.filter(function (x) { return x.id !== t.id; }).concat([t]); });
              data.matches.forEach(function (m) { addMatch(m, null, f.path, counts); });
              return;
            }
            if (SB && SB.isEncrypted(data)) errors.push(esc(f.path) + ': verschlüsselt – bitte unverschlüsselt sichern');
          }).catch(function (e) { errors.push(esc(f.path) + ': ' + esc(e.message)); });
        });
      }, Promise.resolve());
    }).then(function () {
      if (termine && termine.format === UP_FORMAT) { st.upcoming = termine.upcoming || []; st.judges = termine.judges || []; }
      syncTeams();
      // Noch keine Termindatei im Ordner: die bisherigen Termine und Kampfrichter dorthin übernehmen
      return saveAll(!termine);
    }).then(function () {
      var n = st.records.length;
      if (jump === 'newest') showGroup(newestGroup(recordItems()) || nextTerminGroup(st.upcoming));
      else if (Array.isArray(jump) && jump.length) showGroup(newestGroup(jump));
      else ensureVisible();
      msg('Ordner „' + esc(st.dir.name) + '“: ' + n + (n === 1 ? ' Wettkampf' : ' Wettkämpfe') + ' eingelesen' +
        (counts.older ? ' (' + counts.older + ' ältere Fassung' + (counts.older === 1 ? '' : 'en') + ' übergangen)' : '') + '.' +
        (errors.length ? '<br>Nicht eingelesen: ' + errors.join('; ') : ''), errors.length && !n);
      renderAll();
    });
  }

  function writeTermine() {
    if (!st.dir || !st.dirOk) return Promise.resolve();
    return st.dir.getFileHandle(TERMINE_FILE, { create: true }).then(function (h) { return h.createWritable(); })
      .then(function (w) { return w.write(JSON.stringify(termineData(), null, 2)).then(function () { return w.close(); }); })
      .catch(function (e) { msg('Termine konnten nicht im Ordner gespeichert werden: ' + esc(e.message), true); });
  }

  /** „Dateien wählen“ bzw. Hineinziehen im Ordnermodus: Dateien in den Ordner kopieren (gleicher Inhalt nur einmal), dann einlesen. */
  function copyIntoDir(list) {
    var seen = [];
    return list.reduce(function (p, f) {
      return p.then(function () {
        return f.text().then(function (text) {
          try {
            var d = JSON.parse(text);
            (d && d.format === MATCH_FORMAT ? [d.match] : d && d.format === BACKUP_FORMAT && Array.isArray(d.matches) ? d.matches : [])
              .forEach(function (m) { if (m) seen.push({ league: m.league || R.leagues[0].key, date: m.date }); });
          } catch (e) { /* ungültige Datei: wird beim Einlesen gemeldet */ }
          var tryName = function (k) {
            var name = k ? f.name.replace(/(\.json)?$/i, ' (' + (k + 1) + ').json') : f.name;
            return st.dir.getFileHandle(name).then(function (h) {
              return fileText(h).then(function (old) { return old === text ? null : tryName(k + 1); });
            }, function () { return name; });
          };
          return tryName(0).then(function (name) {
            if (!name) return;
            return st.dir.getFileHandle(name, { create: true }).then(function (h) { return h.createWritable(); })
              .then(function (w) { return w.write(text).then(function () { return w.close(); }); });
          });
        });
      });
    }, Promise.resolve()).then(function () { return readDir(seen); }).catch(function (e) { msg('Dateien konnten nicht in den Ordner kopiert werden: ' + esc(e.message), true); });
  }

  function connectDir(h) {
    st.dir = h; st.dirOk = true;
    // Den Ordner für den nächsten Besuch merken (Chrome/Edge speichern den Zugriff im Browser)
    return kvPut('dir', h).catch(function () {}).then(function () { return readDir('newest'); });
  }

  function pickDir() {
    window.showDirectoryPicker({ id: 'wtb-ligabericht', mode: 'readwrite' }).then(connectDir)
      .catch(function (e) { if (!e || e.name !== 'AbortError') msg('Ordner nicht verbunden: ' + esc(e && e.message), true); });
  }

  function reconnectDir() {
    st.dir.requestPermission({ mode: 'readwrite' }).then(function (perm) {
      if (perm !== 'granted') { msg('Ohne Erlaubnis kann der Bericht den Ordner nicht lesen.', true); return; }
      st.dirOk = true;
      return readDir('newest');
    });
  }

  function disconnectDir() {
    st.dir = null; st.dirOk = false;
    kvPut('dir', null).catch(function () {});
    msg('Ordner getrennt – der Bericht arbeitet wieder mit dem Browserspeicher (zuletzt eingelesener Stand).');
    renderAll();
  }

  function renderFolder() {
    var box = $('rp-folder');
    if (!box) return;
    if (!FS_OK) { box.innerHTML = '<p class="muted small">Mit einem Ordner arbeiten (Dateien darin selbst einlesen) geht nur in Chrome und Edge am PC bzw. Mac.</p>'; return; }
    if (!st.dir) {
      box.innerHTML = '<div class="rp-row"><button class="btn" type="button" data-rp-dir="pick">Ordner wählen …</button>' +
        '<span class="muted small">Alle Wettkampfdateien in einen Ordner legen (z. B. in OneDrive): Der Bericht liest ihn beim Öffnen selbst ein und speichert Termine und Kampfrichter darin.</span></div>';
      return;
    }
    box.innerHTML = st.dirOk
      ? '<div class="rp-row"><span class="rp-dir">Ordner „<b>' + esc(st.dir.name) + '</b>“ verbunden</span>' +
        '<button class="btn small" type="button" data-rp-dir="reload">Neu einlesen</button><button class="btn small" type="button" data-rp-dir="pick">Anderer Ordner …</button>' +
        '<button class="btn small ghost" type="button" data-rp-dir="off">Trennen</button></div>' +
        '<p class="muted small">Neue Dateien in den Ordner legen und „Neu einlesen“ (oder hier hineinziehen – sie werden in den Ordner kopiert). Zum Entfernen eines Wettkampfs die Datei aus dem Ordner verschieben; der Bericht löscht keine Dateien.</p>'
      : '<div class="rp-row"><button class="btn primary" type="button" data-rp-dir="again">Ordner „' + esc(st.dir.name) + '“ wieder verbinden</button>' +
        '<button class="btn small ghost" type="button" data-rp-dir="off">Trennen</button>' +
        '<span class="muted small">Nach einem Neustart fragt der Browser einmal, ob der Bericht wieder auf den Ordner zugreifen darf.</span></div>';
  }

  // ---------- Saison: Wettkämpfe, Tabelle ----------

  function seasonRecords() {
    return st.records.filter(function (r) { return (r.match.league || R.leagues[0].key) === st.league && yearOf(r.match.date) === st.year; })
      .sort(function (a, b) { return (a.match.date || '').localeCompare(b.match.date || '') || R.teamName(a.match.homeTeamId).localeCompare(R.teamName(b.match.homeTeamId)); });
  }

  function seasonUpcoming(played) {
    return st.upcoming.filter(function (u) {
      return u.league === st.league && yearOf(u.date) === st.year && !played.some(function (r) { return sameFixture(r.match, u); });
    });
  }

  /** Alle Zeilen der Wettkampfliste (gewertete, offene, kommende) nach Datum; gewertete und offene bekommen eine Seitenzahl. */
  /**
   * Kampflos (Termin mit „Heim/Gast nicht angetreten“): Die angetretene Mannschaft gewinnt mit 12:0 Gerätepunkten und
   * 2:0 Wettkampfpunkten (beide Ligen); Scorepunkte bzw. Gesamtpunkte spielen keine Rolle, ein Protokoll gibt es nicht.
   */
  var FF_APP = 12, FF_MATCH = 2;
  var FF_KINDS = [['', 'Termin'], ['home', 'Heim nicht angetreten'], ['guest', 'Gast nicht angetreten']];
  function forfeitResult(u) {
    var win = u.forfeit === 'home' ? 'guest' : 'home';
    var r = { complete: true, winner: win, homeApp: 0, guestApp: 0, homeMatch: 0, guestMatch: 0, homeSum: 0, guestSum: 0, homePoints: 0, guestPoints: 0 };
    r[win + 'App'] = FF_APP; r[win + 'Match'] = FF_MATCH;
    return r;
  }

  function seasonRows() {
    var played = seasonRecords();
    var rows = played.map(function (r) { return { rec: r, m: r.match, res: S.matchResult(r.match), date: r.match.date }; });
    rows.forEach(function (x, i) { x.page = i + 2; });
    seasonUpcoming(played).forEach(function (u) { rows.push(u.forfeit ? { up: u, ff: true, res: forfeitResult(u), date: u.date } : { up: u, date: u.date }); });
    rows.sort(function (a, b) {
      var ah = a.m ? a.m.homeTeamId : a.up.homeTeamId, bh = b.m ? b.m.homeTeamId : b.up.homeTeamId;
      return (a.date || '').localeCompare(b.date || '') || R.teamName(ah).localeCompare(R.teamName(bh));
    });
    // Protokolle in der Reihenfolge der Liste (nach Datum)
    var p = 2;
    rows.forEach(function (x) { if (x.m) x.page = p++; });
    return rows;
  }

  /** Zählt für die Tabelle: abgeschlossener Wettkampf oder kampflos. */
  function isFinal(x) { return !!x.ff || !!(x.m && x.m.status === 'final' && x.res.complete); }

  /**
   * Tabelle: Wettkampfpunkte (gewonnene), dann Differenz der Gerätepunkte, dann direkter Vergleich (nur Wettkämpfe der
   * Gleichplatzierten untereinander; steht er aus oder ist er unentschieden: gleicher Platz mit Hinweis).
   */
  function standings(rows) {
    var finals = rows.filter(isFinal);
    var ids = R.leagueTeams(st.league).map(function (t) { return t.id; });
    finals.forEach(function (x) { [fixOf(x).homeTeamId, fixOf(x).guestTeamId].forEach(function (id) { if (ids.indexOf(id) < 0) ids.push(id); }); });
    var t = {};
    ids.forEach(function (id) { t[id] = { id: id, name: R.teamName(id), n: 0, w: 0, d: 0, l: 0, gpA: 0, gpB: 0, wp: 0, sum: 0 }; });
    finals.forEach(function (x) {
      var r = x.res;
      [['home', fixOf(x).homeTeamId, 'guest'], ['guest', fixOf(x).guestTeamId, 'home']].forEach(function (s) {
        var e = t[s[1]];
        e.n++;
        e.gpA += r[s[0] + 'App']; e.gpB += r[s[2] + 'App'];
        e.wp += r[s[0] + 'Match'];
        e.sum += r[s[0] + 'Sum'];
        if (r.winner === s[0]) e.w++; else if (r.winner === 'draw') e.d++; else e.l++;
      });
    });
    var list = ids.map(function (id) { return t[id]; });
    list.forEach(function (e) { e.diff = e.gpA - e.gpB; });
    list.sort(function (a, b) { return b.wp - a.wp || b.diff - a.diff || a.name.localeCompare(b.name); });
    // Gruppen mit gleichen Wettkampfpunkten und gleicher Differenz: direkter Vergleich
    var out = [], notes = [], i = 0;
    while (i < list.length) {
      var j = i;
      while (j + 1 < list.length && list[j + 1].wp === list[i].wp && list[j + 1].diff === list[i].diff) j++;
      var grp = list.slice(i, j + 1);
      if (grp.length === 1) { out.push([grp]); i = j + 1; continue; }
      direct(grp, finals).forEach(function (g) { out.push(g); });
      i = j + 1;
    }
    var place = 1, rowsOut = [];
    out.forEach(function (g) {
      g[0].forEach(function (e) { e.place = place; rowsOut.push(e); });
      if (g[1]) notes.push('Platz ' + place + ' geteilt (' + g[0].map(function (e) { return e.name; }).join(', ') + '): ' + g[1] + '.');
      place += g[0].length;
    });
    return { rows: rowsOut, notes: notes };
  }

  /**
   * Direkter Vergleich einer Gruppe: Wettkampfpunkte nur aus den Wettkämpfen der Gruppe untereinander. Bleiben danach
   * einige gleich, entscheidet erneut der Vergleich nur unter diesen. Liefert [[Mannschaften, Hinweis bei gleichem Platz]].
   */
  function direct(grp, finals) {
    if (grp.length === 1) return [[grp, null]];
    var gids = grp.map(function (e) { return e.id; });
    var mutual = finals.filter(function (x) { return gids.indexOf(fixOf(x).homeTeamId) >= 0 && gids.indexOf(fixOf(x).guestTeamId) >= 0; });
    var mw = {};
    gids.forEach(function (id) { mw[id] = 0; });
    mutual.forEach(function (x) { mw[fixOf(x).homeTeamId] += x.res.homeMatch; mw[fixOf(x).guestTeamId] += x.res.guestMatch; });
    grp = grp.slice().sort(function (a, b) { return mw[b.id] - mw[a.id] || a.name.localeCompare(b.name); });
    var parts = [], k = 0;
    while (k < grp.length) {
      var l = k;
      while (l + 1 < grp.length && mw[grp[l + 1].id] === mw[grp[k].id]) l++;
      parts.push(grp.slice(k, l + 1));
      k = l + 1;
    }
    if (parts.length === 1) return [[grp, tieNote(grp, mutual)]];
    var res = [];
    parts.forEach(function (p) { direct(p, finals).forEach(function (g) { res.push(g); }); });
    return res;
  }

  function tieNote(sub, mutual) {
    if (sub.every(function (e) { return e.n === 0; })) return 'noch ohne Wettkampf';
    var ids = sub.map(function (e) { return e.id; });
    var among = mutual.filter(function (x) { return ids.indexOf(fixOf(x).homeTeamId) >= 0 && ids.indexOf(fixOf(x).guestTeamId) >= 0; });
    return 'gleiche Wettkampfpunkte und Gerätepunkte, direkter Vergleich ' + (among.length ? 'unentschieden' : 'steht noch aus');
  }

  // ---------- Seiten ----------

  /** a:b mit Doppelpunkten untereinander: Breiten je Spalte (w = [Zeichen links, Zeichen rechts]). */
  function ab(a, b, w) {
    return '<span class="ab"><span class="a" style="width:' + w[0] + 'ch">' + a + '</span><span class="s">:</span><span class="z" style="width:' + w[1] + 'ch">' + b + '</span></span>';
  }
  function widths(pairs) {
    var w = [1, 1];
    pairs.forEach(function (p) { if (!p) return; w[0] = Math.max(w[0], String(p[0]).length); w[1] = Math.max(w[1], String(p[1]).length); });
    return w;
  }
  function signed(n) { return n > 0 ? '+' + n : n < 0 ? '−' + (-n) : '0'; }

  function overviewHtml(rows) {
    var ll = classic(st.league), lg = leagueOf(st.league);
    var played = rows.filter(function (x) { return x.m; }), finals = rows.filter(isFinal);
    var res = function (x) { return x.m ? (ll ? [R.fmt(x.res.homeSum), R.fmt(x.res.guestSum)] : [x.res.homePoints, x.res.guestPoints]) : null; };
    var gp = function (x) { return x.m || x.ff ? [x.res.homeApp, x.res.guestApp] : null; };
    var wp = function (x) { return isFinal(x) ? [x.res.homeMatch, x.res.guestMatch] : null; };
    var wR = widths(rows.map(res)), wG = widths(rows.map(gp)), wW = widths(rows.map(wp));
    var hasOpen = played.some(function (x) { return !isFinal(x); }), hasFf = rows.some(function (x) { return x.ff; });
    // Stand = Tag des letzten stattgefundenen Wettkampfs (eingelesen, auch offen, oder kampflos); reine Termine zählen nicht
    var last = rows.filter(function (x) { return x.m || x.ff; }).map(function (x) { return x.date || ''; }).sort().pop();

    var games = rows.map(function (x) {
      var m = x.m || x.up, fin = isFinal(x);
      var hn = esc(R.teamName(m.homeTeamId)).replace(/\//g, '/<wbr>'), gn = esc(R.teamName(m.guestTeamId)).replace(/\//g, '/<wbr>');
      var cells = '';
      if (x.m) {
        var r = res(x), g = gp(x), w = wp(x);
        cells = '<td class="num b">' + ab(r[0], r[1], wR) + '</td><td class="num">' + ab(g[0], g[1], wG) + '</td>' +
          '<td class="num">' + (w ? ab(w[0], w[1], wW) : 'offen') + '</td><td class="pg"><a href="#p' + x.page + '">' + x.page + '</a></td>';
      } else if (x.ff) {
        var fg = gp(x), fw = wp(x);
        cells = '<td class="num">kampflos</td><td class="num">' + ab(fg[0], fg[1], wG) + '</td><td class="num">' + ab(fw[0], fw[1], wW) + '</td><td class="pg"></td>';
      } else cells = '<td></td><td></td><td></td><td></td>';
      return '<tr class="' + (x.m ? (fin ? '' : 'open') : x.ff ? 'ff' : 'todo') + '"><td>' + esc(R.fmtDate(m.date)) + '</td>' +
        '<td class="tn' + (fin && x.res.winner === 'home' ? ' win' : '') + '">' + hn + '</td>' +
        '<td class="tn' + (fin && x.res.winner === 'guest' ? ' win' : '') + '">' + gn + '</td>' + cells + '</tr>';
    }).join('');

    var tb = standings(rows);
    var wT = widths(tb.rows.map(function (e) { return [e.gpA, e.gpB]; }));
    var table = tb.rows.map(function (e) {
      return '<tr><td>' + e.place + '.</td><td class="b">' + esc(e.name) + '</td><td class="c">' + e.n + '</td><td class="c">' + e.w + '</td><td class="c">' + e.d + '</td><td class="c">' + e.l + '</td>' +
        '<td class="num">' + ab(e.gpA, e.gpB, wT) + '</td><td class="num">' + signed(e.diff) + '</td>' +
        (ll ? '<td class="num">' + R.fmt(e.sum) + '</td>' : '') + '<td class="num b">' + e.wp + '</td></tr>';
    }).join('');

    return '<div class="print-page rp-page"><section class="print-sheet rp-ov" id="uebersicht">' +
      '<div class="ps-head"><div class="ps-title">' + R.printLogo + '<div class="ps-titletext"><div class="ps-league">' + esc(lg.short + ' ' + st.year) + '</div>' +
      '<div class="ps-doc">Saisonübersicht</div></div></div>' +
      '<div class="ps-meta"><strong>' + (last ? 'Stand ' + esc(R.fmtDate(last)) : 'noch kein Wettkampf') + '</strong><br><span class="sub">' + finals.length + ' von ' + rows.length + ' Wettkämpfen gewertet</span></div></div>' +
      '<div class="rb-body"><div class="rb-sec"><div class="rb-h">Wettkämpfe<span>Seite = Protokoll im Anhang (anklickbar)</span></div>' +
      '<table class="rb"><thead><tr><th>Datum</th><th>Heim</th><th>Gast</th><th class="num">' + (ll ? 'Punkte' : 'Scorepunkte') + '</th><th class="num">Gerätepunkte</th><th class="num">Wettkampfpunkte</th><th class="num">Seite</th></tr></thead>' +
      '<tbody>' + (games || '<tr><td colspan="7" class="muted">Noch keine Wettkämpfe eingelesen oder eingetragen.</td></tr>') + '</tbody></table>' +
      (hasOpen || hasFf ? '<p class="rb-note">' + [hasOpen ? 'offen = Wettkampf noch nicht abgeschlossen; er zählt noch nicht für die Tabelle.' : '',
        hasFf ? 'kampflos = Gegner nicht angetreten (Gerätepunkte ' + FF_APP + ':0, Wettkampfpunkte ' + FF_MATCH + ':0).' : ''].filter(Boolean).join(' ') + '</p>' : '') + '</div>' +
      '<div class="rb-sec"><div class="rb-h">Tabelle</div>' +
      '<table class="rb"><thead><tr><th>Pl.</th><th>Mannschaft</th><th class="c">Wettk.</th><th class="c">S</th><th class="c">U</th><th class="c">N</th><th class="num">Gerätepunkte</th><th class="num">Diff.</th>' +
      (ll ? '<th class="num">Gesamtpunkte</th>' : '') + '<th class="num">Wettkampfpunkte</th></tr></thead><tbody>' + table + '</tbody></table>' +
      '<p class="rb-note">Reihenfolge: Wettkampfpunkte (gewonnene Punkte), dann Differenz der Gerätepunkte, dann direkter Vergleich.' +
      (ll ? ' Gesamtpunkte ohne Bedeutung für die Platzierung.' : '') + (tb.notes.length ? ' ' + esc(tb.notes.join(' ')) : '') + '</p></div></div>' +
      '</section></div>';
  }

  /** Protokoll aus der App; Knöpfe weg, eigene Seitenkennung und oben der Rücksprung zur Übersicht. */
  function protocolPage(x) {
    var html = R.protocolHtml(x.m);
    var box = document.createElement('div');
    box.innerHTML = html;
    var acts = box.querySelector('.print-actions');
    if (acts) acts.remove();
    var sheet = box.querySelector('.print-sheet');
    sheet.id = 'p' + x.page;
    sheet.insertAdjacentHTML('afterbegin', '<div class="rp-back"><a href="#uebersicht">↑ Saisonübersicht</a> · Seite ' + x.page + '</div>');
    var page = box.querySelector('.print-page');
    page.classList.add('rp-page');
    return page.outerHTML;
  }

  /** Übersicht füllt die Seite: Zeilen etwas höher, solange Platz ist; passt sie nicht, wird sie kleiner. */
  function fitOverview(sheet) {
    var probe = document.createElement('div');
    probe.style.cssText = 'position:absolute;visibility:hidden;height:100mm';
    document.body.appendChild(probe);
    var mm = probe.offsetHeight / 100;
    probe.remove();
    var maxH = 277 * mm, tds = sheet.querySelectorAll('table.rb td');
    sheet.style.zoom = ''; sheet.style.width = ''; sheet.style.height = 'auto';
    var setPad = function (p) { tds.forEach(function (td) { td.style.paddingTop = td.style.paddingBottom = p + 'mm'; }); };
    setPad(0.9);
    if (sheet.scrollHeight > maxH) {
      var z = maxH / sheet.scrollHeight * 0.99;
      sheet.style.zoom = z;
      sheet.style.width = (190 / z) + 'mm';
      sheet.style.height = (277 / z) + 'mm';
      return;
    }
    for (var p = 1.0; p <= 2.2; p += 0.1) {
      setPad(p);
      if (sheet.scrollHeight > maxH * 0.9) { setPad(p - 0.1); break; }
    }
    sheet.style.height = '';
  }

  function renderPages() {
    if (st.mode === 'kr') {
      $('rp-pages').innerHTML = planHtml();
      var plan = $('rp-pages').querySelector('.print-sheet');
      if (plan) R.fitSheet(plan);
      return;
    }
    var rows = seasonRows();
    var html = overviewHtml(rows) + rows.filter(function (x) { return x.m; }).map(protocolPage).join('');
    var box = $('rp-pages');
    box.innerHTML = html;
    var ov = box.querySelector('.rp-ov');
    if (ov) fitOverview(ov);
    box.querySelectorAll('.print-sheet:not(.rp-ov)').forEach(function (s) { R.fitSheet(s); });
  }

  // ---------- Kampfrichter-Einsatzplan ----------
  // Ein Pool je Liga und Saison (Kalenderjahr): { id, league, year, name, wanted, note, avail: { 'JJJJ-MM-TT': true } }.
  // Die Einteilung steht am Termin: u.e1 (Oberkampfrichter), u.e2 (Kampfrichter, darf leer bleiben). Leer = noch offen
  // (im PDF leer, kann sich noch ändern); NOBODY = bewusst niemand (z. B. E2 hat gefehlt) – im PDF ein Strich.
  var NOBODY = 'none';

  function byName(a, b) { return a.name.localeCompare(b.name); }
  function poolJudges() { return st.judges.filter(function (j) { return j.year === st.year && j.league === st.league; }).sort(byName); }
  function judgeById(id) { return id ? st.judges.filter(function (j) { return j.id === id; })[0] : null; }
  /** Termine der gewählten Liga und Saison. */
  function poolUpcoming() {
    return st.upcoming.filter(function (u) { return u.league === st.league && yearOf(u.date) === st.year; })
      .sort(function (a, b) { return a.date.localeCompare(b.date) || (a.time || '').localeCompare(b.time || ''); });
  }
  /** Einsätze eines Kampfrichters in Liga und Saison (kampflose zählen nicht). */
  function judgeJobs(id) {
    var out = [];
    poolUpcoming().forEach(function (u) { if (u.forfeit) return; if (u.e1 === id) out.push({ u: u, role: 'E1' }); if (u.e2 === id) out.push({ u: u, role: 'E2' }); });
    return out;
  }
  function available(j, date) { return !!(j && j.avail && j.avail[date]); }
  function newId(p) { return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

  /** Hinweise zu einem Wettkampf: E1 fehlt, nicht verfügbar, zweimal am Tag, mehr Einsätze als gewünscht. */
  function matchHints(u) {
    if (u.forfeit) return [];
    var h = [];
    if (!u.e1) h.push('E1 fehlt');
    ['e1', 'e2'].forEach(function (r) {
      var j = judgeById(u[r]);
      if (!j) return;
      if (!available(j, u.date)) h.push(j.name + ' an diesem Tag nicht verfügbar');
      var jobs = judgeJobs(j.id);
      if (jobs.filter(function (x) { return x.u.date === u.date; }).length > 1) h.push(j.name + ' an diesem Tag zweimal eingeteilt');
      if (j.wanted != null && jobs.length > j.wanted) h.push(j.name + ': mehr Einsätze als gewünscht (' + jobs.length + ' von ' + j.wanted + ')');
    });
    return h.filter(function (x, i) { return h.indexOf(x) === i; });
  }

  /** Auswahl E1 bzw. E2: oben die an diesem Tag verfügbaren und noch freien, darunter abgesetzt die übrigen. */
  function judgeOptions(u, role) {
    var cur = u[role], free = [], rest = [];
    poolJudges().forEach(function (j) {
      var busy = judgeJobs(j.id).some(function (x) { return x.u.date === u.date && !(x.u === u && x.role.toLowerCase() === role); });
      var why = !available(j, u.date) ? 'nicht verfügbar' : busy ? 'an diesem Tag schon eingeteilt' : '';
      var o = '<option value="' + esc(j.id) + '"' + (j.id === cur ? ' selected' : '') + '>' + esc(j.name) + (why ? ' (' + why + ')' : '') + '</option>';
      (why ? rest : free).push(o);
    });
    return '<option value="">– noch offen –</option>' +
      '<option value="' + NOBODY + '"' + (cur === NOBODY ? ' selected' : '') + '>– niemand (im PDF ein Strich) –</option>' + free.join('') +
      (rest.length ? '<optgroup label="nicht verfügbar / schon eingeteilt">' + rest.join('') + '</optgroup>' : '');
  }

  function renderKr() {
    var lg = leagueOf(st.league), js = poolJudges(), ups = poolUpcoming();
    $('rp-kr-season').textContent = '(' + lg.short + ' ' + st.year + ')';
    $('rp-kr-league').textContent = '(' + lg.short + ' ' + st.year + ')';
    // Namen aus einem anderen Pool übernehmen (Vorjahr derselben Liga oder die andere Liga)
    var other = {};
    st.judges.forEach(function (j) {
      if (j.year === st.year && j.league === st.league) return;
      var k = j.league + '|' + j.year;
      other[k] = other[k] || { league: j.league, year: j.year, n: 0 };
      other[k].n++;
    });
    var pools = Object.keys(other).map(function (k) { return other[k]; })
      .sort(function (a, b) { return b.year - a.year || a.league.localeCompare(b.league); });
    $('rp-kr-copy').innerHTML = pools.length ? '<select id="rp-kr-from" aria-label="Pool">' + pools.map(function (o) {
      return '<option value="' + o.league + '|' + o.year + '">' + esc(leagueOf(o.league).short) + ' ' + o.year + ' (' + o.n + ')</option>'; }).join('') +
      '</select><button class="btn" type="button" data-kr-copy>Namen übernehmen</button>' : '';
    // Wettkampftage der Liga und Saison; Wettkämpfe am selben Tag teilen sich die Spalte
    var days = [];
    ups.forEach(function (u) { if (days.indexOf(u.date) < 0) days.push(u.date); });
    var head = '<tr><th>Kampfrichter</th><th class="num" title="eingeteilt / gewünscht">Einsätze</th>' + days.map(function (d) {
      var on = ups.filter(function (u) { return u.date === d; });
      return '<th class="kr-day" title="' + esc(on.map(function (u) { return R.teamName(u.homeTeamId) + ' – ' + R.teamName(u.guestTeamId) + (u.forfeit ? ' (kampflos)' : ''); }).join('\n')) + '">' +
        esc(R.fmtDate(d).slice(0, 6)) + (on.length > 1 ? '<small>' + on.length + ' Wettkämpfe</small>' : '') + '</th>';
    }).join('') + '<th>Bemerkung</th><th></th></tr>';
    var rows = js.map(function (j) {
      var jobs = judgeJobs(j.id), over = j.wanted != null && jobs.length > j.wanted;
      return '<tr><td class="kr-name"><input type="text" data-kr-rename="' + esc(j.id) + '" value="' + esc(j.name) + '" aria-label="Name" title="Name ändern"></td>' +
        '<td class="num kr-want' + (over ? ' over' : '') + '">' + jobs.length + ' von <input type="number" min="0" max="99" data-kr-want="' + esc(j.id) + '" value="' + (j.wanted == null ? '' : j.wanted) + '" aria-label="gewünschte Anzahl"></td>' +
        days.map(function (d) {
          var job = jobs.filter(function (x) { return x.u.date === d; });
          var av = available(j, d);
          var label = job.length ? job.map(function (x) { return '<b>' + x.role + '</b><small>' + esc(R.teamName(x.u.homeTeamId)) + '</small>'; }).join('') : av ? '✓' : '';
          return '<td class="kr-cell' + (av ? ' av' : '') + (job.length ? ' job' : '') + (job.length > 1 || (job.length && !av) ? ' warn' : '') + '" data-kr-day="' + d + '" data-kr-id="' + esc(j.id) + '"' +
            ' title="' + (job.length ? 'eingeteilt' : av ? 'verfügbar – Klick: nicht verfügbar' : 'Klick: verfügbar') + '">' + label + '</td>';
        }).join('') +
        '<td class="kr-note"><input type="text" data-kr-note="' + esc(j.id) + '" value="' + esc(j.note || '') + '" aria-label="Bemerkung"></td>' +
        '<td class="act"><button class="btn small ghost" type="button" data-kr-del="' + esc(j.id) + '">Entfernen</button></td></tr>';
    }).join('');
    $('rp-kr-table').innerHTML = js.length
      ? '<table class="rp-list rp-kr"><thead>' + head + '</thead><tbody>' + rows + '</tbody></table>' + (days.length ? '' : '<p class="muted small">Für diese Saison sind noch keine Termine eingetragen.</p>')
      : '<p class="muted small">Für ' + esc(lg.short) + ' ' + st.year + ' sind noch keine Kampfrichter angelegt.</p>';
    // Einteilung der gewählten Liga
    var list = ups;
    $('rp-kr-assign').innerHTML = list.length ? '<table class="rp-list rp-assign"><thead><tr><th>Datum</th><th>Beginn</th><th>Begegnung und Ort</th><th>E1 (Oberkampfrichter)</th><th>E2 (Kampfrichter)</th></tr></thead><tbody>' +
      list.map(function (u) {
        var hints = matchHints(u);
        return '<tr><td>' + esc(R.fmtDate(u.date)) + '</td><td>' + esc(u.time || '') + '</td>' +
          '<td>' + esc(R.teamName(u.homeTeamId)) + ' – ' + esc(R.teamName(u.guestTeamId)) + (u.venue ? '<br><span class="muted small">' + esc(u.venue) + '</span>' : '') + '</td>' +
          (u.forfeit ? '<td colspan="2" class="muted">kampflos</td>'
            : '<td><select data-kr-set="e1" data-kr-up="' + esc(u.id) + '" aria-label="E1">' + judgeOptions(u, 'e1') + '</select></td>' +
              '<td><select data-kr-set="e2" data-kr-up="' + esc(u.id) + '" aria-label="E2">' + judgeOptions(u, 'e2') + '</select></td>') + '</tr>' +
          (hints.length ? '<tr class="kr-hints"><td colspan="5">' + hints.map(function (h) { return '<span>⚠ ' + esc(h) + '</span>'; }).join('') + '</td></tr>' : '');
      }).join('') + '</tbody></table>'
      : '<p class="muted small">Für ' + esc(lg.short) + ' ' + st.year + ' sind noch keine Termine eingetragen (Ligabericht → 3. Kommende Wettkämpfe).</p>';
  }

  /** Einsatzplan als Blatt: nur die Einteilung (Einladung an Kampfrichter und Vereine), ohne Bemerkungen und Wünsche. */
  function planHtml() {
    var lg = leagueOf(st.league);
    var list = poolUpcoming();
    // Im PDF: noch offen = leer, bewusst niemand = Strich
    var name = function (id) { if (!id) return ''; if (id === NOBODY) return '–'; var j = judgeById(id); return j ? esc(j.name) : ''; };
    var rows = list.map(function (u) {
      return '<tr><td>' + esc(R.fmtDate(u.date)) + '</td><td>' + esc(u.time || '') + '</td>' +
        '<td class="tn"><span class="kr-fix">' + esc(R.teamName(u.homeTeamId)) + ' – ' + esc(R.teamName(u.guestTeamId)) + '</span>' +
        (u.venue ? '<span class="kr-venue">' + esc(u.venue) + '</span>' : '') + '</td>' +
        (u.forfeit ? '<td colspan="2">kampflos</td>' : '<td class="b">' + name(u.e1) + '</td><td>' + name(u.e2) + '</td>') + '</tr>';
    }).join('');
    return '<div class="print-page rp-page"><section class="print-sheet rp-plan" id="einsatzplan">' +
      '<div class="ps-head"><div class="ps-title">' + R.printLogo + '<div class="ps-titletext"><div class="ps-league">' + esc(lg.short + ' ' + st.year) + '</div>' +
      '<div class="ps-doc">Kampfrichter-Einsatzplan</div></div></div>' +
      '<div class="ps-meta"><strong>Stand ' + esc(R.fmtDate(today())) + '</strong><br><span class="sub">' + list.length + ' Wettkämpfe</span></div></div>' +
      '<div class="rb-sec"><div class="rb-h">Einteilung<span>E1 = Oberkampfrichter</span></div>' +
      '<table class="rb"><thead><tr><th>Datum</th><th>Beginn</th><th>Heim – Gast · Ort</th><th>E1</th><th>E2</th></tr></thead><tbody>' +
      (rows || '<tr><td colspan="5" class="muted">Noch keine Termine eingetragen.</td></tr>') + '</tbody></table></div>' +
      '</section></div>';
  }

  // ---------- Bedienung ----------

  function teamOptions(sel) {
    var teams = R.leagueTeams(st.league).slice().sort(function (a, b) { return a.name.localeCompare(b.name); });
    return '<option value="">– wählen –</option>' + teams.map(function (t) { return '<option value="' + esc(t.id) + '"' + (t.id === sel ? ' selected' : '') + '>' + esc(t.name) + '</option>'; }).join('');
  }

  /**
   * Termindatei einlesen. Danach springt der Bericht auf Liga und Saison der eingelesenen Termine (bei mehreren auf die mit den
   * meisten) und meldet, wie viele neu, aktualisiert oder schon vorhanden waren.
   */
  function loadTermine(f) {
    return f.text().then(function (text) {
      var data = JSON.parse(text);
      if (!data || data.format !== UP_FORMAT || !Array.isArray(data.upcoming)) throw new Error('Keine Termindatei des Ligaberichts.');
      var neu = 0, akt = 0, total = 0, read = [];
      data.upcoming.forEach(function (u) {
        if (!u || !u.date || !u.homeTeamId || !u.guestTeamId || !u.league || !yearOf(u.date)) return;
        if (u.forfeit !== 'home' && u.forfeit !== 'guest') delete u.forfeit;
        total++;
        read.push(u);
        var have = st.upcoming.filter(function (x) { return sameFixture(x, u); })[0];
        if (have) {
          // vorhandener Termin: Art (kampflos), Beginn, Ort und Einteilung aus der Datei übernehmen, wenn sie sich unterscheiden
          var ch = false;
          ['forfeit', 'time', 'venue', 'e1', 'e2'].forEach(function (k) { if ((have[k] || '') !== (u[k] || '')) { if (u[k]) have[k] = u[k]; else delete have[k]; ch = true; } });
          if (ch) akt++;
          return;
        }
        st.upcoming.push(u); neu++;
      });
      // Kampfrichter (ab Version 2 der Termindatei): gleiche Kennung ersetzt, neue kommen dazu
      var k = 0;
      (Array.isArray(data.judges) ? data.judges : []).forEach(function (j) {
        if (!j || !j.id || !j.name || !j.year || !j.league) return;
        st.judges = st.judges.filter(function (x) { return x.id !== j.id; }).concat([j]); k++;
      });
      var list = groupsOf(read);
      showGroup(list[0]);
      msg(termineMsg(read, list, total, neu, akt) + (k ? ' Dazu ' + k + ' Kampfrichter.' : ''));
      return saveAll(true).then(renderAll);
    }).catch(function (err) { msg(esc(err.message), true); });
  }

  function termineMsg(read, groups, total, neu, akt) {
    if (!total) return 'Die Datei enthält keine Termine.';
    var tn = function (n) { return n + (n === 1 ? ' Termin' : ' Termine'); };
    var label = groupLabel;
    var same = total - neu - akt, parts = [];
    if (neu) parts.push(neu + ' neu');
    if (akt) parts.push(akt + ' aktualisiert');
    if (same) parts.push(same + ' schon vorhanden');
    var mixed = parts.length > 1 || akt > 0;
    if (groups.length === 1) {
      var l = label(groups[0]);
      if (!neu && !akt) return (total === 1 ? 'Der Termin für ' + l + ' war' : 'Alle ' + tn(total) + ' für ' + l + ' waren') + ' schon vorhanden.';
      return tn(total) + ' für ' + l + ' eingelesen' + (mixed ? ': ' + parts.join(', ') : '') + '.';
    }
    var where = whereText(read, groups[0]);
    if (!neu && !akt) return 'Alle ' + tn(total) + ' waren schon vorhanden: ' + where + '.';
    return tn(total) + ' eingelesen' + (mixed ? ' (' + parts.join(', ') + ')' : '') + ': ' + where + '.';
  }

  function renderControls() {
    $('rp-league').innerHTML = R.leagues.map(function (l) { return '<option value="' + l.key + '"' + (l.key === st.league ? ' selected' : '') + '>' + esc(l.name) + '</option>'; }).join('');
    var years = {};
    years[new Date().getFullYear()] = 1;
    years[st.year] = 1;
    st.records.forEach(function (r) { if ((r.match.league || R.leagues[0].key) === st.league && yearOf(r.match.date)) years[yearOf(r.match.date)] = 1; });
    st.upcoming.forEach(function (u) { if (u.league === st.league && yearOf(u.date)) years[yearOf(u.date)] = 1; });
    st.judges.forEach(function (j) { if (j.year && j.league === st.league) years[j.year] = 1; });
    $('rp-year').innerHTML = Object.keys(years).sort().reverse().map(function (y) { return '<option value="' + y + '"' + (+y === st.year ? ' selected' : '') + '>' + y + '</option>'; }).join('');
    $('rp-up-home').innerHTML = teamOptions($('rp-up-home').value);
    $('rp-up-guest').innerHTML = teamOptions($('rp-up-guest').value);
  }

  function renderLists() {
    var played = seasonRecords();
    var other = st.records.length - played.length;
    $('rp-played').innerHTML = played.length ? '<table class="rp-list"><thead><tr><th>Datum</th><th>Begegnung</th><th class="num">Ergebnis</th><th>Datei</th><th></th></tr></thead><tbody>' +
      played.map(function (r) {
        var m = r.match, res = S.matchResult(m), ll = classic(m.league);
        var result = ll ? R.fmt(res.homeSum) + ' : ' + R.fmt(res.guestSum) : res.homePoints + ' : ' + res.guestPoints;
        return '<tr><td>' + esc(R.fmtDate(m.date)) + '</td><td>' + esc(R.teamName(m.homeTeamId)) + ' – ' + esc(R.teamName(m.guestTeamId)) +
          (m.status === 'final' ? '' : ' <span class="rp-tag">nicht abgeschlossen – zählt nicht</span>') + '</td>' +
          '<td class="num">' + result + '</td><td class="muted small">' + esc(r.file || '') + '</td>' +
          '<td class="act">' + (st.dir && st.dirOk ? '<span class="muted small" title="Zum Entfernen die Datei aus dem Ordner verschieben">im Ordner</span>'
            : '<button class="btn small ghost" type="button" data-rp-del="' + esc(m.id) + '">Entfernen</button>') + '</td></tr>';
      }).join('') + '</tbody></table>' : '<p class="muted small">Für diese Liga und Saison ist noch kein Wettkampf eingelesen.</p>';
    if (other > 0) $('rp-played').insertAdjacentHTML('beforeend', '<p class="muted small">Dazu ' + (other === 1 ? '1 Wettkampf' : other + ' Wettkämpfe') + ' anderer Ligen oder Saisons (oben auswählen).</p>');
    var up = st.upcoming.filter(function (u) { return u.league === st.league && yearOf(u.date) === st.year; })
      .sort(function (a, b) { return a.date.localeCompare(b.date) || (a.time || '').localeCompare(b.time || ''); });
    $('rp-upcoming').innerHTML = up.length ? '<table class="rp-list rp-up"><thead><tr><th>Datum</th><th>Beginn</th><th>Heim</th><th>Gast</th><th>Ort</th><th>Art</th><th></th></tr></thead><tbody>' +
      up.map(function (u) {
        var done = played.some(function (r) { return sameFixture(r.match, u); });
        return '<tr><td>' + esc(R.fmtDate(u.date)) + '</td>' +
          '<td><input type="time" data-rp-time="' + esc(u.id) + '" value="' + esc(u.time || '') + '" aria-label="Beginn"></td>' +
          '<td>' + esc(R.teamName(u.homeTeamId)) + '</td><td>' + esc(R.teamName(u.guestTeamId)) + '</td>' +
          '<td class="rp-venue"><input type="text" data-rp-venue="' + esc(u.id) + '" value="' + esc(u.venue || '') + '" placeholder="Halle, Adresse" aria-label="Ort"></td>' +
          '<td>' + (done ? '<span class="muted small">Ergebnis eingelesen</span>' : '<select data-rp-ff="' + esc(u.id) + '" aria-label="Art">' + kindOptions(u.forfeit) + '</select>') + '</td>' +
          '<td class="act"><button class="btn small ghost" type="button" data-rp-undel="' + esc(u.id) + '">Entfernen</button></td></tr>';
      }).join('') + '</tbody></table>' : '<p class="muted small">Noch keine Termine eingetragen.</p>';
  }

  function kindOptions(sel) {
    return FF_KINDS.map(function (k) { return '<option value="' + k[0] + '"' + ((sel || '') === k[0] ? ' selected' : '') + '>' + k[1] + '</option>'; }).join('');
  }

  function renderAll() {
    document.querySelectorAll('[data-rp-mode]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-rp-mode') === st.mode); });
    document.querySelectorAll('[data-rp-show]').forEach(function (x) { x.hidden = x.getAttribute('data-rp-show') !== st.mode; });
    document.body.classList.toggle('rp-kr-mode', st.mode === 'kr');
    renderControls();
    renderFolder();
    renderLists();
    if (st.mode === 'kr') renderKr();
    renderPages();
  }

  function download(name, text) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }

  function wire() {
    $('rp-ver').textContent = 'WTB-Liga ' + R.version;
    $('rp-league').addEventListener('change', function (e) { st.league = e.target.value; pref('liga', st.league); renderAll(); });
    $('rp-year').addEventListener('change', function (e) { st.year = parseInt(e.target.value, 10); pref('jahr', String(st.year)); renderAll(); });
    $('rp-files').addEventListener('change', function (e) { readFiles(e.target.files); e.target.value = ''; });
    var drop = $('rp-drop');
    ['dragenter', 'dragover'].forEach(function (t) { drop.addEventListener(t, function (e) { e.preventDefault(); drop.classList.add('over'); }); });
    ['dragleave', 'drop'].forEach(function (t) { drop.addEventListener(t, function () { drop.classList.remove('over'); }); });
    drop.addEventListener('drop', function (e) { e.preventDefault(); readFiles(e.dataTransfer.files); });
    // Dateien, die neben dem Feld losgelassen werden, nicht im Browser öffnen
    window.addEventListener('dragover', function (e) { e.preventDefault(); });
    window.addEventListener('drop', function (e) { e.preventDefault(); });

    $('rp-up-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var u = { id: 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), league: st.league, date: $('rp-up-date').value,
        homeTeamId: $('rp-up-home').value, guestTeamId: $('rp-up-guest').value };
      if ($('rp-up-kind').value) u.forfeit = $('rp-up-kind').value;
      if ($('rp-up-time').value) u.time = $('rp-up-time').value;
      if ($('rp-up-venue').value.trim()) u.venue = $('rp-up-venue').value.trim();
      if (!u.date || !u.homeTeamId || !u.guestTeamId) return;
      if (u.homeTeamId === u.guestTeamId) { msg('Heim und Gast müssen verschiedene Mannschaften sein.', true); return; }
      if (st.upcoming.some(function (x) { return sameFixture(x, u); })) { msg('Diesen Termin gibt es schon.', true); return; }
      st.upcoming.push(u);
      if (yearOf(u.date) !== st.year) { st.year = yearOf(u.date); pref('jahr', String(st.year)); }
      msg('');
      $('rp-up-kind').value = ''; $('rp-up-time').value = ''; $('rp-up-venue').value = '';
      saveAll(true).then(renderAll);
    });
    // Art eines Termins ändern (Termin / Heim bzw. Gast nicht angetreten)
    document.addEventListener('change', function (e) {
      var t = e.target, upOf = function (id) { return st.upcoming.filter(function (u) { return u.id === id; })[0]; };
      var u = null;
      if (t.matches('[data-rp-ff]')) {
        u = upOf(t.getAttribute('data-rp-ff'));
        if (u) { if (t.value) u.forfeit = t.value; else delete u.forfeit; }
      } else if (t.matches('[data-rp-time]')) {
        u = upOf(t.getAttribute('data-rp-time'));
        if (u) { if (t.value) u.time = t.value; else delete u.time; }
      } else if (t.matches('[data-rp-venue]')) {
        u = upOf(t.getAttribute('data-rp-venue'));
        if (u) { if (t.value.trim()) u.venue = t.value.trim(); else delete u.venue; }
      } else if (t.matches('[data-kr-set]')) {
        u = upOf(t.getAttribute('data-kr-up'));
        if (u) { if (t.value) u[t.getAttribute('data-kr-set')] = t.value; else delete u[t.getAttribute('data-kr-set')]; }
      } else if (t.matches('[data-kr-want]')) {
        var j = judgeById(t.getAttribute('data-kr-want'));
        if (j) { j.wanted = t.value === '' ? null : Math.max(0, parseInt(t.value, 10) || 0); u = true; }
      } else if (t.matches('[data-kr-note]')) {
        var jn = judgeById(t.getAttribute('data-kr-note'));
        if (jn) { jn.note = t.value.trim(); u = true; }
      } else if (t.matches('[data-kr-rename]')) {
        // Name ändern: Verfügbarkeit und Einteilung hängen an der Kennung und bleiben erhalten
        var jr = judgeById(t.getAttribute('data-kr-rename')), nn = t.value.trim().replace(/\s+/g, ' ');
        if (!jr) return;
        if (!nn) { msg('Der Name darf nicht leer sein – „' + esc(jr.name) + '“ bleibt.', true); renderAll(); return; }
        if (poolJudges().some(function (x) { return x.id !== jr.id && x.name === nn; })) {
          msg('„' + esc(nn) + '“ ist für ' + esc(leagueOf(st.league).short) + ' ' + st.year + ' schon angelegt – „' + esc(jr.name) + '“ bleibt.', true); renderAll(); return;
        }
        if (nn === jr.name) { t.value = nn; return; }
        msg('„' + esc(jr.name) + '“ heißt jetzt „' + esc(nn) + '“.');
        jr.name = nn; u = true;
      }
      if (u) saveAll(true).then(renderAll);
    });
    document.addEventListener('click', function (e) {
      var mode = e.target.closest('[data-rp-mode]'), dir = e.target.closest('[data-rp-dir]');
      if (mode) { st.mode = mode.getAttribute('data-rp-mode'); pref('modus', st.mode); ensureVisible(); renderAll(); return; }
      if (dir) {
        var a = dir.getAttribute('data-rp-dir');
        if (a === 'pick') pickDir(); else if (a === 'again') reconnectDir(); else if (a === 'off') disconnectDir(); else if (a === 'reload') readDir();
        return;
      }
      // Verfügbarkeit umschalten (eingeteilte Tage erst nach Aufheben der Einteilung)
      var cell = e.target.closest('[data-kr-day]');
      if (cell) {
        var j = judgeById(cell.getAttribute('data-kr-id')), d = cell.getAttribute('data-kr-day');
        if (!j) return;
        if (judgeJobs(j.id).some(function (x) { return x.u.date === d; })) { msg(esc(j.name) + ' ist an diesem Tag eingeteilt – erst die Einteilung aufheben.', true); return; }
        j.avail = j.avail || {};
        if (j.avail[d]) delete j.avail[d]; else j.avail[d] = true;
        saveAll(true).then(renderAll);
        return;
      }
      var kdel = e.target.closest('[data-kr-del]');
      if (kdel) {
        var id = kdel.getAttribute('data-kr-del'), jd = judgeById(id), jobs = judgeJobs(id).length;
        if (jobs && !window.confirm(jd.name + ' ist ' + jobs + '× eingeteilt. Trotzdem entfernen (die Einteilung wird aufgehoben)?')) return;
        st.upcoming.forEach(function (u) { if (u.e1 === id) delete u.e1; if (u.e2 === id) delete u.e2; });
        st.judges = st.judges.filter(function (x) { return x.id !== id; });
        saveAll(true).then(renderAll);
        return;
      }
      if (e.target.closest('[data-kr-copy]')) {
        var from = $('rp-kr-from').value.split('|'), fl = from[0], fy = parseInt(from[1], 10);
        var have = poolJudges().map(function (x) { return x.name; }), n = 0;
        st.judges.filter(function (x) { return x.league === fl && x.year === fy; }).forEach(function (x) {
          if (have.indexOf(x.name) >= 0) return;
          st.judges.push({ id: newId('k'), league: st.league, year: st.year, name: x.name, wanted: null, note: '', avail: {} }); n++;
        });
        msg(n + ' Name(n) aus ' + esc(leagueOf(fl).short) + ' ' + fy + ' übernommen.');
        saveAll(true).then(renderAll);
      }
    });
    $('rp-kr-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var name = $('rp-kr-name').value.trim();
      if (!name) return;
      if (poolJudges().some(function (j) { return j.name === name; })) { msg('„' + esc(name) + '“ ist für ' + esc(leagueOf(st.league).short) + ' ' + st.year + ' schon angelegt.', true); return; }
      st.judges.push({ id: newId('k'), league: st.league, year: st.year, name: name, wanted: null, note: '', avail: {} });
      $('rp-kr-name').value = '';
      msg('');
      saveAll(true).then(renderAll);
    });
    $('rp-kr-print').addEventListener('click', function () { window.print(); });
    document.addEventListener('click', function (e) {
      var del = e.target.closest('[data-rp-del]'), undel = e.target.closest('[data-rp-undel]');
      if (del) {
        st.records = st.records.filter(function (r) { return r.match.id !== del.getAttribute('data-rp-del'); });
        saveAll().then(renderAll);
      } else if (undel) {
        st.upcoming = st.upcoming.filter(function (u) { return u.id !== undel.getAttribute('data-rp-undel'); });
        saveAll(true).then(renderAll);
      }
    });
    $('rp-up-save').addEventListener('click', function () {
      download('wtb-ligabericht_TERMINE_' + today() + '.json', JSON.stringify(termineData(), null, 2));
    });
    var onTermine = function (e) {
      var f = e.target.files[0];
      e.target.value = '';
      if (f) loadTermine(f);
    };
    $('rp-up-load').addEventListener('change', onTermine);
    $('rp-kr-up-load').addEventListener('change', onTermine);
    $('rp-print').addEventListener('click', function () { window.print(); });
  }

  // ---------- Start ----------

  // Offline: derselbe Service Worker wie die App (hält auch diese Seite im Speicher). Updates bestätigt man in der App.
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(function () { /* ohne Offline-Speicher weiter */ });

  Promise.all([kvGet('records'), kvGet('teams'), kvGet('upcoming'), kvGet('judges'), kvGet('dir').catch(function () { return null; })]).then(function (v) {
    st.records = (v[0] || []).map(function (r) { r.match = R.prepare(r.match); return r; });
    st.teams = v[1] || [];
    st.upcoming = v[2] || [];
    st.judges = v[3] || [];
    st.dir = FS_OK && v[4] && v[4].kind === 'directory' && typeof v[4].queryPermission === 'function' ? v[4] : null;
    syncTeams();
    st.league = pref('liga') && R.leagues.some(function (l) { return l.key === pref('liga'); }) ? pref('liga') : R.leagues[0].key;
    st.year = parseInt(pref('jahr'), 10) || new Date().getFullYear();
    st.mode = pref('modus') === 'kr' ? 'kr' : 'bericht';
    ensureVisible();
    wire();
    renderAll();
    // Gemerkter Ordner: ist der Zugriff noch erlaubt, gleich einlesen – sonst „wieder verbinden“ anbieten
    if (st.dir && st.dir.queryPermission) {
      st.dir.queryPermission({ mode: 'readwrite' }).then(function (perm) {
        st.dirOk = perm === 'granted';
        if (st.dirOk) return readDir();
        renderFolder();
      }).catch(function () { renderFolder(); });
    }
  }).catch(function (e) {
    document.body.insertAdjacentHTML('afterbegin', '<div class="banner danger">Ligabericht konnte nicht starten: ' + esc(e.message) + '</div>');
  });
})();
