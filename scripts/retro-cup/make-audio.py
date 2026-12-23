"""Builds every Retro Cup sound from real recordings and sampled instruments.
Sources (see audio/CREDITS.txt) are Ubuntu packages, unpacked side by side in one folder:
  etw-data tuxfootball dustracing2d-data triplea lmms-common fluid-soundfont-gm
  for p in ...; do apt-get download $p; dpkg-deb -x $p*.deb SRC/$p; done
Run: pip install numpy scipy mido && python3 make-audio.py SRC [OUT] [crowd|songs|hits]   (needs ffmpeg, fluidsynth)"""
import glob, os, subprocess, sys, tempfile
import mido
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
from scipy.io import wavfile

SR = 44100
SRC = sys.argv[1]
OUT = sys.argv[2] if len(sys.argv) > 2 else 'public/arcade/retro-world-cup/audio'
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



def load(name):
    """find a recording by file name and bring it in at 44.1k mono, level-matched"""
    f = glob.glob(f'{SRC}/**/{name}', recursive=True)[0]
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32).astype(float)
    return x / np.sqrt((x ** 2).mean())


def wide(x, wet=.35, sec=1.2, hi=None):
    """mono recording -> a stand you are sitting in"""
    if hi: x = filt(x, hi=hi)
    return stadium(np.vstack([x, x]), wet, sec)


def stretch(x, n, cross=1.0):
    """repeat a clip to n samples with equal-power crossfades, starting somewhere new each time"""
    k = int(cross * SR); out = np.zeros(n + len(x)); i = -int(rng.uniform(0, len(x) - 2 * k)); w = np.ones(len(x))
    w[:k] = np.sin(np.linspace(0, np.pi / 2, k)); w[-k:] = np.cos(np.linspace(0, np.pi / 2, k))
    while i < n:
        a = max(0, i); out[a:i + len(x)] += (x * w)[a - i:]; i += len(x) - k
    return out[:n]


def seam(x, n):
    """equal-power loop seam: the tail past n fades out while the head fades in"""
    k = x.shape[1] - n; y = x[:, :n].copy(); y[:, :k] = y[:, :k] * np.sin(np.linspace(0, np.pi / 2, k)) + x[:, n:] * np.cos(np.linspace(0, np.pi / 2, k)); return y


def stadium(x, wet=.45, sec=1.6):
    n = int(sec * SR); e = np.exp(-np.arange(n) / SR * 4.2)
    ir = [filt(rng.normal(0, 1, n) * e, 180, 3800) for _ in range(2)]
    r = np.vstack([fftconvolve(x[i], ir[i] / np.sqrt((ir[i] ** 2).sum())) for i in range(2)])
    r[:, :x.shape[1]] = r[:, :x.shape[1]] * wet + x * (1 - wet)
    return r


def env(t, pts): return np.interp(t, [p[0] for p in pts], [p[1] for p in pts])


# ------------------------------------------------------------------ crowd: real terraces
def crowd_bed():
    n = 26 * SR; N = n + 2 * SR; t = np.arange(N) / SR; x = np.zeros((2, N))
    for f, g in (('crowd12.wav', .4), ('crowd07.wav', .3), ('fondo.wav', .16), ('raving_crowd01.ogg', .15)):
        s = load(f)
        for c in (0, 1): x[c] += g * stretch(s, N)  # different moment on each side
    for f, at, g in (('crowd14.wav', 1.5, 1.15), ('crowd09.wav', 13.5, 1.05), ('crowd16.wav', 20.5, .9)):  # singing from the far end
        s = load(f); k = SR; s[:k] *= np.linspace(0, 1, k); s[-k:] *= np.linspace(1, 0, k)
        w = wide(filt(s, 220), .45, 1.5, 3400); i = int(at * SR); w = w[:, :N - i]; x[:, i:i + w.shape[1]] += g * w
    x = np.vstack([.75 * filt(c, 140, 4200) + .25 * filt(c, 140) for c in x])
    save('crowd', seam(x, n), .6, '112k')


