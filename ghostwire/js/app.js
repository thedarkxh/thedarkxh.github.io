/**
 * GhostWire Application Controller
 * Zero-knowledge drop creation, reading, steganography, panic handlers
 */

document.addEventListener('DOMContentLoaded', async () => {
  // Initialize Serverless WebRTC P2P & Permanent Identity Engine
  if (window.GW_P2P) {
    await window.GW_P2P.init();
  }
  setupIdentityUi();

  // Tab switching
  const tabBtns = document.querySelectorAll('.tab-btn');
  const tabPanels = document.querySelectorAll('.tab-panel');

  tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      tabBtns.forEach(b => b.classList.remove('active'));
      tabPanels.forEach(p => p.classList.remove('active'));
      btn.classList.add('active');
      const target = document.getElementById(btn.dataset.tab);
      if (target) target.classList.add('active');
    });
  });

  // Advanced Drop Settings Toggle
  const advToggle = document.getElementById('adv-toggle');
  const advContent = document.getElementById('adv-content');
  if (advToggle && advContent) {
    advToggle.addEventListener('click', () => {
      advContent.classList.toggle('open');
      advToggle.innerText = advContent.classList.contains('open') 
        ? '▲ Hide Protection & Decoy Options' 
        : '▼ Set Password & Duress Decoy';
    });
  }

  // Handle URL hash routing (e.g. #drop=... or #room=...)
  handleHashRouting();
  window.addEventListener('hashchange', handleHashRouting);

  // Panic Button & Double ESC listener
  setupPanicButton();

  // Bind Drop Creation
  setupDropCreation();

  // Bind Steganography
  setupSteganography();
});

// Panic escape system
function setupPanicButton() {
  const panicBtn = document.getElementById('panic-btn');
  const triggerPanic = () => {
    if (window.GW_P2P) {
      try { window.GW_P2P.burnRoom(false); } catch {}
    }
    try { sessionStorage.clear(); } catch {}
    history.replaceState(null, '', window.location.pathname);
    document.body.innerHTML = '<div style="background:#fff;color:#000;padding:2rem;font-family:sans-serif;"><h1>Documentation</h1><p>Loading reference manual...</p></div>';
    window.location.replace('https://en.wikipedia.org/wiki/Special:Random');
  };

  if (panicBtn) {
    panicBtn.addEventListener('click', triggerPanic);
  }

  let lastEscTime = 0;
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      const now = Date.now();
      if (now - lastEscTime < 450) {
        triggerPanic();
      }
      lastEscTime = now;
    }
  });
}

// Parse Hash Params
function getHashParams() {
  const hash = window.location.hash.substring(1);
  const params = new URLSearchParams(hash);
  return params;
}

// Route based on URL hash
async function handleHashRouting() {
  const params = getHashParams();

  if (params.has('contact')) {
    switchTab('tab-burner');
    await window.GW_P2P.connectDirectContact(params.get('contact'));
  } else if (params.has('code')) {
    switchTab('tab-burner');
    await window.GW_P2P.joinShortRoom(params.get('code'), params.get('pin') || '');
  } else if (params.has('pdrop')) {
    switchTab('tab-drop');
    await showLiveP2PDropReader(params.get('pdrop'), params.get('key'), params.get('salt'));
  } else if (params.has('sdrop')) {
    switchTab('tab-drop');
    await showServerlessReaderView(params.get('sdrop'), params.get('key'), params.get('salt'));
  } else if (params.has('drop')) {
    switchTab('tab-drop');
    showReaderView(params.get('drop'), params.get('key'), params.get('salt'));
  }
}

function switchTab(tabId) {
  document.querySelectorAll('.tab-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.tab === tabId);
  });
  document.querySelectorAll('.tab-panel').forEach(p => {
    p.classList.toggle('active', p.id === tabId);
  });
}

