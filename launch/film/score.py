#!/usr/bin/env python3
"""The film's music: our own piece in G, 120 to the minute, so every beat is half a second and a struck flint keeps time.
Everything is made here from sums of sines and noise (the voices come from Joshua Tree's tools/film/score.py), so there is nothing to credit.
Usage: score.py out.m4a   (numpy and ffmpeg)"""
import subprocess, sys, tempfile, wave
import numpy as np

RATE, BEAT, SECS, TAU = 48000, .5, 31, 2 * np.pi
NAMES = {"C": 0, "C#": 1, "D": 2, "D#": 3, "E": 4, "F": 5, "F#": 6, "G": 7, "G#": 8, "A": 9, "A#": 10, "B": 11}
hz = lambda s: 440 * 2 ** ((12 * (int(s[-1]) + 1) + NAMES[s[:-1]] - 69) / 12)
rng = np.random.default_rng(2000000)
n = SECS * RATE
bus = {k: np.zeros((n, 2)) for k in ("pluck", "pad", "bass", "drum", "tick")}


def put(where, beat, s, vol=1.0, pan=0.0):
    if s.ndim == 1: s = np.stack([s * np.cos((pan + 1) * np.pi / 4), s * np.sin((pan + 1) * np.pi / 4)], 1) * 1.414
    top = np.abs(s).max(); assert np.abs(s[0]).max() < .03 * top and np.abs(s[-1]).max() < .01 * top, (where, beat, "starts or ends with a step: that is a pop")
    i = int(beat * BEAT * RATE); s = s[:n - i]; bus[where][i:i + len(s)] += s * vol


def shape(m, rise, fall):
    e = np.ones(m); a, b = max(2, int(rise * RATE)), max(2, int(fall * RATE))
    e[:a] = .5 - .5 * np.cos(np.linspace(0, np.pi, a)); e[-b:] *= .5 + .5 * np.cos(np.linspace(0, np.pi, b)); return e


def low(x, f, k=2):
    F = np.fft.rfft(x, axis=0); q = np.fft.rfftfreq(len(x), 1 / RATE); q = q if x.ndim == 1 else q[:, None]; return np.fft.irfft(F / (1 + (q / f) ** (2 * k)) ** .5, len(x), axis=0)


def mallet(beat, note, vol, pan=0, bright=.6, ring=1.1):
    f, t = hz(note), np.arange(int(ring * RATE)) / RATE
    s = np.sin(TAU * f * t) * np.exp(-t * 5.5 / ring) + bright * .34 * np.sin(TAU * 3.93 * f * t) * np.exp(-t * 17) + bright * .12 * np.sin(TAU * 9.2 * f * t) * np.exp(-t * 42) + .22 * np.sin(TAU * 2 * f * t) * np.exp(-t * 8 / ring)
    put("pluck", beat, s * shape(len(t), .0025, .3), vol, pan)


def bass(beat, note, vol, beats):
    f, t = hz(note), np.arange(int(beats * BEAT * RATE)) / RATE
    put("bass", beat, (np.sin(TAU * f * t) + .30 * np.sin(TAU * 2 * f * t) + .10 * np.sin(TAU * 3 * f * t)) * np.exp(-t * .9) * shape(len(t), .012, .09), vol)


def pad(beat, notes, vol, beats, rise=.5, fall=1.0):
    t = np.arange(int((beats * BEAT + fall) * RATE)) / RATE; o = np.zeros((len(t), 2))
    for i, name in enumerate(notes):
        for c in (0, 1):
            for det in (.9975, 1.0022): o[:, c] += sum(np.sin(TAU * h * hz(name) * det * t + i + 2 * c + h) / h ** 1.7 for h in range(1, 8))
    put("pad", beat, low(o, 1900) * shape(len(t), rise, fall)[:, None], vol / len(notes))


def kick(beat, vol):
    t = np.arange(int(.42 * RATE)) / RATE; put("drum", beat, np.sin(TAU * (47 * t + 95 / 34 * (1 - np.exp(-34 * t)))) * np.exp(-t * 9) * shape(len(t), .002, .12), vol)


