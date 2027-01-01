"""music.py - composes and renders the site's music: three lounge pieces, every sound made here from sums of sines
and shaped noise, so there are no samples and nothing to license.

    python tools/music.py out_dir          writes 1.wav, 2.wav, 3.wav (numpy); then, for each:
    ffmpeg -i 1.wav -af volume=-4.8dB -c:a libmp3lame -q:a 5 music/house-lights.mp3

The volume (-5.9 dB for 2, -5.4 dB for 3) brings all three to the same loudness, -20 LUFS.

A tune is written as bars of note/beats ("G4/1.5 r/.5"), chords as one or two symbols a bar.
"""
import re
import sys
import wave
import numpy as np

SR = 44100
rng = np.random.default_rng(7)
STEP = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}


def pitch(name):
    """'Bb4' or 'C#5' -> MIDI number."""
    letter, acc, octave = re.fullmatch(r'([A-G])([b#]?)(\d)', name).groups()
    return 12 * (int(octave) + 1) + STEP[letter] + {'': 0, 'b': -1, '#': 1}[acc]


hz = lambda m: 440 * 2 ** ((m - 69) / 12)

# ---------------------------------------------------------------- instruments: (midi, seconds, velocity 0..1) -> mono


def env(n, attack, hold, release):
    """Fades in over `attack` s, and out over `release` s from `hold` s on."""
    t = np.arange(n) / SR
    return np.minimum(1, t / attack) * np.where(t < hold, 1, np.exp(-(t - hold) / release))


def epiano(m, dur, vel):
    f, n = hz(m), int((dur + .7) * SR)
    t = np.arange(n) / SR
    tine = np.sin(2 * np.pi * f * 14 * t) * np.exp(-t * 13) * .3 * vel * min(1, 500 / f)
    bark = np.sin(2 * np.pi * f * t) * (.25 + .95 * vel) * np.exp(-t * 2.2)
    body = np.sin(2 * np.pi * f * t + bark + tine) + .22 * np.sin(2 * np.pi * f * 1.0015 * t)
    return body * np.exp(-t * (.75 + f / 900)) * env(n, .004, dur, .09) * vel * .5


def vibes(m, dur, vel):
    f, n = hz(m), int((dur + 1.1) * SR)
    t = np.arange(n) / SR
    s = np.sin(2 * np.pi * f * t) * np.exp(-t * (.7 + f / 1400))
    s += .22 * vel * np.sin(2 * np.pi * f * 3.984 * t) * np.exp(-t * 5)
    s += .07 * vel * np.sin(2 * np.pi * f * 9.9 * t) * np.exp(-t * 28)
    motor = 1 - .2 * (.5 + .5 * np.sin(2 * np.pi * 4.6 * t + rng.uniform(0, 6)))
    return s * motor * env(n, .003, dur + .1, .32) * vel * .55


def plucked(m, dur, vel, partials, point, damp, bright, release):
    """A string: its partials fade faster the higher they are; `point` is where along the string it's plucked."""
    f, n = hz(m), int((dur + release * 5) * SR)
    t = np.arange(n) / SR
    out = np.zeros(n)
    for k in range(1, partials + 1):
        fk = f * k * np.sqrt(1 + .00009 * k * k)
        if fk > 9000:
            break
        a = np.sin(np.pi * k * point) / k ** bright
        out += a * np.sin(2 * np.pi * fk * t + rng.uniform(0, .5)) * np.exp(-t * damp * (1 + .33 * k))
    return out * env(n, .005, dur, release) * vel


def bass(m, dur, vel):
    s = plucked(m, dur, vel, 20, .23, .95, .85, .06) * .68
    n = int(.03 * SR)
    s[:n] += shaped(n, 90, 900) * np.linspace(1, 0, n) ** 2 * .1 * vel          # the finger leaving the string
    return s


guitar = lambda m, dur, vel: plucked(m, dur, vel, 18, .29, 1.5, 1.25, .07) * .42


def shaped(n, lo, hi):
    """Noise between two frequencies, with soft edges, peak 1."""
    size = max(n, 2048)
    spec, f = np.fft.rfft(rng.standard_normal(size)), np.fft.rfftfreq(size, 1 / SR)
    spec *= 1 / (1 + (lo / np.maximum(f, 1)) ** 4) / (1 + (f / hi) ** 4)
    s = np.fft.irfft(spec, size)[:n]
    return s / (np.abs(s).max() + 1e-9)


