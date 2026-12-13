/* rmail-rtor.js v1 20261212 — RMAIL public lane over RTOR + GHOSTCHAIN (own build, no tunnels).
   Non-loopback endpoints: the two public sites themselves.
   RECEIVE: poll https://rizal.pw/rtor/feed.json + https://rizal.info/rtor/feed.json for kind:"rmail"
   entries, plus /rtor/rmail/index.json on both hosts; fetch each envelope, verify sha256 against
   the index/feed entry, then hand it to RSOCIAL.receive(). Signature state is reported honestly:
   an entry is "signed" only when the feed entry says signed:true; unsigned stays unsigned.
   GHOSTCHAIN: height/tip read from /rtrackr/data/rtor-live.json (same bytes both sites).
   SEND: browser compose queues in the RMAIL outbox (rsocial-rmail.js) and, on an owner device
   (?local=1 or non-public host), delivers via the local transponder into the Neo RMAIL node,
   which relays RTOR/RSCALE/GHOSTCHAIN/RSYNC. Public visitors get a sealed rtor-rmail-drop-v1
   envelope (window.RMAIL_RTOR.drop) to hand in — no fake send, no label upgrade. */
(function(root){"use strict";
if(root.RMAIL_RTOR&&root.RMAIL_RTOR.v)return;
var HOSTS=root.RMAIL_RTOR_HOSTS||["https://rizal.pw","https://rizal.info"];
var SEEN="rmail.rtor.seen",STATUS={feeds:{},ghostchain:null,imported:0,last:null,err:null};
function J(k,d){try{return JSON.parse(localStorage.getItem(k))||d}catch(e){return d}}
function W(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}
function sha256hex(buf){return crypto.subtle.digest("SHA-256",buf).then(function(h){
  return Array.prototype.map.call(new Uint8Array(h),function(b){return("0"+b.toString(16)).slice(-2)}).join("")})}
function getJson(u){return fetch(u,{cache:"no-store"}).then(function(r){if(!r.ok)throw new Error("http-"+r.status);return r.json()})}
function entriesFromFeed(feed,host){
  return (feed.entries||[]).filter(function(e){return e.kind==="rmail"}).map(function(e){
    return{id:e.id,url:new URL(e.url,host).href,sha256:e.sha256,size:e.size,
      signed:e.signed===true,source:host+"/rtor/feed.json",feed_version:feed.version}}) }
function entriesFromIndex(idx,host){
  return (idx.entries||[]).map(function(e){
    return{id:e.id,url:new URL(e.url,host).href,sha256:e.sha256,size:e.size,
      signed:e.signed===true,source:host+"/rtor/rmail/index.json",feed_version:null}}) }
function importEntry(e){
  var seen=J(SEEN,{});if(seen[e.id])return Promise.resolve(null);
  return fetch(e.url,{cache:"no-store"}).then(function(r){if(!r.ok)throw new Error("http-"+r.status);return r.arrayBuffer()})
  .then(function(buf){return sha256hex(buf).then(function(h){
    if(e.sha256&&h!==e.sha256)throw new Error("sha256-mismatch");
    var env=JSON.parse(new TextDecoder().decode(buf));
    var m={v:2,kind:"rmail",id:e.id,to:env.to||"@chaserizal",to_addr:env.to||"@chaserizal",
      from:env.from||"rtor",from_addr:env.from||"rtor",from_device:null,
      text:(env.subject?env.subject+"\n\n":"")+(env.body||env.text||""),
      origin:"rtor-feed",ts:Date.parse(env.created||"")||Date.now(),verified:false,
      rtor:{sha256:h,signed:e.signed,source:e.source,feed_version:e.feed_version}};
    seen[e.id]={sha256:h,signed:e.signed,at:Date.now()};W(SEEN,seen);STATUS.imported++;
    if(root.RSOCIAL&&root.RSOCIAL.receive)return root.RSOCIAL.receive(m);
    return m})})}
function poll(){
  var jobs=[];
  HOSTS.forEach(function(host){
    jobs.push(getJson(host+"/rtor/feed.json").then(function(feed){
      STATUS.feeds[host]={version:feed.version,signed:feed.signed===true,
        entries:(feed.entries||[]).length,
        rmail:(feed.entries||[]).filter(function(e){return e.kind==="rmail"}).length};
      return entriesFromFeed(feed,host)},function(err){STATUS.feeds[host]={err:String(err&&err.message||err)};return[]}));
    jobs.push(getJson(host+"/rtor/rmail/index.json").then(function(idx){
      return entriesFromIndex(idx,host)},function(){return[]}));
  });
  jobs.push(getJson(HOSTS[0]+"/rtrackr/data/rtor-live.json").then(function(live){
    STATUS.ghostchain=live.ghostchain||null;STATUS.rtor=live.rtor||null;return[]},
    function(){return[]}));
  return Promise.all(jobs).then(function(lists){
    var byId={};lists.forEach(function(l){l.forEach(function(e){if(!byId[e.id])byId[e.id]=e})});
    var list=Object.keys(byId).map(function(k){return byId[k]});
    return list.reduce(function(p,e){return p.then(function(){return importEntry(e).catch(function(err){
      STATUS.err=e.id+":"+(err&&err.message||err)})})},Promise.resolve())
    .then(function(){STATUS.last=new Date().toISOString();return STATUS})})}
function drop(to,subject,body){
  var env={kind:"rmail",schema:"rtor-rmail-drop-v1",lane:"public-rtor-feed",
    from:(root.RSOCIAL_ME||"guest")+" — "+location.host,to:to||"@chaserizal",
    subject:subject||"",created:new Date().toISOString(),body:body||"",attachment:null,
    verify:{root_pin:"7c843e232d28",
      rule:"Accept only when the payload sha256 matches the feed entry and the entry signature verifies against the GHOSTKEY root pin."},
    next_step:"Hand this envelope to the stream device-side (Neo RMAIL node / RTOR FILES); the owner signs it via GHOSTKEY as it enters the feed."};
  return sha256hex(new TextEncoder().encode(env.body)).then(function(h){env.body_sha256=h;return env})}
root.RMAIL_RTOR={v:1,hosts:HOSTS,poll:poll,drop:drop,status:function(){return STATUS}};
root.RMAIL_PUBLIC_OFFLINE=false;
if(typeof document!=="undefined"){poll().catch(function(){});
  setInterval(function(){poll().catch(function(){})},60000)}
})(typeof window!=="undefined"?window:globalThis);
