/**
 * GhostWire Self-Certifying Permanent Identity Engine
 * ECDSA P-256 (signing/identity) + ECDH P-256 (session key agreement)
 * Zero central database or login server required.
 */

const GW_Identity = (() => {
  const STORAGE_KEY = 'gw_identity_v1';
  const BASE32_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; // 32 unambiguous chars

  let state = null;
  let ecdsaPrivKey = null;
  let ecdsaPubKey = null;
  let ecdhPrivKey = null;
  let ecdhPubKey = null;

  function buf2b64url(buf) {
    const bytes = new Uint8Array(buf);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return window.btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function b64url2buf(str) {
    let b64 = str.replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4) b64 += '=';
    const bin = window.atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes.buffer;
  }

  function bytesToCode(bytes, len = 10) {
    let out = '';
    let bits = 0;
    let value = 0;
    for (let i = 0; i < bytes.length && out.length < len; i++) {
      value = (value << 8) | bytes[i];
      bits += 8;
      while (bits >= 5 && out.length < len) {
        out += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
        bits -= 5;
      }
    }
    return out;
  }

  function formatCode(raw) {
    const clean = normalizeCode(raw);
    if (clean.length === 10) {
      return `GW-${clean.slice(0, 5)}-${clean.slice(5)}`;
    }
    return clean;
  }

  function normalizeCode(input) {
    return (input || '')
      .toUpperCase()
      .replace(/^GW-?/, '')
      .replace(/[^A-Z0-9]/g, '');
  }

  async function deriveContactCodeFromSpki(spkiB64Url) {
    const digest = await window.crypto.subtle.digest('SHA-256', b64url2buf(spkiB64Url));
    return bytesToCode(new Uint8Array(digest), 10);
  }

  async function loadKeysFromState(saved) {
    ecdsaPrivKey = await window.crypto.subtle.importKey(
      'jwk',
      saved.ecdsaPrivJwk,
      { name: 'ECDSA', namedCurve: 'P-256' },
      true,
      ['sign']
    );
    ecdsaPubKey = await window.crypto.subtle.importKey(
      'spki',
      b64url2buf(saved.ecdsaPubSpki),
      { name: 'ECDSA', namedCurve: 'P-256' },
      true,
      ['verify']
    );
    ecdhPrivKey = await window.crypto.subtle.importKey(
      'jwk',
      saved.ecdhPrivJwk,
      { name: 'ECDH', namedCurve: 'P-256' },
      true,
      ['deriveBits', 'deriveKey']
    );
    ecdhPubKey = await window.crypto.subtle.importKey(
      'spki',
      b64url2buf(saved.ecdhPubSpki),
      { name: 'ECDH', namedCurve: 'P-256' },
      true,
      []
    );
  }

  async function generateNewIdentity(username) {
    const signPair = await window.crypto.subtle.generateKey(
      { name: 'ECDSA', namedCurve: 'P-256' },
      true,
      ['sign', 'verify']
    );
    const dhPair = await window.crypto.subtle.generateKey(
      { name: 'ECDH', namedCurve: 'P-256' },
      true,
      ['deriveBits', 'deriveKey']
    );

    const ecdsaPubSpki = buf2b64url(await window.crypto.subtle.exportKey('spki', signPair.publicKey));
    const ecdhPubSpki = buf2b64url(await window.crypto.subtle.exportKey('spki', dhPair.publicKey));
    const code = await deriveContactCodeFromSpki(ecdsaPubSpki);

    const saved = {
      version: 1,
      username: username || `ghost_${code.slice(0, 4).toLowerCase()}`,
      code,
      ecdsaPubSpki,
      ecdsaPrivJwk: await window.crypto.subtle.exportKey('jwk', signPair.privateKey),
      ecdhPubSpki,
      ecdhPrivJwk: await window.crypto.subtle.exportKey('jwk', dhPair.privateKey),
    };

    localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
    state = saved;
    await loadKeysFromState(saved);
    return getPublicProfile();
  }

  async function init() {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.ecdsaPrivJwk && parsed.ecdhPrivJwk && parsed.ecdsaPubSpki && parsed.ecdhPubSpki) {
          parsed.code = await deriveContactCodeFromSpki(parsed.ecdsaPubSpki);
          state = parsed;
          await loadKeysFromState(parsed);
          return getPublicProfile();
        }
      } catch (err) {
        console.warn('Corrupt identity in storage, regenerating:', err);
      }
    }
    return await generateNewIdentity();
  }

  function getPublicProfile() {
    return {
      username: state.username,
      code: state.code,
      formattedCode: formatCode(state.code),
      ecdsaPubSpki: state.ecdsaPubSpki,
      ecdhPubSpki: state.ecdhPubSpki,
    };
  }

  function setUsername(newName) {
    const cleaned = (newName || '').trim().replace(/[^a-zA-Z0-9_.-]/g, '').slice(0, 24);
    if (!cleaned) return state.username;
    state.username = cleaned;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return state.username;
  }

  function exportIdentityJson() {
    return JSON.stringify(state, null, 2);
  }

  async function importIdentityJson(jsonStr) {
    const parsed = JSON.parse(jsonStr);
    if (!parsed.ecdsaPrivJwk || !parsed.ecdhPrivJwk || !parsed.ecdsaPubSpki || !parsed.ecdhPubSpki) {
      throw new Error('Invalid GhostWire identity backup.');
    }
    parsed.code = await deriveContactCodeFromSpki(parsed.ecdsaPubSpki);
    state = parsed;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    await loadKeysFromState(parsed);
    return getPublicProfile();
  }

  async function signObject(obj) {
    const canonical = new TextEncoder().encode(JSON.stringify(obj));
    const sig = await window.crypto.subtle.sign(
      { name: 'ECDSA', hash: 'SHA-256' },
      ecdsaPrivKey,
      canonical
    );
    return buf2b64url(sig);
  }

  async function verifyHello(hello, expectedTopic = '') {
    if (!hello || typeof hello.ts !== 'number' || Math.abs(Date.now() - hello.ts) > 5 * 60 * 1000) {
      throw new Error('Stale or replayed handshake timestamp');
    }
    if (expectedTopic && hello.topic !== expectedTopic) {
      throw new Error('Handshake topic mismatch');
    }
    const expectedCode = await deriveContactCodeFromSpki(hello.ecdsaPubSpki);
    if (expectedCode !== hello.code) {
      throw new Error('Peer contact code does not match ECDSA public key');
    }
    const pubKey = await window.crypto.subtle.importKey(
      'spki',
      b64url2buf(hello.ecdsaPubSpki),
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['verify']
    );
    const payload = {
      username: hello.username,
      code: hello.code,
      ecdsaPubSpki: hello.ecdsaPubSpki,
      ecdhPubSpki: hello.ecdhPubSpki,
      topic: hello.topic || '',
      ts: hello.ts,
    };
    const ok = await window.crypto.subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      pubKey,
      b64url2buf(hello.sig),
      new TextEncoder().encode(JSON.stringify(payload))
    );
    if (!ok) throw new Error('Invalid peer ECDSA signature');
    return true;
  }

  async function derivePeerSession(peerEcdhPubSpki) {
    const peerPub = await window.crypto.subtle.importKey(
      'spki',
      b64url2buf(peerEcdhPubSpki),
      { name: 'ECDH', namedCurve: 'P-256' },
      false,
      []
    );
    const sharedBits = await window.crypto.subtle.deriveBits(
      { name: 'ECDH', public: peerPub },
      ecdhPrivKey,
      256
    );
    const hash = await window.crypto.subtle.digest('SHA-256', sharedBits);
    const aesKey = await window.crypto.subtle.importKey(
      'raw',
      hash,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );

    const sasBytes = new Uint8Array(hash);
    const sasNum = ((sasBytes[0] << 16) | (sasBytes[1] << 8) | sasBytes[2]) % 1000000;
    const sas = String(sasNum).padStart(6, '0');
    return { aesKey, sas: `${sas.slice(0, 3)} ${sas.slice(3)}` };
  }

  function generateShortCode(len = 8) {
    const bytes = new Uint8Array(len);
    window.crypto.getRandomValues(bytes);
    let out = '';
    for (let i = 0; i < len; i++) {
      out += BASE32_ALPHABET[bytes[i] % BASE32_ALPHABET.length];
    }
    return out;
  }

  return {
    init,
    getPublicProfile,
    setUsername,
    generateNewIdentity,
    exportIdentityJson,
    importIdentityJson,
    signObject,
    verifyHello,
    derivePeerSession,
    formatCode,
    normalizeCode,
    generateShortCode,
  };
})();

window.GW_Identity = GW_Identity;
