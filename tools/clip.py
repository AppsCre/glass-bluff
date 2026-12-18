from pathlib import Path
import subprocess,json,sys
folder=Path('evidence/collection')
for guest,session in zip(['cobalt','plum','amber'],sys.argv[1:]):
 root=Path(session);times=json.loads((root/'times.json').read_text());origin=times[0][1]
 out=subprocess.Popen(['ffmpeg','-loglevel','error','-y','-f','image2pipe','-r','24','-i','-','-pix_fmt','yuv420p','-c:v','libx264','-crf','16','-movflags','faststart',str(folder/(guest+'-play.mp4'))],stdin=subprocess.PIPE)
 for i in range(round(24*(times[-1][1]-origin))):
  idx=min(times,key=lambda v:abs(v[1]-origin-i/24))[0]
  out.stdin.write((root/(str(idx)+'.jpg')).read_bytes())
 out.stdin.close()
 assert not out.wait()