// ==========================================
// 1. DROP CREATION
// ==========================================
function setupDropCreation() {
  const createBtn = document.getElementById('create-drop-btn');
  const secretInput = document.getElementById('drop-secret');
  const ttlSelect = document.getElementById('drop-ttl');
  const burnCheckbox = document.getElementById('drop-burn-read');
  const passInput = document.getElementById('drop-password');
  const duressPassInput = document.getElementById('drop-duress-password');
  const decoySecretInput = document.getElementById('drop-decoy-secret');
  const resultCard = document.getElementById('drop-result');
  const dropLinkInput = document.getElementById('drop-link');
  const dropCopyBtn = document.getElementById('drop-copy-btn');
  const dropQrContainer = document.getElementById('drop-qr');

  createBtn?.addEventListener('click', async () => {
    const secret = secretInput.value.trim();
    if (!secret) {
      alert('Please enter a secret message to encrypt.');
      return;
    }

    createBtn.disabled = true;
    createBtn.innerText = '🔒 Encrypting in browser RAM...';

    try {
      const password = passInput.value.trim();
      const duressPassword = duressPassInput.value.trim();
      const decoySecret = decoySecretInput.value.trim();

      let encryptionKey;
      let salt = null;
      let saltStr = null;
      let keyUrlParam = null;

      if (password) {
        // Derive key with PBKDF2
        const saltBytes = GW_Crypto.randomBytes(16);
        salt = GW_Crypto.buf2base64(saltBytes);
        saltStr = encodeURIComponent(salt);
        encryptionKey = await GW_Crypto.deriveKey(password, saltBytes);
      } else {
        // Generate random AES key
        encryptionKey = await GW_Crypto.generateKey();
        keyUrlParam = await GW_Crypto.exportKey(encryptionKey);
      }

      // Encrypt main secret
      const encrypted = await GW_Crypto.encrypt(secret, encryptionKey);

      // Handle duress decoy if specified
      let decoyEncrypted = null;
      if (duressPassword && decoySecret) {
        const decoySaltBytes = GW_Crypto.randomBytes(16);
        const decoyKey = await GW_Crypto.deriveKey(duressPassword, decoySaltBytes);
        const encDecoy = await GW_Crypto.encrypt(decoySecret, decoyKey);
        decoyEncrypted = {
          ciphertext: encDecoy.ciphertext,
          iv: encDecoy.iv,
          salt: GW_Crypto.buf2base64(decoySaltBytes)
        };
      }

      // True 1-time P2P Burn-After-Read vs Stateless Self-Destruct Link
      const ttlSeconds = parseInt(ttlSelect.value, 10) || 3600;
      const dropId = [...GW_Crypto.randomBytes(12)].map(b => b.toString(16).padStart(2, '0')).join('');
      const payload = {
        id: dropId,
        c: encrypted.ciphertext,
        i: encrypted.iv,
        s: salt,
        d: decoyEncrypted ? JSON.stringify(decoyEncrypted) : null,
        e: Date.now() + ttlSeconds * 1000
      };

      let hashFragment = '';
      if (burnCheckbox.checked && window.GW_P2P) {
        window.GW_P2P.hostLiveBurnDrop(dropId, payload);
        hashFragment = `pdrop=${dropId}`;
      } else {
        const encodedPayload = GW_Crypto.buf2base64(
          new TextEncoder().encode(JSON.stringify(payload))
        ).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
        hashFragment = `sdrop=${encodedPayload}`;
      }
      if (keyUrlParam) {
        hashFragment += `&key=${keyUrlParam}`;
      }
      if (saltStr) {
        hashFragment += `&salt=${saltStr}`;
      }

      const baseUrl = window.location.href.split('#')[0];
      const fullUrl = `${baseUrl}#${hashFragment}`;
      dropLinkInput.value = fullUrl;
      resultCard.classList.remove('hidden');

      // Generate QR Code
      if (dropQrContainer && window.QRCode) {
        dropQrContainer.innerHTML = '';
        const canvas = document.createElement('canvas');
        QRCode.toCanvas(canvas, fullUrl, { width: 150, margin: 1, color: { dark: '#00ff9d', light: '#0b0d13' } });
        dropQrContainer.appendChild(canvas);
      }

      // Wipe secret input
      secretInput.value = '';
      passInput.value = '';
      duressPassInput.value = '';
      decoySecretInput.value = '';
      createBtn.innerText = 'Drop Encrypted & Ready!';
      setTimeout(() => {
        createBtn.disabled = false;
        createBtn.innerText = 'Encrypt & Generate Zero-Knowledge Link';
      }, 3000);

    } catch (err) {
      alert('Error creating encrypted drop: ' + err.message);
      createBtn.disabled = false;
      createBtn.innerText = 'Encrypt & Generate Zero-Knowledge Link';
    }
  });

  dropCopyBtn?.addEventListener('click', () => {
    navigator.clipboard.writeText(dropLinkInput.value);
    dropCopyBtn.innerText = 'Copied!';
    setTimeout(() => { dropCopyBtn.innerText = 'Copy'; }, 2000);
  });
}

