"""Run once, by hand: turns DOAJ's archived journal lists (Zenodo community "doajdata", CC0) into data/archive.tsv.
Usage: python3 archive.py <folder with YYYY-MM-DD.xlsx or .csv.gz> <archive.tsv>     needs openpyxl
Each line: all ISSNs of one journal, a tab, then what the lists said, only where it changed:
date=0 no fee, date=EUR2490;USD2850 the fee, date=? not stated, date=- journal not in that list."""
import csv, glob, gzip, io, os, re, sys
csv.field_size_limit(10**8)

def rows(f):
    if f.endswith('.xlsx'):
        import openpyxl
        for r in openpyxl.load_workbook(f, read_only=True).worksheets[0].iter_rows(values_only=True):
            yield ['' if c is None else str(c) for c in r]
    else:
        yield from csv.reader(io.TextIOWrapper(gzip.open(f), encoding='utf-8-sig'))

def issn(s):
    s = s.strip().upper().replace('–', '-')
    return s if re.fullmatch(r'\d{4}-\d{3}[\dX]', s) else None

def fee(yes, amount, currency):
    if yes == 'No': return '0'
    if yes != 'Yes' or not amount: return '?'
    parts = re.findall(r'(\d+) ([A-Z]{3})', amount) or ([(re.sub(r'\D.*', '', amount), currency[:3])] if currency else [])
    parts = sorted({c + a for a, c in parts if a and int(a)})
    return ';'.join(parts) or '?'

def read(f):
    it = rows(f); h = next(it); i = {k: n for n, k in enumerate(h)}
    yes = i.get('APC', i.get('Journal article processing charges (APCs)'))
    for r in it:
        r += [''] * (len(h) - len(r))
        ids = [x for x in (issn(r[i['Journal ISSN (print version)']]), issn(r[i['Journal EISSN (online version)']])) if x]
        if ids: yield ids, fee(r[yes], r[i['APC amount']], r[i['Currency']] if 'Currency' in i else '')

if __name__ == '__main__':
    folder, out = sys.argv[1:3]
    lists = {os.path.basename(f)[:10]: list(read(f)) for f in sorted(glob.glob(f'{folder}/20*')) if os.path.basename(f) >= '2015'}
    up = {}
    def root(x):
        up.setdefault(x, x)
        while up[x] != x: up[x] = up[up[x]]; x = up[x]
        return x
    for l in lists.values():
        for ids, _ in l:
            for x in ids[1:]: up[root(x)] = root(ids[0])
            root(ids[0])
    said, clash = {}, set()
    for day, l in lists.items():
        for ids, v in l:
            s = said.setdefault(root(ids[0]), {})
            if day in s and s[day] != v: clash.add(root(ids[0]))
            s[day] = v
    names = {}
    for x in up: names.setdefault(root(x), []).append(x)
    n = 0
    with open(out, 'w') as o:
        for k in sorted(said):
            if k in clash: continue  # two journals share an ISSN: we cannot tell whose fee it was
            line, last = [], None
            for day in lists:
                v = said[k].get(day, '-')
                if last is None and v in '?-': continue
                if v != last: line.append(f'{day}={v}'); last = v
            if line: o.write(' '.join(sorted(names[k])) + '\t' + ' '.join(line) + '\n'); n += 1
    print(n, 'journals;', len(clash), 'left out, unclear ISSN; days', *lists)
