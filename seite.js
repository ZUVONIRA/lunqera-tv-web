const $ = (q, e = document) => e.querySelector(q), $$ = (q, e = document) => [...e.querySelectorAll(q)];

/* Wand aus Plakaten: jede Spalte dreifach, damit sie ohne Sprung endlos läuft */
const spalten = [[9, 5, 13, 17, 14], [2, 13, 6, 0, 16], [0, 8, 4, 15, 7], [3, 1, 19, 10, 17], [5, 14, 2, 16, 13], [4, 7, 1, 9, 3], [10, 0, 8, 5, 6], [7, 19, 2, 15, 1]];
$('#wand').innerHTML = spalten.map((s, i) => `<div class="spalte" style="--t:${[80, 64, 76, 58, 82, 68, 88, 72][i]}s">${[...s, ...s, ...s].map((n) => `<img src="${T.d}p${n}.webp" alt="" width="360" height="540">`).join('')}</div>`).join('');

/* Bereiche der App */
const bereiche = T.ber;
let jetzt = 0;
$('#wahl').innerHTML = bereiche.map(([, name], i) => `<button type="button" aria-pressed="${!i}"><span>${name}</span></button>`).join('');
const zeige = (box, datei) => {
  let img = $(`[data-f="${datei}"]`, box);
  if (!img) { img = new Image(); img.dataset.f = datei; img.alt = ''; img.src = `${/^(app|p)/.test(datei) ? T.d : 'b/'}${datei}.webp`; box.append(img); }
  const an = () => { if (box.dataset.soll !== datei) return; $$('img', box).forEach((x) => x.classList.toggle('an', x === img)); };
  box.dataset.soll = datei; img.decode().then(() => requestAnimationFrame(an), an);
};
function bereich(i) {
  jetzt = i; const [id, , , satz] = bereiche[i];
  zeige($('#tvbild'), `app-${id}-tv`); zeige($('#hbild'), `app-${id}-h`);
  zeige($('#schein'), `licht-${id}`);
  $('#satz').textContent = satz;
  $$('#wahl button').forEach((b, k) => b.setAttribute('aria-pressed', k === i));
}
const mitteRollen = (i) => { const w = $('#wahl'), b = $$('button', w)[i]; w.scrollTo({ left: b.offsetLeft - (w.clientWidth - b.offsetWidth) / 2, behavior: 'smooth' }); };
// Läuft von selbst durch, bis jemand selbst wählt
const ruhig = matchMedia('(prefers-reduced-motion:reduce)').matches;
let takt = 0, selbst = ruhig;
const weiter = () => { bereich((jetzt + 1) % bereiche.length); mitteRollen(jetzt); };
new IntersectionObserver(([x]) => { clearInterval(takt); const an = x.isIntersecting && !selbst; $('#wahl').classList.toggle('lauf', an); if (an) takt = setInterval(weiter, 4600); }, { threshold: 0.4 }).observe($('.buehne'));
$('#wahl').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  selbst = true; clearInterval(takt); $('#wahl').classList.remove('lauf'); const i = $$('#wahl button').indexOf(b); bereich(i); mitteRollen(i);
});
bereich(0);
$('#hier').addEventListener('click', () => demo(bereiche[jetzt][2]));

/* Vier Sender: vier kleine Videos, Ton nur aus einem */
const sender = ['game', 'city', 'castle', 'fox'].map((f, i) => [f, T.sender[i]]);
$('#vier').innerHTML = sender.map(([f, name]) => `<button type="button" aria-pressed="false" aria-label="${T.ton.replace('{{n}}', name)}"><video src="b/${f}.mp4" poster="b/${f}.webp" muted loop playsinline preload="none"></video><span class="ton"><svg viewBox="0 0 24 24"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM16 9.500l5 5M21 9.500l-5 5"/></svg><i></i><i></i><i></i><i></i></span><b>${name}</b></button>`).join('');
const videos = $$('#vier video'), ton = (n) => $$('#vier button').forEach((b, i) => {
  const an = i === n; videos[i].muted = !an; b.setAttribute('aria-pressed', an);
  if (an) videos[i].play().catch(() => {});
});
$('#vier').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) ton(b.getAttribute('aria-pressed') === 'true' ? -1 : $$('#vier button').indexOf(b)); });
new IntersectionObserver(([x]) => { if (x.isIntersecting) { if (!ruhig) videos.forEach((v) => v.play().catch(() => {})); } else { videos.forEach((v) => v.pause()); ton(-1); } }, { threshold: 0.15 }).observe($('#vier'));

