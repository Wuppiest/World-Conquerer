// ================= Benutzeroberfläche =================
const UI = {
  mode: null, tab: 'build', slider: 40, diff: 'mittel', botCount: 50,
  setup: { name: '', color: PLAYER_COLORS[0], flagType: null },
  allyCd: {}, infoId: 0
};
function showScreen(id) {
  $$('.screen').forEach(s => s.classList.add('hidden'));
  if (id) $(id).classList.remove('hidden');
}
function logMsg(text, cls = '') {
  const el = document.createElement('div'); el.className = 'logE ' + cls; el.textContent = text;
  const log = $('#log'); log.prepend(el);
  while (log.children.length > 7) log.lastChild.remove();
  setTimeout(() => el.classList.add('fade'), 9000); setTimeout(() => el.remove(), 10000);
}
function fail(msg) { logMsg(msg, 'warn'); SFX.play('error'); }
function openModal(html, cls) {
  const m = $('#modal'); m.innerHTML = `<button class="btn tiny red mClose">✕</button>` + html; m.className = 'panel ' + (cls || '');
  $('#modalBg').classList.remove('hidden'); m.querySelector('.mClose').onclick = closeModal; SFX.play('open'); return m;
}
function closeModal() { $('#modalBg').classList.add('hidden'); UI.modalKind = null; }
$('#modalBg').addEventListener('pointerdown', e => { if (e.target.id === 'modalBg' && !UI.modalLocked) closeModal(); });
function flagCanvasHTML(C, cls) { return `<canvas data-flag="${C.id}" width="24" height="16" ${cls ? `class="${cls}"` : ''}></canvas>`; }
function paintFlags(root) { root.querySelectorAll('canvas[data-flag]').forEach(cv => { const C = G.countries[+cv.dataset.flag]; if (C) { const x = cv.getContext('2d'); x.drawImage(C.flagCanvas, 0, 0); } }); }

// ---------- Hauptmenü ----------
function initMenu() {
  const ds = $('#diffSel'); ds.innerHTML = '';
  for (const k in DIFFS) {
    const b = document.createElement('button'); b.className = 'btn' + (UI.diff === k ? ' active' : ''); b.textContent = DIFFS[k].name;
    b.onclick = () => { UI.diff = k; SFX.init(); SFX.play('click'); initMenu(); }; ds.appendChild(b);
  }
  $('#diffDesc').textContent = DIFFS[UI.diff].desc;
  const sv = getSaveInfo();
  $('#btnContinue').classList.toggle('hidden', !sv);
  if (sv) $('#btnContinue').textContent = `Weiterspielen (${sv})`;
  drawFlagInto($('#logoFlag'), makeSimpleFlag({ layout: 'h3', c1: 3, c2: 4, c3: 7, sym: 'crown', sc: 7, spos: 'c' }));
}
$('#botCount').oninput = e => { UI.botCount = +e.target.value; $('#botCountVal').textContent = UI.botCount; };
$('#btnNew').onclick = () => { SFX.init(); SFX.play('click'); showNameScreen(); };
$('#btnContinue').onclick = () => { SFX.init(); SFX.play('click'); if (!loadGame()) { fail('Spielstand konnte nicht geladen werden'); initMenu(); } };
$('#btnSoundMenu').onclick = () => { SFX.init(); SFX.on = !SFX.on; $('#btnSoundMenu').textContent = 'Sound: ' + (SFX.on ? 'An' : 'Aus'); SFX.play('click'); };
$('#btnHelp').onclick = () => { SFX.init(); showHelp(); };

function showHelp() {
  openModal(`<h2>Anleitung</h2><div class="helpText">
  <p><b>Ziel:</b> Besiege alle anderen Länder der Welt – oder besitze mindestens <b>99,5%</b> der Welt. Das größte Land trägt die Krone.</p>
  <p><b>Start:</b> Wähle irgendwo auf der echten Weltkarte deinen Startpunkt. Dort entsteht dein Land.</p>
  <p><b>Erobern:</b> Tippe auf neutrales Land oder ein Nachbarland. Mit dem Regler wählst du, wie viel Prozent deiner Truppen losziehen. Je mehr Truppen du im Vergleich zum Gegner schickst, desto leichter und schneller nimmst du Gebiet ein – Stück für Stück. Die Richtung bestimmst du mit deinem Klick.</p>
  <p><b>Truppen</b> wachsen mit deinen Einwohnern. Mehr Einwohner bekommst du durch mehr Land, Dörfer und Städte. Kasernen und Militärbasen erhöhen das Truppenlimit.</p>
  <p><b>Gebäude:</b> Wähle unten ein Gebäude und tippe auf dein Land. Eroberst du Gebiet, gehören dir die Gebäude darauf – verlierst du Gebiet, gehen deine Gebäude an den Eroberer. Im <b>Index</b> (Knopf unten oder Taste I) steht genau, was jedes Gebäude und jede Waffe macht.</p>
  <p><b>Übers Meer:</b> Ohne Hafen kommst du nicht über Ozeane. Mit Hafen fahren Truppenschiffe automatisch los, wenn kein Landweg existiert – oder nutze „Seeangriff“. Häfen bringen außerdem Geld durch Handelsschiffe.</p>
  <p><b>Forschung:</b> Labore erzeugen Forschungspunkte. Über Raketentechnik, Lenkraketen und Urananreicherung kommst du irgendwann zur Atombombe und Wasserstoffbombe. Atomschläge verstrahlen das Land eine Weile.</p>
  <p><b>Schutz:</b> Raketenabwehr fängt Raketen ab, Atombunker schützen das Gebiet in ihrem Umkreis.</p>
  <p><b>Diplomatie:</b> Schließe Bündnisse mit Bots – aber Vorsicht, sie können sie brechen (und du auch).</p>
  <p><b>Steuerung:</b> Ziehen = Karte bewegen, Mausrad/Zwei Finger = Zoomen, Rechtsklick/Lange drücken = Länder-Info, Leertaste = Pause, Esc = Abbrechen, Q/E = Truppen-Regler, I = Index.</p>
  <p>Das Spiel speichert automatisch im Browser.</p></div>`);
}

