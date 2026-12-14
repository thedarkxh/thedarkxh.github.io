/**
 * GhostWire Serverless P2P Engine (WebRTC DataChannels over Nostr Signaling)
 * Works 100% statically on GitHub Pages with zero backend server.
 */

import { joinRoom } from 'https://esm.sh/trystero@0.21.0/nostr';

const APP_ID = 'ghostwire-p2p-v2';
const DEFAULT_RELAYS = [
  'wss://relay.damus.io',
  'wss://nos.lol',
  'wss://relay.nostr.band',
];
const RTC_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' },
  ],
};

let activeRoom = null;
let inboxRoom = null;
let liveDropRooms = new Map();
let sendChatAction = null;
let sendHelloAction = null;
let sendControlAction = null;
let mode = null; // 'dm' | 'room'
let currentTopic = '';
let roomAesKey = null;
let peerSessions = new Map(); // peerId -> { username, code, aesKey, sas }
let currentSessionLabel = '';

const el = {};

function cacheDom() {
  el.setup = document.getElementById('burner-setup');
  el.active = document.getElementById('burner-active');
  el.messages = document.getElementById('burner-messages');
  el.input = document.getElementById('burner-input');
  el.sendBtn = document.getElementById('burner-send');
  el.burnBtn = document.getElementById('burner-burn');
  el.peerCount = document.getElementById('burner-peer-count');
  el.sessionBadge = document.getElementById('burner-session-badge');
  el.sasBadge = document.getElementById('burner-sas-badge');
  el.shareInput = document.getElementById('burner-share-link');
  el.qr = document.getElementById('burner-qr');
  el.myCode = document.getElementById('id-my-code');
  el.myUsername = document.getElementById('id-username-input');
  el.myLink = document.getElementById('id-share-link');
  el.myQr = document.getElementById('id-qr');
}

