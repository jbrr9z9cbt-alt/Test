/*
 * Ligen, feste Mannschaften und vorgegebene Turner (Startnummern 1–20).
 *
 * Diese Datei legt der Betreiber fest – in der App können Mannschaften weder
 * angelegt, umbenannt noch gelöscht werden. Der Wettkampfausrichter kann
 * Turnernamen korrigieren und freie Startnummern belegen.
 *
 * model: Wertungsmodell der Liga – 'score' (Duelle mit Scorepunkten, Oberliga)
 * oder 'classic' (Einzelwertungen, die besten 3 je Gerät zählen, Landesliga).
 *
 * rosterVersion: Bei jeder Änderung der Turnerlisten einer Liga hier erhöhen.
 * Nach dem Update setzt die App die Turnernamen dieser Liga auf diesen Stand
 * zurück (eigene Änderungen der Nutzer werden dann überschrieben). Bereits
 * erfasste Wettkämpfe bleiben unverändert, weil sie die Namen selbst speichern.
 *
 * Wichtig: Die "id" einer Mannschaft nie ändern und nie doppelt vergeben
 * (auch nicht über Ligen hinweg), sonst verlieren bereits erfasste Wettkämpfe
 * die Zuordnung. Der Name darf jederzeit geändert werden.
 *
 * formerTeams: Mannschaften, die nicht mehr in der Liga turnen. Sie erscheinen
 * nirgends mehr zur Auswahl (Neuer Wettkampf, Mannschaften, Tabelle), ihr Name
 * bleibt aber für ältere, schon erfasste Wettkämpfe erhalten. Ihre id wird nie
 * neu vergeben – eine neue Mannschaft bekommt eine neue id.
 */