// ---------- Setup: Name & Farbe ----------
function showNameScreen() {
  showScreen('#scrName');
  const cs = $('#colorSel'); cs.innerHTML = '';
  for (const c of PLAYER_COLORS) {
    const s = document.createElement('div'); s.className = 'swatch' + (UI.setup.color === c ? ' sel' : ''); s.style.background = c;
    s.onclick = () => { UI.setup.color = c; SFX.play('click'); showNameScreen(); }; cs.appendChild(s);
  }
  $('#inpName').value = UI.setup.name; setTimeout(() => $('#inpName').focus(), 50);
}
$('#nameBack').onclick = () => { SFX.play('click'); showScreen('#scrMenu'); initMenu(); };
$('#nameNext').onclick = () => {
  const n = $('#inpName').value.trim().replace(/\s+/g, ' ');
  if (n.length < 2) { fail('Bitte gib einen Namen ein (mind. 2 Zeichen)'); $('#inpName').focus(); return; }
  UI.setup.name = n; SFX.play('click'); showFlagType();
};
$('#inpName').addEventListener('keydown', e => { if (e.key === 'Enter') $('#nameNext').click(); });
function showFlagType() {
  showScreen('#scrFlagType');
  if (!FlagUI.simple) FlagUI.simple = randomSimpleOpts();
  drawFlagInto($('#prevSimple'), makeSimpleFlag(FlagUI.simple));
  drawFlagInto($('#prevDetail'), FlagUI.detail || makeSimpleFlag({ layout: 'solid', c1: 0, sym: 'none' }));
  // kleine Pixel-Animation für Detail-Vorschau
  if (!FlagUI.detail) {
    const cv = $('#prevDetail'), x = cv.getContext('2d'); let k = 0;
    const iv = setInterval(() => { if ($('#scrFlagType').classList.contains('hidden') || k > 60) { clearInterval(iv); return; } x.fillStyle = pick(FLAG_PAL); x.fillRect(ri(0, 23), ri(0, 15), 1, 1); k++; }, 70);
  }
}
$('#ftBack').onclick = () => { SFX.play('click'); showNameScreen(); };
$('#chSimple').onclick = () => { SFX.play('click'); UI.setup.flagType = 'simple'; showScreen('#scrFlagSimple'); FlagUI.initSimple(); };
$('#chDetail').onclick = () => { SFX.play('click'); UI.setup.flagType = 'detail'; showScreen('#scrFlagDetail'); FlagUI.initDetail(); };
$('#simpleBack').onclick = () => { SFX.play('click'); showFlagType(); };
$('#detailBack').onclick = () => { SFX.play('click'); showFlagType(); };
$('#sPosC').onclick = () => { FlagUI.simple.spos = 'c'; FlagUI.initSimple(); };
$('#sPosK').onclick = () => { FlagUI.simple.spos = 'k'; FlagUI.initSimple(); };
$('#simpleRandom').onclick = () => { FlagUI.simple = randomSimpleOpts(); SFX.play('click'); FlagUI.initSimple(); };
$('#simpleNext').onclick = () => startNewGame(makeSimpleFlag(FlagUI.simple));
$('#detailNext').onclick = () => startNewGame(FlagUI.detail.slice());

