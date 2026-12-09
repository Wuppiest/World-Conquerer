// ================= Start & Spielschleife =================
let lastT = performance.now(), acc = 0, uiT = 0, labelT = 0, saveT = performance.now();
function frame(t) {
  nowMs = t; const dt = Math.min(0.25, (t - lastT) / 1000); lastT = t;
  try {
    if (G.state === 'play') {
      acc += dt * G.speed; let n = 0;
      while (acc >= TICK && n < 14) { tick(); acc -= TICK; n++; }
      if (n >= 14) acc = 0;
      if (t - saveT > 60000) { saveT = t; saveGame(); }
    } else if (G.state === 'menu') {
      cam.x = (cam.x + dt * 6) % W;
    }
    keyPan(dt);
    if (t - labelT > 100) { labelT = t; updateLabels(); }
    flushMap(); draw();
    if (t - uiT > 250) { uiT = t; UI.updateHUD(); }
  } catch (e) { console.error(e); }
  requestAnimationFrame(frame);
}
function boot() {
  initSprites();
  $$('img[data-icon]').forEach(im => im.src = SPR_URL[im.dataset.icon]);
  initWorld(); initMapCanvas();
  FlagUI.bindEditor();
  resize(); addEventListener('resize', resize);
  cam.z = cam.minZ * 1.05; cam.y = H / 2 - 20; clampCam();
  initMenu(); showScreen('#scrMenu');
  addEventListener('beforeunload', () => { if (G.state === 'play') saveGame(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && G.state === 'play') saveGame(); });
  requestAnimationFrame(frame);
  // Pixel-Schrift nachladen -> Labels neu
  if (document.fonts) document.fonts.ready.then(() => { });
}
boot();
