/**
 * GhostWire Client Cryptography Engine
 * Pure Native Web Crypto API (AES-256-GCM + PBKDF2 + LSB Steganography)
 * Zero external dependencies. Zero data leaks.
 */

const GW_Crypto = (() => {
  // Utility: ArrayBuffer <-> Base64 / Hex
  function buf2base64(buffer) {
    let binary = '';
    const bytes = new Uint8Array(buffer);
    const len = bytes.byteLength;
    for (let i = 0; i < len; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return window.btoa(binary);
  }

  function base642buf(base64) {
    const binary = window.atob(base64);
    const len = binary.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes.buffer;
  }

  function buf2hex(buffer) {
    return [...new Uint8Array(buffer)]
      .map(x => x.toString(16).padStart(2, '0'))
      .join('');
  }

  function hex2buf(hex) {
    const bytes = new Uint8Array(hex.length / 2);
    for (let i = 0; i < hex.length; i += 2) {
      bytes[i / 2] = parseInt(hex.substr(i, 2), 16);
    }
    return bytes.buffer;
  }

  // Generate random bytes helper
  function randomBytes(length) {
    const arr = new Uint8Array(length);
    window.crypto.getRandomValues(arr);
    return arr;
  }

  // Generate high-entropy 256-bit AES key
  async function generateKey() {
    return await window.crypto.subtle.generateKey(
      { name: 'AES-GCM', length: 256 },
      true,
      ['encrypt', 'decrypt']
    );
  }

  // Export AES key to base64url string for URL fragment
  async function exportKey(key) {
    const raw = await window.crypto.subtle.exportKey('raw', key);
    return buf2base64(raw).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  // Import AES key from base64url string
  async function importKey(str) {
    let base64 = str.replace(/-/g, '+').replace(/_/g, '/');
    while (base64.length % 4) base64 += '=';
    const raw = base642buf(base64);
    return await window.crypto.subtle.importKey(
      'raw',
      raw,
      { name: 'AES-GCM' },
      true,
      ['encrypt', 'decrypt']
    );
  }

  // Derive AES-GCM key from password and salt using PBKDF2
  async function deriveKey(password, saltBytes) {
    const enc = new TextEncoder();
    const passKey = await window.crypto.subtle.importKey(
      'raw',
      enc.encode(password),
      'PBKDF2',
      false,
      ['deriveKey']
    );

    return await window.crypto.subtle.deriveKey(
      {
        name: 'PBKDF2',
        salt: saltBytes,
        iterations: 120000,
        hash: 'SHA-256'
      },
      passKey,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  }

  // Encrypt string with AES-256-GCM (optional AAD string)
  async function encrypt(text, key, aad = null) {
    const iv = randomBytes(12); // 96-bit recommended IV for GCM
    const enc = new TextEncoder();
    const data = enc.encode(text);
    const params = { name: 'AES-GCM', iv };
    if (aad) params.additionalData = enc.encode(aad);

    const ciphertextBuffer = await window.crypto.subtle.encrypt(
      params,
      key,
      data
    );

    return {
      ciphertext: buf2base64(ciphertextBuffer),
      iv: buf2base64(iv)
    };
  }

  // Decrypt string with AES-256-GCM (optional AAD string)
  async function decrypt(ciphertextBase64, ivBase64, key, aad = null) {
    const iv = base642buf(ivBase64);
    const ciphertext = base642buf(ciphertextBase64);
    const params = { name: 'AES-GCM', iv };
    if (aad) params.additionalData = new TextEncoder().encode(aad);

    const decryptedBuffer = await window.crypto.subtle.decrypt(
      params,
      key,
      ciphertext
    );

    const dec = new TextDecoder();
    return dec.decode(decryptedBuffer);
  }

  // Compute SHA-256 cryptographic fingerprint badge (short readable verification code)
  async function fingerprint(keyOrText) {
    const enc = new TextEncoder();
    const data = typeof keyOrText === 'string' ? enc.encode(keyOrText) : keyOrText;
    const hash = await window.crypto.subtle.digest('SHA-256', data);
    const hex = buf2hex(hash);
    return `${hex.slice(0, 4)}-${hex.slice(4, 8)}-${hex.slice(8, 12)}`.toUpperCase();
  }

  // ==========================================
  // STEGANOGRAPHY LSB ENGINE (Image Carrier)
  // Embeds arbitrary string data inside RGBA pixels
  // ==========================================
  const MAGIC = [71, 87, 83, 84]; // "GWST" magic header

  function embedInCanvas(canvas, payloadText) {
    const ctx = canvas.getContext('2d');
    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = imgData.data;

    const enc = new TextEncoder();
    const payloadBytes = enc.encode(payloadText);
    const len = payloadBytes.length;

    // Header: 4 bytes Magic + 4 bytes Length (Big Endian)
    const header = new Uint8Array(8);
    header.set(MAGIC, 0);
    header[4] = (len >> 24) & 0xFF;
    header[5] = (len >> 16) & 0xFF;
    header[6] = (len >> 8) & 0xFF;
    header[7] = len & 0xFF;

    const totalBytes = new Uint8Array(8 + len);
    totalBytes.set(header, 0);
    totalBytes.set(payloadBytes, 8);

    const neededPixels = totalBytes.length * 8; // 1 bit per pixel R channel
    if (neededPixels > canvas.width * canvas.height) {
      throw new Error(`Image is too small to carry this payload. Needs ${Math.ceil(neededPixels / 1000)}k pixels.`);
    }

    let byteIdx = 0;
    let bitIdx = 7;

    // Encode 1 bit per RGB channel (skipping Alpha to preserve transparency)
    for (let i = 0; i < data.length; i += 4) {
      if (byteIdx >= totalBytes.length) break;

      // Use Red channel
      const bit = (totalBytes[byteIdx] >> bitIdx) & 1;
      data[i] = (data[i] & ~1) | bit;

      bitIdx--;
      if (bitIdx < 0) {
        bitIdx = 7;
        byteIdx++;
      }
    }

    ctx.putImageData(imgData, 0, 0);
    return canvas.toDataURL('image/png');
  }

  function extractFromCanvas(canvas) {
    const ctx = canvas.getContext('2d');
    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = imgData.data;

    // Extract first 8 bytes (Header: Magic + Length)
    const headerBytes = new Uint8Array(8);
    let byteIdx = 0;
    let bitIdx = 7;
    let curByte = 0;

    let pixelIdx = 0;
    while (byteIdx < 8 && pixelIdx < data.length) {
      const bit = data[pixelIdx] & 1;
      curByte = (curByte << 1) | bit;
      bitIdx--;
      if (bitIdx < 0) {
        headerBytes[byteIdx] = curByte;
        curByte = 0;
        bitIdx = 7;
        byteIdx++;
      }
      pixelIdx += 4;
    }

    // Verify magic
    for (let i = 0; i < 4; i++) {
      if (headerBytes[i] !== MAGIC[i]) {
        throw new Error('No GhostWire encrypted payload detected in this image.');
      }
    }

    const payloadLen = (headerBytes[4] << 24) | (headerBytes[5] << 16) | (headerBytes[6] << 8) | headerBytes[7];
    if (payloadLen <= 0 || payloadLen > 5000000) {
      throw new Error('Corrupted or invalid payload carrier length.');
    }

    const payloadBytes = new Uint8Array(payloadLen);
    byteIdx = 0;
    bitIdx = 7;
    curByte = 0;

    while (byteIdx < payloadLen && pixelIdx < data.length) {
      const bit = data[pixelIdx] & 1;
      curByte = (curByte << 1) | bit;
      bitIdx--;
      if (bitIdx < 0) {
        payloadBytes[byteIdx] = curByte;
        curByte = 0;
        bitIdx = 7;
        byteIdx++;
      }
      pixelIdx += 4;
    }

    if (byteIdx < payloadLen) {
      throw new Error('Image truncated before full secret could be extracted.');
    }

    const dec = new TextDecoder();
    return dec.decode(payloadBytes);
  }

  return {
    generateKey,
    exportKey,
    importKey,
    deriveKey,
    encrypt,
    decrypt,
    fingerprint,
    randomBytes,
    buf2base64,
    base642buf,
    embedInCanvas,
    extractFromCanvas
  };
})();
