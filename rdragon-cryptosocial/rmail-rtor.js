/* rmail-rtor.js v2 20261212 — RMAIL public lane over RTOR + GHOSTCHAIN (own build, no tunnels, no public HTTP relay).
   v1 (ЯBOT 20261212): RECEIVE kind:"rmail" entries from /rtor/feed.json + /rtor/rmail/index.json on both public sites,
   sha256-verify each envelope, hand to RSOCIAL.receive(); public visitors get a sealed rtor-rmail-drop-v1 envelope.
   v2 (additive, read-only):
   - GHOSTCHAIN is read directly from /rtrackr/data/rghostchain.json on every host: height, tip, prev_hash linkage,
     tip == last block hash, signed-block count, tip signer keyId, and a cross-host sha256 match. rtor-live.json stays
     a secondary status source (STATUS.rtor_live). The block signatures are NOT re-verified here; that stays on the
     device-side RGHOSTKEY / RTOR sign step.
   - feed.json is verified with RTOR_VERIFY.verifyItemBytes against feed.json.sig.json (pinned GHOSTKEY root
     7c843e232d28), over the exact bytes the RMAIL entries are read from. An RMAIL entry is reported signed only when
     the feed it came from verifies AND the entry says signed:true. Unsigned stays unsigned.
   - Local node (owner device only: non-public host or ?local=1): GET <RMAIL_LOCAL_NODE|http://127.0.0.1:8797>/rmail/health,
     cors mode only (never no-cors, never POST from this file). Public hosts never touch loopback.
   - Status line rendered next to #rmail-ui and a "rmail-rtor-status" window event. No trycloudflare, no external relay. */
