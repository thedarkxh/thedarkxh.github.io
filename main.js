// Interactive Portfolio Controls & Scripts

function escapeHtml(str) {
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function renderMath(target = document.body) {
    if (typeof window.renderMathInElement === 'function') {
        window.renderMathInElement(target, {
            delimiters: [
                { left: '$$', right: '$$', display: true },
                { left: '$', right: '$', display: false }
            ],
            throwOnError: false
        });
    }
}

document.addEventListener('DOMContentLoaded', () => renderMath(document.body));
window.addEventListener('load', () => renderMath(document.body));

// Web Audio API Generative Synth Engine
let audioEnabled = false;
let audioCtx = null;
let ambientOsc = null;

function toggleAudioFX() {
    audioEnabled = !audioEnabled;
    const btn = document.getElementById('audio-toggle-btn');
    const icon = document.getElementById('audio-icon');

    if (audioEnabled) {
        if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
        btn.style.borderColor = '#d97706';
        btn.style.color = '#fbbf24';
        icon.className = 'fas fa-volume-up';
        playSynthClick(880, 0.05);

        try {
            ambientOsc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            ambientOsc.type = 'sine';
            ambientOsc.frequency.setValueAtTime(216, audioCtx.currentTime);
            gain.gain.setValueAtTime(0.015, audioCtx.currentTime);
            ambientOsc.connect(gain);
            gain.connect(audioCtx.destination);
            ambientOsc.start();
        } catch(e) {}
    } else {
        btn.style.borderColor = '';
        btn.style.color = '';
        icon.className = 'fas fa-volume-mute';
        if (ambientOsc) {
            try { ambientOsc.stop(); } catch(e) {}
            ambientOsc = null;
        }
    }
}

function playSynthClick(freq = 600, duration = 0.04) {
    if (!audioEnabled || !audioCtx) return;
    try {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
        gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start();
        osc.stop(audioCtx.currentTime + duration);
    } catch(e) {}
}

// Mouse Tracking Spotlight Effect for Glass Cards
document.querySelectorAll('.glass-card').forEach(card => {
    card.addEventListener('mousemove', (e) => {
        const rect = card.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        card.style.setProperty('--mouse-x', `${x}px`);
        card.style.setProperty('--mouse-y', `${y}px`);
    });
});

// Scroll Progress Bar
window.addEventListener('scroll', () => {
    const winScroll = document.body.scrollTop || document.documentElement.scrollTop;
    const height = document.documentElement.scrollHeight - document.documentElement.clientHeight;
    const scrolled = height > 0 ? (winScroll / height) * 100 : 0;
    document.getElementById('scroll-progress').style.width = scrolled + '%';
});

// Mobile Nav Drawer Toggle
function toggleMobileNav() {
    playSynthClick(500, 0.04);
    const drawer = document.getElementById('mobile-drawer');
    drawer.classList.toggle('open');
}
document.getElementById('mobile-toggle').addEventListener('click', (e) => {
    e.stopPropagation();
    toggleMobileNav();
});
document.addEventListener('click', (e) => {
    const drawer = document.getElementById('mobile-drawer');
    if (drawer.classList.contains('open') && !drawer.contains(e.target)) {
        drawer.classList.remove('open');
    }
});

// 4D Hypercube Drawer Toggle & Parameters
let hyperParams = {
    rotSpeed: 1.0,
    wProj: 2.5,
    starDensity: 200
};

function toggleHyperDrawer() {
    playSynthClick(750, 0.04);
    const drawer = document.getElementById('hypercube-drawer');
    drawer.classList.toggle('open');
}

function updateHyperParam(param, val) {
    hyperParams[param] = parseFloat(val);
    if (param === 'rotSpeed') document.getElementById('rot-val').textContent = `${hyperParams.rotSpeed.toFixed(1)}x`;
    if (param === 'wProj') document.getElementById('proj-val').textContent = hyperParams.wProj.toFixed(1);
    if (param === 'starDensity') {
        document.getElementById('star-val').textContent = val;
        initStars();
    }
}

function setPresetFX(preset) {
    playSynthClick(900, 0.05);
    if (preset === 'hypercube') {
        fxMode = 0;
        hyperParams.rotSpeed = 1.0;
        hyperParams.wProj = 2.5;
    } else if (preset === 'singularity') {
        fxMode = 0;
        hyperParams.rotSpeed = 2.5;
        hyperParams.wProj = 1.5;
    } else if (preset === 'matrix') {
        fxMode = 2;
    }

    const rotSlider = document.getElementById('slider-rot');
    const projSlider = document.getElementById('slider-proj');
    if (rotSlider) rotSlider.value = hyperParams.rotSpeed;
    if (projSlider) projSlider.value = hyperParams.wProj;
    document.getElementById('rot-val').textContent = `${hyperParams.rotSpeed.toFixed(1)}x`;
    document.getElementById('proj-val').textContent = hyperParams.wProj.toFixed(1);

    const btn = document.getElementById('fx-mode-btn');
    if (btn) btn.title = `FX Mode: ${fxModesList[fxMode]}`;

    document.querySelectorAll('.preset-fx-btn').forEach(el => {
        el.classList.toggle('active', el.dataset.preset === preset);
    });
}

// Terminal CLI & Assembly Sandbox Switcher
function handleTerminalCommand(e) {
    if (e.key === 'Enter') {
        const input = document.getElementById('term-cli-input');
        const cmd = input.value.trim().toLowerCase();
        if (!cmd) return;

        const content = document.getElementById('term-content');
        let response = '';

        if (cmd === 'help') {
            response = `Commands: <span class="t-key">whoami</span>, <span class="t-key">flagships</span>, <span class="t-key">orbital</span>, <span class="t-key">math</span>, <span class="t-key">workflow</span>, <span class="t-key">skills</span>, <span class="t-key">nrai</span>, <span class="t-key">programs</span>, <span class="t-key">mext</span>, <span class="t-key">clear</span>`;
        } else if (cmd === 'whoami') {
            response = `Samar Aditya — Undergraduate Engineering Applicant | Computational Science, Systems & Applied Physics`;
        } else if (cmd === 'flagships') {
            response = `Flagships: 1. Orbital Command (3D Globe / SGP4) | 2. Math Logic Engine (Symbolic CAS) | 3. Quantum Wave Sim Suite`;
        } else if (cmd === 'orbital') {
            response = `Orbital Command: satellite.js SGP4 Propagator | ECI -> ECEF -> Geodetic | react-globe.gl (10,594 TLE Satellites, 24h Pass Scanner)`;
        } else if (cmd === 'math') {
            response = `Math Logic Engine: Infix -> AST Parser | Symbolic Differentiation & Integration Rules | LaTeX Step Proofs`;
        } else if (cmd === 'workflow') {
            response = `AI-Assisted Workflow: Directed Human Architecture + AI Acceleration (Claude/Antigravity/Hermes) + Formal Code Verification`;
        } else if (cmd === 'skills') {
            response = `Computational Physics: SGP4 Orbital Mechanics, Wave Shaders, Calculus ASTs | Systems: C, Assembly, WebGL, Linux | AI Pipelines`;
        } else if (cmd === 'nrai') {
            response = `NRAI Shooter ID: PSHM2411200901 | Event: 10M Air Pistol | National Rank: 822 (66th NSCC)`;
        } else if (cmd === 'programs' || cmd === 'mext') {
            response = `Target Programs: Computational Science, Computer Engineering, Electrical & Information Engineering (Japan & International 2027)`;
        } else if (cmd === 'clear') {
            content.innerHTML = `<div class="terminal-line"><span class="t-comment">// Terminal cleared. Type 'help' for available research queries.</span></div>`;
            input.value = '';
            playSynthClick(700, 0.03);
            return;
        } else {
            response = `zsh: command not found: ${escapeHtml(cmd)}. Type 'help' for research queries.`;
        }

        playSynthClick(900, 0.05);
        content.innerHTML += `<div class="terminal-line"><span class="t-prompt">➜</span> <span class="t-key">${escapeHtml(cmd)}</span></div>`;
        content.innerHTML += `<div class="terminal-line" style="margin-bottom:12px;"><span class="t-val">${response}</span></div>`;
        input.value = '';
        content.scrollTop = content.scrollHeight;
    }
}

function switchTermTab(tab, btn) {
    playSynthClick(650, 0.03);
    document.querySelectorAll('#about .terminal-nav .term-tab').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');

    const content = document.getElementById('term-content');
    if (tab === 'stats') {
        content.innerHTML = `
            <div class="terminal-line"><span class="t-prompt">➜</span> <span class="t-key">applicant.name</span> = <span class="t-val">"Samar Aditya"</span></div>
            <div class="terminal-line"><span class="t-prompt">➜</span> <span class="t-key">applicant.status</span> = <span class="t-val">"Grade 12 (PCM) / Engineering Applicant · 2027"</span></div>
            <div class="terminal-line"><span class="t-prompt">➜</span> <span class="t-key">research.focus</span> = [<span class="t-val">"Orbital Ephemeris"</span>, <span class="t-val">"Symbolic CAS"</span>, <span class="t-val">"Wave Mechanics"</span>]</div>
            <div class="terminal-line"><span class="t-prompt">➜</span> <span class="t-key">target.programs</span> = [<span class="t-val">"Computational Science"</span>, <span class="t-val">"Computer Engineering"</span>, <span class="t-val">"Systems"</span>]</div>
            <div class="terminal-line"><span class="t-prompt">➜</span> <span class="t-key">athletic.record</span> = <span class="t-val">"10M Air Pistol (National Rank 822)"</span></div>
            <div class="terminal-line"><span class="t-comment">// Type 'flagships', 'orbital', 'math', or 'workflow' for deep dives!</span></div>
        `;
    } else if (tab === 'asm') {
        content.innerHTML = `
            <div class="terminal-line"><span class="t-comment">// Core Flagship Systems Specification</span></div>
            <div class="terminal-line"><span class="t-prompt">01_ORBITAL</span>: <span class="t-val">satellite.js SGP4 | ECI->ECEF->Geodetic | 10,594 TLE Satellites</span></div>
            <div class="terminal-line"><span class="t-prompt">02_MATH_CAS</span>: <span class="t-val">Infix->AST Parser | LIATE Integration Rules | Non-Elementary Detection</span></div>
            <div class="terminal-line"><span class="t-prompt">03_QUANTUM</span>: <span class="t-val">Three.js GLSL Wave Shaders | Double-Slit Interference | Rejection Sampling</span></div>
            <div class="terminal-line"><span class="t-key">STATUS</span>: <span class="t-val">Verified Mathematical Formulations & Client-Side Engines</span></div>
        `;
    } else if (tab === 'hardware') {
        content.innerHTML = `
            <div class="terminal-line"><span class="t-prompt">➜</span> <span class="t-key">physical.lab</span> = [<span class="t-val">"Tesla Coil"</span>, <span class="t-val">"Plasma Generator"</span>, <span class="t-val">"AM Radio Circuits"</span>]</div>
            <div class="terminal-line"><span class="t-prompt">➜</span> <span class="t-key">shooting.gear</span> = <span class="t-val">"10M Match Grade Precision Air Pistol"</span></div>
            <div class="terminal-line"><span class="t-prompt">➜</span> <span class="t-key">biomechanics</span> = <span class="t-val">"Extreme breath control, static stability, precision trigger pull"</span></div>
            <div class="terminal-line"><span class="t-comment">// Physical sciences and precision athletic discipline.</span></div>
        `;
    } else if (tab === 'stack') {
        content.innerHTML = `
            <div class="terminal-line"><span class="t-prompt">➜</span> <span class="t-key">languages</span> = [<span class="t-val">"Python"</span>, <span class="t-val">"TypeScript / JavaScript"</span>, <span class="t-val">"C"</span>, <span class="t-val">"SQL / Bash"</span>]</div>
            <div class="terminal-line"><span class="t-prompt">➜</span> <span class="t-key">rendering</span> = [<span class="t-val">"WebGL / Three.js"</span>, <span class="t-val">"HTML5 Canvas"</span>, <span class="t-val">"LaTeX"</span>]</div>
            <div class="terminal-line"><span class="t-prompt">➜</span> <span class="t-key">ai_orchestration</span> = [<span class="t-val">"Antigravity"</span>, <span class="t-val">"Claude Code"</span>, <span class="t-val">"Hermes Pipeline"</span>]</div>
        `;
    }
}

// Projects Filter & Search (composed)
let activeProjectCategory = 'all';

function applyProjectFilters() {
    const searchEl = document.getElementById('project-search');
    const query = searchEl ? searchEl.value.trim().toLowerCase() : '';
    document.querySelectorAll('.project-card').forEach(card => {
        const cardCat = card.getAttribute('data-cat');
        const title = (card.getAttribute('data-title') || '').toLowerCase();
        const matchesCat = activeProjectCategory === 'all' || cardCat === activeProjectCategory;
        const matchesQuery = !query || title.includes(query);
        card.style.display = matchesCat && matchesQuery ? 'flex' : 'none';
    });
}

function filterProjects(cat, btn) {
    playSynthClick(700, 0.04);
    activeProjectCategory = cat;
    document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    applyProjectFilters();
}

function searchProjects() {
    applyProjectFilters();
}

// 10M Pistol Competition Match Simulator & Target Range
const TARGET_OUTER_RADIUS = 95;
const ISSF_OUTER_RADIUS_MM = 77.75; // Standard 10m air pistol 1-ring diameter is 155.5 mm
let totalShotsCount = 1;
let matchScores = [10.9];

function scoreFromDistance(dist) {
    // Continuous radial decimal scoring from 10.9 (center) to 1.0 (outer edge r=95)
    const raw = 10.9 - (dist / TARGET_OUTER_RADIUS) * 9.9;
    return parseFloat(Math.max(1.0, Math.min(10.9, raw)).toFixed(1));
}

function appendShotMarker(group, x, y) {
    const newShot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    newShot.setAttribute('cx', x);
    newShot.setAttribute('cy', y);
    newShot.setAttribute('r', '3.5');
    newShot.setAttribute('fill', '#ffffff');
    newShot.setAttribute('stroke', '#ef4444');
    newShot.setAttribute('stroke-width', '1.5');
    group.appendChild(newShot);
}

function gaussianOffset(sigma) {
    const u1 = Math.max(1e-7, Math.random());
    const u2 = Math.random();
    return Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2) * sigma;
}

