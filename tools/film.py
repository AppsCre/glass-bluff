"""Condense real-time Chrome screencast to the two catches and critical window."""
from pathlib import Path
import subprocess,json,sys
root=Path(sys.argv[1])
times=json.loads((root/'times.json').read_text())
origin=times[0][1]
dest=Path('evidence/Fading.mp4')
out=subprocess.Popen(['ffmpeg','-hide_banner','-loglevel','error','-y','-f','image2pipe','-r','24','-i','-','-vf','scale=960:570','-pix_fmt','yuv420p','-c:v','libx264','-threads','3','-crf','17','-movflags','faststart',str(dest)],stdin=subprocess.PIPE)
for a,b in [(0,1.45),(float(sys.argv[2])-3.8,float(sys.argv[2])+6.4),(times[-1][1]-origin-5.35,times[-1][1]-origin)]:
 for f in range(round((b-a)*24)):
  idx=min(times,key=lambda v:abs(v[1]-origin-a-f/24))[0]
  out.stdin.write((root/(str(idx)+'.jpg')).read_bytes())
out.stdin.close()
assert not out.wait()
