"""Normalize the project's original Sound takes into independent browser cues.
Usage: python tools/soundtrack.py <directory with cue{1,2,3,4,6}.wav>
All processing is local, no sample or recording download.
"""
from pathlib import Path
import math, subprocess, sys, wave
import numpy as np

output = Path(__file__).resolve().parents[1] / 'public/audio'
root = Path(sys.argv[1])
# The musical cues resolve on a cadence. Retain their attack and a short breath between loops.
regions = [
 ('title',1, .96,31.60), ('beach',1,32.90,65.62),
 ('jungle',2,0,37.12), ('volcano',2,37.93,75.8),
 ('race',3,0,33.69), ('bonus',3,34.86,69.67),
 ('awards',4,0,13.96), ('victory',4,14.74,32.4),
 ('shore',6,1.2,12.8), ('rainforest',6,13.58,25.7), ('caldera',6,26.2,38.9),
]
for name, take, a, b in regions:
    with wave.open(str(root / f'cue{take}.wav')) as source:
        ch, hz = source.getnchannels(), source.getframerate()
        assert ch==2 and source.getsampwidth()==2
        source.setpos(round(a*hz))
        x = np.frombuffer(source.readframes(round((b-a)*hz)), '<i2').reshape(-1,ch)/32768
    if take==6:
        # Move loop seam into steady ambience. Equal-power splice.
        n=round(hz*.63)
        f=np.linspace(0,math.pi/2,n)[:,None]
        x=np.concatenate((x[n:-n], x[-n:]*np.cos(f)+x[:n]*np.sin(f)))
    else:
        n=round(hz*.008)
        x[:n]*=np.linspace(0,1,n)[:,None]
        n=round(hz*(.26 if name in ['bonus','volcano'] else .085))
        x[-n:]*=np.linspace(1,0,n)[:,None]
    peak=np.abs(x).max()
    target_db=-29 if take==6 else -20
    x*=min(.87/peak,10**(target_db/20)/np.sqrt(np.mean(x*x)))
    print(name, round(len(x)/hz,3), round(20*np.log10(np.sqrt(np.mean(x*x))),2), round(np.abs(x).max(),3))
    cmd=['ffmpeg','-loglevel','error','-y','-f','f32le','-ac',str(ch),'-ar',str(hz),'-i','pipe:0',
         '-ar','44100','-ac','2','-map_metadata','-1','-codec:a','libmp3lame','-b:a','96k' if take!=6 else '72k', str(output/(name+'.mp3'))]
    subprocess.run(cmd,input=x.astype('<f4').tobytes(),check=True)
    subprocess.run(['ffmpeg','-loglevel','error','-i',str(output/(name+'.mp3')),'-f','null','-'],check=True)
