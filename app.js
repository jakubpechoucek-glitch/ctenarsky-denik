// Čtenářský deník – aplikace. Data: Supabase (tabulka cteni) přes společné
// rodinné přihlášení (rozcestnik/auth.js). Režim ?demo běží bez přihlášení
// s paměťovým úložištěm a smyšlenými knihami (demo.js).
// Výpočty jsou ve stats.js, kreslené obálky v obalky.js.
(function () {
  "use strict";
  const DEMO = new URLSearchParams(location.search).has("demo");
  const $ = (id) => document.getElementById(id);
  const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const S = window.Statistiky, O = window.Obalky;

  // ---------- Formátování ----------
  const dnes = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  const den = (d, sRokem = true) => { const [r, m, dd] = d.split("-").map(Number); return `${dd}. ${m}.${sRokem ? ` ${r}` : ""}`; };
  const cislo = (n, mist = 0) => n.toLocaleString("cs-CZ", { minimumFractionDigits: mist, maximumFractionDigits: mist });
  const tvar = (n, jedna, dve, pet) => `${cislo(n)} ${n === 1 ? jedna : n >= 2 && n <= 4 ? dve : pet}`;
  const textKnih = (n) => tvar(n, "kniha", "knihy", "knih");
  const textStran = (n) => tvar(n, "strana", "strany", "stran");
  const textDni = (n) => tvar(n, "den", "dny", "dní");
  const MESICE = ["Leden", "Únor", "Březen", "Duben", "Květen", "Červen", "Červenec", "Srpen", "Září", "Říjen", "Listopad", "Prosinec"];
  const MESICE_ZKR = ["led", "úno", "bře", "dub", "kvě", "čvn", "čvc", "srp", "zář", "říj", "lis", "pro"];

  let knihy = [];
  let nacteno = false;
  let uloziste = null; // { nacti(), pridej(zaznam), uprav(id, zaznam), smaz(id) }
  let userId = null;
  const pohled = { rok: null, mesic: null, stav: "", zobrazeni: "obalky", rozbalene: {} };
  try { if (localStorage.getItem("denik-zobrazeni") === "seznam") pohled.zobrazeni = "seznam"; } catch (e) { /* bez paměti prohlížeče */ }

  function demoUloziste() {
    let data = window.demoKnihy(dnes());
    return {
      nacti: async () => data,
      pridej: async (z) => { const novy = { ...z, id: "n" + Date.now() }; data = [novy, ...data]; return novy; },
      uprav: async (id, z) => { data = data.map((k) => (k.id === id ? { ...z, id } : k)); },
      smaz: async (id) => { data = data.filter((k) => k.id !== id); },
    };
  }

  function supabaseUloziste(client) {
    return {
      nacti: async () => {
        const { data, error } = await client.from("cteni").select("*");
        if (error) throw new Error(error.message);
        return data;
      },
      pridej: async (z) => {
        const { data, error } = await client.from("cteni").insert({ ...z, user_id: userId }).select().single();
        if (error) throw new Error(error.message);
        return data;
      },
      uprav: async (id, z) => {
        const { error } = await client.from("cteni").update(z).eq("id", id);
        if (error) throw new Error(error.message);
      },
      smaz: async (id) => {
        const { error } = await client.from("cteni").delete().eq("id", id);
        if (error) throw new Error(error.message);
      },
    };
  }

  // ---------- Vykreslování ----------
  // Vlajka UK jako inline SVG (emoji vlajky se na Windows nezobrazují)
  const VLAJKA_UK = `<svg class="vlajka" viewBox="0 0 60 30" role="img" aria-label="Anglicky (originál)"><title>Anglicky (originál)</title><clipPath id="vuk"><path d="M0 0h60v30H0z"/></clipPath><g clip-path="url(#vuk)"><path d="M0 0v30h60V0z" fill="#012169"/><path d="M0 0l60 30m0-30L0 30" stroke="#fff" stroke-width="6"/><path d="M0 0l60 30m0-30L0 30" stroke="#C8102E" stroke-width="3"/><path d="M30 0v30M0 15h60" stroke="#fff" stroke-width="10"/><path d="M30 0v30M0 15h60" stroke="#C8102E" stroke-width="6"/></g></svg>`;

  const vlajka = (k) => (k.jazyk === "en" ? VLAJKA_UK : "");
  const hvezdy = (k) => (k.hodnoceni ? `<span class="hvezdy" role="img" aria-label="Hodnocení ${k.hodnoceni} z 5">${"★".repeat(k.hodnoceni)}</span>` : "");
  const tlacitkoObalky = (k, hned) => `<button class="na-obalku" data-akce="detail" data-id="${esc(k.id)}" aria-label="Podrobnosti: ${esc(k.nazev)}">${O.html(k, hned)}</button>`;
  const stiskni = (rodic, atribut, hodnota) => rodic.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset[atribut] === hodnota)));

  function renderRozectene() {
    const ted = dnes(), tempo = S.tempo(knihy, ted.slice(0, 4));
    const ctu = knihy.filter((k) => k.stav === "rozečtena").sort((a, b) => (b.datum_zahajeni || "").localeCompare(a.datum_zahajeni || ""));
    $("rozectene").innerHTML = ctu.map((k, i) => {
      const dni = S.ctuDni(k, ted), konec = i === 0 ? S.odhadDocteni(k, tempo.hodnota, ted) : null;
      const zaklad = [k.pocet_stran ? textStran(k.pocet_stran) : null, dni ? `čteš ${dni}. den (od ${den(k.datum_zahajeni, false)})` : null].filter(Boolean).join(", ");
      const info = [zaklad ? `${zaklad[0].toUpperCase()}${zaklad.slice(1)}.` : "", konec ? `${tempo.letos ? "Letošním" : "Obvyklým"} tempem ji dočteš kolem ${den(konec, false)}` : ""].filter(Boolean).join(" ");
      return `<article class="ctena${i === 0 ? " hlavni" : ""}">${tlacitkoObalky(k, true)}<div>
        <h3>${esc(k.nazev)} ${vlajka(k)}</h3>${k.autor ? `<p class="autor">${esc(k.autor)}</p>` : ""}<p class="info">${esc(info)}</p>
        <div class="tlacitka"><button class="btn" data-akce="docist" data-id="${esc(k.id)}">Dočteno dnes</button>${i === 0 ? `<button class="btn btn-obrys" data-akce="upravit" data-id="${esc(k.id)}">Upravit</button>` : ""}</div>
      </div></article>`;
    }).join("") || `<p class="nic-nectu">Právě nic nečteš. Až otevřeš další knihu, přidej ji sem.</p>`;
  }

  // Trend metriky oproti předchozímu roku: šipka, rozdíl a procenta.
  // obracene = true znamená, že pokles je zlepšení (dní na knihu).
  function trendHtml(p, mist, obracene) {
    if (!p) return "";
    const delta = Number(p.delta.toFixed(mist));
    if (!delta) return `<span class="trend">→ beze změny</span>`;
    const nahoru = delta > 0, zn = nahoru ? "+" : "−";
    const pct = p.pct === null ? "" : ` (${zn}${Math.abs(p.pct).toFixed(0)} %)`;
    return `<span class="trend ${nahoru !== obracene ? "dobre" : "spatne"}">${nahoru ? "▲" : "▼"} ${zn}${cislo(Math.abs(delta), mist)}${pct}</span>`;
  }

  function renderPrehled() {
    const { roky } = S.prehledVCasu(knihy), seznamRoku = Object.keys(roky).sort().reverse();
    $("prehled").hidden = !seznamRoku.length;
    if (!seznamRoku.length) return;
    if (!seznamRoku.includes(pohled.rok)) { pohled.rok = seznamRoku[0]; pohled.mesic = null; }
    const rok = pohled.rok, ted = dnes(), pred = String(Number(rok) - 1);
    $("roky").innerHTML = seznamRoku.map((r) => `<button data-rok="${r}" aria-pressed="${r === rok}">${r}</button>`).join("");

    // Rozběhnutý rok se srovnává s předchozím jen ke stejnému dni
    const doDne = rok === ted.slice(0, 4) ? ted.slice(5) : null;
    const proRok = S.docteneVRoce(knihy, rok), s = S.souhrn(proRok);
    const ps = S.souhrn(S.docteneVRoce(knihy, pred, doDne));
    const por = ps.knih ? S.porovnani(s, ps) : {};
    $("srovnani").textContent = ps.knih ? `Srovnání s rokem ${pred}${doDne ? ` ke stejnému dni (${den(ted, false)})` : ""}` : `Pro srovnání chybí knihy z roku ${pred}.`;
    const cisla = [
      [cislo(s.knih), tvar(s.knih, "dočtená kniha", "dočtené knihy", "dočtených knih").replace(/^\S+ /, ""), trendHtml(por.knih, 0, false)],
      [cislo(s.stran), "stran celkem", trendHtml(por.stran, 0, false)],
      [s.prumernaRychlost === null ? "–" : cislo(s.prumernaRychlost, 1), "stran za den", trendHtml(por.prumernaRychlost, 1, false)],
      [s.prumernaDobaCteni === null ? "–" : cislo(s.prumernaDobaCteni, 1), "dní na knihu", trendHtml(por.prumernaDobaCteni, 1, true)],
    ];
    $("cisla").innerHTML = cisla.map(([v, t, trend]) => `<div><b>${v}</b>${t}${trend}</div>`).join("");
    renderGraf(proRok);

    const e = S.extremy(proRok);
    const rekord = (k, popis) => `<div class="rekord">${tlacitkoObalky(k)}<div><span class="tlumene">${popis}</span><strong>${esc(k.nazev)}</strong>${cislo(S.rychlost(k), 1)} stran za den</div></div>`;
    $("rekordy").innerHTML = e.nejrychlejsi
      ? rekord(e.nejrychlejsi, "Nejrychleji přečtená") + (e.nejpomalejsi !== e.nejrychlejsi ? rekord(e.nejpomalejsi, "Nejpomaleji přečtená") : "")
      : `<p class="tlumene">V tomto roce zatím žádná kniha s oběma daty a počtem stran.</p>`;
  }

  function renderGraf(proRok) {
    const poMesicich = MESICE.map((_, i) => proRok.filter((k) => Number(k.datum_dokonceni.slice(5, 7)) === i + 1).sort((a, b) => a.datum_dokonceni.localeCompare(b.datum_dokonceni)));
    const strany = poMesicich.map((m) => m.reduce((n, k) => n + (k.pocet_stran || 0), 0)), max = Math.max(1, ...strany);
    if (pohled.mesic === null) pohled.mesic = strany.indexOf(Math.max(...strany));
    const popis = (i) => `${MESICE[i]}: ${textKnih(poMesicich[i].length)}, ${textStran(strany[i])}`;
    $("graf").innerHTML = poMesicich.map((m, i) => `<button data-mesic="${i}" aria-pressed="${i === pohled.mesic}" aria-label="${popis(i)}" title="${popis(i)}"><span class="stoh">${
      [...m].reverse().map((k) => `<i style="height:${Math.round(((k.pocet_stran || 0) / max) * 122)}px"></i>`).join("")}</span><span class="mesic">${MESICE_ZKR[i]}</span></button>`).join("");
    $("graf-mesic").innerHTML = `<strong>${popis(pohled.mesic)}.</strong> <span>${poMesicich[pohled.mesic].map((k) => esc(k.nazev)).join(" · ")}</span>`;
  }

  // Den, podle kterého kniha patří do roku a řadí se
  const klicovyDen = (k) => k.datum_dokonceni || k.datum_zahajeni || "";

  function renderKnihovna() {
    const dotaz = $("hledat").value.trim().toLowerCase(), hleda = !!(dotaz || pohled.stav);
    stiskni($("filtr-stav"), "stav", pohled.stav);
    stiskni($("zobrazeni"), "zobrazeni", pohled.zobrazeni);
    const viditelne = knihy
      .filter((k) => (!pohled.stav || k.stav === pohled.stav) && (!dotaz || `${k.nazev} ${k.autor || ""}`.toLowerCase().includes(dotaz)))
      .sort((a, b) => (b.stav === "rozečtena") - (a.stav === "rozečtena") || klicovyDen(b).localeCompare(klicovyDen(a)));
    const skupiny = new Map();
    for (const k of viditelne) {
      const rok = klicovyDen(k).slice(0, 4) || "Bez data";
      skupiny.set(rok, [...(skupiny.get(rok) || []), k]);
    }
    const roky = [...skupiny.keys()].sort((a, b) => (a === "Bez data") - (b === "Bez data") || b.localeCompare(a));
    $("knihy-seznam").innerHTML = roky.map((rok, i) => {
      const ks = skupiny.get(rok), doctene = ks.filter((k) => k.stav === "doctena");
      // Nejnovější rok je rozbalený, starší sbalené do hřbetů; při hledání se ukáže vše
      const otevreno = pohled.rozbalene[rok] ?? (hleda || i === 0);
      const souhrn = doctene.length ? `${textKnih(doctene.length)}, ${textStran(doctene.reduce((n, k) => n + (k.pocet_stran || 0), 0))}` : textKnih(ks.length);
      const obsah = !otevreno ? hrbetyHtml(ks) : pohled.zobrazeni === "seznam" ? `<div class="seznam">${ks.map((k) => polozkaHtml(k, rok)).join("")}</div>` : `<div class="police">${ks.map(svazekHtml).join("")}</div>`;
      return `<div class="rok"><button class="rok-hlavicka" data-akce="rok" data-rok="${rok}" aria-expanded="${otevreno}"><b>${rok}</b><span>${souhrn}</span><u>${otevreno ? "Sbalit" : "Rozbalit"}</u></button>${obsah}</div>`;
    }).join("") || `<p class="zprava">${knihy.length ? "Nic takového tu není. Zkus jiné slovo nebo filtr." : "Zatím tu není žádná kniha."}</p>`;
  }

  const podKnihou = (k) => (k.stav === "rozečtena" ? "právě čtu" : k.stav === "nedoctena" ? "nedočtená" : hvezdy(k));

  function svazekHtml(k) {
    const pod = `${vlajka(k)}${podKnihou(k)}`;
    return `<button class="svazek ${k.stav === "nedoctena" ? "nedoctena" : ""}" data-akce="detail" data-id="${esc(k.id)}" aria-label="${esc([k.nazev, k.autor].filter(Boolean).join(", "))}">
      <span class="obal">${O.html(k)}</span><span class="deska"></span><span class="nazev">${esc(k.nazev)}</span>${pod ? `<span class="pod">${pod}</span>` : ""}</button>`;
  }

  function polozkaHtml(k, rok) {
    const od = k.datum_zahajeni, doo = k.datum_dokonceni, r = k.stav === "doctena" ? S.rychlost(k) : null;
    const obdobi = od && doo ? `${den(od, od.slice(0, 4) !== rok)} → ${den(doo)}` : doo ? `do ${den(doo)}` : od ? `od ${den(od)}` : "";
    const vykon = [k.pocet_stran ? textStran(k.pocet_stran) : null, r ? `${cislo(r, 1)}/den` : null].filter(Boolean).join(" · ");
    return `<button class="polozka" data-akce="detail" data-id="${esc(k.id)}"><span class="obal">${O.html(k)}</span><span class="udaje">
      <span class="kniha"><strong>${esc(k.nazev)}</strong> ${vlajka(k)}<span class="autor">${esc(k.autor)}</span></span>
      <span class="obdobi">${obdobi}</span><span class="vykon">${vykon}</span><span class="pod hvezdy">${podKnihou(k)}</span></span></button>`;
  }

  // Sbalený rok: hřbety knih, tloušťka podle počtu stran
  function hrbetyHtml(ks) {
    return `<div class="hrbety" aria-hidden="true">${ks.map((k) => {
      const { barvy } = O.vzhled(k), stran = Math.min(900, Math.max(150, k.pocet_stran || 280));
      return `<i style="--stran:${stran};--vyska:${78 + ((stran * 7) % 27)}px;--barva:${barvy[0]};--pasek:${barvy[1]}"></i>`;
    }).join("")}</div><div class="deska"></div>`;
  }

  function render() {
    $("zprava").hidden = true;
    $("prave-ctu").hidden = $("knihovna").hidden = false;
    renderRozectene(); renderPrehled(); renderKnihovna();
  }

  let hlaskaCas = null;
  function hlaska(text) {
    $("hlaska").textContent = text; $("hlaska").hidden = false;
    clearTimeout(hlaskaCas); hlaskaCas = setTimeout(() => { $("hlaska").hidden = true; }, 4000);
  }

  // ---------- Okna (detail, přidání, úprava) ----------
  // Otevřené okno je vidět v adrese (#kniha/<id>, #upravit/<id>, #pridat):
  // jde ho poslat odkazem a na mobilu zavřít tlačítkem Zpět.
  function cesta() {
    let h = "";
    try { h = decodeURIComponent(location.hash.slice(1)); } catch (e) { /* poškozený odkaz */ }
    if (h === "pridat") return { okno: "pridat" };
    const m = h.match(/^(kniha|upravit)\/(.+)$/);
    return m ? { okno: m[1], id: m[2] } : { okno: "" };
  }
  const bezOkna = () => history.replaceState(null, "", location.pathname + location.search);
  function otevri(okno, id) {
    const adresa = `#${okno}${id ? `/${encodeURIComponent(id)}` : ""}`;
    if (cesta().okno) history.replaceState(history.state, "", adresa); else history.pushState({ denik: true }, "", adresa);
    srovnejOkna();
  }
  let vracimSe = false; // history.back() je opožděné; dvojí klepnutí nesmí odejít ze stránky
  function zavri() {
    if (vracimSe) return;
    if (cesta().okno && history.state?.denik) { vracimSe = true; history.back(); return; }
    if (cesta().okno) bezOkna();
    srovnejOkna();
  }
  function srovnejOkna() {
    if (!nacteno) return;
    let { okno, id } = cesta();
    const k = id && knihy.find((x) => String(x.id) === id);
    if (id && !k) { bezOkna(); okno = ""; }
    if (okno === "kniha") renderDetail(k);
    if (okno === "pridat" || okno === "upravit") pripravForm(k); else zastavSken();
    for (const [dialog, ma] of [[$("okno-detail"), okno === "kniha"], [$("okno-formular"), okno === "pridat" || okno === "upravit"]]) {
      if (ma && !dialog.open) { dialog.showModal(); dialog.scrollTop = 0; }
      if (!ma && dialog.open) dialog.close();
    }
  }

  function renderDetail(k) {
    const ted = dnes(), od = k.datum_zahajeni, doo = k.datum_dokonceni, ctu = k.stav === "rozečtena";
    const dni = ctu ? S.ctuDni(k, ted) : S.dnyCteni(k), r = k.stav === "doctena" ? S.rychlost(k) : null;
    const stejnyRok = od && doo && od.slice(0, 4) === doo.slice(0, 4);
    const fakta = [
      [ctu ? "Čtu" : "Čteno", od && doo ? `${den(od, !stejnyRok)} → ${den(doo)}` : doo ? `do ${den(doo)}` : od ? `od ${den(od)}` : "neuvedeno"],
      ["Doba čtení", dni ? textDni(dni) : "neznámá"],
      ["Rozsah", k.pocet_stran ? textStran(k.pocet_stran) : "neuvedeno"],
      ["Rychlost", r ? `${cislo(r, 1)} stran za den` : "nejde spočítat"],
      k.stav === "nedoctena" ? ["Stav", "nedočtená"] : null,
      k.rok_vydani ? ["Rok vydání", String(k.rok_vydani)] : null,
      k.isbn ? ["ISBN", k.isbn] : null,
      k.odhad ? ["Přesnost", "odhad dat"] : null,
    ].filter(Boolean);
    $("okno-detail").innerHTML = `<div class="detail">
      <div class="detail-obal"><button class="odkaz" data-akce="zavrit">← Moje knihy</button><div class="obal">${O.html(k, true)}</div><div class="deska"></div></div>
      <div class="detail-text">
        <div><h2 id="detail-nazev">${esc(k.nazev)}</h2><p class="autor">${esc(k.autor)} ${vlajka(k)}</p>
        ${k.hodnoceni ? `<p class="hvezdy" role="img" aria-label="Hodnocení ${k.hodnoceni} z 5">${"★".repeat(k.hodnoceni)}${"☆".repeat(5 - k.hodnoceni)}</p>` : ""}</div>
        <dl class="fakta">${fakta.map(([n, v]) => `<div><dt>${n}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>
        ${k.poznamka ? `<p>${esc(k.poznamka)}</p>` : ""}
        <p id="detail-stav" class="chyba" role="alert"></p>
        <div class="detail-akce">${ctu ? `<button class="btn" data-akce="docist" data-id="${esc(k.id)}">Dočteno dnes</button>` : ""}
        <button class="btn${ctu ? " btn-obrys" : ""}" data-akce="upravit" data-id="${esc(k.id)}">Upravit</button><button class="btn btn-smazat" data-akce="smazat" data-id="${esc(k.id)}">Smazat</button></div>
      </div></div>`;
  }

  // ---------- Formulář ----------
  const stavFormu = () => document.querySelector('input[name="f-stav"]:checked').value;
  let formPro = null; // "nova", id upravované knihy, nebo null = příště začít znovu

  // Rozepsaná nová kniha zůstane, i když okno omylem zavřeš
  function pripravForm(k) {
    const rozepsana = $("f-nazev").value.trim() || $("f-isbn").value.trim();
    if (k ? formPro === k.id : formPro === "nova" && rozepsana) return;
    vyplnForm(k || {});
    formPro = k ? k.id : "nova";
  }

  function vyplnForm(k) {
    $("f-nazev").value = k.nazev || "";
    $("f-autor").value = k.autor || "";
    $("f-strany").value = k.pocet_stran || "";
    $("f-rok").value = k.rok_vydani || "";
    $("f-isbn").value = k.isbn || "";
    $("f-obalka").value = k.obalka_url || "";
    $("f-jazyk").value = k.jazyk || "cs";
    document.querySelector(`input[name="f-stav"][value="${k.stav || "rozečtena"}"]`).checked = true;
    $("f-zahajeni").value = k.id ? k.datum_zahajeni || "" : dnes();
    $("f-dokonceni").value = k.datum_dokonceni || "";
    $("f-hodnoceni").value = k.hodnoceni || "";
    $("f-odhad").checked = !!k.odhad;
    $("f-poznamka").value = k.poznamka || "";
    $("f-dalsi").open = !!k.id;
    $("form-nadpis").textContent = k.id ? "Upravit knihu" : "Přidat knihu";
    $("ulozit").textContent = k.id ? "Uložit změny" : "Uložit knihu";
    $("form-stav").textContent = "";
    stavDohledani("");
    srovnejPole();
  }

  // Datum dokončení a odhad dávají smysl, až když se kniha nečte
  function srovnejPole() {
    const ctu = stavFormu() === "rozečtena";
    $("pole-dokonceni").hidden = $("pole-odhad").hidden = ctu;
    if (stavFormu() === "doctena" && !$("f-dokonceni").value) $("f-dokonceni").value = dnes();
  }

  function zaznamZFormu() {
    const num = (id) => { const v = $(id).value.trim(); return v ? Number(v) : null; };
    const stav = stavFormu();
    return {
      nazev: $("f-nazev").value.trim(),
      autor: $("f-autor").value.trim() || null,
      pocet_stran: num("f-strany"),
      rok_vydani: num("f-rok"),
      isbn: $("f-isbn").value.trim() || null,
      obalka_url: $("f-obalka").value.trim() || null,
      jazyk: $("f-jazyk").value,
      stav,
      datum_zahajeni: $("f-zahajeni").value || null,
      datum_dokonceni: stav === "rozečtena" ? null : $("f-dokonceni").value || (stav === "doctena" ? dnes() : null),
      hodnoceni: num("f-hodnoceni"),
      odhad: $("f-odhad").checked,
      poznamka: $("f-poznamka").value.trim() || null,
      zdroj: "rucne",
    };
  }

  async function ulozForm(ev) {
    ev.preventDefault();
    const z = zaznamZFormu(), id = formPro === "nova" ? null : formPro;
    if (!z.nazev) { $("form-stav").textContent = "Vyplň název knihy."; return; }
    if (z.datum_zahajeni && z.datum_dokonceni && z.datum_dokonceni < z.datum_zahajeni) { $("form-stav").textContent = "Dokončení je dřív než zahájení. Oprav prosím data."; return; }
    $("ulozit").disabled = true; $("form-stav").textContent = "";
    try {
      if (id) { await uloziste.uprav(id, z); knihy = knihy.map((k) => (k.id === id ? { ...z, id } : k)); }
      else { const novy = await uloziste.pridej(z); knihy = [novy, ...knihy]; }
      formPro = null;
      render(); zavri(); hlaska(id ? "Změny jsou uložené." : "Kniha je uložená.");
    } catch (e) { $("form-stav").textContent = "Uložení se nezdařilo: " + e.message; }
    $("ulozit").disabled = false;
  }

  // ---------- Dohledání podle ISBN ----------
  function cisteIsbn(v) { return v.replace(/[^0-9Xx]/g, "").toUpperCase(); }

  // Volitelný API klíč ke Google Books (zdarma, v Google Cloud omezit na adresu
  // aplikace). Bez klíče se používá sdílená kvóta, která bývá vyčerpaná (HTTP 429).
  const GOOGLE_BOOKS_KEY = "AIzaSyAiVJj_N88bDYYxFgYR_yvs1oAcjL6Aw1o";

  // Vrací { nalez, chyby }: nalez je objekt nebo null, chyby popisují, co selhalo.
  async function dohledatIsbn(isbn) {
    const chyby = [];
    try {
      const klic = GOOGLE_BOOKS_KEY ? `&key=${encodeURIComponent(GOOGLE_BOOKS_KEY)}` : "";
      const r = await fetch(`https://www.googleapis.com/books/v1/volumes?q=isbn:${encodeURIComponent(isbn)}${klic}`);
      if (!r.ok) chyby.push(r.status === 429 ? "Google Books: vyčerpaná kvóta (429)" : `Google Books: chyba ${r.status}`);
      else {
        const j = await r.json();
        const info = j.items?.[0]?.volumeInfo;
        if (info) return { nalez: {
          nazev: info.title || "", autor: (info.authors || []).join(", "),
          pocet_stran: info.pageCount || null,
          rok_vydani: info.publishedDate ? Number(String(info.publishedDate).slice(0, 4)) || null : null,
          obalka_url: info.imageLinks?.thumbnail?.replace("http://", "https://") || "",
          jazyk: String(info.language || "").toLowerCase().startsWith("en") ? "en" : "cs",
        }, chyby };
        chyby.push("Google Books: kniha tam není");
      }
    } catch (e) { chyby.push("Google Books: nedostupné"); }
    try {
      const r = await fetch(`https://openlibrary.org/api/books?bibkeys=ISBN:${encodeURIComponent(isbn)}&jscmd=data&format=json`);
      if (!r.ok) chyby.push(`Open Library: chyba ${r.status}`);
      else {
        const j = await r.json();
        const info = j[`ISBN:${isbn}`];
        if (info) return { nalez: {
          nazev: info.title || "", autor: (info.authors || []).map((a) => a.name).join(", "),
          pocet_stran: info.number_of_pages || null,
          rok_vydani: info.publish_date ? Number(String(info.publish_date).match(/\d{4}/)?.[0]) || null : null,
          obalka_url: info.cover?.medium || "",
        }, chyby };
        chyby.push("Open Library: kniha tam není");
      }
    } catch (e) { chyby.push("Open Library: nedostupné"); }
    return { nalez: null, chyby };
  }

  // Hláška pod ISBN; u nalezené knihy i s náhledem obálky
  function stavDohledani(text, k) {
    $("dohledani").hidden = !text;
    $("dohledani-stav").textContent = text;
    $("dohledani-obalka").innerHTML = k ? O.html(k, true) : "";
  }

  async function dohledej() {
    const isbn = cisteIsbn($("f-isbn").value), pro = formPro;
    if (!isbn) { stavDohledani("Nejdřív zadej ISBN."); return; }
    $("dohledat").disabled = true; stavDohledani("Hledám…");
    const { nalez, chyby } = await dohledatIsbn(isbn);
    $("dohledat").disabled = false;
    if (formPro !== pro) return; // mezitím se otevřela jiná kniha
    $("f-isbn").value = isbn;
    if (!nalez) { stavDohledani(`Knihu jsem podle ISBN nenašel (${chyby.join("; ")}). Vyplň údaje ručně.`); return; }
    // U nové knihy se přepíše vše, u úpravy jen to, co se našlo. Stav a data čtení zůstávají.
    const pole = { "f-nazev": nalez.nazev, "f-autor": nalez.autor, "f-strany": nalez.pocet_stran, "f-rok": nalez.rok_vydani, "f-obalka": nalez.obalka_url };
    for (const [idPole, v] of Object.entries(pole)) if (v || pro === "nova") $(idPole).value = v || "";
    if (nalez.jazyk) $("f-jazyk").value = nalez.jazyk;
    stavDohledani("Našel jsem ji. Zkontroluj údaje a ulož.", nalez);
  }

  let skenStream = null, skenHlidka = null, skenLimit = null;
  const umiSkenovat = () => "BarcodeDetector" in window && !!navigator.mediaDevices?.getUserMedia;
  async function skenovat() {
    const video = $("skener");
    zastavSken();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      if (!$("okno-formular").open) { stream.getTracks().forEach((t) => t.stop()); return; }
      skenStream = stream; video.srcObject = stream; video.hidden = false; await video.play();
      const detektor = new BarcodeDetector({ formats: ["ean_13", "ean_8"] });
      stavDohledani("Namiř kameru na čárový kód knihy…");
      skenHlidka = setInterval(async () => {
        try {
          const kody = await detektor.detect(video);
          if (kody.length && skenStream) { zastavSken(); $("f-isbn").value = kody[0].rawValue; dohledej(); }
        } catch (e) { /* další pokus */ }
      }, 400);
      skenLimit = setTimeout(() => { zastavSken(); stavDohledani("Kód se nepodařilo načíst. Zadej ISBN ručně."); }, 30000);
    } catch (e) {
      zastavSken(); stavDohledani("Kameru se nepodařilo spustit. Zadej ISBN ručně.");
    }
  }
  function zastavSken() {
    clearInterval(skenHlidka); clearTimeout(skenLimit);
    if (skenStream) { skenStream.getTracks().forEach((t) => t.stop()); skenStream = null; }
    $("skener").srcObject = null; $("skener").hidden = true;
  }

  // ---------- Události ----------
  // Chyba uložení nesmí zapadnout: ukáže se v otevřeném detailu, jinak dole na stránce
  function ohlasChybu(text) {
    const vDetailu = $("okno-detail").open && $("detail-stav");
    if (vDetailu) vDetailu.textContent = text; else hlaska(text);
  }

  async function docist(k, tlacitko) {
    const z = { ...k, stav: "doctena", datum_dokonceni: dnes() };
    delete z.id; delete z.user_id; delete z.vytvoreno;
    tlacitko.disabled = true;
    try {
      await uloziste.uprav(k.id, z);
      knihy = knihy.map((x) => (x.id === k.id ? { ...z, id: k.id } : x));
      if (formPro === k.id) formPro = null;
      render(); if (cesta().okno) zavri(); hlaska(`Dočteno: ${k.nazev}`);
    } catch (e) { tlacitko.disabled = false; ohlasChybu("Uložení se nezdařilo: " + e.message); }
  }

  async function smazat(k, tlacitko) {
    if (!confirm(`Smazat „${k.nazev}“?`)) return;
    tlacitko.disabled = true;
    try {
      await uloziste.smaz(k.id);
      zavri(); knihy = knihy.filter((x) => x.id !== k.id);
      render(); hlaska("Kniha je smazaná.");
    } catch (e) { tlacitko.disabled = false; ohlasChybu("Smazání se nezdařilo: " + e.message); }
  }

  function vazby() {
    document.addEventListener("click", (ev) => {
      const tl = ev.target.closest("[data-akce]");
      if (!tl) return;
      const { akce, id, rok } = tl.dataset;
      if (akce === "pridat") return otevri("pridat");
      if (akce === "zavrit") return zavri();
      if (akce === "rok") {
        pohled.rozbalene[rok] = tl.getAttribute("aria-expanded") !== "true";
        renderKnihovna();
        document.querySelector(`.rok-hlavicka[data-rok="${rok}"]`)?.focus({ preventScroll: true });
        return;
      }
      const k = knihy.find((x) => String(x.id) === id);
      if (!k) return;
      if (akce === "detail") otevri("kniha", k.id);
      if (akce === "upravit") { formPro = null; otevri("upravit", k.id); }
      if (akce === "docist") docist(k, tl);
      if (akce === "smazat") smazat(k, tl);
    });
    $("roky").addEventListener("click", (ev) => {
      const rok = ev.target.closest("[data-rok]")?.dataset.rok;
      if (!rok) return;
      pohled.rok = rok; pohled.mesic = null; renderPrehled();
      document.querySelector(`#roky [data-rok="${rok}"]`).focus({ preventScroll: true });
    });
    $("graf").addEventListener("click", (ev) => {
      const mesic = ev.target.closest("[data-mesic]")?.dataset.mesic;
      if (mesic === undefined) return;
      pohled.mesic = Number(mesic); renderGraf(S.docteneVRoce(knihy, pohled.rok));
      document.querySelector(`#graf [data-mesic="${mesic}"]`).focus({ preventScroll: true });
    });
    $("hledat").addEventListener("input", () => { pohled.rozbalene = {}; renderKnihovna(); });
    $("filtr-stav").addEventListener("click", (ev) => {
      const tl = ev.target.closest("[data-stav]");
      if (tl) { pohled.stav = tl.dataset.stav; pohled.rozbalene = {}; renderKnihovna(); }
    });
    $("zobrazeni").addEventListener("click", (ev) => {
      const tl = ev.target.closest("[data-zobrazeni]");
      if (!tl) return;
      pohled.zobrazeni = tl.dataset.zobrazeni; renderKnihovna();
      try { localStorage.setItem("denik-zobrazeni", pohled.zobrazeni); } catch (e) { /* jen pohodlí */ }
    });

    window.addEventListener("popstate", () => { vracimSe = false; srovnejOkna(); });
    for (const dialog of [$("okno-detail"), $("okno-formular")]) {
      dialog.addEventListener("cancel", (ev) => { if (ev.target === dialog) { ev.preventDefault(); zavri(); } });
      // Okno může zavřít i sám prohlížeč (gesto Zpět na Androidu) – srovnat adresu
      dialog.addEventListener("close", () => {
        const { okno } = cesta(), moje = dialog === $("okno-detail") ? okno === "kniha" : okno === "pridat" || okno === "upravit";
        if (moje && !dialog.open) zavri();
      });
    }
    // Klepnutí vedle zavře jen detail; formulář ne, ať se nepřijde o rozepsané údaje
    $("okno-detail").addEventListener("click", (ev) => {
      if (ev.target === ev.currentTarget && ev.clientX < ev.currentTarget.getBoundingClientRect().left) zavri();
    });

    $("form-kniha").addEventListener("submit", ulozForm);
    document.querySelectorAll('input[name="f-stav"]').forEach((r) => r.addEventListener("change", srovnejPole));
    $("dohledat").addEventListener("click", dohledej);
    $("f-isbn").addEventListener("keydown", (ev) => { if (ev.key === "Enter") { ev.preventDefault(); dohledej(); } });
    $("skenovat").hidden = !umiSkenovat();
    $("skenovat").addEventListener("click", skenovat);
    $("odhlasit").addEventListener("click", () => { if (window.RodinaAuth) RodinaAuth.odhlasit(); });
  }

  // ---------- Start ----------
  function zprava(html) {
    $("zprava").innerHTML = html; $("zprava").hidden = false; $("pridat").hidden = true;
  }
  function hotovo(data) { knihy = data; nacteno = true; render(); srovnejOkna(); }

  (async function init() {
    vazby();
    if (DEMO) {
      document.documentElement.classList.remove("auth-ceka");
      $("jmeno-uzivatele").textContent = "Smyšlená data";
      uloziste = demoUloziste();
      hotovo(await uloziste.nacti());
      return;
    }
    if (!window.RodinaAuth || !RodinaAuth.nastaveno) {
      document.documentElement.classList.remove("auth-ceka");
      zprava("Přihlášení není dostupné. Zkus to z Rozcestníku, nebo otevři <a href='?demo'>demo</a>.");
      return;
    }
    const s = await RodinaAuth.vyzadujPrihlaseni();
    if (!s) return; // přesměrování / hláška řeší auth.js
    userId = s.session.user.id;
    $("jmeno-uzivatele").textContent = s.jmeno || s.email || "";
    $("odhlasit").hidden = false;
    uloziste = supabaseUloziste(RodinaAuth.client);
    let data;
    try {
      data = await uloziste.nacti();
    } catch (e) {
      zprava(`Data se nepodařilo načíst (${esc(e.message)}). Možná ještě není vytvořená tabulka cteni v Supabase – viz docs/supabase.sql.`);
      return;
    }
    hotovo(data);
  })();
})();
