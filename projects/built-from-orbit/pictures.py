# Cuts one clear picture per year, always from the same season, and the newest one out of the free Sentinel-2 archive for every building site.
# Reads sites.json (slug, lat, lon, km) and data/pictures.json, writes new pictures to <out>/img/<slug>/<date>.webp, small ones and a card for sharing.
# Usage: python3 pictures.py <out folder> [slug ...]
import concurrent.futures as cf, datetime as dt, json, os, sys, time, urllib.request
os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', AWS_NO_SIGN_REQUEST='YES', GDAL_HTTP_MAX_RETRY='4', GDAL_HTTP_RETRY_DELAY='2', GDAL_HTTP_TIMEOUT='40', CPL_VSIL_CURL_ALLOWED_EXTENSIONS='.tif', VSI_CACHE='TRUE')
import numpy as np, rasterio
from PIL import Image, ImageDraw, ImageFont
from rasterio.enums import Resampling
from rasterio.vrt import WarpedVRT
from rasterio.warp import transform
from rasterio.windows import Window

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from choose import anchor, apart, day, newest, pair, thin, yearly

HERE = os.path.dirname(os.path.abspath(__file__)); OUT = sys.argv[1]; ONLY = set(sys.argv[2:])
TODAY = dt.date.fromisoformat(os.environ.get('TODAY') or dt.datetime.now(dt.timezone.utc).date().isoformat())
SITES = [s for s in json.load(open(os.environ.get('SITES') or f'{HERE}/sites.json')) if not ONLY or s['slug'] in ONLY]
FILE = f'{HERE}/data/pictures.json'; DATA = json.load(open(FILE)) if os.path.exists(FILE) else {}
SIZE, FIRST, FRESH, NEED = 900, 2017, 25, 0.985 # longest side in pixels; first year with enough pictures in the archive; a newer picture must be this many days newer; share of the frame that must be clear

def search(lat, lon, a, b, limit=100, cloud=35):
    q = {'collections': ['sentinel-2-l2a'], 'intersects': {'type': 'Point', 'coordinates': [lon, lat]}, 'datetime': f'{a}T00:00:00Z/{b}T23:59:59Z', 'query': {'eo:cloud_cover': {'lt': cloud}}, 'limit': limit}
    for i in range(4):
        try:
            r = urllib.request.Request('https://earth-search.aws.element84.com/v1/search', json.dumps(q).encode(), {'content-type': 'application/json', 'user-agent': 'open-data-site/1.0'})
            return json.load(urllib.request.urlopen(r, timeout=45))['features']
        except Exception:
            if i == 3: raise
            time.sleep(3 * (i + 1))

def read(href, s, out, how):
    """The square window around the site, always in the same map grid: at the edge of two grids north would tilt from one picture to the next."""
    grid = f"EPSG:{326 if s['lat'] >= 0 else 327}{int((s['lon'] + 180) // 6) + 1:02d}"
    def cut(d):
        x, y = transform('EPSG:4326', d.crs, [s['lon']], [s['lat']]); row, col = d.index(x[0], y[0]); n = s['km'] * 1000 / abs(d.res[0])
        return d.read(1, window=Window(col - n / 2, row - n / 2, n, n), out_shape=(out, out), resampling=how, boundless=True, fill_value=0)
    with rasterio.open(href) as d:
        if str(d.crs) == grid: return cut(d)
        x, y = transform('EPSG:4326', grid, [s['lon']], [s['lat']]); m = s['km'] * 500 + 300; r = abs(d.res[0]); k = int(2 * m / r)
        with WarpedVRT(d, crs=grid, transform=rasterio.transform.from_origin(x[0] - m, y[0] + m, r, r), width=k, height=k, resampling=Resampling.nearest if how == Resampling.nearest else Resampling.cubic) as v:
            n = s['km'] * 1000 / r; return v.read(1, window=Window((k - n) / 2, (k - n) / 2, n, n), out_shape=(out, out), resampling=how)

def clear(f, s):
    """Share of the window that is really free of cloud and shadow, and what covers it: water, green, bare or built."""
    c = read(f['assets']['scl']['href'], s, 200, Resampling.nearest)
    if (c == 0).mean() > 0.0005: return None
    # 8, 9, 10: cloud, 3: its shadow, 11: snow. Dark areas (2) and unclassified (7) are kept, bright roofs often end up there.
    ok = ~np.isin(c, [3, 8, 9, 10, 11]); land = np.isin(c, [2, 4, 5, 6, 7])
    return float(ok.mean()), {'water': round(float((c == 6).mean()) * 100, 1), 'green': round(float((c == 4).mean()) * 100, 1), 'bare': round(float((c == 5).mean()) * 100, 1), 'sure': round(float(land.mean()) * 100, 1)}

