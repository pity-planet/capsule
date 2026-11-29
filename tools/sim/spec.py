import numpy as np,glob,scipy.io.wavfile as wf,matplotlib
matplotlib.use('Agg');import matplotlib.pyplot as plt
fs=sorted(glob.glob('out/w_*.wav'));n=len(fs);cols=4;rows=(n+cols-1)//cols
fig,ax=plt.subplots(rows,cols,figsize=(16,rows*2.6))
for a,f in zip(ax.flat,fs):
    sr,x=wf.read(f);x=x/32768.
    a.specgram(x,NFFT=2048,Fs=sr,noverlap=1536,cmap='magma',vmin=-110,vmax=-20);a.set_ylim(0,8000);a.set_title(f[6:-4]+'  pk %.2f'%abs(x).max(),fontsize=9);a.set_xticks([]);a.set_yticks([0,2000,4000,8000])
for a in ax.flat[n:]:a.axis('off')
plt.tight_layout();plt.savefig('out/specs.png',dpi=60)
