"""Makes every Retro Cup sound from scratch (no samples, nothing to license).
Run: pip install numpy scipy && python3 scripts/retro-cup/make-audio.py   (needs ffmpeg)"""
import subprocess, sys, tempfile, os
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
from scipy.io import wavfile

SR = 44100
OUT = sys.argv[1] if len(sys.argv) > 1 else 'public/arcade/retro-world-cup/audio'
os.makedirs(OUT, exist_ok=True)
rng = np.random.default_rng(1995)


def filt(x, lo=None, hi=None, order=2):
    if lo and hi: s = butter(order, [lo, hi], 'band', fs=SR, output='sos')
    elif hi: s = butter(order, hi, 'low', fs=SR, output='sos')
    else: s = butter(order, lo, 'high', fs=SR, output='sos')
    return sosfilt(s, x)


def save(name, x, peak, rate='96k'):
    x = np.atleast_2d(x)
    x = x if x.shape[0] == 2 else np.vstack([x, x])
    x = np.tanh(x / np.abs(x).max() * 1.25) / np.tanh(1.25) * peak
    with tempfile.NamedTemporaryFile(suffix='.wav') as f:
        wavfile.write(f.name, SR, (x.T * 32767).astype(np.int16))
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', f.name, '-b:a', rate, f'{OUT}/{name}.mp3'], check=True)
    print(name, f'{x.shape[1] / SR:.1f}s', f'rms {20 * np.log10(np.sqrt((x ** 2).mean())):.1f}dB')


def wrap(x, n):
    """fold the tail back onto the start so a loop has no seam"""
    y = x[..., :n].copy()
    t = x.shape[-1] - n
    y[..., :t] += x[..., n:]
    return y


# ------------------------------------------------------------------ crowd
VOWEL = {'ah': [(730, 1), (1090, .6), (2440, .22)], 'oh': [(480, 1), (850, .5), (2400, .1)], 'eh': [(560, 1), (1750, .4), (2500, .25)]}


def voices(n, dur, f0, shape, vowel, spread=.0):
    """a crowd is many slightly different people: sum n buzzing throats, then shape the mouth"""
    N = int(dur * SR); t = np.arange(N) / SR; out = np.zeros((2, N))
    for _ in range(n):
        base = f0(rng) * (1 + rng.normal(0, .02))
        drift = np.interp(t, np.linspace(0, dur, 12), rng.normal(0, .035, 12))
        ph = np.cumsum(base * shape(t) * (1 + drift + .012 * np.sin(2 * np.pi * rng.uniform(4, 7) * t + rng.uniform(0, 6)))) / SR
        s = 2 * (ph % 1) - 1 + rng.normal(0, .35, N)
        d = int(rng.uniform(0, spread) * SR); s = np.roll(s, d); s[:d] = 0
        p = rng.uniform(.15, .85); g = rng.uniform(.4, 1)
        out[0] += s * g * np.cos(p * np.pi / 2); out[1] += s * g * np.sin(p * np.pi / 2)
    y = np.zeros_like(out)
    for f, g in VOWEL[vowel]: y += g * filt(out, f * .82, f * 1.2)
    return y / np.sqrt(n)


def stadium(x, wet=.45, sec=1.6):
    n = int(sec * SR); e = np.exp(-np.arange(n) / SR * 4.2)
    ir = [filt(rng.normal(0, 1, n) * e, 180, 3800) for _ in range(2)]
    r = np.vstack([fftconvolve(x[i], ir[i] / np.sqrt((ir[i] ** 2).sum())) for i in range(2)])
    r[:, :x.shape[1]] = r[:, :x.shape[1]] * wet + x * (1 - wet)
    return r


def pink(N):
    f = np.fft.rfftfreq(N, 1 / SR); f[0] = 1
    return np.fft.irfft(np.fft.rfft(rng.normal(0, 1, N)) / np.sqrt(f), N)


def env(t, pts): return np.interp(t, [p[0] for p in pts], [p[1] for p in pts])
man = lambda r: r.choice([r.uniform(105, 180), r.uniform(190, 290)], p=[.72, .28])


