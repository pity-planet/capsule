# 전용 엔진 스펙트로그램 묶음: python3 spec_ded.py <모델id 접두어>  (ded.js --wav 결과를 읽는다)
import sys,glob,numpy as np,scipy.io.wavfile as wf,matplotlib
matplotlib.use('Agg');import matplotlib.pyplot as plt
pre=sys.argv[1] if len(sys.argv)>1 else ''
fs=sorted(glob.glob('out/ded_'+pre+'*.wav'));n=len(fs);cols=4;rows=max(1,(n+cols-1)//cols)
fig,ax=plt.subplots(rows,cols,figsize=(16,rows*2.6),squeeze=False)
for a,f in zip(ax.flat,fs):
    sr,x=wf.read(f);x=x[:,0]/32768. if x.ndim>1 else x/32768.
    a.specgram(x+1e-9,NFFT=2048,Fs=sr,noverlap=1536,cmap='magma',vmin=-120,vmax=-20);a.set_ylim(0,10000);a.set_title(f[8:-4]+'  pk %.2f'%abs(x).max(),fontsize=9);a.set_xticks([]);a.set_yticks([0,2500,5000,10000])
for a in ax.flat[n:]:a.axis('off')
plt.tight_layout();plt.savefig('out/spec_'+(pre or 'all')+'.png',dpi=60)
print('out/spec_'+(pre or 'all')+'.png',n)
