/* 當場報名的人：向會議報到網站讀取（只有區域／分校／姓名），並逐人查詢下午組別。
 * 讀不到（網路、尚未部署、被擋）就回傳空，頁面照常用名單，不顯示錯誤。 */
(function(){
  "use strict";
  var Q=new URLSearchParams(location.search);
  var LOCAL=/^(127\.0\.0\.1|localhost)$/.test(location.hostname);
  var BASE=((LOCAL&&Q.get("api"))||"https://sylargpt.vercel.app").replace(/\/+$/,"");
  var norm=function(s){ return String(s||"").normalize("NFKC").replace(/\s+/g,"").toLowerCase(); };

  function getJSON(path,ms){
    var ctl=typeof AbortController!=="undefined"?new AbortController():null;
    var timer=ctl?setTimeout(function(){ ctl.abort(); },ms||5000):null;
    return fetch(BASE+path,{cache:"no-store",signal:ctl?ctl.signal:undefined}).then(function(r){
      if(timer) clearTimeout(timer);
      return r.ok?r.json():null;
    }).catch(function(){ if(timer) clearTimeout(timer); return null; });
  }

  /* 回傳 [{region,branch,name}]；失敗回傳 [] */
  function loadWalkins(){
    return getJSON("/api/podcast/walkins",5000).then(function(j){
      if(!j||!Array.isArray(j.people)) return [];
      return j.people.filter(function(p){ return p&&p.region&&p.branch&&p.name; })
        .map(function(p){ return {region:String(p.region),branch:String(p.branch),name:String(p.name)}; });
    });
  }

  /* 回傳 "I1" 之類，或 null */
  function fetchGroup(region,branch,name){
    var qs="?region="+encodeURIComponent(region)+"&branch="+encodeURIComponent(branch)+"&name="+encodeURIComponent(name);
    return getJSON("/api/podcast/group"+qs,6000).then(function(j){
      return j&&j.found&&/^[A-Z][0-9]$/.test(j.group||"")?j.group:null;
    });
  }

  /* 把當場報名的人併進名單。walk: 1=只在當場報名、2=名單內也有當場報名紀錄 */
  function merge(roster,walkins){
    var order=(roster.order||[]).slice();
    var people=(roster.people||[]).map(function(p){ return {region:p.region,branch:p.branch,name:p.name,walk:0}; });
    var index={}; people.forEach(function(p){ index[norm(p.region)+"|"+norm(p.branch)+"|"+norm(p.name)]=p; });
    (walkins||[]).forEach(function(w){
      var k=norm(w.region)+"|"+norm(w.branch)+"|"+norm(w.name), hit=index[k];
      if(hit){ hit.walk=2; return; }
      var p={region:w.region,branch:w.branch,name:w.name,walk:1}; people.push(p); index[k]=p;
      if(order.indexOf(w.region)<0) order.push(w.region);
    });
    return {order:order,people:people};
  }

  window.PodWalkin={base:BASE,loadWalkins:loadWalkins,fetchGroup:fetchGroup,merge:merge};
})();