/* Luna: Antworten, wie sie die App in der Demo gibt */
const gespraeche = T.luna;
$('#lfragen').innerHTML = gespraeche.map(([f]) => `<button type="button" aria-pressed="false">${f}</button>`).join('');
let uhr = 0;
function frag(i, sofort) {
  clearTimeout(uhr); const [f, a, was] = gespraeche[i], chat = $('#chat');
  $$('#lfragen button').forEach((b, k) => b.setAttribute('aria-pressed', k === i));
  const antwort = `<div class="sie">${a}</div>` + (Array.isArray(was) ? `<div class="treffer">${was.map((n) => `<img src="${T.d}p${n}.webp" alt="" width="360" height="540">`).join('')}</div>` : `<div class="sender"><img src="b/game.webp" alt="" width="640" height="360"><div><b>Sport 24 HD</b><span>${T.spiel}</span></div></div>`);
  chat.innerHTML = `<div class="ich">${f}</div>` + (sofort ? antwort : '');
  $('#kugel').classList.toggle('denkt', !sofort);
  if (!sofort) uhr = setTimeout(() => { $('#kugel').classList.remove('denkt'); chat.insertAdjacentHTML('beforeend', antwort); }, 1000);
}
$('#lfragen').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) frag($$('#lfragen button').indexOf(b)); });
frag(0, true);

$('#regler').addEventListener('input', (e) => $('#vgl').style.setProperty('--x', e.target.value + '%'));

/* Fernbedienung: steuert den kleinen Fernseher */
const titel = T.titel;
const mini = $('#mini'), film = $('#mfilm'); let fokus = 0;
$('#mreihe').innerHTML = titel.map(([n]) => `<img src="${T.d}p${n}.webp" alt="" width="360" height="540">`).join('');
function fokussiere(i) {
  fokus = (i + titel.length) % titel.length; const [n, name, art2] = titel[fokus], bilder = $$('#mreihe img');
  zeige($('#mbild'), `b${n}`); $('#mname').textContent = name; $('#mart').textContent = art2;
  bilder.forEach((b, k) => b.classList.toggle('an', k === fokus));
  const reihe = $('#mreihe'), platz2 = mini.clientWidth * 0.91, ziel = Math.min(0, Math.max(platz2 - reihe.scrollWidth, platz2 / 2 - bilder[fokus].offsetLeft - bilder[fokus].offsetWidth / 2));
  reihe.style.transform = `translateX(${ziel}px)`;
}
const stopp = () => { mini.classList.remove('laeuft'); film.pause(); };
function taste(r) {
  const an = mini.classList.contains('laeuft');
  if (r === 'ok') { if (an) return stopp(); const [, name, , f] = titel[fokus]; film.src = `probe/d/${f}.mp4`; $('.m-spielt span').textContent = name; mini.classList.add('laeuft'); film.play().catch(() => {}); return; }
  if (an) return stopp();
  fokussiere(fokus + (r === 'rechts' || r === 'runter' ? 1 : -1));
}
$('.hand .ring').addEventListener('click', (e) => { const b = e.target.closest('[data-r]'); if (b) { taste(b.dataset.r); navigator.vibrate?.(12); } });
fokussiere(0); addEventListener('resize', () => fokussiere(fokus));
new IntersectionObserver(([x]) => { if (!x.isIntersecting) stopp(); }).observe(mini);

/* Kopfzeile, Menü, helle Ansicht, Knopfleiste */
const kopf = $('#kopf'), zuMenue = () => { kopf.classList.remove('offen'); $('#mknopf').setAttribute('aria-expanded', 'false'); };
const rollen = () => kopf.classList.toggle('fest', scrollY > 40);
addEventListener('scroll', rollen, { passive: true }); rollen();
$('#mknopf').addEventListener('click', () => $('#mknopf').setAttribute('aria-expanded', kopf.classList.toggle('offen')));
$('.sprache summary').addEventListener('click', zuMenue);
$('#menue').addEventListener('click', zuMenue);
addEventListener('click', (e) => { if (!e.target.closest('#kopf') || e.target === kopf) zuMenue(); if (!e.target.closest('.sprache')) $('.sprache').open = false; });
addEventListener('keydown', (e) => { if (e.key === 'Escape') { zuMenue(); $('.sprache').open = false; } });
$('#licht').addEventListener('click', () => { const h = document.documentElement, hell = h.dataset.theme !== 'light'; if (hell) h.dataset.theme = 'light'; else delete h.dataset.theme; try { localStorage['lunqera.ansicht'] = hell ? 'hell' : 'dunkel'; } catch {} });
const sicht = new Set(), leiste = new IntersectionObserver((l) => { l.forEach((x) => (x.isIntersecting ? sicht.add(x.target) : sicht.delete(x.target))); $('#leiste').classList.toggle('da', !sicht.size); });
$$('main .knopf').forEach((b) => leiste.observe(b)); [$('.start'), $('.buehne'), $('.preise .tickets'), $('.hand .ring'), $('#vier'), $('#lfragen'), $('#chat'), $('#vgl'), $('footer')].forEach((x) => leiste.observe(x));
const pause = new IntersectionObserver((l) => l.forEach((x) => x.target.classList.toggle('pause', !x.isIntersecting)));
[$('.start'), $('.luna')].forEach((x) => pause.observe(x));