def tap(vel):
    n = int(.16 * SR)
    t = np.arange(n) / SR
    return shaped(n, 900, 5200) * np.minimum(1, t / .004) * np.exp(-t * 34) * vel * 1.25


def swish(dur, vel):
    n = int(dur * SR)
    x = np.linspace(0, 1, n)
    return shaped(n, 1500, 5000) * np.sin(np.pi * x ** .7) ** 2 * vel * .5


def ride(vel):
    n = int(1.1 * SR)
    t = np.arange(n) / SR
    ring = sum(np.sin(2 * np.pi * f * t + p) for f, p in ((3120, 0), (4273, 1), (5391, 2), (6617, 3), (7919, 4))) / 5
    return (ring * np.exp(-t * 5) * .35 + shaped(n, 5200, 11000) * np.exp(-t * 9) * .6) * np.minimum(1, t / .002) * vel * .5


def shaker(vel):
    n = int(.09 * SR)
    x = np.linspace(0, 1, n)
    return shaped(n, 4200, 9500) * np.sin(np.pi * x ** .6) * vel * .5


def stick(vel):
    n = int(.09 * SR)
    t = np.arange(n) / SR
    return (np.sin(2 * np.pi * 820 * t) * np.exp(-t * 75) + .5 * shaped(n, 1200, 4200) * np.exp(-t * 120)) * vel * .7


# ---------------------------------------------------------------- harmony
QUALITY = {   # the notes the left hand plays, then the chord itself. m7 leaves the ninth out, for bars where the tune holds the third
    'maj7': ((4, 7, 11, 14), (0, 4, 7, 11)), 'm7': ((3, 7, 10, 12), (0, 3, 7, 10)), 'm9': ((3, 7, 10, 14), (0, 3, 7, 10)),
    '7': ((4, 9, 10, 14), (0, 4, 7, 10)), '13': ((4, 9, 10, 14), (0, 4, 7, 10)), '9': ((4, 7, 10, 14), (0, 4, 7, 10)),
    '7b9': ((4, 7, 10, 13), (0, 4, 7, 10)), '7#9': ((4, 8, 10, 15), (0, 4, 7, 10)), '7sus': ((5, 7, 10, 14), (0, 5, 7, 10)),
    'm7b5': ((3, 6, 10, 12), (0, 3, 6, 10)),
}


def chord(symbol):
    root, kind = re.fullmatch(r'([A-G][b#]?)(.+)', symbol).groups()
    r = pitch(root + '1') % 12
    return r, QUALITY[kind]


def voicing(symbol, before, centre=58):
    """The four notes of a chord between B2 and A4, moving as little as it can from the chord `before`."""
    r, (notes, _) = chord(symbol)
    classes = sorted({(r + n) % 12 for n in notes})
    best = None
    for low in range(50, 62):
        if low % 12 not in classes:
            continue
        v = [low]
        while len(v) < len(classes):
            v.append(next(x for x in range(v[-1] + 1, v[-1] + 13) if x % 12 in classes))
        cost = abs(sum(v) / len(v) - centre) * .7 + (sum(abs(a - b) for a, b in zip(v, before)) if before else 0)
        cost += 3 * sum(b - a == 1 for a, b in zip(v, v[1:])) + (9 if v[-1] > 69 else 0)
        if best is None or cost < best[0]:
            best = (cost, v)
    return best[1]


