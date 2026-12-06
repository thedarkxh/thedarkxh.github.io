/**
 * @fileoverview Three.js WebGL 3D double-slit chamber with single-draw-call InstancedMesh
 * particle beam, custom GLSL wavefield shader, and CanvasTexture detector accumulation.
 */
(function (global) {
  'use strict';

  const MAX_IN_FLIGHT = 256;

  class QuantumChamberScene {
    constructor(containerEl, physics, callbacks = {}) {
      this.container = containerEl;
      this.physics = physics;
      this.onHit = callbacks.onHit || null;

      this.isPlaying = true;
      this.particleRate = 120;
      this.waveSpeed = 15;
      this.wavePhase = 0;
      this.spawnAcc = 0;
      this.textureDirty = false;
      this.lastTime = performance.now();
      this.rafId = null;

      this.activeParticles = [];
      this.dummy = new THREE.Object3D();

      this._initThree();
      this._buildEmitter();
      this._buildDetector();
      this._buildFluidTank();
      this._buildBarrier();
      this._buildInstancedBeam();
      this._buildProbabilityLine();
      this._setupResize();

      this.syncVisuals();
      this._animate();
    }

    _initThree() {
      const w = Math.max(100, this.container.clientWidth || 800);
      const h = Math.max(100, this.container.clientHeight || 420);

      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color(0x03050d);
      this.scene.fog = new THREE.FogExp2(0x03050d, 0.013);

      this.camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 400);
      this.resetCamera(false);

      const isMobile = window.innerWidth <= 768;
      this.renderer = new THREE.WebGLRenderer({ antialias: !isMobile, powerPreference: 'high-performance' });
      this.renderer.setSize(w, h);
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
      this.container.appendChild(this.renderer.domElement);

      this.controls = new THREE.OrbitControls(this.camera, this.renderer.domElement);
      this.controls.enableDamping = true;
      this.controls.dampingFactor = 0.06;
      this.controls.maxPolarAngle = Math.PI / 2 - 0.05;
      this.controls.minDistance = 12;
      this.controls.maxDistance = 85;
      this.controls.autoRotate = true;
      this.controls.autoRotateSpeed = 0.4;

      this.scene.add(new THREE.AmbientLight(0xffffff, 0.2));
      const keyLight = new THREE.DirectionalLight(0xffffff, 0.75);
      keyLight.position.set(-14, 22, 12);
      this.scene.add(keyLight);
    }

    resetCamera(animateDamping = true) {
      if (!this.camera) return;
      this.camera.position.set(-17, 15, 27);
      if (this.controls) {
        this.controls.target.set(-1, -0.5, 0);
        if (!animateDamping) this.controls.update();
      }
    }

    _buildEmitter() {
      const barrelGeo = new THREE.CylinderGeometry(1.3, 1.9, 6.5, 24);
      barrelGeo.rotateZ(Math.PI / 2);
      const barrelMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.85 });

      this.emitter = new THREE.Mesh(barrelGeo, barrelMat);
      this.emitter.position.set(-22, 0, 0);
      this.scene.add(this.emitter);

      const ringGeo = new THREE.TorusGeometry(1.25, 0.14, 8, 32);
      ringGeo.rotateY(Math.PI / 2);
      this.nozzleMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
      this.nozzleRing = new THREE.Mesh(ringGeo, this.nozzleMat);
      this.nozzleRing.position.set(3.25, 0, 0);
      this.emitter.add(this.nozzleRing);

      this.nozzleLight = new THREE.PointLight(0x38bdf8, 1.4, 16);
      this.nozzleLight.position.set(-18.5, 0, 0);
      this.scene.add(this.nozzleLight);
    }

    _buildDetector() {
      const planeGeo = new THREE.PlaneGeometry(30, 15);
      planeGeo.rotateY(-Math.PI / 2);

      this.detectorCanvas = document.createElement('canvas');
      this.detectorCanvas.width = 512;
      this.detectorCanvas.height = 256;
      this._clearDetectorCanvas();

      this.detectorTexture = new THREE.CanvasTexture(this.detectorCanvas);
      const mat = new THREE.MeshStandardMaterial({
        map: this.detectorTexture,
        roughness: 0.55,
        metalness: 0.1,
        emissive: 0x02040a
      });

      this.detectorMesh = new THREE.Mesh(planeGeo, mat);
      this.detectorMesh.position.set(20, 0, 0);
      this.scene.add(this.detectorMesh);
    }

    _clearDetectorCanvas() {
      const ctx = this.detectorCanvas.getContext('2d');
      const W = this.detectorCanvas.width;
      const H = this.detectorCanvas.height;
      ctx.fillStyle = '#02040a';
      ctx.fillRect(0, 0, W, H);

      ctx.strokeStyle = 'rgba(56, 189, 248, 0.06)';
      ctx.lineWidth = 1;
      for (let x = 0; x <= W; x += 32) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
      }
      for (let y = 0; y <= H; y += 32) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
      }
    }

    _buildFluidTank() {
      const geo = new THREE.PlaneGeometry(42, 32, 80, 60);
      this.fluidMat = new THREE.ShaderMaterial({
        uniforms: {
          u_phase: { value: 0.0 },
          u_wavelength: { value: 532.0 },
          u_slitWidth: { value: 1.0 },
          u_observerOn: { value: 0.0 },
          u_emitterPos: { value: new THREE.Vector2(-22.0, 0.0) },
          u_slit1Pos: { value: new THREE.Vector2(0.0, -2.25) },
          u_slit2Pos: { value: new THREE.Vector2(0.0, 2.25) },
          u_waveColor: { value: new THREE.Color(0x38bdf8) }
        },
        vertexShader: `
          uniform float u_phase;
          uniform float u_wavelength;
          uniform float u_slitWidth;
          uniform float u_observerOn;
          uniform vec2 u_emitterPos;
          uniform vec2 u_slit1Pos;
          uniform vec2 u_slit2Pos;
          varying float vAmp;

          void main() {
            vec2 p = vec2(position.x - 1.0, position.y);
            float amp = 0.0;
            float lambda = u_wavelength / 40.0;
            float k = 6.2831853 / lambda;

            if (p.x < 0.0) {
              float r = distance(p, u_emitterPos);
              amp = sin(k * r - u_phase) / sqrt(r + 1.0);
              if (p.x > -1.0) {
                float halfW = u_slitWidth * 0.5;
                bool open1 = abs(p.y - u_slit1Pos.y) <= halfW;
                bool open2 = abs(p.y - u_slit2Pos.y) <= halfW;
                if (!open1 && !open2) {
                  amp *= mix(1.0, 0.0, smoothstep(-1.0, 0.0, p.x));
                }
              }
            } else {
              float r1 = distance(p, u_slit1Pos);
              float r2 = distance(p, u_slit2Pos);
              if (u_observerOn > 0.5) {
                float w1 = 0.72 * sin(k * r1 - u_phase) / sqrt(r1 + 1.0);
                float w2 = 0.72 * sin(k * r2 - u_phase) / sqrt(r2 + 1.0);
                amp = sqrt(w1 * w1 + w2 * w2) * sign(w1 + w2);
              } else {
                float w1 = 0.65 * sin(k * r1 - u_phase) / sqrt(r1 + 0.8);
                float w2 = 0.65 * sin(k * r2 - u_phase) / sqrt(r2 + 0.8);
                amp = w1 + w2;
              }
              if (p.x > 19.2) {
                amp *= smoothstep(20.0, 19.2, p.x);
              }
            }

            amp *= smoothstep(16.0, 12.5, abs(p.y));
            vAmp = amp;

            vec3 displaced = position;
            displaced.z += amp * 1.45;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
          }
        `,
        fragmentShader: `
          uniform vec3 u_waveColor;
          uniform float u_observerOn;
          varying float vAmp;

          void main() {
            vec3 base = vec3(0.012, 0.018, 0.04);
            vec3 trough = vec3(0.86, 0.14, 0.52);
            float maxA = (u_observerOn > 0.5) ? 1.0 : 1.35;
            float n = clamp(vAmp / maxA, -1.0, 1.0);
            vec3 col = (n >= 0.0) ? mix(base, u_waveColor, n) : mix(base, trough, -n);
            gl_FragColor = vec4(col, 0.9);
          }
        `,
        transparent: true,
        side: THREE.DoubleSide
      });

      this.fluidMesh = new THREE.Mesh(geo, this.fluidMat);
      this.fluidMesh.rotation.x = -Math.PI / 2;
      this.fluidMesh.position.set(-1.0, -2.0, 0.0);
      this.scene.add(this.fluidMesh);

      const wireMat = new THREE.ShaderMaterial({
        uniforms: this.fluidMat.uniforms,
        vertexShader: this.fluidMat.vertexShader,
        fragmentShader: 'void main() { gl_FragColor = vec4(0.12, 0.45, 0.85, 0.14); }',
        wireframe: true,
        transparent: true
      });
      this.fluidWire = new THREE.Mesh(geo, wireMat);
      this.fluidWire.rotation.x = -Math.PI / 2;
      this.fluidWire.position.set(-1.0, -1.98, 0.0);
      this.scene.add(this.fluidWire);

      const borderPts = [
        new THREE.Vector3(-22, -2.0, -16),
        new THREE.Vector3(20, -2.0, -16),
        new THREE.Vector3(20, -2.0, 16),
        new THREE.Vector3(-22, -2.0, 16),
        new THREE.Vector3(-22, -2.0, -16)
      ];
      this.scene.add(new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(borderPts),
        new THREE.LineBasicMaterial({ color: 0x1e293b })
      ));
    }

    _buildBarrier() {
      const h = 10;
      const t = 0.8;
      const wallMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.85, roughness: 0.3 });

      this.wallLeft = new THREE.Mesh(new THREE.BoxGeometry(t, h, 1), wallMat);
      this.wallMid = new THREE.Mesh(new THREE.BoxGeometry(t, h, 1), wallMat);
      this.wallRight = new THREE.Mesh(new THREE.BoxGeometry(t, h, 1), wallMat);
      this.scene.add(this.wallLeft, this.wallMid, this.wallRight);

      const slitGeo = new THREE.CylinderGeometry(0.28, 0.28, h - 0.05, 16, 1, true);
      this.slitMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.72, side: THREE.DoubleSide });
      this.slitL = new THREE.Mesh(slitGeo, this.slitMat);
      this.slitR = new THREE.Mesh(slitGeo, this.slitMat);
      this.scene.add(this.slitL, this.slitR);
    }

    _buildInstancedBeam() {
      const sphereGeo = new THREE.SphereGeometry(0.24, 10, 10);
      this.beamMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
      this.beamMesh = new THREE.InstancedMesh(sphereGeo, this.beamMat, MAX_IN_FLIGHT);
      this.beamMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.beamMesh.count = 0;
      this.scene.add(this.beamMesh);
    }

    _buildProbabilityLine() {
      const pts = [];
      for (let i = 0; i <= 180; i++) pts.push(new THREE.Vector3(19.8, -5.0, 0));
      this.probGeo = new THREE.BufferGeometry().setFromPoints(pts);
      this.probMat = new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85 });
      this.probLine = new THREE.Line(this.probGeo, this.probMat);
      this.scene.add(this.probLine);
    }

    _setupResize() {
      this._resizeHandler = () => this.resize();
      window.addEventListener('resize', this._resizeHandler);
      if (typeof ResizeObserver !== 'undefined') {
        this._ro = new ResizeObserver(() => this.resize());
        this._ro.observe(this.container);
      }
    }

    resize() {
      if (!this.container || !this.renderer || !this.camera) return;
      const w = this.container.clientWidth;
      const h = this.container.clientHeight;
      if (!w || !h) return;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    }

    syncVisuals() {
      const d = this.physics.slitDistUm * 0.1;
      const w = this.physics.slitWidthUm * 0.1;
      const halfSpan = 16.0;
      const s1Z = -d * 0.5;
      const s2Z = d * 0.5;

      const leftW = halfSpan + (s1Z - w * 0.5);
      this.wallLeft.visible = leftW > 0.05;
      if (this.wallLeft.visible) {
        this.wallLeft.scale.set(1, 1, leftW);
        this.wallLeft.position.set(0, 0, -halfSpan + leftW * 0.5);
      }

      const rightW = halfSpan - (s2Z + w * 0.5);
      this.wallRight.visible = rightW > 0.05;
      if (this.wallRight.visible) {
        this.wallRight.scale.set(1, 1, rightW);
        this.wallRight.position.set(0, 0, halfSpan - rightW * 0.5);
      }

      const midW = (s2Z - w * 0.5) - (s1Z + w * 0.5);
      this.wallMid.visible = midW > 0.05;
      if (this.wallMid.visible) {
        this.wallMid.scale.set(1, 1, midW);
        this.wallMid.position.set(0, 0, 0);
      }

      this.slitL.position.set(0, 0, s1Z);
      this.slitL.scale.set(w * 1.4, 1, w * 1.4);
      this.slitR.position.set(0, 0, s2Z);
      this.slitR.scale.set(w * 1.4, 1, w * 1.4);

      const hex = global.QuantumPhysicsModel.wavelengthToHex(this.physics.wavelengthNm);
      const col = new THREE.Color(hex);
      this.nozzleLight.color.copy(col);
      this.nozzleMat.color.copy(col);
      this.beamMat.color.copy(col);
      this.slitMat.color.setHex(this.physics.observerOn ? 0xec4899 : hex);

      this.fluidMat.uniforms.u_wavelength.value = this.physics.wavelengthNm;
      this.fluidMat.uniforms.u_slitWidth.value = w;
      this.fluidMat.uniforms.u_slit1Pos.value.set(0, s1Z);
      this.fluidMat.uniforms.u_slit2Pos.value.set(0, s2Z);
      this.fluidMat.uniforms.u_observerOn.value = this.physics.observerOn ? 1.0 : 0.0;
      this.fluidMat.uniforms.u_waveColor.value.copy(col);

      // Update 3D intensity curve vertices in-place (zero allocations)
      const posAttr = this.probGeo.attributes.position;
      const span = global.QUANTUM_CONSTANTS.SCREEN_HALF_SPAN;
      for (let i = 0; i < posAttr.count; i++) {
        const z = -span + (2 * span * i) / (posAttr.count - 1);
        const yVal = this.physics.evaluateIntensity(z);
        posAttr.setXYZ(i, 19.8, -5.0 + yVal * 4.5, z);
      }
      posAttr.needsUpdate = true;
      this.probMat.color.setHex(this.physics.observerOn ? 0xec4899 : hex);
    }

    clearDetector() {
      this.physics.clearHistogram();
      this._clearDetectorCanvas();
      this.detectorTexture.needsUpdate = true;
      if (this.onHit) this.onHit(0);
    }

    _spawnParticle() {
      if (this.activeParticles.length >= MAX_IN_FLIGHT) {
        const oldest = this.activeParticles.shift();
        this._commitHit(oldest.targetZ, oldest.targetY, oldest.wl);
      }
      const d = this.physics.slitDistUm * 0.1;
      this.activeParticles.push({
        progress: 0,
        speed: 1.35,
        slitZ: Math.random() > 0.5 ? d * 0.5 : -d * 0.5,
        targetZ: this.physics.sampleZ(),
        targetY: (Math.random() - 0.5) * 9.6,
        wl: this.physics.wavelengthNm
      });
    }

    _commitHit(z, y, wl) {
      this.physics.recordHit(z);
      const ctx = this.detectorCanvas.getContext('2d');
      const W = this.detectorCanvas.width;
      const H = this.detectorCanvas.height;
      const canX = ((z + 15) / 30) * (W - 50) + 25;
      const canY = ((-y + 7.5) / 15) * (H - 45) + 22.5;

      const grad = ctx.createRadialGradient(canX, canY, 0, canX, canY, 3.2);
      grad.addColorStop(0, global.QuantumPhysicsModel.wavelengthToCss(wl, 1.0));
      grad.addColorStop(0.45, global.QuantumPhysicsModel.wavelengthToCss(wl, 0.55));
      grad.addColorStop(1, 'rgba(0,0,0,0)');

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(canX, canY, 3.2, 0, Math.PI * 2);
      ctx.fill();

      this.textureDirty = true;
      if (this.onHit) this.onHit(this.physics.totalHits);
    }

    _stepParticles(dt) {
      let writeIdx = 0;
      for (let i = this.activeParticles.length - 1; i >= 0; i--) {
        const p = this.activeParticles[i];
        p.progress += p.speed * dt;
        if (p.progress >= 1.0) {
          this._commitHit(p.targetZ, p.targetY, p.wl);
          this.activeParticles.splice(i, 1);
          continue;
        }

        let x, y, z;
        if (p.progress < 0.5) {
          const t = p.progress * 2.0;
          x = -22.0 * (1.0 - t);
          y = -1.4;
          z = p.slitZ * t;
        } else {
          const t = (p.progress - 0.5) * 2.0;
          x = 20.0 * t;
          y = -1.4 * (1.0 - t) + p.targetY * t;
          z = p.slitZ * (1.0 - t) + p.targetZ * t;
        }

        this.dummy.position.set(x, y, z);
        this.dummy.scale.setScalar(1.0);
        this.dummy.updateMatrix();
        this.beamMesh.setMatrixAt(writeIdx++, this.dummy.matrix);
      }

      this.beamMesh.count = writeIdx;
      this.beamMesh.instanceMatrix.needsUpdate = true;
    }

    _animate() {
      this.rafId = requestAnimationFrame(() => this._animate());

      const now = performance.now();
      const dt = Math.min(0.1, Math.max(0.001, (now - this.lastTime) / 1000));
      this.lastTime = now;

      if (this.isPlaying) {
        this.wavePhase += dt * (this.waveSpeed * 0.45);
        this.fluidMat.uniforms.u_phase.value = this.wavePhase;

        this.spawnAcc += dt * this.particleRate;
        const count = Math.min(20, Math.floor(this.spawnAcc));
        this.spawnAcc -= count;
        for (let i = 0; i < count; i++) this._spawnParticle();

        this._stepParticles(dt);
      } else {
        this.spawnAcc = 0;
      }

      if (this.textureDirty) {
        this.detectorTexture.needsUpdate = true;
        this.textureDirty = false;
      }

      this.controls.update();
      this.renderer.render(this.scene, this.camera);
    }
  }

  global.QuantumChamberScene = QuantumChamberScene;
})(window);
