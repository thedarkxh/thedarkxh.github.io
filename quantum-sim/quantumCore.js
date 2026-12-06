/**
 * @fileoverview Pure physics, spectral color, CDF importance sampler, and 2D Born
 * probability scope renderer for the Double-Slit Quantum Simulator.
 */
(function (global) {
  'use strict';

  const BINS = 512;
  const SCREEN_HALF_SPAN = 14.5; // 3D world Z span [-14.5, +14.5]
  const SCREEN_DISTANCE_L = 20.0; // Distance from slits (x=0) to detector (x=20)
  const OPTICS_SCALE = 1.35;      // Visual fringe scaling factor

  class QuantumPhysicsModel {
    constructor() {
      this.wavelengthNm = 532;
      this.slitDistUm = 45;
      this.slitWidthUm = 10;
      this.observerOn = false;

      this.pdf = new Float64Array(BINS);
      this.cdf = new Float64Array(BINS);
      this.histogram = new Uint32Array(128);
      this.totalHits = 0;

      this.rebuildDistribution();
    }

    setParams({ wavelengthNm, slitDistUm, slitWidthUm, observerOn }) {
      if (wavelengthNm !== undefined) this.wavelengthNm = wavelengthNm;
      if (slitDistUm !== undefined) this.slitDistUm = slitDistUm;
      if (slitWidthUm !== undefined) this.slitWidthUm = slitWidthUm;
      if (observerOn !== undefined) this.observerOn = Boolean(observerOn);
      this.rebuildDistribution();
    }

    clearHistogram() {
      this.histogram.fill(0);
      this.totalHits = 0;
    }

    /**
     * Evaluates normalized intensity I(z) in [0, 1] at detector position z.
     */
    evaluateIntensity(z) {
      const d = this.slitDistUm * 0.1;
      const w = this.slitWidthUm * 0.1;
      const lambda = this.wavelengthNm;

      if (this.observerOn) {
        const zL = -d * 0.5;
        const zR = d * 0.5;

        const thetaL = Math.atan2(z - zL, SCREEN_DISTANCE_L);
        const betaL = (Math.PI * w * Math.sin(thetaL) * 1000) / (lambda * OPTICS_SCALE);
        const envL = Math.abs(betaL) < 1e-6 ? 1.0 : Math.pow(Math.sin(betaL) / betaL, 2);

        const thetaR = Math.atan2(z - zR, SCREEN_DISTANCE_L);
        const betaR = (Math.PI * w * Math.sin(thetaR) * 1000) / (lambda * OPTICS_SCALE);
        const envR = Math.abs(betaR) < 1e-6 ? 1.0 : Math.pow(Math.sin(betaR) / betaR, 2);

        return 0.5 * (envL + envR);
      }

      const theta = Math.atan2(z, SCREEN_DISTANCE_L);
      const beta = (Math.PI * w * Math.sin(theta) * 1000) / (lambda * OPTICS_SCALE);
      const envelope = Math.abs(beta) < 1e-6 ? 1.0 : Math.pow(Math.sin(beta) / beta, 2);

      const alpha = (Math.PI * d * Math.sin(theta) * 1000) / (lambda * OPTICS_SCALE);
      return envelope * Math.pow(Math.cos(alpha), 2);
    }

    /**
     * Precomputes 512-bin PDF and normalized CDF for O(log N) exact sampling.
     */
    rebuildDistribution() {
      let sum = 0;
      for (let i = 0; i < BINS; i++) {
        const u = (i + 0.5) / BINS;
        const z = (u * 2 - 1) * SCREEN_HALF_SPAN;
        const val = Math.max(0, this.evaluateIntensity(z));
        this.pdf[i] = val;
        sum += val;
      }

      if (sum <= 0) {
        for (let i = 0; i < BINS; i++) {
          this.cdf[i] = (i + 1) / BINS;
        }
        return;
      }

      let acc = 0;
      for (let i = 0; i < BINS; i++) {
        acc += this.pdf[i] / sum;
        this.cdf[i] = acc;
      }
      this.cdf[BINS - 1] = 1.0;
    }

    /**
     * Samples a Z impact coordinate distributed according to the exact CDF.
     */
    sampleZ() {
      const r = Math.random();
      let lo = 0;
      let hi = BINS - 1;
      while (lo < hi) {
        const mid = (lo + hi) >>> 1;
        if (this.cdf[mid] < r) lo = mid + 1;
        else hi = mid;
      }
      const jitter = (Math.random() - 0.5) * ((2 * SCREEN_HALF_SPAN) / BINS);
      const z = ((lo + 0.5) / BINS * 2 - 1) * SCREEN_HALF_SPAN + jitter;
      return Math.max(-SCREEN_HALF_SPAN, Math.min(SCREEN_HALF_SPAN, z));
    }

    recordHit(z) {
      this.totalHits++;
      const norm = (z + SCREEN_HALF_SPAN) / (2 * SCREEN_HALF_SPAN);
      const bin = Math.max(0, Math.min(this.histogram.length - 1, Math.floor(norm * this.histogram.length)));
      this.histogram[bin]++;
    }

    static wavelengthToRgb(nm) {
      if (nm < 440) return [139, 92, 246];  // Violet
      if (nm < 490) return [56, 189, 248];  // Cyan-Blue
      if (nm < 515) return [16, 185, 129];  // Emerald-Cyan
      if (nm < 575) return [34, 197, 94];   // Green
      if (nm < 600) return [250, 204, 21];  // Amber-Yellow
      if (nm < 630) return [249, 115, 22];  // Orange
      return [244, 63, 94];                 // Crimson-Red
    }

    static wavelengthToHex(nm) {
      const [r, g, b] = QuantumPhysicsModel.wavelengthToRgb(nm);
      return (r << 16) | (g << 8) | b;
    }

    static wavelengthToCss(nm, alpha = 1) {
      const [r, g, b] = QuantumPhysicsModel.wavelengthToRgb(nm);
      return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    }

    static spectrumLabel(nm) {
      if (nm < 440) return 'Violet';
      if (nm < 490) return 'Cyan-Blue';
      if (nm < 515) return 'Teal';
      if (nm < 575) return 'Green';
      if (nm < 600) return 'Yellow';
      if (nm < 630) return 'Orange';
      return 'Red';
    }
  }

  /**
   * Renders live Born histogram bars vs theoretical |psi(x)|^2 curve on a 2D canvas.
   */
  class BornScopeRenderer {
    constructor(canvas, physics) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.physics = physics;
    }

    resize() {
      if (!this.canvas || !this.canvas.parentElement) return;
      const rect = this.canvas.parentElement.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(200, Math.floor(rect.width));
      const h = Math.max(110, Math.floor(rect.height));
      if (this.canvas.width !== Math.floor(w * dpr) || this.canvas.height !== Math.floor(h * dpr)) {
        this.canvas.width = Math.floor(w * dpr);
        this.canvas.height = Math.floor(h * dpr);
      }
    }

    draw() {
      if (!this.canvas || !this.ctx) return;
      this.resize();
      const ctx = this.ctx;
      const W = this.canvas.width;
      const H = this.canvas.height;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const padX = 16 * dpr;
      const padTop = 14 * dpr;
      const padBot = 20 * dpr;
      const plotW = Math.max(1, W - padX * 2);
      const plotH = Math.max(1, H - padTop - padBot);

      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = '#040711';
      ctx.fillRect(0, 0, W, H);

      // Subtle oscilloscope grid
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
      ctx.lineWidth = Math.max(1, dpr * 0.75);
      for (let i = 0; i <= 4; i++) {
        const y = padTop + (plotH * i) / 4;
        ctx.beginPath();
        ctx.moveTo(padX, y);
        ctx.lineTo(padX + plotW, y);
        ctx.stroke();
      }
      for (let i = 0; i <= 8; i++) {
        const x = padX + (plotW * i) / 8;
        ctx.beginPath();
        ctx.moveTo(x, padTop);
        ctx.lineTo(x, padTop + plotH);
        ctx.stroke();
      }

      // Draw measured histogram bars normalized by peak bin
      const hist = this.physics.histogram;
      let maxHist = 1;
      for (let i = 0; i < hist.length; i++) {
        if (hist[i] > maxHist) maxHist = hist[i];
      }

      const barW = plotW / hist.length;
      const barColor = QuantumPhysicsModel.wavelengthToCss(this.physics.wavelengthNm, 0.34);
      const barStroke = QuantumPhysicsModel.wavelengthToCss(this.physics.wavelengthNm, 0.65);

      if (this.physics.totalHits > 0) {
        ctx.fillStyle = barColor;
        ctx.strokeStyle = barStroke;
        ctx.lineWidth = Math.max(1, dpr * 0.6);
        for (let i = 0; i < hist.length; i++) {
          if (hist[i] === 0) continue;
          const bh = (hist[i] / maxHist) * plotH;
          const bx = padX + i * barW;
          const by = padTop + plotH - bh;
          ctx.fillRect(bx, by, Math.max(1, barW - dpr * 0.6), bh);
        }
      }

      // Draw theoretical analytical curve I(z)
      const curveColor = this.physics.observerOn
        ? 'rgba(236, 72, 153, 0.95)'
        : QuantumPhysicsModel.wavelengthToCss(this.physics.wavelengthNm, 0.95);

      ctx.strokeStyle = curveColor;
      ctx.lineWidth = 2 * dpr;
      ctx.beginPath();
      const samples = 256;
      for (let i = 0; i <= samples; i++) {
        const u = i / samples;
        const z = (u * 2 - 1) * SCREEN_HALF_SPAN;
        const val = this.physics.evaluateIntensity(z);
        const x = padX + u * plotW;
        const y = padTop + plotH - val * plotH;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Axis labels
      ctx.fillStyle = 'rgba(148, 163, 184, 0.75)';
      ctx.font = `${Math.round(10 * dpr)}px "Share Tech Mono", monospace`;
      ctx.textAlign = 'left';
      ctx.fillText('-14.5', padX, H - 5 * dpr);
      ctx.textAlign = 'center';
      ctx.fillText('Detector Z (0)', padX + plotW * 0.5, H - 5 * dpr);
      ctx.textAlign = 'right';
      ctx.fillText('+14.5', padX + plotW, H - 5 * dpr);
    }
  }

  global.QuantumPhysicsModel = QuantumPhysicsModel;
  global.BornScopeRenderer = BornScopeRenderer;
  global.QUANTUM_CONSTANTS = { SCREEN_HALF_SPAN, SCREEN_DISTANCE_L };
})(window);
