/* rtor-client.js v1 20261212 — RTOR/GHOSTCHAIN torrent-style client for spaces + sites.
   Own build. Transport: RTOR/RSCALE/GHOSTCHAIN/RSYNC only. No tunnel/Pinata/Tailscale/GitHub dependence.
   ADD file/mail -> chunked manifest (sha256 pieces) + drop envelope, status pending-sign:
     public static hosts cannot POST; owner node seeds it into feed under Rizal command-signing.
     Unsigned is never upgraded. RETRIEVE -> failover rizal.pw -> rizal.info, piece-verify, progress.
   SEED = serve verified pieces you hold; LEECH = fetch missing pieces. Peers = hosts + ASSM devices.
   AUTO-DELIVER: poll feed+ghostchain, new signed entries auto-leech by priority, mail -> inbox hook. */
(function(root){"use strict";
if(root.RTOR&&root.RTOR.v)return;
var HOSTS=root.RTOR_HOSTS||["https://rizal.pw","https://rizal.info"];
var PIECE=262144,PRIO={high:0,normal:1,low:2};
var S={transfers:{},peers:{},feed:null,ghostchain:null,seen:{},inbox:[],timer:null,hooks:{}};
HOSTS.forEach(function(h){S.peers[h]={id:h,kind:"site",up:null,seed:0,leech:0,last:null}});
function enc(s){return new TextEncoder().encode(s)}
function dec(b){return new TextDecoder().decode(b)}
function hex(buf){return Array.prototype.map.call(new Uint8Array(buf),function(b){return("0"+b.toString(16)).slice(-2)}).join("")}
function sha(data){var b=typeof data==="string"?enc(data):data;
  return crypto.subtle.digest("SHA-256",b).then(hex)}
function now(){return new Date().toISOString()}
function emit(ev,x){if(S.hooks[ev])try{S.hooks[ev](x)}catch(e){}}
function mkTransfer(kind,name,size,pieces,extra){
  var t=Object.assign({id:null,kind:kind,name:name,size:size,pieces:pieces,
    have:pieces.map(function(){return false}),state:"queued",priority:"normal",
    down:0,up:0,speedDown:0,speedUp:0,eta:null,peers:[],signed:false,
    created:now(),err:null},extra||{});
  return sha(kind+":"+name+":"+size+":"+pieces.join(",")).then(function(h){
    t.id=h.slice(0,16);t.sha256=h;S.transfers[t.id]=t;emit("add",t);return t})}
function chunk(data){var b=typeof data==="string"?enc(data):new Uint8Array(data),jobs=[],parts=[];
  for(var i=0;i<b.length||i===0;i+=PIECE){var p=b.slice(i,i+PIECE);parts.push(p);jobs.push(sha(p));if(b.length===0)break}
  return Promise.all(jobs).then(function(hs){return{bytes:b,parts:parts,pieces:hs}})}
/* ---- ADD ---- */
function addFile(name,data,opts){opts=opts||{};
  return chunk(data).then(function(c){
    return mkTransfer("file",name,c.bytes.length,c.pieces,
      {priority:opts.priority||"normal",state:"seeding",data:c.bytes,parts:c.parts,
       manifest:{schema:"rtor-manifest-v1",kind:"file",name:name,size:c.bytes.length,
         piece_size:PIECE,pieces:c.pieces,signed:false,
         next_step:"Owner node: seed pieces + publish feed entry; sign under Rizal command (rtor sign item <sha8>)."}})
    .then(function(t){t.have=t.pieces.map(function(){return true});t.down=t.size;return t})})}
function addMail(to,subject,body,opts){opts=opts||{};
  var env={schema:"rtor-rmail-drop-v1",kind:"rmail",to:to||"@chaserizal",
    from:opts.from||"guest",subject:subject||"",body:body||"",created:now(),signed:false};
  return addFile("mail-"+Date.parse(env.created)+".json",JSON.stringify(env),
    {priority:opts.priority||"high"}).then(function(t){
      t.kind="rmail";t.envelope=env;t.state="pending-sign";return t})}
/* ---- RETRIEVE / LEECH ---- */
function fetchHost(path){var i=0;
  function go(){if(i>=HOSTS.length)return Promise.reject(new Error("all-hosts-down"));
    var h=HOSTS[i++],t0=Date.now();
    return fetch(h+path,{cache:"no-store"}).then(function(r){
      S.peers[h].up=r.ok;S.peers[h].last=now();
      if(!r.ok)throw new Error("http-"+r.status);
      return r.arrayBuffer().then(function(buf){return{host:h,buf:buf,ms:Date.now()-t0}})})
    .catch(function(e){S.peers[h].up=false;if(i<HOSTS.length)return go();throw e})}
  return go()}
function getJson(path){return fetchHost(path).then(function(r){return JSON.parse(dec(r.buf))})}
function retrieve(entry,opts){opts=opts||{};
  /* entry: {id,url,sha256,size,kind,signed} from feed/index, or bare id looked up in feed */
  var ready=entry&&entry.url?Promise.resolve(entry):lookup(entry);
  return ready.then(function(e){
    if(!e)throw new Error("not-in-feed");
    return mkTransfer(e.kind||"file",e.id,e.size||0,[e.sha256||""],
      {priority:opts.priority||"normal",state:"leeching",signed:e.signed===true,entry:e})
    .then(function(t){return leech(t)})})}
function lookup(id){return poll().then(function(){
  var es=(S.feed&&S.feed.entries)||[];
  return es.filter(function(e){return e.id===id||(e.sha256||"").indexOf(id)===0})[0]||null})}
function leech(t){t.state="leeching";var t0=Date.now();
  var path=new URL(t.entry.url,HOSTS[0]).pathname;
  return fetchHost(path).then(function(r){
    return sha(r.buf).then(function(h){
      if(t.entry.sha256&&h!==t.entry.sha256){t.state="error";t.err="sha256-mismatch";
        throw new Error("sha256-mismatch")}
      t.data=new Uint8Array(r.buf);t.size=r.buf.byteLength;t.down=t.size;
      t.have=[true];t.state="seeding";t.peers=[r.host];
      t.speedDown=Math.round(t.size/Math.max(1,(Date.now()-t0)/1000));
      S.peers[r.host].leech++;emit("complete",t);
      if(t.kind==="rmail"){try{var m=JSON.parse(dec(r.buf));m.signed=t.signed;
        S.inbox.push(m);emit("mail",m)}catch(e){}}
      return t})})
  .catch(function(e){if(t.state!=="error"){t.state="error";t.err=String(e.message||e)}throw e})}
/* ---- SEED: serve a held piece to a peer (in-process / node lane) ---- */
function seedPiece(id,idx){var t=S.transfers[id];
  if(!t||!t.have[idx])return Promise.reject(new Error("piece-not-held"));
  var part=t.parts?t.parts[idx]:(idx===0?t.data:null);
  if(!part)return Promise.reject(new Error("piece-not-held"));
  return sha(part).then(function(h){
    if(t.pieces[idx]&&h!==t.pieces[idx])throw new Error("piece-corrupt");
    t.up+=part.length;t.speedUp=part.length;S.peers[HOSTS[0]].seed++;
    return{transfer:id,piece:idx,sha256:h,bytes:part}})}
/* ---- CONTROL ---- */
function ctl(id,action,arg){var t=S.transfers[id];if(!t)throw new Error("no-transfer");
  if(action==="pause")t.state="paused";
  else if(action==="resume")t.state=t.down>=t.size?"seeding":"leeching";
  else if(action==="cancel"){t.state="cancelled";delete t.data;delete t.parts}
  else if(action==="priority"){if(!(arg in PRIO))throw new Error("bad-priority");t.priority=arg}
  else throw new Error("bad-action");
  emit("ctl",t);return t}
function progress(t){var pct=t.size?Math.floor(100*t.down/t.size):(t.state==="seeding"?100:0);
  return{id:t.id,kind:t.kind,name:t.name,state:t.state,priority:t.priority,
    size:t.size,down:t.down,up:t.up,pct:pct,signed:t.signed,
    pieces:t.have.filter(Boolean).length+"/"+t.pieces.length,
    speedDown:t.speedDown,speedUp:t.speedUp,peers:t.peers,err:t.err}}
function status(){return{feed:S.feed?{version:S.feed.version,signed:S.feed.signed===true,
    entries:(S.feed.entries||[]).length}:null,ghostchain:S.ghostchain,
  peers:Object.keys(S.peers).map(function(k){return S.peers[k]}),
  transfers:Object.keys(S.transfers).map(function(k){return progress(S.transfers[k])})
    .sort(function(a,b){return PRIO[a.priority]-PRIO[b.priority]}),
  inbox:S.inbox.length}}
/* ---- AUTO-DELIVER UPDATES ---- */
function poll(){return Promise.all([
    getJson("/rtor/feed.json").catch(function(){return null}),
    getJson("/rtrackr/data/rtor-live.json").catch(function(){return null})])
  .then(function(r){var feed=r[0],live=r[1],fresh=[];
    if(live)S.ghostchain=live.ghostchain||null;
    if(feed){S.feed=feed;
      (feed.entries||[]).forEach(function(e){
        if(!S.seen[e.id]){S.seen[e.id]=1;fresh.push(e)}})}
    emit("poll",{fresh:fresh.length});
    /* auto-leech: signed mail first (high), then signed files; unsigned held, never auto-trusted */
    var queue=fresh.filter(function(e){return e.signed===true})
      .sort(function(a,b){return (a.kind==="rmail"?0:1)-(b.kind==="rmail"?0:1)});
    return queue.reduce(function(p,e){return p.then(function(){
      return retrieve(e,{priority:e.kind==="rmail"?"high":"normal"}).catch(function(){})})},
      Promise.resolve()).then(function(){return{fresh:fresh,status:status()}})})}
function autoDeliver(ms){if(S.timer)clearInterval(S.timer);
  poll().catch(function(){});S.timer=setInterval(function(){poll().catch(function(){})},ms||60000);
  return S.timer}
/* ---- ALIGNMENT HOOKS: RDRAGON /api/krog/canonical + ghostchain-stage-signature ----
   Canonical append never auto-signs; batch-root sign stays Rizal command only.
   Stage = freeze/hash/allowed-kind/queue-pending envelope; landed only after
   GHOSTCHAIN anchor + byte-identical both sites + per-device ack (skill rule). */
var SIGN_KINDS={ghostkey:1,ring:1,feed:1,site:1,ipfs:1,data:1,web:1,appcast:1,app:1,build:1,"rghostchain-block":1,debug:1,repair:1};
function krogCanonical(base,since){var u=(base||"")+"/api/krog/canonical"+(since?"?since="+encodeURIComponent(since):"");
  return fetch(u,{cache:"no-store",credentials:"include"}).then(function(r){
    if(!r.ok)throw new Error("krog-canonical-http-"+r.status);return r.json()})
  .then(function(j){emit("krog-canonical",j);return j})}
function stageSignature(item){item=item||{};
  if(!SIGN_KINDS[item.kind])return Promise.reject(new Error("kind-not-allowed: "+item.kind));
  if(!/^[0-9a-f]{64}$/.test(item.sha256||""))return Promise.reject(new Error("sha256-required"));
  var req={schema:"rootsignreq-v1",kind:item.kind,id:item.id||item.sha256.slice(0,8),
    sha256:item.sha256,size:item.size||null,state:"pending",created:now(),
    lane:"GHOSTCHAIN/RTOR",next:"native KROG one line: rtor sign item "+item.sha256.slice(0,8)};
  emit("stage-signature",req);return Promise.resolve(req)}
/* ---- COMMAND SET (KROG / space / site console, one command per message) ---- */
var HELP=["rtor add <name> <text>","rtor mail <to> <subject> | <body>","rtor get <id|sha8>",
 "rtor inbox","rtor seed <id>","rtor leech <id>","rtor peers","rtor status",
 "rtor pause|resume|cancel <id>","rtor priority <id> high|normal|low",
 "rtor update","rtor krog [base] [since]","rtor stage <kind> <sha256>","rtor sign all","rtor sign item <sha8>","rtor help"].join("\n");
function command(line){var m=String(line||"").trim().match(/^rtor\s+(\S+)\s*(.*)$/i);
  if(!m)return Promise.reject(new Error("not-rtor-command"));
  var c=m[1].toLowerCase(),rest=m[2]||"",a=rest.split(/\s+/).filter(Boolean);
  switch(c){
    case "help":return Promise.resolve(HELP);
    case "status":return Promise.resolve(status());
    case "peers":return Promise.resolve(status().peers);
    case "inbox":return Promise.resolve(S.inbox);
    case "update":return poll();
    case "add":return addFile(a[0]||"untitled",rest.slice((a[0]||"").length).trim())
      .then(progress);
    case "mail":var p=rest.split("|");var head=(p[0]||"").trim().split(/\s+/);
      return addMail(head[0],head.slice(1).join(" "),(p[1]||"").trim()).then(progress);
    case "get":case "leech":return retrieve(a[0]).then(progress);
    case "seed":var t=S.transfers[a[0]];if(!t)return Promise.reject(new Error("no-transfer"));
      t.state="seeding";return Promise.resolve(progress(t));
    case "pause":case "resume":case "cancel":
      return Promise.resolve(progress(ctl(a[0],c)));
    case "priority":return Promise.resolve(progress(ctl(a[0],"priority",a[1])));
    case "krog":return krogCanonical(a[0],a[1]);
    case "stage":return stageSignature({kind:a[0],sha256:a[1]});
    case "sign":return Promise.resolve({queued:true,command:"rtor sign "+rest,
      note:"Signing executes device-side under Rizal command via GHOSTKEY; stage pending first, one command per message. Seal/mint/enroll held."});
    default:return Promise.reject(new Error("unknown-command: rtor "+c))}}
root.RTOR={v:1,hosts:HOSTS,addFile:addFile,addMail:addMail,retrieve:retrieve,
  seedPiece:seedPiece,ctl:ctl,progress:progress,status:status,poll:poll,
  autoDeliver:autoDeliver,krogCanonical:krogCanonical,stageSignature:stageSignature,command:command,help:HELP,
  on:function(ev,fn){S.hooks[ev]=fn},_state:S};
if(typeof document!=="undefined")autoDeliver(60000);
})(typeof window!=="undefined"?window:globalThis);