function fireTargetShot(e) {
    const svg = document.getElementById('target-disc-svg');
    const rect = svg.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (200 / rect.width);
    const y = (e.clientY - rect.top) * (200 / rect.height);

    const dx = x - 100;
    const dy = y - 100;
    const dist = Math.sqrt(dx * dx + dy * dy);

    if (dist > TARGET_OUTER_RADIUS) {
        document.getElementById('target-shot-status').textContent = 'Click inside the target rings to fire a shot!';
        return;
    }

    playSynthClick(1200, 0.06);
    const score = scoreFromDistance(dist);
    const mmDist = (dist * (ISSF_OUTER_RADIUS_MM / TARGET_OUTER_RADIUS)).toFixed(1);

    matchScores.push(score);
    appendShotMarker(document.getElementById('shot-marks-group'), x, y);

    totalShotsCount++;
    updateScorecardDisplay();
    document.getElementById('target-shot-status').innerHTML =
        `Shot #${totalShotsCount}: <strong style="color:#ffffff">${score.toFixed(1)}</strong> score fired! (Offset: ${mmDist} mm)`;
}

function simulateMatchSeries() {
    playSynthClick(1100, 0.08);
    const group = document.getElementById('shot-marks-group');
    group.innerHTML = '';
    matchScores = [];

    for (let i = 1; i <= 10; i++) {
        let dx = gaussianOffset(6.5);
        let dy = gaussianOffset(6.5);
        let dist = Math.sqrt(dx * dx + dy * dy);
        if (dist > TARGET_OUTER_RADIUS) {
            const scale = (TARGET_OUTER_RADIUS - 2) / dist;
            dx *= scale;
            dy *= scale;
            dist = TARGET_OUTER_RADIUS - 2;
        }
        const score = scoreFromDistance(dist);
        matchScores.push(score);
        appendShotMarker(group, 100 + dx, 100 + dy);
    }

    totalShotsCount = 10;
    updateScorecardDisplay();
    const sum = matchScores.reduce((a, b) => a + b, 0).toFixed(1);
    document.getElementById('target-shot-status').innerHTML =
        `10-Shot Series Completed! Total: <strong style="color:#fbbf24">${sum} / 109.0</strong>`;
}