# ---------------------------------------------------------------- the band
class Piece:
    def __init__(self, bpm, swing, bars):
        self.beat, self.swing = 60 / bpm, swing
        self.n = int((bars * 4 * self.beat + 7) * SR)
        self.dry, self.wet = np.zeros((2, self.n)), np.zeros((2, self.n))

    def at(self, beats):
        """Seconds at a beat, with every off-beat quaver late by the swing."""
        whole, part = divmod(beats + 1e-9, 1)
        return (whole + (part * 2 * self.swing if part < .5 else self.swing + (part - .5) * 2 * (1 - self.swing))) * self.beat + .15

    def put(self, sound, beats, pan=0., room=.2, late=0., loose=.006):
        i = int((self.at(beats) + late + rng.normal(0, loose)) * SR)
        i = max(0, i)
        sound = sound[:max(0, self.n - i)]
        for side, gain in enumerate((np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4))):
            self.dry[side, i:i + len(sound)] += sound * gain * (1 - room * .5)
            self.wet[side, i:i + len(sound)] += sound * gain * room

    def melody(self, play, bars, start, vel=.6, pan=0., room=.3, octave=0):
        for b, bar in enumerate(bars):
            pos = 0
            for token in bar.split():
                name, dur = token.split('/')
                dur = float(dur)
                if name != 'r':
                    accent = (.07 if pos % 1 else 0) + rng.uniform(-.05, .05)
                    length = self.at(start + b * 4 + pos + dur) - self.at(start + b * 4 + pos)
                    self.put(play(pitch(name) + 12 * octave, length * .96, vel + accent), start + b * 4 + pos, pan, room, late=.012)
                pos += dur
            assert abs(pos - 4) < 1e-9, f'bar {b + 1} has {pos} beats: {bar}'

    def finish(self):
        """A warm room, a soft top."""
        n = int(1.9 * SR)
        t = np.arange(n) / SR
        size = 1 << int(np.ceil(np.log2(self.n + n)))
        out = []
        for side in range(2):
            tail = shaped(n, 180, 3600) * np.exp(-t * 3.4) * np.minimum(1, t / .012)
            tail /= np.sqrt((tail ** 2).sum())
            send = self.wet[side] * .8 + self.wet[1 - side] * .2
            verb = np.fft.irfft(np.fft.rfft(send, size) * np.fft.rfft(tail, size), size)[:self.n]
            out.append(self.dry[side] + verb * .85)
        out = np.array(out)
        spec, f = np.fft.rfft(out, size), np.fft.rfftfreq(size, 1 / SR)
        spec *= 1 / (1 + (f / 9500) ** 4) * (1 - 1 / (1 + (f / 34) ** 4))
        out = np.fft.irfft(spec, size)[:, :self.n]
        out = np.tanh(out / np.abs(out).max() * 1.15)
        fade = int(2.5 * SR)
        out[:, -fade:] *= np.linspace(1, 0, fade) ** 2
        return out / np.abs(out).max() * .8


