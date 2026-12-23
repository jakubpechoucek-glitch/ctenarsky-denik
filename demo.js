// Smyšlené knihy pro režim ?demo. Data jsou napsaná vůči dni VZOR a při
// spuštění se posunou k dnešku, aby ukázka nezestárla.
(function (global) {
  "use strict";
  const VZOR = "2026-12-23";
  // [název, autor, strany, zahájení, dokončení, hodnocení, další údaje]
  const KNIHY = [
    ["Hora, která dýchá", "Matěj Souček", 412, "2026-12-09", null, null, { stav: "rozečtena" }],
    ["Malá kniha kvasu", "Alena Horká", 176, "2026-11-30", null, null, { stav: "rozečtena" }],
    ["Letters to the Harbour", "Grace Nolan", 318, "2026-11-19", "2026-12-07", 3, { jazyk: "en" }],
    ["Kočka v archivu", "Simona Bílá", 212, "2026-11-09", "2026-11-17", 4],
    ["Města, která zmizela", "Filip Kratochvíl", 448, "2026-10-06", "2026-11-06"],
    ["Sedm mostů", "Eva Rychlá", 290, "2026-09-20", "2026-10-04", 4],
    ["Hlas pod hladinou", "Ondřej Řezáč", 368, "2026-08-24", "2026-09-16"],
    ["Stroj na včerejšek", "Viktor Hála", 380, "2026-08-20", null, null, { stav: "nedoctena", poznamka: "Nechytlo mě to, možná někdy znovu." }],
    ["Medová kniha", "Jana Včelná", 224, "2026-08-11", "2026-08-19", 5],
    ["Strojovna", "Radek Pilný", 402, "2026-07-14", "2026-08-09", null, { odhad: true }],
    ["Poslední léto v lese", "Tomáš Hruška", 276, "2026-07-04", "2026-07-12"],
    ["Zahrada pod sněhem", "Klára Mikešová", 330, "2026-06-16", "2026-07-01", 4],
    ["A Field Guide to Silence", "Owen Hartley", 256, "2026-05-22", "2026-06-14", null, { jazyk: "en" }],
    ["Noční vlak do Terstu", "Lucie Benešová", 298, "2026-05-08", "2026-05-19", 5],
    ["Ostrov hodinářů", "Petr Lorenc", 512, "2026-04-08", "2026-05-06", 3, { poznamka: "Pomalejší rozjezd, ale závěr stál za to. Půjčit dál." }],
    ["Krátké dějiny mlhy", "Jiří Samek", 188, "2026-03-23", "2026-03-31"],
    ["Děti z nádraží", "Ivana Kalinová", 236, "2026-03-13", "2026-03-22", 4],
    ["Tiché kolonie", "Adam Vrána", 420, "2026-02-21", "2026-03-12"],
    ["The Cartographer's Winter", "Helen Marsh", 344, "2026-01-28", "2026-02-20", 5, { jazyk: "en" }],
    ["Sůl a cín", "Marek Dvorský", 268, "2026-01-15", "2026-01-27"],
    ["Maják na konci zimy", "Tereza Holubová", 312, "2026-01-02", "2026-01-14", 4],
    ["Průvodce po prázdných domech", "Jiří Samek", 300, "2025-11-28", "2025-12-29"],
    ["Šest dopisů z přístavu", "Jana Včelná", 232, "2025-11-12", "2025-11-24", 4],
    ["Kdo zhasl lampy", "Viktor Hála", 448, "2025-10-05", "2025-11-09"],
    ["Zlatá sršeň", "Marek Dvorský", 308, "2025-09-14", "2025-10-02"],
    ["Orchard Street Radio", "Grace Nolan", 392, "2025-08-16", "2025-09-11", 4, { jazyk: "en" }],
    ["Náměstí bez jména", "Eva Rychlá", 264, "2025-08-01", "2025-08-13", 3],
    ["Továrna na ticho", "Radek Pilný", 328, "2025-07-08", "2025-07-27"],
    ["Hodina před deštěm", "Ivana Kalinová", 216, "2025-06-28", "2025-07-06", 5],
    ["Dlouhé stíny kopců", "Lucie Benešová", 372, "2025-06-02", "2025-06-24"],
    ["Rybníkář", "Jan Kos", 244, "2025-05-20", "2025-05-31", 4],
    ["Paper Lanterns", "Mei Arden", 288, "2025-05-03", "2025-05-18", null, { jazyk: "en" }],
    ["Muž, který sbíral okna", "Petr Lorenc", 416, "2025-04-01", "2025-04-30", null, { odhad: true }],
    ["Pátá zima", "Adam Vrána", 352, null, "2025-03-16", null, { odhad: true }],
    ["Kufr plný bouřek", "Tereza Holubová", null, null, "2025-02-18", null, { odhad: true }],
  ];
  global.demoKnihy = function (dnes) {
    const posun = Date.parse(dnes) - Date.parse(VZOR);
    const den = (d) => (d ? new Date(Date.parse(d) + posun).toISOString().slice(0, 10) : null);
    return KNIHY.map(([nazev, autor, pocet_stran, od, doo, hodnoceni, dalsi], i) => ({
      id: `d${i + 1}`, nazev, autor, pocet_stran, isbn: null, rok_vydani: null, obalka_url: null, jazyk: "cs",
      datum_zahajeni: den(od), datum_dokonceni: den(doo), stav: "doctena", hodnoceni: hodnoceni ?? null,
      odhad: false, poznamka: null, zdroj: "rucne", ...dalsi,
    }));
  };
})(window);
