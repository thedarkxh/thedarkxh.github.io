# Samar Aditya 🛰️⚡

**Undergraduate Engineering Applicant | Computational Science · Systems · Electronics**  
*I design and build computational and physical systems to explore problems in physics and engineering.*

[![Portfolio](https://img.shields.io/badge/Live_Portfolio-thedarkxh.github.io-d97706?style=for-the-badge&logo=googlechrome&logoColor=white)](https://thedarkxh.github.io/)
[![LinkedIn](https://img.shields.io/badge/LinkedIn-samar--maharia-0077b5?style=for-the-badge&logo=linkedin&logoColor=white)](https://www.linkedin.com/in/samar-maharia/)
[![NRAI Shooter ID](https://img.shields.io/badge/NRAI_Rank-822_(10M_Pistol)-ef4444?style=for-the-badge&logo=target&logoColor=white)](https://thedarkxh.github.io/#athletics)

---

## 🔬 Featured Research & Engineering (Flagship Systems)

### 1. [Orbital Command 3D](https://thedarkxh.github.io/orbital-command/) — *Real-Time Ephemeris & 3D WebGL Engine*
* **Core Problem:** Propagating 10,500+ NORAD Two-Line Elements (TLEs) and computing ground-station pass windows interactively in a standard browser environment.
* **Physics & Math:** Runs SGP4 analytical perturbation propagation via `satellite.js` over `stations.txt`, converting ECI coordinates via GMST into geodetic latitude/longitude/altitude and topocentric azimuth/elevation pass predictions.
* **Architecture:** Built with React, Vite, and `react-globe.gl` / Three.js using memoized shared satellite geometries/materials, Starlink constellation filtering, IP/Browser geolocation fallback, and ArcGIS footprint imagery.
* **Technical Whitepaper:** [`docs/ORBITAL_COMMAND_TECHNICAL_REPORT.md`](docs/ORBITAL_COMMAND_TECHNICAL_REPORT.md)
* **Stack:** React, Vite, WebGL, Three.js (`react-globe.gl`), `satellite.js`.

### 2. [Math Logic Engine](https://samar-math-logic.streamlit.app/) — *Symbolic Calculus & AST Transformation CAS*
* **Core Problem:** Generating step-by-step symbolic derivation transcripts for competitive engineering calculus (JEE Advanced & EJU) rather than black-box numeric answers.
* **Architecture:** Recursive descent lexer/parser generates an immutable Abstract Syntax Tree (AST); pattern-matching rewrite rules execute differentiation and integration by parts (LIATE heuristic) with algebraic simplification passes.
* **Edge Cases & Failure Analysis:** Explicitly handles non-elementary integrals (Liouville's theorem) with domain boundary warnings.
* **Technical Whitepaper:** [`docs/MATH_LOGIC_ENGINE_TECHNICAL_REPORT.md`](docs/MATH_LOGIC_ENGINE_TECHNICAL_REPORT.md)
* **Stack:** Python, Symbolic AST Grammar, LaTeX Rendering, Streamlit.

### 3. [Quantum Wave Simulation Suite](https://thedarkxh.github.io/quantum-sim/) — *Wave-Particle Duality & Interference*
* **Core Problem:** Real-time 3D visualization of coherent two-slit wave interference, observer-induced decoherence, and discrete particle impact accumulation.
* **Physics:** Custom GLSL shaders evaluate coherent superposition ($w_1 + w_2$) vs. observed collapse ($\sqrt{w_1^2 + w_2^2}$) while rejection-sampled particles accumulate onto a 2D `CanvasTexture` detector matching the Fresnel-Kirchhoff diffraction profile.
* **Technical Whitepaper:** [`docs/QUANTUM_WAVE_SIM_TECHNICAL_REPORT.md`](docs/QUANTUM_WAVE_SIM_TECHNICAL_REPORT.md)
* **Stack:** Three.js, GLSL Shaders, HTML5 Canvas, JavaScript.

---

## 🌐 Live Web Demos & Technical Documentation

### Deployed Interactive Applications
| Project | Description | Live Demo |
| :--- | :--- | :--- |
| **Orbital Command 3D** | Real-time SGP4 satellite & ephemeris WebGL tracker | [thedarkxh.github.io/orbital-command/](https://thedarkxh.github.io/orbital-command/) |
| **Quantum Wave Simulation Suite** | 3D Three.js/GLSL double-slit wave & observer decoherence simulator | [thedarkxh.github.io/quantum-sim/](https://thedarkxh.github.io/quantum-sim/) |
| **NULL Secure Messenger** | Zero-dependency client-side E2EE & ECDH messaging web client | [thedarkxh.github.io/null/](https://thedarkxh.github.io/null/) |
| **CBSE Next-Gen Portal** | Role-based academic portal prototype with `localStorage` simulation & React SPA | [thedarkxh.github.io/cbse-mock/](https://thedarkxh.github.io/cbse-mock/) |
| **CipherWave / Morse** | Real-time Morse code & cipher signal processor with Web Audio WAV export | [thedarkxh.github.io/Morse/](https://thedarkxh.github.io/Morse/) |
| **MahaOS & `mahac`** | Bilingual (RU/EN) x86_64/ELF64 compiler & bare-metal QEMU kernel | [github.com/thedarkxh/MahaOS](https://github.com/thedarkxh/MahaOS) |
| **Allen Portal & Desktop Hub** | Full-stack Next.js/Supabase app (`allen-app`) & Electron PTY workspace (`dashboard-app`) | [allen-app](https://github.com/thedarkxh/allen-app) · [dashboard-app](https://github.com/thedarkxh/dashboard-app) |

### Engineering Reports (`docs/`)
* [`docs/ORBITAL_COMMAND_TECHNICAL_REPORT.md`](docs/ORBITAL_COMMAND_TECHNICAL_REPORT.md) — Orbital Command architecture, SGP4 kinematics, and WebGL instancing notes
* [`docs/MATH_LOGIC_ENGINE_TECHNICAL_REPORT.md`](docs/MATH_LOGIC_ENGINE_TECHNICAL_REPORT.md) — Symbolic AST grammar, LIATE integration heuristics, and boundary analysis
* [`docs/QUANTUM_WAVE_SIM_TECHNICAL_REPORT.md`](docs/QUANTUM_WAVE_SIM_TECHNICAL_REPORT.md) — GLSL radial wavefront interference, observer collapse, and Born rejection sampling
* [`docs/AI_ASSISTED_ENGINEERING_WORKFLOW.md`](docs/AI_ASSISTED_ENGINEERING_WORKFLOW.md) — 5-stage human-directed AI engineering pipeline and responsibility matrix

---

## ⚡ Directed AI Engineering & Academic Integrity

I use modern AI-assisted engineering workflows (Claude Code, Antigravity, Hermes) to accelerate implementation while retaining full responsibility for:
1. **Mathematical Theory & Physical Modeling:** Deriving equations, reference frames, and algorithms.
2. **System Architecture & Data Schemas:** Defining pipeline boundaries, memory budgets, and state stores.
3. **Formal Verification & Profiling:** Profiling runtime allocations, debugging numerical edge cases, and auditing against real datasets.
4. **Technical Defensibility:** Fully understanding and defending every engineering trade-off in an academic review.

*Read the full methodology:* [`docs/AI_ASSISTED_ENGINEERING_WORKFLOW.md`](docs/AI_ASSISTED_ENGINEERING_WORKFLOW.md)

---

## 🛠️ Technical Capabilities & Toolkit

* **Computational Physics & Math:** Orbital Mechanics (SGP4), Coordinate Reference Transforms, Symbolic AST Grammars, Classical Kinematics, Linear Algebra, Vector Calculus.
* **Languages & Systems:** Python, TypeScript / JavaScript, C, SQL, Bash, LaTeX.
* **Systems & Graphics:** WebGL, Three.js, Electron IPC, Docker, Supabase / PostgreSQL, Linux / POSIX.
* **Hardware & Electronics:** Tesla Coil / High-voltage plasma apparatus, AM Radio circuitry, 10M Precision Air Pistol match biomechanics.

---

## 🏆 Athletic Distinctions & Extracurriculars

* **NRAI National Shooting Championship (10M Air Pistol):** National Rank **822** (Shooter ID: `PSHM2411200901`).
* **Government Interschool District Shooting Championship:** **Silver Medalist** (Qualified for State Championship).
* **Taekwondo (Heroes Cup):** **Silver and Bronze Medalist** in Poomsae.
* *Athletic discipline builds the intense focus, mental stamina, and precision required for engineering research.*

---

## 🎯 Target Undergraduate Programs (Japan 2027)

* **Tokyo Institute of Technology (Institute of Science Tokyo):** School of Science / Dept. of Physics & Systems Engineering.
* **Kyoto University:** Faculty of Science / Department of Physics (Astrophysics & Theoretical Modeling).
* **Tohoku University:** School of Engineering (Information Science & Mechanical Aerospace).

---

## 📫 Contact & Connect

* **Portfolio:** [https://thedarkxh.github.io/](https://thedarkxh.github.io/)
* **LinkedIn:** [https://www.linkedin.com/in/samar-maharia/](https://www.linkedin.com/in/samar-maharia/)
* **Email:** samar.aditya.jp@gmail.com