function resetTargetDisc() {
    playSynthClick(500, 0.03);
    const group = document.getElementById('shot-marks-group');
    group.innerHTML = '';
    appendShotMarker(group, 100, 100);
    matchScores = [10.9];
    totalShotsCount = 1;
    updateScorecardDisplay();
    document.getElementById('target-shot-status').textContent = 'Click target to test 10M Pistol accuracy!';
}

function updateScorecardDisplay() {
    const list = document.getElementById('match-scorecard-list');
    list.innerHTML = matchScores.map((s, idx) => `
        <span class="score-pill ${s >= 10.4 ? 'bullseye' : ''}">#${idx + 1}: ${s.toFixed(1)}</span>
    `).join('');
}

// Project Modal Data & Overlays
const projectModalData = {
    orbital: {
        title: "Orbital Command 3D: Ephemeris Tracking & Pass Prediction",
        badge: "FLAGSHIP 01 • AEROSPACE & WEBGL SIMULATION",
        desc: `
            <strong>Problem:</strong> Propagating 10,500+ NORAD Two-Line Element (TLE) satellites and scanning 24-hour overhead pass windows interactively in client-side web browsers.<br><br>
            <strong>Physics & Orbital Mechanics:</strong> Ingests Two-Line Elements (TLE) from <code>stations.txt</code> (10,594 entries). Uses <code>satellite.js</code> analytical SGP4 propagation to solve Kepler's equation ($M = E - e\\sin E$) and transform coordinates across reference frames: <em>ECI &rarr; ECEF (via GMST) &rarr; Geodetic (lat/lng/alt)</em> and topocentric look angles (azimuth/elevation).<br><br>
            <strong>Systems Architecture:</strong> Built with React, Vite, and <code>react-globe.gl</code> / Three.js. Shares memoized <code>SphereGeometry</code> and <code>MeshBasicMaterial</code> instances across satellite markers, provides Starlink constellation toggle filtering, ±45-minute orbital track paths, IP geolocation fallback, and ArcGIS footprint imagery.<br><br>
            <strong>Engineering Attribution:</strong> Samar Aditya directed the orbital mechanics workflow, TLE parser, pass prediction scanner, and geolocation UX; AI coding agents accelerated React HUD and <code>react-globe.gl</code> component integration.<br><br>
            <strong>Known Limitations:</strong> SGP4 accuracy degrades after 48–72 hours without fresh TLE updates (static snapshot). Accounts for Earth's $J_2$ oblateness, omitting higher-order solar/lunar perturbations and Euclidean degree proximity approximation.
        `,
        tags: ["SGP4 Mechanics", "satellite.js", "react-globe.gl", "Three.js", "Pass Prediction"],
        link: "https://thedarkxh.github.io/orbital-command/",
        github: "https://github.com/thedarkxh/thedarkxh.github.io/tree/main/orbital-command"
    },
    mathlogic: {
        title: "Math Logic Engine: Symbolic Calculus & AST Rewriting",
        badge: "FLAGSHIP 02 • SYMBOLIC CAS & COMPUTER ALGEBRA",
        desc: `
            <strong>Problem:</strong> Automated black-box solvers give final answers without transparent mathematical proofs needed for JEE Advanced and EJU preparation.<br><br>
            <strong>AST Architecture:</strong> Parses infix strings into an immutable Abstract Syntax Tree (AST). Implements recursive descent tokenization, operator precedence hierarchies, and algebraic rewrite passes for trigonometric and exponential transformations.<br><br>
            <strong>Calculus Rewrite Engine:</strong> Applies formal product, quotient, and chain rules. Implements LIATE heuristic integration by parts ($\\int u\\,dv = uv - \\int v\\,du$) and symbolic u-substitution, performing canonical algebraic simplifications to emit step-by-step LaTeX derivation transcripts.<br><br>
            <strong>Engineering Attribution:</strong> Samar Aditya formulated the AST grammar rules, calculus transformation heuristics, and JEE/EJU test benchmark suite; AI tooling generated parser boilerplate patterns and Streamlit proof-explorer UI.<br><br>
            <strong>Failure Analysis:</strong> Explicitly catches non-elementary integrals governed by Liouville's principle ($\\int e^{-x^2} dx$, $\\int \\frac{\\sin x}{x} dx$), outputting formal boundary warnings rather than divergence errors.
        `,
        tags: ["Symbolic AST", "Calculus CAS", "LIATE Heuristics", "LaTeX Derivation", "Streamlit"],
        link: "https://samar-math-logic.streamlit.app/",
        github: "https://github.com/thedarkxh/math-logic-engine"
    },
    quantum: {
        title: "Quantum Wave Simulation Suite: Wave-Particle Duality",
        badge: "FLAGSHIP 03 • COMPUTATIONAL PHYSICS & WAVE MECHANICS",
        desc: `
            <strong>Problem:</strong> Visualizing two-slit wave interference, observer-induced wavefunction collapse, and discrete quantum measurement statistics interactively in 3D.<br><br>
            <strong>Wave Mechanics:</strong> Custom GLSL vertex and fragment shaders evaluate coherent spherical wavefront superposition ($w_1 + w_2$) vs. observer-collapsed amplitude ($\\sqrt{w_1^2 + w_2^2}$) across a deforming Three.js fluid floor mesh.<br><br>
            <strong>Statistical Sampling:</strong> Rejection-sampled particle impacts accumulate up to 12,000 hits onto a live 2D <code>CanvasTexture</code> detector screen alongside the analytical Fresnel-Kirchhoff diffraction profile ($I(\\theta) = \\cos^2\\alpha (\\frac{\\sin\\beta}{\\beta})^2$).<br><br>
            <strong>Engineering Attribution:</strong> Samar Aditya formulated the interference equations, observer collapse toggle, and rejection-sampling rules; AI tooling assisted in Three.js shader and cockpit UI scaffolding.
        `,
        tags: ["GLSL Shaders", "Three.js r128", "Fresnel Diffraction", "CanvasTexture"],
        link: "https://thedarkxh.github.io/quantum-sim/",
        github: "https://github.com/thedarkxh/thedarkxh.github.io/tree/main/quantum-sim"
    },
    cbse: {
        title: "CBSE Next-Gen Portal (Teds Mordare)",
        badge: "Web Infrastructure Prototype",
        desc: "A redesign concept for the Central Board of Secondary Education portal. Built as a React + Vite SPA featuring client-side <code>localStorage</code> state simulation, role-based student/admin flows, and responsive schedule/test interfaces.",
        tags: ["React", "Vite", "localStorage", "Tailwind CSS"],
        link: "https://thedarkxh.github.io/cbse-mock/"
    },
    bridge: {
        title: "Social News Bridge (Telegram-Meta-Bridge)",
        badge: "Automation Pipeline",
        desc: "Automated media pipeline that intercepts Telegram news channels, executes 1080x1920 image formatting, and uses Pillow, gTTS, FFmpeg, and instagrapi to generate and publish Instagram Reels.",
        tags: ["Python", "Meta / Instagram", "FFmpeg", "Telegram Bot API", "Automation"],
        link: "https://github.com/thedarkxh/Telegram-Meta-Bridge"
    },
    newsbot: {
        title: "Autonomous News Engine (my-news-bot)",
        badge: "Containerized Linux Daemon",
        desc: "Resilient containerized scraper running on Docker and GitHub Actions cron workflows with Google Drive deduplication state to stream, filter, and publish international news updates.",
        tags: ["Python", "Docker", "GitHub Actions", "Async Scraping"],
        link: "https://github.com/thedarkxh/my-news-bot"
    },
    morse: {
        title: "CipherWave / Morse Code Signal Processor",
        badge: "Web Audio & Signal Encoding",
        desc: "Real-time Morse code and cryptographic cipher translator featuring Web Audio API frequency synthesis, WAV audio export, and binary pulse wave visualization.",
        tags: ["Web Audio API", "Signal Encoding", "Oscillators", "Cryptography"],
        link: "https://thedarkxh.github.io/Morse/"
    },
    ironvault: {
        title: "IronVault & NULL Security Suite",
        badge: "Security & Cryptography",
        desc: "Zero-dependency client-side Web Crypto suite (NULL Secure Messenger) implementing 600k-iteration PBKDF2, ECDH/ECDSA key exchange, AES-GCM encryption, and 1,026-byte fixed traffic padding alongside IronVault file encoding.",
        tags: ["Web Crypto API", "ECDH / AES-GCM", "PBKDF2", "Privacy Protocols"],
        link: "https://thedarkxh.github.io/null/",
        github: "https://github.com/thedarkxh/darkest-data-encoder"
    },
    physics3d: {
        title: "3D Kinematics & Mechanics Simulation Suite",
        badge: "Kinematics & Mechanics",
        desc: "Custom Python + Jupyter simulation suite for calculating 3D projectile trajectories, numerical arc-length path distances, and interactive kinematic parameters.",
        tags: ["Python", "NumPy", "Matplotlib", "Jupyter Notebook"],
        link: "https://github.com/thedarkxh/Physics-Engine-3D/"
    },
    mahaos: {
        title: "MahaOS & mahac Native ELF64 Compiler",
        badge: "OS KERNEL • ZERO-DEPENDENCY COMPILER",
        desc: `
            <strong>Compiler Stack (<code>compiler/</code>):</strong> Pure-Python lexer, recursive-descent AST parser, direct x86_64 machine-code generator, and ELF64 <code>PT_LOAD</code> executable builder supporting bilingual Russian (<code>фн</code>, <code>пусть</code>, <code>вызов</code>) and English syntax plus direct port I/O intrinsics (<code>inb</code>/<code>outb</code>/<code>rdtsc</code>).<br><br>
            <strong>Bare-Metal Kernel (<code>boot/</code> + <code>kernel/kernel.maha</code>):</strong> Two-stage Real Mode &rarr; 64-bit Long Mode bootloader, COM1 UART serial console, ATA PIO disk I/O + simple LBA filesystem (<code>MAHAFS</code>), Realtek RTL8139 PCI NIC driver (ARP/IPv4/ICMP/UDP), Bochs BGA 1024&times;768x32bpp GUI compositor, and QEMU verification harnesses.
        `,
        tags: ["Python Compiler", "ELF64", "x86_64 Long Mode", "BGA Framebuffer", "QEMU"],
        github: "https://github.com/thedarkxh/MahaOS"
    },
    allenapp: {
        title: "Allen Timetable & Test Management Portal",
        badge: "FULL-STACK NEXT.JS • TYPESCRIPT • SUPABASE",
        desc: `
            <strong>Architecture:</strong> Next.js 16 App Router + TypeScript portal backed by Supabase PostgreSQL with SQL schema migrations and Row-Level Security (RLS) policies.<br><br>
            <strong>Security &amp; Features:</strong> HTTP-only cookie session validation protecting server-action mutations (<code>LoginForm.tsx</code>), public server-rendered student schedule views, weekly test records, and documented architecture/UI specs in <code>docs/</code>.
        `,
        tags: ["Next.js", "TypeScript", "Supabase", "PostgreSQL RLS", "Tailwind CSS"],
        github: "https://github.com/thedarkxh/allen-app"
    },
    dashboard: {
        title: "Electron Multi-Tool Desktop Workspace",
        badge: "DESKTOP SYSTEMS • ELECTRON • NODE-PTY",
        desc: `
            <strong>Architecture:</strong> Local-first Electron + React + TypeScript desktop hub featuring strict <code>contextIsolation</code> preload bridges and persistent JSON workspace storage.<br><br>
            <strong>Subsystems:</strong> Multi-tab PTY terminal multiplexer (<code>node-pty</code> + <code>xterm.js</code>), embedded Chromium <code>webview</code> workspace with ad-filtering rules, and integrated task/goal management bundled via <code>electron-builder</code>.
        `,
        tags: ["Electron", "React / Vite", "node-pty", "xterm.js", "IPC Preload"],
        github: "https://github.com/thedarkxh/dashboard-app"
    }
};

