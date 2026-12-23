// Obálky knih. Kniha bez obrázku (nebo s obrázkem, který se nenačte) dostane
// kreslenou obálku s názvem. Barvy a kresba se odvodí z názvu a autora, takže
// stejná kniha vypadá pokaždé stejně a nic se nemusí ukládat.
(function (global) {
  "use strict";
  const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // [podklad, první barva kresby, druhá barva kresby, písmo]
  const PALETY = [
    ["#1d5560", "#e8b765", "#0d2f38", "#fbefd6"], ["#b9482f", "#f3d9a8", "#7a2a1a", "#fff3df"],
    ["#22406b", "#f4e3b2", "#122745", "#ffffff"], ["#e7e1d6", "#8fa5ab", "#4d666e", "#22333a"],
    ["#3a3350", "#f0b95a", "#241e36", "#f5eefc"], ["#d9a02f", "#fbf1d9", "#5a3a10", "#2f2412"],
    ["#14595a", "#e9d8a6", "#0b3a3c", "#fdf4d8"], ["#dfe5d3", "#5d7a4c", "#26351f", "#26351f"],
    ["#ef9d4d", "#23493d", "#163229", "#2b1a08"], ["#a7cfcb", "#3c8b91", "#124a55", "#0e3640"],
    ["#52305a", "#f0a868", "#2a1430", "#fbeaf5"], ["#e9cdb8", "#8c4a35", "#4b6d86", "#4a2218"],
    ["#27503f", "#8fbf7f", "#e8c25a", "#f4f0da"], ["#f0ece0", "#c4552d", "#1f3d4a", "#1f3d4a"],
  ];

  const kruh = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
  const obdelnik = (x, y, w, h) => `M${x} ${y}h${w}v${h}h${-w}z`;
  const plastev = (x, y, r) => `M${x} ${y - r}l${r * 0.87} ${r / 2}v${r}l${-r * 0.87} ${r / 2}l${-r * 0.87} ${-r / 2}v${-r}z`;
  const list = (x, y, s) => `M${x} ${y}q${s} ${s} 0 ${2.4 * s}q${-s} ${-1.4 * s} 0 ${-2.4 * s}z`;

  // Kresby ve spodní polovině obálky 120 × 180 (nahoře je název)
  const KRESBY = [
    [kruh(60, 140, 50) + kruh(60, 140, 45) + kruh(60, 140, 36) + kruh(60, 140, 31), "M0 180v-8l60-54 60 54v8z"], // hora
    ["M0 108q15-12 30 0t30 0t30 0t30 0v14q-15 12-30 0t-30 0t-30 0t-30 0z", "M0 140q15-12 30 0t30 0t30 0t30 0v40H0z"], // vlny
    ["M0 126l66-38h36L0 146z", "M0 164l120-69v21L10 180H0zM44 180l76-44v21l-40 23z"], // pruhy
    [plastev(38, 104, 18) + plastev(72, 104, 18) + plastev(55, 133, 18) + plastev(89, 133, 18) + plastev(21, 133, 18), plastev(72, 162, 18) + plastev(38, 162, 18)], // plástve
    [obdelnik(0, 162, 120, 18), "M0 100h120v62h-12q0-38-16-38t-16 38h-8q0-38-16-38t-16 38h-8q0-38-16-38T0 158z"], // mosty
    [kruh(60, 134, 28) + obdelnik(57, 90, 6, 10) + obdelnik(16, 131, 10, 6) + obdelnik(94, 131, 10, 6), "M0 180v-20q60 22 120 0v20z"], // slunce
    [list(30, 98, 27) + list(91, 106, 25), list(60, 90, 34)], // listy
    ["M-6 164l24-60 24 60zM78 164l26-56 26 56z", "M38 164l24-72 24 72zM0 164h120v16H0z"], // les
    [kruh(86, 112, 14), "M0 180v-32q34-26 64-6t56-8v46z"], // měsíc nad kopci
    [obdelnik(0, 98, 78, 8) + obdelnik(30, 116, 90, 8) + obdelnik(0, 134, 96, 8), obdelnik(18, 152, 102, 8) + obdelnik(88, 98, 32, 8)], // mlha
    [kruh(70, 130, 44) + kruh(70, 130, 40) + kruh(66, 134, 30) + kruh(66, 134, 26), kruh(62, 138, 13)], // vrstevnice
    ["M60 92l28 34-28 42-28-42z", "M60 92v76l-28-42zM98 88l11 14-11 17-11-17zM21 96l9 11-9 13-9-13z"], // krystal
  ];

  function hash(t) {
    let h = 2166136261;
    for (const z of t) { h ^= z.codePointAt(0); h = Math.imul(h, 16777619); }
    h ^= h >>> 15; h = Math.imul(h, 2246822519); h ^= h >>> 13;
    return h >>> 0;
  }

  function vzhled(k) {
    const h = hash(`${k.nazev || ""}|${k.autor || ""}`);
    return { barvy: PALETY[h % PALETY.length], kresba: KRESBY[(h >>> 8) % KRESBY.length], patka: ((h >>> 16) & 1) === 0 };
  }

  // Velikost názvu (v % šířky obálky), aby se vešlo i nejdelší slovo
  function velikostNazvu(nazev) {
    const nejdelsi = Math.max(1, ...nazev.split(/\s+/).map((s) => s.length));
    const strop = nazev.length > 40 ? 9.5 : nazev.length > 26 ? 11.5 : 14;
    return Math.max(6.5, Math.min(strop, 124 / nejdelsi)).toFixed(1);
  }

  // Google Books ukládá jen malý náhled (128 px), někdy s dokresleným ohnutým
  // rohem. Pro zobrazení si řekneme o větší verzi bez rohu; v databázi zůstává původní adresa.
  function ostraAdresa(url) {
    try {
      const u = new URL(url);
      if (u.hostname !== "books.google.com" || u.pathname !== "/books/content") return url;
      u.protocol = "https:"; u.searchParams.delete("edge"); u.searchParams.set("fife", "w480");
      return u.href;
    } catch (e) { return url; }
  }

  // Vrací HTML obálky; velikost určuje rodič. Popis patří na tlačítko kolem.
  function html(k, hned) {
    const { barvy: [podklad, a, b, pismo], kresba, patka } = vzhled(k), nazev = String(k.nazev || "Bez názvu");
    return `<span class="obalka" aria-hidden="true" style="background:${podklad};color:${pismo}">` +
      `<svg viewBox="0 0 120 180" preserveAspectRatio="none"><path d="${kresba[0]}" fill="${a}" fill-rule="evenodd"/><path d="${kresba[1]}" fill="${b}" fill-rule="evenodd"/></svg>` +
      `<span class="obalka-nazev${patka ? " patka" : ""}" style="font-size:${velikostNazvu(nazev)}cqw">${esc(nazev)}</span>` +
      (k.obalka_url ? `<img src="${esc(ostraAdresa(k.obalka_url))}" data-puvodni="${esc(k.obalka_url)}" alt="" decoding="async"${hned ? "" : ' loading="lazy"'}>` : "") + `</span>`;
  }

  global.Obalky = { html, vzhled, ostraAdresa };

  // Obrázek, který se nenačetl (nebo je prázdný): zkusí se původní adresa,
  // a když nejde ani ta, zmizí a zůstane kreslená obálka
  if (global.document) {
    const uklid = (ev) => {
      const img = ev.target;
      if (img instanceof HTMLImageElement && img.closest(".obalka") && (ev.type === "error" || img.naturalWidth < 10)) {
        const { puvodni } = img.dataset;
        delete img.dataset.puvodni;
        if (puvodni && puvodni !== img.getAttribute("src")) img.src = puvodni; else img.remove();
      }
    };
    document.addEventListener("error", uklid, true);
    document.addEventListener("load", uklid, true);
  }
  if (typeof module !== "undefined" && module.exports) module.exports = global.Obalky;
})(typeof window !== "undefined" ? window : globalThis);