/* Demo: Handy = die App selbst im Handyrahmen, Fernseher = echte Bildschirme der Android-TV-App, mit der Fernbedienung verbunden */
const dlg = $('#demo'), platz = $('.d-platz'), geraet = $('.d-geraet'), dfilm = $('#dfilm');
let rahmen = null, art = 'h', pfad = '/', netz = null, ort = '', spur = [], filmUhr = 0;
const sende = (m) => rahmen?.contentWindow?.postMessage(m, '*'), schmal = () => innerWidth <= 600;
function passe() {
  if (!dlg.open) return;
  const r = platz.getBoundingClientRect(), tv = art === 'tv', voll = !tv && schmal(), hoch = innerWidth <= innerHeight, quer = !hoch && innerHeight < 520;
  const W = tv ? 1280 : voll ? r.width : 390, H = tv ? 720 : voll ? r.height : 844;
  const k = voll ? 1 : tv ? (hoch ? Math.min((r.width - 24) / W, (r.height - 372) / H) : quer ? Math.min((r.width - 250) / W, (r.height - 24) / H) : Math.min((r.width - 420) / W, (r.height - 60) / H)) : Math.min(1, (r.height - 50) / H);
  platz.classList.toggle('voll', voll); platz.classList.toggle('tv-an', tv); platz.classList.toggle('quer', quer);
  Object.assign(geraet.style, { width: W * k + 'px', height: H * k + 'px' }); geraet.style.setProperty('--r', tv ? '6px' : '36px');
  if (rahmen) Object.assign(rahmen.style, { width: W + 'px', height: H + 'px', transform: k === 1 ? '' : `scale(${k})` });
}
const pakete = {}, bilder = {};
const paket = (n) => (pakete[n] ||= fetch(`t/p${n}.json`).then((r) => r.json()).then((d) => { for (const i in d) bilder[i] = URL.createObjectURL(new Blob([Uint8Array.from(atob(d[i]), (c) => c.charCodeAt(0))], { type: 'image/webp' })); }));
const tvBild = async (i) => { if (!bilder[i]) await paket(netz.paket[i]); return bilder[i]; };
const vorladen = (i) => Object.values(netz.g[i] || {}).forEach((j) => { if (netz.g[j] && !bilder[j]) paket(netz.paket[j]); });
function tvFilm(f) {
  spur.push(ort); ort = 'film'; clearTimeout(filmUhr); dfilm.src = `probe/d/${f}.mp4`; dfilm.classList.add('an'); dfilm.play().catch(() => {});
}
function tvZeige(i, zurueck) {
  if (typeof i === 'string' && i.startsWith('F:')) return tvFilm(i.slice(2));
  if (!netz.g[i]) return;
  if (!zurueck && ort && ort !== i) { spur.push(ort); if (spur.length > 60) spur.shift(); }
  ort = i; clearTimeout(filmUhr); dfilm.classList.remove('an'); dfilm.pause();
  const b = new Image(); b.alt = '';
  tvBild(i).then((u) => { b.src = u; return b.decode(); }).catch(() => {}).then(() => { if (ort !== i || art !== 'tv') return; const alt = $$('.d-tv img'); $('.d-tv').append(b); requestAnimationFrame(() => b.classList.add('an')); setTimeout(() => alt.forEach((x) => x.remove()), 240); });
  vorladen(i);
  const f = netz.film?.[i]; if (f) { dfilm.src = `probe/d/${f}.mp4`; filmUhr = setTimeout(() => { dfilm.play().then(() => dfilm.classList.add('an')).catch(() => {}); }, 2200); }
}
function tvTaste(k) {
  const t = { ArrowUp: 'U', ArrowDown: 'D', ArrowLeft: 'L', ArrowRight: 'R', Enter: 'O', GoBack: 'B' }[k], n = netz?.g[ort]?.[t];
  if (ort === 'film') { if (t === 'B') return tvZeige(spur.pop(), true); if (t === 'O') dfilm.paused ? dfilm.play() : dfilm.pause(); return; }
  // Zurück aus Film und Detailseite: dorthin, wo man herkam
  const gr = netz.gruppe[ort];
  if (t === 'B' && gr) { let z; do z = spur.pop(); while (z && (z === 'film' || netz.gruppe[z] === gr)); return tvZeige(z || n || netz.start, true); }
  if (n && n !== ort) return tvZeige(n);
  // In langen Reihen: hoch, runter und OK gelten auch von weiter rechts
  if (t === 'U' || t === 'D') for (let i = netz.g[ort]?.L, z = 0; i && z < 12; i = netz.g[i]?.L, z++) if (netz.g[i]?.[t]) return tvZeige(netz.g[i][t]);
  if (t === 'B' && spur.length) return tvZeige(spur.pop(), true);
  $('.d-tv').animate([{ transform: 'none' }, { transform: `translate(${t === 'L' ? -5 : t === 'R' ? 5 : 0}px,${t === 'U' ? -5 : t === 'D' ? 5 : 0}px)` }, { transform: 'none' }], 160);
}
async function lade(neu) {
  art = neu; rahmen?.remove(); rahmen = null; clearTimeout(filmUhr); dfilm.pause(); dfilm.classList.remove('an'); $('.d-tv').innerHTML = '';
  $$('.d-art button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.art === art));
  $('#dbsp').textContent = art === 'tv' && T.nurDe ? T.nurDe : T.bsp;
  if (art === 'tv') { passe(); geraet.tabIndex = -1; geraet.focus({ preventScroll: true }); netz ||= await (await fetch('t/netz.json')).json(); if (art !== 'tv') return; ort = ''; spur = []; tvZeige(netz.seite[pfad] || netz.start); return; }
  rahmen = document.createElement('iframe'); rahmen.title = 'LUNQERA TV Demo'; rahmen.allow = 'autoplay; fullscreen';
  rahmen.src = `probe/index.html?tv=0&h=${document.documentElement.dataset.theme === 'light' ? 1 : 0}&l=${T.l}&p=${encodeURIComponent(pfad)}`; geraet.append(rahmen); passe();
}
function demo(p) { pfad = p; ton(-1); videos.forEach((v) => v.pause()); document.documentElement.style.overflow = 'hidden'; dlg.showModal(); lade(schmal() || T.nurDe ? 'h' : 'tv'); }
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-demo],[data-zu],[data-art],[data-taste]'); if (!b) return; const d = b.dataset;
  if (d.demo) demo(d.demo); else if ('zu' in d) dlg.close(); else if (d.taste) { tvTaste(d.taste); navigator.vibrate?.(10); } else if (d.art !== art) lade(d.art);
});
dlg.addEventListener('close', () => { if (dlg.open) return; rahmen?.remove(); rahmen = null; clearTimeout(filmUhr); dfilm.pause(); document.documentElement.style.overflow = ''; });
document.addEventListener('keydown', (e) => { if (!dlg.open || art !== 'tv') return; const k = e.key === 'Backspace' ? 'GoBack' : e.key; if (/^Arrow|^GoBack$/.test(k) || (k === 'Enter' && !e.target.closest('button'))) { e.preventDefault(); tvTaste(k); } });
addEventListener('message', (e) => { if (rahmen && e.source === rahmen.contentWindow && typeof e.data?.lunqeraDemo === 'string') pfad = e.data.lunqeraDemo; });
addEventListener('resize', passe);

