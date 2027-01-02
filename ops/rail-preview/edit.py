"""Cut the privately supplied continuous take for an authenticated DEV build.

Usage: python ops/rail-preview/edit.py TAKE OUTPUT_DIR
Requires ffmpeg with libmp3lame and NumPy. Keep the recording, the two MP3
files and the resulting Worker outside this repository.
"""
import argparse
import hashlib
from pathlib import Path
import subprocess

import numpy as np

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('take', type=Path)
parser.add_argument('output', type=Path)
args = parser.parse_args()
dest = args.output.resolve()
if dest.is_relative_to(Path(__file__).resolve().parents[2]):
    parser.error('Use a private directory outside this repository')
rate = 44100
raw = ['-f', 'f32le', '-ar', str(rate), '-ac', '1']
ffmpeg = ['ffmpeg', '-nostdin', '-loglevel', 'error']
stream = subprocess.check_output(ffmpeg + ['-i', str(args.take.resolve()), '-map', '0:a:0',
                                          '-af', 'pan=mono|c0=0.5*c0+0.5*c1', *raw, '-'])
x = np.frombuffer(stream, '<f4')
# Compare through the entire edit, ignoring the extra AAC padding after
# the release in the MOV container. Both supplied full takes match.
if hashlib.sha256(x[:109 * rate]).hexdigest() != '6e9b9016a66b1ff4f311a4c6378b0d1dd8943a15998cc30c605c527ccdaaf22a':
    parser.error('The cue points require the continuous 113.2 s take')
dest.mkdir(parents=True, exist_ok=True)


def sample(t):
    return round(t * rate)


def write(stem, audio):
    if not np.isfinite(audio).all() or np.max(np.abs(audio)) > .95:
        raise ValueError('No headroom in ' + stem)
    subprocess.run(ffmpeg + ['-y', *raw, '-i', '-', '-af', 'highpass=f=28', '-ar', '32000',
                             '-c:a', 'libmp3lame', '-b:a', '80k', '-map_metadata', '-1',
                             '-id3v2_version', '0', str(dest / (stem + '.mp3'))],
                   input=audio.astype('<f4').tobytes(), check=True)


# Match the drop at 3.60 s and the first chains at 10.05 s. Two repeats
# are nearly identical here. Remove four beats at a phase-matched splice.
cut, skip = sample(1.77), 62106
lead = x[sample(.18):sample(8.452)]
at = cut - sample(.18)
intro = np.concatenate((lead[:at], lead[at + skip:]))
n = sample(.055)
a, b = x[cut-n:cut], x[cut+skip-n:cut+skip]
if np.corrcoef(a, b)[0, 1] < .95:
    raise ValueError('Accelerating pulse out of phase')
intro[at-n:at] += (b - a) * np.sin(np.linspace(0, np.pi/2, n))**2

# Times are in the source take. Leave a pickup before the repeat point.
# Lead-ins to the third, fourth and final loops only play once.
#       entrance, repeat from, end, gain envelope (dB)
edits = [
    (8.452, 8.452, 31.012, [(8.45, -.7), (18, -.7), (20, .35)]),
    (31.012, 31.012, 53.548, [(31, 2.1), (41.9, 2.1), (42.5, .1)]),
    (52.85, 53.548, 64.842, [(53, -.4), (58.5, -.4), (59.5, .6)]),
    (64.842, 70.578, 81.958, [(64, 1.25), (70.5, .9), (71, .15), (76, .15), (77, 1.2)]),
    (81.958, 87.565, 98.885, [(81, 1.3), (87.3, 1.3), (87.75, 0), (93, 0), (95, 2.3)]),
]


def gain(curve, start, length):
    t, db = zip(*curve)
    return 10 ** (np.interp(start + np.arange(length)/rate, t, db) / 20)


def blend(left, right):
    t = np.linspace(0, np.pi/2, len(left))
    return left * np.cos(t) + right * np.sin(t)


pieces = [intro * gain([(0, -2), (6, -2), (6.215, -.7)], 0, len(intro))]
cursor = len(intro)
for index, (start, repeat, end, levels) in enumerate(edits, 1):
    piece = x[sample(start):sample(end)]
    piece = piece * gain(levels, start, len(piece))
    # Blend into the preceding 70 ms of the appropriate pickup, not
    # into the next question. Keep the upcoming downbeat at full level.
    n = sample(.07)
    pickup = x[sample(repeat)-n:sample(repeat)] * gain(levels, repeat-.07, n)
    piece[-n:] = blend(piece[-n:], pickup)
    print(index, 'enter / loop / end', *(round(s/rate, 5) for s in
          [cursor, cursor + sample(repeat) - sample(start), cursor + len(piece)]))
    pieces.append(piece)
    cursor += len(piece)
# Give the MP3 encoder real audio beyond the final loop boundary.
pieces.append(x[sample(87.565):sample(87.72)])
write('expedition', np.concatenate(pieces))

# The entire build-up, final hits and release stay together in one take.
# Each question can pick a different amount of lead-in to the last accent.
write('roll', x[sample(98.765):sample(108.805)])