function openProjectModal(key) {
    playSynthClick(800, 0.05);
    const data = projectModalData[key];
    if (!data) return;

    const modalBody = document.getElementById('modal-body');
    modalBody.innerHTML = `
        <div style="font-size: 0.8rem; font-family: var(--font-mono); color: var(--accent-primary); margin-bottom: 6px;">${data.badge}</div>
        <h3 style="font-family: var(--font-heading); font-size: 1.6rem; color: #fff; margin-bottom: 14px;">${data.title}</h3>
        <div style="color: var(--text-muted); font-size: 0.92rem; margin-bottom: 24px; line-height: 1.7;">${data.desc}</div>
        <div style="display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 24px;">
            ${data.tags.map(t => `<span class="badge-tag">${t}</span>`).join('')}
        </div>
        <div style="display: flex; gap: 12px; flex-wrap: wrap;">
            ${data.link ? `<a href="${data.link}" target="_blank" class="btn-primary" style="display: inline-flex;"><span>Launch Live Application</span> <i class="fas fa-external-link-alt"></i></a>` : ''}
            ${data.github ? `<a href="${data.github}" target="_blank" class="btn-secondary" style="display: inline-flex;"><i class="fab fa-github"></i> <span>View Repository</span></a>` : ''}
            ${!data.link && !data.github ? `<span class="btn-secondary" style="opacity: 0.6; cursor: default;">Interactive Local Prototype</span>` : ''}
        </div>
    `;

    renderMath(modalBody);
    document.getElementById('project-modal').classList.add('open');
}

