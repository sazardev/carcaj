#!/usr/bin/env python3
"""Synthesize the Carcaj promo soundtrack as a 12 s stereo WAV.

Pure standard library: an ambient pad over four chords, a sub bass, a panned
arpeggio, a soft pulse, airy whooshes at the scene cuts and a closing bell.
"""

import math
import os
import random
import struct
import wave

RATE = 44100
DURATION = 14.0
SAMPLES = int(RATE * DURATION)
TWO_PI = 2 * math.pi

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, "..", "video", "soundtrack.wav"))

CHORDS = [
    [110.00, 164.81, 246.94, 261.63, 329.63],  # Am9
    [87.31, 130.81, 220.00, 261.63, 349.23],  # Fmaj7
    [130.81, 196.00, 293.66, 329.63, 392.00],  # Cmaj9
    [98.00, 146.83, 246.94, 329.63, 392.00],  # G6
]
CHORD_SECONDS = 3.5

left = [0.0] * SAMPLES
right = [0.0] * SAMPLES


def add(index, value, pan=0.5):
    if 0 <= index < SAMPLES:
        angle = pan * math.pi / 2
        left[index] += value * math.cos(angle)
        right[index] += value * math.sin(angle)


def pad():
    for chord_index, chord in enumerate(CHORDS):
        start = chord_index * CHORD_SECONDS - 0.35
        end = start + CHORD_SECONDS + 0.7
        for freq in chord:
            for index in range(
                max(0, int(start * RATE)), min(SAMPLES, int(end * RATE))
            ):
                time = index / RATE - start
                attack = min(1.0, time / 0.6)
                release = min(1.0, (end - start - time) / 0.7)
                envelope = max(0.0, min(attack, release))
                value = (
                    math.sin(TWO_PI * freq * time)
                    + 0.30 * math.sin(TWO_PI * 2 * freq * time)
                    + 0.10 * math.sin(TWO_PI * 3 * freq * time)
                )
                add(index, value * envelope * 0.018)


def bass():
    for chord_index, chord in enumerate(CHORDS):
        freq = chord[0] / 2
        start = chord_index * CHORD_SECONDS
        for index in range(
            int(start * RATE), min(SAMPLES, int((start + CHORD_SECONDS + 0.3) * RATE))
        ):
            time = index / RATE - start
            envelope = min(1.0, time / 0.2) * min(
                1.0, (CHORD_SECONDS + 0.3 - time) / 0.6
            )
            add(index, math.sin(TWO_PI * freq * time) * envelope * 0.05)


def arpeggio():
    step = 0.375
    for index in range(int(DURATION / step)):
        start = index * step
        chord = CHORDS[min(int(start // CHORD_SECONDS), len(CHORDS) - 1)]
        freq = chord[(index * 2) % len(chord)] * 2
        pan = 0.3 if index % 2 == 0 else 0.7
        for offset in range(int(0.6 * RATE)):
            time = offset / RATE
            envelope = math.exp(-7 * time) * min(1.0, time / 0.005)
            value = math.sin(TWO_PI * freq * time) + 0.25 * math.sin(
                TWO_PI * 2 * freq * time
            )
            add(int((start + time) * RATE), value * envelope * 0.045, pan)


def pulse():
    for index in range(int(DURATION / 0.75)):
        start = index * 0.75
        for offset in range(int(0.22 * RATE)):
            time = offset / RATE
            freq = 48 + 70 * math.exp(-time / 0.035)
            add(
                int((start + time) * RATE),
                math.sin(TWO_PI * freq * time) * math.exp(-14 * time) * 0.16,
            )


def ticks():
    rng = random.Random(7)
    for index in range(int(DURATION / 0.375)):
        start = index * 0.375 + 0.1875
        previous = 0.0
        for offset in range(int(0.05 * RATE)):
            time = offset / RATE
            noise = rng.uniform(-1, 1)
            bright = noise - previous
            previous = noise
            add(int((start + time) * RATE), bright * math.exp(-60 * time) * 0.012, 0.5)


def whooshes():
    rng = random.Random(11)
    for start, strength in ((3.1, 0.055), (6.6, 0.05), (9.8, 0.045)):
        length = 0.9
        lowpassed = 0.0
        for offset in range(int(length * RATE)):
            time = offset / RATE
            progress = time / length
            envelope = math.sin(math.pi * progress) ** 2
            lowpassed += 0.08 * (rng.uniform(-1, 1) - lowpassed)
            pan = 0.5 + 0.25 * math.sin(progress * math.pi)
            add(int((start + time) * RATE), lowpassed * envelope * strength, pan)


def bell():
    start = 12.3
    for freq, level in ((659.25, 0.05), (987.77, 0.025)):
        for offset in range(int(1.6 * RATE)):
            time = offset / RATE
            envelope = math.exp(-2.5 * time) * min(1.0, time / 0.01)
            add(
                int((start + time) * RATE),
                math.sin(TWO_PI * freq * time) * envelope * level,
                0.5,
            )


def riser():
    rng = random.Random(23)
    start, length = 11.0, 1.2
    lowpassed = 0.0
    for offset in range(int(length * RATE)):
        time = offset / RATE
        progress = time / length
        cutoff = 0.02 + 0.20 * progress * progress
        lowpassed += cutoff * (rng.uniform(-1, 1) - lowpassed)
        add(
            int((start + time) * RATE),
            lowpassed * progress * progress * 0.09,
            0.5,
        )


def impact():
    start = 12.2
    for offset in range(int(0.9 * RATE)):
        time = offset / RATE
        envelope = math.exp(-6 * time) * min(1.0, time / 0.005)
        value = math.sin(TWO_PI * 46 * time) + 0.3 * math.sin(TWO_PI * 92 * time)
        add(int((start + time) * RATE), value * envelope * 0.12)


def normalize():
    for index in range(SAMPLES):
        left[index] = math.tanh(left[index] * 1.2)
        right[index] = math.tanh(right[index] * 1.2)
    peak = max(
        max(abs(value) for value in left), max(abs(value) for value in right), 1e-9
    )
    scale = 0.9 / peak
    for index in range(SAMPLES):
        fade = min(1.0, index / (0.2 * RATE)) * min(
            1.0, (SAMPLES - index) / (1.2 * RATE)
        )
        left[index] *= scale * fade
        right[index] *= scale * fade


def write():
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    frames = bytearray()
    for sample_left, sample_right in zip(left, right):
        frames += struct.pack(
            "<hh",
            int(max(-1.0, min(1.0, sample_left)) * 32767),
            int(max(-1.0, min(1.0, sample_right)) * 32767),
        )
    with wave.open(OUT, "w") as handle:
        handle.setnchannels(2)
        handle.setsampwidth(2)
        handle.setframerate(RATE)
        handle.writeframes(bytes(frames))
    print(f"listo: {OUT}")


def main():
    pad()
    bass()
    arpeggio()
    pulse()
    ticks()
    whooshes()
    riser()
    impact()
    bell()
    normalize()
    write()


if __name__ == "__main__":
    main()
