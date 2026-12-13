(function(){var down=0;function kb(){var e=document.getElementById("kb");if(e)e.textContent="KB down measured: "+(down/1024).toFixed(1)+" KB · KB up: not reported by static page";}
function get(u){return fetch(u,{cache:"no-store"}).then(function(r){return r.text().then(function(t){down+=new Blob([t]).size;kb();return JSON.parse(t);});});}
function li(id,items){var e=document.getElementById(id);if(!e)return;items.forEach(function(x){var n=document.createElement("li");n.textContent=typeof x==="string"?x:(x.name+" — "+x.role);e.appendChild(n);});}
get("/rtor/primary-route/status.json").then(function(s){
 var st=document.getElementById("status");if(st)st.textContent="feed "+s.feed.version+" "+s.feed.hash8+" "+s.feed.signed_entries+"/"+s.feed.entries+" signed:"+s.feed.signed+" root "+s.feed.root+"\nacks 17e:"+s.acks["17e"]+" Neo:"+s.acks.Neo+" Pixel:"+s.acks.Pixel+" Moto:"+s.acks.Moto+"\nchains public h"+s.chains.public.height+" Pixel h"+s.chains.Pixel.height+" Neo h"+s.chains.Neo.height+" (distinct)";
 li("carriers",s.carriers);li("loop",s.loop);li("gaps",s.honest_gaps);
 return Promise.allSettled([get("/rtor/feed.json"),get("/rtor/feed.json.sig.json"),get("/rtrackr/data/rtor-live.json"),get(s.signreq_index)]);
}).catch(function(e){var st=document.getElementById("status");if(st)st.textContent="status fetch failed: "+e;});
var go=document.getElementById("go");if(go)go.onclick=function(){var c=document.getElementById("cmd").value||"rtor status";location.href="/rtor/cmd/?cmd="+encodeURIComponent(c);};
window.addEventListener("message",function(ev){if(ev.data&&ev.data.type==="rzl.rtor.cmd.v1"){/* command surface intact: forward to cmd */}});
})();