async function sha256Hex(str) {
  const digest = await window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function deriveRoomKey(secretStr) {
  const enc = new TextEncoder();
  const salt = await window.crypto.subtle.digest('SHA-256', enc.encode('gw-room-salt:' + secretStr));
  return await window.GW_Crypto.deriveKey(secretStr, new Uint8Array(salt).slice(0, 16));
}

function appendSystem(text) {
  if (!el.messages) return;
  const div = document.createElement('div');
  div.className = 'msg-system';
  div.textContent = `[SYS] ${text}`;
  el.messages.appendChild(div);
  el.messages.scrollTop = el.messages.scrollHeight;
}

function appendMessage(sender, text, isSelf) {
  if (!el.messages) return;
  const div = document.createElement('div');
  div.className = `msg-bubble ${isSelf ? 'msg-self' : 'msg-peer'}`;
  const header = document.createElement('div');
  header.className = 'msg-meta';
  header.textContent = `${sender} • ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
  const body = document.createElement('div');
  body.textContent = text;
  div.append(header, body);
  el.messages.appendChild(div);
  el.messages.scrollTop = el.messages.scrollHeight;

  // Auto-shred message after 45s
  setTimeout(() => {
    div.style.opacity = '0.25';
    setTimeout(() => div.remove(), 400);
  }, 45000);
}

function renderQr(container, url) {
  if (!container || !window.QRCode) return;
  container.innerHTML = '';
  const canvas = document.createElement('canvas');
  window.QRCode.toCanvas(canvas, url, {
    width: 132,
    margin: 1,
    color: { dark: '#00ff9d', light: '#0b0d13' },
  });
  container.appendChild(canvas);
}

function updatePeerStatus() {
  if (!activeRoom || !el.peerCount) return;
  const peers = Object.keys(activeRoom.getPeers()).length;
  el.peerCount.textContent = `${peers + 1} Online (P2P)`;
}

function showActiveView(shareUrl, label) {
  currentSessionLabel = label;
  if (el.setup) el.setup.style.display = 'none';
  if (el.active) el.active.style.display = 'flex';
  if (el.messages) el.messages.innerHTML = '';
  if (el.sessionBadge) el.sessionBadge.textContent = label;
  if (el.sasBadge) {
    el.sasBadge.style.display = 'none';
    el.sasBadge.textContent = '';
  }
  if (el.shareInput) el.shareInput.value = shareUrl;
  renderQr(el.qr, shareUrl);
  updatePeerStatus();
}

async function buildSignedHello(topic) {
  const profile = window.GW_Identity.getPublicProfile();
  const payload = {
    username: profile.username,
    code: profile.code,
    ecdsaPubSpki: profile.ecdsaPubSpki,
    ecdhPubSpki: profile.ecdhPubSpki,
    topic: topic || '',
    ts: Date.now(),
  };
  const sig = await window.GW_Identity.signObject(payload);
  return { ...payload, sig };
}

function leaveActiveSession() {
  if (activeRoom) {
    try {
      activeRoom.leave();
    } catch {}
    activeRoom = null;
  }
  peerSessions.clear();
  roomAesKey = null;
  sendChatAction = null;
  sendHelloAction = null;
  sendControlAction = null;
}

function bindRoomHandlers(room, expectedMode, topic) {
  const [sendHello, onHello] = room.makeAction('hello');
  const [sendChat, onChat] = room.makeAction('chat');
  const [sendCtrl, onCtrl] = room.makeAction('ctrl');
  sendHelloAction = sendHello;
  sendChatAction = sendChat;
  sendControlAction = sendCtrl;

  room.onPeerJoin(async (peerId) => {
    updatePeerStatus();
    const hello = await buildSignedHello(topic);
    sendHello(hello, peerId);
    appendSystem(`WebRTC peer connected (${peerId.slice(0, 6)}...). Verifying cryptographic identity...`);
  });

  room.onPeerLeave((peerId) => {
    peerSessions.delete(peerId);
    updatePeerStatus();
    appendSystem(`Peer disconnected (${peerId.slice(0, 6)}...).`);
  });

  onHello(async (hello, peerId) => {
    try {
      await window.GW_Identity.verifyHello(hello, topic);
      const session = await window.GW_Identity.derivePeerSession(hello.ecdhPubSpki);
      peerSessions.set(peerId, {
        username: hello.username,
        code: hello.code,
        aesKey: session.aesKey,
        sas: session.sas,
      });
      appendSystem(
        `Verified peer ${hello.username} (${window.GW_Identity.formatCode(hello.code)}) • SAS: ${session.sas}`
      );
      if (expectedMode === 'dm' && el.sasBadge) {
        el.sasBadge.style.display = 'inline-block';
        el.sasBadge.textContent = `SAS: ${session.sas}`;
      }
    } catch (err) {
      appendSystem(`Rejected unverified peer ${peerId.slice(0, 6)}: ${err.message}`);
    }
  });

  onChat(async (pkt, peerId) => {
    try {
      let aesKey = roomAesKey;
      let senderName = 'Peer';
      if (expectedMode === 'dm') {
        const sess = peerSessions.get(peerId);
        if (!sess) return;
        aesKey = sess.aesKey;
        senderName = `${sess.username} (${window.GW_Identity.formatCode(sess.code).slice(0, 8)})`;
      }
      if (!aesKey) return;
      const decryptedJson = await window.GW_Crypto.decrypt(pkt.ciphertext, pkt.iv, aesKey, topic);
      const inner = JSON.parse(decryptedJson);
      if (typeof inner.ts !== 'number' || Math.abs(Date.now() - inner.ts) > 5 * 60 * 1000) {
        appendSystem('Dropped stale/replayed chat packet.');
        return;
      }
      if (expectedMode === 'room') {
        const verifiedSess = peerSessions.get(peerId);
        senderName = verifiedSess
          ? `${verifiedSess.username} (${window.GW_Identity.formatCode(verifiedSess.code).slice(0, 8)})`
          : (inner.sender || 'Peer');
      }
      appendMessage(senderName, inner.text, false);
    } catch {
      appendSystem('Failed to decrypt incoming message (wrong PIN or key mismatch).');
    }
  });

  onCtrl((pkt) => {
    if (pkt && pkt.type === 'burn') {
      appendSystem('🔥 Session burned by peer. Wiping keys and messages...');
      setTimeout(() => burnRoom(false), 1200);
    }
  });
}

async function connectDirectContact(targetCodeInput) {
  const my = window.GW_Identity.getPublicProfile();
  const targetCode = window.GW_Identity.normalizeCode(targetCodeInput);
  if (targetCode.length < 8) {
    alert('Enter a valid 10-character permanent contact code (e.g. GW-XXXXX-XXXXX).');
    return;
  }

  leaveActiveSession();
  mode = 'dm';

  // Deterministic sorted pair topic so both peers meet in the exact same WebRTC room
  const pair = [my.code, targetCode].sort().join(':');
  const topic = 'gw-dm-' + (await sha256Hex(pair)).slice(0, 32);
  currentTopic = topic;
  const baseUrl = window.location.href.split('#')[0];
  const shareUrl = `${baseUrl}#contact=${targetCode}`;
  window.location.hash = `contact=${targetCode}`;

  showActiveView(shareUrl, `Direct P2P ↔ ${window.GW_Identity.formatCode(targetCode)}`);
  appendSystem(`Dialing WebRTC peer ${window.GW_Identity.formatCode(targetCode)} over decentralized Nostr signaling...`);

  activeRoom = joinRoom({ appId: APP_ID, relayUrls: DEFAULT_RELAYS, rtcConfig: RTC_CONFIG }, topic);
  bindRoomHandlers(activeRoom, 'dm', topic);
}

async function joinShortRoom(codeInput, pin = '') {
  const code = window.GW_Identity.normalizeCode(codeInput);
  if (code.length < 6 || code.length > 16) {
    alert('Room code must be 6–12 alphanumeric characters.');
    return;
  }
  if (code.length < 8 && !pin) {
    const proceed = confirm(
      'Codes under 8 characters without a PIN can be guessed by scanners. Continue anyway?'
    );
    if (!proceed) return;
  }

  leaveActiveSession();
  mode = 'room';

  const secretMaterial = `${code}:${pin || ''}`;
  const topic = 'gw-rm-' + (await sha256Hex('gw-room:' + secretMaterial)).slice(0, 32);
  currentTopic = topic;
  roomAesKey = await deriveRoomKey(secretMaterial);

  const baseUrl = window.location.href.split('#')[0];
  const hash = pin ? `code=${code}&pin=${encodeURIComponent(pin)}` : `code=${code}`;
  const shareUrl = `${baseUrl}#${hash}`;
  window.location.hash = hash;

  showActiveView(shareUrl, `P2P Room ${code}${pin ? ' + PIN' : ''}`);
  appendSystem(`Joined serverless P2P room ${code}. Waiting for WebRTC peers...`);

  activeRoom = joinRoom({ appId: APP_ID, relayUrls: DEFAULT_RELAYS, rtcConfig: RTC_CONFIG }, topic);
  bindRoomHandlers(activeRoom, 'room', topic);
}

async function createShortRoom(pin = '') {
  const code = window.GW_Identity.generateShortCode(8);
  await joinShortRoom(code, pin);
}

async function sendMessage() {
  if (!el.input || !activeRoom || !sendChatAction) return;
  const text = el.input.value.trim();
  if (!text) return;

  const my = window.GW_Identity.getPublicProfile();
  const innerJson = JSON.stringify({
    sender: my.username,
    code: my.code,
    text,
    ts: Date.now(),
  });
  if (mode === 'room') {
    if (!roomAesKey) return;
    const { ciphertext, iv } = await window.GW_Crypto.encrypt(innerJson, roomAesKey, currentTopic);
    sendChatAction({ ciphertext, iv });
    appendMessage(`${my.username} (You)`, text, true);
  } else if (mode === 'dm') {
    if (peerSessions.size === 0) {
      appendSystem('No verified peer connected yet — wait for peer handshake.');
      return;
    }
    for (const [peerId, sess] of peerSessions.entries()) {
      const { ciphertext, iv } = await window.GW_Crypto.encrypt(innerJson, sess.aesKey, currentTopic);
      sendChatAction({ ciphertext, iv }, peerId);
    }
    appendMessage(`${my.username} (You)`, text, true);
  }
  el.input.value = '';
}

function burnRoom(notifyPeers = true) {
  if (notifyPeers && sendControlAction) {
    try {
      sendControlAction({ type: 'burn' });
    } catch {}
  }
  leaveActiveSession();
  if (el.messages) el.messages.innerHTML = '';
  if (el.active) el.active.style.display = 'none';
  if (el.setup) el.setup.style.display = 'block';
  history.replaceState(null, '', window.location.pathname + window.location.search);
}

function refreshIdentityUi() {
  const p = window.GW_Identity.getPublicProfile();
  if (el.myCode) el.myCode.textContent = p.formattedCode;
  if (el.myUsername) el.myUsername.value = p.username;
  const baseUrl = window.location.href.split('#')[0];
  const myUrl = `${baseUrl}#contact=${p.code}`;
  if (el.myLink) el.myLink.value = myUrl;
  renderQr(el.myQr, myUrl);
}

async function startPersonalInbox() {
  // Listen on our own permanent contact code inbox when someone dials #contact=<our_code>
  if (inboxRoom) return;
  const my = window.GW_Identity.getPublicProfile();
  const topic = 'gw-inbox-' + (await sha256Hex(my.code)).slice(0, 32);
  inboxRoom = joinRoom({ appId: APP_ID, relayUrls: DEFAULT_RELAYS, rtcConfig: RTC_CONFIG }, topic);
  const [, onKnock] = inboxRoom.makeAction('knock');
  onKnock((pkt) => {
    if (pkt && pkt.fromCode && !activeRoom) {
      appendSystem(`Incoming P2P call from ${pkt.fromUsername} (${window.GW_Identity.formatCode(pkt.fromCode)})`);
    }
  });
}

async function init() {
  cacheDom();
  await window.GW_Identity.init();
  refreshIdentityUi();
  startPersonalInbox().catch(() => {});

  el.sendBtn?.addEventListener('click', sendMessage);
  el.input?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  });
  el.burnBtn?.addEventListener('click', () => {
    if (confirm('🔥 Destroy this P2P session and wipe all keys?')) {
      burnRoom(true);
    }
  });
}

