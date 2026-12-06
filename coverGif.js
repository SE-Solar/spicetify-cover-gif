// NAME: Cover GIF
// DESCRIPTION: Puts any GIF or looping video on the now-playing cover, dancing to the song's beat, with a crop editor.
// Settings: profile menu (top right) -> "Cover GIF".

(function coverGif() {
  if (window.__coverGifLoaded) return;
  if (!window.Spicetify?.Player?.addEventListener || !Spicetify.Menu || !Spicetify.PopupModal || !document.body) {
    setTimeout(coverGif, 300);
    return;
  }
  window.__coverGifLoaded = true;

  const CATJAM_LINK = "https://github.com/BlafKing/spicetify-cat-jam-synced/raw/main/src/resources/catjam.webm";
  const DEFAULT_LINK = ""; // nothing until the user picks a GIF
  const KEY = "cover-gif-settings";
  const COVER_SELECTOR = ".main-nowPlayingWidget-coverArt .cover-art-image";
  const WRAP = "cover-gif-overlay";
  const HIDDEN = "cover-gif-hidden";
  const MAX_BYTES = 60 * 1024 * 1024;

  const DEFAULTS = {
    enabled: true,
    source: "link", // "link" or "file"
    link: DEFAULT_LINK,
    fileName: "",
    mediaId: "", // which saved copy is in use
    spin: false,
    artBehind: false,
    beatSync: true,
    beatsPerLoop: 2,
    fill: false,
    zoom: 1,
    x: 0,
    y: 0,
  };
  const settings = Object.assign({}, DEFAULTS, JSON.parse(localStorage.getItem(KEY) || "{}"));
  const save = () => localStorage.setItem(KEY, JSON.stringify(settings));

  // ---------- Saved copies (IndexedDB, inside Spotify's own storage) ----------
  const db = new Promise((resolve, reject) => {
    const req = indexedDB.open("cover-gif", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("media");
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  const idb = async (mode, fn) => {
    const store = (await db).transaction("media", mode).objectStore("media");
    return new Promise((resolve, reject) => {
      const req = fn(store);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  };
  const getSaved = (id) => idb("readonly", (s) => s.get(id)).catch(() => null);
  const putSaved = (id, blob) => idb("readwrite", (s) => s.put(blob, id));
  async function keepOnly(id) {
    const keys = await idb("readonly", (s) => s.getAllKeys()).catch(() => []);
    for (const k of keys) if (k !== id) await idb("readwrite", (s) => s.delete(k)).catch(() => {});
  }

  async function downloadLink(link) {
    const res = await fetch(link, { mode: "cors" });
    if (!res.ok) throw new Error("The link answered " + res.status);
    const blob = await res.blob();
    if (blob.size > MAX_BYTES) throw new Error("That file is over 60 MB");
    return blob;
  }

  // Returns { url, type } for whatever is chosen right now, using the saved copy when there is one.
  let currentUrl = null;
  async function resolveMedia() {
    let blob = settings.mediaId ? await getSaved(settings.mediaId) : null;
    if (!blob && settings.source === "link" && settings.link) {
      try {
        blob = await downloadLink(settings.link);
        settings.mediaId = "link:" + settings.link;
        await putSaved(settings.mediaId, blob);
        await keepOnly(settings.mediaId);
        save();
      } catch (e) {
        console.warn("[Cover GIF] could not save a copy, streaming the link instead:", e);
        return { url: settings.link, type: guessType(settings.link) };
      }
    }
    if (!blob) return null;
    if (currentUrl) URL.revokeObjectURL(currentUrl);
    currentUrl = URL.createObjectURL(blob);
    return { url: currentUrl, type: blob.type || guessType(settings.link) };
  }

  const guessType = (name) =>
    /\.(webm)(\?|#|$)/i.test(name) ? "video/webm"
      : /\.(mp4|m4v)(\?|#|$)/i.test(name) ? "video/mp4"
      : /\.(mov)(\?|#|$)/i.test(name) ? "video/quicktime"
      : /\.(webp)(\?|#|$)/i.test(name) ? "image/webp"
      : /\.(png)(\?|#|$)/i.test(name) ? "image/png"
      : "image/gif";
  const isVideo = (type) => /^video\//.test(type);

  const style = document.createElement("style");
  style.textContent = `
    .${HIDDEN} { opacity: 0 !important; }
    .${HIDDEN}.dim { opacity: 1 !important; filter: brightness(.45) blur(2px); }
    .${WRAP} {
      position: absolute; overflow: hidden; border-radius: 50%;
      pointer-events: none; z-index: 1; background: #000;
    }
    .${WRAP}.see-through { background: transparent; }
    .${WRAP} > *, .cover-gif-preview > * {
      position: absolute; inset: 0; width: 100%; height: 100%;
      object-fit: contain; object-position: center; transform-origin: center;
      user-select: none; -webkit-user-drag: none;
    }
    .${WRAP}.fill > *, .cover-gif-preview.fill > * { object-fit: cover; }
    @keyframes cover-gif-spin { to { transform: rotate(360deg); } }
    .${WRAP}.spin { animation: 25s linear infinite cover-gif-spin; }
    .${WRAP}.spin.paused { animation-play-state: paused; }

    .cover-gif-form { display: grid; gap: 14px; width: 360px; max-width: 100%; }
    .cover-gif-form label { display: grid; gap: 6px; }
    .cover-gif-form .row { display: flex; align-items: center; gap: 8px; }
    .cover-gif-form input[type=text], .cover-gif-form input[type=number] {
      padding: 8px 10px; border-radius: 4px; border: 1px solid #555; background: #222; color: #fff; width: 100%;
    }
    .cover-gif-form input[type=number] { width: 70px; }
    .cover-gif-form .hint { opacity: .7; font-size: 12px; }
    .cover-gif-form .error { color: #ff6b6b; font-size: 13px; }
    .cover-gif-form .buttons { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; }
    .cover-gif-form button { padding: 8px 18px; border-radius: 500px; border: 0; font-weight: 700; cursor: pointer; }
    .cover-gif-form button.primary { background: #1ed760; color: #000; }
    .cover-gif-form button.primary:disabled { opacity: .5; cursor: wait; }
    .cover-gif-form button.secondary { background: #333; color: #fff; }
    .cover-gif-editor { display: grid; justify-items: center; gap: 10px; padding: 12px; background: #111; border-radius: 8px; }
    .cover-gif-preview {
      position: relative; width: 220px; height: 220px; border-radius: 50%; overflow: hidden;
      background: #000; cursor: grab; touch-action: none; box-shadow: 0 0 0 3px #fff;
    }
    .cover-gif-preview.dragging { cursor: grabbing; }
    .cover-gif-preview.see-through { background: repeating-conic-gradient(#333 0 25%, #222 0 50%) 0 0 / 20px 20px; }
    .cover-gif-zoom { display: flex; align-items: center; gap: 10px; width: 100%; }
    .cover-gif-zoom input { flex: 1; accent-color: #1ed760; }
  `;
  document.head.appendChild(style);

  // ---------- Song tempo ----------
  let songBpm = 0;
  let bpmUri = null;
  async function refreshBpm() {
    const uri = Spicetify.Player.data?.item?.uri;
    if (!uri || uri === bpmUri) return;
    bpmUri = uri;
    songBpm = 0;
    try {
      const data = await Spicetify.getAudioData(uri);
      if (bpmUri === uri) songBpm = data?.track?.tempo || 0;
    } catch {
      songBpm = 0;
    }
  }

  // One loop of the GIF/video = `beatsPerLoop` beats of the song.
  function playbackRate(loopSeconds) {
    if (!settings.beatSync || !songBpm || !loopSeconds) return 1;
    const rate = (songBpm * loopSeconds) / (60 * Math.max(0.25, settings.beatsPerLoop));
    return Math.min(4, Math.max(0.25, rate));
  }

  // ---------- Media players ----------
  function makeVideoPlayer(url) {
    const el = document.createElement("video");
    Object.assign(el, { loop: true, muted: true, playsInline: true, autoplay: true, src: url });
    const followCatJam = settings.source === "link" && settings.link === CATJAM_LINK;
    return {
      el,
      tick(playing) {
        const cat = followCatJam && [...document.querySelectorAll("video")].find(
          (v) => v !== el && !v.closest(".cover-gif-preview") && /catjam/i.test(v.currentSrc || v.src)
        );
        if (cat) {
          if (Math.abs(el.playbackRate - cat.playbackRate) > 0.01) el.playbackRate = cat.playbackRate;
          if (Math.abs(el.currentTime - cat.currentTime) > 0.15) el.currentTime = cat.currentTime;
        } else {
          const r = playbackRate(el.duration);
          if (Math.abs(el.playbackRate - r) > 0.01) el.playbackRate = r;
        }
        if (playing && el.paused) el.play().catch(() => {});
        if (!playing && !el.paused) el.pause();
      },
      restart() { el.currentTime = 0; },
      destroy() { el.pause(); el.removeAttribute("src"); el.load(); },
    };
  }

  // GIF/WebP are decoded frame by frame onto a canvas so their speed can follow the beat.
  function makeImagePlayer(url, type) {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    const frames = []; // { bitmap, end } end = cumulative ms
    // Frames are shrunk to at most MAX_SIDE px and capped at MAX_FRAME_BYTES in total,
    // so a huge GIF can't eat the PC's memory. Drawing only happens when the frame changes,
    // and stops completely while the music is paused.
    const MAX_SIDE = 512;
    const MAX_FRAME_BYTES = 200 * 1024 * 1024;
    let total = 0, pos = 0, last = performance.now(), timer = 0, playing = true, dead = false, shown = -1;

    const draw = (i) => {
      if (i === shown || !frames[i]) return;
      shown = i;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(frames[i].bitmap, 0, 0);
    };
    const step = () => {
      clearTimeout(timer);
      timer = 0;
      if (dead) return;
      const now = performance.now();
      const rate = playbackRate(total / 1000);
      if (playing && total) pos = (pos + (now - last) * rate) % total;
      last = now;
      if (!frames.length) {
        timer = setTimeout(step, 100);
        return;
      }
      let i = 0;
      while (i < frames.length - 1 && frames[i].end <= pos) i++;
      draw(i);
      if (!playing || frames.length < 2) return; // nothing to animate; tick() restarts it
      const untilNext = Math.max(16, (frames[i].end - pos) / rate);
      timer = setTimeout(step, untilNext);
    };

    (async () => {
      try {
        if (!("ImageDecoder" in window)) throw new Error("no ImageDecoder");
        const res = await fetch(url, { mode: "cors" });
        if (!res.ok) throw new Error("fetch " + res.status);
        const decoder = new ImageDecoder({ data: await res.arrayBuffer(), type: type || "image/gif" });
        await decoder.tracks.ready;
        const count = decoder.tracks.selectedTrack.frameCount;
        let bytes = 0;
        for (let i = 0; i < count && !dead; i++) {
          const { image } = await decoder.decode({ frameIndex: i });
          if (i === 0) {
            const scale = Math.min(1, MAX_SIDE / Math.max(image.displayWidth, image.displayHeight));
            canvas.width = Math.max(1, Math.round(image.displayWidth * scale));
            canvas.height = Math.max(1, Math.round(image.displayHeight * scale));
          }
          bytes += canvas.width * canvas.height * 4;
          if (bytes > MAX_FRAME_BYTES) {
            image.close();
            console.warn("[Cover GIF] GIF is very long; using its first " + i + " frames");
            break;
          }
          const ms = (image.duration ?? 100000) / 1000 || 100;
          const bitmap = await createImageBitmap(image, { resizeWidth: canvas.width, resizeHeight: canvas.height, resizeQuality: "medium" });
          image.close();
          if (dead) { bitmap.close(); break; }
          total += Math.max(20, ms);
          frames.push({ bitmap, end: total });
          if (i === 0) step();
        }
        decoder.close();
        step();
      } catch (e) {
        console.warn("[Cover GIF] beat sync unavailable for this image:", e);
        const img = document.createElement("img");
        img.src = url;
        img.style.transform = canvas.style.transform;
        canvas.replaceWith(img);
      }
    })();

    return {
      el: canvas,
      tick(p) {
        if (p === playing) return;
        last = performance.now();
        playing = p;
        if (playing && !timer) step();
      },
      restart() {
        pos = 0;
        shown = -1;
        step();
      },
      destroy() {
        dead = true;
        clearTimeout(timer);
        frames.forEach((f) => f.bitmap.close());
        frames.length = 0;
      },
    };
  }

  const makePlayer = ({ url, type }) => (isVideo(type) ? makeVideoPlayer(url) : makeImagePlayer(url, type));

  function makePreviewMedia({ url, type }) {
    let el;
    if (isVideo(type)) {
      el = document.createElement("video");
      Object.assign(el, { loop: true, muted: true, playsInline: true, autoplay: true });
    } else {
      el = document.createElement("img");
      el.alt = "";
      el.draggable = false;
    }
    el.src = url;
    return el;
  }

  // x / y are percentages of the circle's size; zoom is a multiplier. 0/0/1 = centered.
  const frameTransform = (s) => `translate(${s.x}%, ${s.y}%) scale(${s.zoom})`;

  // ---------- Cover overlay ----------
  const players = new Map(); // wrap element -> player
  let media = null; // { url, type } once loaded
  let mediaVersion = 0;

  function removeAll() {
    players.forEach((p, wrap) => { p.destroy(); wrap.remove(); });
    players.clear();
    document.querySelectorAll("." + HIDDEN).forEach((c) => c.classList.remove(HIDDEN, "dim"));
  }

  async function reloadMedia() {
    const version = ++mediaVersion;
    removeAll();
    media = null;
    const m = settings.enabled ? await resolveMedia() : null;
    if (version !== mediaVersion) return;
    media = m;
    update();
  }

  function update() {
    players.forEach((p, wrap) => {
      if (!wrap.isConnected) { p.destroy(); players.delete(wrap); }
    });
    if (!settings.enabled || !media) {
      if (players.size) removeAll();
      return;
    }
    document.querySelectorAll(COVER_SELECTOR).forEach((cover) => {
      const parent = cover.parentElement;
      if (!parent) return;
      let wrap = parent.querySelector(":scope > ." + WRAP);
      if (wrap && wrap.dataset.version !== String(mediaVersion)) {
        players.get(wrap)?.destroy();
        players.delete(wrap);
        wrap.remove();
        wrap = null;
      }
      if (!wrap) {
        wrap = document.createElement("div");
        wrap.className = WRAP;
        wrap.dataset.version = String(mediaVersion);
        const player = makePlayer(media);
        wrap.appendChild(player.el);
        players.set(wrap, player);
        cover.after(wrap);
      }
      wrap.classList.toggle("spin", settings.spin);
      wrap.classList.toggle("fill", settings.fill);
      wrap.classList.toggle("see-through", settings.artBehind);
      if (wrap.firstElementChild) wrap.firstElementChild.style.transform = frameTransform(settings);
      cover.classList.add(HIDDEN);
      cover.classList.toggle("dim", settings.artBehind);
      wrap.style.left = cover.offsetLeft + "px";
      wrap.style.top = cover.offsetTop + "px";
      wrap.style.width = cover.offsetWidth + "px";
      wrap.style.height = cover.offsetHeight + "px";
      wrap.style.borderRadius = getComputedStyle(cover).borderRadius;
    });
  }

  function tick() {
    const uri = Spicetify.Player.data?.item?.uri;
    if (uri && uri !== bpmUri) refreshBpm();
    const playing = !Spicetify.Player.data?.isPaused;
    players.forEach((p) => p.tick(playing));
    document.querySelectorAll(`.${WRAP}.spin`).forEach((o) => o.classList.toggle("paused", !playing));
  }

  let queued = false;
  new MutationObserver(() => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      update();
    });
  }).observe(document.body, { childList: true, subtree: true });

  window.addEventListener("resize", update);
  Spicetify.Player.addEventListener("songchange", () => {
    refreshBpm();
    players.forEach((p) => p.restart());
    setTimeout(update, 50);
  });
  Spicetify.Player.addEventListener("onplaypause", () => setTimeout(tick, 30));
  setInterval(tick, 250);
  refreshBpm();
  reloadMedia();

  if (!settings.link && !settings.mediaId && !localStorage.getItem("cover-gif-welcomed")) {
    localStorage.setItem("cover-gif-welcomed", "1");
    setTimeout(() => Spicetify.showNotification?.("Cover GIF: open your profile menu → Cover GIF to pick a GIF"), 4000);
  }

  window.coverGif = { get bpm() { return songBpm; }, get media() { return media; }, settings, players };

  // ---------- Settings / crop editor ----------
  function openSettings() {
    const draft = { ...settings };
    let pickedFile = null; // File chosen in this window, not saved yet
    let previewUrl = null;

    const form = document.createElement("div");
    form.className = "cover-gif-form";
    form.innerHTML = `
      <label class="row"><input type="checkbox" id="cg-enabled"> Show the GIF on the cover</label>
      <label>Link to a GIF, WebP, PNG, WebM or MP4
        <input type="text" id="cg-link" spellcheck="false" placeholder="https://… (or choose a file below)">
      </label>
      <div class="buttons">
        <button class="secondary" id="cg-pick">Choose file from PC</button>
        <span class="hint" id="cg-file"></span>
      </div>
      <input type="file" id="cg-input" accept="image/gif,image/webp,image/png,image/apng,video/webm,video/mp4,video/quicktime" hidden>
      <span class="hint">Either way, a copy is saved inside Spotify, so it works offline and keeps working if the link dies.</span>
      <div class="cover-gif-editor">
        <div class="cover-gif-preview" id="cg-preview"></div>
        <div class="cover-gif-zoom">
          <span>−</span><input type="range" id="cg-zoom" min="0.3" max="4" step="0.01"><span>+</span>
        </div>
        <span class="hint">Drag to move it, slide or scroll to zoom.</span>
        <button class="secondary" id="cg-reset">Center and reset zoom</button>
      </div>
      <label class="row"><input type="checkbox" id="cg-fill"> Fill the whole circle (crops the edges)</label>
      <label class="row"><input type="checkbox" id="cg-beat"> Dance to the song's beat</label>
      <label class="row">Beats in one loop of the GIF <input type="number" id="cg-beats" min="0.25" max="32" step="0.25"></label>
      <span class="hint">Too fast? Raise it. Too slow? Lower it. Song tempo now: <b id="cg-bpm"></b></span>
      <label class="row"><input type="checkbox" id="cg-art"> Show the song's cover (dimmed) behind it</label>
      <label class="row"><input type="checkbox" id="cg-spin"> Spin it like the record</label>
      <span class="error" id="cg-error"></span>
      <div class="buttons">
        <button class="primary" id="cg-save">Save</button>
        <button class="secondary" id="cg-cancel">Cancel</button>
      </div>`;

    const $ = (id) => form.querySelector("#" + id);
    const preview = $("cg-preview");
    const zoomInput = $("cg-zoom");
    let previewEl = null;

    const linkValue = () => $("cg-link").value.trim();
    const linkPreview = () => (linkValue() ? { url: linkValue(), type: guessType(linkValue()) } : null);
    const showFileName = () => {
      const name = pickedFile ? pickedFile.name : draft.source === "file" ? settings.fileName : "";
      $("cg-file").textContent = name ? "Using: " + name : "";
    };
    const applyFrame = () => {
      if (previewEl) previewEl.style.transform = frameTransform(draft);
      zoomInput.value = draft.zoom;
      preview.classList.toggle("see-through", $("cg-art").checked);
      preview.classList.toggle("fill", $("cg-fill").checked);
    };
    const setPreview = (m) => {
      preview.innerHTML = "";
      previewEl = m ? makePreviewMedia(m) : null;
      if (previewEl) preview.appendChild(previewEl);
      applyFrame();
    };

    $("cg-enabled").checked = settings.enabled;
    $("cg-link").value = settings.source === "link" ? settings.link : "";
    $("cg-beat").checked = settings.beatSync;
    $("cg-beats").value = settings.beatsPerLoop;
    $("cg-bpm").textContent = songBpm ? Math.round(songBpm) + " BPM" : "unknown";
    $("cg-art").checked = settings.artBehind;
    $("cg-spin").checked = settings.spin;
    $("cg-fill").checked = settings.fill;
    showFileName();
    setPreview(media || linkPreview());

    let linkTimer;
    $("cg-link").addEventListener("input", () => {
      clearTimeout(linkTimer);
      linkTimer = setTimeout(() => {
        pickedFile = null;
        draft.source = "link";
        Object.assign(draft, { zoom: 1, x: 0, y: 0 });
        showFileName();
        setPreview(linkPreview());
      }, 500);
    });

    $("cg-pick").addEventListener("click", () => $("cg-input").click());
    $("cg-input").addEventListener("change", () => {
      const file = $("cg-input").files[0];
      if (!file) return;
      if (file.size > MAX_BYTES) {
        $("cg-error").textContent = "That file is over 60 MB. Pick a shorter or smaller one.";
        return;
      }
      $("cg-error").textContent = "";
      pickedFile = file;
      draft.source = "file";
      $("cg-link").value = "";
      Object.assign(draft, { zoom: 1, x: 0, y: 0 });
      showFileName();
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      previewUrl = URL.createObjectURL(file);
      setPreview({ url: previewUrl, type: file.type || guessType(file.name) });
    });

    $("cg-art").addEventListener("change", applyFrame);
    $("cg-fill").addEventListener("change", applyFrame);
    zoomInput.addEventListener("input", () => {
      draft.zoom = +zoomInput.value;
      applyFrame();
    });
    preview.addEventListener("wheel", (e) => {
      e.preventDefault();
      draft.zoom = Math.min(4, Math.max(0.3, draft.zoom * (e.deltaY < 0 ? 1.06 : 1 / 1.06)));
      applyFrame();
    }, { passive: false });

    let drag = null;
    preview.addEventListener("pointerdown", (e) => {
      drag = { px: e.clientX, py: e.clientY, x: draft.x, y: draft.y };
      preview.setPointerCapture(e.pointerId);
      preview.classList.add("dragging");
    });
    preview.addEventListener("pointermove", (e) => {
      if (!drag) return;
      const size = preview.offsetWidth;
      const clamp = (v) => Math.min(150, Math.max(-150, v));
      draft.x = clamp(drag.x + ((e.clientX - drag.px) / size) * 100);
      draft.y = clamp(drag.y + ((e.clientY - drag.py) / size) * 100);
      applyFrame();
    });
    const endDrag = () => {
      drag = null;
      preview.classList.remove("dragging");
    };
    preview.addEventListener("pointerup", endDrag);
    preview.addEventListener("pointercancel", endDrag);

    $("cg-reset").addEventListener("click", () => {
      Object.assign(draft, { zoom: 1, x: 0, y: 0 });
      applyFrame();
    });
    $("cg-cancel").addEventListener("click", () => Spicetify.PopupModal.hide());

    $("cg-save").addEventListener("click", async () => {
      const btn = $("cg-save");
      btn.disabled = true;
      btn.textContent = "Saving…";
      $("cg-error").textContent = "";
      try {
        if (pickedFile) {
          const id = "file:" + Date.now();
          await putSaved(id, pickedFile);
          await keepOnly(id);
          Object.assign(settings, { source: "file", fileName: pickedFile.name, mediaId: id });
        } else if (draft.source === "link" && !linkValue()) {
          await keepOnly("");
          Object.assign(settings, { source: "link", link: "", fileName: "", mediaId: "" });
        } else if (draft.source === "link") {
          const link = linkValue();
          if (settings.source !== "link" || settings.link !== link || !settings.mediaId) {
            const id = "link:" + link;
            try {
              await putSaved(id, await downloadLink(link));
              await keepOnly(id);
              settings.mediaId = id;
            } catch (e) {
              settings.mediaId = ""; // stream it instead
              Spicetify.showNotification?.("Couldn't save a copy of that link (" + e.message + "). It will stream instead.");
            }
          }
          Object.assign(settings, { source: "link", link, fileName: "" });
        }
        settings.enabled = $("cg-enabled").checked;
        settings.beatSync = $("cg-beat").checked;
        settings.beatsPerLoop = Math.min(32, Math.max(0.25, +$("cg-beats").value || 2));
        settings.artBehind = $("cg-art").checked;
        settings.spin = $("cg-spin").checked;
        settings.fill = $("cg-fill").checked;
        settings.zoom = draft.zoom;
        settings.x = draft.x;
        settings.y = draft.y;
        save();
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        Spicetify.PopupModal.hide();
        await reloadMedia();
        Spicetify.showNotification?.("Cover GIF saved");
      } catch (e) {
        $("cg-error").textContent = "Couldn't save: " + (e.message || e);
        btn.disabled = false;
        btn.textContent = "Save";
      }
    });

    Spicetify.PopupModal.display({ title: "Cover GIF", content: form });
  }

  new Spicetify.Menu.Item("Cover GIF", false, openSettings).register();
})();
