const RSTAMP_CORE = (() => {
  "use strict";
  const VERSION = "0.1.0";
  const SCHEMA = "rstamp/1";
  const GENESIS = "GENESIS";

  // Pure-JS SHA-256 (UTF-8), so stamps hash identically offline, online,
  // in a browser, in WKWebView, and under Node tests. No network, no deps.
  function sha256hex(input) {
    const K = [
      0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
      0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
      0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
      0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
      0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
      0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
      0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
      0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
    ];
    const bytes = new TextEncoder().encode(String(input));
    const bitLen = bytes.length * 8;
    const withPad = [];
    for (const b of bytes) withPad.push(b);
    withPad.push(0x80);
    while ((withPad.length % 64) !== 56) withPad.push(0);
    // 64-bit big-endian bit length (high word zero for our sizes)
    withPad.push(0,0,0,0, (bitLen >>> 24) & 255, (bitLen >>> 16) & 255, (bitLen >>> 8) & 255, bitLen & 255);
    let h0=0x6a09e667,h1=0xbb67ae85,h2=0x3c6ef372,h3=0xa54ff53a,h4=0x510e527f,h5=0x9b05688c,h6=0x1f83d9ab,h7=0x5be0cd19;
    const rotr = (x,n) => (x >>> n) | (x << (32 - n));
    for (let off = 0; off < withPad.length; off += 64) {
      const w = new Array(64);
      for (let i = 0; i < 16; i++) {
        w[i] = (withPad[off+i*4] << 24) | (withPad[off+i*4+1] << 16) | (withPad[off+i*4+2] << 8) | withPad[off+i*4+3];
      }
      for (let i = 16; i < 64; i++) {
        const s0 = rotr(w[i-15],7) ^ rotr(w[i-15],18) ^ (w[i-15] >>> 3);
        const s1 = rotr(w[i-2],17) ^ rotr(w[i-2],19) ^ (w[i-2] >>> 10);
        w[i] = (w[i-16] + s0 + w[i-7] + s1) | 0;
      }
      let a=h0,b=h1,c=h2,d=h3,e=h4,f=h5,g=h6,h=h7;
      for (let i = 0; i < 64; i++) {
        const S1 = rotr(e,6) ^ rotr(e,11) ^ rotr(e,25);
        const ch = (e & f) ^ (~e & g);
        const t1 = (h + S1 + ch + K[i] + w[i]) | 0;
        const S0 = rotr(a,2) ^ rotr(a,13) ^ rotr(a,22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const t2 = (S0 + maj) | 0;
        h=g; g=f; f=e; e=(d+t1)|0; d=c; c=b; b=a; a=(t1+t2)|0;
      }
      h0=(h0+a)|0; h1=(h1+b)|0; h2=(h2+c)|0; h3=(h3+d)|0; h4=(h4+e)|0; h5=(h5+f)|0; h6=(h6+g)|0; h7=(h7+h)|0;
    }
    return [h0,h1,h2,h3,h4,h5,h6,h7].map(x => (x >>> 0).toString(16).padStart(8,"0")).join("");
  }

  function pad(n, w) { return String(n).padStart(w || 2, "0"); }
  function localIso(date) {
    const offMin = -date.getTimezoneOffset();
    const sign = offMin >= 0 ? "+" : "-";
    const abs = Math.abs(offMin);
    return date.getFullYear() + "-" + pad(date.getMonth()+1) + "-" + pad(date.getDate()) +
      "T" + pad(date.getHours()) + ":" + pad(date.getMinutes()) + ":" + pad(date.getSeconds()) +
      "." + pad(date.getMilliseconds(), 3) + sign + pad(Math.floor(abs/60)) + ":" + pad(abs%60);
  }
  function tzName(date, provided) {
    if (provided) return provided;
    try { return Intl.DateTimeFormat().resolvedOptions().timeZone || "local"; }
    catch (e) { return "local"; }
  }
  function round(v, dp) {
    if (v === null || v === undefined || Number.isNaN(Number(v))) return null;
    const f = Math.pow(10, dp);
    return Math.round(Number(v) * f) / f;
  }
  function normalizeGeo(geo) {
    if (!geo) return null;
    const lat = round(geo.lat !== undefined ? geo.lat : geo.latitude, 6);
    const lon = round(geo.lon !== undefined ? geo.lon : geo.longitude, 6);
    if (lat === null || lon === null) return null;
    return {
      lat: lat, lon: lon,
      alt: round(geo.alt !== undefined ? geo.alt : geo.altitude, 1),
      acc: round(geo.acc !== undefined ? geo.acc : geo.accuracy, 1),
      heading: round(geo.heading, 1),
      speed: round(geo.speed, 2),
      source: geo.source || "gps"
    };
  }
  function canonical(s) {
    const g = s.geo || {};
    const lines = [
      "schema=" + s.schema,
      "created_utc=" + s.created_utc,
      "local=" + s.local,
      "tz=" + s.tz,
      "epoch_ms=" + s.epoch_ms,
      "seq=" + s.seq,
      "online=" + (s.online === null ? "unknown" : String(s.online)),
      "label=" + (s.label || ""),
      "prev=" + s.prev,
      "geo_lat=" + (g.lat === undefined || g.lat === null ? "" : g.lat),
      "geo_lon=" + (g.lon === undefined || g.lon === null ? "" : g.lon),
      "geo_alt=" + (g.alt === undefined || g.alt === null ? "" : g.alt),
      "geo_acc=" + (g.acc === undefined || g.acc === null ? "" : g.acc),
      "geo_heading=" + (g.heading === undefined || g.heading === null ? "" : g.heading),
      "geo_speed=" + (g.speed === undefined || g.speed === null ? "" : g.speed),
      "geo_source=" + (g.source || "")
    ];
    return lines.join("\n");
  }
  function createStamp(opts) {
    opts = opts || {};
    const now = opts.now instanceof Date ? opts.now : new Date(opts.now || Date.now());
    const stamp = {
      schema: SCHEMA,
      created_utc: now.toISOString(),
      local: localIso(now),
      tz: tzName(now, opts.tz),
      epoch_ms: now.getTime(),
      seq: Number.isInteger(opts.seq) ? opts.seq : 0,
      online: (opts.online === undefined ? null : !!opts.online),
      label: opts.label ? String(opts.label).slice(0, 80) : "",
      prev: opts.prev || GENESIS,
      geo: normalizeGeo(opts.geo)
    };
    stamp.hash = sha256hex(canonical(stamp));
    stamp.id = "RSTAMP-" + stamp.hash.slice(0, 12).toUpperCase();
    return stamp;
  }
  function verifyStamp(stamp) {
    if (!stamp || stamp.schema !== SCHEMA || !stamp.hash) return false;
    const h = sha256hex(canonical(stamp));
    return h === stamp.hash && stamp.id === "RSTAMP-" + h.slice(0, 12).toUpperCase();
  }
  function appendStamp(chain, opts) {
    const list = Array.isArray(chain) ? chain.slice() : [];
    const prev = list.length ? list[list.length - 1].hash : GENESIS;
    const stamp = createStamp(Object.assign({}, opts, { prev: prev, seq: list.length }));
    list.push(stamp);
    return { chain: list, stamp: stamp };
  }
  function verifyChain(chain) {
    if (!Array.isArray(chain)) return { ok: false, bad: -1, reason: "not a chain" };
    for (let i = 0; i < chain.length; i++) {
      if (!verifyStamp(chain[i])) return { ok: false, bad: i, reason: "hash mismatch" };
      const wantPrev = i === 0 ? GENESIS : chain[i - 1].hash;
      if (chain[i].prev !== wantPrev) return { ok: false, bad: i, reason: "prev link broken" };
      if (chain[i].seq !== i) return { ok: false, bad: i, reason: "seq mismatch" };
    }
    return { ok: true, bad: -1, reason: "chain verified", count: chain.length };
  }
  function gpsStamps(stamp) {
    const d = new Date(stamp.epoch_ms);
    return {
      GPSDateStamp: d.getUTCFullYear() + ":" + pad(d.getUTCMonth()+1) + ":" + pad(d.getUTCDate()),
      GPSTimeStamp: pad(d.getUTCHours()) + ":" + pad(d.getUTCMinutes()) + ":" + pad(d.getUTCSeconds()) + "Z"
    };
  }
  function formatStamp(stamp) {
    const g = gpsStamps(stamp);
    const geo = stamp.geo
      ? stamp.geo.lat + "," + stamp.geo.lon + (stamp.geo.alt !== null ? " alt " + stamp.geo.alt + "m" : "") +
        (stamp.geo.acc !== null ? " ±" + stamp.geo.acc + "m" : "") + " (" + stamp.geo.source + ")"
      : "none";
    return [
      stamp.id,
      "UTC " + stamp.created_utc,
      "LOCAL " + stamp.local + " " + stamp.tz,
      "GPSDateStamp " + g.GPSDateStamp + " GPSTimeStamp " + g.GPSTimeStamp,
      "GEO " + geo,
      "SEQ " + stamp.seq + " ONLINE " + (stamp.online === null ? "unknown" : stamp.online),
      "PREV " + stamp.prev,
      "SHA256 " + stamp.hash
    ].join("\n");
  }
  function command(text, ctx) {
    ctx = ctx || {};
    const t = String(text || "").trim().toLowerCase();
    const chain = ctx.chain || [];
    if (!t || t === "help") return "RSTAMP " + VERSION + " · stamp | stamp geo | list | verify | export | help";
    if (t === "stamp") {
      const r = appendStamp(chain, { now: ctx.now, online: ctx.online, label: ctx.label });
      if (ctx.onChain) ctx.onChain(r.chain);
      return formatStamp(r.stamp);
    }
    if (t === "stamp geo") return "GEO-REQUESTED";
    if (t === "list") return chain.length ? chain.map(s => s.id + " " + s.created_utc).join("\n") : "no stamps yet";
    if (t === "verify") {
      const v = verifyChain(chain);
      return v.ok ? "RSTAMP chain verified · " + v.count + " stamp(s)" : "RSTAMP chain FAILED at " + v.bad + " · " + v.reason;
    }
    if (t === "export") return JSON.stringify({ schema: "rstamp-chain/1", version: VERSION, stamps: chain }, null, 2);
    return "unknown RSTAMP command · try help";
  }
  function seat(globalObj) {
    const api = {
      version: VERSION, schema: SCHEMA,
      sha256hex: sha256hex, createStamp: createStamp, verifyStamp: verifyStamp,
      appendStamp: appendStamp, verifyChain: verifyChain, formatStamp: formatStamp,
      gpsStamps: gpsStamps, normalizeGeo: normalizeGeo, command: command
    };
    if (globalObj) {
      globalObj.RSTAMP = api;
      if (globalObj.RENJIN && typeof globalObj.RENJIN === "object") {
        globalObj.RENJIN.rstamp = api;
        api.seatedInRenjin = true;
      }
    }
    return api;
  }
  return {
    version: VERSION, schema: SCHEMA, GENESIS: GENESIS,
    sha256hex: sha256hex, createStamp: createStamp, verifyStamp: verifyStamp,
    appendStamp: appendStamp, verifyChain: verifyChain, formatStamp: formatStamp,
    gpsStamps: gpsStamps, normalizeGeo: normalizeGeo, command: command, seat: seat
  };
})();