def snap(beat, vol):
    t = np.arange(int(.22 * RATE)) / RATE; e = sum(np.where(t > a, np.exp(-(t - a) * d) * (1 - np.exp(-(t - a) * 2500)), 0) * g for a, d, g in ((0, 260, .5), (.011, 240, .7), (.021, 38, 1)))
    x = rng.standard_normal(len(t)); x = low(x, 4600) - low(x, 1100); put("drum", beat, x * e * shape(len(t), .001, .08), vol, .12)


def tick(beat, vol):   # flint on steel: a short bright scrape and two sparks
    t = np.arange(int(.09 * RATE)) / RATE; x = rng.standard_normal(len(t)); x = low(x, 9000) - low(x, 3500)
    s = x * np.exp(-t * 70) * 1.6 + .4 * np.sin(TAU * 4100 * t) * np.exp(-t * 130) * (beat % 2 == 0) + .3 * np.sin(TAU * 6200 * t) * np.exp(-t * 200)
    put("tick", beat, s * shape(len(t), .0008, .03), vol * .55, -.12 if beat % 2 == 0 else .12)


CH = {"G": ("G", "D4 G4 B4 D5"), "Em": ("E", "E4 G4 B4 E5"), "C": ("C", "E4 G4 C5 E5"), "D": ("D", "D4 F#4 A4 D5")}
deep = lambda r: r + ("2" if r in ("C", "D") else "1")
RUN = [0, 1, 2, 3, 1, 2, 3, 2, 0, 2, 1, 3, 2, 3, 1, 0]
up = lambda notes: [c[:-1] + str(int(c[-1]) + 1) for c in notes]


def groove(at, chord, beats, vol, full):
    root, notes = CH[chord][0], CH[chord][1].split(); hi = up(notes)
    for i in range(int(beats * 2)): mallet(at + i / 2, (hi if i % 4 == 0 else notes)[RUN[i % 16]], vol * (1.3 if i % 4 == 0 else .8), .5 * np.sin(i * 1.7), .8)
    pad(at, notes, .22 if full else .14, beats, .12, .5)
    for k in np.arange(0, beats, 2):
        kick(at + k, .9); bass(at + k, deep(root), .44, 1.4)
        if full: snap(at + k + 1, .5); kick(at + k + 1.5, .55); bass(at + k + 1.5, deep(root), .30, .5)


ART = [0, 2, 4, 6, 8, 9, 10, 11, 12, 12.5, 13, 13.5, 14, 14.5, 15, 15.25, 15.5, 15.75]          # one note to a picture, climbing
CLIMB = "G4 B4 D5 B4 E5 D5 G5 E5 G5 A5 B5 A5 D6 B5 D6 E6 F#6 G6".split()
for i in range(62): tick(i, .50 if i < 16 or 22 <= i < 28 or i >= 47 else .22)
for i, (b, c) in enumerate(zip(ART, CLIMB)): mallet(b, c, .26 + .008 * i, .4 * (-1) ** i, .5 + .02 * i, 1.6 if b < 8 else 1.1)
pad(0, ["G2", "D3"], .13, 8, 2); pad(8, ["E3", "B3", "G4"], .16, 4, .8); pad(12, ["D3", "A3", "F#4"], .20, 4, .6, .3)
for b in (8, 10, 12, 13, 14, 15): kick(b, .35 + .05 * (b - 8))
groove(16, "G", 4, .20, False); groove(20, "C", 2, .20, False)
for k, (root, notes) in enumerate((("E", "E4 G4 B4"), ("C", "E4 G4 C5"), ("D", "F#4 A4 D5"))):  # a hit for each card
    at = 22 + 2 * k; kick(at, .95); bass(at, deep(root), .46, 1.7); pad(at, notes.split(), .22, 1, .02, .5)
    for j, c in enumerate(notes.split()): mallet(at + .02 * j, c, .30, .3 * (j - 1), .8, 1.6)
