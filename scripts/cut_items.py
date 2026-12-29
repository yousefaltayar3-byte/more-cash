# قص صور الأصناف الجاهزة (public/img/items) من خلفيتها إلى public/img/cut بحافة نظيفة على أي لون.
# التشغيل: python3 scripts/cut_items.py (يحتاج numpy scipy opencv pillow)، وبعده ارفع رقم v بـ artCut في item-art.js
import numpy as np, cv2, glob, os
from scipy import ndimage as ni
from PIL import Image
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','public','img','')
def nearest_color(rgb, core):
    d,(iy,ix)=ni.distance_transform_edt(~core,return_indices=True); return rgb[iy,ix],d
def finish(rgb,fg,shrink,soft,deep,maxd,smooth,round_=1.0):
    # حد أملس، مقصوص للداخل، ولون الحافة مأخوذ من داخل الجسم مو من الخلفية
    m=ni.gaussian_filter(fg.astype(np.float32),smooth)>.5
    sd=ni.distance_transform_edt(m)-ni.distance_transform_edt(~m)
    sd=ni.gaussian_filter(sd,round_)
    a=np.clip((sd-shrink)/soft+.5,0,1)
    core=sd>shrink+deep
    col,d=nearest_color(rgb,core)
    col=np.stack([ni.gaussian_filter(col[...,c].astype(np.float32),1.2) for c in range(3)],-1)
    t=np.clip((shrink+deep-sd)/deep,0,1)[...,None]*(d<maxd)[...,None]
    return np.dstack([np.clip(rgb*(1-t)+col*t,0,255),a*255]).astype(np.uint8)
def save(o,p,q=84):
    ys,xs=np.where(o[...,3]>8); o=o[ys.min():ys.max()+1,xs.min():xs.max()+1]
    Image.fromarray(o,'RGBA').save(p,quality=q,alpha_quality=95,method=6); return os.path.getsize(p)
def cup(f):
    k=os.path.basename(f)[:-5]
    im=np.array(Image.open(f).convert('RGB')).astype(int); h,w=im.shape[:2]; r,g,b=im[...,0],im[...,1],im[...,2]
    y=np.arange(h)[:,None]*np.ones((1,w))
    bg=((r<34)&(g<np.where(y<h*.55,54,74))&(b<58)&(g>=r-1)&(g+3>=b))|((r<20)&(g<22)&(b<20))|((r<46)&(g<46)&(b<42)&(g>=r-6)&(y>h*.6))
    l,n=ni.label(bg); edge=set(np.r_[l[0],l[-1],l[:,0],l[:,-1]])-{0}; out=np.isin(l,list(edge))
    if not any(x in k for x in('tea','iced','frappe','cold')):
        isl=(r<28)&(g>16)&(g<74)&(g>r+12)&(g>b+3)&(b<58)&~out; l,n=ni.label(ni.binary_closing(isl,iterations=1)); s=ni.sum(isl,l,range(1,n+1))
        for i,v in enumerate(s):
            if v>120: out|=(l==i+1)
    fg=ni.binary_opening(ni.binary_closing(~out,iterations=2),structure=np.ones((3,3)),iterations=3); l,n=ni.label(fg); s=ni.sum(fg,l,range(1,n+1)); fg=np.isin(l,[i+1 for i,v in enumerate(s) if v>150])
    S=2; big=cv2.resize(im.astype(np.uint8),None,fx=S,fy=S,interpolation=cv2.INTER_LANCZOS4).astype(np.float32)
    F=cv2.resize(fg.astype(np.float32),None,fx=S,fy=S,interpolation=cv2.INTER_CUBIC)>.5
    o=finish(big,F,3.0,2.4,3.5,8,3.6,5.0)
    # بقايا الخلفية الخضراء بالزوايا المقعرة
    R_,G_=big[...,0],big[...,1]; deep=ni.distance_transform_edt(o[...,3]>128)
    kill=(not any(x in k for x in('iced','cold','frappe','cheese')))&(R_<44)&(G_>R_+7)&(G_<78)&(deep<13)&(o[...,3]>0)
    kill=ni.binary_dilation(ni.binary_opening(kill,iterations=1),iterations=2)
    o[...,3]=(o[...,3]*(1-np.clip(ni.gaussian_filter(kill.astype(np.float32),1.0)*1.6,0,1))).astype(np.uint8)
    return save(o,R+f'cut/{k}.webp')
print('KB',sum(cup(f) for f in sorted(glob.glob(R+'items/*.webp')))/1024)
