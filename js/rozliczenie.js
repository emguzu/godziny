/* Godziny — ekran Rozliczenie (tylko właściciel): kafle, tabela, zaliczki, wykres SVG, zamknięcie miesiąca. */
(function () {
  'use strict';
  const G = window.G, esc = G.esc, S = G.S;
  const st = () => G.stan;
  const ymk = () => G.ymZ(st().rok, st().mies);
  const kw = n => G.lok.oko ? G.fmtZl(n) : '•••';
  const hh = n => G.fmtH(Math.round(n * 10) / 10);
  let podsProba = 0;

  function dane() {
    const k = ymk(), m = G.mies(k);
    const wiersze = G.rozlicz(S.prac, G.wpisyMies(k), m.zaliczki, S.ust), zywe = G.sumuj(wiersze);
    /* Miesiąc zamknięty: sumy grup i suma końcowa pochodzą z migawki zapisanej przy zamknięciu (stawki z tamtego dnia).
       Wierszy osób kontrakt nie zwraca, więc są liczone po obecnych stawkach — różnicę zgłaszamy na ekranie. */
    const mig = m.zamkniety ? zPods(st().rok, st().mies) : null;
    const zMig = o => { const x = {}; ['osob', 'podst', 'nadg_rob', 'nadg_week', 'wynagrodzenie', 'zaliczki'].forEach(n => { x[n] = +o[n] || 0; }); return x; };
    const maMig = !!(mig && mig.razem && mig.razem.podst != null);
    return {
      k: k, m: m, wiersze: wiersze, sm: maMig ? zMig(mig.razem) : zywe,
      sg: g => maMig && mig.grupy && mig.grupy[g] ? zMig(mig.grupy[g]) : G.sumuj(wiersze.filter(r => r.p.grupa === g)),
      rozni: maMig && (Math.abs(zywe.wynagrodzenie - (+mig.razem.wynagrodzenie || 0)) > 0.005 || Math.abs(zywe.zaliczki - (+mig.razem.zaliczki || 0)) > 0.005),
    };
  }
  function zPods(r, mi) { return S.pods && S.pods.miesiace.find(x => x.rok === r && x.miesiac === mi); }
  function roznica(teraz, bylo, nazwa) {
    if (!bylo) return '<small class="kaf-r">&nbsp;</small>';
    const p = (teraz - bylo) / bylo * 100;
    return '<small class="kaf-r">' + (p >= 0 ? '▲' : '▼') + ' ' + G.fmtLiczba(Math.abs(p), 1) + '% do ' + nazwa + '</small>';
  }

  function tabela(d) {
    const u = S.ust, s = st();
    let h = '<div class="tab-w druk"><table class="tab tab-roz"><caption class="tylko-druk">Rozliczenie: ' + G.fmtMies(s.rok, s.mies) + '</caption><thead><tr><th>Pracownik</th><th class="l">Stawka</th><th class="l">Podst. h</th><th class="l">Nadg. h ×' + G.fmtH(u.mnoznik_nadg) + '</th><th class="l">Weekend h ×' + G.fmtH(u.mnoznik_weekend) + '</th><th class="l">Wynagrodzenie</th><th class="l">Zaliczki</th><th class="l">Do wypłaty</th></tr></thead>';
    G.GRUPY.forEach(g => {
      const w = d.wiersze.filter(r => r.p.grupa === g); if (!w.length) return;
      const sg = d.sg(g), zw = s.zwin.has(g);
      h += '<tbody><tr class="t-gr"><th colspan="2"><button type="button" class="lnk zwij" data-a="zwin" data-v="' + g + '" aria-expanded="' + !zw + '"><i class="troj' + (zw ? '' : ' otw') + '"></i>' + G.GRUPA_N[g] + ' <small>' + w.length + '</small></button></th><td class="l">' + hh(sg.podst) + '</td><td class="l nadg">' + hh(sg.nadg_rob) + '</td><td class="l nadg">' + hh(sg.nadg_week) + '</td><td class="l">' + kw(sg.wynagrodzenie) + '</td><td class="l">' + kw(sg.zaliczki) + '</td><td class="l"><b>' + kw(sg.wynagrodzenie - sg.zaliczki) + '</b></td></tr>';
      if (!zw) w.forEach(r => {
        h += '<tr class="' + (r.wyn == null ? 'bez-st' : '') + '"><th scope="row"><button type="button" class="lnk" data-a="osobaZRozl" data-v="' + r.p.id + '">' + esc(G.nazwa(r.p)) + '</button></th><td class="l">' + (r.p.stawka == null ? '—' : G.lok.oko ? G.fmtLiczba(r.p.stawka, 2) : '•••') + '</td><td class="l">' + hh(r.podst) + '</td><td class="l nadg">' + (r.rob ? hh(r.rob) : '') + '</td><td class="l nadg">' + (r.week ? hh(r.week) : '') + '</td><td class="l">' + (r.wyn == null ? '—\u00a0zł' : kw(r.wyn)) + '</td>' +
          '<td class="l"><button type="button" class="lnk lnk-zal" data-a="zaliczki" data-v="' + r.p.id + '" aria-label="Zaliczki: ' + esc(G.nazwa(r.p)) + '">' + (r.zal ? kw(r.zal) : '+') + '</button></td><td class="l"><b>' + (r.wyn == null ? '—\u00a0zł' : kw(r.doWyp)) + '</b></td></tr>';
      });
      h += '</tbody>';
    });
    return h + '<tfoot><tr class="t-sum"><th colspan="2">Razem</th><td class="l">' + hh(d.sm.podst) + '</td><td class="l">' + hh(d.sm.nadg_rob) + '</td><td class="l">' + hh(d.sm.nadg_week) + '</td><td class="l">' + kw(d.sm.wynagrodzenie) + '</td><td class="l">' + kw(d.sm.zaliczki) + '</td><td class="l">' + kw(d.sm.wynagrodzenie - d.sm.zaliczki) + '</td></tr></tfoot></table></div>';
  }
  function karty(d) {
    let h = '';
    G.GRUPY.forEach(g => {
      const w = d.wiersze.filter(r => r.p.grupa === g); if (!w.length) return;
      const sg = d.sg(g);
      h += '<section class="gr"><h2 class="gr-n">' + G.GRUPA_N[g] + ' · ' + kw(sg.wynagrodzenie - sg.zaliczki) + '</h2><ul class="wiersze">' + w.map(r =>
        '<li class="w karta-r' + (r.wyn == null ? ' bez-st' : '') + '"><button type="button" class="w-gl" data-a="zaliczki" data-v="' + r.p.id + '"><span class="w-n">' + esc(G.nazwa(r.p)) + '<small>' + hh(r.podst) + '\u00a0h' + (r.rob + r.week ? ' <em>+' + hh(r.rob + r.week) + '</em>' : '') + (r.zal ? ' · zaliczki ' + kw(r.zal) : '') + '</small></span><span class="w-g"><small>Do wypłaty</small><b>' + (r.wyn == null ? '—\u00a0zł' : kw(r.doWyp)) + '</b></span></button></li>').join('') + '</ul></section>';
    });
    return h;
  }

  function wykres(el) {
    const ms = (S.pods && S.pods.miesiace || []).slice(-12), s = st();
    if (!ms.length) { el.innerHTML = '<p class="notka">' + (navigator.onLine ? 'Brak danych do wykresu' : 'Wykres wymaga połączenia z internetem') + '</p>'; return; }
    const W = Math.max(280, el.clientWidth), H = G.komp ? 280 : 220, gt = 26, gb = 26, tryb = s.wykres;
    const d = ms.map(m => { const r = m.razem || {}; return tryb === 'h' ? [+r.podst || 0, +r.nadg_rob || 0, +r.nadg_week || 0] : [+r.wynagrodzenie || 0, 0, 0]; });
    const sumy = d.map(x => x[0] + x[1] + x[2]), max = Math.max(1, Math.max.apply(null, sumy)), krok = W / Math.max(ms.length, 6), bw = Math.min(46, krok * 0.66), ph = H - gt - gb;
    /* Wąski ekran: etykiety wartości nad 12 słupkami nachodziłyby na siebie, więc zostaje tylko wybrany miesiąc (reszta jest w tabeli „Dane wykresu"). */
    const iw = ms.findIndex(m => m.rok === s.rok && m.miesiac === s.mies), ciasno = krok < 44, zEtykieta = i => !ciasno || i === (iw >= 0 ? iw : ms.length - 1);
    const kol = ['var(--series)', 'var(--signal)', 'var(--series-3)'];
    let svg = '<line x1="0" x2="' + W + '" y1="' + (H - gb + 0.5) + '" y2="' + (H - gb + 0.5) + '" stroke="var(--line)" stroke-width="1.5"/>';
    ms.forEach((m, i) => {
      const x = krok * i + (krok - bw) / 2, wybr = m.rok === s.rok && m.miesiac === s.mies; let y = H - gb;
      svg += '<g opacity="' + (wybr ? 1 : 0.55) + '">';
      d[i].forEach((v, j) => { if (!v) return; const hgt = v / max * ph; y -= hgt; svg += '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + Math.max(0, hgt - 1).toFixed(1) + '" fill="' + kol[j] + '"/>'; });
      svg += '</g>' + (zEtykieta(i) ? '<text x="' + Math.max(22, Math.min(W - 22, x + bw / 2)).toFixed(1) + '" y="' + (y - 7).toFixed(1) + '" text-anchor="middle" class="wy-w' + (wybr ? ' wy-b' : '') + '">' + (tryb === 'h' ? G.fmtLiczba(sumy[i], 0) : G.lok.oko ? G.fmtLiczba(sumy[i] / 1000, 0) : '•••') + '</text>' : '') +
        '<text x="' + (x + bw / 2).toFixed(1) + '" y="' + (H - 7) + '" text-anchor="middle" class="wy-o' + (wybr ? ' wy-b' : '') + '">' + G.MIES[m.miesiac - 1].slice(0, 3) + '</text>';
    });
    const p = ms[0], o = ms[ms.length - 1];
    el.innerHTML = '<svg width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + (tryb === 'h' ? 'Godziny' : 'Wynagrodzenia') + ' w ostatnich ' + ms.length + ' miesiącach, od ' + G.fmtMies(p.rok, p.miesiac) + ' do ' + G.fmtMies(o.rok, o.miesiac) + '. Szczegóły w tabeli Dane wykresu.">' + svg + '</svg>';
  }
  function blokWykresu() {
    const s = st(), ms = (S.pods && S.pods.miesiace || []).slice(-12);
    return '<section class="karta wy bez-druku"><div class="wy-g"><h2>Porównanie miesięcy</h2>' + G.seg('Wykres', 'wykres', [['h', 'Godziny'], ['zl', 'Kwoty']], s.wykres) + '</div><div id="wykres"></div>' +
      '<p class="legenda">' + (s.wykres === 'h' ? '<span><i style="background:var(--series)"></i> podstawowe</span><span><i style="background:var(--signal)"></i> nadgodziny</span><span><i style="background:var(--series-3)"></i> weekend</span>' : '<span><i style="background:var(--series)"></i> wynagrodzenia, tys. zł</span>') + '</p>' +
      '<details class="wy-d"><summary>Dane wykresu</summary><div class="tab-w"><table class="tab tab-m"><thead><tr><th>Miesiąc</th><th class="l">Podst.</th><th class="l">Nadg.</th><th class="l">Weekend</th><th class="l">Wynagrodzenia</th></tr></thead><tbody>' +
      ms.map(m => { const r = m.razem || {}; return '<tr><th scope="row">' + (m.zamkniety ? G.ik('klodka') : '') + G.fmtMies(m.rok, m.miesiac) + '</th><td class="l">' + hh(+r.podst || 0) + '</td><td class="l">' + hh(+r.nadg_rob || 0) + '</td><td class="l">' + hh(+r.nadg_week || 0) + '</td><td class="l">' + kw(+r.wynagrodzenie || 0) + '</td></tr>'; }).join('') + '</tbody></table></div></details></section>';
  }

  const R = G.widoki.rozl = {
    wejscie() { G.wczytajPods(); },
    render() {
      if (!G.wlasciciel()) return '';
      const s = st(), d = dane(), m = G.potrzebny(d.k), zam = m.zamkniety;
      if (!S.pods && Date.now() - podsProba > 20000) { podsProba = Date.now(); G.wczytajPods(); }
      let h = G.naglMies('<button type="button" class="b b-ik bez-druku" data-a="oko" aria-pressed="' + !G.lok.oko + '" aria-label="' + (G.lok.oko ? 'Ukryj kwoty' : 'Pokaż kwoty') + '">' + G.ik(G.lok.oko ? 'oko' : 'okoOff') + '</button>') + G.paskiStanu(zam ? G.fmtMies(s.rok, s.mies) : null, m);
      if (!navigator.onLine && m.czas > 1) h += '<p class="notka">Stan z ' + G.fmtCzas(m.czas) + '</p>';
      if (G.laduje(m)) return h + G.szkielet(8);
      const pm = G.przesunMies(s.rok, s.mies, -1), pop = zPods(pm[0], pm[1]), po = pop && pop.razem, nz = G.MIES_D[pm[1] - 1];
      const ten = d.sm;
      const razem = (+ten.podst || 0) + (+ten.nadg_rob || 0) + (+ten.nadg_week || 0), nadg = (+ten.nadg_rob || 0) + (+ten.nadg_week || 0);
      const kaf = (et, w, r, dod) => '<div class="kaf-l"><small class="kaf-e">' + et + '</small><b>' + w + '</b>' + (dod || '') + r + '</div>';
      h += '<div class="kafle-l">' +
        kaf('Godziny razem', G.fmtLiczba(razem, 0) + '\u00a0h', roznica(razem, po && (+po.podst + +po.nadg_rob + +po.nadg_week), nz)) +
        kaf('Nadgodziny', G.fmtLiczba(nadg, 0) + '\u00a0h', roznica(nadg, po && (+po.nadg_rob + +po.nadg_week), nz), '<small class="kaf-r">robocze ' + hh(+ten.nadg_rob || 0) + ' · weekend ' + hh(+ten.nadg_week || 0) + '</small>') +
        kaf('Wynagrodzenia' + (zam ? '' : ' (szac.)'), kw(+ten.wynagrodzenie || 0), roznica(+ten.wynagrodzenie || 0, po && +po.wynagrodzenie, nz)) +
        kaf('Do wypłaty', kw((+ten.wynagrodzenie || 0) - (+ten.zaliczki || 0)), '<small class="kaf-r">zaliczki ' + kw(+ten.zaliczki || 0) + '</small>') + '</div>';
      const bezSt = d.wiersze.filter(r => r.wyn == null), br = G.braki(d.k, S.prac);
      if (bezSt.length) h += '<button type="button" class="pas pas-syg pas-b bez-druku" data-a="idz" data-v="prac">Brak stawki: ' + bezSt.length + ' ' + G.odm(bezSt.length, 'osoba', 'osoby', 'osób') + ' (' + esc(bezSt.slice(0, 3).map(r => G.nazwa(r.p)).join(', ')) + (bezSt.length > 3 ? '…' : '') + ')</button>';
      if (d.rozni) h += '<p class="pas pas-zamk"><span>Sumy pochodzą z rozliczenia zapisanego przy zamknięciu miesiąca. Wiersze osób są liczone po obecnych stawkach i zaliczkach, dlatego nie sumują się do tych kwot.</span></p>';
      if (br.length && !zam) h += '<button type="button" class="pas pas-syg pas-b bez-druku" data-a="idz" data-v="miesiac">Dni robocze bez wpisu: ' + br.length + ' (u ' + new Set(br.map(b => b.p.id)).size + ' ' + G.odm(new Set(br.map(b => b.p.id)).size, 'osoby', 'osób', 'osób') + ')</button>';
      h += '<div class="rozl-uk"><div class="rozl-t">' + (d.wiersze.length ? (G.komp ? tabela(d) : karty(d) + '<div class="tylko-druk">' + tabela(d) + '</div>') : '<div class="pusto"><p>Brak danych w tym miesiącu</p></div>') + '</div>' + blokWykresu() + '</div>';
      h += '<div class="stopka bez-druku"><button type="button" class="b b-dr" data-a="drukuj">' + G.ik('druk') + ' Drukuj / PDF</button>' + (zam ? '' : '<button type="button" class="b b-gl" data-a="zamkArkusz"' + (navigator.onLine ? '' : ' disabled title="Wymaga internetu"') + '>' + G.ik('klodka') + ' Zamknij miesiąc</button>') + '</div>';
      return h;
    },
    po(root) { const el = root.querySelector('#wykres'); if (el) wykres(el); },
    akcje: {
      oko() { G.lok.oko = !G.lok.oko; G.zapiszLok(); G.render(); },
      wykres(el) { st().wykres = el.dataset.v; G.render(); },
      zwin(el) { const z = st().zwin, g = el.dataset.v; if (z.has(g)) z.delete(g); else z.add(g); G.render(); },
      drukuj() { window.print(); },
      zaliczki(el) { arkuszRozl(el.dataset.v); },
      osobaZRozl(el) { const s = st(); s.osoba = el.dataset.v; G.idz('miesiac'); },
      zamkArkusz() { arkuszZamkniecia(); },
    },
  };

  function arkuszRozl(pid) {
    const p = G.prac(pid), s = st(), k = ymk(), t = new Date();
    const dom = k === G.ym(G.dzis()) ? G.dzis() : G.ymZ(s.rok, s.mies) + '-' + String(G.dniMies(s.rok, s.mies)).padStart(2, '0');
    let trwa = false; void t;
    G.arkusz({
      tytul: () => esc(G.nazwa(p)) + '<small>' + G.fmtMies(s.rok, s.mies) + '</small>',
      tresc() {
        const d = dane(), r = d.wiersze.find(x => x.p.id === pid) || { podst: 0, rob: 0, week: 0, zal: 0, wyn: null }, zal = d.m.zaliczki.filter(z => z.pracownik_id === pid), zam = d.m.zamkniety;
        const wr = (a, b, kl) => '<div class="dl-w ' + (kl || '') + '"><dt>' + a + '</dt><dd>' + b + '</dd></div>';
        let h = '<dl class="dl">' + wr('Stawka', p.stawka == null ? 'brak' : (G.lok.oko ? G.fmtLiczba(p.stawka, 2) : '•••') + '\u00a0zł/h') + wr('Godziny podstawowe', hh(r.podst) + '\u00a0h') + wr('Nadgodziny ×' + G.fmtH(S.ust.mnoznik_nadg), hh(r.rob) + '\u00a0h') + wr('Weekend ×' + G.fmtH(S.ust.mnoznik_weekend), hh(r.week) + '\u00a0h') +
          wr('Wynagrodzenie', r.wyn == null ? '—\u00a0zł' : kw(r.wyn)) + wr('Zaliczki', kw(r.zal)) + wr('Do wypłaty', r.wyn == null ? '—\u00a0zł' : kw(r.doWyp), 'dl-s') + '</dl><h3>Zaliczki</h3>';
        h += zal.length ? '<ul class="lista-kr">' + zal.map(z => '<li><span>' + G.fmtDK(z.dzien) + (z.opis ? ' · ' + esc(z.opis) : '') + '</span><b>' + kw(z.kwota) + '</b>' + (zam ? '' : '<button type="button" class="b b-ik b-zle" data-a="usunZal" data-v="' + z.id + '" aria-label="Usuń zaliczkę ' + G.fmtZl(z.kwota) + '">' + G.ik('kosz') + '</button>') + '</li>').join('') + '</ul>' : '<p class="notka">Brak zaliczek w tym miesiącu</p>';
        if (!zam) h += '<form class="form-zal" data-a-submit="dodajZal"><div class="pola2"><label class="pole"><span>Kwota zł</span><input name="kwota" data-f="zk" data-zach inputmode="decimal" autocomplete="off" required></label><label class="pole"><span>Data</span><input name="dzien" data-f="zd" data-zach type="date" value="' + dom + '" min="' + k + '-01" max="' + k + '-' + String(G.dniMies(s.rok, s.mies)).padStart(2, '0') + '" required></label></div><label class="pole"><span>Notatka</span><input name="opis" data-f="zo" data-zach maxlength="80" autocomplete="off"></label><button type="submit" class="b b-64 b-gl">' + G.ik('plus') + ' Dodaj zaliczkę</button></form>';
        return h;
      },
      akcje: {
        async usunZal(el, e, a) {
          const m = G.mies(k), z = m.zaliczki.find(x => x.id === el.dataset.v); if (!z) return;
          if (!await G.wykonaj('godz_zaliczka_usun', { p_id: z.id }, 'Nie udało się usunąć zaliczki')) return;
          m.zaliczki = m.zaliczki.filter(x => x !== z); G.render(); G.wczytajPods();
          G.toast('Usunięto zaliczkę ' + G.fmtZl(z.kwota), async () => { const j = await G.wykonaj('godz_zaliczka_zapisz', { p_dane: { pracownik_id: z.pracownik_id, dzien: z.dzien, kwota: z.kwota, opis: z.opis } }); if (j) { j.zaliczka.kwota = +j.zaliczka.kwota; G.mies(k).zaliczki.push(j.zaliczka); G.render(); } });
        },
      },
      async wyslanie(e, a) {
        const f = e.target, kwota = G.liczba(f.kwota.value), dz = f.dzien.value;
        const dzOk = /^\d{4}-\d{2}-\d{2}$/.test(dz) && !G.zamkniety(dz);
        f.kwota.classList.toggle('zle', !(kwota > 0)); f.dzien.classList.toggle('zle', !dzOk);
        if (!(kwota > 0) || !dzOk || trwa) return;
        trwa = true;
        const j = await G.wykonaj('godz_zaliczka_zapisz', { p_dane: { pracownik_id: pid, dzien: dz, kwota: kwota, opis: f.opis.value.trim() } }, 'Nie udało się dodać zaliczki');
        trwa = false;
        if (!j) return;
        const z = j.zaliczka; z.kwota = +z.kwota; z.dzien = String(z.dzien).slice(0, 10);
        G.mies(G.ym(z.dzien)).zaliczki.push(z);
        f.reset(); f.dzien.value = dom; G.render(); G.wczytajPods(); G.toast('Dodano zaliczkę ' + G.fmtZl(z.kwota));
      },
    });
  }

  function arkuszZamkniecia() {
    const s = st(), k = ymk(), nazwa = G.fmtMies(s.rok, s.mies);
    let spr = false, pokaz = false, trwa = false;
    G.arkusz({
      tytul: 'Zamknięcie: ' + nazwa,
      tresc() {
        const d = dane(), br = G.braki(k, S.prac), bez = d.wiersze.filter(r => r.wyn == null).length, nw = S.kolejka.length, on = navigator.onLine;
        let h = '<ul class="lista-kr lista-spr"><li><span>Dni robocze bez wpisu</span><b>' + br.length + (br.length ? ' (u ' + new Set(br.map(b => b.p.id)).size + ' os.)' : '') + '</b>' + (br.length ? '<button type="button" class="b b-dr" data-a="pokaz" aria-expanded="' + pokaz + '">' + (pokaz ? 'Zwiń' : 'Pokaż') + '</button>' : '') + '</li>';
        if (pokaz) h += '<li class="lista-wew"><ul>' + br.slice(0, 60).map(b => '<li><button type="button" class="lnk" data-a="doDnia" data-v="' + b.d + '">' + esc(G.nazwa(b.p)) + ' · ' + G.fmtDK(b.d) + '</button></li>').join('') + (br.length > 60 ? '<li>… i ' + (br.length - 60) + ' kolejnych</li>' : '') + '</ul></li>';
        h += '<li><span>Osoby bez stawki</span><b>' + bez + '</b></li><li><span>Niewysłane zmiany</span><b>' + nw + '</b></li></ul>';
        if (nw) h += '<p class="blad" role="alert">Poczekaj na wysłanie zmian.</p>';
        if (!on) h += '<p class="blad" role="alert">Zamknięcie wymaga połączenia z internetem.</p>';
        h += '<p class="notka">Po zamknięciu stawki i kwoty tego miesiąca zostają zapisane na stałe, a wpisów nie da się zmieniać, dopóki nie otworzysz miesiąca ponownie.</p>' +
          '<label class="pole-spr"><input type="checkbox" class="pw" data-f="spr"' + (spr ? ' checked' : '') + '><span>Sprawdziłem braki</span></label>' +
          '<button type="button" class="b b-64 b-gl" data-a="zamkMies"' + (spr && !nw && on && !trwa ? '' : ' disabled') + '>Zamknij ' + nazwa + '</button>';
        return h;
      },
      zmiana(e, a) { if (e.target.dataset.f === 'spr') { spr = e.target.checked; a.odswiez(); } },
      akcje: {
        pokaz(el, e, a) { pokaz = !pokaz; a.odswiez(); },
        doDnia(el, e, a) { a.zamknij(); G.stan.dzien = el.dataset.v; G.stan.zazn.clear(); G.idz('dzien'); },
        async zamkMies(el, e, a) {
          trwa = true; a.odswiez();
          const j = await G.wykonaj('godz_zamknij_miesiac', { p_rok: s.rok, p_miesiac: s.mies }, 'Nie udało się zamknąć miesiąca');
          trwa = false;
          if (!j) { a.odswiez(); return; }
          G.mies(k).zamkniety = true; a.zamknij(); G.render(); G.wczytajPods();
          G.toast(nazwa.charAt(0).toUpperCase() + nazwa.slice(1) + ' zamknięty');
        },
      },
    });
  }
})();