def halves(changes):
    """[(beat, beats, symbol)] for bars with one or two chords each."""
    out = []
    for b, bar in enumerate(changes):
        names = bar.split()
        out += [(b * 4 + i * 4 // len(names), 4 // len(names), s) for i, s in enumerate(names)]
    return out


def low(pc):
    """A pitch class on the double bass, E1 to D#2."""
    return 28 + (pc - 28) % 12


def walk(p, changes, start, feel):
    """feel 2: root and fifth in halves. feel 4: a note a beat, stepping into the next chord."""
    seq, last = halves(changes), None
    for i, (pos, beats, sym) in enumerate(seq):
        r, (_, tones) = chord(sym)
        root = low(r)
        if last is not None and abs(root + 12 - last) < abs(root - last):
            root += 12
        following = low(chord(seq[(i + 1) % len(seq)][2])[0])
        if feel == 2:
            line = [(0, root, 1.9)] + ([(2, root + tones[2] if root + tones[2] < 45 else root + tones[2] - 12, 1.8)] if beats == 4 else [])
            if beats == 4 and rng.random() < .3:
                line.append((3.5, following + rng.choice((-1, 1)), .45))
        else:
            into = following + (1 if root > following else -1)
            inner = [tones[1], tones[2]] if rng.random() < .6 else [tones[2], tones[3]]
            line = [(0, root, .95)] + ([(1, root + inner[0], .9), (2, root + inner[1], .9), (3, into, .9)] if beats == 4 else [(1, into, .9)])
        for off, m, dur in line:
            m = int(m)
            while m > 50:
                m -= 12
            p.put(bass(m, dur * p.beat, .62 + (.06 if off == 0 else 0)), start + pos + off, 0, .07, loose=.004)
            last = m


def comp(p, play, changes, start, patterns, vel=.3, pan=-.25, before=None):
    for pos, beats, sym in halves(changes):
        v = before = voicing(sym, before)
        for off, dur in patterns[rng.integers(len(patterns))]:
            if off >= beats:
                continue
            for k, m in enumerate(v):
                length = min(dur, beats - off) * p.beat
                p.put(play(m, length, vel * rng.uniform(.85, 1.1)), start + pos + off, pan, .25, late=k * .007)
    return before


def brushes(p, start, bars, ridden):
    for b in range(bars):
        for q in range(4):
            at = start + b * 4 + q
            p.put(swish(p.beat * 1.05, .5 if q % 2 else .34), at, .3, .25, loose=.01)
            if q % 2:
                p.put(tap(.34), at, .22, .25)
            if ridden:
                p.put(ride(.55 if q % 2 else .4), at, .42, .25)
                if q % 2:
                    p.put(ride(.3), at + .5, .42, .25)


def bossa_drums(p, start, bars):
    clave = ((0, 1.5, 3), (1, 2.5))                                  # two bars of cross-stick
    for b in range(bars):
        for e in range(8):
            p.put(shaker((.62, .3, .45, .34)[e % 4]), start + b * 4 + e / 2, .38, .2, loose=.004)
        for off in clave[b % 2]:
            p.put(stick(.3), start + b * 4 + off, -.3, .35)


def bossa_bass(p, changes, start):
    for pos, beats, sym in halves(changes):
        r, (_, tones) = chord(sym)
        root = low(r)
        fifth = root + tones[2] if root + tones[2] < 43 else root + tones[2] - 12
        line = [(0, root, 1.4), (1.5, root, .45)] + ([(2, fifth, 1.4), (3.5, fifth, .45)] if beats == 4 else [])
        for off, m, dur in line:
            p.put(bass(int(m), dur * p.beat, .58 if off % 1 == 0 else .42), start + pos + off, 0, .07, loose=.004)


def last_chord(p, notes, at, root):
    """The ending: the chord spread slowly upwards over a low root, left to ring."""
    p.put(bass(root, 4.5, .6), at, 0, .12)
    for k, name in enumerate(notes):
        p.put(epiano(pitch(name), 4.6, .36), at, -.15 + k * .07, .4, late=k * .075)
    p.put(vibes(pitch(notes[-1]) + 12, 4.5, .34), at, .25, .5, late=len(notes) * .075 + .12)


# ---------------------------------------------------------------- 1. House Lights: a medium swing in E flat
def house_lights():
    a1 = 'Ebmaj7|Cm7|Fm7|Bb13|Gm7|C7b9|Fm7 Bb13|Ebmaj7 Bb13'.split('|')
    a2 = 'Ebmaj7|Cm7|Fm7|Bb13|Gm7|C7b9|Fm7 Bb13|Ebmaj7'.split('|')
    mid = 'Abmaj7|Db9|Gm7|C7b9|Fm7|F13|Fm7|Bb7b9'.split('|')
    tune = ['r/1 G4/.5 Bb4/.5 D5/1.5 C5/.5', 'Bb4/2.5 r/.5 G4/.5 Bb4/.5', 'C5/1.5 Ab4/.5 Eb5/1.5 C5/.5', 'D5/3 r/1',
            'r/1 F5/.5 D5/.5 Bb4/1 D5/1', 'Db5/1.5 Bb4/.5 G4/1 E4/1']
    t1 = tune + ['Ab4/1 C5/.5 Eb5/.5 D5/1 Ab4/.5 F4/.5', 'G4/2 r/2']
    t2 = tune + ['Ab4/1 C5/.5 Eb5/.5 D5/1 F5/1', 'G5/3 r/1']
    bridge = ['Eb5/1.5 C5/.5 G5/2', 'F5/1.5 Eb5/.5 B4/2', 'D5/1.5 Bb4/.5 F5/2', 'E5/1.5 Db5/.5 Bb4/2',
              'Ab4/.5 Bb4/.5 C5/.5 Eb5/.5 G5/1.5 Eb5/.5', 'D5/1.5 C5/.5 A4/2', 'Ab4/1 C5/1 Eb5/1 Ab5/1', 'G5/1.5 F5/.5 D5/1 r/1']
    intro, outro = 'Ebmaj7|C7b9|Fm7|Bb13'.split('|'), 'Fm7|Bb13'.split('|')
    swung = (((0, 1.4), (1.5, .4)), ((0, .9), (2.5, .4)), ((.5, 1.4), (2.5, 1.2)), ((0, 2.6),), ((1.5, .4), (3, .8)))
    p = Piece(94, .63, 4 + 32 + 16 + 3)
    v, at = None, 0
    for i, (changes, line) in enumerate(((intro, None), (a1, t1), (a2, t2), (mid, bridge), (a2, t2), (mid, bridge), (a2, t2))):
        late = i >= 5
        v = comp(p, epiano, changes, at, swung, .27 if line else .33, before=v)
        walk(p, changes, at, 4 if i in (3, 4, 5, 6) else 2)
        brushes(p, at, len(changes), i >= 3)
        if line:
            p.melody(epiano if late and i == 5 else vibes, line, at, .58, .18, .34)
        at += len(changes) * 4
    comp(p, epiano, outro[:1], at, (((0, 3),),), .28, before=v)
    walk(p, outro[:1], at, 2)
    brushes(p, at, 1, False)
    p.melody(vibes, ['Ab4/1 C5/1 D5/1 F5/1'], at, .5, .18, .36)
    last_chord(p, ['G3', 'Bb3', 'D4', 'F4', 'Bb4'], at + 4, 39 - 12 + 12)
    return p


# ---------------------------------------------------------------- 2. Quiet Move: a bossa in D minor
def quiet_move():
    a = 'Dm9|Dm7|Em7b5|A7b9|Dm9|Dm7|Am7|D7b9|Gm7|C13|Fmaj7|Bbmaj7|Em7b5|A7b9|Dm7|Dm9 A7b9'.split('|')
    b = 'Gm9|C13|Fmaj7|Fmaj7|Bm7b5|E7b9|A7sus|A7b9'.split('|')
    tune = ['r/1 A4/1 D5/.5 E5/1.5', 'F5/1 E5/.5 C5/2 r/.5', 'r/.5 D5/1 Bb4/.5 G4/2', 'Bb4/1 A4/.5 G4/.5 C#5/1.5 r/.5',
            'r/1 A4/1 D5/.5 E5/1.5', 'F5/1.5 A5/2 r/.5', 'G5/1.5 E5/.5 C5/1 B4/1', 'C5/1.5 A4/.5 F#4/1.5 r/.5',
            'r/.5 A4/.5 Bb4/1 D5/.5 F5/1.5', 'E5/1.5 D5/.5 A4/2', 'r/.5 G4/.5 A4/1 C5/.5 E5/1.5', 'D5/1.5 C5/.5 A4/2',
            'G4/1 Bb4/1 D5/.5 E5/1.5', 'C#5/1.5 Bb4/.5 G4/1 E4/1', 'F4/1 A4/1 E5/2', 'D5/2 r/2']
    bridge = ['Bb4/.5 D5/.5 F5/.5 A5/2.5', 'G5/1.5 E5/.5 D5/2', 'A4/.5 C5/.5 E5/.5 G5/2.5', 'E5/1 D5/.5 C5/2.5',
              'D5/.5 F5/.5 A5/3', 'G#5/1.5 F5/.5 D5/1 B4/1', 'D5/1.5 E5/.5 G5/2', 'C#5/1.5 Bb4/.5 G4/1 r/1']
    solo = ['D5/.5 F5/.5 A5/1 r/2', 'G5/.5 F5/.5 E5/1 r/.5 C5/.5 D5/1', 'r/1 G5/.5 E5/.5 D5/.5 Bb4/.5 G4/1', 'A4/.5 C#5/.5 E5/.5 G5/.5 E5/2',
            'E5/.5 D5/.5 A4/3', 'r/1 C5/.5 D5/.5 F5/.5 E5/1.5', 'C5/.5 E5/.5 G5/1 r/2', 'F#5/.5 Eb5/.5 C5/.5 A4/.5 F#4/2',
            'r/1 D5/.5 F5/.5 A5/2', 'G5/.5 E5/.5 D5/.5 Bb4/.5 A4/2', 'r/.5 C5/.5 E5/.5 G5/2.5', 'F5/.5 D5/.5 C5/.5 A4/.5 D5/2',
            'r/1 E5/.5 G5/.5 Bb5/2', 'A5/.5 G5/.5 E5/.5 C#5/.5 Bb4/1 A4/1', 'F4/.5 A4/.5 D5/.5 E5/2.5', 'D5/2 r/2']
    strum = (((0, .9), (1, .45), (2.5, .9)), ((0, .45), (1.5, .9), (3, .8)), ((0, .9), (1.5, .45), (2.5, 1.2)))
    p = Piece(118, .5, 4 + 16 + 8 + 16 + 8 + 16 + 3)
    v, at = None, 0
    intro = 'Dm9|Dm9|Em7b5|A7b9'.split('|')
    for i, (changes, line, lead) in enumerate(((intro, None, None), (a, tune, epiano), (b, bridge, vibes), (a, solo, vibes), (b, bridge, epiano), (a, tune, epiano))):
        v = comp(p, guitar, changes, at, strum, .5, -.3, v)
        if i:
            bossa_bass(p, changes, at)
            bossa_drums(p, at, len(changes))
        if line:
            p.melody(lead, line, at, .55, .16, .36)
        at += len(changes) * 4
    last_chord(p, ['F3', 'A3', 'C4', 'E4', 'A4'], at, 38)
    return p


# ---------------------------------------------------------------- 3. Last Hand: a slow blues in C minor
def last_hand():
    blues = 'Cm7|Fm9|Cm9|C7b9|Fm9|Fm9|Cm9|Cm9|Ab13|G7#9|Cm9 Ab13|Dm7b5 G7#9'.split('|')
    head = ['r/1 G4/.5 Bb4/.5 C5/1 Eb5/1', 'D5/.5 C5/2 r/1.5', 'r/1 G4/.5 Bb4/.5 C5/.5 Eb5/.5 F5/1', 'Db5/1 Bb4/.5 G4/2 r/.5',
            'r/1 Ab4/.5 C5/.5 Eb5/1 G5/1', 'F5/.5 Eb5/.5 C5/2.5 r/.5', 'r/1 Bb4/.5 C5/.5 Eb5/.5 D5/.5 Bb4/1', 'G4/3 r/1',
            'r/1 C5/.5 Eb5/.5 F5/1 Eb5/1', 'F5/.5 D5/.5 Bb4/1 G4/2', 'C5/3 r/1', 'r/4']
    solo = ['Eb5/.5 C5/.5 G4/1 r/1 Bb4/.5 C5/.5', 'Ab4/.5 C5/.5 Eb5/.5 G5/1.5 r/1', 'r/.5 G5/.5 F5/.5 Eb5/.5 C5/.5 Bb4/.5 C5/1',
            'Bb4/.5 Db5/.5 E5/.5 G5/.5 r/2', 'Ab5/1 G5/.5 Eb5/.5 C5/2', 'r/1 Bb4/.5 C5/.5 Eb5/.5 F5/.5 C5/1', 'G5/1.5 F5/.5 Eb5/.5 D5/.5 Bb4/1',
            'C5/2 r/2', 'Gb5/.5 F5/.5 Eb5/.5 C5/.5 Bb4/1 C5/1', 'B4/.5 D5/.5 F5/.5 Ab5/.5 G5/2', 'Eb5/.5 D5/.5 C5/2 r/1', 'r/4']
    slow = (((0, 2.8),), ((0, 1.4), (1.5, 2)), ((.5, 2.4),), ((0, .9), (2.5, 1.2)))
    p = Piece(78, .65, 4 + 48 + 2)
    v, at = None, 0
    for i, (changes, line, lead) in enumerate(((blues[8:], None, None), (blues, head, epiano), (blues, head, vibes), (blues, solo, epiano), (blues, head, vibes))):
        v = comp(p, epiano, changes, at, slow, .26, -.22, v)
        walk(p, changes, at, 4 if i in (2, 3) else 2)
        brushes(p, at, len(changes), i in (2, 3))
        if line:
            p.melody(lead, line, at, .58, .15, .36)
        at += len(changes) * 4
    last_chord(p, ['Eb3', 'G3', 'Bb3', 'D4', 'G4'], at, 36)
    return p


if __name__ == '__main__':
    pick = sys.argv[2:] or ['1', '2', '3']
    for k, make in (('1', house_lights), ('2', quiet_move), ('3', last_hand)):
        if k in pick:
            sound = make().finish()
            with wave.open(f'{sys.argv[1]}/{k}.wav', 'wb') as w:
                w.setnchannels(2), w.setsampwidth(2), w.setframerate(SR)
                w.writeframes((sound.T * 32767).astype('<i2').tobytes())
            print(k, round(sound.shape[1] / SR), 's')