(function(root){"use strict";
if(root.RMAIL_RTOR&&root.RMAIL_RTOR.v>=2)return;
var HOSTS=root.RMAIL_RTOR_HOSTS||["https://rizal.pw","https://rizal.info"];
var ROOT_PIN="7c843e232d28";
var PUBLIC_HOSTS=/^(www\.)?rizal\.(pw|info)$/i;
var SEEN="rmail.rtor.seen",STATUS={v:2,feeds:{},ghostchain:null,rtor_live:null,local:null,imported:0,last:null,err:null};
function J(k,d){try{return JSON.parse(localStorage.getItem(k))||d}catch(e){return d}}
function W(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}
function sha256hex(buf){return crypto.subtle.digest("SHA-256",buf).then(function(h){
  return Array.prototype.map.call(new Uint8Array(h),function(b){return("0"+b.toString(16)).slice(-2)}).join("")})}
function getBytes(u){return fetch(u,{cache:"no-store"}).then(function(r){if(!r.ok)throw new Error("http-"+r.status);return r.arrayBuffer()})}
function getJson(u){return getBytes(u).then(function(b){return JSON.parse(new TextDecoder().decode(b))})}
function ownerDevice(){
  if(typeof location==="undefined")return false;
  if(/[?&]local=1(&|$)/.test(location.search||""))return true;
  return !PUBLIC_HOSTS.test(location.hostname||"")}
/* ---- RTOR_VERIFY (pinned GHOSTKEY root); loaded lazily if the page did not include it ---- */
var verifierP=null;
function verifier(){
  if(root.RTOR_VERIFY&&root.RTOR_VERIFY.verifyItemBytes)return Promise.resolve(root.RTOR_VERIFY);
  if(verifierP)return verifierP;
  if(typeof document==="undefined")return Promise.resolve(null);
  verifierP=new Promise(function(res){
    var s=document.createElement("script");s.src="/rtor/rtor-verify.js?v=1.0";s.defer=true;
    s.onload=function(){res(root.RTOR_VERIFY&&root.RTOR_VERIFY.verifyItemBytes?root.RTOR_VERIFY:null)};
    s.onerror=function(){res(null)};document.head.appendChild(s)});
  return verifierP}
function verifyFeed(host,bytes){
  return Promise.all([getJson(host+"/rtor/feed.json.sig.json").catch(function(){return null}),verifier()]).then(function(x){
    var side=x[0],V=x[1];
    if(!side)return{verified:false,why:"no feed.json.sig.json"};
    if(!V)return{verified:false,why:"rtor-verify.js unavailable"};
    if(side.keyId&&side.keyId!==ROOT_PIN)return{verified:false,why:"sidecar keyId "+side.keyId+" is not the pinned root"};
    return V.verifyItemBytes(side,new Uint8Array(bytes)).then(function(r){
      return{verified:!!(r&&r.ok),why:r&&r.ok?"GHOSTKEY root "+ROOT_PIN:(r&&r.why)||"refused",version:side.version,sha256:side.sha256}},
      function(e){return{verified:false,why:"verify error: "+(e&&e.message||e)}})})}
/* ---- GHOSTCHAIN straight from rghostchain.json ---- */
function checkChain(c){
  var b=(c&&c.blocks||[]).slice().sort(function(x,y){return x.index-y.index}),errs=[];
  for(var i=0;i<b.length;i++){
    if(b[i].index!==i)errs.push("index "+b[i].index+" at position "+i);
    if(i>0&&b[i].prev_hash!==b[i-1].hash)errs.push("block "+i+" prev_hash does not link");}
  var last=b[b.length-1]||null;
  if(!last)errs.push("no blocks");
  else{if(c.height!=null&&c.height!==last.index)errs.push("height "+c.height+" != last index "+last.index);
    if(c.tip&&c.tip!==last.hash)errs.push("tip != last block hash");}
  return{height:last?last.index:null,tip:last?last.hash:null,blocks:b.length,
    signed_blocks:b.filter(function(x){var s=x.sig;return!!(s&&s.alg&&s.value&&s.value!=="unsigned")}).length,
    tip_sig_keyId:last&&last.sig&&last.sig.keyId||null,tip_ts:last&&last.ts||null,
    linked:errs.length===0,errors:errs,exported_at:c&&c.exported_at||null,
    sig_check:"not re-verified in browser (device-side RGHOSTKEY / RTOR step)"}}
function ghostchain(){
  return Promise.all(HOSTS.map(function(host){
    return getBytes(host+"/rtrackr/data/rghostchain.json").then(function(buf){
      return sha256hex(buf).then(function(h){var r=checkChain(JSON.parse(new TextDecoder().decode(buf)));r.host=host;r.sha256=h;return r})},
      function(err){return{host:host,err:String(err&&err.message||err)}})})).then(function(list){
    var ok=list.filter(function(r){return!r.err}),first=ok[0]||null,hosts={};
    list.forEach(function(r){hosts[r.host]=r.err?{err:r.err}:{sha256:r.sha256,height:r.height,tip:r.tip,linked:r.linked}});
    STATUS.ghostchain=first?{source:"/rtrackr/data/rghostchain.json",height:first.height,tip:first.tip,blocks:first.blocks,
      signed_blocks:first.signed_blocks,tip_sig_keyId:first.tip_sig_keyId,tip_ts:first.tip_ts,linked:ok.every(function(r){return r.linked}),
      errors:first.errors,hosts_match:ok.length===list.length&&ok.every(function(r){return r.sha256===first.sha256}),
      hosts:hosts,sig_check:first.sig_check}:{source:"/rtrackr/data/rghostchain.json",err:"unreachable",hosts:hosts};
    return STATUS.ghostchain})}
function localNode(){
  if(!ownerDevice()){STATUS.local={checked:false,why:"public host (add ?local=1 on an owner device)"};return Promise.resolve(STATUS.local)}
  var base=String(root.RMAIL_LOCAL_NODE||"http://127.0.0.1:8797").replace(/\/$/,"");
  return fetch(base+"/rmail/health",{mode:"cors",cache:"no-store"}).then(function(r){
    if(!r.ok)throw new Error("http-"+r.status);return r.json()}).then(function(j){
    STATUS.local={checked:true,ok:true,node:base,health:j};return STATUS.local},function(e){
    STATUS.local={checked:true,ok:false,node:base,err:String(e&&e.message||e)};return STATUS.local})}
/* ---- RECEIVE (v1 behaviour, now over verified feed bytes) ---- */
function entriesFromFeed(feed,host,fv){
  return (feed.entries||[]).filter(function(e){return e.kind==="rmail"}).map(function(e){
    return{id:e.id,url:new URL(e.url,host).href,sha256:e.sha256,size:e.size,
      signed:e.signed===true&&fv.verified===true,feed_verified:fv.verified===true,
      source:host+"/rtor/feed.json",feed_version:feed.version}}) }
function entriesFromIndex(idx,host){
  return (idx.entries||[]).map(function(e){
    return{id:e.id,url:new URL(e.url,host).href,sha256:e.sha256,size:e.size,
      signed:false,claimed_signed:e.signed===true,feed_verified:false,
      source:host+"/rtor/rmail/index.json",feed_version:null}}) }
function importEntry(e){
  var seen=J(SEEN,{});if(seen[e.id])return Promise.resolve(null);
  return getBytes(e.url).then(function(buf){return sha256hex(buf).then(function(h){
    if(!e.sha256)throw new Error("no-sha256-in-listing");
    if(h!==e.sha256)throw new Error("sha256-mismatch");
    var env=JSON.parse(new TextDecoder().decode(buf));
    var m={v:2,kind:"rmail",id:e.id,to:env.to||"@chaserizal",to_addr:env.to||"@chaserizal",
      from:env.from||"rtor",from_addr:env.from||"rtor",from_device:null,
      text:(env.subject?env.subject+"\n\n":"")+(env.body||env.text||""),
      origin:"rtor-feed",ts:Date.parse(env.created||"")||Date.now(),verified:e.signed===true,
      rtor:{sha256:h,signed:e.signed,feed_verified:e.feed_verified,source:e.source,feed_version:e.feed_version}};
    seen[e.id]={sha256:h,signed:e.signed,at:Date.now()};W(SEEN,seen);STATUS.imported++;
    if(root.RSOCIAL&&root.RSOCIAL.receive)return root.RSOCIAL.receive(m);
    return m})})}
function poll(){
  var jobs=[];
  HOSTS.forEach(function(host){
    jobs.push(getBytes(host+"/rtor/feed.json").then(function(buf){
      var feed=JSON.parse(new TextDecoder().decode(buf));
      return Promise.all([sha256hex(buf),verifyFeed(host,buf)]).then(function(x){var fv=x[1];
        STATUS.feeds[host]={version:feed.version,sha256:x[0],claims_signed:feed.signed===true,
          verified:fv.verified,why:fv.why,entries:(feed.entries||[]).length,
          rmail:(feed.entries||[]).filter(function(e){return e.kind==="rmail"}).length};
        return entriesFromFeed(feed,host,fv)})},function(err){STATUS.feeds[host]={err:String(err&&err.message||err)};return[]}));
    jobs.push(getJson(host+"/rtor/rmail/index.json").then(function(idx){
      return entriesFromIndex(idx,host)},function(){return[]}));
  });
  jobs.push(ghostchain().then(function(){return[]},function(){return[]}));
  jobs.push(getJson(HOSTS[0]+"/rtrackr/data/rtor-live.json").then(function(live){
    STATUS.rtor_live={ghostchain:live.ghostchain||null,rtor:live.rtor||null};return[]},function(){return[]}));
  jobs.push(localNode().then(function(){return[]}));
  return Promise.all(jobs).then(function(lists){
    var byId={};lists.forEach(function(l){l.forEach(function(e){if(!byId[e.id]||(e.feed_verified&&!byId[e.id].feed_verified))byId[e.id]=e})});
    var list=Object.keys(byId).map(function(k){return byId[k]});
    return list.reduce(function(p,e){return p.then(function(){return importEntry(e).catch(function(err){
      STATUS.err=e.id+":"+(err&&err.message||err)})})},Promise.resolve())
    .then(function(){STATUS.last=new Date().toISOString();render();return STATUS})})}
function summary(){
  var f=null,g=STATUS.ghostchain,l=STATUS.local,parts=[];
  Object.keys(STATUS.feeds).forEach(function(h){var x=STATUS.feeds[h];if(!f&&x&&!x.err)f=x});
  parts.push(f?"RTOR feed "+f.version+(f.verified?" ✓ GHOSTKEY "+ROOT_PIN:" ✗ unverified ("+f.why+")")+" · rmail "+f.rmail:"RTOR feed unreachable");
  parts.push(g&&!g.err?"GHOSTCHAIN h"+g.height+" "+String(g.tip).slice(0,8)+(g.linked?" linked ✓":" ✗ link errors")+(g.hosts_match?" · sites match":" · sites differ"):"GHOSTCHAIN unreachable");
  parts.push(!l||!l.checked?"local node: public view":l.ok?"local node ✓ "+l.node:"local node ✗ "+l.err);
  return parts.join(" · ")}
function render(){
  if(typeof document==="undefined")return;
  try{root.dispatchEvent(new CustomEvent("rmail-rtor-status",{detail:STATUS}))}catch(e){}
  var ui=document.getElementById("rmail-ui");if(!ui||!ui.parentNode)return;
  var s=document.getElementById("rmail-rtor-status");
  if(!s){s=document.createElement("div");s.id="rmail-rtor-status";
    s.style.cssText="margin:4px 0;font:10px RIZAL,RFONT,Menlo,ui-monospace,monospace;color:#bbb";ui.parentNode.insertBefore(s,ui)}
  s.textContent=summary()}
function drop(to,subject,body){
  var env={kind:"rmail",schema:"rtor-rmail-drop-v1",lane:"public-rtor-feed",
    from:(root.RSOCIAL_ME||"guest")+" — "+(typeof location!=="undefined"?location.host:"node"),to:to||"@chaserizal",
    subject:subject||"",created:new Date().toISOString(),body:body||"",attachment:null,
    verify:{root_pin:ROOT_PIN,
      rule:"Accept only when the payload sha256 matches the feed entry and the entry signature verifies against the GHOSTKEY root pin."},
    next_step:"Hand this envelope to the stream device-side (Neo RMAIL node / RTOR FILES); the owner signs it via GHOSTKEY as it enters the feed."};
  return sha256hex(new TextEncoder().encode(env.body)).then(function(h){env.body_sha256=h;return env})}
root.RMAIL_RTOR={v:2,hosts:HOSTS,poll:poll,drop:drop,ghostchain:ghostchain,checkChain:checkChain,
  status:function(){return STATUS},summary:summary};
root.RMAIL_PUBLIC_OFFLINE=false;
if(typeof document!=="undefined"){
  var start=function(){poll().catch(function(){});setInterval(function(){poll().catch(function(){})},60000)};
  if(document.readyState==="complete")start();else root.addEventListener("load",start,{once:true})}
})(typeof window!=="undefined"?window:globalThis);