def pixels(f, s):
    """Reflectance of the ground. The archive has already taken off the offset of newer scenes, also where its own flag says no (checked in 80 scenes)."""
    n = min(SIZE, int(s['km'] * 100))
    return np.stack([np.clip(read(f['assets'][b]['href'], s, n, Resampling.bilinear).astype('float32'), 1, 14000) / 1e4 for b in ('red', 'green', 'blue')])

def gather(fs, s, order, tries, want, at, failed=None):
    """The first passes in this order that are clear by the archive's own mask, with a small blue picture of each: blue shows haze and cloud best."""
    seen, got = set(), []
    for f in sorted(fs, key=order):
        if day(f) in seen: continue
        seen.add(day(f)); tries -= 1
        if tries < 0 or len(got) >= want: break
        try:
            c = clear(f, s)
            if not c or c[0] < s.get('need', NEED): continue
            b = read(f['assets']['blue']['href'], s, 200, Resampling.nearest) / 1e4
        except Exception: failed is not None and failed.append(f['id']); continue
        if (b <= 0).mean() < 0.0005: got.append({'f': f, 'day': day(f).isoformat(), 'b': b.astype('float32'), 'facts': c[1], 'haze': float(np.percentile(b, 10)), 'off': apart(day(f), at)})
    return got

def compare(l, others):
    """Clouds stand somewhere else in every pass, buildings do not. So each pass is held against the median of the others."""
    for c in l:
        refs = [o['b'] for o in [*l, *others] if o is not c]
        if len(refs) < 2: c['bright'] = c['pale'] = float((c['b'] > 0.3).mean()); c['dark'] = 0.0; continue
        r = np.median(np.stack(refs), 0); lo, hi = np.percentile(r, [1, 99]); d = (c['b'] - r) / max(hi - lo, 0.04)
        c['bright'], c['pale'], c['dark'] = float(((d > 0.25) & (c['b'] > 0.16)).mean()), float((d > 0.25).mean()), float(((d < -0.25) & (r > 0.05)).mean()) # muddy water is bright too, but never as bright as a cloud
    return l

def tone(x, look):
    """The same setting for every picture of a place, so that only the ground changes."""
    y = np.clip((x - look['lo']) / (look['hi'] - look['lo']), 0, 1) ** (1 / look['gamma'])
    return Image.fromarray((np.moveaxis(y, 0, 2) * 255 + 0.5).astype('uint8'))

FONT = lambda name, size: ImageFont.truetype(f'{HERE}/fonts/{name}.ttf', size)
def small(s, d, folder):
    """Two thumbnails for lists and one picture for sharing, first year beside today."""
    a, b = d['pair']; get = lambda k: Image.open(f'{folder}/{k}.webp').convert('RGB')
    get(a).resize((360, 360), Image.LANCZOS).save(f'{folder}/a.webp', quality=66, method=6); get(b).resize((360, 360), Image.LANCZOS).save(f'{folder}/b.webp', quality=66, method=6)
    c = Image.new('RGB', (1200, 630), '#0b0c0d'); w = ImageDraw.Draw(c)
    for i, k in enumerate((a, b)):
        p = get(k).resize((597, 597), Image.LANCZOS).crop((0, 34, 597, 564)); x = i * 603; c.paste(p, (x, 0)); w.rectangle((x + 16, 16, x + 92, 50), fill='#0b0c0d'); w.text((x + 26, 21), k[:4], font=FONT('mono', 21), fill='#ff5a36' if i else '#e9e7e1')
    w.text((22, 552), s['name'], font=FONT('bold', 46), fill='#e9e7e1'); t = 'Built from Orbit'; f = FONT('mono', 17); w.text((1178 - w.textlength(t, font=f), 573), t, font=f, fill='#9a9da1'); c.save(f'{folder}/card.jpg', quality=80, optimize=True)

