// Jednoduché testy výpočtů: node tests/test-stats.js
const S = require("../stats.js");
let chyb = 0;
function over(nazev, skutecne, ocekavane) {
  const ok = JSON.stringify(skutecne) === JSON.stringify(ocekavane);
  if (!ok) { chyb++; console.log(`✗ ${nazev}: vyšlo ${JSON.stringify(skutecne)}, čekáno ${JSON.stringify(ocekavane)}`); }
  else console.log(`✓ ${nazev}`);
}

const knihy = [
  { nazev: "A", pocet_stran: 300, datum_zahajeni: "2026-01-01", datum_dokonceni: "2026-01-10", stav: "doctena", odhad: false },
  { nazev: "B", pocet_stran: 100, datum_zahajeni: "2026-02-01", datum_dokonceni: "2026-02-01", stav: "doctena", odhad: false },
  { nazev: "C", pocet_stran: 200, datum_zahajeni: null, datum_dokonceni: "2026-02-15", stav: "doctena", odhad: true },
  { nazev: "D", pocet_stran: 400, datum_zahajeni: "2026-03-01", datum_dokonceni: null, stav: "rozečtena", odhad: false },
];

over("dny čtení A", S.dnyCteni(knihy[0]), 10);
over("dny čtení B (1 den)", S.dnyCteni(knihy[1]), 1);
over("dny čtení C bez začátku", S.dnyCteni(knihy[2]), null);
over("rychlost A", S.rychlost(knihy[0]), 30);
over("rychlost C bez začátku", S.rychlost(knihy[2]), null);

const s = S.souhrn(knihy);
over("souhrn počet knih", s.knih, 3);
over("souhrn strany", s.stran, 600);
over("souhrn prům. rychlost (400 stran / 11 dní)", Math.round(s.prumernaRychlost * 10) / 10, 36.4);
over("souhrn prům. doba čtení", Math.round(s.prumernaDobaCteni * 10) / 10, 5.5);

const p = S.prehledVCasu(knihy);
over("přehled 2026 knihy", p.roky["2026"].knih, 3);
over("přehled 2026-02 strany", p.mesice["2026-02"].stran, 300);

const e = S.extremy(knihy);
over("nejrychlejší je B", e.nejrychlejsi.nazev, "B");
over("nejpomalejší je A", e.nejpomalejsi.nazev, "A");
over("čtu D dní", S.ctuDni(knihy[3], "2026-03-11"), 11);

// Porovnání s předchozím obdobím
const por = S.porovnani(
  { knih: 10, stran: 3000, prumernaRychlost: 30, prumernaDobaCteni: 12 },
  { knih: 8, stran: 2000, prumernaRychlost: 25, prumernaDobaCteni: 15 }
);
over("porovnání: delta knih", por.knih.delta, 2);
over("porovnání: procenta knih", Math.round(por.knih.pct), 25);
over("porovnání: delta stran", por.stran.delta, 1000);
over("porovnání: procenta rychlosti", Math.round(por.prumernaRychlost.pct), 20);
over("porovnání: delta doby čtení", por.prumernaDobaCteni.delta, -3);
const porPrazdne = S.porovnani(
  { knih: 10, stran: 3000, prumernaRychlost: 30, prumernaDobaCteni: 12 },
  { knih: 0, stran: 0, prumernaRychlost: null, prumernaDobaCteni: null }
);
over("porovnání: chybějící průměr → null", porPrazdne.prumernaRychlost, null);
over("porovnání: dělení nulou → procenta null", porPrazdne.knih.pct, null);

// Srovnání ke stejnému dni v roce
over("dočtené v roce: celý rok", S.docteneVRoce(knihy, "2026").length, 3);
over("dočtené v roce: do 1. 2. včetně", S.docteneVRoce(knihy, "2026", "02-01").map((k) => k.nazev), ["A", "B"]);
over("dočtené v roce: jiný rok", S.docteneVRoce(knihy, "2025").length, 0);

// Tempo: letos málo knih → bere se ze všech
over("tempo z málo knih není letošní", S.tempo(knihy, "2026").letos, false);
over("tempo ze všech knih", Math.round(S.tempo(knihy, "2026").hodnota * 10) / 10, 36.4);
const vic = [...knihy, { nazev: "E", pocet_stran: 90, datum_zahajeni: "2026-03-01", datum_dokonceni: "2026-03-09", stav: "doctena" }];
over("tempo ze tří letošních knih", S.tempo(vic, "2026"), { hodnota: 490 / 20, letos: true });
over("tempo bez dat", S.tempo([], "2026"), { hodnota: null, letos: false });

// Odhad dočtení
over("odhad: 400 stran po 40 = 10 dní včetně prvního", S.odhadDocteni(knihy[3], 40, "2026-03-05"), "2026-03-10");
over("odhad už nastal → null", S.odhadDocteni(knihy[3], 40, "2026-03-10"), null);
over("odhad bez tempa → null", S.odhadDocteni(knihy[3], null, "2026-03-05"), null);
over("odhad bez počtu stran → null", S.odhadDocteni({ ...knihy[3], pocet_stran: null }, 40, "2026-03-05"), null);
over("odhad přes konec roku", S.odhadDocteni({ pocet_stran: 100, datum_zahajeni: "2026-12-28" }, 10, "2026-12-29"), "2027-01-06");

// Adresa obálky z Google Books se pro zobrazení zvětší, ostatní zůstanou
const O = require("../obalky.js");
over("obálka Google: větší a bez rohu", O.ostraAdresa("http://books.google.com/books/content?id=X&img=1&zoom=1&edge=curl&source=gbs_api"),
  "https://books.google.com/books/content?id=X&img=1&zoom=1&source=gbs_api&fife=w480");
over("obálka odjinud beze změny", O.ostraAdresa("https://covers.openlibrary.org/b/id/1-M.jpg"), "https://covers.openlibrary.org/b/id/1-M.jpg");
over("neplatná adresa beze změny", O.ostraAdresa("obrazek"), "obrazek");

console.log(chyb ? `\n${chyb} testů selhalo` : "\nVše prošlo");
process.exit(chyb ? 1 : 0);
