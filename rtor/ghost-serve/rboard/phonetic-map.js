"use strict";
// RBOARD 1.1.2-updated (DRAFT, working copy) BASIC phonetic keyboard: one key = one sound.
// Draft changes vs 1.1.2: e/s/y keys now resolve to U+15728 / U+1566F / U+15508 via maya-provisional.js; h stays empty (no ha sign in R4);
// new TZ digraph key (tza, low confidence, U+15671). k already maps to ka = U+15504 (confirmed). t already maps to ta = U+15568 (confirmed). q maps to ka = U+15504 (true /k/, same as k and c). Flagged Pitts stand-ins (standin:true, visible “stand-in” + “?” flag): d→ta, f→pa, g→ka, r→la, v→wa, z→tza. h and NG stay empty (no atomic ha; no /ŋ/).
// baybayin/maya columns are transcribed from the phonetic chart (/workspace/phonetic-chart/index.html and
// /workspace/phonetic-chart-proposed/index.html + MATCHES.md); maya-syllables-test.cjs re-parses the chart and fails on any drift.
// maya = a sound in MAYA_PROVISIONAL (maya-provisional.js). It is an IMAGE ONLY and is never inserted as text.
// latin = Spanish/Latin marks: combining diacritics attach to the PREVIOUS character (NFC); plain ñ ¿ ¡ insert.
// mark = Baybayin/Alibata mark: kudlit/virama/pamudpod attach to the previous character; U+1735/U+1736 punctuation inserts.
// Layout: top-left Baybayin letter · top-right Latin mark(s) · bottom-left Maya image · bottom-right Baybayin mark.
const PHONETIC_MARKS=Object.freeze({
 acute:{value:"\u0301",name:"acute accent",cp:"U+0301"},grave:{value:"\u0300",name:"grave accent",cp:"U+0300"},
 circumflex:{value:"\u0302",name:"circumflex",cp:"U+0302"},tilde:{value:"\u0303",name:"tilde",cp:"U+0303"},
 macron:{value:"\u0304",name:"macron",cp:"U+0304"},breve:{value:"\u0306",name:"breve",cp:"U+0306"},
 dotAbove:{value:"\u0307",name:"dot above",cp:"U+0307"},diaeresis:{value:"\u0308",name:"diaeresis",cp:"U+0308"},
 ringAbove:{value:"\u030A",name:"ring above",cp:"U+030A"},doubleAcute:{value:"\u030B",name:"double acute",cp:"U+030B"},
 caron:{value:"\u030C",name:"caron (háček)",cp:"U+030C"},commaAbove:{value:"\u0313",name:"comma above",cp:"U+0313"},
 dotBelow:{value:"\u0323",name:"dot below",cp:"U+0323"},ringBelow:{value:"\u0325",name:"ring below",cp:"U+0325"},
 commaBelow:{value:"\u0326",name:"comma below",cp:"U+0326"},cedilla:{value:"\u0327",name:"cedilla",cp:"U+0327"},
 tildeBelow:{value:"\u0330",name:"tilde below",cp:"U+0330"},macronBelow:{value:"\u0331",name:"macron below",cp:"U+0331"},
 xAbove:{value:"\u033D",name:"x above",cp:"U+033D"},
 enye:{value:"\u00F1",name:"Spanish ñ",cp:"U+00F1",plain:true},invQuestion:{value:"\u00BF",name:"inverted question mark",cp:"U+00BF",plain:true},
 invExclamation:{value:"\u00A1",name:"inverted exclamation mark",cp:"U+00A1",plain:true},
 kudlitI:{value:"\u1712",name:"kudlit i/e (vowel sign I)",cp:"U+1712"},kudlitU:{value:"\u1713",name:"kudlit u/o (vowel sign U)",cp:"U+1713"},
 virama:{value:"\u1714",name:"virama (cancels vowel)",cp:"U+1714"},pamudpod:{value:"\u1715",name:"pamudpod (cancels vowel)",cp:"U+1715"},
 single:{value:"\u1735",name:"Philippine single punctuation",cp:"U+1735",plain:true},double:{value:"\u1736",name:"Philippine double punctuation",cp:"U+1736",plain:true}
});
// Baybayin marks: e/i kudlit-i, o/u kudlit-u, a single punctuation; Baybayin consonants virama, except bottom-row c b n m pamudpod;
// letters with no Baybayin sound (f j q v x z) alternate single/double punctuation.
const PHONETIC_KEYS=Object.freeze({
 a:{sound:"/a/ as in father",baybayin:"\u1700",baybayinName:"A",maya:"a",latin:["acute"],mark:"single"},
 b:{sound:"/b/",baybayin:"\u170A",baybayinName:"BA",maya:"ba",latin:["breve"],mark:"pamudpod"},
 c:{sound:"/k/ (hard c)",baybayin:"\u1703",baybayinName:"KA (via K)",maya:"ka",latin:["cedilla"],mark:"pamudpod"},
 // Maya has no /d/. Flagged pedagogical stand-in (FAMSI Pitts: D → T), not a historical da reading.
 d:{sound:"/d/",baybayin:"\u1707",baybayinName:"DA",maya:"ta",standin:true,latin:["dotBelow"],mark:"virama"},
 e:{sound:"/e/ as in bet",baybayin:"\u1701",baybayinName:"E/I (shared)",maya:"e",latin:["acute","grave"],mark:"kudlitI"},
 // Maya has no /f/. Flagged pedagogical stand-in (FAMSI Pitts: F → P), not a historical fa reading.
 f:{sound:"/f/",baybayin:null,maya:"pa",standin:true,latin:["doubleAcute"],mark:"single"},
 // Maya has no /g/. Flagged pedagogical stand-in (FAMSI Pitts: hard G → K), not a historical ga reading.
 g:{sound:"/g/ as in go",baybayin:"\u1704",baybayinName:"GA",maya:"ka",standin:true,latin:["grave"],mark:"virama"},
 h:{sound:"/h/",baybayin:"\u1711",baybayinName:"HA",maya:"ha",latin:["caron"],mark:"virama"},
 i:{sound:"/i/ as in machine",baybayin:"\u1701",baybayinName:"E/I (shared)",maya:"i",latin:["acute","invExclamation"],mark:"kudlitI"},
 j:{sound:"/x/ (Spanish j)",baybayin:null,maya:"ja",latin:["caron"],mark:"double"},
 k:{sound:"/k/",baybayin:"\u1703",baybayinName:"KA",maya:"ka",latin:["commaAbove"],mark:"virama"},
 l:{sound:"/l/",baybayin:"\u170E",baybayinName:"LA",maya:"la",latin:["macronBelow"],mark:"virama"},
 m:{sound:"/m/",baybayin:"\u170B",baybayinName:"MA",maya:"ma",latin:["macron"],mark:"pamudpod"},
 n:{sound:"/n/",baybayin:"\u1708",baybayinName:"NA",maya:"na",latin:["enye","tilde"],mark:"pamudpod"},
 o:{sound:"/o/ as in go",baybayin:"\u1702",baybayinName:"O/U (shared)",maya:"o",latin:["acute","circumflex"],mark:"kudlitU"},
 p:{sound:"/p/",baybayin:"\u1709",baybayinName:"PA",maya:"pa",latin:["circumflex"],mark:"virama"},
 // q is already defined as /k/ (same sound as k and hard c), so Maya ka is a TRUE reading, not a stand-in.
 // If the letter is taken as the English qu /kw/ cluster, Pitts instead spells ku+wa (no single sign).
 q:{sound:"/k/ (qu)",baybayin:null,maya:"ka",latin:["invQuestion"],mark:"double"},
 // Maya has no /r/. Flagged pedagogical stand-in (FAMSI Pitts: R → L / Maria → ma-li-a), not a historical ra reading.
 r:{sound:"/ɾ/",baybayin:"\u170D",baybayinName:"RA",maya:"la",standin:true,latin:["ringAbove"],mark:"virama"},
 s:{sound:"/s/",baybayin:"\u1710",baybayinName:"SA",maya:"sa",latin:["commaBelow"],mark:"virama"},
 t:{sound:"/t/",baybayin:"\u1706",baybayinName:"TA",maya:"ta",latin:["tilde"],mark:"virama"},
 u:{sound:"/u/ as in rule",baybayin:"\u1702",baybayinName:"O/U (shared)",maya:"u",latin:["acute","diaeresis"],mark:"kudlitU"},
 // Maya has no /v/. Flagged pedagogical stand-in (FAMSI Pitts: V → W), not a historical va reading. Alt (not used): ba.
 v:{sound:"/v/",baybayin:null,maya:"wa",standin:true,latin:["tildeBelow"],mark:"single"},
 w:{sound:"/w/",baybayin:"\u170F",baybayinName:"WA",maya:"wa",latin:["ringBelow"],mark:"virama"},
 x:{sound:"/ʃ/ (sh)",baybayin:null,maya:"xa",latin:["xAbove"],mark:"double"},
 y:{sound:"/j/ as in yes",baybayin:"\u170C",baybayinName:"YA",maya:"ya",latin:["diaeresis"],mark:"virama"},
 z:{sound:"/z/",baybayin:null,maya:"tza",standin:true,latin:["dotAbove"],mark:"single"}  // Maya has no /z/. Flagged stand-in (Pitts Z → TZ). Alt (not used): sa.
});
// Digraph keys from the chart (extras row). TZ has no Baybayin letter; its Maya glyph (tza = U+15671) is a LOW-confidence match (see maya-provisional.js).
const PHONETIC_DIGRAPHS=Object.freeze({ch:{sound:"/tʃ/ as in church",baybayin:null,maya:"cha"},tz:{sound:"/ts/ as in tza",baybayin:null,maya:"tza"}});
if(typeof module!=="undefined")module.exports={PHONETIC_KEYS,PHONETIC_MARKS,PHONETIC_DIGRAPHS};
