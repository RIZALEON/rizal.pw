"use strict";
// RBOARD 1.1.2-updated (DRAFT, working copy) · PROVISIONAL Maya syllable row. IMAGES ONLY.
// Code points below are plain ASCII labels ("U+15500"), never characters. The U+15500 block was only
// provisionally assigned (UTC #189, 2026-10-27, action 189-C51) and is in no Unicode release, so RBOARD must never emit it.
// Glyph crops: L2/26-145R4 v1.81 (2026-10-27) chart tables, recoloured only (same recipe as the R3 crops; the 15 existing
// signs are unchanged in R4: same code points, same Pallan/Thompson/concordance rows, same glyph shapes).
// "e" is the one exception: it is a Classic sign that is NOT in the codical proposal. Its image is cropped from
// L2/26-146 = WG2 N5367 v0.61 (2026-06-19) "Maya Hieroglyphs Extended-A" (block U+15720.., NOT provisionally assigned yet).
// Sound values: Boot 2009 Table 1 (T-numbers) + Vail L2/23-020 syllabary + Looper/Macri/Polyukhovych/Vail 2022 (Glyph Dwellers R71) code->Thompson list.
// glyphPage/concordancePage = printed page numbers of R4 ("Page N of 157"); "pages" for e = printed page of N5367.
const MAYA_PROVISIONAL=Object.freeze({
 block:"U+15500–U+156EF",
 assignment:"UTC #189 provisional, 2026-10-27",
 proposal:"L2/26-145R4 v1.81",
 soundSource:"Boot 2009 Table 1; Vail L2/23-020; Looper et al. 2022 (R71)",
 imageDir:"assets/maya-glyphs/",
 syllables:Object.freeze([
  {sound:"a",codepoint:"U+15575",pallan:"G2",thompson:"T0229v",glyphPage:43,concordancePage:93,confidence:"medium",uncertain:true,note:"Boot a = T229; Vail a = AL2 (this sign's Macri-Looper code). Variant form (T229v); Looper 2022 column itself is 'AK2a?'. Alt: U+1562A (T238, BP3)."},
  {sound:"e",codepoint:"U+15728",pallan:null,thompson:"T0542a",code:"AA7",glyphPage:4,concordancePage:null,confidence:"high on sign, provisional on code point",uncertain:true,proposal:"L2/26-146 (WG2 N5367) v0.61 2026-06-19",assignment:"NOT assigned: Maya Hieroglyphs Extended-A draft, U+15720.., not in UTC #189 action",note:"Classic sign AA7 = T542a = e (Boot, Vail, R71). Not in the codical proposal; code point is only a draft Extended-A position and may change."},
  {sound:"i",codepoint:"U+15550",pallan:"E25",thompson:"T0679",glyphPage:41,concordancePage:87,confidence:"high"},
  {sound:"o",codepoint:"U+1562E",pallan:"M29",thompson:"T0099?",glyphPage:52,concordancePage:125,confidence:"high",note:"T99 is Boot's o; this sign is BT1 in M&L/M&V and BT1s (syllabic) in Looper 2022; Vail o = BT1v2-4. Only the proposal's Thompson '?' remained."},
  {sound:"u",codepoint:"U+15500",pallan:"A1",thompson:"T0001",glyphPage:37,concordancePage:74,confidence:"high"},
  {sound:"ba",codepoint:"U+155FC",pallan:"L6",thompson:"T0791b / T0757",glyphPage:50,concordancePage:116,confidence:"high",note:"Boot ba = T757; R71 T757 = T791b = AP9; Vail b'a = AP9v1; this sign is AP9 in M&V. Alt: U+1566B (XE1s, T558)."},
  {sound:"cha",codepoint:"U+15593",pallan:"H1",thompson:"T0668",glyphPage:44,concordancePage:98,confidence:"high"},
  {sound:"ha",codepoint:null,confidence:"none",note:"Still no atomic ha in R4 or Ext-A v0.61. Vail ha = SC3v1 is in neither. Boot ha is the COMPOUND T60.1042 (Boot 2009 n.120), not a single sign: U+156D4 (T29, T0060, 1B5) is T60, which Boot also uses alone as hi; U+155EB (K8, T1042b, PE7/SD1) is the other half; U+155EA (K7, PE7) is a related head. Using either half alone is LOW confidence. Not filled."},
  {sound:"ja",codepoint:"U+1553B",pallan:"E1",thompson:"T0181",glyphPage:40,concordancePage:84,confidence:"high"},
  {sound:"ka",codepoint:"U+15504",pallan:"A5",thompson:"T0025",glyphPage:37,concordancePage:74,confidence:"high",note:"Standard fish-fin ka (Boot T25; Vail AA1v1-v3; Looper 2022 AA1s). Confirmed, not replaced. Alts (not used on the key): U+1564A (O1, T0738b, Looper AA1a = logographic CHAY/KAY 'fish', same family); U+15727 (Ext-A draft AA2, Vail ka?, unassigned). Boot also lists T27, which is in neither R4 nor Ext-A v0.61."},
  {sound:"la",codepoint:"U+15509",pallan:"A10",thompson:"T0140",glyphPage:37,concordancePage:75,confidence:"high"},
  {sound:"ma",codepoint:"U+1550A",pallan:"A11",thompson:"T0074e",glyphPage:37,concordancePage:75,confidence:"high"},
  {sound:"na",codepoint:"U+15501",pallan:"A2",thompson:"T023",glyphPage:37,concordancePage:74,confidence:"high"},
  {sound:"pa",codepoint:"U+155BF",pallan:"I19",thompson:"T1023v",glyphPage:47,concordancePage:106,confidence:"medium",note:"Boot pa = T1023; this sign is XD1 in M&V (Vail pa = XD1v1); Looper 2022 recoded T1023 as PN1. Head variant. Alt: U+156CE (T602, XD1 in all columns)."},
  {sound:"sa",codepoint:"U+1566F",pallan:"P19",thompson:"T0283",glyphPage:56,concordancePage:135,confidence:"high",note:"Looper 2022 XV4 = T283 and T630; Boot sa = T630; Vail sa = XV4v1. Alt: U+155BA (PM1, T1004a; Vail sa = PM1v1)."},
  {sound:"ta",codepoint:"U+15568",pallan:"F21",thompson:"T0563a",glyphPage:42,concordancePage:91,confidence:"high",note:"Standard torch ta (Boot T563; Vail XV1 is this sign's M&L/M&V/Looper code). Confirmed, not replaced. Alts (not used on the key): U+15698 (S2, T0096, 1B1; Boot T96/T103/T113; Vail ta 1B1v2-3); U+15699 (S3, T0051, 3M3; Boot T51/T53; Vail ta 3M3v1); U+1556A/U+1556B (T0563b variants); U+15551 (E26, T0552, XQBs) and U+15552 (E27, T565c, YM2) are also Vail ta but are polyvalent with the AT locative logogram. Vail SCGv1 is not in R4. t'a is not in Boot or Vail (only t'u, as a compound); the t key stays ta, not t'."},
  {sound:"tza",codepoint:"U+15671",pallan:"P21",thompson:"T0674",glyphPage:56,concordancePage:136,confidence:"low",uncertain:true,note:"Vail tza = ZZAv1 and Looper 2022 lists ZZA = T674, but this proposal labels T674 as ZZ8 / ZZG, and Boot's tza is T699 (= ZZD, not in the proposal). Variant: U+15670 (T674v). Verify with an epigrapher."},
  {sound:"wa",codepoint:"U+1565E",pallan:"P1",thompson:"T0130",glyphPage:55,concordancePage:133,confidence:"high"},
  {sound:"xa",codepoint:"U+1551E",pallan:"B24",thompson:"T0114",glyphPage:38,concordancePage:79,confidence:"high"},
  {sound:"ya",codepoint:"U+15508",pallan:"A9",thompson:"T0047 (Looper: T126)",glyphPage:37,concordancePage:75,confidence:"high",note:"Boot ya = T126; R71 T126 = 32A, which is this sign's Looper 2022 code; Vail ya = 32Mv1 = its M&L/M&V code; Extended-A Appendix A lists A9 = T0126. Alt: U+155E9 (SCJ, T1049; Vail ya = SCJv1)."}
 ].map(Object.freeze))
});
if(typeof module!=="undefined")module.exports={MAYA_PROVISIONAL};

