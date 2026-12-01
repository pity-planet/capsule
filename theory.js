/* 조 안의 음 계산: chord 탭(화음 이름, 로마 숫자, 기능)에서 쓴다 */
/* n에서 조 안으로 k칸 떨어진 음(n이 조 밖이면 null) */
function fdeg(n,k){const sc=SCALES[App.scale][1],L=sc.length;const pc=((n-App.key)%12+12)%12;const i=sc.indexOf(pc);if(i<0)return null;const j=i+k;return n-sc[i]+sc[((j%L)+L)%L]+12*Math.floor(j/L);}
function roman(deg){const root=scaleNote(deg,48);const t=fdeg(root,2)-root,f=fdeg(root,4)-root;const R=['i','ii','iii','iv','v','vi','vii'][((deg%7)+7)%7];return t===4?R.toUpperCase():R+(f===6?'°':'');}
/* 기능: 안정 T, 이동 S, 긴장 D */
function chordFn(deg){const d=((deg%7)+7)%7;return[0,2,5].includes(d)?'T':[1,3].includes(d)?'S':'D';}