function closeProjectModal() {
    document.getElementById('project-modal').classList.remove('open');
}

// Command Palette (Ctrl + K)
function openCmdPalette() {
    playSynthClick(750, 0.04);
    document.getElementById('cmd-palette-overlay').classList.add('open');
    document.getElementById('cmd-search-input').focus();
}

function closeCmdPalette() {
    document.getElementById('cmd-palette-overlay').classList.remove('open');
}

document.getElementById('open-cmd-btn').addEventListener('click', openCmdPalette);

window.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        const overlay = document.getElementById('cmd-palette-overlay');
        if (overlay.classList.contains('open')) {
            closeCmdPalette();
        } else {
            openCmdPalette();
        }
    } else if (e.key === 'Escape') {
        closeCmdPalette();
        closeProjectModal();
        document.getElementById('hypercube-drawer').classList.remove('open');
        document.getElementById('mobile-drawer').classList.remove('open');
    }
});

function filterCmdItems() {
    const query = document.getElementById('cmd-search-input').value.toLowerCase();
    const items = document.querySelectorAll('.cmd-item');
    items.forEach(item => {
        const text = item.textContent.toLowerCase();
        item.style.display = text.includes(query) ? 'flex' : 'none';
    });
}

// 4D Hypercube & Physics Background Canvas Engine
const canvas = document.getElementById('canvas-4d');
const ctx = canvas.getContext('2d');
let width, height;