// ==========================================
// 2. DROP READER & SELF-DESTRUCT
// ==========================================
async function showReaderView(dropId, keyParam, saltParam) {
  const creatorSection = document.getElementById('drop-creator');
  const readerSection = document.getElementById('drop-reader');
  if (!creatorSection || !readerSection) return;

  creatorSection.style.display = 'none';
  readerSection.style.display = 'block';

  const readerStatus = document.getElementById('reader-status');
  const readerWarning = document.getElementById('reader-warning');
  const readerPassBox = document.getElementById('reader-pass-box');
  const readerPassInput = document.getElementById('reader-pass-input');
  const readerOpenBtn = document.getElementById('reader-open-btn');
  const readerContent = document.getElementById('reader-content');
  const decryptedText = document.getElementById('decrypted-text');
  const timerDisplay = document.getElementById('burn-countdown');
  const manualBurnBtn = document.getElementById('manual-burn-btn');

  try {
    const metaRes = await fetch(`/api/drops/${dropId}/meta`);
    if (!metaRes.ok) {
      readerStatus.innerHTML = '<span style="color:var(--accent-red)">❌ This secret drop does not exist or has already been shredded.</span>';
      readerOpenBtn.style.display = 'none';
      return;
    }

    const meta = await metaRes.json();
    if (meta.hasSalt || saltParam) {
      readerPassBox.style.display = 'block';
    }

    readerWarning.innerText = meta.burnAfterRead 
      ? '⚠️ Warning: This secret will be permanently destroyed once opened.' 
      : `Expires in ${Math.round((meta.expiresAt - Date.now()) / 60000)} minutes.`;

    readerOpenBtn.onclick = async () => {
      readerOpenBtn.disabled = true;
      readerOpenBtn.innerText = 'Decrypting...';

      const dropRes = await fetch(`/api/drops/${dropId}`);
      if (!dropRes.ok) {
        alert('Drop could not be retrieved or was already burned.');
        return;
      }

      const drop = await dropRes.json();
      let decryptedMessage = null;

      try {
        if (keyParam) {
          // Direct URL key
          const key = await GW_Crypto.importKey(keyParam);
          decryptedMessage = await GW_Crypto.decrypt(drop.ciphertext, drop.iv, key);
        } else {
          // Password protected
          const enteredPass = readerPassInput.value.trim();
          if (!enteredPass) {
            alert('This drop is password protected. Please enter the password.');
            readerOpenBtn.disabled = false;
            readerOpenBtn.innerText = 'Open & Decrypt';
            return;
          }

          // Try real password
          let success = false;
          try {
            const saltBytes = GW_Crypto.base642buf(drop.salt || decodeURIComponent(saltParam));
            const derivedKey = await GW_Crypto.deriveKey(enteredPass, saltBytes);
            decryptedMessage = await GW_Crypto.decrypt(drop.ciphertext, drop.iv, derivedKey);
            success = true;
          } catch (e) {
            // Real password didn't match. Check if duress decoy exists!
            if (drop.decoyCiphertext) {
              try {
                const decoyObj = JSON.parse(drop.decoyCiphertext);
                const decoySaltBytes = GW_Crypto.base642buf(decoyObj.salt);
                const decoyKey = await GW_Crypto.deriveKey(enteredPass, decoySaltBytes);
                decryptedMessage = await GW_Crypto.decrypt(decoyObj.ciphertext, decoyObj.iv, decoyKey);
                success = true;
              } catch (decoyErr) {
                // Decoy didn't match either
              }
            }
          }

          if (!success) {
            alert('Incorrect password.');
            readerOpenBtn.disabled = false;
            readerOpenBtn.innerText = 'Open & Decrypt';
            return;
          }
        }

        // Render Secret
        readerWarning.style.display = 'none';
        readerOpenBtn.style.display = 'none';
        readerPassBox.style.display = 'none';
        readerContent.style.display = 'block';
        decryptedText.innerText = decryptedMessage;

        // Auto shred timer (60 seconds to view before page auto-clears)
        let timeLeft = 60;
        const interval = setInterval(() => {
          timeLeft--;
          if (timerDisplay) timerDisplay.innerText = `Auto-shredding view in: ${timeLeft}s`;
          if (timeLeft <= 0) {
            clearInterval(interval);
            triggerShredAnimation();
          }
        }, 1000);

        manualBurnBtn.onclick = () => {
          clearInterval(interval);
          fetch(`/api/drops/${dropId}`, { method: 'DELETE' });
          triggerShredAnimation();
        };

      } catch (err) {
        alert('Decryption failed: ' + err.message);
        readerOpenBtn.disabled = false;
        readerOpenBtn.innerText = 'Open & Decrypt';
      }
    };

  } catch (err) {
    readerStatus.innerHTML = '<span style="color:var(--accent-red)">Error loading drop.</span>';
  }
}