// Host a true 1-time P2P Burn-After-Read Drop in sender's RAM
function hostLiveBurnDrop(dropId, encryptedPayload) {
  const topic = 'gw-pdrop-' + dropId;
  const room = joinRoom({ appId: APP_ID, relayUrls: DEFAULT_RELAYS, rtcConfig: RTC_CONFIG }, topic);
  const [sendDrop, onReq] = room.makeAction('pdrop');
  let burned = false;
  liveDropRooms.set(dropId, room);

  onReq((_req, peerId) => {
    if (burned) {
      sendDrop({ burned: true }, peerId);
      return;
    }
    burned = true;
    sendDrop({ burned: false, payload: encryptedPayload }, peerId);
    encryptedPayload = null; // wipe from RAM immediately
    setTimeout(() => {
      try { room.leave(); } catch {}
      liveDropRooms.delete(dropId);
    }, 1500);
  });
}

// Fetch a true 1-time P2P Burn-After-Read Drop from the online sender
function fetchLiveBurnDrop(dropId, timeoutMs = 15000) {
  return new Promise((resolve, reject) => {
    const topic = 'gw-pdrop-' + dropId;
    const room = joinRoom({ appId: APP_ID, relayUrls: DEFAULT_RELAYS, rtcConfig: RTC_CONFIG }, topic);
    const [sendReq, onDrop] = room.makeAction('pdrop');
    let settled = false;

    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        try { room.leave(); } catch {}
        reject(new Error('Sender offline or drop timed out.'));
      }
    }, timeoutMs);

    room.onPeerJoin((peerId) => {
      sendReq({ want: true }, peerId);
    });

    onDrop((msg) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try { room.leave(); } catch {}
      if (!msg || msg.burned) {
        reject(new Error('This drop was already burned on first read!'));
      } else {
        resolve(msg.payload);
      }
    });
  });
}

window.GW_P2P = {
  init,
  connectDirectContact,
  joinShortRoom,
  createShortRoom,
  sendMessage,
  burnRoom,
  refreshIdentityUi,
  hostLiveBurnDrop,
  fetchLiveBurnDrop,
};