let fxMode = 0; // 0: Hypercube, 1: Constellation, 2: Matrix
const fxModesList = ['Hypercube', 'Constellation', 'Matrix'];

function cycleFXMode() {
    fxMode = (fxMode + 1) % fxModesList.length;
    const btn = document.getElementById('fx-mode-btn');
    btn.title = `FX Mode: ${fxModesList[fxMode]}`;
    playSynthClick(950, 0.05);
}

const textSnippets = [
    "E = mc²",
    "iℏ(∂Ψ/∂t) = HΨ",
    "R_μν - ½R g_μν + Λ g_μν = (8πG/c⁴) T_μν",
    "S = k_B ln W",
    "∇ ⋅ E = ρ / ε₀",
    "Δx Δp ≥ ℏ / 2",
    "10M AIR PISTOL SCORE: 10.9"
];

// 4D Tesseract (Hypercube) vertices (16) and edges (32)
const tesseractVerts = [];
for (let i = 0; i < 16; i++) {
    tesseractVerts.push([
        (i & 1) ? 1 : -1,
        (i & 2) ? 1 : -1,
        (i & 4) ? 1 : -1,
        (i & 8) ? 1 : -1
    ]);
}
const tesseractEdges = [];
for (let i = 0; i < 16; i++) {
    for (let j = i + 1; j < 16; j++) {
        const diff = i ^ j;
        if (diff && (diff & (diff - 1)) === 0) {
            tesseractEdges.push([i, j]);
        }
    }
}
let hyperAngle = 0;