def attack_chant():
    """drums, claps and singing for when you push forward, looped on the beat"""
    s = load('crowd05.wav'); s = filt(s, 90) - .55 * filt(s, 90, 300); e = np.abs(filt(s, 2000)); h = 441; e = e[:len(e) // h * h].reshape(-1, h).mean(1); e -= e.mean()
    ac = np.correlate(e, e, 'full')[len(e) - 1:]; lag = np.arange(len(ac)); lo, hi = 800, len(e) - 60
    L = lo + int(np.argmax(ac[lo:hi] / (len(e) - lag[lo:hi]))); n = L * h; k = min(len(s) - n, int(.35 * SR))
    print('chant loop', round(n / SR, 3), 's'); save('drums', seam(wide(s, .25)[:, :n + k], n), .7, '112k')


def reactions():
    def mix(d, parts, pts):
        N = int(d * SR); x = np.zeros((2, N)); t = np.arange(N) / SR
        for f, at, g, p in parts:
            w = wide(load(f), .3)[:, :N - int(at * SR)]; i = int(at * SR)
            x[0, i:i + w.shape[1]] += w[0] * g * (1 - p) * 2; x[1, i:i + w.shape[1]] += w[1] * g * p * 2
        return x * env(t, pts)
    save('goal', mix(6.5, [('cheering.ogg', 0, 1, .5), ('crowdcheer.wav', 0, .8, .3), ('game_won_01*.mp3', .1, .8, .7), ('crowd13.wav', .5, .45, .5)],
                     [(0, .3), (.12, 1), (3.2, .9), (5, .45), (6.5, 0)]), .95, '128k')
    save('cheer', mix(3, [('crowdcheer.wav', 0, 1, .6), ('cheering.ogg', 0, .45, .4)], [(0, .4), (.1, 1), (1.4, .8), (3, 0)]), .75)
    save('groan', mix(2.6, [('crowdooh.wav', 0, 1, .5), ('crowdooh.wav', .05, .6, .3), ('boou.wav', .35, .45, .6), ('crowd12.wav', 0, .3, .5)],
                      [(0, 1), (.9, .9), (2.6, 0)]), .7)
    w = load('refwhistleshort.wav'); save('whistle', wide(w, .2, .8)[:, :int(1.2 * SR)], .4, '64k')


# ------------------------------------------------------------------ one-shots
def drum(f0, f1, d, k, click=.3):
    t = np.arange(int(d * SR)) / SR; f = f1 + (f0 - f1) * np.exp(-t * k)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 5 / d) + click * filt(rng.normal(0, 1, len(t)), 1500) * np.exp(-t * 190)


def oneshots():
    save('kick', drum(210, 70, .16, 55, .55), .7, '64k')
    t = np.arange(int(.45 * SR)) / SR
    save('net', filt(rng.normal(0, 1, len(t)), 1800, 7500) * env(t, [(0, 0), (.03, 1), (.12, .5), (.45, 0)]), .35, '64k')
    t = np.arange(int(.09 * SR)) / SR
    save('tap', (np.sin(2 * np.pi * 620 * t) + .4 * np.sin(2 * np.pi * 1490 * t)) * np.exp(-t * 75), .35, '64k')
    t = np.arange(int(.9 * SR)) / SR
    save('post', sum(a * np.sin(2 * np.pi * f * t) * np.exp(-t * k) for f, a, k in ((415, 1, 6), (1130, .6, 9), (2210, .35, 14))) + .5 * drum(240, 90, .9, 40), .6, '64k')


# ------------------------------------------------------------------ songs: original stomp-and-clap folk, sampled instruments
PROG = {'gtr': 25, 'gtr2': 25, 'bass': 32, 'piano': 0, 'fiddle': 110, 'glock': 9, 'choir': 52, 'banjo': 105, 'accord': 21, 'drum': None}
E2, A2, D3, G3, B3, E4 = 40, 45, 50, 55, 59, 64
SHAPE = {'G': [43, 47, 50, 55, 59, 67], 'C': [48, 52, 55, 60, 64], 'D': [50, 57, 62, 66], 'Em': [40, 47, 52, 55, 59, 64], 'Am': [45, 52, 57, 60, 64], 'A': [45, 52, 57, 61, 64], 'Bm': [47, 54, 59, 62, 66]}


