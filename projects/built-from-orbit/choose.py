"""Which pass of the satellite becomes the picture. No image library needed here, so test/ can check it anywhere."""
import datetime as dt

day = lambda f: dt.date.fromisoformat(f['properties']['datetime'][:10])
def apart(a, b): d = abs(a.timetuple().tm_yday - b); return min(d, 365 - d)
def anchor(s): return s.get('season') or (196 if s['lat'] >= 33 else 15 if s['lat'] <= -30 else 350) # summer where there are seasons, the dry months elsewhere

def score(c, usual):
    """Lower is better. c: pale = share of the frame that is much brighter than in the other passes, bright = so bright that it must be cloud and not
    muddy water, dark = much darker (shadows stand somewhere else each time), haze, off = days from the season. usual = haze the place normally has."""
    return c['bright'] + 0.5 * c['pale'] + 0.4 * c['dark'] + 1.5 * max(0, c['haze'] - usual) + c['off'] / 5000
def clean(c, usual, f=1): return c['bright'] <= 0.012 * f and c['pale'] <= 0.06 * f and c['haze'] <= usual + 0.02 * f
def yearly(years, usual):
    """The best pass of every year. A year whose best pass still has clouds is left out, unless too few would remain."""
    best = sorted(((y, min(l, key=lambda c: score(c, usual))) for y, l in years.items() if l), key=lambda e: score(e[1], usual))
    good = [e for e in best if e[1]['bright'] <= 0.03 and e[1]['haze'] <= usual + 0.05]; rest = [e for e in best if e not in good]
    more = [e for e in rest if e[1]['bright'] <= 0.08][:max(0, 8 - len(good))]; more += [e for e in rest if e not in more][:max(0, 5 - len(good) - len(more))]
    return dict(sorted(good + more))
def newest(l, usual, last=None):
    """The latest clean pass, or none: next week there is another one. When the last picture is over half a year old, a few small clouds are fine."""
    l = sorted(l, key=lambda c: c['day'], reverse=True); old = last and l and (dt.date.fromisoformat(l[0]['day']) - dt.date.fromisoformat(last)).days > 180
    return next((c for c in l if clean(c, usual)), None) or (next((c for c in l if clean(c, usual, 2.5)), None) if old else None)

def thin(days, at):
    """One picture a year, the one closest to the season, and the newest."""
    best = {}; off = lambda k: apart(dt.date.fromisoformat(k), at)
    for k in sorted(days): best[k[:4]] = min(best.get(k[:4], k), k, key=off)
    return sorted({*best.values(), max(days)}) if days else []

def pair(ks, lat, at):
    """First against last: the newest, unless it shows another season in a place that has seasons."""
    off = apart(dt.date.fromisoformat(ks[-1]), at); return [ks[0], ks[-1] if abs(lat) < 33 or off <= 75 or len(ks) < 3 else ks[-2]]
