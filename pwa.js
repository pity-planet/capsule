/* 오프라인 설치: http(s)로 연 경우에만 서비스 워커를 등록한다(파일로 열거나 아티팩트 안에서는 하지 않음) */
(function(){try{const ok='serviceWorker' in navigator&&(location.protocol==='https:'||/^(localhost|127\.0\.0\.1)$/.test(location.hostname))&&!/claude|claudeusercontent/.test(location.hostname)&&window.top===window;
 if(!ok)return;window.addEventListener('load',()=>{navigator.serviceWorker.register('sw.js').then(r=>{UI.swReady=true;}).catch(()=>{});});}catch(e){}})();
