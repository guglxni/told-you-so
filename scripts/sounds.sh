#!/bin/sh
# Mixes the five ElevenLabs takes in src/sounds/raw with thumps made here into one track, src/sounds/sheet.mp3.
# The times must match PARTS in src/sound.ts. Without the track the app builds and runs silent.
set -e
cd "$(dirname "$0")/../src/sounds"
thump() { echo "aevalsrc='$1*sin(2*PI*(48*t-2.2*exp(-22*t)))*exp(-t*$2)':d=0.5:s=44100"; }
one() { echo "aformat=sample_rates=44100:channel_layouts=mono"; }
ffmpeg -v error -y -i raw/wax.mp3 -i raw/open.mp3 -i raw/stamp.mp3 -i raw/bell.mp3 -i raw/roll.mp3 -filter_complex "
[0:a]$(one),atrim=0.1:0.95,asetpts=PTS-STARTPTS,volume=13dB,afade=t=in:d=0.01,afade=t=out:st=0.65:d=0.2[w];
[1:a]$(one),atrim=0.2:1.2,asetpts=PTS-STARTPTS,volume=-3dB,afade=t=out:st=0.8:d=0.2,adelay=1000[o];
[2:a]$(one),volume=-4dB,afade=t=out:st=0.4:d=0.2,adelay=2200[s];
[3:a]$(one),atrim=0.05:2,asetpts=PTS-STARTPTS,volume=-5dB,afade=t=out:st=1.4:d=0.5,adelay=3000[b];
[4:a]$(one),highpass=f=90,volume=13dB,adelay=5200[r];
$(thump .55 16),adelay=40[t1];
$(thump .4 20),adelay=2210[t2];
[w][o][s][b][r][t1][t2]amix=inputs=7:normalize=0:duration=longest,alimiter=limit=0.89,atrim=0:9.2" -ac 1 -b:a 96k sheet.mp3