// t60u: RFONT 1.4.1 text glyphs for the Maya corner. PROVISIONAL code points (UTC #189 189-C51, L2/26-145R4; U+15728 = Ext-A draft N5367). s/dx/dy/w fit each sign into a 1x1 box of --maya-h (same method as the Egyptian corner).
const MAYA_FIT=Object.freeze({"U+15500": {"s": 1.3908, "dx": -0.0, "dy": -0.0045, "w": 0.5382}, "U+15501": {"s": 1.3562, "dx": -0.0003, "dy": -0.234, "w": 1.0}, "U+15504": {"s": 1.3928, "dx": -0.0002, "dy": -0.005, "w": 0.4563}, "U+15508": {"s": 1.3562, "dx": -0.0, "dy": 0.0035, "w": 0.358}, "U+15509": {"s": 1.3072, "dx": -0.0, "dy": -0.288, "w": 1.0}, "U+1550A": {"s": 1.3889, "dx": 0.0, "dy": -0.004, "w": 0.5321}, "U+1551E": {"s": 1.3547, "dx": -0.0001, "dy": -0.2342, "w": 1.0}, "U+1553B": {"s": 1.3514, "dx": -0.0003, "dy": 0.005, "w": 0.4582}, "U+15550": {"s": 1.3514, "dx": -0.0, "dy": 0.005, "w": 0.7541}, "U+15568": {"s": 1.3532, "dx": -0.0, "dy": -0.115, "w": 1.0}, "U+15575": {"s": 1.3889, "dx": -0.0001, "dy": -0.005, "w": 0.5281}, "U+15593": {"s": 1.3459, "dx": -0.0, "dy": 0.0035, "w": 0.996}, "U+155BF": {"s": 1.097, "dx": 0.0001, "dy": -0.0037, "w": 1.0}, "U+155FC": {"s": 1.3643, "dx": -0.0, "dy": -0.061, "w": 1.0}, "U+1562E": {"s": 1.3908, "dx": -0.0, "dy": -0.0045, "w": 0.5396}, "U+1565E": {"s": 1.3908, "dx": -0.0, "dy": -0.0045, "w": 0.5369}, "U+1566F": {"s": 0.9268, "dx": -0.0, "dy": -0.0045, "w": 1.0}, "U+15671": {"s": 1.3928, "dx": -0.0, "dy": -0.004, "w": 0.7799}, "U+15728": {"s": 1.046, "dx": -0.0, "dy": 0.007, "w": 1.0}});
