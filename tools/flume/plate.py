from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
import sys
which=sys.argv[1] if len(sys.argv)>1 else 'low'
prefix='.cache/flume/'+which
n=2048*448
buf=Path(prefix+'.bin').read_bytes()
d,f=np.frombuffer(buf,np.float32,n*2).reshape(2,448,2048)
k=np.frombuffer(buf,np.uint8,n,8*n).reshape(d.shape)
def write(rgb,name):
 img=Image.fromarray(np.uint8(np.clip(rgb,0,255)))
 img=img.resize((1280,280),Image.Resampling.LANCZOS)
 draw=ImageDraw.Draw(img)
 for x in range(60,310,10):
  x0=5*(x-54)
  draw.text((x0-6,9),str(x),fill='white')
  draw.line([(x0,20),(x0,29)],fill='white')
 img.save(prefix+'-'+name+'.png')
rgb=np.array([[68,73,55],[52,68,31],[135,102,72],[249,224,175],[92,57,28]])[k]
blue=np.stack((147-30*d,211-22*d,250-21*d),axis=-1)
blue[(f>0)]=[255,133,89]
write(np.where((d>.026)[...,None],blue,rgb),'depth')
if not Path(prefix+'.rgba').exists():quit()
q=np.fromfile(prefix+'.rgba',np.uint8).reshape((448,2048,4))/255
x=(q[...,0]-.5)*8
z=(q[...,1]-.5)*8
s=np.sqrt(x*x+z*z)
print(np.round(np.percentile(s[d>.1],[5,25,50,80,95,99]),2))
for a,b in [(73,95),(138,159),(172,210),(215,255),(272,287)]:
 mask=np.zeros_like(d)
 mask[:,(a-54)*8:(b-54)*8]=1
 active=(d>.09)&(mask!=0)
 print(a,b,'m/s, foam',np.round(np.percentile(s[active],[25,50,95]),2),np.round(np.percentile(q[...,2][active],[25,50,95]),2))
color=np.stack((np.maximum(0,(s-1)*104),55+s*92,158-z*62),axis=-1)
write(np.where((d>.025)[...,None],color,rgb),'velocity')
foam=np.stack((q[...,2]**1.25*298,q[...,2]*207+32,q[...,2]*176+45+q[...,3]*28),axis=-1)
write(np.where((d>.025)[...,None],foam,rgb),'foam')
