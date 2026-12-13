(function(){var down=0;fetch("/rtor/renjin-krog/status.json",{cache:"no-store"}).then(function(r){return r.text();}).then(function(t){down+=new Blob([t]).size;var s=JSON.parse(t);
document.getElementById("renjin").textContent=JSON.stringify(s.renjin_pure,null,2);
document.getElementById("krog").textContent=JSON.stringify(s.rcode_krog,null,2);
document.getElementById("kb").textContent="KB down measured: "+(down/1024).toFixed(1)+" KB · KB up: not reported by static page";});
document.getElementById("go").onclick=function(){location.href="/rtor/cmd/?cmd="+encodeURIComponent(document.getElementById("cmd").value||"rtor status");};})();
