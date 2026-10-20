#!/usr/bin/env python3
"""Erzeugt den DICT-Abschnitt in rules.js (Personenbezeichnungen: Regeln und Ausnahmen).

Quelle: german-nouns (https://github.com/gambolputty/german-nouns), abgeleitet aus dem
deutschen Wiktionary, Lizenz CC BY-SA 4.0. Die erzeugte Datei steht daher ebenfalls
unter CC BY-SA 4.0 (kompatibel mit GPL-3.0 dieses Projekts).

Aufruf: python3 tools/build_dict.py <pfad/zu/nouns.csv> [--cv]
"""
import csv, sys, json, re, random, os
from collections import Counter, defaultdict

LET = re.compile(r'^[A-Za-zÄÖÜäöüß]+$')
UML = {'ä': 'a', 'ö': 'o', 'ü': 'u'}

def load(path):
    rows = list(csv.DictReader(open(path, encoding='utf-8')))
    fem, masc = set(), {}
    for x in rows:
        if 'Substantiv' not in x['pos']:
            continue
        if x['genus'] == 'f':
            fem.add(x['lemma'])
        elif x['genus'] == 'm' and 'adjektivische' not in x['pos']:
            masc.setdefault(x['lemma'], []).append(x['nominativ plural'])
    pairs = {}
    for f in sorted(fem):
        if not f.endswith('in') or len(f) < 6:
            continue
        s = f[:-2]
        cands = [s, s + 'e']
        for i in range(len(s) - 1, -1, -1):
            if s[i] in UML:
                c = s[:i] + UML[s[i]] + s[i + 1:]
                cands += [c, c + 'e']
                break
        # bevorzugt: -er-Form (Zauberin -> Zauberer), schwache -e-Form (Russin -> Russe) vor der Kurzform
        er = [s + 'er'] if (s + 'er') in masc else []
        undone = [c for c in cands if c not in (s, s + 'e') and c in masc]
        weak = [c for c in cands if c.endswith('e') and c in masc and any(p.endswith('n') for p in masc[c])]
        pref = weak + (er + [s] if s in masc else undone + er)
        for c in pref + cands:
            if c in masc:
                pl = next((p for p in masc[c] if p), '')
                if pl and LET.match(s) and LET.match(c) and LET.match(pl.replace(' ', 'x')):
                    pairs[s.lower()] = (c.lower(), pl.lower())
                break
    return pairs

def code(s, t):
    p = 0
    while p < len(s) and p < len(t) and s[p] == t[p]:
        p += 1
    return '%d%s' % (len(s) - p, t[p:])

def apply(s, c):
    m = re.match(r'(\d+)(.*)$', c)
    n = int(m.group(1))
    return s[:len(s) - n] + m.group(2)

def pair_code(s, v):
    return code(s, v[0]) + '/' + code(s, v[1])

def learn(items, maxlen=7):
    """items: {stem: (sing, plural)}. Liefert Endungsregeln {suffix: code}."""
    codes = {s: pair_code(s, v) for s, v in items.items()}
    rules = {'': Counter(codes.values()).most_common(1)[0][0]}
    by_suffix = [defaultdict(list) for _ in range(maxlen + 1)]
    for s in items:
        for L in range(1, min(maxlen, len(s)) + 1):
            by_suffix[L][s[-L:]].append(s)

    def predict(s):
        for L in range(min(maxlen, len(s)), 0, -1):
            if s[-L:] in rules:
                return rules[s[-L:]]
        return rules['']

    for L in range(1, maxlen + 1):
        for suf, stems in sorted(by_suffix[L].items()):
            if len(stems) < 3:
                continue
            cnt = Counter(codes[s] for s in stems)
            best, n = cnt.most_common(1)[0]
            if n / len(stems) < 0.6:
                continue
            parent = predict(suf)
            par_ok = sum(1 for s in stems if codes[s] == parent)
            if n - par_ok >= 2 and best != parent:
                rules[suf] = best
    return rules, predict

def main():
    path = sys.argv[1]
    pairs = load(path)
    print('Paare:', len(pairs), file=sys.stderr)
    if '--cv' in sys.argv:
        keys = sorted(pairs)
        random.Random(1).shuffle(keys)
        cut = len(keys) * 4 // 5
        tr = {k: pairs[k] for k in keys[:cut]}
        rules, predict = learn(tr)
        ok = sum(1 for k in keys[cut:] if predict(k) == pair_code(k, pairs[k]))
        print('Kreuzvalidierung Endungsregeln: %d/%d' % (ok, len(keys) - cut), file=sys.stderr)
    rules, predict = learn(pairs)
    # Ausnahmen: alles, was Regeln (auch mit Zusammensetzung ueber Ausnahmen) nicht treffen
    exc = {}
    for s in sorted(pairs, key=len):
        c = pair_code(s, pairs[s])
        pred = None
        # Zusammensetzung ueber bereits gespeicherte Ausnahmen
        for k in sorted(exc, key=len, reverse=True):
            if len(k) >= 4 and len(k) < len(s) and s.endswith(k):
                pred = exc[k]
                break
        if pred is None:
            pred = predict(s)
        if pred != c:
            exc[s] = c
    # handgepflegte Nachtraege (Luecken im Wiktionary)
    exc.update({'muslim': '0/0e', 'fan': '0/0s', 'chef': '0/0s', 'star': '0/0s', 'boss': '0/0es'})
    print('Regeln:', len(rules), 'Ausnahmen:', len(exc), file=sys.stderr)
    rs = ';'.join('%s=%s' % (k, v) for k, v in sorted(rules.items(), key=lambda kv: (len(kv[0]), kv[0])) if k)
    es = ';'.join('%s=%s' % (k, v) for k, v in sorted(exc.items()))
    block = (
        "  // DICT-BEGIN (erzeugt von tools/build_dict.py, nicht von Hand aendern)\n"
        "  // Quelle: german-nouns (https://github.com/gambolputty/german-nouns), abgeleitet aus dem\n"
        "  // deutschen Wiktionary, CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/).\n"
        "  // Dieser Abschnitt ist eine bearbeitete Fassung und steht ebenfalls unter CC BY-SA 4.0.\n"
        "  // Format: Stamm=Code, Code = \"<Einzahl>/<Mehrzahl>\", je \"<n><Anhang>\":\n"
        "  // n Zeichen am Ende des Stamms entfernen, Anhang anfuegen.\n"
        "  const DICT = {\n"
        "    base: %s,\n"
        "    rules: %s,\n"
        "    exceptions: %s\n"
        "  };\n"
        "  // DICT-END"
    ) % (json.dumps(rules[''], ensure_ascii=False), json.dumps(rs, ensure_ascii=False), json.dumps(es, ensure_ascii=False))
    target = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'rules.js')
    src = open(target, encoding='utf-8').read()
    src2 = re.sub(r'  // DICT-BEGIN.*?  // DICT-END', lambda m: block, src, flags=re.S)
    if src2 == src and 'DICT-BEGIN' not in src:
        raise SystemExit('Marker DICT-BEGIN fehlt in rules.js')
    open(target, 'w', encoding='utf-8').write(src2)

main()
