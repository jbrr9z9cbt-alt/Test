/*
 * Ligabericht für den Ligaleiter (bericht.html): Sicherungsdateien der Wettkämpfe einlesen, kommende Wettkämpfe
 * eintragen und je Liga und Saison (Kalenderjahr) ein PDF erstellen – Saisonübersicht mit allen Wettkämpfen und der
 * Tabelle, dahinter die Wettkampfprotokolle. Rechenlogik (js/scoring.js) und Protokolle (js/app.js im Berichtsmodus,
 * window.WTBReport) sind dieselben wie in der App. Gespeichert wird im Browser (IndexedDB „wtb-ligabericht“) und – je Liga und
 * Saison – auf Wunsch zusätzlich in einem eigenen Ordner (Chrome/Edge). Dazu der Kampfrichter-Einsatzplan.
 */
(function () {
  'use strict';

  var S = window.Scoring;
  var R = window.WTBReport;
  var SB = window.SecureBackup;
  var esc = R.esc;
  var MATCH_FORMAT = 'turnwettkampf-match', BACKUP_FORMAT = 'turnwettkampf-backup', UP_FORMAT = 'wtb-ligabericht-termine';

  // dirs: Ordner je Saison („liga|jahr“ → Ordner), dirOk: Zugriff erlaubt, dirRead: in dieser Sitzung schon eingelesen
  var st = { records: [], teams: [], upcoming: [], judges: [], league: null, year: null, mode: 'bericht', dirs: {}, dirOk: {}, dirRead: {} };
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
  /**
   * Im Browser speichern; keys: Saisons („liga|jahr“), deren Termindatei im Ordner neu geschrieben wird (true = die gewählte).
   */
  function saveAll(keys) {
    var p = Promise.all([kvPut('records', st.records), kvPut('teams', st.teams), kvPut('upcoming', st.upcoming), kvPut('judges', st.judges)]);
    if (keys === true) keys = [curKey()];
    if (!keys || !keys.length) return p;
    return p.then(function () { return Promise.all(keys.map(writeSeasonFile)); });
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
    var recs = recordItems(), ups = liveUp();
    if (st.mode === 'kr') {
      if (ups.some(here) || liveJudges().some(function (j) { return j.league === st.league && j.year === st.year; })) return false;
      var mine = ups.filter(function (u) { return u.league === st.league; });
      return showGroup(nextTerminGroup(mine.length ? mine : ups));
    }
    if (recs.some(here) || ups.some(here)) return false;
    var own = recs.filter(function (r) { return r.league === st.league; });
    var ownUp = ups.filter(function (u) { return u.league === st.league; });
    return showGroup(newestGroup(own) || nextTerminGroup(ownUp) || newestGroup(recs) || nextTerminGroup(ups));
  }

  // ---------- Änderungszeiten und Zusammenführen: nichts geht verloren ----------
  // Jede Angabe eines Termins (Beginn, Ort, Art, E1, E2) und eines Kampfrichters (Name, gewünschte Anzahl, Bemerkung,
  // Verfügbarkeit je Tag) trägt ihre Änderungszeit (ts). Gelöschte Termine und Kampfrichter bleiben als Vermerk (deletedAt),
  // damit eine ältere Datei sie nicht zurückbringt. Beim Zusammenführen (Termindatei einlesen, Ordner verbinden, wieder
  // verbinden oder neu einlesen) gilt je Angabe die spätere Änderung; was in einer Datei fehlt, löscht nichts.

  var UP_FIELDS = ['time', 'venue', 'forfeit', 'e1', 'e2'], JUDGE_FIELDS = ['name', 'wanted', 'note'];
  var EPOCH = '1970-01-01T00:00:00.000Z';
  var lastStamp = '';
  function stampNow() {
    var s = new Date().toISOString();
    if (s <= lastStamp) s = new Date(Date.parse(lastStamp) + 1).toISOString();
    lastStamp = s;
    return s;
  }
  function isEmpty(v) { return v === undefined || v === null || v === ''; }
  function getVal(o, k) {
    if (k.indexOf('avail:') === 0) return o.avail && o.avail[k.slice(6)] ? true : undefined;
    return isEmpty(o[k]) ? undefined : o[k];
  }
  function putVal(o, k, v) {
    if (k.indexOf('avail:') === 0) { o.avail = o.avail || {}; if (v) o.avail[k.slice(6)] = true; else delete o.avail[k.slice(6)]; return; }
    if (isEmpty(v)) delete o[k]; else o[k] = v;
  }
  /** Eine Angabe ändern und ihre Änderungszeit merken. */
  function setField(o, k, v) { putVal(o, k, v); o.ts = o.ts || {}; o.ts[k] = stampNow(); }
  /** Neu angelegt oder wieder eingetragen: zählt als Änderung nach einem früheren Löschen. */
  function touch(o) { setField(o, '_rev', stampNow()); }
  function fieldKeys(o, fields) {
    var ks = fields.slice();
    Object.keys(o.avail || {}).forEach(function (d) { ks.push('avail:' + d); });
    Object.keys(o.ts || {}).forEach(function (k) { if (ks.indexOf(k) < 0) ks.push(k); });
    return ks;
  }
  function maxTs(o) { return Object.keys(o.ts || {}).reduce(function (m, k) { return o.ts[k] > m ? o.ts[k] : m; }, ''); }
  function alive(o) { return !!o && (!o.deletedAt || maxTs(o) > o.deletedAt); }
  function liveUp() { return st.upcoming.filter(alive); }
  function liveJudges() { return st.judges.filter(alive); }
  /** Daten aus der Zeit vor den Änderungszeiten einmalig mit einer Zeit versehen (danach gewinnt jede neuere Änderung). */
  function stampLegacy(list, fields, at) {
    var n = 0;
    list.forEach(function (o) {
      if (o.ts) return;
      o.ts = {}; n++;
      fieldKeys(o, fields).forEach(function (k) { if (getVal(o, k) !== undefined) o.ts[k] = at; });
    });
    return n;
  }
  /**
   * inc in loc einarbeiten (loc wird verändert): je Angabe gilt die spätere Änderungszeit. Einträge aus Dateien ohne
   * Änderungszeiten bekommen incAt (Zeit der Datei); fehlt dort eine Angabe, bleibt die vorhandene. true = etwas geändert.
   */
  function mergeInto(loc, inc, fields, incAt) {
    var changed = false, it = inc.ts || null, wasAlive = alive(loc);
    loc.ts = loc.ts || {};
    fieldKeys(inc, fields).concat(fieldKeys(loc, fields)).filter(function (k, i, a) { return a.indexOf(k) === i; }).forEach(function (k) {
      var iv = getVal(inc, k), t = it ? it[k] || '' : (iv !== undefined ? incAt : '');
      if (!t || t <= (loc.ts[k] || '')) return;
      if (JSON.stringify(getVal(loc, k)) !== JSON.stringify(iv)) changed = true;
      putVal(loc, k, iv);
      loc.ts[k] = t;
    });
    if (inc.deletedAt && inc.deletedAt > (loc.deletedAt || '')) loc.deletedAt = inc.deletedAt;
    if (loc.deletedAt && maxTs(loc) > loc.deletedAt) delete loc.deletedAt;
    return changed || wasAlive !== alive(loc);
  }

  /**
   * Termine und Kampfrichter aus einer Termindatei (oder der Termindatei eines Ordners) einarbeiten. inSeason(liga, jahr):
   * nur diese Einträge. Kampfrichter mit gleicher Kennung – oder gleichem Namen in derselben Liga und Saison – sind dieselben.
   */
  function mergeData(data, at, inSeason) {
    var res = { upNew: 0, upChanged: 0, upKept: 0, upSame: 0, jNew: 0, jChanged: 0, judges: 0, read: [], keys: {} };
    var idMap = {};
    (Array.isArray(data.judges) ? data.judges : []).forEach(function (j) {
      if (!j || !j.id || !j.league || !j.year || (inSeason && !inSeason(j.league, j.year))) return;
      res.keys[sk(j.league, j.year)] = 1;
      if (alive(j)) res.judges++;
      var loc = st.judges.filter(function (x) { return x.id === j.id; })[0] ||
        (alive(j) ? st.judges.filter(function (x) { return alive(x) && x.league === j.league && x.year === j.year && x.name === j.name; })[0] : null);
      if (!loc) {
        loc = { id: j.id, league: j.league, year: j.year, avail: {}, ts: {} };
        st.judges.push(loc);
        mergeInto(loc, j, JUDGE_FIELDS, at);
        if (alive(loc)) res.jNew++;
        return;
      }
      if (loc.id !== j.id) idMap[j.id] = loc.id;
      if (mergeInto(loc, j, JUDGE_FIELDS, at)) res.jChanged++;
    });
    (Array.isArray(data.upcoming) ? data.upcoming : []).forEach(function (u0) {
      if (!u0 || !u0.date || !u0.homeTeamId || !u0.guestTeamId || !u0.league || !yearOf(u0.date)) return;
      if (inSeason && !inSeason(u0.league, yearOf(u0.date))) return;
      var u = JSON.parse(JSON.stringify(u0));
      if (u.forfeit !== 'home' && u.forfeit !== 'guest') delete u.forfeit;
      ['e1', 'e2'].forEach(function (r) { if (u[r] && idMap[u[r]]) u[r] = idMap[u[r]]; });
      res.keys[sk(u.league, yearOf(u.date))] = 1;
      if (alive(u)) res.read.push(u);
      var loc = (u.id ? st.upcoming.filter(function (x) { return x.id === u.id; })[0] : null) ||
        st.upcoming.filter(function (x) { return sameFixture(x, u); })[0];
      if (!loc) {
        loc = { id: u.id || newId('u'), league: u.league, date: u.date, homeTeamId: u.homeTeamId, guestTeamId: u.guestTeamId, ts: {} };
        st.upcoming.push(loc);
        mergeInto(loc, u, UP_FIELDS, at);
        if (alive(loc)) res.upNew++;
        return;
      }
      if (mergeInto(loc, u, UP_FIELDS, at)) res.upChanged++;
      else if (!alive(loc) && alive(u)) res.upKept++;
      else if (alive(u)) res.upSame++;
    });
    return res;
  }

  // ---------- Einlesen ----------

  /**
   * Einen Wettkampf aufnehmen; doppelte (gleiche Kennung oder gleiche Begegnung am selben Tag): der neueste Stand zählt,
   * bei gleichem Stand bleibt der vorhandene. raw: Text der Einzelsicherung (für den Ordner der Saison). Rückgabe: der
   * Datensatz, der jetzt gilt.
   */
  function addMatch(m, names, file, counts, raw) {
    if (!m || !m.id || !m.apparatus || !m.homeTeamId || !m.guestTeamId) { counts.bad++; return null; }
    m = R.prepare(JSON.parse(JSON.stringify(m)));
    if (counts.seen) counts.seen.push({ league: m.league || R.leagues[0].key, date: m.date });
    var rec = { match: m, names: names || null, file: file, importedAt: new Date().toISOString() };
    if (raw) rec.raw = raw;
    var dup = st.records.filter(function (r) { return r.match.id === m.id || sameFixture(r.match, m); });
    if (dup.length) {
      var newest = dup.reduce(function (a, b) { return stamp(a.match) >= stamp(b.match) ? a : b; });
      if (stamp(newest.match) > stamp(m)) { counts.older++; return newest; }
      if (stamp(newest.match) === stamp(m) && dup.length === 1) { counts.same = (counts.same || 0) + 1; return newest; }
      st.records = st.records.filter(function (r) { return dup.indexOf(r) < 0; });
      counts.updated++;
    } else counts.added++;
    st.records.push(rec);
    return rec;
  }

  function readFiles(files) {
    var counts = { added: 0, updated: 0, older: 0, bad: 0, same: 0, seen: [] }, errors = [], termine = [];
    var list = Array.prototype.slice.call(files || []);
    if (!list.length) return;
    return list.reduce(function (p, f) {
      return p.then(function () {
        var text = '';
        return f.text().then(function (t) {
          text = t;
          var obj;
          try { obj = JSON.parse(t); } catch (e) { throw new Error('kein gültiges JSON'); }
          if (SB && SB.isEncrypted(obj)) {
            var pw = window.prompt('„' + f.name + '“ ist verschlüsselt. Bitte Passwort eingeben:');
            if (!pw) throw new Error('verschlüsselt, kein Passwort');
            text = '';
            return SB.decryptJSON(obj, pw);
          }
          return obj;
        }).then(function (data) {
          if (data && data.format === MATCH_FORMAT) { addMatch(data.match, data.teams, f.name, counts, text || null); return; }
          if (data && data.format === BACKUP_FORMAT && Array.isArray(data.matches)) {
            (data.teams || []).forEach(function (t) {
              if (!t || !t.id) return;
              st.teams = st.teams.filter(function (x) { return x.id !== t.id; }).concat([t]);
            });
            data.matches.forEach(function (m) { addMatch(m, null, f.name, counts); });
            return;
          }
          if (data && data.format === UP_FORMAT && Array.isArray(data.upcoming)) { termine.push(data); return; }
          throw new Error('keine Sicherungsdatei der WTB-Liga');
        }).catch(function (e) { errors.push(esc(f.name) + ': ' + esc(e.message)); });
      });
    }, Promise.resolve()).then(function () {
      syncTeams();
      // In den Ordner der jeweiligen Saison schreiben (ohne Zugriff: beim Verbinden)
      var keys = counts.seen.map(function (x) { return sk(x.league, yearOf(x.date)); }).filter(function (k, i, a) { return k && a.indexOf(k) === i; });
      var notes = [];
      return keys.reduce(function (p, k) {
        return p.then(function () {
          if (!dirOf(k)) return;
          if (!hasAccess(k)) { notes.push('Ordner „' + esc(dirOf(k).name) + '“ (' + esc(seasonLabel(k)) + ') ist nicht verbunden – die Wettkämpfe kommen beim Verbinden hinein.'); return; }
          return syncRecords(k).then(function (n) { if (n) notes.push(n + (n === 1 ? ' Datei' : ' Dateien') + ' in den Ordner „' + esc(dirOf(k).name) + '“ kopiert.'); });
        });
      }, Promise.resolve()).then(function () {
        dropRaw();
        var tm = termine.map(function (d) { return mergeData(d, d.exportedAt || EPOCH); });
        var parts = [];
        if (counts.added) parts.push(counts.added + ' neu');
        if (counts.updated) parts.push(counts.updated + ' aktualisiert');
        if (counts.same) parts.push(counts.same + ' schon vorhanden');
        if (counts.older) parts.push(counts.older + ' älter als der vorhandene Stand – nicht übernommen');
        if (counts.bad) parts.push(counts.bad + ' ungültig');
        // Liga und Saison der eingelesenen Wettkämpfe gleich anzeigen (bei mehreren die des neuesten)
        var shown = newestGroup(counts.seen), where = whereText(counts.seen, shown), text = '';
        if (parts.length) text = 'Eingelesen: ' + parts.join(', ') + (where ? ' – ' + where : '') + '.';
        tm.forEach(function (r) {
          var gs = groupsOf(r.read);
          if (!shown && gs.length) shown = gs[0];
          text += (text ? ' ' : '') + termineMsg(r, gs);
        });
        if (notes.length) text += ' ' + notes.join(' ');
        showGroup(shown);
        msg(text + (errors.length ? '<br>Nicht eingelesen: ' + errors.join('; ') : ''), errors.length && !parts.length && !tm.length);
        var tk = [];
        tm.forEach(function (r) { Object.keys(r.keys).forEach(function (k) { if (tk.indexOf(k) < 0) tk.push(k); }); });
        return saveAll(tk);
      });
    }).then(openSeason).then(renderAll);
  }

  // ---------- Ordner je Liga und Saison (Chrome/Edge) ----------
  // Jede Saison (Liga + Jahr) kann einen eigenen Ordner haben: darin die Wettkampfdateien dieser Saison und ihre Termindatei
  // (Termine, Einteilung, Kampfrichter). Der Browser behält alles auch selbst. Beim Verbinden, Wiederverbinden und „Neu
  // einlesen“ werden Ordner und Browser zusammengeführt; jede Änderung wird sofort in den Ordner geschrieben. Ohne Zugriff
  // (nach einem Neustart des Browsers) wird im Browser gespeichert und beim Wiederverbinden übernommen.

  function sk(league, year) { return league + '|' + year; }
  function curKey() { return sk(st.league, st.year); }
  function keyParts(key) { var p = key.split('|'); return { league: p[0], year: parseInt(p[1], 10) }; }
  function seasonName(league, year) { return leagueOf(league).short + ' ' + year; }
  function seasonLabel(key) { var p = keyParts(key); return seasonName(p.league, p.year); }
  function seasonFile(league, year) { return 'wtb-ligabericht_TERMINE_' + leagueOf(league).short + '-' + year + '.json'; }
  function recSeason(r) { return sk(r.match.league || R.leagues[0].key, yearOf(r.match.date)); }
  function dirOf(key) { return st.dirs[key] || null; }
  function hasAccess(key) { return !!st.dirs[key] && !!st.dirOk[key]; }
  function saveDirs() { return kvPut('dirs', st.dirs).catch(function () { /* nicht speicherbar (z. B. im Test): gilt bis zum Schließen */ }); }

  /** Termine und Kampfrichter einer Saison (mit Vermerken gelöschter) – als Datei im Ordner und zum Sichern. */
  function seasonData(league, year) {
    return { format: UP_FORMAT, version: 3, exportedAt: new Date().toISOString(), league: league, year: year,
      upcoming: st.upcoming.filter(function (u) { return u.league === league && yearOf(u.date) === year; }),
      judges: st.judges.filter(function (j) { return j.league === league && j.year === year; }) };
  }

  function fileText(h) { return h.getFile().then(function (f) { return f.text(); }); }
  function writeText(dir, name, text) {
    return dir.getFileHandle(name, { create: true }).then(function (h) { return h.createWritable(); })
      .then(function (w) { return w.write(text).then(function () { return w.close(); }); });
  }
  /** Ohne eine andere Datei zu überschreiben: gleicher Inhalt → nichts schreiben, sonst „… (2).json“. Rückgabe: Dateiname. */
  function writeUnique(dir, name, text) {
    var tryName = function (k) {
      var n = k ? name.replace(/(\.json)?$/i, ' (' + (k + 1) + ').json') : name;
      return dir.getFileHandle(n).then(function (h) {
        return fileText(h).then(function (old) { return old === text ? n : tryName(k + 1); });
      }, function () { return writeText(dir, n, text).then(function () { return n; }); });
    };
    return tryName(0);
  }
  /** Zugriff auf den Ordner verloren (z. B. vom Browser entzogen): im Browser weiter speichern, „wieder verbinden“ anbieten. */
  function lostAccess(key, e) {
    if (!e || (e.name !== 'NotAllowedError' && e.name !== 'SecurityError')) return false;
    st.dirOk[key] = false; st.dirRead[key] = false;
    msg('Kein Zugriff mehr auf den Ordner „' + esc(dirOf(key).name) + '“ – Änderungen werden im Browser gespeichert und beim Wiederverbinden übernommen.', true);
    renderFolder();
    return true;
  }
  function writeSeasonFile(key) {
    if (!hasAccess(key)) return Promise.resolve();
    var p = keyParts(key);
    return writeText(dirOf(key), seasonFile(p.league, p.year), JSON.stringify(seasonData(p.league, p.year), null, 2))
      .catch(function (e) { if (!lostAccess(key, e)) msg('Termine konnten nicht im Ordner gespeichert werden: ' + esc(e.message), true); });
  }

  /** Datei eines Wettkampfs für den Ordner: die eingelesene Einzelsicherung, sonst eine wie „Sichern“ in der App. */
  function matchFileText(rec) {
    if (rec.raw) return rec.raw;
    var m = rec.match;
    return JSON.stringify({ format: MATCH_FORMAT, version: 2, exportedAt: new Date().toISOString(), league: m.league || R.leagues[0].key,
      teams: rec.names || { home: R.teamName(m.homeTeamId), guest: R.teamName(m.guestTeamId) }, match: m }, null, 2);
  }
  function matchFileName(rec) {
    var base = (rec.file || '').split('/').pop();
    if (rec.raw && /\.json$/i.test(base)) return base;
    var m = rec.match, slug = function (s) { return String(s || '').replace(/[^A-Za-z0-9ÄÖÜäöüß]+/g, '-').replace(/^-|-$/g, ''); };
    return 'wtb-liga_EINZELWETTKAMPF_' + (m.date || 'ohne-datum') + '_' + slug(R.teamName(m.homeTeamId)) + '_' + slug(R.teamName(m.guestTeamId)) + '.json';
  }
  /** Wettkämpfe der Saison, die noch nicht im Ordner liegen, hineinschreiben. Rückgabe: Anzahl. */
  function syncRecords(key) {
    if (!hasAccess(key)) return Promise.resolve(0);
    var dir = dirOf(key), n = 0;
    return st.records.filter(function (r) { return recSeason(r) === key && !r.inFolder; }).reduce(function (p, r) {
      return p.then(function () {
        if (!hasAccess(key)) return;
        return writeUnique(dir, matchFileName(r), matchFileText(r)).then(function (name) { r.inFolder = true; r.file = name; delete r.raw; n++; },
          function (e) { if (!lostAccess(key, e)) throw e; });
      });
    }, Promise.resolve()).then(function () { return n; });
  }
  /** Originaltexte nur behalten, solange sie noch in einen Ordner sollen. */
  function dropRaw() { st.records.forEach(function (r) { if (r.raw && (r.inFolder || !dirOf(recSeason(r)))) delete r.raw; }); }

  /** Alle .json-Dateien im Ordner und in Unterordnern (zwei Ebenen). */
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
   * Den Ordner einer Saison einlesen und mit dem Browser zusammenführen. opts.check: beim Verbinden ablehnen, wenn der Ordner
   * nur Daten anderer Saisons enthält. opts.fresh: neu verbundener Ordner – alle Wettkämpfe des Browsers kommen hinein.
   */
  function readFolder(key, opts) {
    opts = opts || {};
    var dir = dirOf(key), p = keyParts(key), league = p.league, year = p.year;
    var inSeason = function (l, y) { return l === league && y === year; };
    var own = [], foreign = {}, errors = [], seasonFiles = [], counts = { added: 0, updated: 0, older: 0, bad: 0, same: 0 };
    var addForeign = function (name) { foreign[name] = (foreign[name] || 0) + 1; };
    return listJson(dir, '', 0).then(function (files) {
      return files.reduce(function (pr, f) {
        return pr.then(function () {
          return fileText(f.handle).then(function (text) {
            var data = JSON.parse(text);
            if (data && data.format === UP_FORMAT) {
              var mine = (data.upcoming || []).some(function (u) { return u && inSeason(u.league, yearOf(u.date)); }) ||
                (data.judges || []).some(function (j) { return j && inSeason(j.league, j.year); });
              if (mine) seasonFiles.push(data);
              else if (data.league && data.year) addForeign(seasonName(data.league, data.year));
              return;
            }
            var ms = data && data.format === MATCH_FORMAT ? [data.match] : data && data.format === BACKUP_FORMAT && Array.isArray(data.matches) ? data.matches : null;
            if (ms) {
              ms.forEach(function (m) {
                if (!m) return;
                var l = m.league || R.leagues[0].key, y = yearOf(m.date);
                if (inSeason(l, y)) own.push({ m: m, names: data.format === MATCH_FORMAT ? data.teams : null, path: f.path });
                else addForeign(seasonName(l, y || '?'));
              });
              if (data.format === BACKUP_FORMAT) (data.teams || []).forEach(function (t) { if (t && t.id) st.teams = st.teams.filter(function (x) { return x.id !== t.id; }).concat([t]); });
              return;
            }
            if (SB && SB.isEncrypted(data)) errors.push(esc(f.path) + ': verschlüsselt – bitte unverschlüsselt sichern');
          }).catch(function (e) { errors.push(esc(f.path) + ': ' + esc(e.message)); });
        });
      }, Promise.resolve());
    }).then(function () {
      var fn = Object.keys(foreign);
      if (opts.check && !own.length && !seasonFiles.length && fn.length) {
        var err = new Error('Der Ordner „' + esc(dir.name) + '“ enthält Daten von ' + esc(fn.join(', ')) + '. Bitte für ' + esc(seasonName(league, year)) +
          ' einen eigenen Ordner wählen (z. B. einen neuen, leeren).');
        err.foreign = true;
        throw err;
      }
      // Termine und Kampfrichter: Ordner und Browser zusammenführen
      var tm = { upNew: 0, upChanged: 0, jNew: 0, jChanged: 0 };
      seasonFiles.forEach(function (d) {
        var r = mergeData(d, d.exportedAt || EPOCH, inSeason);
        tm.upNew += r.upNew; tm.upChanged += r.upChanged; tm.jNew += r.jNew; tm.jChanged += r.jChanged;
      });
      // Wettkämpfe: die Dateien im Ordner zählen
      var found = own.map(function (o) { addMatch(o.m, o.names, o.path, counts); return R.prepare(JSON.parse(JSON.stringify(o.m))); });
      var removed = 0;
      st.records = st.records.filter(function (r) {
        if (recSeason(r) !== key) return true;
        var there = found.some(function (m) { return (m.id === r.match.id || sameFixture(m, r.match)) && stamp(m) >= stamp(r.match); });
        if (there) { r.inFolder = true; return true; }
        // lag im Ordner und ist nicht mehr da: aus dem Ordner genommen (bei einem neu verbundenen Ordner: kommt hinein)
        if (r.inFolder && !opts.fresh) { removed++; return false; }
        r.inFolder = false;
        return true;
      });
      syncTeams();
      st.dirRead[key] = true;
      return syncRecords(key).then(function (written) {
        dropRaw();
        return saveAll([key]).then(function () {
          var n = st.records.filter(function (r) { return recSeason(r) === key; }).length;
          var up = liveUp().filter(function (u) { return inSeason(u.league, yearOf(u.date)); }).length;
          var js = liveJudges().filter(function (j) { return inSeason(j.league, j.year); }).length;
          var t = 'Ordner „' + esc(dir.name) + '“ (' + esc(seasonName(league, year)) + '): ' + n + (n === 1 ? ' Wettkampf' : ' Wettkämpfe') +
            ', ' + up + (up === 1 ? ' Termin' : ' Termine') + ', ' + js + ' Kampfrichter.';
          if (written) t += ' ' + written + (written === 1 ? ' Wettkampf' : ' Wettkämpfe') + ' aus dem Browser in den Ordner übernommen.';
          if (removed) t += ' ' + removed + (removed === 1 ? ' Wettkampf ist' : ' Wettkämpfe sind') + ' nicht mehr im Ordner und wurde' + (removed === 1 ? '' : 'n') + ' entfernt.';
          if (tm.upNew + tm.upChanged + tm.jNew + tm.jChanged) t += ' Aus der Termindatei im Ordner übernommen: ' +
            [tm.upNew ? tm.upNew + ' Termin(e) neu' : '', tm.upChanged ? tm.upChanged + ' Termin(e) aktualisiert' : '', tm.jNew ? tm.jNew + ' Kampfrichter neu' : '', tm.jChanged ? tm.jChanged + ' Kampfrichter aktualisiert' : '']
              .filter(Boolean).join(', ') + '.';
          if (counts.older) t += ' ' + counts.older + ' ältere Fassung' + (counts.older === 1 ? '' : 'en') + ' übergangen.';
          if (fn.length) t += ' Nicht berücksichtigt (andere Saison): ' + fn.map(function (k) { return foreign[k] + '× ' + esc(k); }).join(', ') + '.';
          if (errors.length) t += '<br>Nicht eingelesen: ' + errors.join('; ');
          msg(t);
        });
      });
    });
  }

  /** Ordner für die gewählte Saison wählen: nicht derselbe wie bei einer anderen Saison, keine Daten einer anderen Saison. */
  function pickDir() {
    var key = curKey(), before = st.dirs[key], beforeOk = st.dirOk[key];
    window.showDirectoryPicker({ id: 'wtb-ligabericht', mode: 'readwrite' }).then(function (h) {
      var others = Object.keys(st.dirs).filter(function (k) { return k !== key; });
      return others.reduce(function (p, k) {
        return p.then(function (hit) {
          if (hit || !st.dirs[k].isSameEntry) return hit;
          return st.dirs[k].isSameEntry(h).then(function (same) { return same ? k : null; }, function () { return null; });
        });
      }, Promise.resolve(null)).then(function (hit) {
        if (hit) throw new Error('Der Ordner „' + esc(h.name) + '“ ist schon für ' + esc(seasonLabel(hit)) + ' verbunden. Bitte für ' +
          esc(seasonLabel(key)) + ' einen eigenen Ordner wählen.');
        st.dirs[key] = h; st.dirOk[key] = true;
        return readFolder(key, { check: true, fresh: true }).then(saveDirs);
      });
    }).catch(function (e) {
      if (e && e.name === 'AbortError') return;
      if (before) { st.dirs[key] = before; st.dirOk[key] = beforeOk; } else { delete st.dirs[key]; delete st.dirOk[key]; }
      msg(e && e.foreign ? e.message : 'Ordner nicht verbunden: ' + (e && e.message), true);
    }).then(renderAll);
  }

  function reconnectDir() {
    var key = curKey();
    dirOf(key).requestPermission({ mode: 'readwrite' }).then(function (perm) {
      if (perm !== 'granted') { msg('Ohne Erlaubnis kann der Bericht den Ordner nicht lesen.', true); return; }
      st.dirOk[key] = true;
      return readFolder(key);
    }).catch(function (e) { msg('Ordner nicht verbunden: ' + esc(e && e.message), true); }).then(renderAll);
  }

  function disconnectDir() {
    var key = curKey(), name = dirOf(key) ? dirOf(key).name : '';
    delete st.dirs[key]; delete st.dirOk[key]; delete st.dirRead[key];
    st.records.forEach(function (r) { if (recSeason(r) === key) { r.inFolder = false; delete r.raw; } });
    saveDirs();
    saveAll().then(function () {
      msg('Ordner „' + esc(name) + '“ getrennt – ' + esc(seasonLabel(key)) + ' wird nur noch im Browser gespeichert. Die Dateien im Ordner bleiben.');
      renderAll();
    });
  }

  /** Beim Öffnen und beim Wechsel der Saison: hat sie einen Ordner, ihn (einmal je Sitzung) einlesen, falls erlaubt. */
  function openSeason() {
    var key = curKey(), h = dirOf(key);
    if (!h || st.dirRead[key]) return Promise.resolve();
    if (st.dirOk[key]) return readFolder(key).catch(function (e) { if (!lostAccess(key, e)) msg('Ordner konnte nicht gelesen werden: ' + esc(e.message), true); });
    return h.queryPermission({ mode: 'readwrite' }).then(function (perm) {
      st.dirOk[key] = perm === 'granted';
      if (st.dirOk[key]) return readFolder(key);
    }).catch(function (e) { if (!lostAccess(key, e)) { st.dirOk[key] = false; msg('Ordner konnte nicht gelesen werden: ' + esc(e && e.message), true); } });
  }

  function renderFolder() {
    var box = $('rp-folder');
    if (!box) return;
    var key = curKey(), name = esc(seasonLabel(key)), h = dirOf(key);
    var pending = st.records.filter(function (r) { return recSeason(r) === key && !r.inFolder; }).length;
    if (!FS_OK) {
      box.innerHTML = '<div class="rp-row"><span class="rp-dir">Speicherort: dieser Browser</span></div>' +
        '<p class="muted small">Einen Ordner je Liga und Saison gibt es nur in Chrome und Edge am PC bzw. Mac.</p>';
      return;
    }
    if (!h) {
      box.innerHTML = '<div class="rp-row"><span class="rp-dir">Speicherort für ' + name + ': <b>nur dieser Browser</b></span>' +
        '<button class="btn" type="button" data-rp-dir="pick">Ordner wählen …</button></div>' +
        '<p class="muted small">Ein eigener Ordner je Liga und Saison (z. B. in OneDrive „' + name + '“): Darin liegen die Wettkampfdateien und die ' +
        'Termindatei dieser Saison. Der Bericht liest ihn selbst ein und speichert jede Änderung darin – so ist alles gesichert und an jedem Rechner gleich.</p>';
      return;
    }
    box.innerHTML = st.dirOk[key]
      ? '<div class="rp-row"><span class="rp-dir">Speicherort für ' + name + ': Ordner „<b>' + esc(h.name) + '</b>“</span>' +
        '<button class="btn small" type="button" data-rp-dir="reload">Neu einlesen</button><button class="btn small" type="button" data-rp-dir="pick">Anderer Ordner …</button>' +
        '<button class="btn small ghost" type="button" data-rp-dir="off">Trennen</button></div>' +
        '<p class="muted small">Neue Wettkampfdateien in den Ordner legen und „Neu einlesen“ – oder im Ligabericht hineinziehen (sie werden in den Ordner kopiert). ' +
        'Zum Entfernen eines Wettkampfs die Datei aus dem Ordner verschieben; der Bericht löscht keine Dateien.</p>'
      : '<div class="rp-row"><button class="btn primary" type="button" data-rp-dir="again">Ordner „' + esc(h.name) + '“ wieder verbinden</button>' +
        '<button class="btn small ghost" type="button" data-rp-dir="off">Trennen</button></div>' +
        '<p class="muted small">Nach einem Neustart fragt der Browser einmal, ob der Bericht wieder auf den Ordner zugreifen darf. Bis dahin wird im Browser ' +
        'gespeichert; beim Verbinden wird alles übernommen' + (pending ? ' (' + pending + (pending === 1 ? ' Wettkampf wartet' : ' Wettkämpfe warten') + ')' : '') + '.</p>';
  }

  // ---------- Saison: Wettkämpfe, Tabelle ----------

  function seasonRecords() {
    return st.records.filter(function (r) { return (r.match.league || R.leagues[0].key) === st.league && yearOf(r.match.date) === st.year; })
      .sort(function (a, b) { return (a.match.date || '').localeCompare(b.match.date || '') || R.teamName(a.match.homeTeamId).localeCompare(R.teamName(b.match.homeTeamId)); });
  }

  function seasonUpcoming(played) {
    return liveUp().filter(function (u) {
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
  function poolJudges() { return liveJudges().filter(function (j) { return j.year === st.year && j.league === st.league; }).sort(byName); }
  function judgeById(id) { return id ? liveJudges().filter(function (j) { return j.id === id; })[0] : null; }
  /** Termine der gewählten Liga und Saison. */
  function poolUpcoming() {
    return liveUp().filter(function (u) { return u.league === st.league && yearOf(u.date) === st.year; })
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
    liveJudges().forEach(function (j) {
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
      var r = mergeData(data, data.exportedAt || EPOCH), gs = groupsOf(r.read);
      showGroup(gs[0]);
      msg(termineMsg(r, gs));
      return saveAll(Object.keys(r.keys));
    }).then(openSeason).then(renderAll).catch(function (err) { msg(esc(err.message), true); });
  }

  /** Meldung zum Einlesen einer Termindatei: neu, aktualisiert, schon vorhanden, hier gelöscht (bleibt gelöscht). */
  function termineMsg(r, groups) {
    var tn = function (n) { return n + (n === 1 ? ' Termin' : ' Termine'); };
    var k = r.judges ? ' Dazu ' + r.judges + ' Kampfrichter' +
      (r.jNew || r.jChanged ? ' (' + [r.jNew ? r.jNew + ' neu' : '', r.jChanged ? r.jChanged + ' aktualisiert' : ''].filter(Boolean).join(', ') + ')' : ' (schon vorhanden)') + '.' : '';
    var total = r.read.length;
    if (!total) return (r.upChanged ? tn(r.upChanged) + ' aktualisiert.' : 'Die Datei enthält keine Termine.') + k;
    var parts = [];
    if (r.upNew) parts.push(r.upNew + ' neu');
    if (r.upChanged) parts.push(r.upChanged + ' aktualisiert');
    if (r.upSame) parts.push(r.upSame + ' schon vorhanden');
    if (r.upKept) parts.push(r.upKept + ' hier gelöscht (bleibt gelöscht)');
    var mixed = parts.length > 1 || r.upChanged > 0 || r.upKept > 0, nothing = !r.upNew && !r.upChanged && !r.upKept;
    if (groups.length === 1) {
      var l = groupLabel(groups[0]);
      if (nothing) return (total === 1 ? 'Der Termin für ' + l + ' war' : 'Alle ' + tn(total) + ' für ' + l + ' waren') + ' schon vorhanden.' + k;
      return tn(total) + ' für ' + l + ' eingelesen' + (mixed ? ': ' + parts.join(', ') : '') + '.' + k;
    }
    var where = whereText(r.read, groups[0]);
    if (nothing) return 'Alle ' + tn(total) + ' waren schon vorhanden: ' + where + '.' + k;
    return tn(total) + ' eingelesen' + (mixed ? ' (' + parts.join(', ') + ')' : '') + ': ' + where + '.' + k;
  }

  function renderControls() {
    $('rp-league').innerHTML = R.leagues.map(function (l) { return '<option value="' + l.key + '"' + (l.key === st.league ? ' selected' : '') + '>' + esc(l.name) + '</option>'; }).join('');
    var years = {}, cy = new Date().getFullYear();
    // immer auch Vorjahr und nächstes Jahr (Saison abschließen bzw. planen, Ordner wählen)
    years[cy - 1] = 1; years[cy] = 1; years[cy + 1] = 1;
    years[st.year] = 1;
    st.records.forEach(function (r) { if ((r.match.league || R.leagues[0].key) === st.league && yearOf(r.match.date)) years[yearOf(r.match.date)] = 1; });
    liveUp().forEach(function (u) { if (u.league === st.league && yearOf(u.date)) years[yearOf(u.date)] = 1; });
    liveJudges().forEach(function (j) { if (j.year && j.league === st.league) years[j.year] = 1; });
    Object.keys(st.dirs).forEach(function (k) { var p = keyParts(k); if (p.league === st.league) years[p.year] = 1; });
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
          '<td class="act">' + (r.inFolder && dirOf(curKey()) ? '<span class="muted small" title="Zum Entfernen die Datei aus dem Ordner verschieben">im Ordner</span>'
            : '<button class="btn small ghost" type="button" data-rp-del="' + esc(m.id) + '">Entfernen</button>') + '</td></tr>';
      }).join('') + '</tbody></table>' : '<p class="muted small">Für diese Liga und Saison ist noch kein Wettkampf eingelesen.</p>';
    if (other > 0) $('rp-played').insertAdjacentHTML('beforeend', '<p class="muted small">Dazu ' + (other === 1 ? '1 Wettkampf' : other + ' Wettkämpfe') + ' anderer Ligen oder Saisons (oben auswählen).</p>');
    var up = liveUp().filter(function (u) { return u.league === st.league && yearOf(u.date) === st.year; })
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
    // Liga bzw. Saison wechseln: hat die Saison einen Ordner, wird er eingelesen
    $('rp-league').addEventListener('change', function (e) { st.league = e.target.value; pref('liga', st.league); msg(''); renderAll(); openSeason().then(renderAll); });
    $('rp-year').addEventListener('change', function (e) { st.year = parseInt(e.target.value, 10); pref('jahr', String(st.year)); msg(''); renderAll(); openSeason().then(renderAll); });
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
      var f = { league: st.league, date: $('rp-up-date').value, homeTeamId: $('rp-up-home').value, guestTeamId: $('rp-up-guest').value };
      if (!f.date || !f.homeTeamId || !f.guestTeamId) return;
      if (f.homeTeamId === f.guestTeamId) { msg('Heim und Gast müssen verschiedene Mannschaften sein.', true); return; }
      if (liveUp().some(function (x) { return sameFixture(x, f); })) { msg('Diesen Termin gibt es schon.', true); return; }
      // früher gelöscht: wieder eintragen (Beginn, Ort und Einteilung von damals bleiben, neue Angaben gelten)
      var u = st.upcoming.filter(function (x) { return sameFixture(x, f); })[0];
      if (!u) { u = { id: newId('u'), league: f.league, date: f.date, homeTeamId: f.homeTeamId, guestTeamId: f.guestTeamId, ts: {} }; st.upcoming.push(u); }
      touch(u);
      if ($('rp-up-kind').value) setField(u, 'forfeit', $('rp-up-kind').value);
      if ($('rp-up-time').value) setField(u, 'time', $('rp-up-time').value);
      if ($('rp-up-venue').value.trim()) setField(u, 'venue', $('rp-up-venue').value.trim());
      var moved = yearOf(u.date) !== st.year;
      if (moved) { st.year = yearOf(u.date); pref('jahr', String(st.year)); }
      msg('');
      $('rp-up-kind').value = ''; $('rp-up-time').value = ''; $('rp-up-venue').value = '';
      saveAll(true).then(function () { return moved ? openSeason() : null; }).then(renderAll);
    });
    // Art eines Termins ändern (Termin / Heim bzw. Gast nicht angetreten)
    document.addEventListener('change', function (e) {
      var t = e.target, upOf = function (id) { return liveUp().filter(function (u) { return u.id === id; })[0]; };
      var u = null;
      if (t.matches('[data-rp-ff]')) {
        u = upOf(t.getAttribute('data-rp-ff'));
        if (u) setField(u, 'forfeit', t.value);
      } else if (t.matches('[data-rp-time]')) {
        u = upOf(t.getAttribute('data-rp-time'));
        if (u) setField(u, 'time', t.value);
      } else if (t.matches('[data-rp-venue]')) {
        u = upOf(t.getAttribute('data-rp-venue'));
        if (u) setField(u, 'venue', t.value.trim());
      } else if (t.matches('[data-kr-set]')) {
        u = upOf(t.getAttribute('data-kr-up'));
        if (u) setField(u, t.getAttribute('data-kr-set'), t.value);
      } else if (t.matches('[data-kr-want]')) {
        var j = judgeById(t.getAttribute('data-kr-want'));
        if (j) { setField(j, 'wanted', t.value === '' ? null : Math.max(0, parseInt(t.value, 10) || 0)); u = true; }
      } else if (t.matches('[data-kr-note]')) {
        var jn = judgeById(t.getAttribute('data-kr-note'));
        if (jn) { setField(jn, 'note', t.value.trim()); u = true; }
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
        setField(jr, 'name', nn); u = true;
      }
      if (u) saveAll(true).then(renderAll);
    });
    document.addEventListener('click', function (e) {
      var mode = e.target.closest('[data-rp-mode]'), dir = e.target.closest('[data-rp-dir]');
      if (mode) {
        st.mode = mode.getAttribute('data-rp-mode'); pref('modus', st.mode);
        var moved = ensureVisible();
        renderAll();
        if (moved) openSeason().then(renderAll);
        return;
      }
      if (dir) {
        var a = dir.getAttribute('data-rp-dir');
        if (a === 'pick') pickDir(); else if (a === 'again') reconnectDir(); else if (a === 'off') disconnectDir();
        else if (a === 'reload') readFolder(curKey()).catch(function (er) { if (!lostAccess(curKey(), er)) msg('Ordner konnte nicht gelesen werden: ' + esc(er.message), true); }).then(renderAll);
        return;
      }
      // Verfügbarkeit umschalten (eingeteilte Tage erst nach Aufheben der Einteilung)
      var cell = e.target.closest('[data-kr-day]');
      if (cell) {
        var j = judgeById(cell.getAttribute('data-kr-id')), d = cell.getAttribute('data-kr-day');
        if (!j) return;
        if (judgeJobs(j.id).some(function (x) { return x.u.date === d; })) { msg(esc(j.name) + ' ist an diesem Tag eingeteilt – erst die Einteilung aufheben.', true); return; }
        setField(j, 'avail:' + d, !available(j, d));
        saveAll(true).then(renderAll);
        return;
      }
      var kdel = e.target.closest('[data-kr-del]');
      if (kdel) {
        var id = kdel.getAttribute('data-kr-del'), jd = judgeById(id), jobs = judgeJobs(id).length;
        if (jobs && !window.confirm(jd.name + ' ist ' + jobs + '× eingeteilt. Trotzdem entfernen (die Einteilung wird aufgehoben)?')) return;
        liveUp().forEach(function (u) { if (u.e1 === id) setField(u, 'e1', null); if (u.e2 === id) setField(u, 'e2', null); });
        jd.deletedAt = stampNow();
        saveAll(true).then(renderAll);
        return;
      }
      if (e.target.closest('[data-kr-copy]')) {
        var from = $('rp-kr-from').value.split('|'), fl = from[0], fy = parseInt(from[1], 10);
        var have = poolJudges().map(function (x) { return x.name; }), n = 0;
        liveJudges().filter(function (x) { return x.league === fl && x.year === fy; }).forEach(function (x) {
          if (have.indexOf(x.name) >= 0) return;
          st.judges.push(newJudge(x.name)); n++;
        });
        msg(n + ' Name(n) aus ' + esc(leagueOf(fl).short) + ' ' + fy + ' übernommen.');
        saveAll(true).then(renderAll);
      }
    });
    var newJudge = function (name) {
      var j = { id: newId('k'), league: st.league, year: st.year, avail: {}, ts: {} };
      touch(j);
      setField(j, 'name', name);
      return j;
    };
    $('rp-kr-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var name = $('rp-kr-name').value.trim();
      if (!name) return;
      if (poolJudges().some(function (j) { return j.name === name; })) { msg('„' + esc(name) + '“ ist für ' + esc(leagueOf(st.league).short) + ' ' + st.year + ' schon angelegt.', true); return; }
      st.judges.push(newJudge(name));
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
        // als gelöscht vermerken: eine ältere Datei bringt ihn nicht zurück; erneut eintragen geht jederzeit
        var gone = liveUp().filter(function (u) { return u.id === undel.getAttribute('data-rp-undel'); })[0];
        if (gone) gone.deletedAt = stampNow();
        saveAll(true).then(renderAll);
      }
    });
    // Termine, Einteilung und Kampfrichter der gewählten Saison als Datei (gleich wie die Termindatei im Ordner)
    $('rp-up-save').addEventListener('click', function () {
      download(seasonFile(st.league, st.year), JSON.stringify(seasonData(st.league, st.year), null, 2));
    });
    var onTermine = function (e) {
      var f = e.target.files[0];
      e.target.value = '';
      if (f) loadTermine(f);
    };
    $('rp-up-load').addEventListener('change', onTermine);
    $('rp-print').addEventListener('click', function () { window.print(); });
  }

  // ---------- Start ----------

  // Offline: derselbe Service Worker wie die App (hält auch diese Seite im Speicher). Updates bestätigt man in der App.
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(function () { /* ohne Offline-Speicher weiter */ });

  var none = function () { return null; };
  Promise.all([kvGet('records'), kvGet('teams'), kvGet('upcoming'), kvGet('judges'), kvGet('dirs').catch(none), kvGet('dir').catch(none)]).then(function (v) {
    st.records = (v[0] || []).map(function (r) { r.match = R.prepare(r.match); return r; });
    st.teams = v[1] || [];
    st.upcoming = v[2] || [];
    st.judges = v[3] || [];
    // Daten aus Beta 88 und früher: einmalig mit einer Änderungszeit versehen
    var at = stampNow(), legacy = stampLegacy(st.upcoming, UP_FIELDS, at) + stampLegacy(st.judges, JUDGE_FIELDS, at);
    var ds = v[4] || {};
    Object.keys(ds).forEach(function (k) { var h = ds[k]; if (FS_OK && h && h.kind === 'directory' && typeof h.queryPermission === 'function') st.dirs[k] = h; });
    // Beta 87/88: ein Ordner für alles – seit Beta 89 je Liga und Saison neu zu wählen
    var oldDir = v[5] && v[5].kind === 'directory' ? v[5] : null;
    syncTeams();
    st.league = pref('liga') && R.leagues.some(function (l) { return l.key === pref('liga'); }) ? pref('liga') : R.leagues[0].key;
    st.year = parseInt(pref('jahr'), 10) || new Date().getFullYear();
    st.mode = pref('modus') === 'kr' ? 'kr' : 'bericht';
    ensureVisible();
    wire();
    renderAll();
    if (legacy) saveAll();
    if (oldDir) {
      kvPut('dir', null).catch(function () {});
      msg('Neu seit Beta 89: Jede Liga und Saison hat ihren eigenen Ordner. Der bisher verbundene Ordner „' + esc(oldDir.name) + '“ ist deshalb nicht mehr ' +
        'verbunden – bitte oben für jede Saison ihren Ordner wählen. Alle Daten im Browser bleiben erhalten.');
    }
    // Gemerkter Ordner der gewählten Saison: ist der Zugriff noch erlaubt, gleich einlesen – sonst „wieder verbinden“ anbieten
    openSeason().then(renderAll);
  }).catch(function (e) {
    document.body.insertAdjacentHTML('afterbegin', '<div class="banner danger">Ligabericht konnte nicht starten: ' + esc(e.message) + '</div>');
  });
})();