function triggerShredAnimation() {
  history.replaceState(null, '', window.location.pathname + window.location.search);
  const content = document.getElementById('reader-content');
  if (content) {
    content.classList.add('shredding');
    setTimeout(() => {
      content.innerHTML = '<h3 style="color:var(--accent-red);font-family:var(--font-mono)">🔥 SHREDDED & WIPED FROM EXISTENCE</h3><p style="color:var(--text-muted)">The cryptographic keys and ciphertext have been purged from memory.</p><br><button class="btn btn-secondary" onclick="window.location.href=window.location.pathname">Create New Drop</button>';
      content.classList.remove('shredding');
    }, 1200);
  }
}

function isDropBurnedLocally(dropId) {
  if (!dropId) return false;
  try {
    const list = JSON.parse(localStorage.getItem('gw_burned_drops_v1') || '[]');
    return Array.isArray(list) && list.includes(dropId);
  } catch {
    return false;
  }
}

function markDropBurnedLocally(dropId) {
  if (!dropId) return;
  try {
    const list = JSON.parse(localStorage.getItem('gw_burned_drops_v1') || '[]');
    const next = Array.isArray(list) ? list.slice(-199) : [];
    if (!next.includes(dropId)) next.push(dropId);
    localStorage.setItem('gw_burned_drops_v1', JSON.stringify(next));
  } catch {}
}

