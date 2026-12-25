"use strict";
(() => {
  // Opt-in look layer (ThundR Design Standard 1.0.0). Active only when the host loads ime.html#thundr.
  // web-thundr working-copy variant: always apply the ThundR look. The stock plum/gold board is ../web/.
  const host = document.querySelector("#rboard");
  const root = host && host.shadowRoot;
  if (!root) return;
  const addLink = (href) => {
    const l = document.createElement("link");
    l.rel = "stylesheet";
    l.href = href;
    root.append(l);
  };
  addLink("themes/thundr/ime-thundr-fonts.css");
  addLink("themes/thundr/ime-thundr.css");
  if (!root.querySelector(".rb-top")) {
    const top = document.createElement("div");
    top.className = "rb-top";
    top.innerHTML = '<span class="pr">R:\\&gt;</span><span class="cur"></span><span class="sp"></span>';
    const main = root.querySelector("main") || root;
    main.insertBefore(top, main.firstChild);
  }
  root.querySelectorAll(".tools button").forEach((b) => {
    if ((b.textContent || "").trim() === "Return") b.classList.add("rboard-return");
  });
})();