def crowd_bed():
    n = 14 * SR; N = n + 2 * SR; t = np.arange(N) / SR
    bed = np.vstack([filt(pink(N), 200, 5000) for _ in range(2)]); bed /= bed.std()
    talk = voices(70, N / SR, man, lambda t: 1 + 0 * t, 'ah'); talk /= talk.std()
    low = voices(40, N / SR, man, lambda t: 1 + 0 * t, 'oh'); low /= low.std()
    swell = lambda: 1 + .22 * np.interp(t, np.linspace(0, N / SR, 14), rng.normal(0, 1, 14))
    x = .85 * bed * swell() + .42 * talk * swell() + .45 * low * swell()
    for _ in range(26):  # single shouts and whistles far away
        a = int(rng.uniform(0, 13.2) * SR); d = rng.uniform(.25, .7); q = voices(1, d, man, lambda t: 1.35 - .3 * t, rng.choice(['ah', 'eh', 'oh']))
        q *= np.sin(np.linspace(0, np.pi, q.shape[1])) ** .7; q /= np.abs(q).max(); x[:, a:a + q.shape[1]] += q * rng.uniform(.5, 1.1)
    fade = np.ones(N); k = N - n; fade[:k] = np.sin(np.linspace(0, np.pi / 2, k)); fade[-k:] = np.cos(np.linspace(0, np.pi / 2, k))
    save('crowd', wrap(x * fade, n), .5)


def roar():
    d = 4.6; t = np.arange(int(d * SR)) / SR
    e = env(t, [(0, 0), (.09, .8), (.35, 1), (1.8, .85), (3.2, .4), (d, 0)])
    v = voices(110, d, man, lambda t: env(t, [(0, 1.1), (.3, 1.75), (1.6, 1.6), (d, 1.2)]), 'ah', .12)
    w = np.vstack([filt(pink(len(t)), 350, 5200) for _ in range(2)])
    save('goal', stadium((v / v.std() + .75 * w / w.std()) * e)[:, :int(5.2 * SR)] * env(np.arange(int(5.2 * SR)) / SR, [(0, 1), (4.2, 1), (5.2, 0)]), .85)


def groan():
    d = 1.9; t = np.arange(int(d * SR)) / SR
    e = env(t, [(0, 0), (.12, 1), (.6, .85), (d, 0)])
    v = voices(90, d, man, lambda t: env(t, [(0, 1.3), (.25, 1.35), (d, .85)]), 'oh', .1)
    save('groan', stadium(v / v.std() * e)[:, :int(2.6 * SR)] * env(np.arange(int(2.6 * SR)) / SR, [(0, 1), (2, 1), (2.6, 0)]), .6)


def applause():
    d = 2.8; N = int(d * SR); x = np.zeros((2, N))
    for _ in range(85):
        p = rng.uniform(.1, .9); step = rng.uniform(.17, .27); a = rng.uniform(0, .25); fc = rng.uniform(900, 2200); g = rng.uniform(.3, 1)
        while a < d - .06:
            n = int(.035 * SR); c = filt(rng.normal(0, 1, n), fc * .7, fc * 1.5) * np.exp(-np.arange(n) / SR * 130); i = int(a * SR)
            x[0, i:i + n] += c * g * (1 - p); x[1, i:i + n] += c * g * p; a += step * rng.uniform(.93, 1.07)
    t = np.arange(N) / SR; v = voices(60, d, man, lambda t: env(t, [(0, 1.2), (.4, 1.6), (d, 1.1)]), 'eh', .15)
    e = env(t, [(0, .1), (.2, 1), (1.3, .8), (d, 0)])
    save('cheer', stadium((x / x.std() * .8 + v / v.std() * .8) * e, .3)[:, :int(3.2 * SR)] * env(np.arange(int(3.2 * SR)) / SR, [(0, 1), (2.6, 1), (3.2, 0)]), .7)


# ------------------------------------------------------------------ one-shots
def drum(f0, f1, d, k, click=.3):
    t = np.arange(int(d * SR)) / SR; f = f1 + (f0 - f1) * np.exp(-t * k)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 5 / d) + click * filt(rng.normal(0, 1, len(t)), 1500) * np.exp(-t * 190)


def clap(d=.22):
    N = int(d * SR); t = np.arange(N) / SR; e = sum(np.where(t >= o, np.exp(-(t - o) * (60 if o < .02 else 24)), 0) for o in (0, .011, .023))
    return filt(rng.normal(0, 1, N) * e, 800, 4200)


def stands_drums():
    """boom boom, clap clap clap: loops under your attacks"""
    bpm = 112; b = 60 / bpm; n = int(8 * b * SR); x = np.zeros((2, n + 2 * SR))
    def put(s, at, g, p=.5):
        i = int(at * b * SR); x[0, i:i + len(s)] += s * g * (1 - p); x[1, i:i + len(s)] += s * g * p
    for bar in (0, 4):
        for at in (0, 1): put(drum(120, 62, .5, 30, .15), bar + at, 1.6)
        for at in (2, 2.5, 3):
            for _ in range(16): put(clap(), bar + at + max(0, rng.normal(.02, .018)), rng.uniform(.08, .2), rng.uniform(.1, .9))
    save('drums', wrap(stadium(x, .3)[:, :n + 2 * SR], n), .6)