async function showLiveP2PDropReader(dropId, keyParam, saltParam) {
  const creatorSection = document.getElementById('drop-creator');
  const readerSection = document.getElementById('drop-reader');
  if (!creatorSection || !readerSection) return;
  creatorSection.style.display = 'none';
  readerSection.style.display = 'block';

  const readerStatus = document.getElementById('reader-status');
  const readerWarning = document.getElementById('reader-warning');
  const readerPassBox = document.getElementById('reader-pass-box');
  const readerPassInput = document.getElementById('reader-pass-input');
  const readerOpenBtn = document.getElementById('reader-open-btn');
  const readerContent = document.getElementById('reader-content');
  const decryptedText = document.getElementById('decrypted-text');
  const timerDisplay = document.getElementById('burn-countdown');
  const manualBurnBtn = document.getElementById('manual-burn-btn');

  if (isDropBurnedLocally(dropId)) {
    readerStatus.innerHTML = '<span style="color:var(--accent-red)">🔥 This drop has already been burned.</span>';
    readerOpenBtn.style.display = 'none';
    return;
  }
  if (saltParam) readerPassBox.style.display = 'block';
  readerWarning.innerText = '⚠️ Live P2P Burn-After-Read: Keep sender tab open until opened once, then it is wiped everywhere.';

  readerOpenBtn.onclick = async () => {
    readerOpenBtn.disabled = true;
    readerOpenBtn.innerText = 'Fetching & Burning via P2P...';
    try {
      const data = await window.GW_P2P.fetchLiveBurnDrop(dropId);
      await renderAndDecryptDropData(data, keyParam, saltParam, {
        readerStatus, readerWarning, readerPassBox, readerPassInput, readerOpenBtn, readerContent, decryptedText, timerDisplay, manualBurnBtn
      });
    } catch (err) {
      readerStatus.innerHTML = `<span style="color:var(--accent-red)">❌ ${err.message}</span>`;
      readerOpenBtn.disabled = false;
      readerOpenBtn.innerText = 'Open & Decrypt Payload';
    }
  };
}

async function renderAndDecryptDropData(data, keyParam, saltParam, ui) {
  if (data.e && Date.now() > data.e) {
    ui.readerStatus.innerHTML = '<span style="color:var(--accent-red)">❌ This encrypted link has expired.</span>';
    ui.readerOpenBtn.style.display = 'none';
    return;
  }
  if (data.id && isDropBurnedLocally(data.id)) {
    ui.readerStatus.innerHTML = '<span style="color:var(--accent-red)">🔥 This drop was already burned on this browser.</span>';
    ui.readerOpenBtn.style.display = 'none';
    return;
  }

  let decryptedMessage = null;
  if (keyParam) {
    const key = await GW_Crypto.importKey(keyParam);
    decryptedMessage = await GW_Crypto.decrypt(data.c, data.i, key);
  } else {
    const enteredPass = ui.readerPassInput.value.trim();
    if (!enteredPass) {
      alert('This drop is password protected. Please enter the password.');
      ui.readerOpenBtn.disabled = false;
      ui.readerOpenBtn.innerText = 'Open & Decrypt Payload';
      return;
    }
    let success = false;
    try {
      const saltBytes = GW_Crypto.base642buf(data.s || decodeURIComponent(saltParam));
      const derivedKey = await GW_Crypto.deriveKey(enteredPass, saltBytes);
      decryptedMessage = await GW_Crypto.decrypt(data.c, data.i, derivedKey);
      success = true;
    } catch {
      if (data.d) {
        try {
          const decoyObj = JSON.parse(data.d);
          const decoySaltBytes = GW_Crypto.base642buf(decoyObj.salt);
          const decoyKey = await GW_Crypto.deriveKey(enteredPass, decoySaltBytes);
          decryptedMessage = await GW_Crypto.decrypt(decoyObj.ciphertext, decoyObj.iv, decoyKey);
          success = true;
        } catch {}
      }
    }
    if (!success) {
      alert('Incorrect password.');
      ui.readerOpenBtn.disabled = false;
      ui.readerOpenBtn.innerText = 'Open & Decrypt Payload';
      return;
    }
  }

  if (data.id) markDropBurnedLocally(data.id);
  history.replaceState(null, '', window.location.pathname + window.location.search);
  ui.readerWarning.style.display = 'none';
  ui.readerOpenBtn.style.display = 'none';
  ui.readerPassBox.style.display = 'none';
  ui.readerContent.style.display = 'block';
  ui.decryptedText.innerText = decryptedMessage;

  let timeLeft = 60;
  const interval = setInterval(() => {
    timeLeft--;
    if (ui.timerDisplay) ui.timerDisplay.innerText = `Auto-shredding view in: ${timeLeft}s`;
    if (timeLeft <= 0) {
      clearInterval(interval);
      triggerShredAnimation();
    }
  }, 1000);

  ui.manualBurnBtn.onclick = () => {
    clearInterval(interval);
    triggerShredAnimation();
  };
}

