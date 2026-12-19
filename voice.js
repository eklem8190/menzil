// voice.js — Firebase Realtime Database + WebRTC sesli oda (mesh, küçük gruplar için)
// Kurallarındaki yollarla birebir uyumludur:
//   voice/room/$uid                 {n, t, j}      (kendi UID'in)
//   voice/sig/$to/$from/$id         {k, p, d}      (gönderen = $from)

import {
  ref, set, remove, update, push,
  onChildAdded, onChildRemoved, onDisconnect,
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js";

const ICE_SERVERS = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun1.l.google.com:19302" },
  // Mobil ağlarda (simetrik NAT) bağlantı kurulamazsa TURN ekle:
  // { urls: "turn:SUNUCU:3478", username: "KULLANICI", credential: "SIFRE" },
];

export function createVoice({
  db,
  auth,
  container = document.body,   // <audio> elemanlarının ekleneceği yer
  onStatus = () => {},         // (mesaj: string) => void
  onPeers = () => {},          // (liste: [{uid, name, state, me}]) => void
}) {
  let me = null;               // { uid, name, j }
  let localStream = null;
  let joined = false;
  let heartbeat = null;
  let chain = Promise.resolve();

  const peers = new Map();       // uid -> { uid, name, pc, audio, pending[], hasRemote }
  const roomInfo = new Map();    // uid -> { n, t, j }
  const earlyCandidates = new Map(); // uid -> [candidate]  (offer'dan önce gelenler)
  const watchedFrom = new Set(); // dinlenen gönderenler
  let unsubs = [];

  // ---------- yardımcılar ----------
  function explain(err) {
    const msg = String(err && (err.code || err.message) || err);
    if (/permission[_ ]denied|401/i.test(msg)) {
      return "İzin reddedildi (PERMISSION_DENIED). Giriş yaptın mı, kurallar yayınlandı mı, banlı değil misin?";
    }
    return msg;
  }
  function fail(where, err) {
    console.error("[voice]", where, err);
    onStatus(`${where}: ${explain(err)}`);
  }
  function emitPeers() {
    const list = [];
    if (me) list.push({ uid: me.uid, name: me.name, state: "bağlı", me: true });
    for (const [uid, info] of roomInfo) {
      if (me && uid === me.uid) continue;
      const p = peers.get(uid);
      list.push({
        uid,
        name: (p && p.name) || info.n || "Üye",
        state: p ? p.pc.connectionState : "bekleniyor",
        me: false,
      });
    }
    onPeers(list);
  }
  // Yeni katılan, kendisinden önce odada olanları arar.
  function shouldInitiate(uid, info) {
    if (me.j !== info.j) return me.j > info.j;
    return me.uid > uid;
  }

  // ---------- sinyalleşme ----------
  function send(to, k, payload) {
    const id = push(ref(db, `voice/sig/${to}/${me.uid}`)).key; // sadece yerel anahtar üretir
    return set(ref(db, `voice/sig/${to}/${me.uid}/${id}`), {
      k,                           // "o" offer, "a" answer, "i" ice
      p: JSON.stringify(payload),  // <= 20000 karakter
      d: Date.now(),
    });
  }

  function listenInbox() {
    const inbox = ref(db, `voice/sig/${me.uid}`);
    unsubs.push(onChildAdded(inbox, (fromSnap) => {
      const from = fromSnap.key;
      if (watchedFrom.has(from)) return;
      watchedFrom.add(from);
      unsubs.push(onChildAdded(
        ref(db, `voice/sig/${me.uid}/${from}`),
        (msgSnap) => {
          const m = msgSnap.val();
          remove(msgSnap.ref).catch(() => {}); // alıcı kendi kutusunu temizleyebilir
          if (!m) return;
          chain = chain
            .then(() => handleSignal(from, m))
            .catch((e) => console.warn("[voice] sinyal hatası", e));
        },
        (err) => fail("gelen kutusu (voice/sig)", err)
      ));
    }, (err) => fail("gelen kutusu (voice/sig)", err)));
  }

  async function flushCandidates(p) {
    while (p.pending.length) {
      try { await p.pc.addIceCandidate(p.pending.shift()); } catch (e) { console.warn(e); }
    }
  }

  async function handleSignal(from, m) {
    if (!joined) return;
    let data;
    try { data = JSON.parse(m.p); } catch { return; }
    let p = peers.get(from);

    if (m.k === "o") {
      if (p) closePeer(from);                       // yeniden katılım: temiz başla
      p = makePeer(from, (roomInfo.get(from) || {}).n);
      await p.pc.setRemoteDescription(data);
      p.hasRemote = true;
      await flushCandidates(p);
      const answer = await p.pc.createAnswer();
      await p.pc.setLocalDescription(answer);
      await send(from, "a", { type: answer.type, sdp: answer.sdp });
    } else if (m.k === "a") {
      if (!p) return;
      await p.pc.setRemoteDescription(data);
      p.hasRemote = true;
      await flushCandidates(p);
    } else if (m.k === "i") {
      if (!p) {                                     // offer henüz işlenmedi
        if (!earlyCandidates.has(from)) earlyCandidates.set(from, []);
        earlyCandidates.get(from).push(data);
        return;
      }
      if (p.hasRemote) {
        try { await p.pc.addIceCandidate(data); } catch (e) { console.warn(e); }
      } else {
        p.pending.push(data);
      }
    }
  }

  // ---------- bağlantılar ----------
  function makePeer(uid, name) {
    if (peers.has(uid)) return peers.get(uid);
    const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    const audio = document.createElement("audio");
    audio.autoplay = true;
    audio.playsInline = true;
    audio.dataset.uid = uid;
    container.appendChild(audio);

    const p = { uid, name: name || "Üye", pc, audio, pending: [], hasRemote: false };
    localStream.getTracks().forEach((t) => pc.addTrack(t, localStream));

    pc.onicecandidate = (e) => {
      if (e.candidate) send(uid, "i", e.candidate.toJSON()).catch((err) => fail("ICE gönderilemedi", err));
    };
    pc.ontrack = (e) => {
      audio.srcObject = e.streams[0];
      audio.play().catch(() => {});
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "failed") onStatus(`${p.name} ile bağlantı kurulamadı (TURN gerekebilir)`);
      emitPeers();
    };

    const early = earlyCandidates.get(uid);
    if (early) { p.pending.push(...early); earlyCandidates.delete(uid); }

    peers.set(uid, p);
    return p;
  }

  function closePeer(uid) {
    const p = peers.get(uid);
    if (!p) return;
    try { p.pc.close(); } catch {}
    p.audio.srcObject = null;
    p.audio.remove();
    peers.delete(uid);
  }

  async function call(uid, name) {
    const p = makePeer(uid, name);
    const offer = await p.pc.createOffer();
    await p.pc.setLocalDescription(offer);
    await send(uid, "o", { type: offer.type, sdp: offer.sdp });
  }

  // ---------- oda ----------
  function listenRoom() {
    const room = ref(db, "voice/room");
    unsubs.push(onChildAdded(room, (snap) => {
      const uid = snap.key;
      const info = snap.val() || {};
      roomInfo.set(uid, info);
      if (me && uid !== me.uid) {
        const p = peers.get(uid);
        if (p && info.n) p.name = info.n;
        if (!p && shouldInitiate(uid, info)) {
          call(uid, info.n).catch((e) => fail("arama başlatılamadı", e));
        }
      }
      emitPeers();
    }, (err) => fail("oda listesi (voice/room)", err)));

    unsubs.push(onChildRemoved(room, (snap) => {
      roomInfo.delete(snap.key);
      earlyCandidates.delete(snap.key);
      closePeer(snap.key);
      emitPeers();
    }));
  }

  // ---------- dışa açık API ----------
  async function join(displayName) {
    if (joined) return;
    const user = auth.currentUser;
    if (!user) { onStatus("Önce giriş yapmalısın"); return; }

    try {
      onStatus("Mikrofon izni isteniyor…");
      localStream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        video: false,
      });
    } catch (e) {
      onStatus("Mikrofon izni verilmedi veya mikrofon bulunamadı");
      return;
    }

    const name = String(displayName || user.displayName || "Üye").slice(0, 80) || "Üye";
    me = { uid: user.uid, name, j: Date.now() };
    joined = true;

    try {
      await remove(ref(db, `voice/sig/${me.uid}`));   // eski sinyalleri temizle
      listenInbox();                                   // önce dinle, sonra odaya gir
      const meRef = ref(db, `voice/room/${me.uid}`);
      await set(meRef, { n: me.name, t: Date.now(), j: me.j });
      onDisconnect(meRef).remove();
      listenRoom();
      heartbeat = setInterval(() => {
        update(meRef, { t: Date.now() }).catch(() => {});
      }, 30000);
      onStatus("Sesli odaya katıldın");
      emitPeers();
    } catch (e) {
      fail("Sesli odaya girilemedi", e);
      await leave();
    }
  }

  async function leave() {
    const uid = me && me.uid;
    joined = false;
    clearInterval(heartbeat);
    heartbeat = null;
    unsubs.forEach((u) => { try { u(); } catch {} });
    unsubs = [];
    watchedFrom.clear();
    for (const id of [...peers.keys()]) closePeer(id);
    roomInfo.clear();
    earlyCandidates.clear();
    if (localStream) { localStream.getTracks().forEach((t) => t.stop()); localStream = null; }
    if (uid) {
      const meRef = ref(db, `voice/room/${uid}`);
      try { await onDisconnect(meRef).cancel(); } catch {}
      try { await remove(meRef); } catch {}
      try { await remove(ref(db, `voice/sig/${uid}`)); } catch {}
    }
    me = null;
    emitPeers();
  }

  function setMuted(muted) {
    if (localStream) localStream.getAudioTracks().forEach((t) => { t.enabled = !muted; });
  }

  return { join, leave, setMuted, isJoined: () => joined };
}