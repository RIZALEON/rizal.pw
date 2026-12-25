"use strict";
// RBOARD Apple (t63u) layout layer. Rebuilds nothing in the engine: it only skins the existing RBOARD DOM to the iPhone 17e / iOS 26 geometry,
// adds the 123 / emoji-slot / globe / mic / return controls and a prediction bar. Working copy only.
(()=>{
 const host=document.querySelector("#rboard"),root=host&&host.shadowRoot;if(!root)return;
 const theme=window.RBOARD_APPLE_THEME||"stock";
 const link=document.createElement("link");link.rel="stylesheet";link.href="apple.css";root.append(link);
 const wrap=root.querySelector("div");wrap.classList.add("apple","apple-"+theme);wrap.dataset.mode="abc";wrap.dataset.layer="English";
 const section=root.querySelector("section"),tools=root.querySelector(".tools");
 const svg=(d,extra="")=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+d+extra+'</svg>';
 const ICON={
  shift:svg('<path d="M12 4 4.5 12.5H9V19h6v-6.5h4.5z"/>'),
  del:svg('<path d="M8.5 6h11a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 19.5 18h-11L3 12z"/><path d="m11.5 9.5 5 5m0-5-5 5"/>'),
  ret:svg('<path d="M12 19V5m-6 6 6-6 6 6"/>'),
  globe:svg('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>'),
  mic:svg('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/>'),
  emoji:svg('<circle cx="12" cy="12" r="9"/><path d="M8 14.2c1 1.5 2.4 2.3 4 2.3s3-.8 4-2.3"/><circle cx="9" cy="9.7" r=".6"/><circle cx="15" cy="9.7" r=".6"/>')
 };
 // prediction bar (idle content; swipe candidates cover it while a swipe is active)
 const pred=document.createElement("div");pred.id="apple-pred";pred.innerHTML='<i class="l"></i><b>RBOARD Apple</b><span>Swipe a word · hold a key for 5 scripts</span><i class="r"></i>';section.prepend(pred);
 // function keys
 const shift=root.querySelector("#shift"),back=root.querySelector("#back"),space=root.querySelector("#space");
 shift.innerHTML=ICON.shift;shift.setAttribute("aria-label","Shift");back.innerHTML=ICON.del;back.setAttribute("aria-label","Delete");
 space.innerHTML="<small>EN</small>";space.setAttribute("aria-label","space");
 let ret=[...tools.querySelectorAll("button")].find(b=>(b.textContent||"").trim()==="Return");
 if(ret){ret.id="apple-return";ret.innerHTML=ICON.ret;ret.setAttribute("aria-label","Return");}
 const mk=(id,html,label,fn)=>{const b=document.createElement("button");b.type="button";b.id=id;b.className="apple-fn";b.innerHTML=html;b.setAttribute("aria-label",label);b.onclick=fn;section.append(b);return b;};
 const nav=root.querySelector("nav");const navBtns=()=>[...nav.querySelectorAll("button")];
 const layerNow=()=>{const p=navBtns().find(b=>b.getAttribute("aria-pressed")==="true");return p?p.textContent:"English";};
 const sync=()=>{const L=layerNow();wrap.dataset.layer=L;if(L!=="English")wrap.dataset.mode="abc";b123.textContent=wrap.dataset.mode==="abc"?"123":"ABC";};
 const b123=mk("apple-123","123","Numbers and punctuation",()=>{wrap.dataset.mode=wrap.dataset.mode==="abc"?"num":"abc";sync();});
 b123.textContent="123";
 mk("apple-emoji",ICON.emoji,"Digraph and symbol keys (NG, CH, TZ, punctuation)",()=>{wrap.dataset.mode=wrap.dataset.mode==="sym"?"abc":"sym";sync();});
 mk("apple-globe",ICON.globe,"Next layer (English, Baybayin, Spanish, Maya, Numerals)",()=>{const b=navBtns(),i=b.findIndex(x=>x.textContent===layerNow());b[(i+1)%b.length].click();setTimeout(sync,0);});
 mk("apple-mic",ICON.mic,"Dictation (not available in the web copy)",()=>{});
 nav.addEventListener("click",()=>setTimeout(sync,0),true);
 // shift state follows aria-pressed; letters in the key field update on render()
 sync();
 document.documentElement.style.background=document.body.style.background=theme==="thundr"?"#000":"#0b0b0c";
 window.__rboardApple={setMode:m=>{wrap.dataset.mode=m;sync();},wrap};
})();