/* Einführungspreis endet am 31.03.2027 (Schweizer Zeit) */
if (Date.now() >= Date.parse('2027-04-01T00:00:00+02:00')) { $('#lebens').textContent = '19.90'; $('#einf').remove(); const x = $('#preisfrage'); x.textContent = x.dataset.spaeter; }

/* Sprache: gewählte merken, sonst einmal die Sprache des Geräts vorschlagen (nie automatisch umleiten) */
const merke = () => { try { localStorage['lunqera.sprache'] = '1'; } catch (e) { /* egal */ } };
$$('.sprache a, .sprachen a').forEach((a) => a.addEventListener('click', merke));
{
  let schon; try { schon = localStorage['lunqera.sprache']; } catch (e) { schon = '1'; }
  const c = (navigator.languages?.[0] || navigator.language || '').slice(0, 2).toLowerCase(), v = T.vorschlag[c];
  if (v && !schon) {
    const e = document.createElement('div'); e.className = 'vorschlag';
    e.innerHTML = `<a href="${v[0]}" lang="${c}" hreflang="${c}"><svg class="flagge" viewBox="0 0 24 24" aria-hidden="true"><use href="#f-${c}"/></svg><span dir="auto">${v[1]}</span></a><button aria-label="×">×</button>`;
    $('a', e).addEventListener('click', merke); $('button', e).addEventListener('click', () => { merke(); e.remove(); });
    $('#kopf').after(e);
  }
}
