/* 이펙트 모드 확인용: {t:'id'} 메시지에 실제로 돌고 있는 FXM 모드 이름을 돌려준다.
 FxP는 모르는 모드를 crush로 대신 돌리므로, 브라우저 검사에서 새 모드가 제대로 실렸는지 이것으로 본다 */
for(const k of Object.keys(FXM)){const C=FXM[k],om=C.prototype.msg;C.prototype.msg=function(m,port){if(m&&m.t==='id'){if(this.port)this.port.postMessage({t:'id',m:k});return;}if(om)return om.call(this,m,port);};}