window.TEAM_CONFIG = {
  gymnastsPerTeam: 20,
  leagues: [
    {
      key: 'oberliga',
      name: 'WTB-Oberliga',
      short: 'Oberliga',
      model: 'score',
      rosterVersion: 2,
      teams: [
        {
          id: 'T1', name: 'KTS Mettingen',
          gymnasts: {
            1: 'Baar, Mats', 2: 'Brickwedde, Henning', 3: 'Stork, Elias', 4: 'Köhne, Tobias', 5: 'Meck, Bodo',
            6: 'Muck, Thure', 7: 'Weddehoff, Johann', 8: 'Dirkmann, Marlin', 9: 'von Wulfen, Philipp',
            10: 'von Wulfen, Stephan', 11: 'von Wulfen, Theo', 12: 'Langemeyer, Daniel', 13: 'Meck, Anton',
            15: 'Luck, Joshua', 16: 'Luck, Jonah', 17: 'Rohlmann, Marten', 18: 'Wagner, Jonas', 20: 'Reissfelder, Robert'
          }
        },
        {
          id: 'T2', name: 'TSV Kierspe 1',
          gymnasts: {
            1: 'Berg, Steffen', 2: 'Schmitter, Tim', 3: 'Brandts, Konrad', 5: 'Gundermann, Elias', 6: 'Langwald, Tobias',
            7: 'Meisel, Kevin Meik', 8: 'Scholz, Sam', 9: 'Ortolano, Marlon', 13: 'Ulbrich, Julian',
            14: 'Fischer, Alexander', 15: 'Pempe, Konrad', 16: 'Siegmund, Leon', 17: 'Schacht, Flynn'
          }
        },
        {
          id: 'T3', name: 'TZ Bochum-Witten',
          gymnasts: {
            1: 'Dörrsam, Julius', 2: 'Albuschat, Moritz', 3: 'Shilov, Miron', 4: 'Hagmann, Jan', 5: 'Boros, Bercel',
            6: 'Boros, Csanad', 7: 'Poerschke, Jona', 8: 'Mielke, Mats', 9: 'Reichert, Dominik', 10: 'Sandner, Jona',
            11: 'Schiller, Louis', 12: 'Alfermann, Michael', 13: 'Tisetzki, Roman', 14: 'Moscato, Alessandro'
          }
        },
        {
          id: 'T4', name: 'SG Paderborn',
          gymnasts: {
            1: 'Scholz, Oscar', 2: 'Pott, Felix', 3: 'Kirchhoff, Thomas', 4: 'Brüggemann, Moritz', 5: 'Jörgens, Marcel',
            6: 'Peters, Alejandro', 7: 'Josephs, Christian', 8: 'Köppen, Leandro', 9: 'Lemperle, Marc', 10: 'Renger, Tim',
            11: 'Reller, Sebastian', 12: 'Pieper, Thore', 13: 'Dmitrovic, Luka', 14: 'Genc, Jakob', 15: 'Geis, Markus'
          }
        },
        {
          id: 'T6', name: 'TG Geisweid/Eichen',
          gymnasts: {
            1: 'Daudrich, Michael', 2: 'Krämer, Mats', 3: 'Krämer, Fiete', 4: 'Daudrich, Leonard', 5: 'Kupferoth, Pontus',
            6: 'Formitschow, Julian', 7: 'Funk, Milian', 8: 'Jacob, Theo', 9: 'Klein, Tobias', 10: 'Lenders, Noah',
            11: 'Römer, Markus', 12: 'Valido, Fabio'
          }
        },
        {
          id: 'T7', name: 'KTV Dortmund',
          gymnasts: {
            1: 'Hellmich, Thomas', 2: 'Gangnus, Caspar', 3: 'Lell, Matthias', 4: 'König, Stefan', 5: 'Blaurock, Nick',
            6: 'Luig, Simon', 7: 'Schmitz, Robin', 8: 'Mönnig, Jan', 9: 'Schall, Alexander', 10: 'Schwab, Pan',
            11: 'Olenberg, Daniel', 12: 'Olenberg, Marcel', 13: 'Ledesma, Erick', 14: 'Brand, Cedrik', 15: 'Byrski, David',
            16: 'Gronbach, Lucas', 17: 'Hülsmann, Peer', 18: 'König, Koray'
          }
        }
        // 7. Platz frei (Saison 2026: sechs Mannschaften). Eine neue Mannschaft hier mit neuer id eintragen (z. B. 'T8').
      ],
      formerTeams: [
        { id: 'T5', name: 'SG Langenei-Kickenbach/Gleidorf' } // bis 2025 in der Oberliga
      ]
    },
    {
      key: 'landesliga',
      name: 'WTB-Landesliga',
      short: 'Landesliga',
      model: 'classic',
      rosterVersion: 2,
      teams: [
        {
          id: 'L2', name: 'TuS Leopoldshöhe 2',
          gymnasts: {
            1: 'Rößler, Diego', 2: 'Apelt, Tim', 3: 'Bieberstein, Matthias', 4: 'Fiß, Arne', 5: 'Zimmermann, Jan',
            6: 'Bahourmi, Lewis', 7: 'Sorin, Daniel', 8: 'Cech, David', 9: 'Schubert, Damian', 10: 'Koch, Mika'
          }
        },
        {
          id: 'L3', name: 'TV Jahn Plettenberg',
          gymnasts: {
            1: 'Schüßler, Philip', 2: 'Grewe, Jan', 3: 'Heßmer, Carl', 4: 'Rentrop, Sebastian', 5: 'Fischer, Dennis',
            6: 'Wicker, Jan', 7: 'Schmellenkamp, Jonas', 8: 'Föste, Jannis', 9: 'Grote, Linus', 10: 'Brill, Jonas',
            11: 'Wiedemann, Tyler', 12: 'Mahola, Denys', 13: 'Sosna, Damian', 14: 'Becker, Marlon'
          }
        },
        {
          id: 'L5', name: 'TuS Stockum',
          gymnasts: {
            1: 'Davidovich, Daniel', 2: 'Dorsch, Anthony', 3: 'Schiller, Louis', 4: 'Tisetzki, Roman', 5: 'Albuschat, Moritz',
            6: 'Heiler, Ben', 7: 'Kliem, Leon', 8: 'Lokas, Gabriel', 9: 'Werner, Patrick'
          }
        },
        {
          id: 'L6', name: 'SG Coesfeld',
          gymnasts: {
            1: 'Sandscheper, Simon', 2: 'König, Koray', 3: 'Hillers, Joachim', 4: 'Kondring, Daniel', 5: 'Jakob, Tim',
            6: 'Aydin, Kudret', 7: 'Gunt, Martin', 8: 'Kühn, Lian', 9: 'Lütke-Brochtrup, Mattis', 10: 'Werenbeck-Ueding, Vincent',
            11: 'Linke, Michael', 12: 'Fries, David', 13: 'Bitter, Danil'
          }
        },
        {
          id: 'L7', name: 'SG La-Ki/Gleidorf',
          gymnasts: {
            1: 'Krämer, Bastian', 2: 'Wüllner, Jannik', 3: 'Wilmes, Jakob', 4: 'Rosenkranz, Ricardo', 5: 'Wolf, Moritz',
            6: 'Harnacke, Roland', 7: 'Gleissner, Jan', 8: 'Gertner, Jan', 9: 'Kaiser, Daniel', 10: 'Gehle, Anton',
            11: 'Wilmes, Jonathan', 12: 'Boike, Eric'
          }
        }
        // Saison 2027: fünf Mannschaften (Meldungen vom 18.12.2026). Neue Mannschaften bekommen eine neue id (z. B. 'L8').
      ],
      formerTeams: [
        { id: 'L1', name: 'TSV Kierspe 2' },       // bis 2026 in der Landesliga
        { id: 'L4', name: 'SG Wünnenberg/Elsen' }  // bis 2026 in der Landesliga
      ]
    }
  ]
};