class Song:
    def __init__(s, bpm, bars): s.bpm, s.bars, s.b, s.ev = bpm, bars, 60 / bpm, {k: [] for k in PROG}
    def note(s, k, at, m, d, v, loose=.006):
        a = max(0, at * s.b + rng.normal(0, loose)); s.ev[k].append((a, m, d * s.b, int(np.clip(v + rng.normal(0, 4), 1, 127))))
    def strum(s, at, ch, d, v, up=False, tracks=('gtr', 'gtr2')):
        for k in tracks:
            st = SHAPE[ch][::-1][:4] if up else SHAPE[ch]; lag = rng.normal(.004, .006); gap = rng.uniform(.006, .011)
            for i, m in enumerate(st): s.ev[k].append((max(0, at * s.b + lag + i * gap), m, d * s.b, int(np.clip(v - i * 2 + rng.normal(0, 5), 1, 127))))
    def stem(s, k):
        tr = mido.MidiTrack(); mid = mido.MidiFile(ticks_per_beat=1000); mid.tracks.append(tr); ch = 9 if k == 'drum' else 0
        tr.append(mido.MetaMessage('set_tempo', tempo=1000000))
        if PROG[k] is not None: tr.append(mido.Message('program_change', program=PROG[k], channel=0))
        q = []
        for a, m, d, v in s.ev[k]: q += [(a, 1, m, v), (a + d, 0, m, 0)]
        now = 0
        for a, on, m, v in sorted(q): tk = int(a * 1000); tr.append(mido.Message('note_on' if on else 'note_off', note=m, velocity=v, time=tk - now, channel=ch)); now = tk
        n = int(s.bars * 4 * s.b * SR) + 3 * SR; out = np.zeros((2, n))
        if not q: return out
        with tempfile.TemporaryDirectory() as t:
            mid.save(t + '/a.mid'); sf = glob.glob(f'{SRC}/**/FluidR3_GM.sf2', recursive=True)[0]
            subprocess.run(['fluidsynth', '-ni', '-q', '-R', '0', '-C', '0', '-g', '.6', '-r', str(SR), '-F', t + '/a.wav', sf, t + '/a.mid'], check=True, capture_output=True)
            x = wavfile.read(t + '/a.wav')[1].T / 32768
        out[:, :min(n, x.shape[1])] = x[:, :n]; return out


def hands(n=9):
    """a room full of people clapping almost together"""
    N = int(.5 * SR); x = np.zeros((2, N)); c = [load(f'clap0{i}.ogg') for i in (2, 3)]
    for _ in range(n):
        s = c[rng.integers(2)]; r = rng.uniform(.8, 1.15); s = np.interp(np.arange(0, len(s), r), np.arange(len(s)), s); i = int(abs(rng.normal(0, .011)) * SR); p = rng.uniform(.15, .85); m = min(len(s), N - i)
        x[0, i:i + m] += s[:m] * (1 - p); x[1, i:i + m] += s[:m] * p
    return filt(x, 350, 7500) / np.sqrt(n)


def stomp():
    t = np.arange(int(.45 * SR)) / SR; s = np.sin(2 * np.pi * np.cumsum(58 + 60 * np.exp(-t * 45)) / SR) * np.exp(-t * 13)
    return np.vstack([s + .25 * filt(rng.normal(0, 1, len(t)), 150, 900) * np.exp(-t * 38) for _ in range(2)])


def shout():
    """one real burst of the stands on the off beat, cut from a chant"""
    s = load('crowd02.wav')[:int(.42 * SR)]; t = np.linspace(0, 1, len(s)); return wide(filt(s, 300, 5000) * np.minimum(1, t * 12) * (1 - t) ** 1.2, .4, .9)