// ---------- Neues Spiel ----------
function colorDist(a, b) { return Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]); }
function startNewGame(flag) {
  SFX.init(); SFX.play('flag');
  resetGame(); clearSave();
  G.diff = UI.diff; G.dc = DIFFS[G.diff]; G.botCount = UI.botCount; G.speed = 1;
  const prgb = hexRgb(UI.setup.color);
  const me = newCountry({ name: UI.setup.name, rgb: prgb, flag, isPlayer: true, money: G.dc.startMoney });
  G.player = me.id;
  const used = new Set([me.name]);
  const cols = shuffle(COUNTRY_COLORS.filter(c => colorDist(c, prgb) > 90));
  for (let k = 0; k < G.botCount; k++) {
    newCountry({ name: genCountryName(used), rgb: cols[k % cols.length], flag: makeSimpleFlag(randomSimpleOpts()), pers: makePersonality(), money: 1800 });
  }
  for (const C of G.countries) if (C) for (let j = 1; j < G.countries.length; j++) if (j !== C.id) C.rel[j] = rf(-12, 14);
  G.state = 'spawn'; UI.mode = null;
  showScreen(null); $('#spawnHint').classList.remove('hidden'); $('#hud').classList.add('hidden');
  centerOn(W / 2, H / 2 - 30, cam.minZ * 1.15);
  repaintAll();
}
function confirmSpawn(cell) {
  const rn = regionName(region[cell]);
  UI.modalLocked = true;
  const m = openModal(`<div class="endBox"><h2>Startpunkt</h2><p>Möchtest du <b style="color:#ffd43b">${esc(P().name)}</b> in <b style="color:#9fd3ff">${esc(rn)}</b> gründen?</p>
    <div class="row gap center"><button class="btn" id="spNo">Anderer Ort</button><button class="btn green" id="spYes">Hier gründen!</button></div></div>`);
  m.querySelector('.mClose').remove();
  $('#spNo').onclick = () => { UI.modalLocked = false; closeModal(); };
  $('#spYes').onclick = () => { UI.modalLocked = false; closeModal(); doSpawn(cell); };
}
function doSpawn(cell) {
  const me = P(); claimSpawn(me, cell, G.dc.startR || 5); SFX.play('flag');
  $('#spawnHint').classList.add('hidden');
  G.state = 'intro';
  centerOn(cell % W, (cell / W) | 0, Math.max(cam.z, 4));
  const bots = G.countries.filter(c => c && !c.isPlayer);
  const spots = pickSpawnCells(bots.length, [cell]);
  bots.forEach((C, k) => {
    if (k >= spots.length) { C.alive = false; return; }
    setTimeout(() => { claimSpawn(C, spots[k]); if (k % 4 === 0) SFX.play('tick'); }, 600 + k * 45);
  });
  const total = 600 + bots.length * 45 + 300;
  setTimeout(() => {
    countdown(() => {
      G.state = 'play'; scanBorders(); updateRanking();
      $('#hud').classList.remove('hidden'); resize(); UI.renderTab(); UI.updateHUD();
      logMsg(`Willkommen, Herrscher von ${me.name}! Tippe auf neutrales Land, um zu expandieren.`, 'good');
      saveGame();
    });
  }, total);
}
function countdown(done) {
  const el = document.createElement('div');
  el.style.cssText = 'position:fixed;left:50%;top:40%;transform:translate(-50%,-50%);font-family:"Press Start 2P";font-size:64px;color:#ffd43b;text-shadow:4px 4px 0 #9c4a00,8px 8px 0 #000;z-index:50;pointer-events:none';
  document.body.appendChild(el); let n = 3;
  const step = () => {
    if (n === 0) { el.textContent = 'LOS!'; SFX.play('win'); setTimeout(() => el.remove(), 700); done(); return; }
    el.textContent = n; SFX.play('tick'); SFX.play('click'); n--; el.animate([{ transform: 'translate(-50%,-50%) scale(1.8)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }], 300);
    setTimeout(step, 700);
  };
  step();
}

// ---------- HUD ----------
UI.updateHUD = function () {
  if (G.state !== 'play' && G.state !== 'over') return;
  const me = P(); if (!me) return;
  $('#hudName').textContent = me.name;
  drawFlagInto($('#hudFlag'), me.flag);
  $('#sMoney').textContent = fmt(me.money); $('#sIncome').textContent = '+' + fmt(me.income) + '/s';
  $('#sPop').textContent = fmt(me.pop); $('#sPopMax').textContent = '/' + fmt(me.maxPop);
  $('#sTroops').textContent = fmt(me.troops); $('#sTroopsMax').textContent = '/' + fmt(me.maxTroops);
  $('#sRP').textContent = fmt(me.rp); $('#sRPrate').textContent = '+' + me.rpRate.toFixed(1) + '/s';
  const pct = me.cells / landCells * 100;
  $('#sArea').textContent = (pct < 10 ? pct.toFixed(2) : pct.toFixed(1)) + '%';
  const rank = G.ranking.indexOf(me) + 1; $('#sRank').textContent = rank ? '#' + rank : '–';
  $('#sTime').textContent = fmtTime(G.time);
  const prot = (G.dc.protect || 0) - G.time; $('#statProt').classList.toggle('hidden', !(prot > 0 && me.alive)); if (prot > 0) $('#sProt').textContent = fmtTime(prot);
  const th = $('#topbar').offsetHeight + 12; if (th !== UI._th) { UI._th = th; document.documentElement.style.setProperty('--topH', th + 'px'); }
  $('#sliderAbs').textContent = '(' + fmt(me.troops * UI.slider / 100) + ')';
  // Rangliste
  const ll = $('#leaderList'); let h = '';
  const top = G.ranking.slice(0, 10); if (me.alive && !top.includes(me)) top.push(me);
  for (const C of top) {
    const r = G.ranking.indexOf(C) + 1, p = C.cells / landCells * 100;
    h += `<div class="lrow${C.isPlayer ? ' me' : ''}" data-id="${C.id}"><span class="rk">${r}</span>${flagCanvasHTML(C)}<span class="nm">${esc(C.name)}</span>${r === 1 ? iconImg('crown') : ''}${me.allies.has(C.id) ? iconImg('ally') : ''}<span class="pc">${p.toFixed(1)}%</span></div>`;
  }
  ll.innerHTML = h; paintFlags(ll);
  ll.querySelectorAll('.lrow').forEach(r => r.onclick = () => showCountryInfo(+r.dataset.id));
  // Angriffe
  const al = $('#attackList'); h = '';
  for (const at of G.attacks) {
    if (!at.alive) continue;
    if (at.a === G.player) h += `<div class="atk"><span class="nm">⚔ ${at.t ? esc(G.countries[at.t].name) : 'Neutrales Land'}: <b>${fmt(at.troops)}</b></span><button class="btn small" data-ret="${at.id}">Rückzug</button></div>`;
    else if (at.t === G.player) h += `<div class="atk def"><span class="nm">🛡 ${esc(G.countries[at.a].name)} greift an: <b>${fmt(at.troops)}</b></span></div>`;
  }
  for (const b of G.boats) if (b.kind === 'inv' && (b.owner === G.player || owner[b.land] === G.player)) {
    h += `<div class="atk${b.owner === G.player ? '' : ' def'}"><span class="nm">⚓ ${b.owner === G.player ? 'Flotte unterwegs' : 'Feindliche Flotte von ' + esc(G.countries[b.owner].name)}: <b>${fmt(b.troops)}</b></span></div>`;
  }
  al.innerHTML = h;
  al.querySelectorAll('[data-ret]').forEach(b => b.onclick = () => { const at = G.attacks.find(a => a.id === +b.dataset.ret); if (at) { retreat(at); SFX.play('click'); UI.updateHUD(); } });
  UI.refreshCards();
};
UI.renderTab = function () {
  const tb = $('#tabBody'); tb.innerHTML = ''; const me = P();
  $$('#tabs .tab[data-tab]').forEach(b => b.classList.toggle('active', b.dataset.tab === UI.tab));
  if (UI.tab === 'build') {
    for (const k of BUILD_ORDER) {
      const B = BUILDINGS[k]; const d = document.createElement('div'); d.className = 'card'; d.dataset.b = k;
      d.title = B.desc;
      d.innerHTML = `<span class="cnt"></span><img src="${SPR_URL[k]}"><div class="nm">${B.name}</div><div class="cost">${iconImg('coin')}<span></span></div><div class="lk"></div>`;
      d.onclick = () => {
        if (!bUnlocked(me, k)) { fail('Benötigt Forschung: ' + RESEARCH[B.req].name); return; }
        setMode(UI.mode && UI.mode.kind === 'build' && UI.mode.type === k ? null : { kind: 'build', type: k }); SFX.play('click');
      };
      tb.appendChild(d);
    }
  } else if (UI.tab === 'weapons') {
    for (const k of WEAPON_ORDER) {
      const Wp = WEAPONS[k]; const d = document.createElement('div'); d.className = 'card'; d.dataset.w = k; d.title = Wp.desc;
      d.innerHTML = `<img src="${SPR_URL[Wp.icon]}"><div class="nm">${Wp.name}</div><div class="cost">${iconImg('coin')}<span>${fmt(Wp.cost)}</span></div><div class="lk"></div><div class="cd"></div>`;
      d.onclick = () => {
        if (!weaponUnlocked(me, k)) { fail('Benötigt Forschung: ' + RESEARCH[Wp.req].name); return; }
        if (!Wp.noSilo && !me.bc.silo) { fail('Baue zuerst ein Raketensilo!'); return; }
        setMode(UI.mode && UI.mode.kind === 'weapon' && UI.mode.type === k ? null : { kind: 'weapon', type: k }); SFX.play('click');
      };
      tb.appendChild(d);
    }
    const info = document.createElement('div'); info.className = 'card'; info.style.width = '170px'; info.style.cursor = 'default'; info.id = 'siloInfo';
    tb.appendChild(info);
  } else if (UI.tab === 'actions') {
    for (const k of ABILITY_ORDER) {
      const A = ABILITIES[k]; const d = document.createElement('div'); d.className = 'card'; d.dataset.a = k; d.title = A.desc;
      d.innerHTML = `<img src="${SPR_URL[A.icon]}"><div class="nm">${A.name}</div><div class="cost">${A.cost ? iconImg('coin') + '<span>' + fmt(A.cost) + '</span>' : '<span>gratis</span>'}</div><div class="lk"></div><div class="cd"></div>`;
      d.onclick = () => {
        SFX.play('click');
        if (!abilityUnlocked(me, k)) { fail('Benötigt Forschung: ' + RESEARCH[A.req].name); return; }
        if (A.bld && !me.bc[A.bld]) { fail(`Baue zuerst einen ${BUILDINGS[A.bld].name}!`); return; }
        const rdy = abilityReady(me, k); if (rdy > 0) { fail(`Erst in ${Math.ceil(rdy)} s wieder bereit`); return; }
        if (A.target) { setMode(UI.mode && UI.mode.kind === 'ability' && UI.mode.type === k ? null : { kind: 'ability', type: k }); return; }
        const err = useAbility(me, k, -1); if (err) fail(err); else { SFX.play('research'); UI.updateHUD(); UI.refreshCards(); }
      };
      tb.appendChild(d);
    }
    const info = document.createElement('div'); info.className = 'card'; info.style.width = '190px'; info.style.cursor = 'default';
    info.innerHTML = `<div class="nm">Aktionen</div><div style="font-size:16px;line-height:1.05;text-align:center">Spezialfähigkeiten mit Abklingzeit. Neue Aktionen schaltest du in der Forschung frei.</div>`;
    tb.appendChild(info);
  }
  UI.refreshCards();
};
UI.refreshCards = function () {
  const me = P(); if (!me) return;
  $$('#tabBody .card[data-b]').forEach(d => {
    const k = d.dataset.b, cost = bCost(me, k), un = bUnlocked(me, k);
    d.querySelector('.cost span').textContent = fmt(cost); d.querySelector('.cnt').textContent = me.bc[k] ? 'x' + me.bc[k] : '';
    d.classList.toggle('locked', !un); d.classList.toggle('poor', un && me.money < cost);
    d.querySelector('.lk').textContent = un ? '' : '🔒 ' + RESEARCH[BUILDINGS[k].req].name;
    d.classList.toggle('sel', !!(UI.mode && UI.mode.kind === 'build' && UI.mode.type === k));
  });
  $$('#tabBody .card[data-a]').forEach(d => {
    const k = d.dataset.a, A = ABILITIES[k], un = abilityUnlocked(me, k), rdy = abilityReady(me, k);
    d.classList.toggle('locked', !un); d.classList.toggle('poor', un && me.money < A.cost); d.classList.toggle('cool', un && rdy > 0);
    d.querySelector('.lk').textContent = un ? '' : '🔒 ' + RESEARCH[A.req].name;
    d.querySelector('.cd').textContent = un && rdy > 0 ? fmtTime(rdy) : '';
    d.classList.toggle('sel', !!(UI.mode && UI.mode.kind === 'ability' && UI.mode.type === k));
  });
  $$('#tabBody .card[data-w]').forEach(d => {
    const k = d.dataset.w, un = weaponUnlocked(me, k);
    const oc = WEAPONS[k].noSilo && me.orbCd > 0; d.querySelector('.cd').textContent = un && oc ? fmtTime(me.orbCd) : ''; d.classList.toggle('cool', un && oc);
    d.classList.toggle('locked', !un); d.classList.toggle('poor', un && me.money < WEAPONS[k].cost);
    d.querySelector('.lk').textContent = un ? '' : '🔒 ' + RESEARCH[WEAPONS[k].req].name;
    d.classList.toggle('sel', !!(UI.mode && UI.mode.kind === 'weapon' && UI.mode.type === k));
  });
  const si = $('#siloInfo');
  if (si) {
    const silos = me.blds.filter(b => b.type === 'silo'), ready = silos.filter(s => s.cd <= 0).length;
    const sams = me.blds.filter(b => b.type === 'abwehr').length, bunk = me.blds.filter(b => b.type === 'bunker').length, las = me.bc.laser;
    si.innerHTML = `<div class="nm">Arsenal</div><div style="font-size:17px;line-height:1.1;text-align:center">Silos: ${silos.length} (bereit: ${ready})<br>Abwehr: ${sams}${las ? ' · Laser: ' + las : ''}<br>Bunker: ${bunk}</div>`;
  }
  $('#btnNaval').classList.toggle('active', !!(UI.mode && UI.mode.kind === 'naval'));
};
function setMode(m) {
  UI.mode = m; const chip = $('#modeChip');
  if (!m) chip.classList.add('hidden');
  else {
    chip.classList.remove('hidden');
    if (m.kind === 'build') chip.textContent = `Bauen: ${BUILDINGS[m.type].name} ✕`;
    else if (m.kind === 'weapon') chip.textContent = `Ziel wählen: ${WEAPONS[m.type].name} ✕`;
    else if (m.kind === 'naval') chip.textContent = `Seeangriff: Ziel an einer Küste wählen ✕`;
    else if (m.kind === 'ability') chip.textContent = `${ABILITIES[m.type].name.replace('\u00ad', '')}: Ziel wählen ✕`;
  }
  UI.refreshCards();
}
$('#modeChip').onclick = () => { setMode(null); SFX.play('click'); };
$$('#tabs .tab[data-tab]').forEach(b => b.onclick = () => { UI.tab = b.dataset.tab; SFX.play('click'); UI.renderTab(); resize(); });
$('#btnNaval').onclick = () => {
  SFX.play('click');
  if (!P().bc.hafen) { fail('Du brauchst zuerst einen Hafen an der Küste!'); return; }
  setMode(UI.mode && UI.mode.kind === 'naval' ? null : { kind: 'naval' });
};
$('#troopSlider').oninput = e => { UI.slider = +e.target.value; $('#sliderVal').textContent = UI.slider + '%'; UI.updateHUD(); };
$$('.spd').forEach(b => b.onclick = () => { setSpeed(+b.dataset.spd); SFX.play('click'); });
function setSpeed(s) { G.speed = s; $$('.spd').forEach(x => x.classList.toggle('active', +x.dataset.spd === s)); }
$('#btnSound').onclick = () => { SFX.on = !SFX.on; $('#btnSound').classList.toggle('active', !SFX.on); $('#btnSound').textContent = SFX.on ? 'Ton' : 'Stumm'; };
$('#btnMenu').onclick = () => showPauseMenu();
$('#leaderHead').onclick = () => $('#leader').classList.toggle('collapsed');

// ---------- Berater (Tipps für Einsteiger) & Schutzzeit ----------
function advisorTick() {
  const me = P(); if (!me || !me.alive || G.state !== 'play') return;
  const pr = G.dc.protect || 0;
  if (pr && !UI.protWarn && G.time > pr - 60 && G.time < pr) { UI.protWarn = 1; logMsg('Deine Schutzzeit endet in 1 Minute – bereite dich vor!', 'warn'); }
  if (pr && !UI.protEnd && G.time >= pr) { UI.protEnd = 1; logMsg(G.dc.spareSmall ? `Schutzzeit vorbei – ab ${G.dc.spareSmall}% der Welt oder wenn du sie angreifst, wehren sich Bots!` : 'Schutzzeit vorbei – ab jetzt können dich Bots angreifen!', 'bad'); SFX.play('alarm'); }
  if (!G.dc.tips || G.time < (UI.nextTip || 0)) return;
  const myAtk = G.attacks.filter(a => a.alive && a.a === me.id), underAtk = G.attacks.some(a => a.alive && a.t === me.id);
  const can = t => me.money >= bCost(me, t);
  let weak = null;
  for (let j = 1; j < G.countries.length; j++) { const O = G.countries[j]; if (j !== me.id && O.alive && borderLen(me.id, j) > 0 && !me.allies.has(j) && (!weak || O.troops < weak.troops)) weak = O; }
  const tips = [
    ['index', G.time > 50, 'Im „Index“ (Knopf unten oder Taste I) steht, was jedes Gebäude macht.'],
    ['expand', borderLen(me.id, 0) > 0 && !myAtk.some(a => a.t === 0) && me.troops > me.maxTroops * 0.45, 'Tippe auf neutrales (ungefärbtes) Land neben dir, um dein Land zu vergrößern!'],
    ['pop', me.pop > me.maxPop * 0.9 && can('dorf'), 'Deine Einwohner sind am Limit. Baue Dörfer oder Städte – mehr Einwohner = mehr Truppen!'],
    ['fabrik', me.bc.fabrik < 2 && can('fabrik'), 'Baue Fabriken für mehr Geld pro Sekunde.'],
    ['defend', underAtk && !me.bc.basis && can('basis'), 'Du wirst angegriffen! Eine Militärbasis an der Grenze stärkt deine Verteidigung um 50%.'],
    ['labor', !me.bc.labor && G.time > 150 && can('labor'), 'Baue ein Labor, um Forschungspunkte zu sammeln.'],
    ['research', RESEARCH_ORDER.some(k => researchAvail(me, k) && me.rp >= RESEARCH[k].cost), 'Du kannst etwas erforschen – öffne „Forschung“!'],
    ['kaserne', !me.bc.kaserne && G.time > 240 && can('kaserne'), 'Eine Kaserne füllt deine Truppen nach Angriffen schneller wieder auf.'],
    ['money', me.money > 6000, 'Du hast viel Geld auf der Bank – investiere es in Gebäude!'],
    ['hafen', borderLen(me.id, 0) === 0 && !me.bc.hafen && can('hafen'), 'Kein neutrales Land mehr in Reichweite? Baue einen Hafen an der Küste für Seeangriffe.'],
    ['attack', borderLen(me.id, 0) === 0 && weak && me.troops > me.maxTroops * 0.85 && !myAtk.length && me.troops > weak.troops * 1.5,
      `Deine Armee ist fast voll. ${weak ? weak.name : ''} ist ein schwächerer Nachbar – greif an!`],
    ['actions', ABILITY_ORDER.some(k => abilityUnlocked(me, k) && !abilityReady(me, k) && me.money >= ABILITIES[k].cost), 'Du hast eine Aktion bereit – schau in den Reiter „Aktionen“ (z. B. Kriegsanleihe, Mobilmachung, Sabotage).'],
    ['ally', !me.allies.size && G.time > 420, 'Unter „Diplomatie“ kannst du Bündnisse schließen – Verbündete greifen dich nicht an.'],
  ];
  for (const [id, cond, text] of tips) {
    if (!cond || (UI.tipT[id] && G.time - UI.tipT[id] < (id === 'index' ? 1e9 : 240))) continue;
    UI.tipT[id] = G.time; UI.nextTip = G.time + 35; logMsg('Tipp: ' + text, 'tip'); return;
  }
}

// ---------- Index (Gebäude-Lexikon) ----------
$('#btnIndex').onclick = () => { SFX.play('click'); showIndex(UI.indexTab || 'build'); };
function showIndex(tab) {
  const me = P(); UI.modalKind = 'index'; UI.indexTab = tab;
  let h = `<h2>Index</h2><div class="idxHead"><button class="btn${tab === 'build' ? ' active' : ''}" data-it="build">Gebäude</button><button class="btn${tab === 'weapons' ? ' active' : ''}" data-it="weapons">Waffen</button><button class="btn${tab === 'actions' ? ' active' : ''}" data-it="actions">Aktionen</button>
    <span style="color:#9fb0cc">Was macht was? Tippe auf „Bauen“, um direkt loszulegen.</span></div><div class="idxGrid">`;
  if (tab === 'build') {
    for (const k of BUILD_ORDER) {
      const B = BUILDINGS[k], I = BUILD_INFO[k], un = bUnlocked(me, k), cost = bCost(me, k);
      h += `<div class="idx${un ? '' : ' locked'}"><div class="top"><div class="ic"><img src="${SPR_URL[k]}" alt=""></div>
        <div><div class="nm">${B.name}</div><div class="cat">${I.cat}</div></div></div>
        <div class="meta"><span>Kosten: <b>${fmt(cost)}</b></span><span>Gebaut: <b>${me.bc[k]}</b></span>
        ${B.req ? `<span class="${un ? 'ok' : 'lock'}">${un ? '✔' : '🔒'} ${RESEARCH[B.req].name}</span>` : ''}${B.coast ? '<span>Nur an der Küste</span>' : ''}</div>
        <ul>${I.fx.map(t => `<li>${t}</li>`).join('')}</ul><div class="tip">${I.tip}</div>
        ${un ? `<button class="btn small green" data-bld="${k}">Bauen</button>` : `<button class="btn small" data-res="1">Zur Forschung</button>`}</div>`;
    }
    h += `</div><div class="idxRules"><b>Regeln:</b> Gebäude nur auf deinem eigenen Land, mit mind. 2 Feldern Abstand zueinander.
      Jedes weitere Gebäude derselben Art kostet <b>13% mehr</b>. Wird das Gebiet erobert, <b>gehört das Gebäude dem Eroberer</b>. Atomar getroffene Gebäude werden <b>zerstört</b>.
      Ab dem <b>10. Gebäude</b> einer Art (Dorf, Stadt, Fabrik, Kaserne, Militärbasis, Labor) wirkt jedes weitere etwas schwächer.
      Ab Zoomstufe ~3 siehst du die Gebäude als Symbole auf der Karte.</div>`;
  } else if (tab === 'actions') {
    for (const k of ABILITY_ORDER) {
      const A = ABILITIES[k], un = abilityUnlocked(me, k);
      h += `<div class="idx${un ? '' : ' locked'}"><div class="top"><div class="ic"><img src="${SPR_URL[A.icon]}" alt=""></div>
        <div><div class="nm">${A.name}</div><div class="cat">Aktion${A.target ? ' · Ziel auf der Karte wählen' : ' · wirkt sofort'}</div></div></div>
        <div class="meta"><span>Kosten: <b>${A.cost ? fmt(A.cost) : 'gratis'}</b></span><span>Abklingzeit: <b>${fmtTime(A.cd)}</b></span>
        <span class="${un ? 'ok' : 'lock'}">${un ? '✔' : '🔒'} ${RESEARCH[A.req].name}</span>${A.bld ? `<span>Braucht ${BUILDINGS[A.bld].name}</span>` : ''}</div>
        <ul><li>${A.desc}</li></ul></div>`;
    }
    h += `</div><div class="idxRules"><b>Aktionen</b> findest du unten im Reiter „Aktionen“. Sie geben dir keine %-Boni, sondern lösen sofort etwas aus – danach müssen sie sich wieder aufladen.</div>`;
  } else {
    for (const k of WEAPON_ORDER) {
      const Wp = WEAPONS[k], un = weaponUnlocked(me, k);
      const r = k === 'rakete' ? `${me.mods.rocketR} Felder` : `${Wp.r} Felder`;
      const fx = Wp.fx || ['Macht das Land im Radius neutral', `Verstrahlt das Gebiet ca. ${Math.round(Wp.radT / 60 * 10) / 10} Min. lang – niemand kann es betreten`, 'Vernichtet Gebäude, viele Truppen und Einwohner', 'Alle anderen Länder mögen dich danach weniger'];
      h += `<div class="idx${un ? '' : ' locked'}"><div class="top"><div class="ic"><img src="${SPR_URL[Wp.icon]}" alt=""></div>
        <div><div class="nm">${Wp.name}</div><div class="cat">Waffe · ${Wp.noSilo ? 'braucht kein Silo' : 'braucht Raketensilo'}</div></div></div>
        <div class="meta"><span>Kosten: <b>${fmt(Wp.cost)}</b></span><span>Radius: <b>${r}</b></span><span>Nachladen: <b>${Wp.cd} s</b></span>
        <span class="${un ? 'ok' : 'lock'}">${un ? '✔' : '🔒'} ${RESEARCH[Wp.req].name}</span></div>
        <ul>${fx.map(t => `<li>${t}</li>`).join('')}</ul><div class="tip">${Wp.icpt ? `Abfangchance durch gegnerische Raketenabwehr: ${Math.round(Wp.icpt * 100)}%, durch Laserabwehr: ${k === 'anti' ? 40 : 75}%.` : 'Kann nicht abgefangen werden.'}</div></div>`;
    }
    h += `</div><div class="idxRules"><b>Weg zu den Atomwaffen:</b> Raketentechnik → Lenkraketen → Urananreicherung → Kernspaltung (Atombombe) → Kernfusion (Wasserstoffbombe).
      <b>Superwaffe:</b> Kernfusion + Orbitalwaffen → Antimaterie. <b>Schutz:</b> Raketenabwehr (Radar), Laserabwehr (Laserwaffen), Atombunker (Kernspaltung), Zivilschutz.</div>`;
  }
  const m = openModal(h);
  m.querySelectorAll('[data-it]').forEach(b => b.onclick = () => { SFX.play('click'); showIndex(b.dataset.it); });
  m.querySelectorAll('[data-bld]').forEach(b => b.onclick = () => {
    closeModal(); UI.tab = 'build'; UI.renderTab(); setMode({ kind: 'build', type: b.dataset.bld }); SFX.play('click');
  });
  m.querySelectorAll('[data-res]').forEach(b => b.onclick = () => { SFX.play('click'); showResearch(); });
}

// ---------- Forschung ----------
$('#btnResearch').onclick = () => { SFX.play('click'); showResearch(); };
function showResearch() {
  const me = P(); UI.modalKind = 'research';
  let h = `<h2>Forschung</h2><p style="margin-bottom:10px">Forschungspunkte: <b style="color:#9fd3ff">${fmt(me.rp)}</b> (+${me.rpRate.toFixed(1)}/s) – baue Labore für mehr Forschung.</p><div class="rtree">`;
  RESEARCH_COLS.forEach((cn, ci) => {
    h += `<div class="rcol"><h3>${cn}</h3>`;
    for (const k of RESEARCH_ORDER) {
      const R = RESEARCH[k]; if (R.col !== ci) continue;
      const done = me.research.has(k), av = researchAvail(me, k), can = av && me.rp >= R.cost;
      const reqs = R.req.filter(r => !me.research.has(r)).map(r => RESEARCH[r].name).join(', ');
      h += `<div class="rnode ${done ? 'done' : av ? 'avail' : 'locked'}${can ? ' can' : ''}" data-r="${k}"><div class="nm">${R.name}</div><div class="ds">${R.desc}</div>
        <div class="cs">${done ? '✔ Erforscht' : (reqs ? '🔒 ' + reqs : fmt(R.cost) + ' FP')}</div></div>`;
    }
    h += '</div>';
  });
  h += '</div>';
  const m = openModal(h, 'wide');
  m.querySelectorAll('.rnode.avail').forEach(n => n.onclick = () => {
    const k = n.dataset.r; if (me.rp < RESEARCH[k].cost) { fail('Nicht genug Forschungspunkte'); return; }
    doResearch(me, k); UI.renderTab(); showResearch();
  });
}

// ---------- Diplomatie ----------
$('#btnDiplo').onclick = () => { SFX.play('click'); showDiplomacy(); };
function relText(v) { return v > 25 ? '<span style="color:#7ee08a">Freundlich</span>' : v < -25 ? '<span style="color:#ff7b7b">Feindlich</span>' : '<span style="color:#c3cde3">Neutral</span>'; }
function atWar(a, b) { return G.attacks.some(x => x.alive && ((x.a === a && x.t === b) || (x.a === b && x.t === a))); }
function showDiplomacy() {
  const me = P(); UI.modalKind = 'diplo';
  const list = G.countries.filter(c => c && c.alive && !c.isPlayer).sort((a, b) => b.cells - a.cells);
  let h = `<h2>Diplomatie</h2><p style="margin-bottom:8px">Verbündete greifen sich nicht an und helfen mit Raketenabwehr. Bündnisse können gebrochen werden …</p><div class="dlist">`;
  for (const C of list) {
    const ally = me.allies.has(C.id), war = atWar(me.id, C.id), nb = borderLen(me.id, C.id) > 0;
    h += `<div class="drow">${flagCanvasHTML(C)}<span class="nm">${esc(C.name)} ${C.id === G.largest ? iconImg('crown') : ''}</span>
      <span class="st">${(C.cells / landCells * 100).toFixed(1)}% · ${fmt(C.troops)}</span><span class="rel">${relText(C.rel[me.id])}</span>
      ${ally ? '<span class="tag ally">Bündnis</span>' : war ? '<span class="tag war">Krieg</span>' : nb ? '<span class="tag neutral">Nachbar</span>' : ''}
      <button class="btn small" data-show="${C.id}">Zeigen</button>
      ${ally ? `<button class="btn small red" data-break="${C.id}">Brechen</button>` : `<button class="btn small green" data-ally="${C.id}">Bündnis</button>`}</div>`;
  }
  h += '</div>';
  const m = openModal(h); paintFlags(m); bindDiploButtons(m, showDiplomacy);
}
function bindDiploButtons(m, refresh) {
  m.querySelectorAll('[data-show]').forEach(b => b.onclick = () => { const C = G.countries[+b.dataset.show]; centerOn(C.lx, C.ly, Math.max(cam.z, 4)); closeModal(); });
  m.querySelectorAll('[data-break]').forEach(b => b.onclick = () => { breakAlliance(G.player, +b.dataset.break); refresh(+b.dataset.break); });
  m.querySelectorAll('[data-ally]').forEach(b => b.onclick = () => { proposeAlliance(+b.dataset.ally); refresh(+b.dataset.ally); });
}
function proposeAlliance(id) {
  const me = P(), C = G.countries[id];
  if (UI.allyCd[id] && G.time - UI.allyCd[id] < 60) { fail(`${C.name} denkt noch über dein letztes Angebot nach (bitte warten)`); return; }
  if (me.allies.size >= 5) { fail('Du kannst maximal 5 Verbündete haben'); return; }
  UI.allyCd[id] = G.time; logMsg(`Bündnisangebot an ${C.name} gesendet …`); SFX.play('click');
  setTimeout(() => {
    if (!C.alive || !me.alive) return;
    if (botAcceptAlliance(C, me)) formAlliance(me.id, C.id);
    else { logMsg(`${C.name} hat dein Bündnisangebot abgelehnt.`, 'warn'); addRel(C.id, me.id, 3); SFX.play('error'); }
  }, 1500);
}
function askPlayerAlliance(C) {
  const me = P(); G.pendingAlly = C.id;
  const t = document.createElement('div'); t.className = 'panel toast';
  t.innerHTML = `<div class="row gap center">${flagCanvasHTML(C, 'flagMid')}<span><b style="color:#ffd43b">${esc(C.name)}</b> bietet dir ein Bündnis an!</span></div>
    <div class="row gap"><button class="btn small red">Ablehnen</button><button class="btn small green">Annehmen</button></div>`;
  $('#toasts').appendChild(t); paintFlags(t); SFX.play('open');
  const done = (yes) => {
    if (!t.isConnected) return; t.remove(); G.pendingAlly = null;
    if (yes && C.alive && me.alive) formAlliance(C.id, me.id); else { addRel(C.id, me.id, -10); if (yes === false) logMsg(`Du hast das Bündnis mit ${C.name} abgelehnt.`); }
  };
  t.querySelector('.green').onclick = () => done(true); t.querySelector('.red').onclick = () => done(false);
  setTimeout(() => done(null), 20000);
}
function showCountryInfo(id) {
  const C = G.countries[id]; if (!C) return; const me = P();
  if (C.isPlayer) { centerOn(C.lx, C.ly); return; }
  const ally = me.allies.has(id);
  const h = `<div class="info"><div class="head">${flagCanvasHTML(C)}<div><h2 style="margin:0">${esc(C.name)} ${id === G.largest ? iconImg('crown') : ''}</h2>
    <span>${C.alive ? (ally ? '<span class="tag ally">Verbündet</span>' : atWar(me.id, id) ? '<span class="tag war">Krieg</span>' : '') : '<span class="tag war">Ausgelöscht</span>'}</span></div></div>
    <div class="grid"><span>Gebiet</span><b>${(C.cells / landCells * 100).toFixed(2)}%</b><span>Truppen</span><b>${fmt(C.troops)}</b>
    <span>Einwohner</span><b>${fmt(C.pop)}</b><span>Gebäude</span><b>${C.blds.length}</b><span>Haltung zu dir</span><b>${relText(C.rel[me.id])}</b>
    <span>Charakter</span><b>${C.pers ? C.pers.name : '–'}</b><span>Verbündete</span><b>${[...C.allies].map(a => esc(G.countries[a].name)).join(', ') || 'keine'}</b></div>
    <div class="row gap"><button class="btn small" data-show="${id}">Zeigen</button>${C.alive ? (ally ? `<button class="btn small red" data-break="${id}">Bündnis brechen</button>` : `<button class="btn small green" data-ally="${id}">Bündnis anbieten</button>`) : ''}</div></div>`;
  const m = openModal(h); m.querySelector('.info canvas').classList.add('flagMid'); paintFlags(m); bindDiploButtons(m, () => showCountryInfo(id));
}

// ---------- Pause / Ende ----------
function showPauseMenu() {
  const prev = G.speed; setSpeed(0); UI.modalKind = 'pause';
  const m = openModal(`<div class="endBox"><h2>Pause</h2><div class="btnCol" style="width:min(320px,80vw)">
    <button class="btn big green" id="pmGo">Weiterspielen</button><button class="btn big" id="pmSave">Speichern</button>
    <button class="btn big" id="pmHelp">Anleitung</button><button class="btn big red" id="pmMenu">Hauptmenü</button></div></div>`);
  const resume = () => { closeModal(); setSpeed(prev || 1); };
  m.querySelector('.mClose').onclick = resume;
  $('#pmGo').onclick = resume;
  $('#pmSave').onclick = () => { saveGame(); logMsg('Spiel gespeichert!', 'good'); SFX.play('coin'); resume(); };
  $('#pmHelp').onclick = () => showHelp();
  $('#pmMenu').onclick = () => { saveGame(); closeModal(); toMenu(); };
}
function toMenu() {
  G.state = 'menu'; setMode(null); $('#hud').classList.add('hidden'); $('#spawnHint').classList.add('hidden');
  $('#toasts').innerHTML = ''; showScreen('#scrMenu'); initMenu();
}
function endStats() {
  const me = P(); const rank = G.ranking.indexOf(me) + 1;
  return `<p>Spielzeit: <b>${fmtTime(G.time)}</b> · Größte Ausdehnung: <b>${(me.peak / landCells * 100).toFixed(1)}%</b>${rank ? ` · Platz <b>${rank}</b>` : ''}</p>`;
}
function showVictory() {
  SFX.play('win'); setSpeed(0); UI.modalKind = 'end';
  const m = openModal(`<div class="endBox">${iconImg('crown').replace('<img', '<img style="width:64px;height:64px"')}<h2>SIEG!</h2>
    <p>${esc(P().name)} ${P().allies.size ? 'und seine Verbündeten beherrschen' : 'beherrscht'} die Welt!${P().cells / landCells * 100 >= 99 ? ` (${(P().cells / landCells * 100).toFixed(1)}% der Welt)` : ''}</p>${endStats()}
    <div class="row gap center"><button class="btn green" id="vGo">Weiterspielen</button><button class="btn" id="vMenu">Hauptmenü</button></div></div>`);
  $('#vGo').onclick = () => { closeModal(); setSpeed(1); };
  $('#vMenu').onclick = () => { clearSave(); closeModal(); toMenu(); };
  m.querySelector('.mClose').onclick = () => { closeModal(); setSpeed(1); };
}
function showDefeat() {
  if (G.over) return; G.over = true; SFX.play('lose'); clearSave(); setMode(null); $('#toasts').innerHTML = ''; G.pendingAlly = null;
  const me = P(); const K = me.killedBy ? G.countries[me.killedBy] : null;
  UI.modalKind = 'end';
  const m = openModal(`<div class="endBox">${iconImg('skull').replace('<img', '<img style="width:64px;height:64px"')}<h2>BESIEGT</h2>
    <p>${esc(me.name)} wurde ${K ? 'von <b>' + esc(K.name) + '</b> ' : ''}ausgelöscht.</p>${endStats()}
    <div class="row gap center"><button class="btn" id="dWatch">Zuschauen</button><button class="btn green" id="dNew">Neues Spiel</button><button class="btn" id="dMenu">Hauptmenü</button></div></div>`);
  $('#dWatch').onclick = () => { closeModal(); setSpeed(2); };
  $('#dNew').onclick = () => { closeModal(); toMenu(); showNameScreen(); };
  $('#dMenu').onclick = () => { closeModal(); toMenu(); };
}

// ---------- Eingabe ----------
const ptrs = new Map(); let drag = null, pinch = null, longT = null;
function tipShow(x, y, html) { const t = $('#tooltip'); if (!html) { t.classList.add('hidden'); return; } t.innerHTML = html; t.classList.remove('hidden'); t.style.left = Math.min(x + 16, cw - 290) + 'px'; t.style.top = (y + 18) + 'px'; }
canvas.addEventListener('pointerdown', e => {
  SFX.init(); canvas.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (ptrs.size === 1) {
    drag = { x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y, moved: false, btn: e.button, long: false };
    clearTimeout(longT);
    if (e.pointerType !== 'mouse') longT = setTimeout(() => { if (drag && !drag.moved && ptrs.size === 1) { drag.long = true; openInfoAt(drag.x, drag.y); } }, 550);
  } else if (ptrs.size === 2) {
    const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, z: cam.z }; if (drag) drag.moved = true; clearTimeout(longT);
  }
});
canvas.addEventListener('pointermove', e => {
  mouseX = e.clientX; mouseY = e.clientY;
  if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pinch && ptrs.size >= 2) {
    const [a, b] = [...ptrs.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y);
    zoomAt((a.x + b.x) / 2, (a.y + b.y) / 2, (pinch.z * d / pinch.d) / cam.z); return;
  }
  if (drag && ptrs.size === 1) {
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved && Math.abs(dx) + Math.abs(dy) > 7) { drag.moved = true; clearTimeout(longT); }
    if (drag.moved) { cam.x = drag.cx - dx / cam.z; cam.y = drag.cy - dy / cam.z; clampCam(); }
  }
  hoverCell = cellAt(e.clientX, e.clientY);
  if (e.pointerType === 'mouse') updateTooltip(e.clientX, e.clientY);
});
function endPtr(e) {
  ptrs.delete(e.pointerId); clearTimeout(longT);
  if (drag && !drag.moved && !drag.long && ptrs.size === 0 && e.type === 'pointerup') {
    if (drag.btn === 2) openInfoAt(e.clientX, e.clientY); else onMapClick(e.clientX, e.clientY);
  }
  if (ptrs.size < 2) pinch = null;
  if (ptrs.size === 1) { const r = [...ptrs.values()][0]; drag = { x: r.x, y: r.y, cx: cam.x, cy: cam.y, moved: true }; }
  if (ptrs.size === 0) drag = null;
  if (e.pointerType !== 'mouse') { hoverCell = -1; }
}
canvas.addEventListener('pointerup', endPtr);
canvas.addEventListener('pointercancel', endPtr);
canvas.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { tipShow(0, 0, null); hoverCell = -1; } });
canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('wheel', e => { e.preventDefault(); zoomAt(e.clientX, e.clientY, Math.pow(1.0015, -e.deltaY)); }, { passive: false });
function updateTooltip(x, y) {
  const i = hoverCell; if (i < 0 || G.state === 'menu') { tipShow(0, 0, null); if (G.state === 'spawn') $('#spawnRegion').textContent = ''; return; }
  if (G.state === 'spawn') {
    const ok = validSpawn(i); $('#spawnRegion').textContent = land[i] ? regionName(region[i]) + (ok ? '' : ' (zu klein)') : 'Ozean';
    tipShow(x, y, land[i] ? `<b>${esc(regionName(region[i]))}</b>${ok ? '' : '<br>Hier kann man nicht starten'}` : null); return;
  }
  if (!land[i]) { tipShow(0, 0, null); return; }
  const o = owner[i]; let h = `<b>${esc(regionName(region[i]))}</b>`;
  if (rad[i]) h += `<br>☢ Verstrahlt (${Math.ceil(rad[i] / 2)}s)`;
  if (o > 0) { const C = G.countries[o]; h += `<br>${esc(C.name)} · ${fmt(C.troops)} Truppen`; if (P().allies.has(o)) h += ' · Verbündet'; }
  else if (!rad[i]) h += '<br>Neutrales Land';
  if (bldAt[i]) { const b = G.buildings.get(bldAt[i]); if (b) h += `<br>Gebäude: ${BUILDINGS[b.type].name}`; }
  if (UI.mode && UI.mode.kind === 'build') { const err = canPlace(P(), UI.mode.type, i); h += `<br>${err ? '<span style="color:#ff8b8b">' + err + '</span>' : '<span style="color:#8bff9b">Hier bauen: ' + fmt(bCost(P(), UI.mode.type)) + '</span>'}`; }
  tipShow(x, y, h);
}
function openInfoAt(sx, sy) {
  if (G.state !== 'play' && G.state !== 'over') return;
  const i = cellAt(sx, sy); if (i < 0 || !land[i]) return;
  if (owner[i] > 0) showCountryInfo(owner[i]);
}
function landReachable(a, i) {
  const t = owner[i];
  if (t > 0) { if (borderLen(a, t) > 0) return true; scanBorders(); return borderLen(a, t) > 0; }
  // neutral: BFS durch neutrales Land bis zu unserem Gebiet
  visitStamp++; let qh = 0, qt = 0; Q[qt++] = i; visit[i] = visitStamp;
  while (qh < qt && qt < 90000) {
    const c = Q[qh++]; const y = (c / W) | 0;
    const nb = [XL(c), XR(c), y > 0 ? c - W : -1, y < H - 1 ? c + W : -1];
    for (const n of nb) {
      if (n < 0 || !land[n]) continue;
      if (owner[n] === a) return true;
      if (owner[n] === 0 && !rad[n] && visit[n] !== visitStamp) { visit[n] = visitStamp; Q[qt++] = n; }
    }
  }
  return false;
}
function onMapClick(sx, sy) {
  const i = cellAt(sx, sy);
  if (G.state === 'spawn') {
    if (i < 0 || !land[i]) return;
    if (!validSpawn(i)) { fail('Hier kannst du nicht starten (Insel zu klein)'); return; }
    SFX.play('click'); confirmSpawn(i); return;
  }
  if (G.state !== 'play') return;
  const me = P(); if (!me.alive) return;
  const m = UI.mode;
  if (m && m.kind === 'build') {
    const err = canPlace(me, m.type, i); if (err) { fail(err); return; }
    const cost = bCost(me, m.type); if (me.money < cost) { fail(`Zu wenig Geld (${fmt(cost)} benötigt)`); return; }
    placeBuilding(me, m.type, i); SFX.play('build'); FX.add({ type: 'target', x: i % W, y: (i / W) | 0, dur: 500 }); UI.updateHUD(); return;
  }
  if (m && m.kind === 'weapon') {
    if (i < 0) return;
    const err = launchMissile(me, m.type, i); if (err) fail(err); else { logMsg(`${WEAPONS[m.type].name} gestartet!`, WEAPONS[m.type].nuke ? 'nuke' : ''); UI.updateHUD(); }
    return;
  }
  if (m && m.kind === 'ability') {
    if (i < 0) return;
    if (m.type === 'luft') {
      const troops = me.troops * UI.slider / 100, A = ABILITIES.luft;
      const rdy = abilityReady(me, 'luft'); if (rdy > 0) { fail(`Flugzeuge erst in ${Math.ceil(rdy)} s wieder bereit`); return; }
      const err = launchAir(me, i, troops); if (err) fail(err);
      else { me.abCd.luft = G.time + A.cd; SFX.play('plane'); logMsg(`Luftlandung mit ${fmt(troops)} Truppen gestartet!`); FX.add({ type: 'target', x: i % W, y: (i / W) | 0, dur: 600 }); setMode(null); }
      UI.updateHUD(); return;
    }
    const err = useAbility(me, m.type, i); if (err) fail(err); else { SFX.play('spy'); setMode(null); UI.updateHUD(); }
    return;
  }
  if (i < 0 || !land[i]) return;
  const t = owner[i];
  if (t === me.id) return;
  if (rad[i]) { fail('Verstrahltes Gebiet – warte, bis die Strahlung abklingt'); return; }
  if (t > 0 && isAllied(me.id, t)) { fail(`${G.countries[t].name} ist dein Verbündeter`); return; }
  const troops = me.troops * UI.slider / 100;
  if (troops < 5) { fail('Zu wenig Truppen'); return; }
  if (m && m.kind === 'naval') {
    const err = launchBoat(me, i, troops); if (err) fail(err); else { SFX.play('boat'); logMsg(`Flotte mit ${fmt(troops)} Truppen läuft aus!`); FX.add({ type: 'target', x: i % W, y: (i / W) | 0, dur: 600 }); }
    return;
  }
  if (landReachable(me.id, i)) {
    const at = launchAttack(me.id, t, troops, i);
    if (at) { SFX.play('attack'); FX.add({ type: 'target', x: i % W, y: (i / W) | 0, dur: 600 }); }
    else fail('Angriff nicht möglich');
  } else if (me.bc.hafen) {
    const err = launchBoat(me, i, troops); if (err) fail(err); else { SFX.play('boat'); logMsg(`Kein Landweg – Flotte mit ${fmt(troops)} Truppen läuft aus!`); FX.add({ type: 'target', x: i % W, y: (i / W) | 0, dur: 600 }); }
  } else fail('Kein Landweg! Baue einen Hafen, um übers Meer anzugreifen.');
  UI.updateHUD();
}
const keys = {};
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return;
  keys[e.key.toLowerCase()] = true;
  if (G.state !== 'play') { if (e.key === 'Escape' && !$('#modalBg').classList.contains('hidden') && !UI.modalLocked) closeModal(); return; }
  if (e.key === 'Escape') { if (!$('#modalBg').classList.contains('hidden')) { if (UI.modalKind === 'pause') $('#pmGo').click(); else closeModal(); } else if (UI.mode) setMode(null); else showPauseMenu(); }
  else if (e.key === ' ') { e.preventDefault(); setSpeed(G.speed ? 0 : 1); }
  else if (e.key === 'q') { UI.slider = clamp(UI.slider - 5, 5, 100); $('#troopSlider').value = UI.slider; $('#sliderVal').textContent = UI.slider + '%'; }
  else if (e.key === 'e') { UI.slider = clamp(UI.slider + 5, 5, 100); $('#troopSlider').value = UI.slider; $('#sliderVal').textContent = UI.slider + '%'; }
  else if (e.key === '+' || e.key === '=') zoomAt(cw / 2, ch / 2, 1.25);
  else if (e.key === '-') zoomAt(cw / 2, ch / 2, 0.8);
  else if (e.key === 'i') { if ($('#modalBg').classList.contains('hidden')) showIndex(UI.indexTab || 'build'); else if (UI.modalKind === 'index') closeModal(); }
  else if (e.key === 'h') { const me = P(); centerOn(me.lx, me.ly, Math.max(cam.z, 4)); }
});
addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
function keyPan(dt) {
  const s = 500 * dt / cam.z; let mv = false;
  if (keys['arrowleft'] || keys['a']) { cam.x -= s; mv = true; } if (keys['arrowright'] || keys['d']) { cam.x += s; mv = true; }
  if (keys['arrowup'] || keys['w']) { cam.y -= s; mv = true; } if (keys['arrowdown'] || keys['s']) { cam.y += s; mv = true; }
  if (mv) clampCam();
}