async function showServerlessReaderView(encodedPayload, keyParam, saltParam) {
  const creatorSection = document.getElementById('drop-creator');
  const readerSection = document.getElementById('drop-reader');
  if (!creatorSection || !readerSection) return;

  creatorSection.style.display = 'none';
  readerSection.style.display = 'block';

  const readerStatus = document.getElementById('reader-status');
  const readerWarning = document.getElementById('reader-warning');
  const readerPassBox = document.getElementById('reader-pass-box');
  const readerPassInput = document.getElementById('reader-pass-input');
  const readerOpenBtn = document.getElementById('reader-open-btn');
  const readerContent = document.getElementById('reader-content');
  const decryptedText = document.getElementById('decrypted-text');
  const timerDisplay = document.getElementById('burn-countdown');
  const manualBurnBtn = document.getElementById('manual-burn-btn');

  try {
    let b64 = encodedPayload.replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4) b64 += '=';
    const rawBuf = GW_Crypto.base642buf(b64);
    const data = JSON.parse(new TextDecoder().decode(rawBuf));

    if (data.id && isDropBurnedLocally(data.id)) {
      readerStatus.innerHTML = '<span style="color:var(--accent-red)">🔥 This drop has already been burned on this browser.</span>';
      readerOpenBtn.style.display = 'none';
      return;
    }

    if (data.e && Date.now() > data.e) {
      readerStatus.innerHTML = '<span style="color:var(--accent-red)">❌ This encrypted link has expired.</span>';
      readerOpenBtn.style.display = 'none';
      return;
    }

    if (data.s || saltParam) {
      readerPassBox.style.display = 'block';
    }
    readerWarning.innerText = data.e
      ? `Stateless link • Burns from this browser on open; expires in ${Math.max(1, Math.round((data.e - Date.now()) / 60000))} min.`
      : 'Stateless encrypted drop ready.';

    readerOpenBtn.onclick = async () => {
      readerOpenBtn.disabled = true;
      readerOpenBtn.innerText = 'Decrypting...';
      try {
        await renderAndDecryptDropData(data, keyParam, saltParam, {
          readerStatus, readerWarning, readerPassBox, readerPassInput, readerOpenBtn, readerContent, decryptedText, timerDisplay, manualBurnBtn
        });
      } catch (err) {
        alert('Decryption failed: ' + err.message);
        readerOpenBtn.disabled = false;
        readerOpenBtn.innerText = 'Open & Decrypt Payload';
      }
    };
  } catch {
    readerStatus.innerHTML = '<span style="color:var(--accent-red)">Invalid or corrupted encrypted drop link.</span>';
    readerOpenBtn.style.display = 'none';
  }
}