def job(s):
    d = DATA.get(s['slug']) or {'pics': []}; have = {p['d']: p for p in d['pics']}; img = lambda x: f"{OUT}/img/{s['slug']}/{x}.webp"; log = []
    pin = [s['lat'], s['lon'], s['km']]
    if d.get('pin') != pin: d, have = {'pics': [], 'pin': pin}, {} # moved: start again
    for k in list(have):
        if not os.path.exists(img(k)): have.pop(k)
    at = anchor(s)
    new, x, years, failed = {}, {}, {}, {}; add = lambda c: new.__setitem__(c['day'], c)
    for y in range(FIRST, TODAY.year + 1):
        got = [k for k in have if k[:4] == str(y)]; now = y == TODAY.year
        if str(y) in d.get('none', []) or (got and (y < TODAY.year - 1 or min(apart(dt.date.fromisoformat(k), at) for k in got) <= 45)): continue
        if now and TODAY.timetuple().tm_yday < min(at + 15, 350): continue # this year's season is still to come
        fs = search(s['lat'], s['lon'], f'{y}-01-01', min(f'{y}-12-31', TODAY.isoformat()), cloud=s.get('cloud', 35)); fs = [f for f in fs if not now or apart(day(f), at) <= 60]
        years[y] = gather(fs, s, lambda f: apart(day(f), at) + f['properties']['eo:cloud_cover'], 18, 5, at, failed.setdefault(y, []))
    last = max(have, default='2000-01-01'); fs = [f for f in search(s['lat'], s['lon'], (TODAY - dt.timedelta(days=150)).isoformat(), TODAY.isoformat(), 60, s.get('cloud', 35)) if (day(f) - dt.date.fromisoformat(last)).days >= FRESH]
    recent = gather(fs, s, lambda f: -day(f).toordinal(), 25, 5, at) if fs else []
    for y, l in years.items(): compare(l, [o for n in (y - 1, y + 1) for o in years.get(n, [])[:2]] if len(l) < 4 else [])
    compare(recent, [])
    haze = [v['haze'] for v in have.values()] + [c['haze'] for l in years.values() for c in l]; usual = float(np.median(haze)) if haze else 0.05
    picked = yearly(years, usual) if len(have) < 4 else {y: c for y, l in years.items() for c in [newest(l, usual)] if c}
    for c in picked.values(): add(c)
    for y in years:
        if y < TODAY.year - 1 and y not in picked and not failed[y] and not any(k[:4] == str(y) for k in have): d.setdefault('none', []).append(str(y)); log.append(f'{y} none')
    c = newest(recent, usual, max([*have, *new], default='2000-01-01'))
    if c and (dt.date.fromisoformat(c['day']) - dt.date.fromisoformat(max([*have, *new], default='2000-01-01'))).days >= FRESH: add(c)
    for k, c in new.items(): x[k] = pixels(c['f'], s)
    if x and 'look' not in d:
        allp = np.concatenate([v[:, ::3, ::3].ravel() for v in x.values()]); lo, hi = np.percentile(allp, [0.7, 99.3]); m = (np.median(allp) - lo) / (hi - lo)
        d['look'] = {'lo': round(float(lo), 4), 'hi': round(float(hi), 4), 'gamma': round(float(np.clip(np.log(m) / np.log(0.42), 1.0, 2.0)), 2)}
    folder = f"{OUT}/img/{s['slug']}"; os.makedirs(folder, exist_ok=True)
    for k, v in x.items(): tone(v, d['look']).save(img(k), quality=72, method=6); c = new[k]; have[k] = {'d': k, 'id': c['f']['id'], **c['facts'], 'haze': round(c['haze'], 3), 'odd': round(c['bright'], 3)}
    if not have: return s['slug'], d, 0, log
    ks = thin(have, at)
    for k in set(have) - set(ks): have.pop(k); os.path.exists(img(k)) and os.remove(img(k))
    d['pics'] = [have[k] for k in ks]; d['pair'] = pair(ks, s['lat'], at)
    if new or not os.path.exists(f'{folder}/card.jpg'): small(s, d, folder)
    return s['slug'], d, len(new), log

t = time.time(); done = fresh = 0
with cf.ThreadPoolExecutor(20) as ex:
    jobs = {ex.submit(job, s): s['slug'] for s in SITES}
    for f in cf.as_completed(jobs):
        try: k, d, n, log = f.result()
        except Exception as e: print(f'::warning::{jobs[f]}: {type(e).__name__} {str(e)[:120]}', flush=True); continue
        DATA[k] = d; done += 1; fresh += n; n and print(k, f"{len(d['pics'])} pictures, {n} new, {d['pics'][0]['d'] if d['pics'] else '-'} to {d['pics'][-1]['d'] if d['pics'] else '-'}", ' '.join(log), f'{time.time() - t:.0f}s', flush=True)
if done < len(SITES) * 0.7: sys.exit(f'only {done} of {len(SITES)} sites answered')
os.makedirs(f'{HERE}/data', exist_ok=True); json.dump(DATA, open(FILE, 'w'), separators=(',', ':'), sort_keys=True); print(f'{done} sites looked at, {fresh} new pictures, {time.time() - t:.0f}s')
