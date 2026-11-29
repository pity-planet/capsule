/* 드럼 머신 모델 만들기(가장 먼저 읽힘). 엔진과 파라미터는 기계별 파일(tr808, tr909, cr78, sdsv)에서 채운다.
   예전 범용 드럼 엔진의 칩·로파이 키트는 beatchip으로 남긴다 */
(()=>{const add=(id,code,name,e,def)=>{if(MODEL[id])return MODEL[id];const m=mm(id,code,name,'drums',e,def,[['kit',['kit','tune','dec','tone']],['pad',null],['out',['drv','vol','lr','ls']]],{drum:1});m.scene='drum';MODEL[id]=m;return m;};
 add('cr78','CR–78','cr-78','drum',{kit:0});add('sdsv','SDS–V','simmons sds-v','drum',{kit:0});add('beatchip','BT–8B','chip / lofi drums','drum',{kit:2});})();