function setupIdentityUi() {
  const saveUserBtn = document.getElementById('id-save-username');
  const usernameInput = document.getElementById('id-username-input');
  const copyCodeBtn = document.getElementById('id-copy-code');
  const copyLinkBtn = document.getElementById('id-copy-link');
  const exportBtn = document.getElementById('id-export-btn');
  const importInput = document.getElementById('id-import-file');
  const regenBtn = document.getElementById('id-regen-btn');

  saveUserBtn?.addEventListener('click', () => {
    if (!usernameInput) return;
    window.GW_Identity.setUsername(usernameInput.value);
    window.GW_P2P.refreshIdentityUi();
    saveUserBtn.innerText = 'Saved!';
    setTimeout(() => { saveUserBtn.innerText = 'Save'; }, 1500);
  });

  copyCodeBtn?.addEventListener('click', () => {
    const code = window.GW_Identity.getPublicProfile().formattedCode;
    navigator.clipboard.writeText(code);
    copyCodeBtn.innerText = 'Copied!';
    setTimeout(() => { copyCodeBtn.innerText = 'Copy Code'; }, 1500);
  });

  copyLinkBtn?.addEventListener('click', () => {
    const val = document.getElementById('id-share-link')?.value || '';
    navigator.clipboard.writeText(val);
    copyLinkBtn.innerText = 'Copied!';
    setTimeout(() => { copyLinkBtn.innerText = 'Copy Link'; }, 1500);
  });

  exportBtn?.addEventListener('click', () => {
    const json = window.GW_Identity.exportIdentityJson();
    const blob = new Blob([json], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `ghostwire_identity_${window.GW_Identity.getPublicProfile().code}.json`;
    a.click();
  });

  importInput?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      await window.GW_Identity.importIdentityJson(text);
      window.GW_P2P.refreshIdentityUi();
      alert('Permanent identity imported!');
    } catch (err) {
      alert('Import failed: ' + err.message);
    }
  });

  regenBtn?.addEventListener('click', async () => {
    if (!confirm('Generate a brand-new permanent identity keypair and contact code? Your old code will stop working unless backed up.')) {
      return;
    }
    await window.GW_Identity.generateNewIdentity(usernameInput?.value?.trim());
    window.GW_P2P.refreshIdentityUi();
  });

  document.getElementById('p2p-connect-contact-btn')?.addEventListener('click', () => {
    const code = document.getElementById('p2p-target-code')?.value || '';
    window.GW_P2P.connectDirectContact(code);
  });

  document.getElementById('p2p-create-room-btn')?.addEventListener('click', () => {
    const pin = document.getElementById('p2p-room-pin')?.value || '';
    window.GW_P2P.createShortRoom(pin);
  });

  document.getElementById('p2p-join-room-btn')?.addEventListener('click', () => {
    const code = document.getElementById('p2p-room-code')?.value || '';
    const pin = document.getElementById('p2p-room-pin')?.value || '';
    window.GW_P2P.joinShortRoom(code, pin);
  });
}

// ==========================================
// 3. STEGANOGRAPHY (Covert Image Carrier)
// ==========================================
function setupSteganography() {
  const hideBtn = document.getElementById('stego-hide-btn');
  const hideTextInput = document.getElementById('stego-text');
  const hideImageInput = document.getElementById('stego-image-input');
  const hideResult = document.getElementById('stego-hide-result');
  const downloadLink = document.getElementById('stego-download-link');

  const extractBtn = document.getElementById('stego-extract-btn');
  const extractImageInput = document.getElementById('stego-extract-file');
  const extractResult = document.getElementById('stego-extracted-text');
  const extractResultBox = document.getElementById('stego-extract-result');

  hideBtn?.addEventListener('click', async () => {
    const text = hideTextInput.value.trim();
    if (!text) {
      alert('Please enter text to hide inside the image.');
      return;
    }

    hideBtn.disabled = true;
    hideBtn.innerText = 'Embedding into image pixels...';

    try {
      const file = hideImageInput.files[0] || null;
      const pass = document.getElementById('stego-hide-pass')?.value || '';
      const dataUrl = await GW_Stego.hideSecret(text, file, pass);

      downloadLink.href = dataUrl;
      downloadLink.download = 'covert_carrier.png';
      hideResult.classList.remove('hidden');

      hideBtn.innerText = 'Secret Embedded!';
      setTimeout(() => {
        hideBtn.disabled = false;
        hideBtn.innerText = 'Encode & Download Stego Image';
      }, 2000);
    } catch (err) {
      alert('Error embedding: ' + err.message);
      hideBtn.disabled = false;
      hideBtn.innerText = 'Encode & Download Stego Image';
    }
  });

  extractBtn?.addEventListener('click', async () => {
    const file = extractImageInput.files[0];
    if (!file) {
      alert('Please select a PNG carrier image to extract from.');
      return;
    }

    extractBtn.disabled = true;
    extractBtn.innerText = 'Scanning pixels...';

    try {
      const pass = document.getElementById('stego-extract-pass')?.value || '';
      const extracted = await GW_Stego.extractSecret(file, pass);
      extractResult.innerText = extracted;
      extractResultBox.classList.remove('hidden');
      extractBtn.disabled = false;
      extractBtn.innerText = 'Extract Secret';
    } catch (err) {
      alert(err.message);
      extractBtn.disabled = false;
      extractBtn.innerText = 'Extract Secret';
    }
  });
}