def finish(name, s, hits, level):
    n = int(s.bars * 4 * s.b * SR); N = n + 3 * SR; dry = np.zeros((2, N)); send = np.zeros((2, N))
    #        gain, pan, reverb, low cut
    mixer = {'gtr': (1.05, .16, .12, 90), 'gtr2': (1.05, .84, .12, 90), 'bass': (.95, .5, 0, 35), 'piano': (.8, .42, .2, 120), 'fiddle': (.5, .62, .35, 200), 'glock': (.35, .6, .4, 400),
             'choir': (.95, .5, .5, 160), 'banjo': (.6, .3, .15, 150), 'accord': (.4, .7, .25, 180), 'drum': (.7, .55, .12, 200)}
    for k, (g, p, w, lo) in mixer.items():
        if not s.ev[k]: continue
        x = s.stem(k); x = filt(x, lo); act = np.abs(x) > 1e-3; x = x / (np.sqrt((x[act] ** 2).mean()) + 1e-9) * .062 * g
        x = np.vstack([x[0] * np.cos(p * np.pi / 2), x[1] * np.sin(p * np.pi / 2)]) * 1.41; dry += x; send += x * w
    bank = {'clap': [hands() for _ in range(6)], 'stomp': [stomp() for _ in range(4)], 'hey': [shout()]}
    for k, at, g in hits:
        h = bank[k][rng.integers(len(bank[k]))]; h = h / np.abs(h).max(); i = int(at * s.b * SR); m = min(h.shape[1], N - i); dry[:, i:i + m] += h[:, :m] * g * (1.1 if k == 'stomp' else 1.6); send[:, i:i + m] += h[:, :m] * g * (.12 if k == 'stomp' else .3)
    x = dry + .8 * stadium(send, 1, 1.1)[:, :N]
    # gentle bus compression so it stays lively without spiking
    e = np.sqrt(np.convolve((x ** 2).mean(0), np.ones(4410) / 4410, 'same')); x = x * np.minimum(1, (.16 / np.maximum(e, 1e-6)) ** .25)
    print(name, 'loop', round(n / SR, 4)); save(name, wrap(x, n), level, '128k')


def song_one():
    """Row Nine: 112 bpm, G"""
    s = Song(112, 32); hits = []; P = ['G', 'G', 'C', 'G', 'Em', 'C', 'G', 'D']; Q = ['C', 'G', 'D', 'Em', 'C', 'G', 'D', 'D']; prog = P + P + Q + P
    root = {'G': 43, 'C': 36, 'D': 38, 'Em': 40}
    verse = [(0, 71, 1), (1, 74, 1), (2, 74, .5), (2.5, 76, .5), (3, 74, 1), (4.5, 71, .5), (5, 69, .5), (5.5, 67, 1.5), (8, 72, 1), (9, 72, .5), (9.5, 71, .5), (10, 69, .5), (10.5, 67, 1.5), (13, 67, .5), (13.5, 69, .5), (14, 71, 2),
             (16, 71, 1), (17, 76, 1), (18, 76, .5), (18.5, 74, .5), (19, 71, 1), (20.5, 72, .5), (21, 71, .5), (21.5, 69, 1.5), (24, 71, 1), (25, 69, .5), (25.5, 67, .5), (26, 64, .5), (26.5, 67, 1.5), (28, 69, 3)]
    chorus = [(0, 76, 2), (2, 74, 1), (3, 72, 1), (4, 74, 3), (8, 74, 2), (10, 72, 1), (11, 69, 1), (12, 71, 3), (16, 76, 2), (18, 79, 1), (19, 76, 1), (20, 74, 3), (24, 72, 1), (25, 71, 1), (26, 69, 2), (28, 69, 1), (29, 71, 1), (30, 74, 2)]
    for i, c in enumerate(prog):
        o = i * 4; big = i >= 16; v = 92 if big else 78
        for at, up, g in ((0, 0, 1), (1, 0, .8), (1.5, 1, .7), (2.5, 1, .75), (3, 0, .85), (3.5, 1, .7)): s.strum(o + at, c, .9, v * g + 8, up)
        if i >= 4:
            for at, d in ((0, 1.4), (1.5, .5), (2, 1.4), (3.5, .5)): s.note('bass', o + at, root[c] + (7 if at == 3.5 and c != 'D' else 0), d, 92)
        if i >= 2:
            for q in (0, 2): hits.append(('stomp', o + q, .5))
            for q in (1, 3): hits.append(('clap', o + q, .3 if not big else .36))
        if big:
            hits.append(('stomp', o + 2.5, .3))
            for q in range(8): s.note('drum', o + q / 2, 54, .2, 74 if q % 2 else 52)
            for m in SHAPE[c][-3:]: s.note('piano', o, m + 12, 1.8, 72); s.note('piano', o + 2, m + 12, 1.8, 66)
        if i % 2 and i >= 8: hits.append(('hey', o + 3, .2))
    for base in (32, 96):
        for at, m, d in verse: s.note('piano', base + at, m, d, 88); s.note('glock', base + at, m + 12, d, 62); base == 96 and s.note('fiddle', base + at, m, d * .95, 84)
    for at, m, d in chorus:
        s.note('choir', 64 + at, m, d, 96); s.note('choir', 64 + at, m - 12, d, 92); s.note('fiddle', 64 + at, m - (3 if m in (74, 79) else 4), d, 66); s.note('piano', 64 + at, m, d, 84)
    finish('song', s, hits, .8)