def oneshots():
    save('kick', drum(210, 70, .16, 55, .55), .7, '64k')
    t = np.arange(int(.45 * SR)) / SR
    save('net', filt(rng.normal(0, 1, len(t)), 1800, 7500) * env(t, [(0, 0), (.03, 1), (.12, .5), (.45, 0)]), .35, '64k')
    t = np.arange(int(.62 * SR)) / SR; g = env(t, [(0, 0), (.015, 1), (.16, 1), (.19, 0), (.25, 0), (.265, 1), (.55, 1), (.62, 0)])
    pea = 1 + .035 * np.sign(np.sin(2 * np.pi * 38 * t)); w = sum(np.sin(2 * np.pi * np.cumsum(f * pea) / SR) for f in (2350, 2420)) + .5 * filt(rng.normal(0, 1, len(t)), 2000, 3200)
    save('whistle', stadium(np.vstack([w * g] * 2), .25, .8)[:, :int(1.1 * SR)], .35, '64k')
    t = np.arange(int(.09 * SR)) / SR
    save('tap', (np.sin(2 * np.pi * 620 * t) + .4 * np.sin(2 * np.pi * 1490 * t)) * np.exp(-t * 75), .35, '64k')
    t = np.arange(int(.9 * SR)) / SR
    save('post', sum(a * np.sin(2 * np.pi * f * t) * np.exp(-t * k) for f, a, k in ((415, 1, 6), (1130, .6, 9), (2210, .35, 14))) + .5 * drum(240, 90, .9, 40), .6, '64k')