let stars = [];
let nebulaClouds = [];
let floatingTexts = [];
let fragments = [];
const eventHorizon = 110;

function resize() {
    width = canvas.width = window.innerWidth;
    height = canvas.height = window.innerHeight;
}
window.addEventListener('resize', resize);
resize();

function initStars() {
    stars = [];
    const count = hyperParams.starDensity || 200;
    for (let i = 0; i < count; i++) {
        const radius = Math.random() * (width * 0.7);
        stars.push({
            x: Math.random() * width,
            y: Math.random() * height,
            angle: Math.random() * Math.PI * 2,
            radius: radius,
            speed: (Math.random() * 0.6 + 0.2) / Math.max(radius, 50),
            size: Math.random() * 1.5 + 0.5,
            color: Math.random() > 0.7 ? 'rgba(217, 119, 6, ' : 'rgba(255, 255, 255, ',
            alpha: Math.random() * 0.5 + 0.1
        });
    }
}

function initSpace() {
    initStars();
    nebulaClouds = [];
    floatingTexts = [];

    for (let i = 0; i < 25; i++) {
        nebulaClouds.push({
            angle: Math.random() * Math.PI * 2,
            radius: 80 + i * 10,
            speed: 0.005 / (i * 0.1 + 1),
            size: 150 + Math.random() * 200,
            color: i % 2 === 0 ? 'rgba(217, 119, 6, ' : 'rgba(234, 88, 12, ',
            alpha: 0.08 - (i * 0.002)
        });
    }

    for (let i = 0; i < 6; i++) {
        floatingTexts.push({
            text: textSnippets[i % textSnippets.length],
            x: Math.random() * width,
            y: Math.random() * height,
            vx: (Math.random() - 0.5) * 0.4,
            vy: (Math.random() - 0.5) * 0.4,
            scale: Math.random() * 0.4 + 0.7,
            color: 'rgba(245, 158, 11, 0.4)'
        });
    }
}
initSpace();

let mouse = { x: -1000, y: -1000 };
window.addEventListener('mousemove', (e) => {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
});

function drawTesseract(centerX, centerY) {
    hyperAngle += 0.008 * hyperParams.rotSpeed;
    const cosA = Math.cos(hyperAngle);
    const sinA = Math.sin(hyperAngle);
    const cosB = Math.cos(hyperAngle * 0.7);
    const sinB = Math.sin(hyperAngle * 0.7);
    const baseScale = Math.min(width, height) * 0.16;

    const projected = tesseractVerts.map(([vx, vy, vz, vw]) => {
        // Rotate in XW plane
        const x1 = vx * cosA - vw * sinA;
        const w1 = vx * sinA + vw * cosA;
        // Rotate in YZ plane
        const y1 = vy * cosB - vz * sinB;
        const z1 = vy * sinB + vz * cosB;
        // Rotate in XY plane
        const x2 = x1 * cosB - y1 * sinB;
        const y2 = x1 * sinB + y1 * cosB;

        const wDist = Math.max(1.15, hyperParams.wProj);
        const p4 = 1 / (wDist - w1);
        const x3 = x2 * p4;
        const y3 = y2 * p4;
        const z3 = z1 * p4;
        const p3 = 2.6 / (3.2 - z3);

        return [centerX + x3 * baseScale * p3, centerY + y3 * baseScale * p3];
    });

    ctx.strokeStyle = 'rgba(245, 158, 11, 0.18)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (const [a, b] of tesseractEdges) {
        ctx.moveTo(projected[a][0], projected[a][1]);
        ctx.lineTo(projected[b][0], projected[b][1]);
    }
    ctx.stroke();

    ctx.fillStyle = 'rgba(251, 191, 36, 0.35)';
    for (const [px, py] of projected) {
        ctx.beginPath();
        ctx.arc(px, py, 2, 0, Math.PI * 2);
        ctx.fill();
    }
}

