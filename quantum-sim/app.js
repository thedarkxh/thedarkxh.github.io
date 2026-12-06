/**
 * @fileoverview Application controller for the redesigned Quantum Wave Simulation Suite.
 */
document.addEventListener('DOMContentLoaded', () => {
  'use strict';

  const physics = new QuantumPhysicsModel();
  const scopeCanvas = document.getElementById('born-scope-canvas');
  const scope = new BornScopeRenderer(scopeCanvas, physics);

  const elClock = document.getElementById('cockpit-clock');
  const elHits = document.getElementById('val-hit-count');
  const elConv = document.getElementById('val-fringe-pct');
  const elState = document.getElementById('state-text');
  const elModeBadge = document.getElementById('slit-mode-indicator');
  const elLog = document.getElementById('telemetry-log');

  const sWave = document.getElementById('slider-wavelength');
  const sDist = document.getElementById('slider-slit-dist');
  const sWidth = document.getElementById('slider-slit-width');
  const sRate = document.getElementById('slider-particle-rate');
  const sSpeed = document.getElementById('slider-wave-speed');

  const lWave = document.getElementById('lbl-wavelength');
  const lDist = document.getElementById('lbl-slit-dist');
  const lWidth = document.getElementById('lbl-slit-width');
  const lRate = document.getElementById('lbl-particle-rate');
  const lSpeed = document.getElementById('lbl-wave-speed');

  const btnObserver = document.getElementById('btn-toggle-observer');
  const btnClear = document.getElementById('btn-clear-detector');
  const btnResetCam = document.getElementById('btn-reset-cam');
  const btnPlay = document.getElementById('btn-play-pause');
  const btnCapture = document.getElementById('btn-toggle-capture');
  const btnRestore = document.getElementById('btn-restore-ui');
  const container = document.querySelector('.cockpit-container');

  function log(msg, level = 'info') {
    const line = document.createElement('div');
    line.className = `log-line ${level === 'warn' ? 'text-warning' : level === 'ok' ? 'text-success' : 'text-dim'}`;
    const time = new Date().toTimeString().split(' ')[0];
    line.textContent = `[${time}] ${msg}`;
    elLog.appendChild(line);
    while (elLog.children.length > 50) elLog.removeChild(elLog.firstChild);
    elLog.scrollTop = elLog.scrollHeight;
  }

  let scopeDirty = true;
  const chamber = new QuantumChamberScene(
    document.getElementById('double-slit-3d-container'),
    physics,
    {
      onHit(total) {
        elHits.textContent = total.toLocaleString();
        const pct = Math.min(100, Math.floor((total / 1500) * 100));
        elConv.textContent = `${pct}%`;
        scopeDirty = true;
      }
    }
  );

  // Throttle 2D scope redraw cleanly to animation ticks when dirty
  function scopeTick() {
    if (scopeDirty) {
      scope.draw();
      scopeDirty = false;
    }
    requestAnimationFrame(scopeTick);
  }
  requestAnimationFrame(scopeTick);

  function syncParams(sourceId = null) {
    const wl = parseInt(sWave.value, 10);
    let sd = parseInt(sDist.value, 10);
    let sw = parseInt(sWidth.value, 10);
    const pr = parseInt(sRate.value, 10);
    const ws = parseInt(sSpeed.value, 10);

    // Maintain at least 4 um separation gap between the two slits
    const minGap = 4;
    if (sd < sw + minGap) {
      if (sourceId === 'slider-slit-width') {
        sw = Math.max(parseInt(sWidth.min, 10), sd - minGap);
        sWidth.value = sw;
      } else {
        sd = Math.min(parseInt(sDist.max, 10), sw + minGap);
        sDist.value = sd;
      }
    }

    lWave.textContent = `${wl} nm`;
    lDist.textContent = `${sd} μm`;
    lWidth.textContent = `${sw} μm`;
    lRate.textContent = `${pr} p/s`;
    lSpeed.textContent = `${(ws / 10).toFixed(2)} Hz`;

    physics.setParams({ wavelengthNm: wl, slitDistUm: sd, slitWidthUm: sw });
    chamber.particleRate = pr;
    chamber.waveSpeed = ws;
    chamber.syncVisuals();
    scopeDirty = true;
  }

  [sWave, sDist, sWidth, sRate, sSpeed].forEach((el) => {
    el.addEventListener('input', () => syncParams(el.id));
  });
  sWave.addEventListener('change', () => log(`Spectrum set to ${sWave.value} nm (${QuantumPhysicsModel.spectrumLabel(parseInt(sWave.value, 10))})`));
  sDist.addEventListener('change', () => log(`Slit spacing set to ${sDist.value} μm`));
  sWidth.addEventListener('change', () => log(`Slit aperture set to ${sWidth.value} μm`));

  function setObserverUi(observed) {
    physics.setParams({ observerOn: observed });
    chamber.clearDetector();
    chamber.syncVisuals();
    scopeDirty = true;

    if (observed) {
      btnObserver.classList.add('paused');
      btnObserver.querySelector('.btn-lbl').textContent = 'OBSERVER: ACTIVE';
      btnObserver.querySelector('.material-symbols-outlined').textContent = 'visibility_off';
      elModeBadge.textContent = 'PARTICLE STATE';
      elModeBadge.className = 'mode-badge wave-badge';
      elState.textContent = 'Decoherence';
      elState.className = 'val text-warning';
      log('Which-Way detector ACTIVE — fringes collapsed.', 'warn');
    } else {
      btnObserver.classList.remove('paused');
      btnObserver.querySelector('.btn-lbl').textContent = 'OBSERVER: OFF';
      btnObserver.querySelector('.material-symbols-outlined').textContent = 'visibility';
      elModeBadge.textContent = 'WAVE COHERENCE';
      elModeBadge.className = 'mode-badge particle-badge';
      elState.textContent = 'Superposition';
      elState.className = 'val text-success';
      log('Observer OFF — coherent interference restored.', 'ok');
    }
  }

  btnObserver.addEventListener('click', () => setObserverUi(!physics.observerOn));
  btnClear.addEventListener('click', () => {
    chamber.clearDetector();
    scopeDirty = true;
    log('Detector & Born histogram cleared.', 'ok');
  });
  btnResetCam.addEventListener('click', () => {
    chamber.resetCamera(true);
    log('Camera orbit reset.');
  });

  btnPlay.addEventListener('click', () => {
    const playing = !chamber.isPlaying;
    chamber.isPlaying = playing;
    chamber.controls.autoRotate = playing;
    const icon = document.getElementById('play-pause-icon');
    const lbl = document.getElementById('play-pause-lbl');
    if (playing) {
      btnPlay.classList.remove('paused');
      icon.textContent = 'pause';
      lbl.textContent = 'PAUSE SIMULATION';
      log('Simulation resumed.');
    } else {
      btnPlay.classList.add('paused');
      icon.textContent = 'play_arrow';
      lbl.textContent = 'RESUME SIMULATION';
      log('Simulation paused (orbit camera remains active).', 'warn');
    }
  });

  const PRESETS = {
    'preset-electron': { label: 'Electron Beam', wl: 420, sd: 28, sw: 6, pr: 240, ws: 20, obs: false },
    'preset-red-photon': { label: 'Red Laser (633 nm)', wl: 633, sd: 50, sw: 12, pr: 120, ws: 12, obs: false },
    'preset-violet-photon': { label: 'Violet Laser (405 nm)', wl: 405, sd: 40, sw: 8, pr: 170, ws: 18, obs: false },
    'preset-coherent-slit': { label: 'Observed Decoherence', wl: 532, sd: 45, sw: 10, pr: 160, ws: 15, obs: true }
  };

  Object.entries(PRESETS).forEach(([id, cfg]) => {
    const btn = document.getElementById(id);
    if (!btn) return;
    btn.addEventListener('click', () => {
      document.querySelectorAll('.preset-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      sWave.value = cfg.wl;
      sDist.value = cfg.sd;
      sWidth.value = cfg.sw;
      sRate.value = cfg.pr;
      sSpeed.value = cfg.ws;
      syncParams();
      setObserverUi(cfg.obs);
      log(`Preset loaded: ${cfg.label}`, 'ok');
    });
  });

  function setCaptureMode(active) {
    container.classList.toggle('capture-mode', active);
    setTimeout(() => {
      chamber.resize();
      scopeDirty = true;
    }, 60);
  }
  btnCapture.addEventListener('click', () => setCaptureMode(true));
  btnRestore.addEventListener('click', () => setCaptureMode(false));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') setCaptureMode(false);
  });

  window.addEventListener('resize', () => { scopeDirty = true; });
  setInterval(() => {
    elClock.textContent = new Date().toTimeString().split(' ')[0];
  }, 1000);

  syncParams();
  log('Quantum Core v4.0 (Instanced Beam + Born Scope) ready.', 'ok');
});