for i in range(4): snap(27 + i / 4, .10 + .06 * i)
for at, c in ((28, "G"), (32, "Em"), (36, "C")): groove(at, c, 4, .17, True)
for a, c, r in ((28, "B5", 1.2), (29, "D6", 1.4), (30.5, "B5", 1.2), (31, "A5", 1.4), (32, "G5", 1.6), (33.5, "B5", 1.2), (34, "E6", 1.6), (35.5, "D6", 1.2), (36, "E6", 1.4), (37, "C6", 1.2), (38, "G5", 1.6), (39, "A5", 1.2), (39.5, "B5", 1.2)):
    mallet(a, c, .40, .1, .9, r + .4); mallet(a, c[:-1] + str(int(c[-1]) - 1), .16, -.1, .5, r + .4)
for i in range(8): mallet(40 + i / 2, "D5 A5 F#5 D6 A5 F#6 D6 A6".split()[i], .30 + .01 * i, .5 * (-1) ** i, .9); kick(40 + i / 2, .5 + .04 * i) if i % 2 == 0 else snap(40 + i / 2, .35)
for i in range(12): mallet(44 + i / 4, "G5 B5 D6 G6 A5 C6 E6 A6 B5 D6 F#6 B6".split()[i], .30 + .012 * i, .5 * (-1) ** i, 1); snap(44 + i / 4, .14 + .035 * i)
pad(40, ["D3", "A3", "D4", "F#4"], .26, 7, 2.5, .12); bass(40, "D2", .36, 3.9); bass(44, "D2", .42, 2.8)
kick(48, 1.1); bass(48, "G1", .55, 8); pad(48, ["G3", "D4", "G4", "B4", "D5"], .34, 9, .02, 5)       # the icon; then only the sparks
for j, c in enumerate("G4 D5 G5 B5 D6 G6".split()): mallet(48 + .03 * j, c, .32, .15 * (j - 2.5), .8, 3)
for a, c in ((52, "D6"), (53, "B5"), (54, "A5"), (56, "G5")): mallet(a, c, .24, .1, .5, 2.4)
for j, c in enumerate("G4 B4 D5 A5".split()): mallet(60 + .04 * j, c, .17, .2 * (j - 1.5), .4, 3)

echo = bus["pluck"].copy()
for k, g in ((1, .26), (2, .12)): d = int(k * .75 * BEAT * RATE); echo[d:] += g * low(bus["pluck"], 2600)[:-d, ::(-1) ** k]
dry = echo * 1.1 + bus["pad"] * .55 + bus["bass"] * .42 + bus["drum"] * .52 + bus["tick"] * .55
send = bus["pluck"] * .7 + bus["pad"] * .4 + (bus["drum"] - low(bus["drum"], 500)) * .35 + bus["tick"] * .30
q = np.arange(int(2.4 * RATE)) / RATE; room = np.zeros((n, 2)); size = 1 << (n + len(q)).bit_length()
for c in (0, 1):
    ir = low(rng.standard_normal(len(q)), 5200) * np.exp(-q * 2.9) * np.clip(q / .02, 0, 1); ir /= np.sqrt((ir ** 2).sum()); room[:, c] = np.fft.irfft(np.fft.rfft(send[:, c], size) * np.fft.rfft(ir, size), size)[:n]
s = dry + .30 * room; s = s + .6 * (s - low(s, 2200))
end = int(1.2 * RATE); s[-end:] *= (.5 + .5 * np.cos(np.linspace(0, np.pi, end)))[:, None]; s = np.tanh(s / np.abs(s).max() * 1.5) * .7
with tempfile.NamedTemporaryFile(suffix=".wav") as f:
    with wave.open(f.name, "wb") as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(RATE); w.writeframes((s * 32767).astype("<i2").tobytes())
    gain = float(subprocess.run(["ffmpeg", "-hide_banner", "-i", f.name, "-af", "ebur128", "-f", "null", "-"], capture_output=True, text=True).stderr.rsplit("I:", 1)[1].split()[0])
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", f.name, "-af", "volume=%.2fdB,alimiter=limit=0.8:level=disabled" % (-16 - gain), "-ar", str(RATE), "-c:a", "aac", "-b:a", "192k", sys.argv[1]], check=True)
print("score %.1f s, %.1f LUFS before the gain" % (SECS, gain))
