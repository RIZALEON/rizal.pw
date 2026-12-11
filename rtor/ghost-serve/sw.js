/* sw.js v6 (2026-12-11): scope-relative service worker. Works at https://<origin>/ and at /ipfs/<cid>/.
 * Precache entries in sw-precache.json are RELATIVE to the registration scope. */
var SCOPE=new URL(self.registration.scope),BASE=SCOPE.pathname,M=new URL("sw-precache.json",SCOPE).href,SWV="frankensteinrizal-ud-v6-20261211",MC="rizalpw-models";
function abs(f){return new URL(String(f).replace(/^\/+/,""),SCOPE).href}
function rel(p){return p.indexOf(BASE)===0?p.slice(BASE.length):null}
function fresh(u){return/(\/|\.html|\.js|\.json|\.css)$/.test(u.pathname)}
function isPart(f){return f.indexOf("models/")>=0&&/\/part\d+$/.test(f)}
function man(){return fetch(M,{cache:"no-cache"}).then(function(r){return r.json()})}
function fillModels(){return man().then(function(m){return caches.open(MC).then(function(c){return m.files.filter(isPart).reduce(function(p,f){return p.then(function(){var a=abs(f);return c.match(a).then(function(h){if(!h)return fetch(a).then(function(r){if(r.ok&&r.status===200)return c.put(a,r)})}).catch(function(){})})},Promise.resolve())})})}
self.addEventListener("message",function(e){e.data&&e.data.t==="cache-models"&&e.waitUntil(fillModels().catch(function(){}))});
self.addEventListener("install",function(e){e.waitUntil(man().then(function(m){return caches.open("rizalpw-"+m.v).then(function(c){return Promise.all(m.files.filter(function(f){return!isPart(f)}).map(function(f){return c.add(abs(f)).catch(function(){})}))})}).catch(function(){}).then(function(){return self.skipWaiting()}))});
self.addEventListener("activate",function(e){e.waitUntil(man().then(function(m){return caches.keys().then(function(ks){return Promise.all(ks.filter(function(k){return/^rizalpw-/.test(k)&&k!==MC&&k!=="rizalpw-"+m.v}).map(function(k){return caches.delete(k)}))})}).catch(function(){}).then(function(){return self.clients.claim()}))});
self.addEventListener("fetch",function(e){var q=e.request;if(q.method!=="GET")return;var u=new URL(q.url);if(u.origin!==location.origin)return;var r=rel(u.pathname);if(r===null||r.indexOf("api/")===0)return;var k=abs(r.replace(/(^|\/)$/,"$1index.html"));
 e.respondWith((fresh(u)?fetch(u.href,{cache:"no-cache",credentials:"same-origin"}).catch(function(){return fetch(q)}):fetch(q)).then(function(res){return res}).catch(function(){return caches.match(k,{ignoreSearch:true}).then(function(h){return h||caches.match(u.href,{ignoreSearch:true})||Response.error()})}))});
