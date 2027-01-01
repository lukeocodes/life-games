"""Measures an animal's call from a few recordings. What every recording has (wind, traffic, hiss) is taken off first, so what's left is the animal. Only numbers are kept."""
import numpy as np,glob,sys,json
from concurrent.futures import ProcessPoolExecutor as P
SR=22050;W=1024;H=128
C=100*2**(np.arange(41)/6)   # a sixth of an octave apart
fr=np.fft.rfftfreq(W,1/SR);M=[np.where(abs(np.log2(np.maximum(fr,1)/c))<=max(1/12,np.log2(1+SR/W/c)/2))[0] for c in C]
def spec(f):
    d=np.fromfile(f,'<i2',count=SR*15)/32768.
    if len(d)<SR or abs(d).max()<1e-3:return None
    n=(len(d)-W)//H;return abs(np.fft.rfft(np.lib.stride_tricks.sliding_window_view(d,W)[::H][:n].astype('f4')*np.hanning(W).astype('f4')))**2
def bands(f):
    S=spec(f)
    if S is None:return None
    B=np.stack([S[:,m].max(1) for m in M],1);fl=np.percentile(B[::3],25,axis=0)+1e-12
    out=10*np.log10(np.percentile(B,97,axis=0)/fl)          # how far it stands out of its own background
    peak=10*np.log10(np.percentile(B,97,axis=0)+1e-12);return np.clip(out,0,35),peak-peak.max()
def rest(a):
    f,hz=a;S=spec(f);m=abs(np.log2(np.maximum(fr,1)/hz))<.6;Q=S[:,m];q=fr[m];fl=np.percentile(Q[::3],30,axis=0)+1e-12
    E=np.where(Q>8*fl,Q-fl,0);e=np.convolve(E.sum(1),np.ones(3)/3,'same')
    if e.max()<=0:return None
    on=e>np.percentile(e,99)*.1;seg=[];s=None;g=0
    for i,o in enumerate(list(on)+[False]*6):
        if o:
            s=i if s is None else s;last=i;g=0
        elif s is not None:
            g+=1
            if g>3:
                if last-s>=3:seg.append((s,last+1))
                s=None
    if not seg:return None
    seg.sort(key=lambda x:-e[x[0]:x[1]].sum());top=seg[:max(3,len(seg)*2//3)]
    F30=np.percentile(S[::6],30,axis=0);f0=[];lo=[];hi=[];pu=[]
    for a,b in top:
        sp=E[a:b].sum(0);f0.append(q[sp.argmax()]);full=S[a:b].sum(0)-F30*(b-a);full=np.where(fr>min(300,hz*.7),np.maximum(full,0),0)
        k=abs(np.log2(np.maximum(fr,1)/f0[-1]))<max(.1,np.log2(1+2.5*SR/W/f0[-1]));pu.append(full[k].sum()/(full.sum()+1e-12))
        t=q[E[a:b].argmax(1)][e[a:b]>e[a:b].max()*.1];lo.append(np.percentile(t,10));hi.append(np.percentile(t,90))
    st=np.diff(sorted(x[0] for x in seg))*H/SR;st=st[st<3]
    return dict(hz=np.median(f0),lo=np.median(lo),hi=np.median(hi),ms=np.median([(b-a)*H/SR*1000 for a,b in top]),pure=np.median(pu),every=np.median(st)*1000 if len(st)>2 else None)
if __name__=='__main__':
    dirs=sorted(sum((glob.glob(d+'/*/') for d in sys.argv[2:]),[]));F={d.split('/')[-2]:sorted(glob.glob(d+'*.raw'))[:10] for d in dirs}
    with P(4) as p:
        al=sum(F.values(),[]);R=dict(zip(al,p.map(bands,al,chunksize=4)))
        sp={k:[R[f] for f in v if R[f]] for k,v in F.items()};mean={k:np.mean([a+.5*b for a,b in v],0) for k,v in sp.items() if len(v)>=3}
        every=np.mean(list(mean.values()),0);res={}
        for k,m in mean.items():
            s=np.convolve(np.pad(m-every,1,'edge'),[.25,.5,.25],'valid');i=s.argmax();hz=C[i]
            # of two bands an octave or more apart, how clear is the winner?
            far=abs(np.arange(41)-i)>6;r=[x for x in p.map(rest,[(f,hz) for f in F[k] if R[f]]) if x]
            md=lambda q:float(np.median([x[q] for x in r if x[q] is not None] or [0]))
            res[k]=dict(n=len(r),clear=round(float(s[i]-s[far].max()),1),band=round(hz),**{q:round(md(q),2 if q=='pure' else 0) for q in('hz','lo','hi','ms','every','pure')})
    json.dump(res,open(sys.argv[1],'w'),indent=0)