# ------------------------------------------------------------------ the song: "Roxie FC", 126 bpm in C
def song():
    bpm = 126; b = 60 / bpm; bars = 32; n = int(bars * 4 * b * SR); L = np.zeros((2, n + 3 * SR)); W = np.zeros_like(L)
    def put(s, at, g, p=.5, wet=0):
        i = int(round(at * b * SR)); s = s[:L.shape[1] - i]
        for c, q in ((0, 1 - p), (1, p)): L[c, i:i + len(s)] += s * g * q * 2; W[c, i:i + len(s)] += s * g * q * 2 * wet
    hz = lambda m: 440 * 2 ** ((m - 69) / 12)
    def tone(m, beats, kind):
        d = beats * b; N = int((d + .25) * SR); t = np.arange(N) / SR
        if kind == 'bass':
            f = hz(m); s = np.sin(2 * np.pi * f * t) + .5 * np.sign(np.sin(2 * np.pi * f * t)) * .6
            return filt(s, hi=700) * env(t, [(0, 0), (.006, 1), (.12, .75), (d * .85, .6), (d * .95, 0)])
        if kind == 'brass':
            s = sum(2 * ((hz(m) * q * t + r) % 1) - 1 for q, r in ((.996, .1), (1, .5), (1.004, .8)))
            bright = filt(s, hi=3400); dark = filt(s, hi=1100); a = env(t, [(0, 0), (.05, 1), (.25, .35), (d, .2)])
            return (bright * a + dark * (1 - a)) * env(t, [(0, 0), (.02, 1), (.15, .8), (d * .8, .7), (d + .05, 0)]) / 3
        if kind == 'lead':
            v = 1 + .006 * np.sin(2 * np.pi * 5.6 * t) * np.clip((t - .14) * 5, 0, 1); ph = np.cumsum(hz(m) * v) / SR
            s = np.where(ph % 1 < .32, 1., -1.) * .55 + .6 * np.sin(2 * np.pi * ph)
            return filt(s, hi=4200) * env(t, [(0, 0), (.008, 1), (.1, .7), (max(.11, d * .85), .6), (d + .06, 0)])
        s = np.sin(2 * np.pi * hz(m) * t) + .35 * np.sin(4 * np.pi * hz(m) * t)
        return s * np.exp(-t * 9)
    def choir(m, beats):
        d = beats * b; v = voices(14, d + .2, lambda r: hz(m) * (1 + r.normal(0, .004)) * r.choice([.5, 1]), lambda t: 1 + 0 * t, 'oh', .03)
        t = np.arange(v.shape[1]) / SR; return v.mean(0) / v.std() * env(t, [(0, 0), (.06, 1), (d * .85, .85), (d + .15, 0)])
    C, G, Am, F, Em, Dm = (48, [60, 64, 67]), (43, [59, 62, 67]), (45, [60, 64, 69]), (41, [60, 65, 69]), (40, [59, 64, 67]), (38, [62, 65, 69])
    A = [C, G, Am, F, C, G, F, G]; B = [F, G, Em, Am, F, G, C, C]; chords = A + A + B + A
    # (beat, midi, length): an easy tune you can hum after one pass
    va = [(0, 67, .5), (.5, 72, .5), (1, 76, 1), (2, 74, .5), (2.5, 72, .5), (3, 74, 1), (4, 71, 1), (5, 67, 1), (6, 71, .5), (6.5, 74, 1.5),
          (8, 72, .5), (8.5, 76, .5), (9, 81, 1), (10, 79, .5), (10.5, 76, .5), (11, 79, 1), (12, 77, 1), (13, 76, .5), (13.5, 74, .5), (14, 72, 1.5)]
    vb = va[:10] + [(8, 69, .5), (8.5, 72, .5), (9, 77, 1), (10, 76, .5), (10.5, 77, .5), (11, 81, 1), (12, 79, 1), (13, 77, .5), (13.5, 76, .5), (14, 74, 2)]
    hook = [(0, 81, 1.5), (1.5, 79, .5), (2, 77, 2), (4, 79, 1.5), (5.5, 77, .5), (6, 74, 2), (8, 79, 1.5), (9.5, 76, .5), (10, 71, 2), (12, 72, 1), (13, 74, 1), (14, 76, 2),
            (16, 81, 1.5), (17.5, 79, .5), (18, 77, 2), (20, 79, 1), (21, 81, 1), (22, 83, 2), (24, 84, 3), (28, 79, .5), (28.5, 79, .5), (29, 81, .5), (29.5, 83, 1.5)]
    for s, tune in ((32, va), (48, vb), (96, va), (112, vb)):
        for at, m, d in tune: put(tone(m, d, 'lead'), s + at, .36, .46, .3)
    for at, m, d in hook: put(tone(m, d, 'brass'), 64 + at, .62, .42, .35); put(tone(m - 12, d, 'lead'), 64 + at, .13, .6, .3); put(choir(m - 12, d), 64 + at, .2, .5, .6)
    for s in (96, 112):  # last time round the stands sing along
        for at, m, d in (va if s == 96 else vb): put(choir(m - 12, d), s + at, .15, .5, .6)
    for i, (root, ch) in enumerate(chords):
        o = i * 4
        for at, k in ((0, 0), (.75, 0), (1.5, 12), (2, 0), (2.75, 7), (3.5, 12)): put(tone(root + (k if root + k < 58 else 0), .6 if at != 2 else .7, 'bass'), o + at, .21)
        for at in ((.5, 1.5, 2.5, 3.5) if i % 2 == 0 else (.5, 1.5, 2.25, 3, 3.5)):
            for m, p in zip(ch, (.25, .5, .75)): put(tone(m, .4, 'brass'), o + at, .19, p, .25)
        if 4 <= i: # plucked arpeggio
            for q in range(8): put(tone(ch[(q * 2) % 3] + 12 * (1 + (q % 4 == 3)), .4, 'pluck'), o + q * .5 + .25 * (q % 2 == 1), .05, .2 + .6 * (q % 2), .4)
        for q in range(4):
            put(drum(150, 48, .3, 40, .3), o + q, .44 if q % 2 == 0 else .3)
            put(filt(rng.normal(0, 1, int(.05 * SR)), 7000) * np.exp(-np.arange(int(.05 * SR)) / SR * 90), o + q + .5, .13, .6)
        for q in (1, 3): put(clap(), o + q, .5, .5, .3)
        for q in range(16): put(filt(rng.normal(0, 1, int(.06 * SR)), 5000, 11000) * np.sin(np.linspace(0, np.pi, int(.06 * SR))), o + q / 4, .075 if q % 4 in (0, 3) else .035, .3)
        if i % 8 == 7:
            for q in range(8): put(filt(rng.normal(0, 1, int(.13 * SR)), 300, 6000) * np.exp(-np.arange(int(.13 * SR)) / SR * 32), o + 2 + q / 4, .1 + q * .03, .5, .2)
        if i % 8 == 0:
            t = np.arange(int(1.4 * SR)) / SR; put(filt(rng.normal(0, 1, len(t)), 3500) * np.exp(-t * 3.4), o, .16, .55, .3)
    # sidechain the reverb-free mix a touch, add the hall, glue
    x = L + .5 * stadium(W, 1, 1.3)[:, :L.shape[1]]
    x = np.vstack([filt(c, 55) for c in x]); x = x + .5 * np.vstack([filt(c, 2200) for c in x])
    save('song', wrap(x, n), .75, '112k')


if __name__ == '__main__':
    crowd_bed(); roar(); groan(); applause(); stands_drums(); oneshots(); song()
