#!/bin/sh
set -eu
cd evidence/collection
ffmpeg -loglevel error -y -i pickup.mp4 -i plum-play.mp4 -i cobalt-play.mp4 -i amber-play.mp4 -filter_complex '
 [0:v]scale=1440:576,pad=1440:856:0:140:color=0x183036,setsar=1,fps=24[a];
 [1:v]scale=1440:856,setsar=1,fps=24[b];
 [2:v]scale=1440:856,setsar=1,fps=24[c];
 [3:v]scale=1440:856,setsar=1,fps=24[d];
 [a][b][c][d]concat=n=4:v=1:a=0[out]' -map '[out]' -an -c:v libx264 -crf 18 -threads 4 -pix_fmt yuv420p -movflags +faststart motion.mp4
