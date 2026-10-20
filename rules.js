/*!
 * Entgender: Regeln zum Entfernen von Gendersprache (Deutsch)
 * Lizenz: GPL-3.0-only
 *
 * Wird sowohl im Content-Script, im Popup, auf der Optionsseite
 * als auch in den Node-Tests verwendet.
 */
(function (root) {
  'use strict';

  const P = String.raw;

  // ---------------------------------------------------------------------
  // Einstellungen
  // ---------------------------------------------------------------------

  const DEFAULT_SETTINGS = {
    enabled: true,
    onlyGerman: false,
    disabledSites: [],
    rules: { gap: true, doubles: true, determiners: true, articles: true, participles: true, abbreviations: true, phettberg: true, indefinite: false, oldTerms: false, oldTermsHarsh: false, anglicisms: false },
    skipQuotes: false,
    extendedView: false,
    highlight: false,
    customReplacements: '',
    ignoreWords: ''
  };

  function mergeSettings(s) {
    s = s || {};
    return {
      enabled: s.enabled !== false,
      onlyGerman: !!s.onlyGerman,
      disabledSites: Array.isArray(s.disabledSites) ? s.disabledSites.filter(Boolean) : [],
      rules: Object.assign({}, DEFAULT_SETTINGS.rules, s.rules || {}),
      skipQuotes: !!s.skipQuotes,
      extendedView: !!s.extendedView,
      highlight: !!s.highlight,
      customReplacements: typeof s.customReplacements === 'string' ? s.customReplacements : '',
      ignoreWords: typeof s.ignoreWords === 'string' ? s.ignoreWords : ''
    };
  }

  function siteMatches(list, host) {
    host = String(host || '').toLowerCase();
    return (list || []).some(function (d) {
      d = String(d).trim().toLowerCase();
      return d && (host === d || host.endsWith('.' + d));
    });
  }

  function escapeRegExp(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function parseCustom(text) {
    const out = [];
    String(text || '').split(/\r?\n/).forEach(function (line) {
      line = line.trim();
      if (!line || line[0] === '#') return;
      const m = line.match(/^(.+?)\s*(?:=|→|->)\s*(.*)$/);
      if (!m) return;
      const from = m[1].trim();
      const to = m[2].trim();
      if (!from) return;
      out.push({
        re: new RegExp(P`(?<![\p{L}])` + escapeRegExp(from) + P`(?![\p{L}])`, 'gu'),
        to: to
      });
    });
    return out;
  }

  function parseList(text) {
    return String(text || '').split(/[\r\n,]+/).map(function (x) { return x.trim(); }).filter(Boolean);
  }

  function buildOptions(settings) {
    const s = mergeSettings(settings);
    return {
      rules: s.rules,
      custom: parseCustom(s.customReplacements),
      ignore: parseList(s.ignoreWords),
      skipQuotes: s.skipQuotes,
      // Anglizismen wirken nur auf deutschen Seiten; wer die Optionen baut, setzt das je nach Seite
      german: false
    };
  }

  // ---------------------------------------------------------------------
  // Wortformen
  // ---------------------------------------------------------------------

  const IGNORE_STEMS = new Set([
    'Log', 'Sign', 'Check', 'Plug', 'Built', 'Linked', 'Opt', 'Drop', 'Zoom',
    'Außen', 'Aussen', 'Pop', 'Walk', 'Tap'
  ]);

  // DICT-BEGIN (erzeugt von tools/build_dict.py, nicht von Hand aendern)
  // Quelle: german-nouns (https://github.com/gambolputty/german-nouns), abgeleitet aus dem
  // deutschen Wiktionary, CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/).
  // Dieser Abschnitt ist eine bearbeitete Fassung und steht ebenfalls unter CC BY-SA 4.0.
  // Format: Stamm=Code, Code = "<Einzahl>/<Mehrzahl>", je "<n><Anhang>":
  // n Zeichen am Ende des Stamms entfernen, Anhang anfuegen.
  const DICT = {
    base: "0/0",
    rules: "g=0e/0en;k=0e/0en;n=0e/0en;p=0/0en;s=0e/0en;t=0/0en;w=0e/0en;z=0e/0en;ß=0e/0en;ad=0/0en;af=0/0en;al=0e/0en;av=0e/0en;eb=0/0e;ed=0/0e;ef=0/0s;ff=0e/0en;hr=0e/0en;hs=4achse/4achsen;id=0e/0en;ir=0e/0en;iv=0/0e;ld=0/0en;lf=0e/0en;ll=0e/0en;lt=3alt/0e;ng=0/0e;ol=0e/0en;om=0/0en;or=0/0en;ph=0/0en;rb=0e/0en;rd=0e/0en;rg=0/0en;rr=0/0en;th=0/0en;ur=0/0e;zt=4arzt/0e;äd=0e/0en;äf=2af/2afen;är=0/0e;ät=2at/0e;üd=2ude/2uden;ach=0e/0en;and=0/0en;art=0/0e;att=0e/0en;bot=0e/0en;ert=0e/0en;hrt=0e/0en;ind=0/0e;irt=0/0e;kar=0/0e;rch=0/0en;ron=0/0e;sar=0/0e;tar=0/0e;und=0/0e;ärr=3arr/3arren;öch=3och/0e;ött=3ott/0er;ünd=3und/3unde;hirt=0e/0en;kund=0e/0en;ander=0er/0er;bayer=0/0n;urier=0/0e;fizier=0/0e;letter=0er/0er",
    exceptions: "absteiger=0/0;aleut=0e/0en;angreifer=0/0;angsthäs=2ase/2asen;antiquar=0/0e;archivar=0/0e;asiat=0e/0en;aufsteiger=0/0;aussteiger=0/0;awar=0e/0en;bacchant=0/0en;bajuwar=0e/0en;balear=0er/0er;balkar=0e/0en;balt=0e/0en;bergsteiger=0/0;bischöf=2of/0e;boss=0/0es;botokud=0e/0en;brit=0e/0en;bulgar=0e/0en;burgherr=0/0n;burjat=0e/0en;bäuer=4auer/4auer;böhm=0e/0en;bürg=0e/0en;chant=0e/0en;chef=0/0s;clown=0/0s;dekan=0/0e;dolmetsch=0er/0er;domestik=0/0en;dächs=4achs/4achse;eifer=0er/0er;einsteiger=0/0;elch=0/0e;elev=0e/0en;fan=0/0s;firmpat=0e/0en;flam=0e/0en;fledder=0er/0er;fläm=2ame/2amen;flüster=0er/0er;französ=2ose/2osen;frei=0er/0er;frisör=0/0e;fränk=3anke/3anken;förder=0er/0er;füchs=4uchs/0e;füsilier=0/0e;gemahl=0/0e;gendarm=0/0en;greis=0/0e;griech=0e/0en;gäst=3ast/0e;herausforder=0er/0er;hero=0e/0en;herzog=0/2öge;hotelier=0/0s;hottentott=0e/0en;impfverweiger=0er/0er;ingusch=0e/0en;jakut=0e/0en;jeck=0/0en;jubilar=0/0e;justitiar=0/0e;justiziar=0/0e;juwelier=0/0e;kanonier=0/0e;kanut=0e/0en;kapitän=0/0e;kardinäl=2al/0e;kassier=0er/0er;katholik=0/0en;kaufmänn=3ann/0er;kelt=0e/0en;kieber=0er/0er;kimber=0/0n;kist=0e/0en;kleinbäuer=4auer/4auern;konsul=0/0n;kontrollor=0/0e;kosovar=0e/0en;kroat=0e/0en;kumpan=0/0e;kustod=0e/0en;kämmer=0er/0er;könig=0/0e;laot=0e/0en;lapp=0e/0en;leopard=0/0en;lett=0e/0en;magyar=0/0en;major=0/0e;malai=0e/0en;maskenverweiger=0er/0er;masur=0e/0en;mensch=0/0en;missionar=0/0e;missionär=2ar/2are;mohr=0/0en;moslem=0/0s;muselman=0/0en;muslim=0/0e;myanmar=0e/0en;märtyr=0er/0er;mäzen=0/0e;mönch=0/0e;nachkomm=0e/0en;nerd=0/0s;nichtmuslim=0/0e;niwch=0e/0en;nomad=0e/0en;osset=0e/0en;pantomim=0e/0en;passagier=0/0e;paukist=0/0en;pionier=0/0e;promovend=0/0en;päpst=4apst/0e;rajput=0e/0en;rebell=0/0en;referendar=0/0e;routinier=0/0s;ruander=0/0;ruder=0er/0er;sakristan=0/0e;schandbüb=2ube/2uben;schelm=0/0e;schofför=0/0e;schott=0e/0en;schuft=0/0e;schwed=0e/0en;schwäger=4ager/0;selkup=0e/0en;spion=0/0e;spitzbüb=2ube/2uben;star=0/0s;steiger=0er/0er;stotter=0er/0er;sultan=0/0e;tamil=0e/0en;tatar=0/0en;taufpat=0e/0en;tischnachbar=0/0n;tragöd=0e/0en;trotzkist=0/0en;tschech=0e/0en;tschuktsch=0e/0en;tschuwasch=0e/0en;tugendbold=0/0e;tyrann=0/0en;täub=0er/0er;udmurt=0e/0en;ugander=0/0;uigur=0e/0en;ungar=0/0n;vagabund=0/0en;vampir=0/0e;vereinskassier=0/0e;veteran=0/0en;vetter=0/0n;wend=0e/0en;westfäl=2ale/2alen;wilder=0er/0er;wucher=0er/0er;wölf=3olf/0e;zauber=0er/0er;zauder=0er/0er;zimber=0/0n;zimmer=0er/0er;zuliefer=0er/0er;zwerg=0/0e"
  };
  // DICT-END

  const DICT_EXC = new Map();
  const DICT_RULES = new Map();
  DICT.exceptions.split(';').forEach(function (e) { const i = e.indexOf('='); if (i > 0) DICT_EXC.set(e.slice(0, i), e.slice(i + 1)); });
  DICT.rules.split(';').forEach(function (e) { const i = e.indexOf('='); if (i > 0) DICT_RULES.set(e.slice(0, i), e.slice(i + 1)); });
  // Handgepflegte Nachträge, die vor dem Wörterbuch gelten (Wörter ohne -in-Paar im Wiktionary).
  [['beamt', '0er/0e'], ['nachbar', '0/0n'], ['bauer', '0/0n'], ['bäuer', '4auer/4auern'], ['pat', '0e/0en']].forEach(function (e) { DICT_EXC.set(e[0], e[1]); });
  const DICT_EXC_KEYS = Array.from(DICT_EXC.keys()).filter(function (k) { return k.length >= 4; })
    .sort(function (a, b) { return b.length - a.length; });

  // Gibt [Einzahl-Code, Mehrzahl-Code] für einen Stamm zurück: genauer Treffer, dann
  // Zusammensetzung über das letzte bekannte Wortteil, dann gelernte Endung.
  function dictCodes(stem) {
    const l = stem.toLowerCase();
    let c = DICT_EXC.get(l);
    if (c === undefined) {
      for (let i = 0; i < DICT_EXC_KEYS.length; i++) {
        const k = DICT_EXC_KEYS[i];
        if (k.length < l.length && l.endsWith(k)) { c = DICT_EXC.get(k); break; }
      }
    }
    if (c === undefined) {
      for (let n = Math.min(7, l.length); n > 0 && c === undefined; n--) c = DICT_RULES.get(l.slice(l.length - n));
    }
    return (c === undefined ? DICT.base : c).split('/');
  }

  function applyCode(stem, code) {
    const m = /^(\d+)(.*)$/.exec(code);
    const n = +m[1];
    if (!n && !m[2]) return stem;
    let add = m[2];
    if (n) {
      const first = stem.charAt(stem.length - n);
      const caps = stem.length > 1 && stem === stem.toUpperCase() && stem !== stem.toLowerCase();
      if (caps) add = add.toUpperCase();
      else if (first !== first.toLowerCase()) add = add.charAt(0).toUpperCase() + add.slice(1);
    } else if (stem.length > 1 && stem === stem.toUpperCase() && stem !== stem.toLowerCase()) {
      add = add.toUpperCase();
    }
    return stem.slice(0, stem.length - n) + add;
  }

  function singularMasc(stem) { return applyCode(stem, dictCodes(stem)[0]); }
  function pluralMasc(stem) { return applyCode(stem, dictCodes(stem)[1]); }

  function norm(s) {
    return s.toLowerCase().replace(/ä/g, 'a').replace(/ö/g, 'o').replace(/ü/g, 'u').replace(/ß/g, 'ss');
  }

  function related(masc, stem) {
    const a = norm(masc);
    const s = norm(stem);
    return s.length >= 3 && a.startsWith(s) && a.length - s.length <= 2;
  }

  function cap(s) {
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  const ART_FIX = { die: 'der', Die: 'Der', eine: 'ein', Eine: 'Ein' };
  function fixArt(a) {
    return Object.prototype.hasOwnProperty.call(ART_FIX, a) ? ART_FIX[a] : a;
  }

  function ignored(m, opts) {
    for (let i = 0; i < opts.ignore.length; i++) {
      if (m.indexOf(opts.ignore[i]) !== -1) return true;
    }
    return false;
  }

  // ---------------------------------------------------------------------
  // Muster
  // ---------------------------------------------------------------------

  // Alle Zeichen, die als Gender-Zeichen verwendet werden (Stern, Doppelpunkt, Unterstrich,
  // Mittelpunkte) samt typografischer Varianten.
  const MARK = P`*∗＊﹡⋆:：꞉_＿·•‧∙⋅`;
  const SEP = P`(?:[${MARK}]|\/-?|\()`;
  const FEM = P`(?:${SEP}?(innen|in)|(Innen|In))\)?`;
  const ART = P`(?:[Dd]er|[Dd]ie|[Dd]as|[Dd]en|[Dd]em|[Dd]es|[Ee]ine[mnrs]?|[Ee]in|[Aa]lle|[Aa]llen)`;
  const CONN = P`(?:und|oder|sowie|bzw\.|beziehungsweise|bzw)`;
  // Verbinder mit Leerzeichen oder Schrägstrich: "Lehrerin und Lehrer", "Lehrerin/Lehrer", "Ärztinnen / Ärzte"
  const CONNW = P`(?:\s+${CONN}\s+|\s*\/\s*)`;
  const DET = P`(?:[Jj]ed|[Ee]in|[Kk]ein|[Mm]ein|[Dd]ein|[Ss]ein|[Ii]hr|[Uu]nser|[Ee]ur|[Dd]ies|[Jj]en|[Ww]elch|[Mm]anch)`;
  const DET_SING = P`(?:[Ee]in|[Kk]ein|[Mm]ein|[Dd]ein|[Ss]ein|[Ii]hr|[Uu]nser|[Ee]ur)`;

  const reFemFirst = new RegExp(
    P`(?<![\p{L}])(?:(${ART})\s+)?(\p{Lu}\p{L}{2,}?)${FEM}${CONNW}(?:(${ART})\s+)?(\p{Lu}\p{L}*)`, 'gu');
  const reMascFirst = new RegExp(
    P`(?<![\p{L}])(?:(${ART})\s+)?(\p{Lu}\p{L}{2,})${CONNW}(?:(${ART})\s+)?(\p{Lu}\p{L}{2,}?)${FEM}(?![\p{L}])`, 'gu');

  // Ergänzungsstrich: "Sprachexpertinnen und -experten", "Lehrerin oder -lehrer"
  const reDash = new RegExp(
    P`(?<![\p{L}])(?:(${ART})\s+)?(\p{Lu}\p{L}{2,}?)(innen|in)\s+${CONN}\s+[\-\u2010\u2011\u2013]([\p{L}]{3,})(?![\p{L}])`, 'gu');

  const reCompoundSep = new RegExp(P`(?<=\p{Ll})(?:[${MARK}]|\/-?)innen(?=\p{Ll})`, 'gu');
  const reCompoundBI = new RegExp(P`(?<=\p{Ll})Innen(?=\p{Ll})`, 'gu');
  const reParen = new RegExp(P`(?<![\p{L}])(\p{Lu}\p{L}*)\(inn\)en(?![\p{L}])`, 'gu');
  const reGap = new RegExp(
    P`(?<![\p{L}])(?:([Dd]ie|[Ee]ine|[Dd]er|[Ee]iner)(\s+))?(\p{Lu}\p{L}*?)(?:(?:[${MARK}]|\/-?|\()(innen|in|INNEN|IN)\)?|(?<=\p{Ll})(Innen|In))(?![\p{L}])`, 'gu');
  // kleingeschrieben im Plural: lehrer:innen, kund*innen (nur mit längerem Stamm)
  const reGapLower = new RegExp(P`(?<![\p{L}\d_@.\/-])(\p{Ll}{4,}?)[*:](innen)(?![\p{L}])`, 'gu');

  const reDetEnd = new RegExp(P`(?<![\p{L}])(${DET})e(?:[${MARK}]|\/-?|\()([rnms])\)?(?![\p{L}])`, 'gu');
  const reDetBI = new RegExp(P`(?<![\p{L}])(${DET})e([RNMS])(?![\p{L}])`, 'gu');
  // Dativ: einem/r, einer/m, jedem*r, diesem:r, einemR ... werden zu -em
  const reDetCase = new RegExp(P`(?<![\p{L}])(${DET})(?:em|er)[${MARK}\/]([rm])(?![\p{L}])`, 'gu');
  const reDetCaseBI = new RegExp(P`(?<![\p{L}])(${DET})(?:em|er)([RM])(?![\p{L}])`, 'gu');
  // Adjektive und substantivierte Adjektive: Liebe*r, geehrte*r, Angestellte*n, LiebeR
  const reAdjEnd = new RegExp(P`(?<![\p{L}])(\p{L}{2,}?)e(?:[${MARK}]|\/-?|\()([rnms])\)?(?![\p{L}])`, 'gu');
  // Komma als Trenner ("Beschäftigte,r"): nur mit langem Stamm, damit normale Sätze unberührt bleiben
  const reAdjComma = new RegExp(P`(?<![\p{L}])(\p{Lu}\p{Ll}{4,}?)e,([rn])(?![\p{L}])`, 'gu');
  // GROSSBUCHSTABEN: VORSITZENDE*R, ANGESTELLTE(N)
  const reAdjCaps = new RegExp(P`(?<![\p{L}])(\p{Lu}{3,}?)E(?:[${MARK}]|\/-?|\()([RNMS])\)?(?![\p{L}])`, 'gu');
  const reAdjBI = new RegExp(P`(?<![\p{L}])(\p{Lu}\p{Ll}{2,}?)e([RNMS])(?![\p{L}])`, 'gu');
  // Hauptwörter, bei denen das e zum Wort gehört: "Experte*r" ist keine Endung
  const E_NOUNS = /(?:experte|kollege|kunde|bote|junge|zeuge|erbe)$/i;
  const reDetSing = new RegExp(P`(?<![\p{L}])(${DET_SING})(?:[${MARK}\/]e|\(e\)|E)(?![\p{L}])`, 'gu');

  const QUICK = new RegExp(
    P`[${MARK}\/(|]|\p{Ll}e,[rn](?![\p{L}])|(?:oder|und|bzw\.?)\s+(?:[Dd]ie|[Dd]er|[Ee]ine|[Ee]iner|[Kk]eine|[Jj]ede|[Dd]iese|[Ii]hr|[Ss]ein|[Ii]hm|[Dd]essen|[Dd]eren)|(?:[Dd]ie|[Dd]er|[Ee]ine|[Ee]iner|[Kk]eine|[Jj]ede|[Dd]iese|[Ii]hr|[Ii]hre|[Ss]ein|DIE|DER)\s+(?:oder|und|bzw\.?)\s|\p{Ll}[.’']in(?:nen)?(?![\p{L}])|(?<![\p{L}])(?:mensch|frau)(?![\p{L}])|\p{Ll}(?:Innen|In|E|R|N|M|S)(?!\p{L})|\p{Ll}Innen(?=\p{Ll})|in(?:nen)?\s+(?:und|oder|sowie|bzw|beziehungsweise)|(?:und|oder|sowie|bzw\.?|beziehungsweise)\s+(?:\p{L}+\s+)?\p{Lu}\p{L}*in(?:nen)?(?!\p{L})|\p{Lu}\p{L}*ende[nrsm]?(?![\p{L}])|\p{Lu}{3}\p{Lu}*ENDE[NRSM]?(?![\p{L}])`,
    'u');

  const QUICK_TERMS = new RegExp(
    P`[Gg]eflüchtet|Asylsuchend|Schutzsuchend|Behinderung|Beeinträchtigung|Erkrankung|Störung|[Aa]utis|bdachlos|ohnungslos|ohne\s+(?:Wohnung|Obdach|gesicherten|sicheren|legalen|festen)|[Tt]rans[ \-]|versklavt|sexualisierter|Rassismus|bleis|angleichende|Transition|Schwarz|PoC|POC|Colou?r|(?:Ein|Zu)wanderungsgeschichte|N[\-\u2010\u2011]Wort|Z[\-\u2010\u2011]Wort|Schokok|Paprika|ungarischer|Sinti|Roma|[*_]weiß`, 'u');

  function quickCheck(text) {
    return text.length >= 4 && QUICK.test(text);
  }

  // ---------------------------------------------------------------------
  // Regelgruppen
  // ---------------------------------------------------------------------

  // Nach bestimmtem Artikel gilt die schwache Endung: "der Angestellte*r" wird zu "der Angestellte",
  // "dem Angestellte*m" zu "dem Angestellten"; sonst die starke ("ein Angestellter", "Lieber").
  const WEAK_DET = /(?:^|[^\p{L}])(?:der|die|das|dem|den|des|dieser|diese|dieses|diesem|diesen|jeder|jede|jedes|jedem|jeden)\s+$/iu;
  function adjEnd(m, st, e, off, str) {
    if (E_NOUNS.test(st + 'e')) return m;
    if (WEAK_DET.test(str.slice(0, off))) {
      if (e === 'r') return st + 'e';
      if (e === 'm' || e === 's') return st + 'en';
    }
    return st + 'e' + e;
  }

  function determiners(t) {
    return t
      .replace(reDetCase, function (m, d) { return d + 'em'; })
      .replace(reDetCaseBI, function (m, d) { return d + 'em'; })
      .replace(reDetEnd, function (m, d, e) { return d + 'e' + e; })
      .replace(reDetBI, function (m, d, e) { return d + 'e' + e.toLowerCase(); })
      .replace(reAdjEnd, function (m, st, e, off, str) { return adjEnd(m, st, e, off, str); })
      .replace(reAdjBI, function (m, st, e, off, str) { return adjEnd(m, st, e.toLowerCase(), off, str); })
      .replace(reAdjComma, function (m, st, e, off, str) { return adjEnd(m, st, e, off, str); })
      .replace(reAdjCaps, function (m, st, e, off, str) {
        return adjEnd(m, st, e.toLowerCase(), off, str.slice(0, off).toLowerCase() + str.slice(off)).toUpperCase();
      })
      .replace(reDetSing, function (m, d) { return d; });
  }

  // Trennzeichen zwischen Artikel- und Pronomenpaaren: Schrägstrich oder Gender-Zeichen
  const PS = P`[\/${MARK}]`;
  const reArt = [
    [P`(?<![\p{L}])([Dd])(?:er[${MARK}][Dd]ie|ie[${MARK}][Dd]er)(?![\p{L}])`, '$1er'],
    [P`(?<![\p{L}])([Dd])(?:er${PS}[Dd]ie|ie${PS}[Dd]er)(?=\s+\p{L})`, '$1er'],
    [P`(?<![\p{L}])([Ee])in(?:${PS}[Ee]ine|e${PS}[Ee]in)(?=\s+\p{L})`, '$1in'],
    [P`(?<![\p{L}])([Dd])(?:em${PS}[Dd]er|er${PS}[Dd]em)(?=\s+\p{L})`, '$1em'],
    [P`(?<![\p{L}])([Dd])(?:es${PS}[Dd]er|er${PS}[Dd]es)(?=\s+\p{L})`, '$1es'],
    [P`(?<![\p{L}])([Dd])(?:en${PS}[Dd]ie|ie${PS}[Dd]en)(?=\s+\p{L})`, '$1en'],
    [P`(?<![\p{L}])([Ee])inem${PS}[Ee]iner(?=\s+\p{L})|(?<![\p{L}])([Ee])iner${PS}[Ee]inem(?=\s+\p{L})`,
      function (m, x, y) { return (x || y) + 'inem'; }],
    [P`(?<![\p{L}])([Ee])r${PS}[Ss]ie(?![\p{L}])`, '$1r'],
    [P`(?<![\p{L}])([Ss])ie${PS}[Ee]r(?![\p{L}])`, function (m, x) { return x === 'S' ? 'Er' : 'er'; }],
    [P`(?<![\p{L}])([Ii])hm${PS}[Ii]hr(?![\p{L}])`, '$1hm'],
    [P`(?<![\p{L}])([Ii])hn${PS}[Ss]ie(?![\p{L}])`, '$1hn'],
    [P`(?<![\p{L}])([Ss]ein)(e[mnrs]?)?${PS}[Ii]hr(?:e[mnrs]?)?(?![\p{L}])`, '$1$2']
  ].map(function (e) { return [new RegExp(e[0], 'gu'), e[1]]; });

  function articles(t) {
    for (let i = 0; i < reArt.length; i++) t = t.replace(reArt[i][0], reArt[i][1]);
    return t;
  }

  // ---------------------------------------------------------------------
  // Abkürzungen wie (m/w/d) in Stellenanzeigen
  // ---------------------------------------------------------------------

  const SL = P`\s*[\/|\\]\s*\*?`;
  // Erlaubte Angaben: zwei (m/w, w/m, m/f, f/m), drei oder vier Teile aus m, w, f, d, x, i, divers.
  // Zwei Teile wie m/d oder w/d bleiben stehen (Einheiten wie m/d = Meter pro Tag).
  const ABB_TWO = P`(?:[mw]${SL}[wm]|m${SL}f|f${SL}m)`;
  const ABB_MULTI = P`(?:(?:[mwf]|d)${SL}(?:[mwfdxi]|divers|diverse)(?:${SL}(?:[mwfdxi]|divers|diverse)){1,2})`;
  const ABB_WORDS = P`(?:gn|all genders|alle geschlechter|alle gender)`;
  const reAbbrBr = new RegExp(
    P`[ \t]*[(\[]\s*(?:${ABB_TWO}\*?|${ABB_MULTI}\*?|${ABB_WORDS})\s*[)\]]`, 'giu');
  // Ohne Klammern nur Dreiergruppen direkt hinter einem Wort: "Entwickler m/w/d"
  const reAbbrBare = new RegExp(
    P`(?<=[\p{L})])(?:[ \t]*[-–—|][ \t]*|[ \t]+)${ABB_MULTI}\*?(?![\p{L}\d\/|])`, 'giu');

  // ---------------------------------------------------------------------
  // Artikel- und Pronomenpaare: "der oder die Vorsitzende", "ihr/ihm", "dessen/deren"
  // ---------------------------------------------------------------------

  // männliche Form -> Fall/Art: 'n' verlangt -n am Adjektivnomen, 'r' die starke Endung -r
  const ART_M = { der: '', den: 'n', dem: 'n', des: 'n', ein: 'r', einen: 'n', einem: 'n', eines: 'n',
    kein: 'r', keinen: 'n', keinem: 'n', keines: 'n', jeder: '', jeden: 'n', jedem: 'n', dieser: '', diesen: 'n', diesem: 'n' };
  const ART_F = new Set(['die', 'eine', 'einer', 'keine', 'keiner', 'jede', 'jeder', 'diese', 'dieser']);
  const reArtPair = new RegExp(
    P`(?<![\p{L}])(\p{L}+)(\s+(?:oder|und|bzw\.?|beziehungsweise)\s+|\s*\/\s*)(\p{L}+)(\s+)(\p{Lu}\p{L}{3,}(?:[eE]|[eE][nN]|[eE][rR]))(?![\p{L}])`, 'gu');

  function artPairs(t, opts) {
    return t.replace(reArtPair, function (m, a, conn, b, sp, noun, offset, str) {
      if (ignored(m, opts)) return m;
      if (/in(?:nen)?$/.test(noun)) return m;
      const la = a.toLowerCase();
      const lb = b.toLowerCase();
      let masc;
      let fem;
      if (Object.prototype.hasOwnProperty.call(ART_M, la) && ART_F.has(lb) && la !== lb) { masc = a; fem = b; }
      else if (Object.prototype.hasOwnProperty.call(ART_M, lb) && ART_F.has(la) && la !== lb) { masc = b; fem = a; }
      else return m;
      // Genitiv/Dativ weiblich ("dem oder der"): männliche Form bleibt
      const kind = ART_M[masc.toLowerCase()];
      let n = noun;
      const upper = n.length > 1 && n === n.toUpperCase();
      if (/e$/i.test(n)) {
        if (kind === 'n') n += upper ? 'N' : 'n';
        else if (kind === 'r') n += upper ? 'R' : 'r';
      }
      const allCaps = a.length > 1 && a === a.toUpperCase();
      const out = allCaps ? masc.toUpperCase() : /^\p{Lu}/u.test(a) ? cap(masc.toLowerCase()) : masc;
      return out + sp + n;
    });
  }

  const PRON_MASC = /^(?:ihm|sein\p{L}*|dessen|ihr(?:em|en|es))$/iu;
  const PRON_ANY = /^(?:ihm|sein\p{L}*|dessen|deren|ihr\p{L}*)$/iu;
  const rePronPair = new RegExp(
    P`(?<![\p{L}])([Ii]hr\p{Ll}*|[Ss]ein\p{Ll}*|[Ii]hm|[Dd]essen|[Dd]eren)(?:[${MARK}\/])([Ii]hr\p{Ll}*|[Ss]ein\p{Ll}*|[Ii]hm|[Dd]essen|[Dd]eren)(?![\p{L}])`, 'gu');

  function pronounPairs(t, opts) {
    return t.replace(rePronPair, function (m, a, b) {
      if (ignored(m, opts)) return m;
      if (!PRON_ANY.test(a) || !PRON_ANY.test(b)) return m;
      const am = PRON_MASC.test(a);
      const bm = PRON_MASC.test(b);
      if (am === bm) return m;
      const pick = am ? a : b;
      return /^\p{Lu}/u.test(a) ? cap(pick) : pick;
    });
  }

  function abbreviations(t, opts) {
    t = t.replace(reAbbrBr, function (m) { return ignored(m, opts) ? m : ''; });
    t = t.replace(reAbbrBare, function (m) { return ignored(m, opts) ? m : ''; });
    return t;
  }

  // ---------------------------------------------------------------------
  // Unbestimmtes Pronomen: "mensch" und "frau" werden zu "man" (standardmäßig aus)
  // ---------------------------------------------------------------------

  const reManPair = new RegExp(
    P`(?<![\p{L}])([Mm]an|[Mm]ensch|[Ff]rau)(?:[\/${MARK}](?:[Mm]an|[Mm]ensch|[Ff]rau))+(?![\p{L}])`, 'gu');
  // Einzeln nur kleingeschrieben: großgeschrieben sind es Hauptwörter (Mensch, Frau).
  const reManSingle = new RegExp(P`(?<![\p{L}])(?:mensch|frau)(?![\p{L}])`, 'gu');

  function indefinite(t, opts) {
    t = t.replace(reManPair, function (m, first) {
      if (ignored(m, opts)) return m;
      const hasMan = /(?:^|[^\p{L}])[Mm]an(?![\p{L}])/u.test(m);
      if (/^\p{Lu}/u.test(first) && !hasMan) return m;
      return /^\p{Lu}/u.test(first) ? 'Man' : 'man';
    });
    return t.replace(reManSingle, function (m) { return ignored(m, opts) ? m : 'man'; });
  }

  // Wie String.replace, aber ein abgelehnter Treffer (Rückgabe null) verbraucht
  // nur sein erstes Zeichen. So wird ein echtes Paar, das mit dem abgelehnten
  // Treffer überlappt, trotzdem gefunden.
  function scan(re, t, fn) {
    re.lastIndex = 0;
    let out = '';
    let pos = 0;
    let m;
    while ((m = re.exec(t)) !== null) {
      const args = Array.prototype.slice.call(m);
      args.push(m.index, t);
      const r = fn.apply(null, args);
      if (r === null) { re.lastIndex = m.index + 1; continue; }
      out += t.slice(pos, m.index) + r;
      pos = m.index + m[0].length;
      re.lastIndex = pos;
    }
    return out + t.slice(pos);
  }

  function doubles(t, opts) {
    t = scan(reFemFirst, t, function (m, aArt, stem, inn, binn, bArt, B) {
      if (ignored(m, opts)) return null;
      if (!related(B, stem) || /in(?:nen)?$/i.test(B)) return null;
      const sing = (inn || binn).toLowerCase() === 'in';
      let art = bArt || aArt || '';
      if (aArt && !bArt && sing) art = fixArt(aArt);
      let res = art ? art + ' ' + B : B;
      if (aArt && bArt && /^\p{Lu}/u.test(aArt)) res = cap(res);
      return res;
    });
    t = scan(reDash, t, function (m, aArt, stem, inn, B) {
      if (ignored(m, opts)) return null;
      for (let k = 0; k < stem.length; k++) {
        if (!related(B, stem.slice(k))) continue;
        let res = stem.slice(0, k) + (k ? B : cap(B));
        const art = aArt && inn.toLowerCase() === 'in' ? fixArt(aArt) : aArt;
        if (art) res = art + ' ' + res;
        return res;
      }
      return null;
    });
    t = scan(reMascFirst, t, function (m, aArt, A, bArt, stem) {
      if (ignored(m, opts)) return null;
      if (!related(A, stem) || /in(?:nen)?$/i.test(A)) return null;
      return aArt ? aArt + ' ' + A : A;
    });
    return t;
  }

  // ---------------------------------------------------------------------
  // Fall bei Einzahlformen (einem Tutor, des Studenten, für Kollegen)
  // ---------------------------------------------------------------------

  const CASE_DET = {};
  [
    ['D', 'einem dem jedem diesem jenem welchem manchem keinem meinem deinem seinem ihrem unserem eurem'],
    ['A', 'einen den jeden diesen jenen welchen manchen keinen meinen deinen seinen ihren unseren euren'],
    ['G', 'eines des dieses jenes welches manches keines meines deines seines ihres unseres eures']
  ].forEach(function (e) {
    e[1].split(' ').forEach(function (w) { CASE_DET[w] = e[0]; });
  });
  const NOM_DET = new Set(['ein', 'der', 'kein', 'jeder', 'dieser', 'jener', 'welcher', 'mancher',
    'mein', 'dein', 'sein', 'ihr', 'unser', 'euer', 'jede', 'diese', 'jene', 'welche', 'manche',
    'keine', 'meine', 'deine', 'seine', 'ihre', 'unsere', 'eure', 'eine', 'die']);
  const ACC_PREP = new Set(['für', 'durch', 'gegen', 'ohne', 'um', 'bis', 'wider']);

  const WEAK_RE = new RegExp(
    '(?:e|ent|ant|ist|graf|graph|soph|krat|nom|narch|triarch|' +
    'kandidat|soldat|delegat|advokat|diplomat|pirat|primat|' +
    'mensch|held|fürst|prinz|architekt|kamerad|nachbar|bauer|herr)$');

  function lastWord(before) {
    const cut = before.split(reClauseCut).pop();
    const w = cut.trim().split(/\s+/).filter(Boolean);
    return w.length ? w[w.length - 1].toLowerCase() : '';
  }

  // Fall des folgenden Nomens aus Artikel oder Präposition davor.
  // 'D' Dativ, 'A' Akkusativ, 'G' Genitiv, null: Nominativ oder unklar.
  function singCase(before) {
    const cut = before.split(reClauseCut).pop();
    const words = cut.trim().split(/\s+/).filter(Boolean).slice(-3).reverse();
    let hops = 0;
    for (let i = 0; i < words.length; i++) {
      const l = words[i].toLowerCase();
      if (Object.prototype.hasOwnProperty.call(CASE_DET, l)) return CASE_DET[l];
      if (NOM_DET.has(l)) return null;
      if (DAT_PREP.has(l)) return 'D';
      if (GEN_PREP.has(l)) return 'G';
      if (ACC_PREP.has(l)) return 'A';
      const adjLike = /^\p{Ll}{3,}(?:e|en|er|es|em)$/u.test(words[i]);
      if (!adjLike || ++hops > 1) break;
    }
    return null;
  }

  // Dativ Plural: nur bei klarem Auslöser (den, allen, mit, von ...), ein Adjektiv dazwischen ist erlaubt.
  function pluralDative(before) {
    const cut = before.split(reClauseCut).pop();
    const words = cut.trim().split(/\s+/).filter(Boolean).slice(-2).reverse();
    if (!words.length) return false;
    const w0 = words[0].toLowerCase();
    if (DAT_DET.has(w0) || DAT_PREP.has(w0)) return true;
    if (words.length > 1 && /^\p{Ll}{3,}en$/u.test(words[0])) {
      const w1 = words[1].toLowerCase();
      return DAT_DET.has(w1) || DAT_PREP.has(w1);
    }
    return false;
  }

  function dativePlural(word) {
    return /[ns]$/i.test(word) ? word : word + 'n';
  }

  function inflect(word, cs) {
    if (!cs) return word;
    if (word.length > 1 && word === word.toUpperCase() && word !== word.toLowerCase()) return inflect(word.toLowerCase(), cs).toUpperCase();
    const l = word.toLowerCase();
    if (WEAK_RE.test(l)) {
      return /(?:e|nachbar|bauer|herr)$/.test(l) ? word + 'n' : word + 'en';
    }
    if (cs !== 'G') return word;
    return word + (/(?:[sßxz]|sch|arzt|gast|anwalt|freund|feind)$/.test(l) ? 'es' : 's');
  }

  function matchCase(orig, s) {
    return /^\p{Lu}/u.test(orig) ? cap(s) : s;
  }

  // Maler.innen, Maler’innen: Punkt oder Apostroph als Trenner, nur mit Großbuchstaben davor
  const reDotMark = /(?<![\p{L}])(\p{Lu}\p{Ll}{2,})[.’'](innen|in)(?![\p{L}])/gu;

  // Leerzeichen um das Zeichen herum ("Physiotherapeut *in", "Physiotherapeut* in"): zusammenziehen
  const reSpaceBefore = /(?<=\p{L}{4})[ \t\u00a0]+([*∗＊_\/])[ \t\u00a0]*(?=in(?:nen)?(?![\p{L}]))/gu;
  const reSpaceAfter = /(?<=\p{L}{4}[*∗＊_\/])[ \t\u00a0]+(?=in(?:nen)?(?![\p{L}]))/gu;

  // Kaufmann:frau, Kauffrau/mann, Kaufmänner:frauen: Berufe auf -mann/-frau
  const reMannFrau = new RegExp(P`(?<![\p{L}])(\p{L}{2,}(?:mann|männer))(s?)[${MARK}\/]-?[Ff]rau(?:en|s)?(?![\p{L}])`, 'gu');
  const reFrauMann = new RegExp(P`(?<![\p{L}])(\p{L}{2,})(?:frau|frauen)[${MARK}\/]-?(?:mann|männer)(s?)(?![\p{L}])`, 'gu');
  function mannFrau(t, opts) {
    t = t.replace(reMannFrau, function (m, w, g) { return ignored(m, opts) ? m : w + g; });
    return t.replace(reFrauMann, function (m, stem, g, off, str) {
      if (ignored(m, opts)) return m;
      return stem + (/frauen/.test(m.slice(stem.length, stem.length + 6)) ? 'männer' : 'mann') + g;
    });
  }

  function gap(t, opts) {
    t = mannFrau(t, opts);
    t = t.replace(/(?<=\p{L}{3}\/)(In|Innen)(?![\p{L}])/gu, function (m) { return m.toLowerCase(); });
    t = t.replace(reSpaceBefore, '$1').replace(reSpaceAfter, '');
    t = t.replace(reDotMark, '$1*$2');
    t = t.replace(reCompoundSep, '').replace(reCompoundBI, '');
    t = t.replace(reParen, function (m, stem, offset, str) {
      if (ignored(m, opts) || IGNORE_STEMS.has(stem) || stem.length < 3) return m;
      const w = pluralMasc(stem);
      return pluralDative(str.slice(0, offset)) ? dativePlural(w) : w;
    });
    t = t.replace(reGapLower, function (m, stem, g, offset, str) {
      if (ignored(m, opts)) return m;
      const w = pluralMasc(stem);
      return pluralDative(str.slice(0, offset)) ? dativePlural(w) : w;
    });
    t = t.replace(reGap, function (m, art, sp, stem, g1, g2, offset, str) {
      if (ignored(m, opts) || IGNORE_STEMS.has(stem) || stem.length < 3) return m;
      const caps = stem.length > 1 && stem === stem.toUpperCase() && stem !== stem.toLowerCase();
      if ((g1 === 'INNEN' || g1 === 'IN') && !caps) return m;
      const plural = (g1 || g2).toLowerCase() === 'innen';
      if (plural) {
        let w = pluralMasc(stem);
        if (art && /beamte$/i.test(w)) w += caps ? 'N' : 'n';
        if (!art && pluralDative(str.slice(0, offset))) w = dativePlural(w);
        return (art ? art + sp : '') + w;
      }
      const before = str.slice(0, offset);
      let word = singularMasc(stem);
      if (art && /beamter$/i.test(word) && /^(?:die|der)$/i.test(art)) word = word.slice(0, -1);
      let cs = null;
      let outArt = '';
      if (art) {
        const a = art.toLowerCase();
        const prev = lastWord(before);
        if (a === 'die' || a === 'eine') {
          if (ACC_PREP.has(prev)) { cs = 'A'; outArt = matchCase(art, a === 'die' ? 'den' : 'einen'); }
          else outArt = fixArt(art);
        } else if (DAT_PREP.has(prev)) {
          cs = 'D'; outArt = matchCase(art, a === 'der' ? 'dem' : 'einem');
        } else if (GEN_PREP.has(prev)) {
          cs = 'G'; outArt = matchCase(art, a === 'der' ? 'des' : 'eines');
        } else outArt = art;
        return outArt + sp + inflect(word, cs);
      }
      return inflect(word, singCase(before));
    });
    return t;
  }

  // ---------------------------------------------------------------------
  // Substantivierte Partizipien (Studierende, Zuschauende, ...)
  // ---------------------------------------------------------------------
  //
  // Ersetzt werden nur großgeschriebene Formen, die als Personenbezeichnung im
  // Plural erkennbar sind. Kleingeschriebene Adjektive ("die studierende
  // Tochter"), weibliche Einzahl ("die Studierende", "eine Studierende"),
  // männliche Einzahl ("ein Studierender") und Titel wie "Studierende Frauen"
  // bleiben unverändert. Nur Wörter aus der Liste werden angefasst.

  // [Wortstamm, Berufs-/Personenbezeichnung, Art]
  // Art 'n': n-Deklination (Plural auf -en), Art 'er': -er-Nomen (Dativ Plural auf -n)
  const PART_ROOTS = [
    ['studier', 'student', 'n'], ['demonstrier', 'demonstrant', 'n'],
    ['teilnehm', 'teilnehmer', 'er'], ['zuschau', 'zuschauer', 'er'],
    ['mitarbeit', 'mitarbeiter', 'er'], ['lehr', 'lehrer', 'er'],
    ['forsch', 'forscher', 'er'], ['les', 'leser', 'er'], ['nutz', 'nutzer', 'er'],
    ['besuch', 'besucher', 'er'], ['wähl', 'wähler', 'er'], ['fahr', 'fahrer', 'er'],
    ['verkauf', 'verkäufer', 'er'], ['kauf', 'käufer', 'er'], ['spiel', 'spieler', 'er'],
    ['hör', 'hörer', 'er'], ['zuhör', 'zuhörer', 'er'], ['pfleg', 'pfleger', 'er'],
    ['sprech', 'sprecher', 'er'], ['schreib', 'schreiber', 'er'], ['leit', 'leiter', 'er'],
    ['berat', 'berater', 'er'], ['prüf', 'prüfer', 'er'], ['bewerb', 'bewerber', 'er'],
    ['anbiet', 'anbieter', 'er'], ['verbrauch', 'verbraucher', 'er'],
    ['verwalt', 'verwalter', 'er'], ['vermiet', 'vermieter', 'er'], ['miet', 'mieter', 'er'],
    ['bewohn', 'bewohner', 'er'], ['entwickl', 'entwickler', 'er'],
    ['programmier', 'programmierer', 'er'], ['gründ', 'gründer', 'er'],
    ['ausbild', 'ausbilder', 'er'], ['bearbeit', 'bearbeiter', 'er'],
    ['wander', 'wanderer', 'er'], ['lern', 'lerner', 'er'],
    ['betreu', 'betreuer', 'er'], ['spend', 'spender', 'er'], ['geb', 'geber', 'er'],
    ['zahl', 'zahler', 'er'], ['stell', 'steller', 'er'], ['nehm', 'nehmer', 'er'],
    ['abonnier', 'abonnent', 'n'], ['absolvier', 'absolvent', 'n'], ['dozier', 'dozent', 'n'],
    ['konsumier', 'konsument', 'n'], ['referier', 'referent', 'n'], ['rezensier', 'rezensent', 'n'],
    ['unterstütz', 'unterstützer', 'er'], ['veranstalt', 'veranstalter', 'er']
  ];
  // Wörter, die zufällig auf einen Wortstamm enden, aber etwas anderes bedeuten.
  const PART_IGNORE_BASES = new Set(['zugehör', 'angehör', 'gehör', 'dazugehör', 'mitgehör']);

  // Wörter vor dem Partizip, die über Zahl und Fall entscheiden.
  const PL_ONLY = new Set(['alle', 'viele', 'einige', 'mehrere', 'zahlreiche', 'wenige', 'beide',
    'sämtliche', 'manche', 'andere', 'weitere', 'solche', 'etliche', 'diverse', 'verschiedene']);
  const SG_OR_PL = new Set(['die', 'diese', 'jene', 'welche', 'meine', 'deine', 'seine', 'ihre',
    'unsere', 'eure', 'keine']);
  const DAT_DET = new Set(['den', 'allen', 'vielen', 'einigen', 'mehreren', 'zahlreichen',
    'wenigen', 'beiden', 'manchen', 'anderen', 'weiteren', 'solchen', 'diesen', 'jenen', 'meinen',
    'deinen', 'seinen', 'ihren', 'unseren', 'euren', 'keinen', 'etlichen', 'diversen',
    'verschiedenen']);
  const GEN_DET = new Set(['der', 'aller', 'vieler', 'einiger', 'mehrerer', 'zahlreicher',
    'weniger', 'beider', 'mancher', 'anderer', 'weiterer', 'solcher', 'dieser', 'jener', 'meiner',
    'deiner', 'seiner', 'ihrer', 'unserer', 'eurer', 'keiner', 'etlicher', 'diverser',
    'verschiedener']);
  const SING_DET = new Set(['ein', 'eine', 'einem', 'einer', 'eines', 'einen', 'kein', 'jede',
    'jeder', 'jedem', 'jeden', 'jedes', 'dem', 'des', 'dieses', 'diesem', 'jenes', 'jenem', 'mein',
    'dein', 'sein', 'ihr', 'unser', 'euer', 'meinem', 'deinem', 'seinem', 'ihrem', 'unserem',
    'eurem']);
  const DAT_PREP = new Set(['mit', 'von', 'bei', 'aus', 'nach', 'zu', 'seit', 'gegenüber', 'samt',
    'nebst']);
  const GEN_PREP = new Set(['wegen', 'trotz', 'während', 'statt', 'anstatt', 'aufgrund',
    'innerhalb', 'außerhalb', 'angesichts']);
  const COPULA = new Set(['ist', 'war', 'bin', 'bist', 'wird', 'wurde', 'bleibt', 'blieb']);

  const rePart = new RegExp(P`(?<![\p{L}])(\p{Lu}\p{L}*?)(ende[nrsm]?)(?![\p{L}])`, 'gu');
  const reCapNext = new RegExp(P`^\s+\p{Lu}`, 'u');
  const reClauseCut = /[.!?:;,()"“„\n–—]/;

  function partCase(before, suffix) {
    const cut = before.split(reClauseCut).pop();
    const words = cut.trim().split(/\s+/).filter(Boolean).slice(-3).reverse();
    let hops = 0;
    for (let i = 0; i < words.length; i++) {
      const w = words[i].toLowerCase();
      if (COPULA.has(w)) return null;
      if (SING_DET.has(w)) return null;
      if (PL_ONLY.has(w)) return suffix === 'ender' ? 'G' : 'N';
      if (SG_OR_PL.has(w)) return suffix === 'enden' ? 'N' : null;
      if (DAT_DET.has(w)) return suffix === 'enden' ? 'D' : null;
      if (GEN_DET.has(w)) return suffix === 'enden' ? 'G' : null;
      if (DAT_PREP.has(w)) return suffix === 'enden' ? 'D' : null;
      if (GEN_PREP.has(w)) return (suffix === 'enden' || suffix === 'ender') ? 'G' : null;
      // Zwischenwörter: nur kleingeschriebene, adjektivartige Wörter überspringen.
      const adjLike = /^\p{Ll}{3,}(?:e|en|er|es|em)$/u.test(words[i]);
      if (!adjLike || ++hops > 2) break;
    }
    if (suffix === 'ende') return 'N';
    if (suffix === 'enden') return 'D';
    if (suffix === 'ender') return 'G';
    return null;
  }

  const rePartCaps = new RegExp(P`(?<![\p{L}])(\p{Lu}{3,}?)(ENDE[NRSM]?)(?![\p{L}])`, 'gu');
  function participles(t, opts) {
    t = t.replace(rePartCaps, function (m, base, suffix, offset, str) {
      if (ignored(m, opts)) return m;
      const r = participlesOne(m, cap(base.toLowerCase()), suffix.toLowerCase(), offset, str);
      return r === m ? m : r.toUpperCase();
    });
    return t.replace(rePart, function (m, base, suffix, offset, str) {
      return participlesOne(m, base, suffix, offset, str, opts);
    });
  }
  function participlesOne(m, base, suffix, offset, str, opts) {
    {
      if (opts && ignored(m, opts)) return m;
      const lower = base.toLowerCase();
      if (PART_IGNORE_BASES.has(lower)) return m;
      let best = null;
      for (let i = 0; i < PART_ROOTS.length; i++) {
        if (lower.endsWith(PART_ROOTS[i][0]) &&
            (!best || PART_ROOTS[i][0].length > best[0].length)) best = PART_ROOTS[i];
      }
      if (!best) return m;
      if (reCapNext.test(str.slice(offset + m.length))) return m;
      const cls = partCase(str.slice(0, offset), suffix);
      if (!cls) return m;
      const prefix = base.slice(0, base.length - best[0].length);
      let agent = best[2] === 'n' ? best[1] + 'en' : best[1];
      if (best[2] === 'er' && cls === 'D') agent += 'n';
      return prefix + (prefix ? agent : cap(agent));
    }
  }

  // ---------------------------------------------------------------------
  // Ältere Begriffe wiederherstellen (standardmäßig aus)
  // ---------------------------------------------------------------------
  //
  // oldTerms:       Flüchtlinge, Behinderte, Obdachlose, Migrationshintergrund usw.
  // oldTermsHarsh:  Begriffe, die heute als abwertend gelten (Neger, Zigeuner ...),
  //                 getrennt schaltbar.
  // Der Fall (Nominativ, Dativ ...) wird wie bei den Partizipien aus Artikel oder
  // Präposition davor erschlossen. Bei Einzahl oder unklarem Fall bleibt der Text stehen.

  const T_SG = new Set(['ein', 'eine', 'einem', 'einer', 'eines', 'einen', 'kein', 'keinem', 'keiner',
    'keines', 'jede', 'jeder', 'jedem', 'jeden', 'jedes', 'dem', 'des', 'dieses', 'diesem', 'jenes',
    'jenem', 'mein', 'dein', 'sein', 'ihr', 'unser', 'euer', 'meinem', 'deinem', 'seinem', 'ihrem',
    'unserem', 'eurem']);
  const T_WEAK = new Set(['die', 'diese', 'jene', 'welche', 'alle', 'beide', 'meine', 'deine', 'seine',
    'ihre', 'unsere', 'eure', 'keine', 'sämtliche']);
  const T_WEAKDAT = new Set(['den', 'allen', 'diesen', 'jenen', 'beiden', 'meinen', 'deinen', 'seinen',
    'ihren', 'unseren', 'euren', 'keinen']);
  const T_WEAKGEN = new Set(['der', 'aller', 'dieser', 'jener', 'beider', 'meiner', 'deiner', 'seiner',
    'ihrer', 'unserer', 'eurer', 'keiner']);
  const T_STRONG = new Set(['viele', 'einige', 'mehrere', 'wenige', 'zahlreiche', 'etliche', 'andere',
    'weitere', 'manche', 'diverse', 'verschiedene', 'solche']);
  const T_DAT = new Set(['vielen', 'einigen', 'mehreren', 'wenigen', 'zahlreichen', 'etlichen', 'anderen',
    'weiteren', 'manchen', 'diversen', 'verschiedenen', 'solchen']);
  const T_GEN = new Set(['vieler', 'einiger', 'mehrerer', 'weniger', 'zahlreicher', 'etlicher',
    'anderer', 'weiterer', 'mancher', 'diverser', 'verschiedener', 'solcher']);

  function termCtx(before) {
    const cut = before.split(reClauseCut).pop();
    const words = cut.trim().split(/\s+/).filter(Boolean).slice(-3).reverse();
    let hops = 0;
    for (let i = 0; i < words.length; i++) {
      const l = words[i].toLowerCase();
      if (T_SG.has(l)) return 'sg';
      if (T_WEAK.has(l)) return 'weak';
      if (T_WEAKDAT.has(l)) return 'weakdat';
      if (T_WEAKGEN.has(l)) return 'weakgen';
      if (T_STRONG.has(l)) return 'strong';
      if (T_DAT.has(l) || DAT_PREP.has(l)) return 'dat';
      if (T_GEN.has(l) || GEN_PREP.has(l)) return 'gen';
      const adjLike = /^\p{Ll}{3,}(?:e|en|er|es|em)$/u.test(words[i]);
      if (!adjLike || ++hops > 2) break;
    }
    return 'bare';
  }

  function isDative(kind) { return kind === 'dat' || kind === 'weakdat'; }

  // Adjektivendung beim Hauptwort-Adjektiv (Behinderte, die Behinderten, mit Behinderten, wegen Behinderter)
  function adjEnding(kind) {
    if (kind === 'gen') return 'er';
    if (kind === 'strong' || kind === 'bare') return 'e';
    return 'en';
  }

  function startsSentence(str, offset) {
    const head = str.slice(0, offset).replace(/[„“"»›‚'’(\[]+\s*$/u, '');
    return /^\s*$/.test(head) || /[.!?…]\s*$/.test(head) || /\n\s*$/.test(head);
  }

  function lowerStart(s, str, offset) {
    return startsSentence(str, offset) ? cap(s) : s;
  }

  function nounDative(word) { return /[ns]$/i.test(word) ? word : word + 'n'; }

  // Ruft fn(groups, offset, str) für jeden Treffer auf (Rückgabe null: Treffer unverändert lassen).
  function termReplace(t, re, opts, fn) {
    return t.replace(re, function () {
      const a = arguments;
      const m = a[0];
      if (ignored(m, opts)) return m;
      const r = fn(Array.prototype.slice.call(a, 0, a.length - 2), a[a.length - 2], a[a.length - 1]);
      return r === null || r === undefined ? m : r;
    });
  }

  const NO = P`(?<![\p{L}\-])`;
  const END = P`(?![\p{L}])`;
  const reCapAfter = new RegExp(P`^\s+\p{Lu}`, 'u');

  // Hauptwort-Quellen aus Adjektiv: Geflüchtete, Asylsuchende ... (nur Mehrzahl)
  function nominalPlural(g, offset, str, matchLen) {
    const suffix = { e: 'e', en: 'n', er: 'r' }[g[1]];
    if (matchLen >= 0 && reCapAfter.test(str.slice(offset + matchLen))) return null; // "Geflüchtete Familien": Adjektiv
    const kind = termCtx(str.slice(0, offset));
    if (kind === 'sg') return null;
    if (suffix === 'e' && kind === 'weak') return null;     // "die Geflüchtete": Einzahl, weiblich
    if (suffix === 'r' && kind !== 'gen') return null;      // "Geflüchteter": Einzahl, männlich
    if (suffix === 'e' && (kind === 'dat' || kind === 'weakdat' || kind === 'weakgen')) return null;
    return { kind: kind, dative: isDative(kind) || (suffix === 'n' && kind === 'bare') };
  }

  // Quelle "... Menschen": nur Mehrzahl
  function phrasePlural(str, offset) {
    const kind = termCtx(str.slice(0, offset));
    return kind === 'sg' ? null : kind;
  }

  const OLD_TERMS = [];

  function addPhrase(source, build) {
    OLD_TERMS.push([new RegExp(source, 'gu'), build]);
  }

  // Substantiviertes Adjektiv als Ziel: stem + Endung (Behindert -> Behinderte)
  function adjTarget(stem) {
    return function (g, offset, str) {
      const kind = phrasePlural(str, offset);
      if (!kind) return null;
      const word = stem + adjEnding(kind);
      return /^\p{Ll}/u.test(word) ? lowerStart(word, str, offset) : word;
    };
  }

  function nounTarget(sing, dat) {
    return function (g, offset, str) {
      const kind = phrasePlural(str, offset);
      if (!kind) return null;
      return isDative(kind) ? dat : sing;
    };
  }

  function adjNounTarget(adj, noun) {
    return function (g, offset, str) {
      const kind = phrasePlural(str, offset);
      if (!kind) return null;
      return lowerStart(adj + adjEnding(kind) + ' ' + noun, str, offset);
    };
  }

  // Hauptwort aus Adjektiv-Mehrzahl
  function nominalTarget(sing, dat, noCapCheck) {
    return function (g, offset, str) {
      const r = nominalPlural(g, offset, str, noCapCheck ? -1 : g[0].length);
      if (!r) return null;
      return r.dative ? dat : sing;
    };
  }

  // --- einfache Ersetzungen ohne Beugung ---
  const SIMPLE_TERMS = [
    [P`${NO}[Aa]bleismus${END}`, 'Behindertenfeindlichkeit'],
    [P`${NO}([Aa])bleistisch(\p{Ll}*)${END}`, function (g) {
      return (g[1] === 'A' ? 'B' : 'b') + 'ehindertenfeindlich' + g[2];
    }],
    [P`(?<![\p{L}\-])[Gg]eschlechtsangleichende[n]?\s+Maßnahme(n)?${END}`, function (g) {
      return 'Geschlechtsumwandlung' + (g[1] ? 'en' : '');
    }]
  ].map(function (e) { return [new RegExp(e[0], 'gu'), e[1]]; });

  // --- Nominalphrasen ---
  addPhrase(P`${NO}[Gg]eflüchtet(?:e|en)\s+Menschen${END}`, nounTarget('Flüchtlinge', 'Flüchtlingen'));
  addPhrase(P`${NO}Geflüchtet(e|en|er)${END}`, nominalTarget('Flüchtlinge', 'Flüchtlingen'));
  addPhrase(P`${NO}(?:Asyl|Schutz)suchend(e|en|er)${END}`, nominalTarget('Asylanten', 'Asylanten'));
  addPhrase(P`${NO}[Mm]enschen\s+mit\s+(?:einer\s+)?Behinderung(?:en)?${END}`, adjTarget('Behindert'));
  addPhrase(P`${NO}[Mm]enschen\s+mit\s+(?:einer\s+)?intellektuelle[rn]\s+Beeinträchtigung(?:en)?${END}`,
    function (g, offset, str) {
      const kind = phrasePlural(str, offset);
      if (!kind) return null;
      return lowerStart('geistig Behindert' + adjEnding(kind), str, offset);
    });
  addPhrase(P`${NO}(?:[Aa]utistische[n]?\s+Menschen|[Mm]enschen\s+mit\s+Autismus)${END}`,
    nounTarget('Autisten', 'Autisten'));
  addPhrase(P`${NO}[Mm]enschen\s+mit\s+(?:einer\s+)?psychische[rn]\s+(?:Erkrankung|Störung)(?:en)?${END}`,
    function (g, offset, str) {
      const kind = phrasePlural(str, offset);
      if (!kind) return null;
      return lowerStart('psychisch Krank' + adjEnding(kind), str, offset);
    });
  addPhrase(P`${NO}(?:[Oo]bdachlose[n]?\s+Menschen|[Ww]ohnungslose[n]?\s+Menschen|[Mm]enschen\s+ohne\s+(?:festen\s+)?(?:Wohnung|Obdach|Wohnsitz))${END}`,
    adjTarget('Obdachlos'));
  addPhrase(P`${NO}[Mm]enschen\s+ohne\s+(?:gesicherten|sicheren|legalen)\s+Aufenthalts(?:status|titel)${END}`,
    adjNounTarget('illegal', 'Migranten'));
  addPhrase(P`${NO}[Tt]rans[ \-](?:Menschen|Personen)${END}`, adjTarget('Transsexuell'));
  addPhrase(P`${NO}[Vv]ersklavte[n]?\s+Menschen${END}`, nounTarget('Sklaven', 'Sklaven'));
  addPhrase(P`${NO}(?:[Bb]etroffen|[Üü]berlebend)(e|en|er)\s+(?:von\s+)?sexualisierter\s+Gewalt${END}`,
    nominalTarget('Vergewaltigungsopfer', 'Vergewaltigungsopfern', true));
  addPhrase(P`${NO}[Vv]on\s+Rassismus\s+betroffene[n]?\s+Menschen${END}`,
    nounTarget('Opfer von Rassismus', 'Opfern von Rassismus'));
  addPhrase(P`${NO}(?:BI[_*:+ \-]?(?:PoCs?|POCs?)|B[_*:+ \-]?(?:PoCs?|POCs?)|PoCs?|POCs?|People\s+of\s+Colou?r|Person\s+of\s+Colou?r)(?![\p{L}\-])`,
    function (g, offset, str) {
      // "PoC" kann auch "Proof of Concept" heißen
      if (/(?:[Pp]roof[ \-]of[ \-][Cc]oncept|Konzeptnachweis|[Ee]xploit|Schwachstelle|Sicherheitslücke|CVE-)/.test(str)) return null;
      const kind = phrasePlural(str, offset);
      if (!kind) return null;
      // BIPoC: nichtweiße Menschen, BPoC: Schwarze, PoC / People of Color: Farbige
      if (/^BI/.test(g[0])) return lowerStart('nichtweiß' + adjEnding(kind) + ' Menschen', str, offset);
      return (/^B/.test(g[0]) ? 'Schwarz' : 'Farbig') + adjEnding(kind);
    });

  // Einwanderungsgeschichte -> Migrationshintergrund (weiblich wird männlich, Artikel passt sich an)
  const FEM_BASE = { die: 'd', eine: 'ein', keine: 'kein', meine: 'mein', deine: 'dein', seine: 'sein',
    ihre: 'ihr', unsere: 'unser', eure: 'euer' };
  const FEM_BASE_ER = { der: 'd', einer: 'ein', keiner: 'kein', meiner: 'mein', deiner: 'dein',
    seiner: 'sein', ihrer: 'ihr', unserer: 'unser', eurer: 'euer' };
  function mascForm(base, c) {
    if (base === 'd') return { nom: 'der', acc: 'den', dat: 'dem', gen: 'des' }[c];
    const e = base === 'euer' && c !== 'nom' ? 'eur' : base;
    return e + { nom: '', acc: 'en', dat: 'em', gen: 'es' }[c];
  }
  const FEM_ART = '[Dd]ie|[Ee]ine|[Kk]eine|[Mm]eine|[Dd]eine|[Ss]eine|[Ii]hre|[Uu]nsere|[Ee]ure|' +
    '[Dd]er|[Ee]iner|[Kk]einer|[Mm]einer|[Dd]einer|[Ss]einer|[Ii]hrer|[Uu]nserer|[Ee]urer';
  addPhrase(P`${NO}(?:(${FEM_ART})\s+)?(?:Einwanderungs|Zuwanderungs)geschichte${END}`, function (g, offset, str) {
    const art = g[1];
    const prev = lastWord(str.slice(0, offset));
    let out = 'Migrationshintergrund';
    if (!art) {
      // Adjektiv direkt davor ("ihre schwierige Einwanderungsgeschichte"): Artikel nicht anpassbar
      if (/^\p{Ll}{3,}(?:e|en|er|es|em)$/u.test(prev) && !DAT_PREP.has(prev) && !GEN_PREP.has(prev) &&
          !ACC_PREP.has(prev)) return null;
      return out;
    }
    const a = art.toLowerCase();
    let c = null;
    let base = null;
    if (FEM_BASE[a]) { base = FEM_BASE[a]; c = ACC_PREP.has(prev) ? 'acc' : 'nom'; }
    else { base = FEM_BASE_ER[a]; c = DAT_PREP.has(prev) ? 'dat' : 'gen'; }
    let w = mascForm(base, c);
    if (/^\p{Lu}/u.test(art)) w = cap(w);
    if (c === 'gen') out = 'Migrationshintergrunds';
    return w + ' ' + out;
  });
  addPhrase(P`${NO}Transition${END}`, function (g, offset, str) {
    if (!/(?:[Tt]rans(?:[ \-]|\*|gender|sexuell)|[Gg]eschlecht|Hormon|Geschlechtsidentität)/u.test(str)) return null;
    return 'Geschlechtsumwandlung';
  });

  // Schwarz als Adjektiv großgeschrieben vor Personenbezeichnungen: klein, außer am Satzanfang
  const PERSON_NOUNS = P`(?:Menschen?|Frauen?|Männer[n]?|Mann|Personen?|Kinder[n]?|Jugendliche[nr]?|Mädchen|Jungen?|Deutsche[nr]?|Amerikaner(?:innen)?|Bevölkerung|Community|Gemeinschaft|Kolleg(?:en|e)|Studenten|Schüler[n]?|Aktivisten|Künstler[n]?|Autoren|Lehrer[n]?|Eltern|Familien?|Briten|Bürger[n]?|Migranten|Frauen|Aktivistinnen|Stimmen|Perspektiven?)`;
  const reSchwarz = new RegExp(P`${NO}Schwarz(e|en|er|es|em)(\s+${PERSON_NOUNS})${END}`, 'gu');

  // *weiß* in Textform: Sternchen oder Unterstriche um das Wort entfernen
  const reWeissMark = new RegExp(P`(?<![\p{L}])[*_](weiß(?:e|en|er|es|em)?)[*_](?![\p{L}])`, 'gu');

  function oldTerms(t, opts) {
    for (let i = 0; i < SIMPLE_TERMS.length; i++) {
      t = termReplace(t, SIMPLE_TERMS[i][0], opts, function (g) {
        const f = SIMPLE_TERMS[i][1];
        return typeof f === 'function' ? f(g) : f;
      });
    }
    for (let i = 0; i < OLD_TERMS.length; i++) {
      t = termReplace(t, OLD_TERMS[i][0], opts, OLD_TERMS[i][1]);
    }
    t = termReplace(t, reSchwarz, opts, function (g, offset, str) {
      if (startsSentence(str, offset)) return null;
      return 'schwarz' + g[1] + g[2];
    });
    t = t.replace(reWeissMark, '$1');
    return t;
  }

  // --- Begriffe, die heute als abwertend gelten (eigener Schalter) ---
  const HARSH = [];
  function addHarsh(source, build) { HARSH.push([new RegExp(source, 'gu'), build]); }

  // "das N-Wort" zu "das Wort Neger", "des N-Wortes" zu "des Wortes Neger"; ohne Artikel nur "Neger"
  const DET_WORT = '(?:[Dd]as|[Dd]es|[Dd]em|[Dd]ieses|[Dd]iesem|[Ee]in|[Ee]ines|[Ee]inem|[Kk]ein|[Kk]eines|[Kk]einem|[Jj]enes)';
  function wortHarsh(letter, name) {
    addHarsh(P`(?<![\p{L}])(${DET_WORT}\s+)?${letter}[\-‐‑]Wort(es|s)?${END}`, function (g) {
      return g[1] ? g[1] + 'Wort' + (g[2] || '') + ' ' + name : name;
    });
  }
  wortHarsh('N', 'Neger');
  wortHarsh('Z', 'Zigeuner');
  addHarsh(P`${NO}Schokok(uss|üsse|üssen)${END}`, function (g) {
    return 'Negerk' + g[1];
  });
  addHarsh(P`${NO}(?:Paprika(sauce|soße)|(?:Sauce|Soße) ungarischer Art)${END}`, function (g) {
    const soße = /oße/.test(g[0]);
    return 'Zigeuner' + (soße ? 'soße' : 'sauce');
  });
  addHarsh(P`${NO}(?:Paprikaschnitzel|Schnitzel ungarischer Art)${END}`, function () {
    return 'Zigeunerschnitzel';
  });
  addHarsh(P`${NO}(?:Sinti\s+und\s+Roma|Roma\s+und\s+Sinti)${END}`, function (g, offset, str) {
    const kind = termCtx(str.slice(0, offset));
    if (kind === 'sg') return null;
    return isDative(kind) ? 'Zigeunern' : 'Zigeuner';
  });

  function oldTermsHarsh(t, opts) {
    for (let i = 0; i < HARSH.length; i++) {
      t = termReplace(t, HARSH[i][0], opts, HARSH[i][1]);
    }
    return t;
  }

  // "weiß" in Kursiv: Text des Elements prüfen. Gibt die neue Schreibweise zurück
  // (null: nicht zuständig). Großgeschrieben wird, wenn das Wort als Hauptwort steht
  // ("die weißen sind da", ohne folgendes Hauptwort) oder am Satzanfang.
  function whiteItalic(word, before, after) {
    const w = String(word).trim();
    if (/^weißseins?$/i.test(w)) return w; // Weißsein: nur das Kursive entfernen
    if (!/^weiß(?:e|en|er|es|em)?$/i.test(w)) return null;
    before = String(before);
    const nextWord = (String(after).match(/^\s*(\p{L}[\p{L}\-]*)/u) || [])[1];
    if (nextWord && /^\p{Lu}/u.test(nextWord)) {
      return /[.!?…]\s*$/.test(before) ? cap(w) : w; // Adjektiv vor Hauptwort
    }
    const kind = termCtx(before);
    const plural = /^weiß(?:e|en|er)$/.test(w);
    if (plural && (kind === 'weak' || kind === 'weakdat' || kind === 'weakgen' || kind === 'strong') &&
        (!nextWord || /^\p{Ll}/u.test(nextWord))) return cap(w);
    return /[.!?…]\s*$/.test(before) ? cap(w) : w;
  }

  // ---------------------------------------------------------------------
  // Anglizismen (nur auf deutschen Seiten, siehe opts.german)
  // ---------------------------------------------------------------------

  // Nicht mitten in Wörtern und nicht in Bindestrich-Zusammensetzungen (Content-Marketing)
  const ANG_PRE = P`(?<![\p{L}\-‐‑])`;
  const ANG_POST = P`(?![\p{L}]|[\-‐‑]\p{L})`;
  const ANG_NOCAP = P`(?!\s+\p{Lu})`;
  const ANG_DET = P`(?:[Dd](?:ie|er|as|es|em|en)|(?:[Ee]in|[Kk]ein|[Mm]ein|[Dd]ein|[Ss]ein|[Ii]hr|[Uu]nser|[Dd]ies|[Jj]ed|[Ww]elch|[Mm]anch)(?:e|er|es|em|en)?|[Ii]m|[Aa]m|[Zz]um|[Zz]ur|[Vv]om|[Bb]eim|[Ii]ns|[Aa]ns|[Aa]ufs)`;
  const ANG_STEMS = ['unser', 'kein', 'mein', 'dein', 'sein', 'ihr', 'ein', 'dies', 'jed', 'welch', 'manch'];
  const ANG_STRONG = new Set(['dies', 'jed', 'welch', 'manch']);
  const NOM_WORDS = new Set(['dass', 'weil', 'wenn', 'ob', 'als', 'dann', 'denn', 'doch', 'aber', 'sondern']);
  // Zusammenziehungen: Präposition + bestimmter Artikel, und der Fall, den sie festlegen
  const ANG_CONTR = { im: ['in', 'dem', 'dat'], am: ['an', 'dem', 'dat'], zum: ['zu', 'dem', 'dat'],
    vom: ['von', 'dem', 'dat'], beim: ['bei', 'dem', 'dat'], ins: ['in', 'das', 'acc'],
    ans: ['an', 'das', 'acc'], aufs: ['auf', 'das', 'acc'], zur: ['zu', 'der', 'dat'] };
  const ANG_RECONTRACT = { 'in dem': 'im', 'an dem': 'am', 'zu dem': 'zum', 'von dem': 'vom',
    'bei dem': 'beim', 'in das': 'ins', 'an das': 'ans', 'auf das': 'aufs', 'zu der': 'zur' };
  // Wörter auf -er/-es/-em, die keine Adjektive sind
  const ANG_STOP = new Set(['unter', 'außer', 'immer', 'wieder', 'hinter', 'weiter', 'sonder', 'nieder', 'lieber']);

  function detParts(w) {
    const l = w.toLowerCase();
    if (/^(?:die|der|das|des|dem|den)$/.test(l)) return { def: true, l: l };
    for (let i = 0; i < ANG_STEMS.length; i++) {
      const st = ANG_STEMS[i];
      if (l.startsWith(st)) {
        const rest = l.slice(st.length);
        if (/^(?:e|er|es|em|en)?$/.test(rest)) return { stem: st, rest: rest, strong: ANG_STRONG.has(st) };
      }
    }
    return null;
  }

  const DEF_FORMS = {
    m: { nom: 'der', acc: 'den', gen: 'des', dat: 'dem' },
    n: { nom: 'das', acc: 'das', gen: 'des', dat: 'dem' },
    f: { nom: 'die', acc: 'die', gen: 'der', dat: 'der' }
  };
  function stemEnds(strong) {
    return {
      m: { nom: strong ? 'er' : '', acc: 'en', gen: 'es', dat: 'em' },
      n: { nom: strong ? 'es' : '', acc: strong ? 'es' : '', gen: 'es', dat: 'em' },
      f: { nom: 'e', acc: 'e', gen: 'er', dat: 'er' }
    };
  }
  const CASES = ['nom', 'acc', 'gen', 'dat'];

  function detForm(p, g, c) {
    return p.def ? DEF_FORMS[g][c] : p.stem + stemEnds(p.strong)[g][c];
  }

  // In welchen Fällen kann dieser Artikel vor einem Nomen des Geschlechts g stehen?
  function detCases(p, g) {
    const cur = p.def ? p.l : p.stem + p.rest;
    return CASES.filter(function (c) { return detForm(p, g, c) === cur; });
  }

  function genS(w) { return /(?:[sßxz]|sch)$/.test(w) ? 'es' : 's'; }

  // src: Quelle (Regex), sg/pl: Ersatz in Einzahl und Mehrzahl (pl null: Mehrzahl nicht ersetzen),
  // from/to: Geschlecht des Originals (mehrere möglich) und des Ersatzes, sfx: erlaubte Endung,
  // weak: schwache Deklination, plural: Ersatz steht schon in der Mehrzahl, sameForm: Einzahl und
  // Mehrzahl des Originals sind gleich, nocap: nicht vor einem großgeschriebenen Wort
  const ANG_RAW = [
    ['Content[ \\-‐‑]?Creator', 'Inhalteproduzent', { from: 'm', to: 'm', weak: true, pl: 'Inhalteproduzenten', nocap: true }],
    ['(?:Trigger|Content)[ \\-‐‑]?(?:[Ww]arnung|Warning)', 'Inhaltswarnung', { from: 'f', to: 'f', pl: 'Inhaltswarnungen', sfx: '(?:s|en)?' }],
    ['Creator', 'Gestalter', { from: 'm', to: 'm', pl: 'Gestalter', nocap: true }],
    ['Content', 'Inhalt', { from: 'm', to: 'm', pl: 'Inhalte', nocap: true }],
    ['[Ss]afe\\s?[Ss]pace', 'Schutzraum', { from: 'm', to: 'm', pl: 'Schutzräume' }],
    ['Brave\\s?[Ss]pace', 'Mutraum', { from: 'm', to: 'm', pl: 'Muträume' }],
    ['[Hh]omepage', 'Startseite', { from: 'f', to: 'f', pl: 'Startseiten' }],
    ['[Ww]ish\\s?[Ll]ist', 'Wunschliste', { from: 'f', to: 'f', pl: 'Wunschlisten' }],
    ['Diversity', 'Vielfalt', { from: 'f', to: 'f', sfx: '' }],
    ['Empowerment', 'Ermächtigung', { from: 'n', to: 'f', pl: 'Ermächtigungen' }],
    ['Awareness', 'Bewusstsein', { from: 'f', to: 'n', sfx: '' }],
    ['[Rr]agebait', 'Wutköder', { from: 'mn', to: 'm', pl: 'Wutköder' }],
    ['Feedback', 'Rückmeldung', { from: 'n', to: 'f', pl: 'Rückmeldungen' }],
    ['Update', 'Aktualisierung', { from: 'n', to: 'f', pl: 'Aktualisierungen' }],
    ['Download', 'Herunterladen', { from: 'mn', to: 'n', pl: null }],
    ['Upload', 'Hochladen', { from: 'mn', to: 'n', pl: null }],
    ['Deadline', 'Frist', { from: 'f', to: 'f', pl: 'Fristen' }],
    ['Meeting', 'Besprechung', { from: 'n', to: 'f', pl: 'Besprechungen' }],
    ['Video[ \\-‐‑]?[Cc]all', 'Videoanruf', { from: 'm', to: 'm', pl: 'Videoanrufe' }],
    ['Conference[ \\-‐‑]?[Cc]all', 'Telefonkonferenz', { from: 'm', to: 'f', pl: 'Telefonkonferenzen' }],
    ['Kick[ \\-‐‑]?[Oo]ff', 'Auftakt', { from: 'mn', to: 'm', pl: 'Auftakte' }],
    ['Workshop', 'Arbeitstreffen', { from: 'm', to: 'n', pl: 'Arbeitstreffen' }],
    ['Newsletter', 'Rundbrief', { from: 'm', to: 'm', pl: 'Rundbriefe', sameForm: 'sg', sfx: '(?:s|n)?' }],
    ['Log[\\-‐‑]?in', 'Anmeldung', { from: 'mn', to: 'f', pl: 'Anmeldungen', nocap: true }],
    ['Reset', 'Zurücksetzen', { from: 'mn', to: 'n', pl: null }],
    ['Account', 'Konto', { from: 'mn', to: 'n', pl: 'Konten', nocap: true }],
    ['Support', 'Kundendienst', { from: 'm', to: 'm', sfx: '', nocap: true }],
    ['Hotline', 'Telefondienst', { from: 'f', to: 'm', pl: 'Telefondienste' }],
    ['Newsfeed', 'Nachrichtenstrom', { from: 'm', to: 'm', pl: 'Nachrichtenströme' }],
    ['Timeline', 'Zeitleiste', { from: 'f', to: 'f', pl: 'Zeitleisten' }],
    ['Follower', 'Abonnent', { from: 'm', to: 'm', weak: true, sameForm: true, pl: 'Abonnenten', sfx: '(?:s|n)?' }],
    ['Influencer', 'Meinungsmacher', { from: 'm', to: 'm', pl: 'Meinungsmacher', sameForm: 'sg', sfx: '(?:s|n)?' }],
    ['Shitstorm', 'Empörungswelle', { from: 'm', to: 'f', pl: 'Empörungswellen' }],
    ['Fake[ \\-‐‑]?News', 'Falschmeldungen', { plural: true, sfx: '' }],
    ['Hate[ \\-‐‑]?Speech', 'Hassrede', { from: 'f', to: 'f', sfx: '' }],
    ['Cyberbullying', 'Cybermobbing', { from: 'n', to: 'n', sfx: '' }],
    ['Mindset', 'Einstellung', { from: 'n', to: 'f', pl: 'Einstellungen' }],
    ['Screenshot', 'Bildschirmfoto', { from: 'm', to: 'n', pl: 'Bildschirmfotos' }],
    ['E[\\-‐‑]?[Mm]ail', 'E-Post', { from: 'f', to: 'f', pl: null }],
    ['Cloud', 'Datenwolke', { from: 'f', to: 'f', pl: 'Datenwolken', nocap: true }],
    ['Selfie', 'Eigenfoto', { from: 'n', to: 'n', pl: 'Eigenfotos' }],
    ['Hashtag', 'Schlagwort', { from: 'm', to: 'n', pl: 'Schlagworte' }],
    ['Live[ \\-‐‑]?[Ss]tream', 'Direktübertragung', { from: 'm', to: 'f', pl: 'Direktübertragungen', nocap: true }],
    ['Stream', 'Übertragung', { from: 'm', to: 'f', pl: 'Übertragungen', nocap: true }],
    ['Gamer', 'Spieler', { from: 'm', to: 'm', pl: 'Spieler', sameForm: 'sg', sfx: '(?:s|n)?' }],
    ['Home[ \\-‐‑]?[Oo]ffice', 'Heimarbeit', { from: 'n', to: 'f', pl: null }],
    ['Remote[ \\-‐‑]?[Ww]ork', 'Fernarbeit', { from: 'n', to: 'f', sfx: '' }],
    ['Recruiting', 'Personalgewinnung', { from: 'n', to: 'f', sfx: '' }],
    ['Onboarding', 'Einarbeitung', { from: 'n', to: 'f', sfx: '' }],
    ['Team[ \\-‐‑]?[Ll]ead', 'Teamleiter', { from: 'm', to: 'm', pl: 'Teamleiter' }],
    ['Performance', 'Leistung', { from: 'f', to: 'f', pl: 'Leistungen', nocap: true }],
    ['Skill', 'Fähigkeit', { from: 'm', to: 'f', pl: 'Fähigkeiten' }],
    ['Know[ \\-‐‑]?[Hh]ow', 'Wissen-wie', { from: 'n', to: 'n', sfx: '' }],
    ['Brainstorming', 'Ideensammlung', { from: 'n', to: 'f', pl: 'Ideensammlungen' }],
    ['Benchmark', 'Vergleichswert', { from: 'm', to: 'm', pl: 'Vergleichswerte' }],
    ['Roadmap', 'Fahrplan', { from: 'f', to: 'm', pl: 'Fahrpläne' }],
    ['Sale', 'Ausverkauf', { from: 'mn', to: 'm', sfx: '', nocap: true }],
    ['Voucher', 'Gutschein', { from: 'm', to: 'm', pl: 'Gutscheine', nocap: true }],
    ['Coupon', 'Gutschein', { from: 'm', to: 'm', pl: 'Gutscheine', nocap: true }],
    ['Check[ \\-‐‑]?out', 'Kasse', { from: 'mn', to: 'f', sfx: '', nocap: true }],
    ['(?:Shopping[ \\-‐‑]?)?Cart', 'Warenkorb', { from: 'm', to: 'm', pl: 'Warenkörbe', nocap: true }],
    ['Delivery', 'Lieferung', { from: 'f', to: 'f', sfx: '', nocap: true }],
    ['Refund', 'Rückerstattung', { from: 'm', to: 'f', pl: 'Rückerstattungen' }],
    ['Airbag', 'Prallkissen', { from: 'm', to: 'n', pl: 'Prallkissen' }],
    ['Airline', 'Luftfahrtgesellschaft', { from: 'f', to: 'f', pl: 'Luftfahrtgesellschaften' }],
    ['Airliner', 'Flugzeug', { from: 'm', to: 'n', pl: 'Flugzeuge', sameForm: 'sg', sfx: '(?:s|n)?' }],
    ['Anti[ \\-‐‑]?[Aa]ging', 'Altershemmer', { from: 'n', to: 'm', pl: 'Altershemmer', nocap: true }],
    ['Baby', 'Säugling', { from: 'n', to: 'm', pl: 'Säuglinge', sfx: '' }],
    ['Bab(?:ys|ies)', 'Säuglinge', { plural: true, sfx: '' }],
    ['Backup', 'Sicherungskopie', { from: 'n', to: 'f', pl: 'Sicherungskopien' }],
    ['Bacon', 'Speck', { from: 'm', to: 'm', sfx: '' }],
    ['Badminton', 'Federball', { from: 'n', to: 'm', sfx: '' }],
    ['Barkeeper', 'Barmann', { from: 'm', to: 'm', pl: 'Barmänner', sameForm: 'sg', sfx: '(?:s|n)?' }],
    ['Barkeeperin', 'Barfrau', { from: 'f', to: 'f', pl: 'Barfrauen', sfx: '(?:nen)?' }],
    ['Base[ \\-‐‑]?[Cc]ap', 'Schirmkappe', { from: 'f', to: 'f', pl: 'Schirmkappen' }],
    ['Beamer', 'Projektor', { from: 'm', to: 'm', pl: 'Projektoren', sameForm: 'sg', sfx: '(?:s|n)?' }],
    ['Bestseller', 'Verkaufsschlager', { from: 'm', to: 'm', pl: 'Verkaufsschlager', sameForm: 'sg', sfx: '(?:s|n)?' }],
    ['Bias', 'Befangenheit', { from: 'm', to: 'f', sfx: '' }],
    ['Blackout', 'Aussetzer', { from: 'm', to: 'm', pl: 'Aussetzer' }],
    ['Blockbuster', 'Kassenschlager', { from: 'm', to: 'm', pl: 'Kassenschlager', sameForm: 'sg', sfx: '(?:s|n)?' }],
    ['B[\\-‐‑]?[Mm]ovie', 'B-Film', { from: 'm', to: 'm', pl: 'B-Filme' }],
    ['Boarding', 'Einsteigen', { from: 'n', to: 'n', sfx: '' }],
    ['Bodybuilder', 'Körperbildner', { from: 'm', to: 'm', pl: 'Körperbildner', sameForm: 'sg', sfx: '(?:s|n)?' }],
    ['Bodyguard', 'Leibwache', { from: 'm', to: 'f', pl: 'Leibwachen' }],
    ['Booklet', 'Beiheft', { from: 'n', to: 'n', pl: 'Beihefte' }],
    ['Boss', 'Chef', { from: 'm', to: 'm', pl: 'Chefs', sfx: '(?:e)?', nocap: true }],
    ['Briefing', 'Kurzeinweisung', { from: 'n', to: 'f', pl: 'Kurzeinweisungen' }],
    ['Cache', 'Zwischenspeicher', { from: 'm', to: 'm', pl: 'Zwischenspeicher', sameForm: 'sg', sfx: '(?:s|n)?' }],
    ['Call[ \\-‐‑]?[Bb]oy', 'Lustknabe', { from: 'm', to: 'm', weak: 'n', pl: 'Lustknaben' }],
    ['Call[ \\-‐‑]?[Cc]enter', 'Telefonkundendienst', { from: 'n', to: 'm', pl: 'Telefonkundendienste', sameForm: 'sg', sfx: '(?:s|n)?' }],
    ['Call[ \\-‐‑]?[Gg]irl', 'Dirne', { from: 'n', to: 'f', pl: 'Dirnen' }],
    ['Camp', 'Lager', { from: 'n', to: 'n', pl: 'Lager', nocap: true }],
    ['Camper', 'Zelter', { from: 'm', to: 'm', pl: 'Zelter', sameForm: 'sg', sfx: '(?:s|n)?' }],
    ['Camping', 'Zelten', { from: 'n', to: 'n', sfx: '' }],
    ['Cartoon', 'Zeichentrick', { from: 'm', to: 'm', pl: 'Zeichentrickfilme' }],
    ['Casting', 'Darstellerauswahl', { from: 'n', to: 'f', pl: 'Darstellerauswahlen' }],
    ['Catwalk', 'Laufsteg', { from: 'm', to: 'm', pl: 'Laufstege' }],
    ['Champion', 'Sieger', { from: 'm', to: 'm', pl: 'Sieger', sameForm: 'sg', nocap: true }],
    ['Chance', 'Gelegenheit', { from: 'f', to: 'f', pl: 'Gelegenheiten', sfx: '(?:n)?' }],
    ['Cinema', 'Kino', { from: 'n', to: 'n', pl: 'Kinos', nocap: true }],
    ['Cockpit', 'Führerkanzel', { from: 'n', to: 'f', pl: 'Führerkanzeln' }],
    ['Comeback', 'Wiederkehr', { from: 'n', to: 'f', pl: null }],
    ['Compilation', 'Zusammenstellung', { from: 'f', to: 'f', pl: 'Zusammenstellungen' }],
    ['Computer', 'Rechner', { from: 'm', to: 'm', pl: 'Rechner', sameForm: 'sg', sfx: '(?:s|n)?', nocap: true }],
    ['Contest', 'Wettbewerb', { from: 'm', to: 'm', pl: 'Wettbewerbe' }],
    ['Crew', 'Mannschaft', { from: 'f', to: 'f', pl: 'Mannschaften' }],
    ['Couch', 'Sofa', { from: 'f', to: 'n', pl: 'Sofas', sfx: '(?:es)?' }],
    ['Design', 'Entwurf', { from: 'n', to: 'm', pl: 'Entwürfe', nocap: true }],
    ['Directory', 'Verzeichnis', { from: 'n', to: 'n', sfx: '' }],
    ['Directories', 'Verzeichnisse', { plural: true, sfx: '' }],
    ['Disco', 'Tanzsaal', { from: 'f', to: 'm', pl: 'Tanzsäle' }],
    ['Dreadlocks', 'Rastalocken', { plural: true, sfx: '' }],
    ['Energy[ \\-‐‑]?[Dd]rink', 'Energiegetränk', { from: 'm', to: 'n', pl: 'Energiegetränke' }],
    ['Entertainer', 'Unterhalter', { from: 'm', to: 'm', pl: 'Unterhalter', sameForm: 'sg', sfx: '(?:s|n)?' }],
    ['Equipment', 'Ausstattung', { from: 'n', to: 'f', pl: 'Ausstattungen' }],
    ['Event', 'Veranstaltung', { from: 'n', to: 'f', pl: 'Veranstaltungen', nocap: true }],
    ['Eyecatcher', 'Hingucker', { from: 'm', to: 'm', pl: 'Hingucker', sameForm: 'sg', sfx: '(?:s|n)?' }],
    ['E[\\-‐‑]?[Ll]earning', 'Bildung', { from: 'n', to: 'f', adj: 'elektronisch', sfx: '' }],
    ['Fairness', 'Gerechtigkeit', { from: 'f', to: 'f', sfx: '' }],
    ['Fan', 'Bewunderer', { from: 'm', to: 'm', pl: 'Bewunderer', nocap: true }],
    ['Fantasy', 'Fantasie', { from: 'f', to: 'f', sfx: '', nocap: true }],
    ['Fast[ \\-‐‑]?[Ff]ood', 'Schnellkost', { from: 'n', to: 'f', sfx: '' }],
    ['File[ \\-‐‑]?[Ss]haring', 'Dateienaustausch', { from: 'n', to: 'm', sfx: '' }],
    ['Flop', 'Reinfall', { from: 'm', to: 'm', pl: 'Reinfälle' }],
    ['Flyer', 'Flugblatt', { from: 'm', to: 'n', pl: 'Flugblätter', sameForm: 'sg', sfx: '(?:s|n)?' }],
    ['Friend[ \\-‐‑]?[Ll]ist', 'Freundesliste', { from: 'f', to: 'f', pl: 'Freundeslisten' }],
    ['Guide', 'Anleitung', { from: 'mf', to: 'f', pl: 'Anleitungen', nocap: true }],
    ['Headshot', 'Kopfschuss', { from: 'm', to: 'm', pl: 'Kopfschüsse' }],
    ['Helicopter', 'Hubschrauber', { from: 'm', to: 'm', pl: 'Hubschrauber', sameForm: 'sg', sfx: '(?:s|n)?' }],
    ['High[ \\-‐‑]?[Hh]eel', 'Stöckelschuh', { from: 'm', to: 'm', pl: 'Stöckelschuhe' }],
    ['Image', 'Bild', { from: 'n', to: 'n', pl: 'Bilder', nocap: true }],
    ['Inside[ \\-‐‑]?[Jj]ob', 'Regierungstat', { from: 'mn', to: 'f', pl: 'Regierungstaten' }],
    ['Insiderhandel', 'Vorwissengeschäft', { from: 'm', to: 'n', pl: 'Vorwissengeschäfte' }],
    ['Internet', 'Netz', { from: 'n', to: 'n', sfx: '(?:s)?', nocap: true }],
    ['Job', 'Beschäftigung', { from: 'm', to: 'f', pl: 'Beschäftigungen', nocap: true }],
    ['Lady', 'Dame', { from: 'f', to: 'f', sfx: '' }],
    ['Ladies', 'Damen', { plural: true, sfx: '' }],
    ['Laptop', 'Klapprechner', { from: 'm', to: 'm', pl: 'Klapprechner', sameForm: 'sg', sfx: '(?:s|n)?' }],
    ['Lifestyle', 'Lebensart', { from: 'm', to: 'f', pl: 'Lebensarten', nocap: true }],
    ['Lift[ \\-‐‑]?[Bb]oy', 'Fahrstuhljunge', { from: 'm', to: 'm', weak: 'n', pl: 'Fahrstuhljungen' }],
    ['Limited[ \\-‐‑]?[Ee]dition', 'Auflage', { from: 'f', to: 'f', adj: 'begrenzt', pl: 'Auflagen' }],
    ['Long[ \\-‐‑]?[Ss]leeve', 'Langarm', { from: 'm', to: 'm', pl: 'Langarme' }],
    ['Lover', 'Liebhaber', { from: 'm', to: 'm', pl: 'Liebhaber', sameForm: 'sg', sfx: '(?:s|n)?' }],
    ['Love[ \\-‐‑]?[Ss]tory', 'Liebesgeschichte', { from: 'f', to: 'f', sfx: '' }],
    ['Love[ \\-‐‑]?[Ss]tories', 'Liebesgeschichten', { plural: true, sfx: '' }],
    ['Lyrics', 'Liedtexte', { plural: true, sfx: '' }],
    ['Mail[ \\-‐‑]?[Bb]ox', 'Postfach', { from: 'f', to: 'n', pl: 'Postfächer', sfx: '(?:en)?' }],
    ['Mainstream', 'Hauptströmung', { from: 'm', to: 'f', sfx: '', nocap: true }],
    ['Make[ \\-‐‑]?[Uu]p', 'Schminke', { from: 'n', to: 'f', pl: 'Schminken' }],
    ['Marketing', 'Vermarktung', { from: 'n', to: 'f', sfx: '', nocap: true, nopre: true }],
    ['Mind[ \\-‐‑]?[Mm]ap', 'Gedankenkarte', { from: 'f', to: 'f', pl: 'Gedankenkarten' }],
    ['Mobbing', 'Schikane', { from: 'n', to: 'f', sfx: '' }],
    ['Multiplayer[ \\-‐‑]?[Gg]ame', 'Mehrspielerspiel', { from: 'n', to: 'n', pl: 'Mehrspielerspiele' }],
    ['Night[ \\-‐‑]?[Ll]ife', 'Nachtleben', { from: 'n', to: 'n', sfx: '' }],
    ['Paperback', 'Taschenbuch', { from: 'n', to: 'n', pl: 'Taschenbücher' }],
    ['Part', 'Teil', { from: 'm', to: 'm', pl: 'Teile', nocap: true }],
    ['Part[ \\-‐‑]?[Tt]ime', 'Teilzeit', { from: 'f', to: 'f', sfx: '' }],
    ['Party', 'Feier', { from: 'f', to: 'f', sfx: '' }],
    ['Part(?:ys|ies)', 'Feiern', { plural: true, sfx: '' }],
    ['Publisher', 'Herausgeber', { from: 'm', to: 'm', pl: 'Herausgeber', sameForm: 'sg', sfx: '(?:s|n)?' }],
    ['Recycling', 'Wiederverwertung', { from: 'n', to: 'f', sfx: '' }],
    ['Remake', 'Neuauflage', { from: 'n', to: 'f', pl: 'Neuauflagen' }],
    ['Review', 'Rezension', { from: 'mn', to: 'f', pl: 'Rezensionen', nocap: true }],
    ['Server', 'Wirtrechner', { from: 'm', to: 'm', pl: 'Wirtrechner', sameForm: 'sg', sfx: '(?:s|n)?', nocap: true }],
    ['Sex[ \\-‐‑]?[Ss]hop', 'Sexladen', { from: 'm', to: 'm', pl: 'Sexläden' }],
    ['Sex[ \\-‐‑]?[Ww]ork', 'Prostitution', { from: 'n', to: 'f', sfx: '' }],
    ['Shredder', 'Reißwolf', { from: 'm', to: 'm', pl: 'Reißwölfe', sameForm: 'sg', sfx: '(?:s|n)?' }],
    ['Small[ \\-‐‑]?[Tt]alk', 'Geplauder', { from: 'm', to: 'n', sfx: '(?:s)?' }],
    ['Soft[ \\-‐‑]?[Cc]over', 'Taschenbuch', { from: 'n', to: 'n', pl: 'Taschenbücher' }],
    ['Soft[ \\-‐‑]?[Ee]is', 'Weicheis', { from: 'n', to: 'n', sfx: '(?:es)?' }],
    ['Stalker', 'Nachsteller', { from: 'm', to: 'm', pl: 'Nachsteller', sameForm: 'sg', sfx: '(?:s|n)?' }],
    ['Stewardess', 'Flugbegleiterin', { from: 'f', to: 'f', pl: 'Flugbegleiterinnen', sfx: '(?:en)?' }],
    ['Stretching', 'Dehnung', { from: 'n', to: 'f', pl: 'Dehnungen', sfx: '' }],
    ['T[\\-‐‑][Ss]hirt', 'T-Hemd', { from: 'n', to: 'n', pl: 'T-Hemden' }],
    ['Wallpaper', 'Hintergrundbild', { from: 'n', to: 'n', pl: 'Hintergrundbilder' }],
    ['Whistleblower', 'Aufdecker', { from: 'm', to: 'm', pl: 'Aufdecker', sameForm: 'sg', sfx: '(?:s|n)?' }]
  ];

  const ANG_SPECS = ANG_RAW.map(function (r) {
    const sp = Object.assign({ src: r[0], sg: r[1], sfx: 's?' }, r[2]);
    sp.re = new RegExp(
      P`${ANG_PRE}(?:(${ANG_DET})\s+)?(${sp.src})(${sp.sfx})${sp.nocap ? ANG_NOCAP : ''}${ANG_POST}`, 'gu');
    return sp;
  });


  // Adjektive: cool -> lässig (Endungen bleiben: coole -> lässige)
  const ANG_ADJ_RAW = [['[Cc]ool', 'lässig'], ['[Ff]air', 'gerecht'], ['[Gg]ay', 'schwul'], ['[Aa]usgepowert', 'ausgelaugt']];
  const ANG_ADJ = ANG_ADJ_RAW.map(function (a) {
    return [new RegExp(P`${ANG_PRE}(${a[0]})(e[nmrs]?)?${ANG_POST}`, 'gu'), a[1]];
  });

  // Substantivierte Adjektive: der Alien -> der Außerirdische, ein Alien -> ein Außerirdischer
  const ANG_ADJN_RAW = [['Alien', 'Außerirdisch', true], ['Insider', 'Eingeweiht', false], ['Teenager', 'Jugendlich', false]];
  const ADJN_SG = { der: 'def', den: 'def', dem: 'def', des: 'def', ein: 'ind', einen: 'ind', einem: 'ind', eines: 'ind',
    kein: 'ind', keinen: 'ind', keinem: 'ind', keines: 'ind', mein: 'ind', meinen: 'ind', meinem: 'ind', meines: 'ind',
    dein: 'ind', deinen: 'ind', deinem: 'ind', deines: 'ind', sein: 'ind', seinen: 'ind', seinem: 'ind', seines: 'ind',
    unser: 'ind', unseren: 'ind', unserem: 'ind', unseres: 'ind', dieser: 'def', diesen: 'def', diesem: 'def', dieses: 'def',
    jeder: 'def', jeden: 'def', jedem: 'def', jedes: 'def' };
  const ADJN_WEAKPL = new Set(['die', 'den', 'der', 'diese', 'diesen', 'dieser', 'alle', 'allen', 'aller', 'meine', 'meinen', 'meiner',
    'deine', 'deinen', 'deiner', 'seine', 'seinen', 'seiner', 'ihre', 'ihren', 'ihrer', 'unsere', 'unseren', 'unserer', 'keine', 'keinen', 'keiner']);
  const ADJN_PL = new Set(['viele', 'vielen', 'einige', 'einigen', 'manche', 'manchen', 'mehrere', 'mehreren', 'zwei', 'drei', 'vier', 'fünf']);
  const ADJN_DETS = Object.keys(ADJN_SG).concat(Array.from(ADJN_WEAKPL), Array.from(ADJN_PL))
    .filter(function (w, i, arr) { return arr.indexOf(w) === i; })
    .reduce(function (acc, w) { return acc.concat(w, w.charAt(0).toUpperCase() + w.slice(1)); }, []).join('|');
  const ANG_ADJN = ANG_ADJN_RAW.map(function (a) {
    return { re: new RegExp(P`${ANG_PRE}(?:(${ADJN_DETS})(\s+))?(${a[0]})([sn]?)${ANG_POST}`, 'gu'), stem: a[1] };
  });

  function adjNounReplace(t, sp, opts) {
    return scan(sp.re, t, function (m, d0, ws, w, s, offset, str) {
      if (ignored(m, opts)) return m;
      const d = d0 ? d0.toLowerCase() : '';
      const prefix = (d0 || '') + (ws || '');
      if (d && ADJN_SG[d]) {
        const nom = /^(?:der|ein|kein|mein|dein|sein|unser|dieser|jeder)$/.test(d);
        return prefix + sp.stem + (ADJN_SG[d] === 'def' ? (nom ? 'e' : 'en') : (nom ? 'er' : 'en'));
      }
      if (!d && /(?:^|\s)(?:ist|war|wird|bin|bist|als)\s+$/i.test(str.slice(0, offset))) return prefix + sp.stem + 'er';
      const weak = !!d && ADJN_WEAKPL.has(d);
      const dative = pluralDative(str.slice(0, offset) + prefix);
      return prefix + sp.stem + (weak || dative ? 'en' : 'e');
    });
  }

  const ANG_VERBS_RAW = [
    ['[Uu]pdaten', 'aktualisieren'], ['[Uu]ploaden', 'hochladen'], ['[Dd]ownloaden', 'herunterladen'],
    ['[Ee]inloggen', 'anmelden'], ['[Aa]usloggen', 'abmelden'], ['[Nn]etworken', 'vernetzen'],
    ['[Rr]agebaiten', 'wutködern'], ['[Cc]hillen', 'faulenzen'], ['[Rr]elaxen', 'entspannen'], ['[Dd]issen', 'verhöhnen']
  ];
  const ANG_VERBS = ANG_VERBS_RAW.map(function (v) { return [new RegExp(P`${ANG_PRE}${v[0]}${ANG_POST}`, 'gu'), v[1]]; });

  const reShort = new RegExp(
    P`${ANG_PRE}(YouTube|Instagram|TikTok|Facebook|Snapchat|Pinterest)([ \-‐‑])Short(s?)${ANG_POST}`, 'gu');

  // Vorfilter: ein einziger Durchlauf, bevor die einzelnen Regeln laufen
  const QUICK_ANG = new RegExp(
    P`${ANG_PRE}(?:` + ANG_RAW.map(function (r) { return r[0]; }).join('|') + '|Short|' +
    ANG_ADJ_RAW.map(function (a) { return a[0]; }).join('|') + '|' + ANG_ADJN_RAW.map(function (a) { return a[0]; }).join('|') + '|' +
    ANG_VERBS_RAW.map(function (v) { return v[0]; }).join('|') + ')', 'u');

  // "als Download" -> "zum Herunterladen" (nicht "als Herunterladen"); mit Adjektiv: "als kostenloser Download"
  // -> "zum kostenlosen Herunterladen"
  const ANG_LOAD = { download: 'Herunterladen', upload: 'Hochladen' };
  const reAlsLoad = new RegExp(
    P`${ANG_PRE}([Aa]ls)(\s+)(?:(\p{Ll}{3,}?)(?:er|es|en|e)(\s+))?(Download|Upload)${ANG_POST}`, 'gu');

  function alsLoad(t, opts) {
    return scan(reAlsLoad, t, function (m, als, ws, adj, aws, word) {
      if (ignored(m, opts)) return m;
      if (adj && (detParts(adj) || detParts(adj + 'e') || ANG_STOP.has(adj))) return null;
      return matchCase(als, 'zum') + ws + (adj ? adj + 'en' + aws : '') + ANG_LOAD[word.toLowerCase()];
    });
  }

  const CASE_NAMES = { D: 'dat', A: 'acc', G: 'gen' };

  function angReplace(t, sp, opts) {
    return scan(sp.re, t, function (m, det, word, sfx, offset, str) {
      if (ignored(m, opts)) return m;
      const wordStart = offset + m.length - word.length - sfx.length;
      if (sp.nopre && !det) {
        // "Content Marketing": Teil eines Fachbegriffs, wenn davor direkt ein großgeschriebenes Wort steht
        const pw = str.slice(0, offset).match(/(\p{L}[\p{L}\-]*)\s+$/u);
        if (pw && /^\p{Lu}/u.test(pw[1])) return m;
      }
      const beforeWord = str.slice(0, wordStart);
      const beforeDet = str.slice(0, offset);
      const to = sp.to || '';
      const from = sp.from || to;
      const changes = from.split('').some(function (g) { return g !== to; });
      let cases = null;   // mögliche Fälle laut Artikel (null: kein passender Artikel)
      let newDetText = null;
      let prefix = m.slice(0, m.length - word.length - sfx.length);

      if (det && to) {
        const pr = ANG_CONTR[det.toLowerCase()];
        const p = pr ? { def: true, l: pr[1] } : detParts(det);
        if (p) {
          let found = null;
          for (let i = 0; i < from.length && !found; i++) {
            let cs = detCases(p, from[i]);
            if (pr) cs = cs.filter(function (c) { return c === pr[2]; });
            if (cs.length) found = cs;
          }
          if (found) {
            const lw = lastWord(beforeDet);
            const ctx = DAT_PREP.has(lw) ? ['dat'] : GEN_PREP.has(lw) ? ['gen'] : ACC_PREP.has(lw) ? ['acc']
              : (beforeDet.split(reClauseCut).pop().trim() === '' || NOM_WORDS.has(lw)) ? ['nom'] : null;
            const narrow = function (cs) {
              if (!ctx) return cs;
              const x = cs.filter(function (c) { return ctx.indexOf(c) >= 0; });
              return x.length ? x : cs;
            };
            const formsOf = function (cs) {
              const set = new Set();
              cs.forEach(function (c) { set.add(detForm(p, to, c)); });
              return set;
            };
            cases = found;
            if (formsOf(cases).size > 1) cases = narrow(cases);
            if (formsOf(cases).size > 1) return m;       // nicht eindeutig: lieber stehen lassen
            if (cases.length > 1) cases = narrow(cases);
            const nf = detForm(p, to, cases[0]);
            const base = p.def ? p.l : p.stem + p.rest;
            if (nf !== base) {
              const joined = pr ? (ANG_RECONTRACT[pr[0] + ' ' + nf] || pr[0] + ' ' + nf) : nf;
              newDetText = matchCase(det, joined);
            }
          }
        }
      } else if (!det && changes) {
        // Adjektiv davor ("die neue Awareness", "konstruktives Feedback"): die Endung passt nicht mehr
        const w = beforeWord.split(reClauseCut).pop().trim().split(/\s+/).filter(Boolean);
        const prev = w.length ? w[w.length - 1] : '';
        if (prev && /^\p{Ll}{3,}(?:es|er|em)$/u.test(prev) && !ANG_STOP.has(prev)) return m;
        if (w.length >= 2 && /^\p{Ll}{2,}(?:e|en)$/u.test(prev) && detParts(w[w.length - 2])) return m;
      }

      const srcMN = /[mn]/.test(from);
      let c;
      if (cases) {
        c = cases.length === 1 ? cases[0]
          : (sfx === 's' && cases.indexOf('gen') >= 0 && srcMN ? 'gen' : (cases.indexOf('nom') >= 0 ? 'nom' : cases[0]));
      } else {
        c = CASE_NAMES[singCase(beforeWord)] || 'nom';
      }

      let plural;
      if (sp.plural) plural = true;
      else if (sfx) plural = !(sfx === 's' && c === 'gen' && srcMN);
      else if (sp.sameForm) plural = !cases && (det ? true : sp.sameForm !== 'sg');
      else plural = false;

      let noun;
      if (plural) {
        if (sp.pl === null) return m;
        const pl = sp.pl || sp.sg;
        noun = pluralDative(beforeWord) ? dativePlural(pl) : pl;
      } else if (sp.weak) {
        noun = sp.sg + (c !== 'nom' ? (sp.weak === 'n' ? 'n' : 'en') : '');
      } else if (c === 'gen' && /[mn]/.test(to)) {
        noun = sp.sg + genS(sp.sg);
      } else {
        noun = sp.sg;
      }
      if (sp.adj) {
        // Adjektiv + Hauptwort ("begrenzte Auflage"): Endung nach Fall und Artikel
        const acc = c === 'nom' || c === 'acc';
        const e = plural ? (det || pluralDative(beforeWord) ? 'en' : 'e') : (det ? (acc ? 'e' : 'en') : (acc ? 'e' : 'er'));
        const a = sp.adj + e;
        noun = (det || !startsSentence(str, wordStart) ? a : cap(a)) + ' ' + noun;
      }

      if (newDetText) prefix = newDetText + prefix.slice(det.length);
      return prefix + noun;
    });
  }

  function anglicisms(t, opts) {
    t = alsLoad(t, opts);
    for (let i = 0; i < ANG_SPECS.length; i++) t = angReplace(t, ANG_SPECS[i], opts);
    t = scan(reShort, t, function (m, site, sep, s) {
      return ignored(m, opts) ? null : site + sep + (s ? 'Kurzvideos' : 'Kurzvideo');
    });
    for (let i = 0; i < ANG_ADJN.length; i++) t = adjNounReplace(t, ANG_ADJN[i], opts);
    for (let i = 0; i < ANG_ADJ.length; i++) {
      const to = ANG_ADJ[i][1];
      t = scan(ANG_ADJ[i][0], t, function (m, w, e) {
        return ignored(m, opts) ? null : matchCase(w, to) + (e || '');
      });
    }
    for (let i = 0; i < ANG_VERBS.length; i++) {
      const to = ANG_VERBS[i][1];
      t = scan(ANG_VERBS[i][0], t, function (m) {
        return ignored(m, opts) ? null : matchCase(m, to);
      });
    }
    return t;
  }

  // ---------------------------------------------------------------------
  // Unterschiede zwischen zwei Texten (Zähler und Markierungen)
  // ---------------------------------------------------------------------

  const reToken = new RegExp(P`[\p{L}\p{N}]+(?:[*∗＊﹡⋆:：꞉_＿·•‧∙⋅\/\-'’][\p{L}\p{N}]*)*`, 'gu');

  function tokenize(s) {
    const out = [];
    reToken.lastIndex = 0;
    let m;
    while ((m = reToken.exec(s)) !== null) out.push({ s: m.index, e: m.index + m[0].length, w: m[0] });
    return out;
  }

  // Zusammenhängende geänderte Wortgruppen: [{a: [von, bis], b: [von, bis]}]. Bei reinen Löschungen
  // wird das angrenzende Wort der Gegenseite genommen, damit immer etwas markiert werden kann.
  function diffRanges(a, b) {
    if (a === b) return [];
    const ta = tokenize(a);
    const tb = tokenize(b);
    let pre = 0;
    while (pre < ta.length && pre < tb.length && ta[pre].w === tb[pre].w) pre++;
    let suf = 0;
    while (suf < ta.length - pre && suf < tb.length - pre &&
           ta[ta.length - 1 - suf].w === tb[tb.length - 1 - suf].w) suf++;
    const A = ta.slice(pre, ta.length - suf);
    const B = tb.slice(pre, tb.length - suf);
    // gemeinsame Wörter (LCS) in der Mitte, falls überschaubar
    const pairs = [];
    if (A.length && B.length && A.length * B.length <= 160000) {
      const w = B.length + 1;
      const L = new Uint16Array((A.length + 1) * w);
      for (let i = A.length - 1; i >= 0; i--) {
        for (let j = B.length - 1; j >= 0; j--) {
          L[i * w + j] = A[i].w === B[j].w ? L[(i + 1) * w + j + 1] + 1
            : Math.max(L[(i + 1) * w + j], L[i * w + j + 1]);
        }
      }
      let i = 0, j = 0;
      while (i < A.length && j < B.length) {
        if (A[i].w === B[j].w) { pairs.push([i, j]); i++; j++; }
        else if (L[(i + 1) * w + j] >= L[i * w + j + 1]) i++;
        else j++;
      }
    }
    pairs.push([A.length, B.length]);
    const hunks = [];
    let ia = 0, ib = 0;
    pairs.forEach(function (pr) {
      if (pr[0] > ia || pr[1] > ib) {
        const sa = ta[pre + ia], ea = ta[pre + pr[0] - 1];
        const sb = tb[pre + ib], eb = tb[pre + pr[1] - 1];
        const near = function (list, idx) { return list[idx] || list[idx - 1]; };
        const ra = pr[0] > ia ? [sa.s, ea.e] : (function () { const n = near(ta, pre + ia); return n ? [n.s, n.e] : [0, a.length]; })();
        const rb = pr[1] > ib ? [sb.s, eb.e] : (function () { const n = near(tb, pre + ib); return n ? [n.s, n.e] : [0, b.length]; })();
        hunks.push({ a: ra, b: rb });
      }
      ia = pr[0] + 1;
      ib = pr[1] + 1;
    });
    if (!hunks.length) hunks.push({ a: [0, a.length], b: [0, b.length] });
    return hunks;
  }

  // ---------------------------------------------------------------------
  // Einstiegspunkt
  // ---------------------------------------------------------------------

  // Unsichtbare Trennzeichen (Soft Hyphen, Zero-Width-Zeichen), die Seiten in Wörter einbauen
  const INVISIBLE = /[­​‌‍⁠]/;
  const INVISIBLE_ALL = /[­​‌‍⁠]/g;

  // stats (optional): Objekt, in dem je Regelgruppe die Zahl der Ersetzungen mitgezählt wird.
  // Zitate in Anführungszeichen: „…“, "…", “…”, »…«, «…»
  const QUOTED = /(„[^“”"\n]*[“”"]|"[^"\n]*"|“[^“”\n]*”|»[^«»\n]*«|«[^«»\n]*»)/;

  function entgender(text, opts, stats) {
    const inner = function (x) {
      if (!opts.skipQuotes || !/["„“”»«]/.test(x)) return entgenderCore(x, opts, stats);
      return x.split(QUOTED).map(function (part, i) {
        return i % 2 ? part : entgenderCore(part, opts, stats);
      }).join('');
    };
    if (INVISIBLE.test(text)) {
      // Erst ohne Trennzeichen prüfen: Wurde nichts geändert, bleibt der Originaltext erhalten.
      const plain = text.replace(INVISIBLE_ALL, '');
      const out = inner(plain);
      return out === plain ? text : out;
    }
    return inner(text);
  }

  // ---------------------------------------------------------------------
  // Entgendern nach Phettberg: Lesys (Plural), das Lehry (Singular)
  // Nur bekannte Personenbezeichnungen, damit Wörter wie Babys oder Partys unberührt bleiben.
  // Singular: -er entfällt, sonst wird -y angehängt. Plural: -ys. Artikel: das / die.
  // ---------------------------------------------------------------------

  const PH_SG = {};
  const PH_PL = {};
  const PH_N = /^(?:Student|Patient|Passant|Kandidat|Kunde|Kollege|Experte|Journalist|Aktivist|Fotograf|Mensch|Demonstrant)$/;

  function phAdd(base, pl, o) {
    o = o || {};
    const sg = o.sg || (/er$/.test(base) ? base.slice(0, -2) : /e$/.test(base) ? base.slice(0, -1) : base);
    const ps = o.pl || (/er$/.test(pl) || /en$/.test(pl) ? pl.slice(0, -2) : /[es]$/.test(pl) ? pl.slice(0, -1) : pl);
    PH_SG[sg] = { base: base, f: !!o.f, adj: !!o.adj };
    PH_PL[ps] = { pl: pl, adj: !!o.adj };
  }

  ('Leser Lehrer Schüler Arbeiter Mitarbeiter Nutzer Benutzer Bürger Wähler Zuschauer Zuhörer Hörer Fahrer Autofahrer Radfahrer ' +
   'Spieler Verkäufer Käufer Politiker Künstler Nachbar Mieter Vermieter Besucher Teilnehmer Anwohner Einwohner Bewohner Fußgänger ' +
   'Verbraucher Anbieter Gründer Unternehmer Berater Trainer Betreuer Pfleger Erzieher Händler Redner Sprecher Leiter Bäcker Schreiber ' +
   'Sänger Tänzer Maler Nothelfer Kellner Raucher Kritiker Österreicher Bürgermeister Wanderer Reisende Helfer Retter Schwimmer Läufer Lieferer')
    .split(' ').forEach(function (w) { if (w !== 'Reisende') phAdd(w, w); });
  phAdd('Bürgermeister', 'Bürgermeister', { sg: 'Bürgymeist', pl: 'Bürgymeist' });
  [['Student', 'Studenten'], ['Patient', 'Patienten'], ['Passant', 'Passanten'], ['Kandidat', 'Kandidaten'], ['Demonstrant', 'Demonstranten'],
   ['Journalist', 'Journalisten'], ['Aktivist', 'Aktivisten'], ['Fotograf', 'Fotografen'], ['Mensch', 'Menschen'], ['Kunde', 'Kunden'],
   ['Kollege', 'Kollegen'], ['Experte', 'Experten'], ['Autor', 'Autoren'], ['Moderator', 'Moderatoren'], ['Direktor', 'Direktoren'],
   ['Professor', 'Professoren'], ['Pilot', 'Piloten'], ['Wirt', 'Wirte'], ['Freund', 'Freunde'], ['Gast', 'Gäste'], ['Koch', 'Köche'],
   ['Arzt', 'Ärzte'], ['Chef', 'Chefs'], ['Gott', 'Götter']].forEach(function (x) {
    if (x[0] === 'Gott') { PH_SG.Gott = { base: 'Gott', f: false, adj: false }; return; }
    phAdd(x[0], x[1]);
  });
  phAdd('Lehrling', 'Lehrlinge', { sg: 'Lehrl', pl: 'Lehrl' });
  [['Person', 'Personen'], ['Hilfskraft', 'Hilfskräfte'], ['Fachkraft', 'Fachkräfte'], ['Lehrkraft', 'Lehrkräfte'], ['Pflegekraft', 'Pflegekräfte']]
    .forEach(function (x) { phAdd(x[0], x[1], { f: true }); });
  // Substantivierte Adjektive: der Deutsche, ein Deutscher, die Deutschen
  ['Deutscher', 'Extrovertierter', 'Introvertierter', 'Angestellter', 'Verwandter', 'Bekannter', 'Abgeordneter', 'Vorgesetzter']
    .forEach(function (w) { phAdd(w, w.slice(0, -1), { adj: true }); });

  // Artikel im Singular: [maskulin, feminin, Fall] ('G' Genitiv, 'D' Dativ, '' Nominativ/Akkusativ)
  const PH_DET = {
    das: ['der', 'die', ''], dem: ['dem', 'der', 'D'], des: ['des', 'der', 'G'],
    dieses: ['dieser', 'diese', ''], diesem: ['diesem', 'dieser', 'D'], jedes: ['jeder', 'jede', ''], jedem: ['jedem', 'jeder', 'D'],
    kein: ['kein', 'keine', ''], keinem: ['keinem', 'keiner', 'D'], ein: ['ein', 'eine', ''], einem: ['einem', 'einer', 'D'],
    eines: ['eines', 'einer', 'G']
  };
  const PH_DEF = /^(?:das|dem|des|dieses|diesem|jedes|jedem)$/i;
  const PH_WEAKPL = /^(?:die|diese|alle|jene|beide|manche|solche|welche|unsere|meine|deine|seine|ihre|eure|den|dem)$/i;
  const QUICK_PH = /\p{Lu}\p{Ll}+ys?(?![\p{L}])/u;
  const PH_DETS = Object.keys(PH_DET).reduce(function (a, k) { return a.concat(k, k.charAt(0).toUpperCase() + k.slice(1)); }, []).join('|');
  const rePh = new RegExp(P`(?<![\p{L}])(?:(${PH_DETS})(\s+))?(?:(\p{L}\p{Ll}{2,}e[sn]?)(\s+))?(?<![\p{L}])(\p{Lu}\p{Ll}*?)(ys|y)(?![\p{L}])`, 'gu');

  function phettberg(t) {
    return t.replace(rePh, function (m, det, sp1, adj, sp2, stem, end, offset, str) {
      const ys = end === 'ys';
      const pre = (det ? det + sp1 : '') + (adj ? adj + sp2 : '');
      const ctx = str.slice(0, offset) + pre;
      const d = det ? PH_DET[det.toLowerCase()] : null;
      if (ys && !(d && d[2] === 'G')) {
        // Plural
        const e = PH_PL[stem];
        if (!e || det) return m;
        let w = e.pl;
        const words = ctx.split(reClauseCut).pop().trim().split(/\s+/).filter(Boolean).slice(-2);
        if (e.adj) {
          if (pluralDative(ctx) || words.some(function (x) { return PH_WEAKPL.test(x); })) w = w + 'n';
        } else if (pluralDative(ctx)) {
          w = dativePlural(w);
        }
        return pre + w;
      }
      // Singular
      const e = PH_SG[stem];
      if (!e) return m;
      if (ys !== !!(d && d[2] === 'G')) return m;
      const gen = ys;
      const dat = !!(d && d[2] === 'D');
      let word = e.base;
      if (e.adj) {
        if (d && PH_DEF.test(det)) word = e.base.slice(0, -1) + (dat || gen ? 'n' : '');
        else if (d && (dat || gen)) word = e.base.slice(0, -2) + 'en';
      } else if (!e.f) {
        if (dat && PH_N.test(e.base)) word = /e$/.test(e.base) ? e.base + 'n' : e.base + 'en';
        if (gen) word = PH_N.test(e.base) ? (/e$/.test(e.base) ? e.base + 'ns' : e.base + 'ens') : e.base + (/[sßxz]$/.test(e.base) ? 'es' : 's');
      }
      let det2 = '';
      if (det) {
        const dd = e.f ? d[1] : d[0];
        det2 = (/^\p{Lu}/u.test(det) ? dd.charAt(0).toUpperCase() + dd.slice(1) : dd) + sp1;
      }
      let adj2 = '';
      if (adj) {
        adj2 = adj;
        if (/es$/.test(adj) && adj.length > 4) adj2 = adj.slice(0, -2) + (e.f ? 'e' : 'er');
        adj2 += sp2;
      }
      return det2 + adj2 + word;
    });
  }

  function entgenderCore(text, opts, stats) {
    let t = text;
    const run = function (name, fn) {
      const before = t;
      t = fn(before);
      if (stats && t !== before) stats[name] = (stats[name] || 0) + diffRanges(before, t).length;
    };
    if (opts.custom.length) {
      run('custom', function (x) {
        for (let i = 0; i < opts.custom.length; i++) {
          opts.custom[i].re.lastIndex = 0;
          x = x.replace(opts.custom[i].re, function () { return opts.custom[i].to; });
        }
        return x;
      });
    }
    if (t.length < 4) return t;
    const r = opts.rules;
    if (r.phettberg && QUICK_PH.test(t)) run('phettberg', phettberg);
    const gq = QUICK.test(t);
    const tq = (r.oldTerms || r.oldTermsHarsh) && QUICK_TERMS.test(t);
    const aq = r.anglicisms && opts.german && QUICK_ANG.test(t);
    if (!gq && !tq && !aq) return t;
    if (gq) {
      if (r.determiners) run('determiners', determiners);
      if (r.articles) run('articles', articles);
      if (r.doubles) run('artPairs', function (x) { return artPairs(x, opts); });
      if (r.doubles) run('pronounPairs', function (x) { return pronounPairs(x, opts); });
      if (r.abbreviations) run('abbreviations', function (x) { return abbreviations(x, opts); });
      if (r.indefinite) run('indefinite', function (x) { return indefinite(x, opts); });
      if (r.doubles) run('doubles', function (x) { return doubles(x, opts); });
      if (r.gap) run('gap', function (x) { return gap(x, opts); });
      if (r.participles) run('participles', function (x) { return participles(x, opts); });
    }
    if (tq) {
      if (r.oldTerms) run('oldTerms', function (x) { return oldTerms(x, opts); });
      if (r.oldTermsHarsh) run('oldTermsHarsh', function (x) { return oldTermsHarsh(x, opts); });
    }
    if (aq) run('anglicisms', function (x) { return anglicisms(x, opts); });
    return t;
  }

  const api = {
    DEFAULT_SETTINGS: DEFAULT_SETTINGS,
    mergeSettings: mergeSettings,
    buildOptions: buildOptions,
    siteDisabled: siteMatches,
    entgender: entgender,
    quickCheck: quickCheck,
    diffRanges: diffRanges,
    whiteItalic: whiteItalic,
    pluralMasc: pluralMasc,
    singularMasc: singularMasc
  };

  root.Entgender = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
