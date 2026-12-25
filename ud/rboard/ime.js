"use strict";
(() => {
 const send=(action,text="")=>{
  if(window.webkit&&window.webkit.messageHandlers.rboard)window.webkit.messageHandlers.rboard.postMessage({action,text});
  else if(window.RboardNative)window.RboardNative.send(action,text);
 };
 const root=document.querySelector("#rboard").attachShadow({mode:"open"});
 const style=document.createElement("link");style.rel="stylesheet";style.href="style.css";root.append(style);
 const nativeStyle=document.createElement("link");nativeStyle.rel="stylesheet";nativeStyle.href="ime.css";root.append(nativeStyle);
 // RFONT: RIZAL is the default face inside the shadow keyboard too (single shared copy at <bundle>/rfont/).
 const rfontStyle=document.createElement("link");rfontStyle.rel="stylesheet";rfontStyle.href="rfont.css";root.append(rfontStyle);
 const content=document.createElement("div");content.innerHTML=RBOARD_TEMPLATE;root.append(content);
 initializeRboard(root,{insert:s=>send("insert",s),backspace:()=>send("backspace"),transfer:()=>{},close:()=>{}});
 // Internal draft tracks composing context only; it must not invoke a nested system keyboard.
 const draft=root.querySelector("#output");draft.readOnly=true;draft.inputMode="none";draft.tabIndex=-1;
 const tools=root.querySelector(".tools");
 for(const [label,action] of [["Return","return"]]){
  const b=document.createElement("button");b.type="button";b.textContent=label;b.onclick=()=>send(action);tools.append(b);
 }
 // Native toolbar supplies the visible platform next-keyboard control.
})();
