import sys, numpy as np, potrace
from PIL import Image, ImageFilter
S=6
def region_masks():
    rgb=np.array(Image.open('/home/claude/brand/src/img-004.png').convert('RGB')).astype(int)
    a=np.array(Image.open('/home/claude/brand/src/img-005.png').convert('L')).astype(float)/255
    violet=(rgb[:,:,2]-rgb[:,:,0])>60   # blue much higher than red
    return a, violet
def trace(mask_float, name):
    im=Image.fromarray((mask_float*255).astype(np.uint8))
    big=im.resize((im.width*S,im.height*S),Image.LANCZOS).filter(ImageFilter.GaussianBlur(S*0.6))
    bm=np.array(big)>127
    bmp=potrace.Bitmap(~bm)
    path=bmp.trace(turdsize=40, turnpolicy=potrace.POTRACE_TURNPOLICY_MINORITY, alphamax=1.0, opticurve=True, opttolerance=0.4)
    d=[]
    for curve in path:
        sp=curve.start_point; d.append(f"M{sp.x/S:.2f} {sp.y/S:.2f}")
        for seg in curve.segments:
            if seg.is_corner:
                d.append(f"L{seg.c.x/S:.2f} {seg.c.y/S:.2f}L{seg.end_point.x/S:.2f} {seg.end_point.y/S:.2f}")
            else:
                d.append(f"C{seg.c1.x/S:.2f} {seg.c1.y/S:.2f} {seg.c2.x/S:.2f} {seg.c2.y/S:.2f} {seg.end_point.x/S:.2f} {seg.end_point.y/S:.2f}")
        d.append("Z")
    return "".join(d)
a, violet = region_masks()
H,W=a.shape
# separate: violet parts (symbol + i dot) vs ink letters
grow=np.array(Image.fromarray((violet*255).astype(np.uint8)).filter(ImageFilter.MaxFilter(5)))>0
vio=a*grow; ink=a*(~grow)
# repair the dent on the lower terminal of the "e": fill the small notch by closing the mask locally
from PIL import ImageFilter as F
ink_img=Image.fromarray((ink*255).astype(np.uint8))
x0,y0,x1,y1=600,150,680,185   # region around the e terminal (source px)
crop=ink_img.crop((x0,y0,x1,y1)).filter(F.MaxFilter(3)).filter(F.MinFilter(3))
ink_img.paste(crop,(x0,y0)); ink=np.array(ink_img).astype(float)/255
# symbol alone: violet pixels left of the wordmark
cols=np.where(vio.max(axis=0)>0.5)[0]
gap=[c for c in range(cols.min(),cols.max()) if vio[:,c].max()<0.1]
sym_right=gap[0] if gap else 300
sym=vio.copy(); sym[:,sym_right:]=0
dot=vio.copy(); dot[:,:sym_right]=0
P={'symbol':trace(sym,'symbol'),'dot':trace(dot,'dot'),'word':trace(ink,'word')}
import json; json.dump({'W':W,'H':H,'sym_right':int(sym_right),**P},open('/home/claude/brand/paths.json','w'))
ys=np.where(sym.max(axis=1)>0.5)[0]; xs=np.where(sym.max(axis=0)>0.5)[0]
print('size',W,H,'symbol bbox x',xs.min(),xs.max(),'y',ys.min(),ys.max(),'path lens',{k:len(v) for k,v in P.items()})
