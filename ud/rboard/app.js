"use strict";
// Resolve bundled assets next to app.js, so integrated hosts (keyboard/ subfolder, shadow DOM) load the same files.
const RBOARD_BASE=(typeof document!=="undefined"&&document.currentScript&&document.currentScript.src)?new URL(".",document.currentScript.src).href:"";
function syllable(token, cancel="virama") {
 const t=token.toLowerCase().trim(), m=MAPPING;
 if(m.independent[t]) return m.independent[t];
 const match=t.match(/^(ng|[kgtdnpbmyrlwsh])([aeiou])?$/);
 if(!match) throw Error("No direct Baybayin equivalent. Choose a pronunciation explicitly; no automatic substitution.");
 return m.bases[match[1]]+(match[2]?m.vowels[match[2]]:m.cancel[cancel]);
}
function dualLegend(key){
 const k=key.toLowerCase();
 if(MAPPING.independent[k])return {glyph:MAPPING.independent[k],sound:k==='e'||k==='i'?'i/e':k==='o'||k==='u'?'o/u':'a'};
 if(MAPPING.bases[k])return {glyph:MAPPING.bases[k],sound:k+'a'};
 return {glyph:'—',sound:'no direct equivalent'};
}
function accent(letter,mark){return (letter+mark).normalize("NFC");}
if(typeof module!=="undefined") module.exports={syllable,accent,dualLegend};
function initializeRboard(root=document,host=null) {
 let layer=new URLSearchParams(location.search).get("layer")==="maya"?"Maya":"English",shift=false,dead="";
 let alternatePanel=null,swiper=null,swipeRange=null;
 document.addEventListener("scroll",()=>gesture.cancel(),true);
 root.addEventListener("scroll",()=>gesture.cancel(),true);
 const out=root.querySelector("#output"),keys=root.querySelector("#keys"),extra=root.querySelector("#extras"),hint=root.querySelector("#hint");
 out.addEventListener("input",()=>{if(swipeRange&&out.selectionStart!==swipeRange.end)swipeRange=null;});
 const insert=s=>{let a=out.selectionStart,b=out.selectionEnd;out.setRangeText(s,a,b,"end");out.focus({preventScroll:true});if(host&&typeof host.insert==="function"&&s!=="")host.insert(s);};
 const key=(root,label,action,sub="")=>{const b=document.createElement("button");b.type="button";b.textContent=label;if(sub){const n=document.createElement("small");n.textContent=sub;b.append(n);}b.onclick=action;root.append(b);return b;};
 function closeAlternates(){if(alternatePanel){alternatePanel.remove();alternatePanel=null;}}
 function showChoices(button,choices){
 if(!choices.length)return;closeAlternates();
 const panel=document.createElement("div");panel.className="alternate-panel";panel.setAttribute("role","dialog");panel.setAttribute("aria-label","Choose secondary character");alternatePanel=panel;
 choices.forEach(c=>{
 if(c.kind==="maya"){const m=key(panel,"",()=>{closeAlternates();emit(c.value);hint.textContent="Inserted PROVISIONAL Maya "+c.maya.codepoint+" (not in any Unicode release; may move)";},c.name);m.classList.add("maya-choice");m.prepend(mayaGlyphEl(c.maya.codepoint));if(c.maya.uncertain){const f=document.createElement("span");f.className="maya-flag";f.textContent="uncertain";m.append(f);}return;}
 const b=key(panel,c.label||c.value,()=>{closeAlternates();if(c.kind==="mark")applyMark(c.value);else emit(c.value);},c.name);if(c.kind)b.classList.add("choice-"+c.kind);if(c.kind==="egy"&&c.glyph){const w=document.createElement("span");w.className="egy-choice";w.append(egyGlyph(c.glyph));b.firstChild.replaceWith(w);}});
 key(panel,"Cancel",()=>{closeAlternates();button.focus({preventScroll:true});});extra.append(panel);
 // Do not focus during pointer hold: retain pointer stream; choices remain visible after release.
 }
 const gesture=makePointerKeyboard({set:(f,t)=>setTimeout(f,t),clear:id=>clearTimeout(id),menu:showChoices,emit:c=>emit(c)});
 root.addEventListener("pointerdown",e=>{if(swiper)swiper.down(e);},true);
 root.addEventListener("pointermove",e=>{gesture.move(e);if(swiper)swiper.move(e);},true);
 root.addEventListener("pointerup",e=>{gesture.up(e);if(swiper)swiper.up(e);},true);
 root.addEventListener("pointercancel",()=>{gesture.cancel();if(swiper)swiper.cancel();},true);
 function alternatives(button,choices,base){
 if(!choices.length)return;
 button.onclick=null;
 button.setAttribute("aria-description","Hold for secondary; Alt+ArrowDown opens choices");button.setAttribute("aria-haspopup","dialog");
 button.addEventListener("pointerdown",e=>gesture.down(e,button,choices,base));
 button.addEventListener("click",e=>{if(!gesture.click(button,e)){e.preventDefault();e.stopImmediatePropagation();return;}emit(base);});
 button.addEventListener("keydown",e=>{if(e.altKey&&e.key==="ArrowDown"){e.preventDefault();showChoices(button,choices);alternatePanel.querySelector("button").focus({preventScroll:true});}});
 button.addEventListener("contextmenu",e=>{e.preventDefault();gesture.context(button,choices);});
 }
 // Combining mark: attach to the PREVIOUS character (grapheme) before the caret and normalize that cluster to NFC.
 const applyMark=m=>{const a=out.selectionStart,before=out.value.slice(0,a);
 if(!before){hint.textContent="Type a letter or symbol first: the mark attaches to the previous character.";out.focus({preventScroll:true});return;}
 let start=a-[...before].at(-1).length;
 if(typeof Intl!=="undefined"&&Intl.Segmenter){const g=[...new Intl.Segmenter(undefined,{granularity:"grapheme"}).segment(before)];start=g.at(-1).index;}
 out.setRangeText((before.slice(start)+m).normalize("NFC"),start,a,"end");out.focus({preventScroll:true});hint.textContent="Mark added to the previous character (NFC).";};
 const mayaGlyphEl=cps=>{const f=(typeof MAYA_FIT!=="undefined"&&MAYA_FIT[cps])||{s:1,dx:0,dy:0,w:1};const w=document.createElement("span");w.className="maya-glyph";w.setAttribute("aria-hidden","true");w.style.setProperty("--mg-w",f.w);const i=document.createElement("span");i.className="maya-glyph-ink";i.textContent=String.fromCodePoint(parseInt(cps.slice(2),16));i.style.setProperty("--mg-s",f.s);i.style.setProperty("--mg-dx",f.dx+"em");i.style.setProperty("--mg-dy",f.dy+"em");w.append(i);return w;};
 const mayaFor=sound=>typeof MAYA_PROVISIONAL!=="undefined"&&sound?MAYA_PROVISIONAL.syllables.find(s=>s.sound===sound)||null:null;
 const cornerSpan=(cls,text)=>{const n=document.createElement("span");n.className=cls+(text?"":" corner-empty");n.textContent=text||"";return n;};
 // 5-SCRIPT phonetic keycap (English layer): CENTER Latin letter · TL Baybayin letter · TR special (Latin mark/accent/symbol) · BL provisional Maya image · BR Egyptian uniliteral (Noto Sans Egyptian Hieroglyphs webfont).
 // The Baybayin mark (kudlit/virama/pamudpod/punctuation) that used to sit bottom-right is now the LAST hold alternate ("adds to previous").
 const egyFor=c=>typeof EGYPTIAN_KEYS!=="undefined"?EGYPTIAN_KEYS[c]||null:null;
 const egyGlyph=s=>{const g=document.createElement("span");g.className="egy-glyph";g.textContent=s.ch;g.style.setProperty("--eg-s",s.s);g.style.setProperty("--eg-dx",s.dx+"em");g.style.setProperty("--eg-dy",s.dy+"em");return g;};
 function phoneticKey(b,c,v,choices,kk){
 const k=kk||PHONETIC_KEYS[c],M=PHONETIC_MARKS,shown=x=>x.plain?(shift?x.value.toUpperCase():x.value):"\u25CC"+x.value;
 b.classList.add("phonetic-key","five-script");b.dataset.key=c;
 // TL Baybayin
 b.append(cornerSpan("corner-left",k.baybayin));
 if(k.baybayin)choices.push({value:k.baybayin,label:k.baybayin,name:"Baybayin "+k.baybayinName,kind:"text"});
 // TR special character(s)
 const latin=(k.latin||[]).map(n=>M[n]),bm=k.mark?M[k.mark]:null,maya=mayaFor(k.maya);
 const right=cornerSpan("corner-right spanish-corner latin-corner special-corner","x");right.textContent="";right.classList.toggle("corner-empty",!latin.length);latin.forEach(x=>{const s=document.createElement("span");s.textContent=shown(x);right.append(s);});if(latin.length>1)right.classList.add("multi");right.title="Special: "+(latin.length?latin.map(x=>x.name+" "+x.cp).join(", "):"none");b.append(right);
 latin.forEach(x=>choices.push({value:x.plain?(shift?x.value.toUpperCase():x.value):x.value,label:shown(x),name:x.plain?x.name+" "+x.cp:x.name+" "+x.cp+" · adds to previous",kind:x.plain?"text":"mark"}));
 // BL Maya (image only, never typed). Clean build: no dashed stand-in outline, no "stand-in" label, no stand-in "?" on the key face (those notes stay in the hold panel / title). Red SOLID uncertain outline + "?" is kept (it is not dotted).
 const bl=cornerSpan("corner-bl maya-key-corner",""),mayaReady=maya&&maya.codepoint;
 if(mayaReady){bl.classList.remove("corner-empty");bl.append(mayaGlyphEl(maya.codepoint));if(maya.uncertain){bl.classList.add("uncertain");const f=document.createElement("span");f.className="maya-corner-flag";f.textContent="?";bl.append(f);}
 choices.push({kind:"maya",maya,value:String.fromCodePoint(parseInt(maya.codepoint.slice(2),16)),name:(k.standin?"Pedagogical stand-in (Pitts), not a historical reading · ":"")+"Maya "+maya.sound+" · "+maya.codepoint+" · PROVISIONAL code point, not in any Unicode release, may move · tap inserts it (RFONT 1.401)"+(maya.uncertain?" · uncertain":"")+(k.standin?" · stand-in":"")});}
 b.append(bl);
 // BR Egyptian uniliteral (real Unicode text; first sign shown, the rest are hold alternates)
 const E=egyFor(c),br=cornerSpan("corner-br egy-corner","");let egyText="none";
 if(E&&E.signs.length){br.classList.remove("corner-empty");br.dataset.conf=E.conf;br.append(egyGlyph(E.signs[0]));
 egyText=E.signs.map(s=>s.tr+" "+s.g+" "+s.u).join("; ")+(E.conf==="true"?"":" ("+E.conf+")");br.title="Egyptian: "+egyText;
 E.signs.forEach((s,i)=>choices.push({glyph:s,value:s.ch,label:s.ch,name:"Egyptian "+(i?"alt ":"")+s.tr+" · "+s.g+" · "+s.u+(E.conf==="true"?"":" · "+E.conf+" mapping"),kind:"egy"}));}
 b.append(br);
 // Baybayin mark → hold alternate (was the bottom-right corner)
 if(bm)choices.push({value:bm.value,label:shown(bm),name:"Baybayin "+bm.name+" "+bm.cp+(bm.plain?"":" · adds to previous"),kind:bm.plain?"text":"mark"});
 const mayaText=mayaReady?(k.standin?"pedagogical Maya stand-in "+maya.sound+" glyph ("+maya.codepoint+", PROVISIONAL, insertable from the hold panel, not a historical reading)":"provisional Maya "+maya.sound+" glyph ("+maya.codepoint+", PROVISIONAL, insertable from the hold panel"+(maya.uncertain?", uncertain match":"")+")"):k.maya?"Maya "+k.maya+" not yet found":"no Maya match";
 const summary=" · Baybayin "+(k.baybayin?k.baybayinName:"none")+" · "+mayaText+" · special "+(latin.length?latin.map(x=>x.name).join(", "):"none")+" · Egyptian "+egyText+(bm?" · hold for Baybayin "+bm.name:"");
 b.title=v+" "+k.sound+summary+". Tap types "+v+"; hold for the other scripts.";
 b.setAttribute("aria-label",v+": "+k.sound+summary.replace(/ · /g,"; "));
 }
 const emit=c=>{if(dead){c=accent(c,dead);dead="";hint.textContent="Accent applied; NFC text.";}insert(c);};
 // 1.1.2 provisional Maya syllables: images only. A tap opens a detail view and inserts NOTHING.
 function showMayaDetail(button,s){
 closeAlternates();const P=MAYA_PROVISIONAL;
 const panel=document.createElement("div");panel.className="alternate-panel maya-detail";panel.setAttribute("role","dialog");panel.setAttribute("aria-label","Provisional Maya syllable "+s.sound);alternatePanel=panel;
 const img=document.createElement("img");img.className="maya-detail-glyph";img.src=RBOARD_BASE+P.imageDir+s.codepoint+".png";img.alt="Provisional Maya glyph for "+s.sound+" ("+s.codepoint+")";img.draggable=false;
 const info=document.createElement("dl");info.className="maya-detail-info";
 [["Sound",s.sound],["Code point",s.codepoint+" (provisional, not typeable)"],["Thompson",s.thompson],["Pallan",s.pallan],["Proposal",(s.proposal||P.proposal)+" · glyph p."+s.glyphPage+(s.concordancePage?" · concordance p."+s.concordancePage:"")],["Confidence",s.confidence||"n/a"]].forEach(([k,v])=>{const dt=document.createElement("dt");dt.textContent=k;const dd=document.createElement("dd");dd.textContent=v;info.append(dt,dd);});
 const status=document.createElement("p");status.className="maya-detail-status";status.textContent="PROVISIONAL · "+(s.assignment||P.assignment)+". Not in any Unicode release, so nothing was inserted.";
 panel.append(img,info);
 if(s.uncertain){const f=document.createElement("p");f.className="maya-flag";f.textContent="⚠ uncertain match: "+s.note;panel.append(f);}
 panel.append(status);
 key(panel,"Close",()=>{closeAlternates();button.focus({preventScroll:true});});extra.append(panel);
 hint.textContent="Maya "+s.sound+" · "+s.codepoint+" · "+s.thompson+(s.uncertain?" · uncertain":"")+" · provisional image, nothing inserted.";
 }
 function mayaSyllableRow(){
 if(typeof MAYA_PROVISIONAL==="undefined")return;const P=MAYA_PROVISIONAL;
 const wrap=document.createElement("div");wrap.className="maya-syllables";wrap.setAttribute("role","group");wrap.setAttribute("aria-label","Provisional Maya syllables, images only, not typeable");
 const head=document.createElement("p");head.className="maya-syllables-head";
 const tag=document.createElement("span");tag.className="provisional-tag";tag.textContent="PROVISIONAL";
 head.append(tag," Maya syllables · "+P.block+" · "+P.assignment+" · images only, not typeable. Tap for details; nothing is inserted.");
 const grid=document.createElement("div");grid.className="maya-syllable-grid";
 P.syllables.forEach(s=>{
 if(!s.codepoint){const slot=document.createElement("div");slot.className="maya-syllable-key not-found";slot.dataset.sound=s.sound;slot.setAttribute("role","note");slot.setAttribute("aria-label","Maya "+s.sound+": not yet found");const e=document.createElement("span");e.className="maya-empty";e.textContent="—";const l=document.createElement("small");l.textContent=s.sound;const nf=document.createElement("b");nf.textContent="not yet found";l.append(nf);slot.append(e,l);grid.append(slot);return;}
 const b=document.createElement("button");b.type="button";b.className="maya-syllable-key"+(s.uncertain?" uncertain":"");b.dataset.sound=s.sound;
 const img=document.createElement("img");img.src=RBOARD_BASE+P.imageDir+s.codepoint+".png";img.alt="";img.draggable=false;
 const l=document.createElement("small");l.textContent=s.sound;const cp=document.createElement("b");cp.textContent=s.codepoint;l.append(cp);b.append(img,l);
 if(s.uncertain){const f=document.createElement("span");f.className="maya-flag";f.textContent="uncertain";b.append(f);}
 b.title="Provisional Maya "+s.sound+" · "+s.codepoint+" · "+s.thompson+(s.uncertain?" · uncertain match":"")+". Image only; tap for details, nothing is inserted.";
 b.setAttribute("aria-label","Provisional Maya syllable "+s.sound+", "+s.codepoint+", Thompson "+s.thompson+(s.uncertain?", uncertain match":"")+". Image only; shows details, inserts nothing.");
 b.addEventListener("click",()=>showMayaDetail(b,s));
 grid.append(b);});
 wrap.append(head,grid);extra.append(wrap);
 }
 function render(){keys.className=(layer==="English"||layer==="Spanish")?"qwerty-layout":"";gesture.reset();if(swiper){swiper.reset();swiper.clearCandidates();}closeAlternates();keys.replaceChildren();extra.replaceChildren();dead="";root.querySelector("#compose").hidden=layer!=="Baybayin";
 root.querySelectorAll("nav button").forEach(b=>b.setAttribute("aria-pressed",String(b.textContent===layer)));
 hint.textContent=layer==="Baybayin"?"Syllabic input, not English letter substitution. E/I and O/U share signs. Use NG for nga. Touch consonants insert inherent -a; physical input uses the syllable field.":layer==="Maya"?"All 20 standardized Mayan numerals · 0–19 · nonphonetic. Below: PROVISIONAL Maya syllables (U+15500 block, UTC #189) shown as images only. They are not in any Unicode release, so they are never typed; tap one for details. This is a launcher preview, not firmware.":layer==="Numerals"?"Mayan numerals 0–19 · nonphonetic palette, not an alphabet. Font coverage may vary.":layer==="English"&&typeof PHONETIC_KEYS!=="undefined"?"FIVE-SCRIPT phonetic keyboard: one key = one sound. Center: English letter (tap types it). Top-left: Baybayin letter. Top-right: special character (Latin mark/accent/symbol). Bottom-left: provisional Maya syllable image (never typed; red outline + ? = uncertain). Bottom-right: Egyptian uniliteral (Unicode text). Hold a key for every alternate, incl. the Baybayin virama/kudlit mark: marks attach to the previous character. Digits keep Mayan numerals.":"Upper-left: Baybayin syllabic legend. Upper-right: Spanish variants on letters; Mayan values on digits only. Blank means no direct equivalent, never a Maya alphabet. I/E and O/U share glyphs; NG is separate. Tap emits the base English key; switch layers for other scripts.";
 if(layer==="Maya"){MAPPING.mayanNumerals.forEach((e,i)=>key(keys,e.character,()=>insert(e.character),String(i)+" · "+e.codepoint));mayaSyllableRow();if(swiper)swiper.refresh();return;}
 if(layer==="Numerals"){MAPPING.mayanNumerals.forEach((e,i)=>key(keys,e.character,()=>insert(e.character),String(i)));if(swiper)swiper.refresh();return;}
 if(layer==="Baybayin"){
 Object.entries(MAPPING.bases).forEach(([k,v])=>{const b=key(keys,v,()=>insert(v),k+(["a","i","u"].includes(k)?"":"a"));b.dataset.swipeLetter=k;});
 key(extra,"Archaic ra",()=>insert("ᜟ"),"U+171F");
 [["i/e","ᜒ"],["u/o","ᜓ"],["virama","᜔"],["pamudpod","᜕"]].forEach(([label,c])=>key(extra,label,()=>{const a=out.selectionStart,previous=out.value.slice(0,a).slice(-1);if(!Object.values(MAPPING.bases).slice(3).includes(previous)){hint.textContent="Place the caret immediately after an unmarked consonant first.";return;}insert(c);}));
 MAPPING.punctuation.forEach(e=>key(extra,e.character,()=>insert(e.character),e.codepoint));if(swiper)swiper.refresh();return;}
 const chars="1234567890qwertyuiopasdfghjklzxcvbnm";
 const spanishVariants={a:'á',e:'é',i:'í',o:'ó',u:'ú ü',n:'ñ'};
 const rows=[10,10,9,7].map(n=>{const row=document.createElement("div");row.className="keyboard-row row-"+n;keys.append(row);return row;});
 [...chars].forEach((c,index)=>{let v=shift?c.toUpperCase():c;
 const row=rows[index<10?0:index<20?1:index<29?2:3];
 const b=key(row,"",()=>emit(v));b.className="corner-key";const choices=[];
 const base=document.createElement("span");base.className="english-base";base.textContent=v;
 if(/[a-z]/.test(c)&&layer==="English"&&typeof PHONETIC_KEYS!=="undefined"){b.dataset.swipeLetter=c;phoneticKey(b,c,v,choices);
 }else if(/[a-z]/.test(c)){
 b.dataset.swipeLetter=c;
 const d=dualLegend(c);
 if(d.glyph!=='—'){const legend=document.createElement("span");legend.className="corner-left";legend.textContent=d.glyph;b.append(legend);choices.push({value:d.glyph,name:"Baybayin "+d.sound});}
 if(spanishVariants[c]){const right=document.createElement("span");right.className="corner-right spanish-corner";right.textContent=shift?spanishVariants[c].toUpperCase():spanishVariants[c];right.title="Spanish variants · hold to choose";b.append(right);(shift?spanishVariants[c].toUpperCase():spanishVariants[c]).split(" ").forEach(value=>choices.push({value,name:"Spanish variant"}));}
 b.title="Baybayin: "+d.sound+". No Maya phonetic equivalent. Spanish variants, where shown, use palette/dead accents.";
 b.setAttribute("aria-label",v+": Baybayin "+d.sound+(spanishVariants[c]?"; Spanish variants "+spanishVariants[c]:"")+"; no Maya phonetic equivalent");
 }else{
 const right=document.createElement("span");right.className="corner-right mayan-corner";right.textContent=MAPPING.mayanNumerals[Number(c)].character;b.append(right);choices.push({value:right.textContent,name:"Mayan numeral "+c});
 b.title="English digit "+c+"; upper-right Mayan numeral "+c+" (nonphonetic). Touch emits English digit; Maya layer emits numeral.";
 b.setAttribute("aria-label",b.title);
 }
 b.append(base);alternatives(b,choices,v);
 });
 const ngCfg={sound:"/ŋ/ (ng)",baybayin:"\u1705",baybayinName:"NGA",maya:null,latin:[],mark:null};
 if(layer==="English"){
  // 5-script digraph keys: same four corners as the letter keys (NG: Baybayin nga, no Maya, no Egyptian).
  const dgKey=(id,cfg,lower)=>{const DG=lower.toUpperCase(),b=key(extra,"",()=>emit(shift?DG:lower)),choices=[];b.classList.add("corner-key","digraph-key");
   const base=document.createElement("span");base.className="english-base";base.textContent=shift?DG:lower;
   phoneticKey(b,id,DG,choices,cfg);b.append(base);
   choices.push({value:shift?DG:lower,label:shift?DG:lower,name:"type "+(shift?DG:lower),kind:"text"});
   alternatives(b,choices,shift?DG:lower);return b;};
  const ng=dgKey("ng",ngCfg,"ng");ng.dataset.swipeLetter="ng";ng.title="NG digraph · Baybayin nga (not n plus g) · no Maya /ŋ/ · no Egyptian /ŋ/";
  if(typeof PHONETIC_DIGRAPHS!=="undefined")["ch","tz"].forEach(dg=>{const d=PHONETIC_DIGRAPHS[dg];dgKey(dg,{sound:d.sound,baybayin:null,maya:d.maya,latin:[],mark:null,standin:false},dg);});
 }else{
 const ng=key(extra,"NG",()=>emit("ng"));ng.dataset.swipeLetter="ng";
 const ngTop=document.createElement("span");ngTop.className="phonetic-glyph";ngTop.textContent="ᜅ";ng.prepend(ngTop);ng.title="NG digraph · Baybayin nga (not n plus g)";alternatives(ng,[{value:"ᜅ",name:"Baybayin nga"}],"ng");
 }
 [...".,;:'\"!?/\\-_=+()[]{}@#$%&*<>`~^|"].forEach(c=>key(extra,c,()=>emit(c)));
 if(layer==="Spanish"){
 [..."ñÑáéíóúÁÉÍÓÚüÜ¿¡"].forEach(c=>key(extra,c,()=>emit(c)));
 [["Acute","\u0301"],["Tilde","\u0303"],["Diaeresis","\u0308"]].forEach(([l,m])=>key(extra,l,()=>{dead=m;hint.textContent=l+" armed: choose the next letter. Escape cancels.";}));}
 if(swiper)swiper.refresh();
 }
 
 const keysWrap=document.createElement("div");keysWrap.className="keys-wrap";
 keys.parentNode.insertBefore(keysWrap,keys);keysWrap.append(keys);
 const trail=document.createElementNS("http://www.w3.org/2000/svg","svg");trail.setAttribute("class","swipe-trail");trail.setAttribute("aria-hidden","true");
 const trailPath=document.createElementNS("http://www.w3.org/2000/svg","path");trail.append(trailPath);keysWrap.append(trail);
 const swipeBar=document.createElement("div");swipeBar.id="swipe-candidates";swipeBar.className="swipe-candidates";swipeBar.hidden=true;keysWrap.after(swipeBar);
 const applySwipe=c=>{
  const text=(c&&c.display||"")+" ";
  if(swipeRange&&out.selectionStart===swipeRange.end&&out.selectionEnd===swipeRange.end){
   out.setSelectionRange(swipeRange.start,swipeRange.end);
  }
  const start=out.selectionStart;
  insert(text);
  swipeRange={start,end:out.selectionStart};
 };
 if(typeof makeSwipeKeyboard==="function"){
  swiper=makeSwipeKeyboard({
   root,document:root.ownerDocument||(typeof document!=="undefined"?document:null),
   trail,bar:swipeBar,mapping:MAPPING,lexicon:typeof SWIPE_LEXICON!=="undefined"?SWIPE_LEXICON:null,
   getLayer:()=>layer,isShift:()=>shift,cancel:()=>root.querySelector("#cancel")?root.querySelector("#cancel").value:"virama",
   onWord:(top,cands)=>{applySwipe(top);hint.textContent="Swipe: "+cands.map(c=>c.display).join(" · ")+". Tap a candidate to swap.";},
   onChoose:c=>applySwipe(c),
   onTapFallback:letter=>{
    const base=letter==="ng"?(shift&&layer==="English"?"NG":"ng"):(shift&&letter.length===1&&layer==="English"?letter.toUpperCase():letter);
    emit(base);
   }
  });
 }

 ["English","Baybayin","Spanish","Maya","Numerals"].forEach(l=>key(root.querySelector("nav"),l,()=>{layer=l;render();}));
 root.querySelector("#insert").onclick=()=>{try{insert(syllable(root.querySelector("#syllable").value,root.querySelector("#cancel").value));root.querySelector("#syllable").value="";}catch(e){hint.textContent=e.message;}};
 root.querySelector("#syllable").onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();root.querySelector("#insert").click();}};
 out.addEventListener("keydown",e=>{if(e.key==="Escape"){dead="";hint.textContent="Accent canceled.";}else if(dead&&e.key.length===1&&!e.ctrlKey&&!e.metaKey&&!e.altKey){e.preventDefault();emit(e.key);}});
 root.querySelector("#use-draft").onclick=()=>{if(host)host.transfer(out.value);else hint.textContent="Open mobile.html or demo.html to transfer a draft to the command bar.";};
 root.querySelector("#space").onclick=()=>insert(" ");
 root.querySelector("#back").onclick=()=>{let a=out.selectionStart,b=out.selectionEnd;if(a===b&&a>0){const before=[...out.value.slice(0,a)];a-=before.at(-1).length;}out.setSelectionRange(a,b);insert("");if(host&&typeof host.backspace==="function")host.backspace();};
 root.querySelector("#shift").onclick=e=>{shift=!shift;e.currentTarget.setAttribute("aria-pressed",String(shift));render();};
 root.querySelector("#download").onclick=()=>{const url=URL.createObjectURL(new Blob([out.value],{type:"text/plain;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download="crypto-keyboard-draft.txt";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
root.querySelector("#share-image").onclick=()=>{const text=out.value;if(!text){hint.textContent="Compose something first.";return;}hint.textContent="Rendering image…";Promise.resolve(shareDraftImage(text)).then(result=>{hint.textContent=result.method==="share"?"Shared image.":result.method==="share-abort"?"Share canceled. The draft is unchanged.":"Saved image."}).catch(err=>{hint.textContent=err&&err.message?err.message:"Could not create image.";});};
 root.addEventListener("keydown",e=>{if(e.key==="Escape"&&alternatePanel){e.preventDefault();e.stopImmediatePropagation();closeAlternates();out.focus({preventScroll:true});return;}if(e.key==="Escape"&&host){e.preventDefault();e.stopImmediatePropagation();host.close();return;}},true);
 render();
}

if(typeof document!=="undefined"&&document.querySelector("#output"))initializeRboard(document);
