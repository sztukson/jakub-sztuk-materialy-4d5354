(() => {
  const root = document.documentElement;
  const $ = (s, c = document) => c.querySelector(s), $$ = (s, c = document) => [...c.querySelectorAll(s)];

  /* ── 1. Rzeczy, które działają zawsze (także bez GSAP i przy ograniczonym ruchu) ── */

  // Pasek postępu.
  const prog = $('.prog');
  let tick = false;
  // Etap 18: wysokość liczona tylko przy zmianie rozmiaru (bez odczytu layoutu w każdej klatce) + etykieta z procentami.
  const pct = document.createElement('span'); pct.className = 'prog-p'; pct.setAttribute('aria-hidden', 'true');
  prog.after(pct);
  let maxY = 1, lastP = -1, pw = 34;
  const mierz = () => { maxY = Math.max(1, root.scrollHeight - innerHeight); };
  const setProg = () => {
    tick = false; const f = Math.min(1, Math.max(0, scrollY / maxY));
    prog.style.transform = 'scaleX(' + f + ')';
    const p = Math.round(f * 100);
    if (p !== lastP) { lastP = p; pct.textContent = p + '%'; pct.classList.toggle('on', p > 0); pw = pct.offsetWidth || pw; }
    pct.style.transform = 'translate3d(' + Math.max(0, Math.min(f * innerWidth - pw, innerWidth - pw - 8)) + 'px,0,0)';
  };
  const zaplanuj = () => { if (!tick) { tick = true; requestAnimationFrame(setProg); } };
  addEventListener('scroll', zaplanuj, { passive: true });
  addEventListener('resize', () => { mierz(); zaplanuj(); });
  if ('ResizeObserver' in window) new ResizeObserver(() => { mierz(); zaplanuj(); }).observe(document.body);
  mierz(); setProg();

  // Podświetlenie bieżącej sekcji w nawigacji.
  const links = new Map($$('.bar nav a').map(a => [a.getAttribute('href').slice(1), a]));
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting) return;
      links.forEach(a => { a.classList.remove('on'); a.removeAttribute('aria-current'); });
      const a = links.get(e.target.id); if (a) { a.classList.add('on'); a.setAttribute('aria-current', 'true'); }
    }), { rootMargin: '-45% 0px -55% 0px' });
    links.forEach((a, id) => { const s = document.getElementById(id); if (s) io.observe(s); });
  }

  // Suwaki porównania (scena robocza / gotowy kadr, przed / po): mysz, palec, klawiatura. Ukryte (hidden) pomijamy.
  root.classList.add('cmp-on');
  const suwaki = $$('.cmp').filter(c => !c.hidden && $('input', c)).map(cmp => {
    const inp = $('input', cmp), s = { cmp, inp, stop: () => {} };
    inp.addEventListener('input', () => { s.stop(); cmp.style.setProperty('--x', inp.value + '%'); });
    // Przeciąganie w dowolnym miejscu kadru (na iPhonie natywny suwak reaguje tylko na uchwyt). Pionowy gest przewija stronę.
    let drag = false;
    const put = e => { const r = cmp.getBoundingClientRect(); inp.value = (e.clientX - r.left) / r.width * 100; inp.dispatchEvent(new Event('input')); };
    cmp.addEventListener('dragstart', e => e.preventDefault());
    cmp.addEventListener('pointerdown', e => { if (e.button) return; drag = true; if (e.pointerType === 'mouse') { cmp.setPointerCapture(e.pointerId); put(e); } });
    cmp.addEventListener('pointermove', e => { if (drag) put(e); });
    ['pointerup', 'pointercancel'].forEach(t => cmp.addEventListener(t, () => { drag = false; }));
    cmp.addEventListener('click', put);
    return s;
  });
  const mo = suwaki.find(s => s.cmp.closest('#mocap'));

  // Etap 19: przeglądarka kadrów w miejscu (galeria z a.lupa): jeden duży kadr, strzałki, ←/→, przeciąganie,
  // licznik, pasek miniatur; płynne przenikanie; ładowany tylko bieżący i następny kadr w pełnej jakości.
  $$('.galeria').forEach(g => {
    const linki = $$('a.lupa', g); if (!linki.length) return;
    const wrap = g.parentElement;
    const st = document.createElement('div'); st.className = 'przeg'; st.tabIndex = 0;
    st.setAttribute('role', 'region'); st.setAttribute('aria-label', 'Kadry z filmu, przewijaj strzałkami');
    const w0 = +linki[0].dataset.w || 16, h0 = +linki[0].dataset.h || 9;
    st.style.aspectRatio = w0 + ' / ' + h0; st.style.maxWidth = w0 + 'px';
    st.innerHTML = '<img class="pz-a on" alt="" decoding="async"><img class="pz-b" alt="" decoding="async">' +
      '<button type="button" class="pz-p" aria-label="Poprzedni kadr">‹</button><button type="button" class="pz-n" aria-label="Następny kadr">›</button>' +
      '<span class="pz-l" aria-live="polite"></span>';
    wrap.insertBefore(st, g); g.classList.add('pz-pasek');
    const [ia, ib] = $$('img', st), lic = $('.pz-l', st), n = linki.length;
    let i = -1, front = ia;
    const zaladuj = k => { const im = new Image(); im.decoding = 'async'; im.src = linki[(k + n) % n].dataset.duzy; };
    const pokaz = k => {
      k = (k + n) % n; if (k === i) return;
      const a = linki[k], back = front === ia ? ib : ia;
      back.alt = ($('img', a) || {}).alt || '';
      const zmien = () => { back.classList.add('on'); front.classList.remove('on'); front = back; };
      back.onload = zmien; back.src = a.dataset.duzy; if (back.complete && back.naturalWidth) { back.onload = null; zmien(); }
      i = k; lic.textContent = (k + 1) + ' / ' + n;
      linki.forEach((l, j) => { l.classList.toggle('on', j === k); l.setAttribute('aria-current', j === k ? 'true' : 'false'); });
      zaladuj(k + 1);
    };
    linki.forEach((a, k) => a.addEventListener('click', e => { e.preventDefault(); pokaz(k); }));
    $('.pz-p', st).addEventListener('click', () => pokaz(i - 1));
    $('.pz-n', st).addEventListener('click', () => pokaz(i + 1));
    st.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') { e.preventDefault(); pokaz(i - 1); } if (e.key === 'ArrowRight') { e.preventDefault(); pokaz(i + 1); } });
    let x0 = null;
    st.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; x0 = e.clientX; });
    st.addEventListener('pointerup', e => { if (x0 === null) return; const d = e.clientX - x0; x0 = null; if (Math.abs(d) > 40) pokaz(i + (d < 0 ? 1 : -1)); });
    st.addEventListener('pointercancel', () => { x0 = null; });
    // pierwszy kadr dopiero, gdy przeglądarka zbliża się do ekranu
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); pokaz(0); } }, { rootMargin: '600px 0px' });
      io.observe(st);
    } else pokaz(0);
  });

  // Pętle video w kaflach: data-petla="assets/petle/<slug>.mp4" (atrybut wpina wepnij-zasoby.py tylko, gdy plik istnieje).
  // Bez dźwięku, w pętli; gra, gdy kafel jest w kadrze, i po najechaniu; poza kadrem pauza. Przy ograniczonym ruchu tylko po najechaniu.
  // Błąd wczytania = film znika, zostaje okładka.
  const cicho = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const petle = $$('[data-petla]').map(k => {
    const img = $('img', k); if (!img) return null;
    const v = document.createElement('video');
    v.className = 'petla'; v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'none';
    ['muted', 'loop', 'playsinline'].forEach(a => v.setAttribute(a, ''));
    v.setAttribute('aria-hidden', 'true'); v.tabIndex = -1;
    v.poster = img.currentSrc || img.src;
    if (img.style.objectPosition) v.style.objectPosition = img.style.objectPosition;
    // Pliki z pasami (letterbox): powiększenie i przesunięcie, żeby pasy wyszły poza kadr (wartości liczy wepnij-zasoby.py).
    if (k.dataset.petlaKadr) { const [sk, ty] = k.dataset.petlaKadr.split(' '); v.style.scale = sk; v.style.translate = '0 ' + ty; }
    v.src = k.dataset.petla;
    const box = img.parentElement;
    if (getComputedStyle(box).position === 'static') box.style.position = 'relative';
    img.after(v);
    const p = { k, v, widac: false, kursor: false, zly: false };
    v.addEventListener('playing', () => v.classList.add('gra'));
    v.addEventListener('error', () => { p.zly = true; v.remove(); k.removeAttribute('data-petla'); });
    const host = k.closest('figure') || k;
    host.addEventListener('pointerenter', () => { p.kursor = true; graj(p); });
    host.addEventListener('pointerleave', () => { p.kursor = false; graj(p); });
    host.addEventListener('focusin', () => { p.kursor = true; graj(p); });
    host.addEventListener('focusout', () => { p.kursor = false; graj(p); });
    return p;
  }).filter(Boolean);
  function graj(p) {
    if (p.zly) return;
    const ma = !document.hidden && (p.kursor || (p.widac && !cicho));
    if (ma) { if (p.v.paused) { const r = p.v.play(); r && r.catch(() => {}); } }
    else if (!p.v.paused) p.v.pause();
  }
  if (petle.length && 'IntersectionObserver' in window) {
    const ioP = new IntersectionObserver(es => es.forEach(e => { const p = petle.find(x => x.k === e.target); if (!p) return; p.widac = e.isIntersecting; graj(p); }), { threshold: .35 });
    petle.forEach(p => ioP.observe(p.k));
  }
  document.addEventListener('visibilitychange', () => petle.forEach(graj));
  window.petle = petle;

  /* ── 2. Ruch: tylko z GSAP i bez prefers-reduced-motion ── */
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (calm || !window.gsap || !window.ScrollTrigger) { root.classList.remove('js'); return; }
  root.classList.add('js');
  window.ruchOK = true;
  gsap.registerPlugin(ScrollTrigger);
  const once = (trigger, start = 'top 86%') => ({ trigger, start, once: true });
  const CUT = 'power3.inOut';

  // Otwarcie: wiersze nazwiska wjeżdżają spod maski, portret odsłania się od dołu.
  gsap.timeline({ defaults: { ease: 'power3.out' } })
    .fromTo('.hero .ln>span', { yPercent: 110, y: 0 }, { yPercent: 0, duration: .95, stagger: .12 }, .1)
    .fromTo('.hero-img', { clipPath: 'inset(100% 0 0 0)', scale: 1.06 }, { clipPath: 'inset(0% 0 0 0)', scale: 1, duration: 1.2, ease: CUT, transformOrigin: '50% 100%' }, .15)
    .fromTo('.hero .lead,.hero .hero-act,.hero .dla', { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: .7, stagger: .1 }, .75);

  // Nagłówki h2: słowa wyjeżdżają spod maski jedno po drugim (jak hasło na okładce).
  $$('.over h2').forEach(h => {
    if ([...h.childNodes].some(n => n.nodeType === 1)) return;
    const slowa = h.textContent.split(' ');
    h.textContent = ''; h.classList.add('slowa');
    const inner = slowa.map((w, i) => {
      const m = document.createElement('span'), s = document.createElement('span');
      m.className = 'w'; s.textContent = w; m.appendChild(s); h.appendChild(m);
      if (i < slowa.length - 1) h.appendChild(document.createTextNode(' '));
      return s;
    });
    gsap.from(inner, { yPercent: 115, duration: .8, ease: 'power3.out', stagger: .07, scrollTrigger: once(h, 'top 90%') });
  });

  // Listy: wejście kaskadą, raz.
  [['.fakty li', .08], ['.obie .str', .18], ['.stack>*', .05], ['.skills li', .05], ['.aw li', .07], ['.kroki li', .14], ['.ludzie li', .1], ['.et li', .08], ['.nz-row li', .03], ['.odp li', .06], ['.lista li', .04], ['.dzialy a', .06], ['.wbx-liczby li', .1], ['.topy li', .1], ['.spoty li', .07]].forEach(([sel, st]) => {
    const groups = new Map();
    $$(sel).forEach(el => { const p = el.parentElement; groups.has(p) || groups.set(p, []); groups.get(p).push(el); });
    groups.forEach((els, p) => gsap.from(els, { y: 26, autoAlpha: 0, duration: .6, ease: 'power2.out', stagger: st, scrollTrigger: once(p), clearProps: 'transform,opacity,visibility' }));
  });
  $$('.pipe,.sklad-dop,.os-opis,.klamra,.ai-zd,.ai-sens,.blizej,.z-txt,.trzeci,.wst,.gr,.gr-opis,.rz-opis,.dop').forEach(el =>
    gsap.from(el, { y: 22, autoAlpha: 0, duration: .7, ease: 'power2.out', scrollTrigger: once(el, 'top 90%') }));

  // Fale: logotypy, karty firm i kafle wjeżdżają partiami, w kolejności rzędów (wyraźny ruch, nie kosmetyka).
  const ukryte = new Set();
  const DO = { autoAlpha: 1, x: 0, y: 0, scale: 1, rotate: 0, duration: .75, ease: 'power3.out', clearProps: 'transform' };
  const fala = (sel, from, st = .08) => {
    const els = $$(sel); if (!els.length) return;
    gsap.set(els, from); els.forEach(e => ukryte.add(e));
    ScrollTrigger.batch(els, { start: 'top 94%', once: true, interval: .12, onEnter: b => { b.forEach(e => ukryte.delete(e)); gsap.to(b, { ...DO, stagger: st, overwrite: 'auto' }); } });
  };
  fala('.studia li', { autoAlpha: 0, y: 60, x: -28 }, .1);
  fala('.loga>*', { autoAlpha: 0, x: -36 }, .07);
  fala('.lz li', { autoAlpha: 0, y: 40, scale: .8 }, .07);
  fala('.marki li', { autoAlpha: 0, y: 56, scale: .55 }, .045);
  fala('.inni', { autoAlpha: 0, x: -24 });
  fala('.just>figure,.row>figure,.kraje>li,.fin3 figure,.galeria figure', { autoAlpha: 0, y: 80, scale: .93 }, .09);
  fala('.tools>li', { autoAlpha: 0, y: 50 }, .09);
  fala('.wb-graf figure', { autoAlpha: 0, y: 60, scale: .9 }, .15);
  // Bezpiecznik: na samym dole strony wszystko, co jeszcze czeka, pokazuje się od razu.
  addEventListener('scroll', () => { if (ukryte.size && scrollY + innerHeight >= root.scrollHeight - 4) { gsap.to([...ukryte], { ...DO, stagger: .02 }); ukryte.clear(); } }, { passive: true });

  // Liczniki: liczby w faktach, składzie zespołu i wyświetleniach odliczają się od zera.
  const licznik = el => {
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let tn;
    while ((tn = w.nextNode()) && !/\d/.test(tn.nodeValue));
    if (!tn) return;
    const t = tn.nodeValue, m = t.match(/\d[\d\u00a0\u202f ]*\d|\d/), raw = m[0], n = +raw.replace(/\D/g, ''), grp = /[\u00a0\u202f ]/.test(raw);
    const pre = t.slice(0, m.index), post = t.slice(m.index + raw.length);
    const fmt = v => grp ? String(v).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0') : String(v);
    const o = { v: 0 }; tn.nodeValue = pre + fmt(0) + post;
    gsap.to(o, { v: n, duration: n > 100 ? 1.8 : 1.2, ease: 'power2.out', scrollTrigger: once(el, 'top 92%'),
      onUpdate: () => { tn.nodeValue = pre + fmt(Math.round(o.v)) + post; }, onComplete: () => { tn.nodeValue = t; } });
  };
  $$('.fakty strong,.ludzie strong,.topy strong').forEach(licznik);

  // Kadry: odsłonięcie jak cięcie, obraz w środku lekko dojeżdża (kafle reklam mają falę, więc bez cięcia).
  $$('.kd').forEach(k => {
    if (k.matches('.just>figure')) return;
    const img = $('img', k), tl = gsap.timeline({ scrollTrigger: once(k, 'top 88%') });
    tl.fromTo(k, { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: .95, ease: CUT, clearProps: 'clipPath' });
  });

  // Osie (kariera i rozwój działu): po wejściu całej osi w widok animacja odgrywa się SAMA, raz (ok. 2,6 s), i zostaje na finale.
  // Każdy etap jest klikalny: klik podświetla kropkę i opis etapu (w osi działu licznik pokazuje liczbę osób, jeśli jest podana).
  const NS = 'http://www.w3.org/2000/svg';
  const krzywa = (ol, o) => {
    if (!ol) return () => {};
    const lis = $$(':scope>li', ol), n = lis.length, H = o.h, T = 2.6;
    if (n < 2 || lis[n - 1].offsetTop !== lis[0].offsetTop) return () => {};
    ol.classList.add('krz'); ol.style.setProperty('--krz-h', H + 'px');
    const f = t => (Math.exp(o.k * t) - 1) / (Math.exp(o.k) - 1), y = t => H - 10 - (H - 30) * f(t);
    let d = ''; for (let i = 0; i <= 60; i++) { const t = i / 60; d += (i ? 'L' : 'M') + (t * 1000).toFixed(1) + ' ' + y(t).toFixed(1); }
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'krz-svg'); svg.setAttribute('viewBox', `0 0 1000 ${H}`); svg.setAttribute('preserveAspectRatio', 'none'); svg.setAttribute('aria-hidden', 'true');
    svg.style.height = H + 'px'; svg.style.top = (o.top || 0) + 'px';
    const svg2 = svg.cloneNode(); svg2.classList.add('linia');
    const cien = document.createElementNS(NS, 'path'), lin = document.createElementNS(NS, 'path');
    cien.setAttribute('d', d); lin.setAttribute('d', d); cien.setAttribute('class', 'cien'); svg.appendChild(cien); svg2.appendChild(lin);
    // linia odsłania się od lewej (clip-path), bez kreskowania: działa przy każdej szerokości
    svg2.style.clipPath = 'inset(-20px 100% -20px -20px)';
    ol.prepend(svg2); ol.prepend(svg);
    const pkt = lis.map((li, i) => {
      const e = document.createElement('button'); e.type = 'button'; e.className = 'pkt';
      e.setAttribute('aria-label', 'Pokaż etap: ' + ($('b', li) ? $('b', li).textContent : i + 1));
      e.style.setProperty('--h', (H - y(i / n) + (o.dol || 0)) + 'px'); if (o.d) e.style.setProperty('--d', o.d(i, n) + 'px');
      li.prepend(e); return e;
    });
    let licz, lStrong, lSpan;
    if (o.licz) {
      licz = document.createElement('div'); licz.className = 'licz'; licz.setAttribute('aria-live', 'polite');
      licz.innerHTML = '<strong></strong><span></span>'; ol.prepend(licz);
      lStrong = $('strong', licz); lSpan = $('span', licz);
    }
    const liczba = v => { if (licz) { lStrong.textContent = v; lSpan.textContent = o.slowo(v); } };
    const ustaw = k => {
      lis.forEach((li, i) => { li.classList.toggle('on', i === k); pkt[i].setAttribute('aria-pressed', i === k); });
      if (!licz) return;
      const em = $('em', lis[k]), m = em && em.textContent.match(/\d+/);
      if (m) liczba(+m[0]); else { lStrong.textContent = ''; lSpan.textContent = $('b', lis[k]) ? $('b', lis[k]).textContent : ''; }
    };
    const tresc = lis.map(li => [...li.children].filter(c => !c.classList.contains('pkt')));
    gsap.set(pkt, { scaleY: 0, autoAlpha: 0 }); gsap.set(tresc.flat(), { autoAlpha: 0, y: 18 });
    if (licz) liczba(o.licz[0]);
    const lp = { v: 0 };
    const tl = gsap.timeline({ paused: true, onComplete: () => ustaw(n - 1) });
    tl.to(svg2, { clipPath: 'inset(-20px 0% -20px -20px)', duration: T, ease: 'none' }, 0);
    if (licz) tl.to(lp, { v: 1, duration: T, ease: 'none', onUpdate: () => liczba(Math.round(o.licz[0] + (o.licz[1] - o.licz[0]) * f(lp.v))) }, 0);
    pkt.forEach((p, i) => {
      const t0 = T * i / (n - 1) * .97;
      tl.to(p, { scaleY: 1, autoAlpha: 1, duration: .45, ease: 'back.out(2.2)', onStart: () => lis.forEach((li, j) => li.classList.toggle('on', j === i)) }, t0);
      tl.to(tresc[i], { autoAlpha: 1, y: 0, duration: .5, ease: 'power2.out', clearProps: 'transform,opacity,visibility' }, t0 + .05);
    });
    const st = ScrollTrigger.create({ trigger: ol, start: o.start || 'bottom 96%', once: true, onEnter: () => tl.play() });
    const klik = i => () => { if (tl.progress() < 1) tl.progress(1); ustaw(i); };
    const sluch = lis.map((li, i) => { const h = klik(i); pkt[i].addEventListener('click', h); li.addEventListener('click', h); return h; });
    return () => { st.kill(); tl.kill(); svg.remove(); svg2.remove(); licz && licz.remove(); pkt.forEach(e => e.remove());
      lis.forEach((li, i) => { li.removeEventListener('click', sluch[i]); li.classList.remove('on'); });
      ol.classList.remove('krz'); gsap.set(tresc.flat(), { clearProps: 'all' }); };
  };
  // Węższe okna (bez krzywej): etapy wskakują po kolei i też są klikalne.
  const prosta = ol => {
    if (!ol) return () => {};
    const lis = $$(':scope>li', ol);
    const ustaw = k => lis.forEach((li, i) => li.classList.toggle('on', i === k));
    const sl = lis.map((li, i) => { const h = () => ustaw(i); li.addEventListener('click', h); li.tabIndex = 0;
      li.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); h(); } }); return h; });
    const tw = gsap.from(lis, { y: 30, autoAlpha: 0, scale: .9, duration: .6, ease: 'back.out(1.6)', stagger: .12, scrollTrigger: once(ol), clearProps: 'transform,opacity,visibility', onComplete: () => ustaw(lis.length - 1) });
    return () => { tw.scrollTrigger && tw.scrollTrigger.kill(); tw.kill(); lis.forEach((li, i) => { li.removeEventListener('click', sl[i]); li.classList.remove('on'); }); gsap.set(lis, { clearProps: 'all' }); };
  };
  const osob = v => v === 1 ? 'osoba' : (v % 10 >= 2 && v % 10 <= 4 && (v % 100 < 12 || v % 100 > 14)) ? 'osoby' : 'osób';

  // Cięcie z głowicą odtwarzania (jak w decku z 16.12): sekcja wchodzi jak następny klip na osi.
  // Kadr odsłania się od prawej do lewej, a żółta głowica jedzie po krawędzi cięcia.
  $$('.cut').forEach(sec => {
    const ph = document.createElement('i'); ph.className = 'ph'; ph.setAttribute('aria-hidden', 'true'); sec.appendChild(ph);
    gsap.timeline({ scrollTrigger: once(sec, 'top 82%') })
      .fromTo(sec, { clipPath: 'inset(0 0 0 100%)' }, { clipPath: 'inset(0 0 0 0%)', duration: .95, ease: 'expo.inOut', clearProps: 'clipPath' }, 0)
      .fromTo(ph, { left: '100%', autoAlpha: 1 }, { left: '0%', duration: .95, ease: 'expo.inOut' }, 0)
      .to(ph, { autoAlpha: 0, duration: .2 }, .8);
  });

  // Kanały Well Be Studio: paski rosną do swoich wartości.
  // Well Be Studio: nagłówki kanałów wjeżdżają jak paski na osi, liczby i najchętniej oglądane kaskadą.
  $$('.kanal-h').forEach(h => gsap.from(h, { clipPath: 'inset(0 100% 0 0)', duration: .9, ease: CUT, clearProps: 'clipPath', scrollTrigger: once(h, 'top 88%') }));
  $$('.wb-logo,.znak .duo').forEach(l => gsap.from(l, { y: 18, autoAlpha: 0, duration: .8, ease: 'power2.out', scrollTrigger: once(l, 'top 90%') }));

  // Suwak: scena robocza zamienia się w gotowy kadr ze scrollem; dotknięcie przejmuje sterowanie.
  if (mo) {
    const o = { x: 8 };
    let auto = true;
    const st = gsap.to(o, { x: 78, ease: 'none', onUpdate: () => { if (!auto) return; mo.cmp.style.setProperty('--x', o.x + '%'); mo.inp.value = o.x; },
      scrollTrigger: { trigger: mo.cmp, start: 'top 75%', end: 'bottom 75%', scrub: .3 } });
    mo.stop = () => { auto = false; mo.stop = () => {}; st.scrollTrigger && st.scrollTrigger.kill(); st.kill(); };
  }

  // Pomelo: kadry dochodzą jeden po drugim, tak jak rósł zespół. Szerokość kadrów się nie zmienia, więc nic się nie ucina.
  const tiles = $$('.t'), last = $('.p-foot span:last-child');
  const pomelo = scrollTrigger => {
    gsap.set(tiles.slice(1), { autoAlpha: 0, clipPath: 'inset(100% 0 0 0)' });
    if (last) gsap.set(last, { autoAlpha: 0 });
    const tl = gsap.timeline({ defaults: { ease: 'power2.out', duration: 1 }, scrollTrigger });
    tiles.slice(1).forEach((t, i) => tl.to(t, { autoAlpha: 1, clipPath: 'inset(0% 0 0 0)' }, i * .6));
    if (last) tl.to(last, { autoAlpha: 1, duration: .6 });
    tl.to({}, { duration: 1 });
  };

  const mm = gsap.matchMedia();
  mm.add('(min-width: 1101px)', () => {
    const k1 = krzywa($('.os'), { h: 150, k: 2.6 });
    const k2 = krzywa($('.wzrost'), { h: 170, k: 2.2, top: -194, dol: 28, d: (i, n) => 12 + i * 5, licz: [2, 13], slowo: osob });
    return () => { k1(); k2(); };
  });
  mm.add('(max-width: 1100px)', () => {
    const a = prosta($('.os')), b = prosta($('.wzrost'));
    return () => { a(); b(); };
  });
  mm.add('(min-width: 901px)', () => {
    // Biała treść nasuwa się na zielone otwarcie; otwarcie lekko odjeżdża w głąb.
    gsap.to('.hero-txt', { y: -70, autoAlpha: .25, ease: 'none', scrollTrigger: { trigger: '.over', start: 'top bottom', end: 'top 60px', scrub: true } });
    gsap.to('.hero-img', { yPercent: 6, ease: 'none', scrollTrigger: { trigger: '.over', start: 'top bottom', end: 'top 60px', scrub: true } });
    pomelo({ trigger: '.track', start: 'top 60px', end: 'bottom bottom', scrub: .4 });
    // Karty: gdy wjeżdża następna, poprzednia cofa się jak klip pod klipem.
    // Etap 18: bez stosu kart (poprzednia karta nie blednie i nie chowa się pod następną).
  });
  mm.add('(max-width: 900px)', () => {
    // Telefon: bez przypinania; kadr dzieli się, gdy przechodzi przez ekran.
    pomelo({ trigger: '.strip', start: 'top 78%', end: 'top 18%', scrub: .4 });
  });

  document.fonts && document.fonts.ready.then(() => ScrollTrigger.refresh());
  addEventListener('load', () => ScrollTrigger.refresh());
})();