function draw() {
    ctx.clearRect(0, 0, width, height);
    const centerX = width / 2;
    const centerY = height / 2;

    if (fxMode === 0) {
        // Hypercube Space Mode
        for (const cloud of nebulaClouds) {
            cloud.angle += cloud.speed * hyperParams.rotSpeed;
            const cx = centerX + Math.cos(cloud.angle) * cloud.radius;
            const cy = centerY + Math.sin(cloud.angle) * cloud.radius;
            const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, cloud.size);
            grad.addColorStop(0, cloud.color + cloud.alpha + ')');
            grad.addColorStop(1, cloud.color + '0)');
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(cx, cy, cloud.size, 0, Math.PI * 2);
            ctx.fill();
        }

        drawTesseract(centerX, centerY);

        for (const star of stars) {
            star.angle += star.speed * hyperParams.rotSpeed;
            const sx = centerX + Math.cos(star.angle) * star.radius;
            const sy = centerY + Math.sin(star.angle) * star.radius;
            ctx.fillStyle = star.color + star.alpha + ')';
            ctx.beginPath();
            ctx.arc(sx, sy, star.size, 0, Math.PI * 2);
            ctx.fill();
        }
    } else if (fxMode === 1) {
        // Constellation Network Mode
        for (let i = 0; i < stars.length; i++) {
            const s = stars[i];
            s.x += Math.cos(s.angle) * 0.3 * hyperParams.rotSpeed;
            s.y += Math.sin(s.angle) * 0.3 * hyperParams.rotSpeed;
            if (s.x < 0) s.x = width;
            if (s.x > width) s.x = 0;
            if (s.y < 0) s.y = height;
            if (s.y > height) s.y = 0;

            ctx.fillStyle = 'rgba(217, 119, 6, 0.6)';
            ctx.beginPath();
            ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
            ctx.fill();

            for (let j = i + 1; j < stars.length; j++) {
                const s2 = stars[j];
                const dx = s.x - s2.x;
                const dy = s.y - s2.y;
                const dist = Math.sqrt(dx * dx + dy * dy);
                if (dist < 90) {
                    ctx.strokeStyle = `rgba(217, 119, 6, ${0.15 - dist / 600})`;
                    ctx.lineWidth = 0.5;
                    ctx.beginPath();
                    ctx.moveTo(s.x, s.y);
                    ctx.lineTo(s2.x, s2.y);
                    ctx.stroke();
                }
            }
        }
    } else if (fxMode === 2) {
        // Matrix Streams Mode
        ctx.fillStyle = 'rgba(245, 158, 11, 0.4)';
        ctx.font = '12px "Fira Code", monospace';
        for (let i = 0; i < 40; i++) {
            const x = (i * width / 40);
            const y = (Date.now() * 0.05 * hyperParams.rotSpeed + i * 120) % height;
            ctx.fillText(String.fromCharCode(0x30A0 + Math.floor(Math.random() * 96)), x, y);
        }
    }

    // Draw Floating Math Texts
    ctx.textAlign = 'center';
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
        const t = floatingTexts[i];
        const dxBH = centerX - t.x;
        const dyBH = centerY - t.y;
        const distBH = Math.sqrt(dxBH * dxBH + dyBH * dyBH);

        if (distBH < eventHorizon) {
            for (let j = 0; j < 4; j++) {
                fragments.push({
                    x: t.x + (Math.random() - 0.5) * 10,
                    y: t.y + (Math.random() - 0.5) * 10,
                    vx: (Math.random() - 0.5) * 3,
                    vy: (Math.random() - 0.5) * 3,
                    color: '245, 158, 11',
                    life: 1.0
                });
            }
            t.x = Math.random() > 0.5 ? -100 : width + 100;
            t.y = Math.random() * height;
            t.text = textSnippets[Math.floor(Math.random() * textSnippets.length)];
            continue;
        }

        const safeDist = Math.max(1, distBH);
        let gravity = 500 / (safeDist * safeDist);
        if (gravity > 1.2) gravity = 1.2;
        t.vx += (dxBH / safeDist) * gravity;
        t.vy += (dyBH / safeDist) * gravity;

        t.vx *= 0.97;
        t.vy *= 0.97;
        t.x += t.vx;
        t.y += t.vy;

        ctx.fillStyle = t.color;
        ctx.font = `${Math.floor(14 * t.scale)}px 'Fira Code', monospace`;
        ctx.fillText(t.text, t.x, t.y);
    }

    // Draw Fragments
    for (let i = fragments.length - 1; i >= 0; i--) {
        const f = fragments[i];
        f.x += f.vx;
        f.y += f.vy;
        f.life -= 0.025;
        if (f.life <= 0) {
            fragments.splice(i, 1);
            continue;
        }
        ctx.fillStyle = `rgba(${f.color}, ${f.life})`;
        ctx.beginPath();
        ctx.arc(f.x, f.y, 1.5, 0, Math.PI * 2);
        ctx.fill();
    }

    requestAnimationFrame(draw);
}

draw();