def song_two():
    """Last Bus Home: 126 bpm, D, banjo and a train beat"""
    s = Song(126, 32); hits = []; P = ['D', 'D', 'G', 'D', 'Bm', 'G', 'A', 'A']; Q = ['G', 'A', 'D', 'Bm', 'G', 'A', 'D', 'D']; prog = P + P + Q + Q
    root = {'D': 38, 'G': 43, 'A': 45, 'Bm': 47}
    tune = [(0, 69, .5), (.5, 74, 1), (1.5, 74, .5), (2, 76, .5), (2.5, 78, 1.5), (4.5, 78, .5), (5, 76, .5), (5.5, 74, 1), (6.5, 71, .5), (7, 69, 1), (8, 71, .5), (8.5, 74, 1), (9.5, 74, .5), (10, 76, .5), (10.5, 74, 1.5), (12.5, 69, .5), (13, 71, .5), (13.5, 74, 2),
            (16, 78, .5), (16.5, 78, 1), (17.5, 76, .5), (18, 74, .5), (18.5, 71, 1.5), (20.5, 71, .5), (21, 74, .5), (21.5, 76, 1), (22.5, 74, .5), (23, 71, 1), (24, 73, 1), (25, 76, 1), (26, 81, 2), (28, 79, .5), (28.5, 78, .5), (29, 76, 2)]
    lift = [(0, 83, 1.5), (1.5, 81, .5), (2, 79, 2), (4, 81, 1.5), (5.5, 79, .5), (6, 76, 2), (8, 78, 1.5), (9.5, 76, .5), (10, 74, 2), (12, 78, 1), (13, 76, 1), (14, 74, 2), (16, 79, 1.5), (17.5, 78, .5), (18, 76, 2), (20, 76, 1), (21, 78, 1), (22, 79, 1), (23, 76, 1), (24, 74, 4), (30, 74, .5), (30.5, 76, .5), (31, 78, 1)]
    for i, c in enumerate(prog):
        o = i * 4; big = i >= 16
        for q in range(4): s.strum(o + q + .5, c, .45, 88 if big else 76, q % 2 == 1); q in (0, 2) and s.strum(o + q, c, .5, 70)
        for q in range(4): s.note('bass', o + q, root[c] - (5 if q % 2 and c != 'D' else 0) + (7 if q % 2 and c == 'D' else 0), .8, 90)
        if i >= 4 and not 24 <= i < 26:
            for q in range(4): hits.append(('stomp', o + q, .42 if q % 2 == 0 else .28)); hits.append(('clap', o + q + .5, .15 if not big else .2))
            hits.append(('clap', o + 3, .24)); hits.append(('clap', o + 1, .24))
        r = SHAPE[c][-3:]
        if i >= 4:
            for q in range(8): s.note('banjo', o + q / 2, r[(0, 2, 1, 2, 0, 2, 1, 2)[q]] + (12 if q % 4 == 3 else 0), .5, 70 if q % 2 else 84)
        if big:
            for m in r: s.note('accord', o, m, 3.8, 70)
            for q in range(8): s.note('drum', o + q / 2, 54, .2, 78 if q % 2 else 54)
        if big and i % 2: hits.append(('hey', o + 3, .2))
    for at, m, d in tune: s.note('fiddle', 32 + at, m, d * .95, 92); s.note('piano', 32 + at, m, d, 76)
    for base in (64, 96):
        for at, m, d in lift: s.note('fiddle', base + at, m, d * .97, 92); s.note('choir', base + at, m - 12, d, 98); base == 96 and s.note('glock', base + at, m, d, 66)
    finish('song2', s, hits, .8)


if __name__ == '__main__':
    want = sys.argv[3:] or ['crowd', 'songs', 'hits']
    if 'crowd' in want: crowd_bed(); attack_chant(); reactions()
    if 'hits' in want: oneshots()
    if 'songs' in want or 'one' in want: song_one()
    if 'songs' in want or 'two' in want: song_two()
