(function(){
 function isInAppBrowser(ua){
  ua=ua||navigator.userAgent||'';
  return /Twitter|TwitterAndroid|FBAN|FBAV|Instagram|Line\/|MicroMessenger|; wv\)/i.test(ua);
 }
 function isAndroid(ua){
  return /Android/i.test(ua||navigator.userAgent||'');
 }
 function escapeUrl(href){
  href=href||location.href;
  if(isAndroid()){
   const u=new URL(href);
   return 'intent://'+u.host+u.pathname+u.search+u.hash+'#Intent;scheme=https;package=com.android.chrome;end';
  }
  return 'x-safari-'+href;
 }
 function browserName(){return isAndroid()?'Chrome':'Safari'}
 function showBanner(){
  if(document.getElementById('inAppBanner'))return;
  const name=browserName();
  const bar=document.createElement('div');
  bar.id='inAppBanner';
  bar.setAttribute('role','status');
  bar.innerHTML='<p>Xのアプリ内では一部の機能が使えません。'+name+'で開いてね</p><a id="inAppOpen"></a><small>開かないときは右上の「…」から「ブラウザで開く」</small><button type="button" id="inAppDismiss" aria-label="閉じる">×</button>';
  const style=document.createElement('style');
  style.textContent='#inAppBanner{position:sticky;top:0;z-index:20;display:grid;grid-template-columns:1fr auto;gap:8px 10px;align-items:center;padding:10px 12px;background:#fff8e6;color:#122d42;border-bottom:1px solid #d7bb81;font:14px/1.45 sans-serif}#inAppBanner p{margin:0;grid-column:1}#inAppBanner a{grid-column:1;justify-self:start;display:inline-flex;align-items:center;min-height:40px;padding:8px 14px;border-radius:999px;background:#153851;color:#fff7e3;text-decoration:none;font-weight:700}#inAppBanner small{grid-column:1;color:#2f4654;font-size:12px}#inAppDismiss{grid-column:2;grid-row:1 / span 3;width:40px;height:40px;border:0;background:none;color:#122d42;font:26px/1 sans-serif;cursor:pointer}';
  document.head.append(style);
  document.body.prepend(bar);
  const link=bar.querySelector('#inAppOpen');
  link.href=escapeUrl();
  link.textContent=name+'で開く';
  bar.querySelector('#inAppDismiss').onclick=()=>bar.remove();
 }
 function boot(){
  if(!isInAppBrowser())return;
  showBanner();
  const key='uranai-inapp-escape';
  try{
   if(sessionStorage.getItem(key))return;
   sessionStorage.setItem(key,'1');
  }catch(e){}
  location.href=escapeUrl();
 }
 window.BeniInApp={isInAppBrowser,escapeUrl,isAndroid};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);
 else boot();
})();
