# 🛰️ Orbital Command: Technical Specification & Engineering Report
**System:** High-Performance 3D Orbital Tracking & Ephemeris Visualization Engine  
**Author / Lead Architect:** Samar Aditya  
**Target:** Undergraduate Admissions & Research Technical Portfolio  
**Live Application:** [thedarkxh.github.io/orbital-command/](https://thedarkxh.github.io/orbital-command/)  

---

## 1. Executive Summary & Problem Statement

Modern Low Earth Orbit (LEO) and Geostationary (GEO) environments contain over 27,000 tracked anthropogenic objects. Web-based ephemeris viewers traditionally suffer from two crippling constraints:
1. **Computational Bottleneck:** Propagating SGP4 orbital equations in JavaScript for thousands of objects per frame creates severe CPU thread starvation ($O(N)$ execution overhead).
2. **Rendering Bottleneck:** Naive WebGL implementations incur an individual draw call per mesh, causing massive GPU pipeline stalls above ~500 objects.

**Orbital Command** resolves this by pairing `satellite.js` SGP4 analytical propagation with a `react-globe.gl` / Three.js 3D globe pipeline, shared memoized satellite geometries/materials (`useMemo`), and constellation filtering (`Show Starlink Constellation`), visualizing **10,500+ TLE-tracked satellites** (`stations.txt`) interactively in the browser.

```
+-----------------------------------------------------------------------------------+
|                            ORBITAL COMMAND ARCHITECTURE                           |
+-----------------------------------------------------------------------------------+
|  [ NORAD / CelesTrak TLE Dataset (stations.txt) ]                                 |
|                   │                                                               |
|                   ▼                                                               |
|  [ SGP4 Analytical Propagator ] ────► satellite.js ECI -> GMST -> Geodetic        |
|                   │                                                               |
|                   ▼                                                               |
|  [ Topocentric Look Angles    ] ────► Azimuth, Elevation, & 24h Pass Prediction   |
|                   │                                                               |
|                   ▼                                                               |
|  [ react-globe.gl / Three.js  ] ────► Memoized Shared Geometries + Orbit Paths    |
|                   │                                                               |
|                   ▼                                                               |
|  [ Interactive Telemetry HUD  ] ────► Search, Geolocation, & ArcGIS Snapshots     |
+-----------------------------------------------------------------------------------+
```

---

## 2. Physics & Mathematical Formulation

### 2.1 Orbital Representation via Two-Line Elements (TLE)
The state of an orbiting body is defined by classical Keplerian orbital elements with secular/periodic rate perturbations:
* **Semi-Major Axis ($a$)** & **Eccentricity ($e$):** Defining the geometry of the orbital ellipse.
* **Inclination ($i$):** Tilt of the orbital plane relative to the equatorial plane.
* **Right Ascension of the Ascending Node ($\Omega$ / RAAN):** Orientation of the orbital plane in inertial space.
* **Argument of Perigee ($\omega$):** Angle from the ascending node to periapsis.
* **Mean Anomaly ($M$):** Fraction of the orbital period elapsed since perigee passage.

### 2.2 Kepler's Equation & Numerical Solution
To determine eccentric anomaly $E$ from mean anomaly $M$, the engine solves Kepler's transcendental equation:
$$M = E - e \sin E$$

Newton-Raphson iterative refinement is evaluated until convergence within tolerance $\epsilon < 10^{-7}$:
$$E_{k+1} = E_k - \frac{E_k - e \sin E_k - M}{1 - e \cos E_k}$$

### 2.3 Coordinate Transformations
1. **Perifocal to Earth-Centered Inertial (ECI - J2000):**
   $$\mathbf{r}_{\text{ECI}} = \mathbf{R}_z(-\Omega) \mathbf{R}_x(-i) \mathbf{R}_z(-\omega) \mathbf{r}_{\text{perifocal}}$$
2. **ECI to Earth-Centered Earth-Fixed (ECEF):**
   Accounting for Greenwich Mean Sidereal Time ($\theta_{\text{GMST}}$) and Earth rotation rate $\omega_\oplus$:
   $$\begin{bmatrix} x_{\text{ECEF}} \\ y_{\text{ECEF}} \\ z_{\text{ECEF}} \end{bmatrix} = \begin{bmatrix} \cos \theta_{\text{GMST}} & \sin \theta_{\text{GMST}} & 0 \\ -\sin \theta_{\text{GMST}} & \cos \theta_{\text{GMST}} & 0 \\ 0 & 0 & 1 \end{bmatrix} \begin{bmatrix} x_{\text{ECI}} \\ y_{\text{ECI}} \\ z_{\text{ECI}} \end{bmatrix}$$
3. **ECEF to Three.js Cartesian System:** Scale normalization with Earth radius $R_\oplus = 6378.137\text{ km} \mapsto 1.0\text{ unit}$.

---

## 3. Systems & Rendering Architecture

### 3.1 `react-globe.gl` Scene & Memoized Geometry Sharing
* Rather than allocating fresh geometries and materials per satellite per render, `THREE.SphereGeometry` and `THREE.MeshBasicMaterial` instances are memoized via `useMemo` and shared across all rendered satellite meshes (`objectsData` in `react-globe.gl`), with constellation filtering to toggle dense LEO shells (Starlink).
* Propagation ticks every 2 seconds via `setInterval`, computing geodetic `{lat, lng, alt}` coordinates across loaded TLE entries and rendering a ±45-minute ground-track path for the selected target.

### 3.2 Dynamic Telemetry, Geolocation & Pass Prediction
* Clicking or searching any satellite highlights the target, flies the camera to track it (`pointOfView`), displays altitude, coordinates, and inferred metadata (owner/operator/bands), and computes upcoming >10° elevation passes over the user's ground station (via Browser Geolocation or `get.geojs.io` IP fallback).
* Integrates ArcGIS World Imagery map export snapshots centered over the selected satellite's sub-satellite footprint.

---

## 4. Engineering Attribution & Methodology

| Component | Samar Aditya (Lead Direction) | AI Tooling (Claude Code / Antigravity) |
| :--- | :--- | :--- |
| **System Architecture** | Defined core pipeline, React component split (`Sidebar` / `Globe`), and TLE propagation cadence. | Generated initial `react-globe.gl` / Vite boilerplate & HUD layout. |
| **Orbital Mechanics** | Specified `satellite.js` SGP4 propagation, GMST ECI→ECEF→Geodetic flow, and 24-hour pass scanning. | Assisted in integrating coordinate conversion helpers and orbit-track path arrays. |
| **Performance Tuning** | Memoized shared `THREE.SphereGeometry`/`Material` instances and added Starlink toggle filtering. | Refactored component hooks and responsive sidebar controls. |
| **Validation & Testing** | Tested ISS/Starlink searches, TLE parsing (`stations.txt`), and pass elevation calculations. | Assisted in error handling for geolocation fallbacks. |

---

## 5. Dataset & Runtime Metrics

* **Loaded Catalog:** 10,594 TLE entries (`31,782` lines in `orbital-command/stations.txt`).
* **Propagation Cadence:** 2-second position updates with ±45-minute orbital trajectory paths for selected satellites.
* **Pass Scanning Window:** 24-hour minute-by-minute elevation check (`> 10°` elevation threshold).
* **Known Optimization Opportunity:** Moving TLE `satrec` parsing out of the 2-second loop, offloading SGP4 propagation to a Web Worker, and migrating `react-globe.gl` `objectsData` meshes to `THREE.InstancedMesh` would eliminate main-thread frame spikes when all 10k+ Starlink objects are visible simultaneously.

---

## 6. Known Limitations & Theoretical Edge Cases

1. **Stale TLE Ephemeris Degradation:** Analytical SGP4 accuracy drops significantly after 48–72 hours without fresh TLE updates (`stations.txt` is a static snapshot) due to unmodeled upper-atmospheric solar flare density fluctuations.
2. **J2 Secular Drift vs High-Order Geopotential ($J_3, J_4$):** SGP4 accounts for Earth's oblateness ($J_2$) and primary drag ($B^*$), but does not integrate high-fidelity non-spherical harmonics or third-body solar/lunar gravitational perturbations needed for centimeter-level orbit determination.
3. **Euclidean Degree Distance & Main-Thread Re-Parsing:** Target distance from the user currently approximates angular separation in degrees rather than spherical Haversine/3D slant range, and `twoline2satrec` is re-invoked inside the 2s interval.

---

## 7. Conclusion & Research Roadmap

Orbital Command demonstrates browser-based SGP4 orbital visualization and ground-station pass telemetry. Planned architectural upgrades include pre-parsing `satrec` records on load, running SGP4 propagation in a dedicated Web Worker, switching satellite rendering to `THREE.InstancedMesh` with `Float32Array` matrices, and adding live CelesTrak TLE syncing with a staleness indicator.
