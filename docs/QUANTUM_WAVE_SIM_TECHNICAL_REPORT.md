# ⚛️ Quantum Wave Simulation Suite: Technical Specification & Physics Report
**System:** High-Fidelity 2D Complex Wavepacket Propagation & Double-Slit Simulator  
**Author / Lead Architect:** Samar Aditya  
**Target:** Undergraduate Admissions & Research Technical Portfolio  
**Live Application:** [thedarkxh.github.io/quantum-sim/](https://thedarkxh.github.io/quantum-sim/)  

---

## 1. Motivation & Theoretical Objective

The wave-particle duality of quantum mechanics is frequently introduced as an abstract concept. The objective of the **Quantum Wave Simulation Suite** is to bridge theoretical wave mechanics, numerical partial differential equation (PDE) solving, and interactive graphics.

The system simulates:
1. **Continuous GPU Wave Propagation:** Evaluates real-time analytical spherical wavefronts and two-slit superposition in a custom GLSL vertex/fragment shader across a Three.js deforming fluid grid (`PlaneGeometry`).
2. **Phase Interference:** Real-time spatial superposition of coherent wavefronts ($w_1 + w_2$) diffracting through adjustable dual-slit geometry (`slitDist`, `slitWidth`, `wavelength`).
3. **Decoherence & The Observer Effect:** Toggles quantum state collapse when an observation probe interacts with the slits ($\sqrt{w_1^2 + w_2^2}$ in the shader and additive single-slit intensities on the detector).
4. **Statistical Quantum Measurement:** Accumulates rejection-sampled Monte-Carlo particle impacts on a live 2D HTML5 `CanvasTexture` detector screen alongside the analytical Fresnel-Kirchhoff intensity curve.

```
+-----------------------------------------------------------------------------------+
|                     QUANTUM WAVE SIMULATION PIPELINE                             |
+-----------------------------------------------------------------------------------+
|  [ Wave Source & Slits ]   ──► Configurable λ, slit separation d, slit width w     |
|            │                                                                      |
|            ▼                                                                      |
|  [ Custom GLSL Shaders ]   ──► Evaluates coherent (w1+w2) vs collapsed wave field  |
|            │                                                                      |
|            ▼                                                                      |
|  [ 3D Slit Barrier     ]   ──► Dynamic Three.js slit geometry & glow portals      |
|            │                                                                      |
|            ▼                                                                      |
|  [ Rejection Sampler   ]   ──► Samples target Z from Fresnel-Kirchhoff profile     |
|            │                                                                      |
|            ▼                                                                      |
|  [ Canvas Detector     ]   ──► Up to 12,000 particle hits + 3D intensity curve     |
+-----------------------------------------------------------------------------------+
```

---

## 2. Physics & Mathematical Formulation

### 2.1 Wave Field Shader Model
Left of the barrier ($x < 0$), the GLSL vertex shader evaluates harmonic spherical emission from the nozzle:
$$\psi_{\text{emit}}(r, t) = \frac{\sin(k r - \omega t)}{\sqrt{r + 1}}, \quad k = \frac{2\pi}{\lambda_{\text{grid}}}$$

Right of the barrier ($x \ge 0$), wave amplitude depends on whether the Observer probe is active:
* **Coherent Superposition (`observerOn = false`):**
  $$\psi(x, z, t) = w_1(r_1, t) + w_2(r_2, t)$$
* **Observed / Decoherent (`observerOn = true`):**
  $$\psi_{\text{obs}}(x, z, t) = \operatorname{sign}(w_1 + w_2)\sqrt{w_1^2 + w_2^2}$$

### 2.2 Double-Slit Diffraction & Interference Pattern
For two slits of width $w$ separated by center-to-center distance $d$ at screen distance $L = 20.0$ units:
$$I(\theta) = \underbrace{\left(\frac{\sin\beta}{\beta}\right)^2}_{\text{Single-slit envelope}} \cdot \underbrace{\cos^2\alpha}_{\text{Double-slit interference}}$$
where $\beta = \frac{\pi w \sin\theta}{\lambda'}$ and $\alpha = \frac{\pi d \sin\theta}{\lambda'}$ (using normalized visual scale factor $1.35$).

### 2.3 Quantum Observer & Wavefunction Collapse
When the "Observer" probe is active:
* The coherent cross-interference term $\cos^2\alpha$ is replaced by the additive intensity of the two individual slits:
  $$I_{\text{observed}}(\theta) = \frac{1}{2}\left[\left(\frac{\sin\beta_L}{\beta_L}\right)^2 + \left(\frac{\sin\beta_R}{\beta_R}\right)^2\right]$$

---

## 3. Auditable Responsibility & Engineering Matrix

To ensure absolute academic transparency, all project dimensions are classified across human direction, AI assistance, and empirical verification:

| Dimension | Human Contribution (Samar Aditya) | AI Tooling (Claude Code / Antigravity) | Human Verification & Testing |
| :--- | :--- | :--- | :--- |
| **Physics Modeling** | Formulated coherent vs. collapsed interference equations and rejection-sampling behavior. | Assisted in mapping physical parameters ($\lambda, d, w$) into GLSL shader uniforms. | Verified fringe spacing responds inversely to $d$ and proportionally to $\lambda$. |
| **3D Scene & Shader Architecture** | Designed Three.js fluid mesh, adjustable slit barrier, and live `CanvasTexture` detector screen. | Scaffolded OrbitControls, wireframe overlay, and particle trail animations. | Audited and fixed per-particle GPU geometry/material leaks (`doubleSlit.js`). |
| **Interactive UI & Controls** | Designed cockpit HUD, parameter sliders, preset buttons, and capture mode (`Esc`). | Generated CSS styling and telemetry log UI bindings. | Verified parameter sync and Observer toggle state transitions in Chromium. |
| **Statistical Sampling** | Specified rejection-sampled hit accumulation (`maxHits = 12,000`, `1,500`-hit pattern scale). | Implemented Canvas radial gradient impact rendering and intensity line overlay. | Verified accumulated detector bands match the analytical curve overlay. |

---

## 4. Failure Analysis & Boundary Limitations

1. **Analytical Shader vs Full PDE Grid Solver:** The real-time 3D wave floor evaluates analytical spherical harmonics in the vertex shader (`doubleSlit.js`) rather than stepping a full finite-difference time-domain (FDTD) PDE grid, trading arbitrary obstacle scattering for guaranteed interactive frame rates.
2. **Scalar Non-Relativistic Approximation:** Models spatial interference kinematics without electron spin, relativistic Dirac spinors, or wavepacket dispersion.
3. **Rescaled Visualization Geometry:** Wavelengths ($400\text{–}750\text{ nm}$) and slit dimensions ($\mu\text{m}$) use a visual scale factor (`1.35`) so interference fringes remain clearly legible on a 30-unit detector screen.

---

## 5. Runtime Specifications

* **Particle Buffer Capacity:** Up to `12,000` tracked detector hits (`1,500` hits for `100%` pattern resolution indicator) using shared Three.js `SphereGeometry` and `MeshBasicMaterial` instances.
* **Parameter Ranges:** Wavelength $\lambda \in [400, 750]\text{ nm}$, slit separation $d \in [15, 90]\,\mu\text{m}$, slit width $w \in [5, 25]\,\mu\text{m}$, emitter flux $10\text{–}400\text{ p/s}$.
* **Rendering Stack:** Three.js `r128`, custom GLSL vertex/fragment shaders, and 2D HTML5 `CanvasTexture` detector screen.
