/* ==========================================================================
   Music in Metal: Site Configuration & Vanilla JavaScript

   ==========================================================================
   EDITABLE SETTINGS (Non-Coders: Only edit the values inside SITE_CONFIG!)
   ==========================================================================
   1. INQUIRY_EMAIL
      Every "Inquire" button, commission button, copy-email button, and footer
      email link uses this single address. When your dedicated Music in Metal
      Gmail inbox is ready (e.g., "musicinmetal@gmail.com"), replace the
      address below and save this file. The entire website updates automatically.

   2. SITE_BASE_URL
      Used by ALL QR codes (on qr.html and internal ?studio=1 piece previews).
      Do NOT include a trailing slash. Leave as-is until your custom domain
      is registered and live, then change to e.g. "https://musicinmetal.com".

   3. YOUTUBE_CHANNEL_URL & YOUTUBE_VIDEO_URL
      - YOUTUBE_CHANNEL_URL: links the footer and Studio page to your channel.
      - YOUTUBE_VIDEO_URL: embeds one featured video on the Studio page
        (e.g., "https://www.youtube.com/watch?v=...").
      Leave both blank ("") to keep YouTube links and the Studio video section
      neatly hidden.
   ========================================================================== */

const SITE_CONFIG = {
  INQUIRY_EMAIL: "commissions@musicinmetal.com",
  SITE_BASE_URL: "https://PLACEHOLDER-CUSTOM-DOMAIN.github.io/music-in-metal",
  YOUTUBE_CHANNEL_URL: "https://www.youtube.com/@KeyboardArt",
  YOUTUBE_VIDEO_URL: "https://www.youtube.com/watch?v=vS5If4p5Q5c",
};

/* ==========================================================================
   Application Logic (No edits normally needed below this line)
   To add, edit, or move sculptures, edit: data/pieces.json
   (Or drop photos + info.txt into a folder and run tools/add-from-folder.ps1)
   ========================================================================== */

(function () {
  "use strict";

  const DATA_URL = "data/pieces.json";
  const CACHE_KEY = "musicInMetalPieces_v7";
  const REDUCED_MOTION = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const FINE_POINTER = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  /* ---------- Utilities ---------- */

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  // Safely formats musical score subtitles with classical work titles in <em> italics.
  // Also supports explicit *italic* markers in data/pieces.json if edited manually.
  function formatScoreSubtitle(text) {
    const raw = String(text || "");
    if (!raw) return "";
    let safe = escapeHtml(raw);
    if (safe.includes("*")) {
      return safe.replace(/\*([^*]+)\*/g, "<em>$1</em>");
    }
    const workTitles = [
      "Gaspard de la nuit",
      "Jeux d&#39;eau",
      "Fauvette des Jardins",
      "Catalogue d&#39;oiseaux",
      "Chocard des Alpes",
      "Piano Concerto No. 2",
      "Piano Sonata",
      "Adagio mesto",
      "Étude Op. 10, No. 1",
      "Etude Op. 10, No. 1",
      "A Day in the Mountains Suite",
      "Suite bergamasque",
      "Clair de lune",
      "French Suite No. 2",
      "The Book of Days",
      "Eva&#39;s Song",
      "Treatise",
      "Allemande",
      "Scherzo",
      "Ondine"
    ];
    const pattern = new RegExp("(?<![A-Za-z\\u00C0-\\u024F])(" + workTitles.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") + ")(?![A-Za-z\\u00C0-\\u024F])", "g");
    return safe.replace(pattern, "<em>$1</em>");
  }

  function safeHref(url) {
    if (!url) return "";
    const trimmed = String(url).trim();
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    return "";
  }

  function buildMailto(subject, body) {
    const email = encodeURIComponent(SITE_CONFIG.INQUIRY_EMAIL.trim());
    const params = [];
    if (subject) params.push("subject=" + encodeURIComponent(subject));
    if (body) params.push("body=" + encodeURIComponent(body));
    return "mailto:" + email + (params.length ? "?" + params.join("&") : "");
  }

  function buildMapQuery(location) {
    if (!location) return "";
    const parts = [location.venue, location.address || location.city].filter(Boolean);
    return parts.join(", ");
  }

  function buildGoogleMapEmbedUrl(location) {
    const q = buildMapQuery(location);
    if (!q) return "";
    return "https://www.google.com/maps?q=" + encodeURIComponent(q) + "&output=embed";
  }

  function buildGoogleMapLinkUrl(location) {
    const q = buildMapQuery(location);
    if (!q) return "";
    return "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(q);
  }

  function getComposer(piece) {
    if (piece.composer && String(piece.composer).trim()) {
      return String(piece.composer).trim();
    }
    const sub = String(piece.subtitle || "");
    const idx = sub.lastIndexOf(", ");
    if (idx === -1) return "";
    const candidate = sub.slice(idx + 2).trim();
    if (/^(m\.|pg\.|op\.|bwv|no\.|\d)/i.test(candidate)) return "";
    return candidate;
  }

  function truncateExcerpt(text, maxLen) {
    const firstPara = String(text || "").split(/\n\s*\n/)[0].trim();
    if (firstPara.length <= maxLen) return firstPara;
    return firstPara.slice(0, maxLen).replace(/\s+\S*$/, "") + "...";
  }

  function formatTime(seconds) {
    if (!isFinite(seconds) || seconds < 0) return "0:00";
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return mins + ":" + (secs < 10 ? "0" : "") + secs;
  }

  function parseYouTubeVideoId(url) {
    if (!url) return null;
    try {
      const parsed = new URL(url.trim());
      const host = parsed.hostname.replace(/^www\./, "").toLowerCase();
      if (host === "youtu.be") {
        const id = parsed.pathname.slice(1).split("/")[0];
        return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
      }
      if (host === "youtube.com" || host === "m.youtube.com" || host === "youtube-nocookie.com") {
        if (parsed.pathname === "/watch") {
          const id = parsed.searchParams.get("v");
          return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
        }
        const match = parsed.pathname.match(/^\/(?:embed|shorts|live)\/([A-Za-z0-9_-]{11})/);
        if (match) return match[1];
      }
    } catch (_err) {
      return null;
    }
    return null;
  }

  function isUnsafeBaseUrl(url) {
    const trimmed = String(url || "").trim();
    if (!trimmed) return true;
    const lower = trimmed.toLowerCase();
    if (!lower.startsWith("https://")) return true;
    const blocked = [
      "placeholder",
      "your-domain",
      "yourdomain",
      "example.com",
      "example.org",
      "github.io",
      "localhost",
      "127.0.0.1",
    ];
    return blocked.some((token) => lower.includes(token));
  }

  function renderCopyEmailControl() {
    return (
      '<div class="copy-email-row">' +
      '<button type="button" class="copy-email-btn" data-copy-email>Copy email address</button>' +
      '<span class="copy-status" aria-live="polite"></span>' +
      "</div>"
    );
  }

  function bindCopyEmailButtons(scope) {
    const root = scope || document;
    root.querySelectorAll("[data-copy-email]").forEach((btn) => {
      if (btn.dataset.copyBound) return;
      btn.dataset.copyBound = "1";
      btn.addEventListener("click", async () => {
        const email = SITE_CONFIG.INQUIRY_EMAIL.trim();
        const statusEl = btn.parentElement && btn.parentElement.querySelector(".copy-status");
        let copied = false;
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(email);
            copied = true;
          }
        } catch (_err) {
          copied = false;
        }
        if (!copied) {
          const tmp = document.createElement("textarea");
          tmp.value = email;
          tmp.setAttribute("readonly", "");
          tmp.style.position = "fixed";
          tmp.style.opacity = "0";
          document.body.appendChild(tmp);
          tmp.select();
          try {
            copied = document.execCommand("copy");
          } catch (_e) {
            copied = false;
          }
          document.body.removeChild(tmp);
        }
        if (statusEl) {
          statusEl.textContent = copied ? "Copied: " + email : email;
          window.setTimeout(() => {
            statusEl.textContent = "";
          }, 3500);
        }
      });
    });
  }

  /* ---------- Shared Chrome & Modern Interactions ---------- */

  function initSharedChrome() {
    const toggle = document.querySelector(".nav-toggle");
    const nav = document.getElementById("primary-nav");
    if (toggle && nav) {
      const scrim = document.createElement("div");
      scrim.className = "nav-scrim";
      scrim.hidden = true;
      document.body.appendChild(scrim);

      const setOpen = (open) => {
        nav.classList.toggle("is-open", open);
        toggle.setAttribute("aria-expanded", String(open));
        scrim.hidden = !open;
      };

      toggle.addEventListener("click", () => {
        const isOpen = toggle.getAttribute("aria-expanded") === "true";
        setOpen(!isOpen);
      });

      scrim.addEventListener("click", () => setOpen(false));

      document.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && toggle.getAttribute("aria-expanded") === "true") {
          setOpen(false);
          toggle.focus();
        }
      });

      window.addEventListener("resize", () => {
        if (window.innerWidth > 820) setOpen(false);
      });
    }

    document.querySelectorAll("[data-config-email]").forEach((el) => {
      const email = SITE_CONFIG.INQUIRY_EMAIL.trim();
      el.setAttribute("href", "mailto:" + encodeURIComponent(email));
      el.textContent = email;
    });

    bindCopyEmailButtons(document);

    const ytChannelUrl = safeHref(
      SITE_CONFIG.YOUTUBE_CHANNEL_URL || SITE_CONFIG.YOUTUBE_VIDEO_URL || SITE_CONFIG.YOUTUBE_URL
    );
    document.querySelectorAll("[data-config-youtube]").forEach((el) => {
      if (ytChannelUrl) {
        el.setAttribute("href", ytChannelUrl);
        el.hidden = false;
      } else {
        el.hidden = true;
      }
    });

    const yearEl = document.querySelector("[data-current-year]");
    if (yearEl) yearEl.textContent = String(new Date().getFullYear());

    // Scroll progress hairline on header
    if (!REDUCED_MOTION && document.querySelector(".site-header")) {
      let ticking = false;
      const updateProgress = () => {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        const pct = max > 0 ? Math.min(100, Math.max(0, (window.scrollY / max) * 100)) : 0;
        document.documentElement.style.setProperty("--scroll-progress", pct.toFixed(1) + "%");
        ticking = false;
      };
      window.addEventListener(
        "scroll",
        () => {
          if (!ticking) {
            ticking = true;
            window.requestAnimationFrame(updateProgress);
          }
        },
        { passive: true }
      );
      updateProgress();
    }

    // Subtle cursor-tracking warm spotlight on artwork cards
    if (FINE_POINTER && !REDUCED_MOTION) {
      document.addEventListener("pointermove", (event) => {
        const card = event.target.closest(".piece-card");
        if (!card) return;
        const rect = card.getBoundingClientRect();
        card.style.setProperty("--mx", event.clientX - rect.left + "px");
        card.style.setProperty("--my", event.clientY - rect.top + "px");
      });
    }

    initAmbientBackground();
  }

  /* ---------- Subtle Dark Mouse-Reactive Plucked Staff Background ---------- */
  /* Runs only on fine-pointer desktops (disabled on mobile/coarse pointers,
     prefers-reduced-motion, and printable qr.html). Moving across any of the
     5 staff strings gently plucks the string and emits faint resonance motes. */

  function initAmbientBackground() {
    if (!FINE_POINTER || REDUCED_MOTION || document.body.classList.contains("qr-page")) return;

    const canvas = document.createElement("canvas");
    canvas.id = "ambient-canvas";
    canvas.className = "ambient-canvas";
    canvas.setAttribute("aria-hidden", "true");
    document.body.prepend(canvas);

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let rafId = 0;
    let running = true;

    const pointer = { x: -999, y: -999, prevY: -999, tx: -999, ty: -999, active: false };

    // 5 resonant staff strings with damped pluck physics
    const strings = Array.from({ length: 5 }, (_, i) => ({
      index: i,
      pluckAmp: 0,
      pluckX: 0.5,
      pluckPhase: 0,
      lastPluck: 0,
    }));

    // Subtle background motes + plucked-string resonance particles
    const ambientMotes = Array.from({ length: 20 }, (_, i) => ({
      x: Math.random(),
      y: Math.random(),
      r: 0.85 + (i % 3) * 0.45,
      vy: 0.00007 + Math.random() * 0.00012,
      vx: (Math.random() - 0.5) * 0.00007,
      warm: i % 3 !== 0,
      phase: Math.random() * Math.PI * 2,
    }));

    const pluckParticles = [];
    const MAX_PLUCK_PARTICLES = 48;

    function getLineBaseY(i) {
      const staffCenter = height * 0.52;
      const lineSpacing = Math.max(26, Math.min(46, height * 0.056));
      return staffCenter + (i - 2) * lineSpacing;
    }

    function emitPluckParticles(x, y, dirY) {
      const count = 5;
      for (let k = 0; k < count; k++) {
        if (pluckParticles.length >= MAX_PLUCK_PARTICLES) {
          pluckParticles.shift();
        }
        const angle = (Math.random() - 0.5) * Math.PI * 0.9;
        const speed = 0.35 + Math.random() * 0.95;
        pluckParticles.push({
          x: x + (Math.random() - 0.5) * 14,
          y: y + (Math.random() - 0.5) * 4,
          vx: Math.sin(angle) * speed * 1.15,
          vy: (dirY >= 0 ? 1 : -1) * Math.abs(Math.cos(angle)) * speed * 0.75 + (Math.random() - 0.5) * 0.35,
          r: 1.0 + Math.random() * 1.4,
          life: 1.0,
          decay: 0.012 + Math.random() * 0.012,
          warm: Math.random() > 0.25,
        });
      }
    }

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    resize();
    window.addEventListener("resize", resize, { passive: true });

    window.addEventListener(
      "pointermove",
      (e) => {
        const now = performance.now();
        const prevY = pointer.active ? pointer.ty : e.clientY;
        const nextY = e.clientY;
        pointer.tx = e.clientX;
        pointer.ty = nextY;

        if (!pointer.active) {
          pointer.x = e.clientX;
          pointer.y = nextY;
          pointer.active = true;
        } else {
          // Detect cursor plucking across any of the 5 staff lines
          const dirY = nextY - prevY;
          for (let i = 0; i < strings.length; i++) {
            const lineY = getLineBaseY(i);
            const crossed =
              (prevY <= lineY && nextY >= lineY) ||
              (prevY >= lineY && nextY <= lineY);
            if (crossed && now - strings[i].lastPluck > 140) {
              const s = strings[i];
              const velocity = Math.min(18, Math.max(6, Math.abs(dirY) * 0.75));
              s.pluckAmp = dirY >= 0 ? velocity : -velocity;
              s.pluckX = width > 0 ? e.clientX / width : 0.5;
              s.pluckPhase = 0;
              s.lastPluck = now;
              emitPluckParticles(e.clientX, lineY, dirY);
            }
          }
        }
      },
      { passive: true }
    );

    window.addEventListener("pointerleave", () => {
      pointer.active = false;
    });

    function draw(now) {
      if (!running) return;
      const t = now * 0.00035;
      ctx.clearRect(0, 0, width, height);

      if (pointer.active) {
        pointer.x += (pointer.tx - pointer.x) * 0.07;
        pointer.y += (pointer.ty - pointer.y) * 0.07;

        const glow = ctx.createRadialGradient(pointer.x, pointer.y, 0, pointer.x, pointer.y, 240);
        glow.addColorStop(0, "rgba(196, 167, 117, 0.05)");
        glow.addColorStop(0.55, "rgba(125, 53, 45, 0.02)");
        glow.addColorStop(1, "rgba(11, 11, 13, 0)");
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, width, height);
      }

      // Draw 5 resonant musical staff strings
      const steps = 48;
      for (let i = 0; i < strings.length; i++) {
        const str = strings[i];
        const baseY = getLineBaseY(i);

        // Advance damped harmonic vibration when plucked
        if (Math.abs(str.pluckAmp) > 0.08) {
          str.pluckPhase += 0.34;
          str.pluckAmp *= 0.945;
        } else {
          str.pluckAmp = 0;
        }

        const energy = Math.min(1, Math.abs(str.pluckAmp) / 14);
        ctx.beginPath();

        for (let s = 0; s <= steps; s++) {
          const normX = s / steps;
          const x = normX * width;
          let y =
            baseY +
            Math.sin(s * 0.2 + t + i * 0.65) * 6 +
            Math.cos(s * 0.1 - t * 0.7 + i) * 3.5;

          // Localized plucked string harmonic envelope
          if (str.pluckAmp !== 0) {
            const distNorm = Math.abs(normX - str.pluckX);
            const env = Math.exp(-distNorm * distNorm * 14);
            y += Math.cos(str.pluckPhase) * str.pluckAmp * env;
          }

          // Gentle magnetic bow toward hovering cursor
          if (pointer.active) {
            const dx = x - pointer.x;
            const dy = y - pointer.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (dist < 220) {
              const pull = (1 - dist / 220) * (1 - dist / 220);
              y += (pointer.y - y) * pull * 0.2;
            }
          }

          if (s === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }

        const baseAlpha = i % 2 === 0 ? 0.055 : 0.034;
        const lineAlpha = baseAlpha + energy * 0.14;
        ctx.strokeStyle =
          i % 2 === 0 || energy > 0.15
            ? "rgba(218, 195, 154, " + lineAlpha.toFixed(3) + ")"
            : "rgba(220, 216, 208, " + lineAlpha.toFixed(3) + ")";
        ctx.lineWidth = 1 + energy * 0.55;
        ctx.stroke();
      }

      // Draw gentle drifting background dust motes
      for (let i = 0; i < ambientMotes.length; i++) {
        const m = ambientMotes[i];
        m.y -= m.vy;
        m.x += m.vx + Math.sin(t * 2 + m.phase) * 0.00004;
        if (m.y < -0.02) {
          m.y = 1.02;
          m.x = Math.random();
        }
        if (m.x < -0.02) m.x = 1.02;
        if (m.x > 1.02) m.x = -0.02;

        const px = m.x * width;
        const py = m.y * height;
        const alpha = 0.08 + 0.06 * Math.sin(t * 3 + m.phase);

        ctx.beginPath();
        ctx.arc(px, py, m.r, 0, Math.PI * 2);
        ctx.fillStyle = m.warm
          ? "rgba(218, 195, 154, " + alpha.toFixed(3) + ")"
          : "rgba(226, 224, 218, " + (alpha * 0.85).toFixed(3) + ")";
        ctx.fill();
      }

      // Draw plucked-string resonance particles
      for (let i = pluckParticles.length - 1; i >= 0; i--) {
        const p = pluckParticles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.985;
        p.vy = p.vy * 0.985 - 0.008; // faint upward drift
        p.life -= p.decay;

        if (p.life <= 0) {
          pluckParticles.splice(i, 1);
          continue;
        }

        const alpha = p.life * 0.36;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * (0.65 + p.life * 0.45), 0, Math.PI * 2);
        ctx.fillStyle = p.warm
          ? "rgba(222, 198, 152, " + alpha.toFixed(3) + ")"
          : "rgba(232, 230, 224, " + (alpha * 0.85).toFixed(3) + ")";
        ctx.fill();
      }

      rafId = window.requestAnimationFrame(draw);
    }

    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        running = false;
        window.cancelAnimationFrame(rafId);
      } else if (!running) {
        running = true;
        rafId = window.requestAnimationFrame(draw);
      }
    });

    rafId = window.requestAnimationFrame(draw);
  }

  /* ---------- Gentle Scroll Reveal ---------- */

  function initScrollReveal(scope) {
    const root = scope || document;
    const targets = Array.from(root.querySelectorAll(".reveal"));
    if (!targets.length) return;

    if (REDUCED_MOTION || !("IntersectionObserver" in window)) {
      targets.forEach((el) => el.classList.add("is-visible"));
      return;
    }

    document.documentElement.classList.add("js-ready");
    const observer = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            obs.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: "0px 0px -24px 0px" }
    );

    targets.forEach((el) => observer.observe(el));
  }

  /* ---------- Data Loader (Session-Cached for Instant Transitions) ---------- */

  async function loadPieces() {
    try {
      const cached = window.sessionStorage && window.sessionStorage.getItem(CACHE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length) return parsed;
      }
    } catch (_err) {
      // ignore storage errors
    }

    const response = await fetch(DATA_URL, { cache: "default" });
    if (!response.ok) {
      throw new Error("Could not load " + DATA_URL + " (HTTP " + response.status + ")");
    }
    const data = await response.json();
    if (!Array.isArray(data)) {
      throw new Error("Expected data/pieces.json to contain a JSON array.");
    }
    try {
      if (window.sessionStorage) {
        window.sessionStorage.setItem(CACHE_KEY, JSON.stringify(data));
      }
    } catch (_err) {
      // ignore quota errors
    }
    return data;
  }

  function renderLoadError(container) {
    if (!container) return;
    container.innerHTML =
      '<div class="notice-box" role="alert">' +
      "<strong>Unable to load gallery records.</strong>" +
      "<p>If you opened this page directly from your computer by double-clicking the HTML file, " +
      "browsers block loading <code>data/pieces.json</code> for security reasons. " +
      "Please preview the site with a local server instead:</p>" +
      "<p><code>python -m http.server 8000</code></p>" +
      "<p>Then visit <code>http://localhost:8000</code> in your browser.</p>" +
      "</div>";
  }

  /* ---------- Card Renderer ---------- */

  function renderPieceCard(piece, mode, options) {
    const opts = options || {};
    const isLead = opts.lead === true;
    const firstImage = (piece.images && piece.images[0]) || { src: "", alt: piece.title };
    const pieceUrl = "piece.html?id=" + encodeURIComponent(piece.id);
    const catLabel = piece.catalogueNumber ? "No. " + piece.catalogueNumber : "";
    const isPanoramic = piece.aspect === "panoramic";

    let footerHtml = "";
    let extHtml = "";

    if (mode === "available" || (mode === "featured" && piece.status === "available")) {
      footerHtml =
        '<div class="piece-card-footer">' +
        "<span>" + escapeHtml(piece.materials) + "</span>" +
        (piece.valuedAt
          ? '<span class="piece-card-value">Valued at ' + escapeHtml(piece.valuedAt) + "</span>"
          : "") +
        "</div>";
    } else if (mode === "on-display" || (mode === "featured" && piece.status === "on-display")) {
      const venue = (piece.location && piece.location.venue) || "Gallery venue";
      const city = (piece.location && piece.location.city) || "";
      const venueUrl = safeHref(piece.location && piece.location.url);
      const mapUrl = buildGoogleMapLinkUrl(piece.location);

      footerHtml =
        '<div class="piece-card-footer">' +
        '<span class="piece-card-venue"><strong>' +
        escapeHtml(venue) +
        "</strong>" +
        (city ? " · " + escapeHtml(city) : "") +
        "</span>" +
        "</div>";

      if (mode === "on-display" && (venueUrl || mapUrl)) {
        extHtml =
          '<div class="piece-card-ext">' +
          (venueUrl
            ? '<a class="text-link" href="' +
              escapeHtml(venueUrl) +
              '" target="_blank" rel="noopener noreferrer">Gallery website' +
              '<span class="visually-hidden"> for ' +
              escapeHtml(venue) +
              " (opens in new tab)</span> &rarr;</a>"
            : "") +
          (mapUrl
            ? '<a class="text-link" href="' +
              escapeHtml(mapUrl) +
              '" target="_blank" rel="noopener noreferrer">Map' +
              '<span class="visually-hidden"> for ' +
              escapeHtml(venue) +
              " (opens in new tab)</span></a>"
            : "") +
          "</div>";
      }
    } else {
      footerHtml =
        '<div class="piece-card-footer">' +
        "<span>" + escapeHtml(piece.materials) + "</span>" +
        (piece.year ? "<span>" + escapeHtml(piece.year) + "</span>" : "<span>Archive</span>") +
        "</div>";
    }

    const kickerLeft =
      mode === "featured"
        ? (piece.status === "on-display" ? "In Galleries" : piece.status === "past" ? "Archive" : "Available") +
          (catLabel ? " · " + catLabel : "")
        : catLabel;

    const audioBadgeHtml = piece.audio
      ? '<span class="audio-badge" aria-label="Includes audio excerpt">&#9834; Audio</span>'
      : "";

    const excerptHtml = isLead
      ? '<p class="piece-card-excerpt">' + escapeHtml(truncateExcerpt(piece.description, 210)) + "</p>"
      : "";

    return (
      '<article class="piece-card' +
      (isLead ? " piece-card-lead" : "") +
      ' reveal">' +
      '<a class="piece-card-link" href="' +
      escapeHtml(pieceUrl) +
      '">' +
      '<div class="piece-card-media' +
      (isPanoramic ? " is-panoramic" : "") +
      '">' +
      (firstImage.thumb
        ? '<picture><source srcset="' +
          escapeHtml(firstImage.thumb) +
          '" type="image/webp"><img src="' +
          escapeHtml(firstImage.src) +
          '" alt="' +
          escapeHtml(firstImage.alt) +
          '" loading="lazy" decoding="async"></picture>'
        : '<img src="' +
          escapeHtml(firstImage.src) +
          '" alt="' +
          escapeHtml(firstImage.alt) +
          '" loading="lazy" decoding="async">') +
      '<span class="piece-card-hint" aria-hidden="true">View work &rarr;</span>' +
      "</div>" +
      '<div class="piece-card-body">' +
      '<div class="piece-card-kicker"><span>' +
      escapeHtml(kickerLeft) +
      "</span>" +
      audioBadgeHtml +
      "</div>" +
      '<h3 class="piece-card-title">' + escapeHtml(piece.title) + "</h3>" +
      '<p class="piece-card-meta">' + formatScoreSubtitle(piece.subtitle || piece.materials) + "</p>" +
      excerptHtml +
      footerHtml +
      "</div>" +
      "</a>" +
      extHtml +
      "</article>"
    );
  }

  /* ---------- Gallery Map Cards (on-display.html) ---------- */

  function renderVenueLocations(pieces) {
    const section = document.getElementById("venue-locations-section");
    const grid = document.getElementById("venue-locations-grid");
    if (!section || !grid) return;

    const mapByKey = new Map();
    pieces
      .filter((p) => p.status === "on-display" && p.location && p.location.venue)
      .forEach((p) => {
        const key = (p.location.venue + "|" + (p.location.address || p.location.city || "")).toLowerCase();
        if (!mapByKey.has(key)) {
          mapByKey.set(key, { location: p.location, pieces: [] });
        }
        mapByKey.get(key).pieces.push(p);
      });

    if (!mapByKey.size) {
      section.hidden = true;
      return;
    }

    section.hidden = false;
    grid.innerHTML = Array.from(mapByKey.values())
      .map((entry) => {
        const loc = entry.location;
        const embedUrl = buildGoogleMapEmbedUrl(loc);
        const mapLink = buildGoogleMapLinkUrl(loc);
        const siteUrl = safeHref(loc.url);
        const pieceListHtml = entry.pieces
          .map(
            (p) =>
              '<li><a href="piece.html?id=' +
              encodeURIComponent(p.id) +
              '">' +
              escapeHtml(p.title) +
              "</a></li>"
          )
          .join("");

        return (
          '<article class="venue-location-card reveal">' +
          '<span class="eyebrow">Gallery Location</span>' +
          "<h3>" + escapeHtml(loc.venue) + "</h3>" +
          '<p class="venue-location-address">' + escapeHtml(loc.address || loc.city || "") + "</p>" +
          (embedUrl
            ? '<div class="map-embed">' +
              '<iframe src="' +
              escapeHtml(embedUrl) +
              '" title="Map showing ' +
              escapeHtml(loc.venue) +
              (loc.city ? " in " + escapeHtml(loc.city) : "") +
              '" loading="lazy" referrerpolicy="no-referrer-when-downgrade" allowfullscreen></iframe>' +
              "</div>"
            : "") +
          '<div class="venue-location-pieces">' +
          "<strong>Currently Exhibited Here</strong>" +
          "<ul>" + pieceListHtml + "</ul>" +
          "</div>" +
          '<div class="venue-location-actions">' +
          (siteUrl
            ? '<a class="btn btn-gold btn-sm" href="' +
              escapeHtml(siteUrl) +
              '" target="_blank" rel="noopener noreferrer">Visit Gallery Website</a>'
            : "") +
          (mapLink
            ? '<a class="btn btn-sm" href="' +
              escapeHtml(mapLink) +
              '" target="_blank" rel="noopener noreferrer">Open in Google Maps</a>'
            : "") +
          "</div>" +
          "</article>"
        );
      })
      .join("");

    initScrollReveal(grid);
  }

  /* ---------- Composer Filter Pills with URL Persistence (available.html) ---------- */

  function initComposerFilters(availablePieces, grid) {
    const bar = document.getElementById("composer-filter-bar");
    const pillsEl = document.getElementById("composer-filters");
    const countEl = document.getElementById("filter-count");
    if (!bar || !pillsEl || !availablePieces.length) return;

    const composers = [];
    const seen = new Set();
    const composerOrder = [
      "maurice ravel",
      "olivier messiaen",
      "frederic chopin",
      "samuel barber",
      "cornelius cardew",
      "chet noll",
    ];
    const normalizeComposer = (name) =>
      String(name || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim();

    availablePieces.forEach((p) => {
      const c = getComposer(p);
      if (c && !seen.has(c)) {
        seen.add(c);
        composers.push(c);
      }
    });

    composers.sort((a, b) => {
      const ia = composerOrder.indexOf(normalizeComposer(a));
      const ib = composerOrder.indexOf(normalizeComposer(b));
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a.localeCompare(b);
    });

    if (composers.length < 2) return;
    bar.hidden = false;

    const options = ["All", ...composers];
    pillsEl.innerHTML = options
      .map(
        (name, idx) =>
          '<button type="button" class="filter-pill" data-composer="' +
          escapeHtml(name) +
          '" aria-pressed="' +
          (idx === 0 ? "true" : "false") +
          '">' +
          escapeHtml(name) +
          "</button>"
      )
      .join("");

    const applyFilter = (selected, syncUrl) => {
      const validSelection = options.includes(selected) ? selected : "All";
      pillsEl.querySelectorAll(".filter-pill").forEach((b) => {
        b.setAttribute("aria-pressed", String(b.getAttribute("data-composer") === validSelection));
      });

      const subset =
        validSelection === "All"
          ? availablePieces
          : availablePieces.filter((p) => getComposer(p) === validSelection);

      grid.innerHTML = subset.map((p) => renderPieceCard(p, "available")).join("");
      grid.querySelectorAll(".reveal").forEach((el) => el.classList.add("is-visible"));

      if (countEl) {
        countEl.textContent =
          validSelection === "All"
            ? subset.length + (subset.length === 1 ? " work" : " works")
            : subset.length + (subset.length === 1 ? " work" : " works") + " · " + validSelection;
      }

      if (syncUrl && window.history && window.history.replaceState) {
        const url = new URL(window.location.href);
        if (validSelection === "All") url.searchParams.delete("composer");
        else url.searchParams.set("composer", validSelection);
        window.history.replaceState(null, "", url.toString());
      }
    };

    const initialComposer = new URLSearchParams(window.location.search).get("composer") || "All";
    applyFilter(initialComposer, false);

    pillsEl.addEventListener("click", (event) => {
      const btn = event.target.closest(".filter-pill");
      if (!btn) return;
      applyFilter(btn.getAttribute("data-composer") || "All", true);
    });
  }

  /* ---------- Page Controllers ---------- */

  async function initHomePage() {
    const homeVideoBox = document.getElementById("home-studio-video");
    const homeVideoSlot = document.getElementById("home-youtube-slot");
    if (homeVideoSlot) {
      const videoUrl = safeHref(SITE_CONFIG.YOUTUBE_VIDEO_URL || SITE_CONFIG.YOUTUBE_URL);
      const videoId = parseYouTubeVideoId(videoUrl);
      if (videoId) {
        renderYouTubePlayer(homeVideoSlot, videoId, "English Harpsichord Building, Chet Noll on YouTube", false);
        const watchLink = homeVideoBox ? homeVideoBox.querySelector("[data-youtube-watch-link]") : null;
        if (watchLink) watchLink.setAttribute("href", "https://www.youtube.com/watch?v=" + encodeURIComponent(videoId));
      } else if (homeVideoBox) {
        homeVideoBox.hidden = true;
      }
    }

    const grid = document.getElementById("featured-grid");
    try {
      const pieces = await loadPieces();

      ["available", "on-display", "past"].forEach((status) => {
        const el = document.querySelector('[data-count-status="' + status + '"]');
        if (el) {
          const n = pieces.filter((p) => p.status === status).length;
          el.textContent = n + (n === 1 ? " work" : " works");
        }
      });

      if (!grid) return;
      const featured = pieces.filter((p) => p.featured === true);
      if (!featured.length) {
        grid.innerHTML = '<p class="lead">Featured works will appear here soon.</p>';
        return;
      }
      grid.innerHTML = featured
        .map((p, idx) => renderPieceCard(p, "featured", { lead: idx === 0 }))
        .join("");
      initScrollReveal(grid);
    } catch (_err) {
      renderLoadError(grid);
    }
  }

  async function initGalleryPage(statusFilter, mode, emptyMessage) {
    const grid = document.getElementById("gallery-grid");
    if (!grid) return;
    try {
      const pieces = await loadPieces();
      const filtered = pieces.filter((p) => p.status === statusFilter);
      if (!filtered.length) {
        grid.innerHTML = '<p class="lead">' + escapeHtml(emptyMessage) + "</p>";
      } else {
        grid.innerHTML = filtered.map((p) => renderPieceCard(p, mode)).join("");
        initScrollReveal(grid);
        if (statusFilter === "available") {
          initComposerFilters(filtered, grid);
        }
      }
      if (statusFilter === "on-display") {
        renderVenueLocations(pieces);
      }
    } catch (_err) {
      renderLoadError(grid);
    }
  }

  function setupSinglePlayback() {
    document.addEventListener(
      "play",
      (event) => {
        if (event.target.tagName !== "AUDIO") return;
        document.querySelectorAll("audio").forEach((audio) => {
          if (audio !== event.target && !audio.paused) audio.pause();
        });
      },
      true
    );
  }

  function initCustomAudioPlayer(container, piece) {
    if (!container) return;
    const audioSrc = piece.audio;
    const pieceTitle = piece.title;
    const fullSongUrl = safeHref(piece.youtubeUrl);
    const youtubeLinkHtml = fullSongUrl
      ? '<div class="audio-youtube-row">' +
        '<a class="audio-youtube-link" href="' +
        escapeHtml(fullSongUrl) +
        '" target="_blank" rel="noopener noreferrer">' +
        '<span>Listen to the full performance on YouTube</span>' +
        '<span class="audio-youtube-arrow" aria-hidden="true">&#8599;</span>' +
        '<span class="visually-hidden"> (opens in new tab)</span>' +
        "</a>" +
        "</div>"
      : "";

    if (!audioSrc) {
      const isTreatise = piece.id === "treatise-48" || piece.id === "treatise-68";
      const emptyCopy = isTreatise
        ? "Cornelius Cardew's Treatise is an open graphic score with no single fixed realization. Follow the welded steel contours left to right and imagine your own musical interpretation."
        : "Audio recording coming soon.";
      container.innerHTML =
        '<div class="audio-module-header"><span class="audio-module-label">Musical Excerpt</span></div>' +
        '<p class="audio-unavailable">' + escapeHtml(emptyCopy) + "</p>" +
        youtubeLinkHtml;
      return;
    }

    container.innerHTML =
      '<div class="audio-module-header">' +
      '<span class="audio-module-label">Listen to the Score</span>' +
      (piece.audioCredit
        ? '<span class="audio-credit">' + escapeHtml(piece.audioCredit) + "</span>"
        : "") +
      "</div>" +
      '<audio preload="metadata" src="' +
      escapeHtml(audioSrc) +
      '"></audio>' +
      '<div class="audio-controls">' +
      '<button type="button" class="audio-play-btn" aria-label="Play excerpt of ' +
      escapeHtml(pieceTitle) +
      '">' +
      '<svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">' +
      '<polygon points="3,1 12,7 3,13" fill="currentColor"></polygon>' +
      "</svg>" +
      "</button>" +
      '<input type="range" class="audio-seek" min="0" max="100" value="0" step="0.1" aria-label="Seek audio position" aria-valuetext="0:00 of 0:00">' +
      '<span class="audio-time" aria-live="off">0:00 / 0:00</span>' +
      "</div>" +
      '<p class="audio-gallery-cue">Viewing this sculpture in a gallery? Please use headphones or low volume.</p>' +
      youtubeLinkHtml;

    const audio = container.querySelector("audio");
    const btn = container.querySelector(".audio-play-btn");
    const seek = container.querySelector(".audio-seek");
    const timeEl = container.querySelector(".audio-time");

    let isScrubbing = false;

    const playIcon =
      '<svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">' +
      '<polygon points="3,1 12,7 3,13" fill="currentColor"></polygon></svg>';
    const pauseIcon =
      '<svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">' +
      '<rect x="2.5" y="1.5" width="3.5" height="11" fill="currentColor"></rect>' +
      '<rect x="8" y="1.5" width="3.5" height="11" fill="currentColor"></rect></svg>';

    function setSeekVisual(pct, cur, dur) {
      const clamped = Math.min(100, Math.max(0, pct));
      seek.value = String(clamped);
      seek.style.setProperty("--seek-pct", clamped.toFixed(1) + "%");
      seek.setAttribute("aria-valuetext", formatTime(cur) + " of " + formatTime(dur));
      timeEl.textContent = formatTime(cur) + " / " + formatTime(dur);
    }

    function updateTime() {
      if (isScrubbing) return;
      const dur = isFinite(audio.duration) ? audio.duration : 0;
      const cur = audio.currentTime || 0;
      const pct = dur > 0 ? (cur / dur) * 100 : 0;
      setSeekVisual(pct, cur, dur);
    }

    btn.addEventListener("click", () => {
      if (audio.paused) audio.play().catch(() => {});
      else audio.pause();
    });

    audio.addEventListener("play", () => {
      btn.innerHTML = pauseIcon;
      btn.setAttribute("aria-label", "Pause excerpt of " + pieceTitle);
    });

    audio.addEventListener("pause", () => {
      btn.innerHTML = playIcon;
      btn.setAttribute("aria-label", "Play excerpt of " + pieceTitle);
    });

    audio.addEventListener("ended", () => {
      btn.innerHTML = playIcon;
      btn.setAttribute("aria-label", "Play excerpt of " + pieceTitle);
      audio.currentTime = 0;
      updateTime();
    });

    audio.addEventListener("loadedmetadata", updateTime);
    audio.addEventListener("timeupdate", updateTime);

    audio.addEventListener("error", () => {
      container.innerHTML =
        '<div class="audio-module-header"><span class="audio-module-label">Musical Excerpt</span></div>' +
        '<p class="audio-unavailable">Audio recording is currently unavailable.</p>';
    });

    seek.addEventListener("pointerdown", () => {
      isScrubbing = true;
    });
    seek.addEventListener("pointerup", () => {
      isScrubbing = false;
    });
    seek.addEventListener("change", () => {
      isScrubbing = false;
    });
    seek.addEventListener("input", () => {
      const dur = isFinite(audio.duration) ? audio.duration : 0;
      const pct = parseFloat(seek.value) || 0;
      const targetTime = dur > 0 ? (pct / 100) * dur : 0;
      if (dur > 0) audio.currentTime = targetTime;
      setSeekVisual(pct, targetTime, dur);
    });
  }

  function initLightbox(dialog, images, defaultTitle) {
    if (!dialog || !images.length) return { openAt: () => {} };

    const imgEl = dialog.querySelector("#lightbox-image");
    const captionEl = dialog.querySelector("#lightbox-caption");
    const counterEl = dialog.querySelector("#lightbox-counter");
    const titleEl = dialog.querySelector("#lightbox-title");
    const prevBtn = dialog.querySelector("#lightbox-prev");
    const nextBtn = dialog.querySelector("#lightbox-next");
    const closeBtn = dialog.querySelector("#lightbox-close");
    const stageEl = dialog.querySelector(".lightbox-stage");

    let currentIndex = 0;

    function render(idx) {
      currentIndex = (idx + images.length) % images.length;
      const item = images[currentIndex];
      imgEl.src = item.src;
      imgEl.alt = item.alt || defaultTitle;
      captionEl.textContent = item.alt || "";
      counterEl.textContent = currentIndex + 1 + " / " + images.length;
      if (titleEl) {
        titleEl.textContent = item.title || defaultTitle;
      }
      const single = images.length < 2;
      prevBtn.hidden = single;
      nextBtn.hidden = single;
    }

    prevBtn.addEventListener("click", () => render(currentIndex - 1));
    nextBtn.addEventListener("click", () => render(currentIndex + 1));
    closeBtn.addEventListener("click", () => dialog.close());

    dialog.addEventListener("keydown", (event) => {
      if (images.length < 2) return;
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        render(currentIndex - 1);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        render(currentIndex + 1);
      }
    });

    // Touch-swipe navigation inside lightbox stage
    if (stageEl && images.length > 1) {
      let touchStartX = 0;
      let touchStartY = 0;
      stageEl.addEventListener(
        "touchstart",
        (e) => {
          if (e.touches.length !== 1) return;
          touchStartX = e.touches[0].clientX;
          touchStartY = e.touches[0].clientY;
        },
        { passive: true }
      );
      stageEl.addEventListener(
        "touchend",
        (e) => {
          if (!e.changedTouches.length) return;
          const dx = e.changedTouches[0].clientX - touchStartX;
          const dy = e.changedTouches[0].clientY - touchStartY;
          if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) {
            if (dx < 0) render(currentIndex + 1);
            else render(currentIndex - 1);
          }
        },
        { passive: true }
      );
    }

    dialog.addEventListener("close", () => {
      dialog.returnValue = "";
    });

    if (!("closedBy" in HTMLDialogElement.prototype)) {
      const outside = (e) => {
        const r = dialog.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      let pressedOutside = false;
      dialog.addEventListener("pointerdown", (e) => {
        pressedOutside = outside(e);
      });
      dialog.addEventListener("pointerup", (e) => {
        if (pressedOutside && outside(e)) dialog.close();
      });
    }

    return {
      openAt(idx) {
        render(idx);
        dialog.showModal();
      },
    };
  }

  function renderPieceQrModule(piece, studioMode) {
    // Public visitors do not see internal placeholder warnings or hidden qr.html links.
    // Open piece.html?id=...&studio=1 to preview the placard QR card directly on a piece page.
    if (!studioMode || piece.status === "past" || !window.QRCodeSVG) return "";

    const baseUrl = String(SITE_CONFIG.SITE_BASE_URL || "").trim().replace(/\/+$/, "");
    const qrUrl = baseUrl + "/piece.html?id=" + encodeURIComponent(piece.id);
    const unsafe = isUnsafeBaseUrl(baseUrl);
    const svg = window.QRCodeSVG.renderSVG(qrUrl, {
      size: 108,
      quietZone: 3,
      label: "QR code linking to " + piece.title,
    });

    const badgeText = unsafe
      ? "Placeholder QR · Pending Domain"
      : "Gallery Placard QR";
    const noteText = unsafe
      ? "Studio preview tied to SITE_BASE_URL in js/main.js. Do not print until the custom domain is live."
      : "Scan on a gallery placard to open this piece's photos, notes, and musical excerpt.";

    return (
      '<aside class="piece-qr-card" aria-label="Gallery placard QR code">' +
      '<div class="piece-qr-frame">' + svg + "</div>" +
      "<div>" +
      '<span class="piece-qr-badge' +
      (unsafe ? " piece-qr-badge-warn" : "") +
      '">' +
      escapeHtml(badgeText) +
      "</span>" +
      '<p class="piece-qr-title">' + escapeHtml(piece.title) + "</p>" +
      '<p class="piece-qr-note">' + escapeHtml(noteText) + "</p>" +
      '<p class="piece-qr-url">' + escapeHtml(qrUrl) + "</p>" +
      '<a class="text-link" href="qr.html">Printable QR sheet &rarr;</a>' +
      "</div>" +
      "</aside>"
    );
  }

  function setMetaContent(selector, value) {
    if (!value) return;
    const el = document.querySelector(selector);
    if (el) el.setAttribute("content", value);
  }

  function updatePieceSeo(piece) {
    const composer = getComposer(piece);
    const firstImg = piece.images && piece.images[0];
    const pageTitle =
      piece.title +
      (composer ? " (" + composer + ")" : "") +
      " | Welded Steel Wall Sculpture | Music in Metal";
    const metaDesc = truncateExcerpt(
      piece.title +
        (composer ? " by " + composer : "") +
        ": handcrafted oxyacetylene-welded mild steel sheet music wall sculpture by Chet Noll. " +
        (piece.dimensions ? piece.dimensions + ". " : "") +
        (piece.description || ""),
      158
    );

    document.title = pageTitle;
    setMetaContent('meta[name="description"]', metaDesc);
    setMetaContent('meta[property="og:title"]', pageTitle);
    setMetaContent('meta[property="og:description"]', metaDesc);
    setMetaContent('meta[name="twitter:title"]', pageTitle);
    setMetaContent('meta[name="twitter:description"]', metaDesc);
    if (firstImg && firstImg.src) {
      setMetaContent('meta[property="og:image"]', firstImg.src);
      setMetaContent('meta[name="twitter:image"]', firstImg.src);
    }

    const ld = {
      "@context": "https://schema.org",
      "@type": "VisualArtwork",
      name: piece.title,
      artMedium: piece.materials || "Oxyacetylene-welded mild steel",
      artform: "Three-dimensional welded steel sheet music wall sculpture",
      description: truncateExcerpt(piece.description, 260),
      creator: {
        "@type": "Person",
        name: "Chet Noll",
        jobTitle: "Welded Steel Sculptor and Pianist",
      },
    };
    if (piece.year) ld.dateCreated = piece.year;
    if (firstImg && firstImg.src) ld.image = firstImg.src;
    if (composer) {
      ld.about = {
        "@type": "MusicComposition",
        name: piece.subtitle || piece.title,
        composer: {
          "@type": "Person",
          name: composer,
        },
      };
    }
    if (piece.audio) {
      ld.audio = {
        "@type": "AudioObject",
        name: piece.title + " musical excerpt",
        contentUrl: piece.audio,
        encodingFormat: "audio/mp4",
      };
    }
    if (piece.status === "on-display" && piece.location && piece.location.venue) {
      ld.contentLocation = {
        "@type": "ArtGallery",
        name: piece.location.venue,
        address: piece.location.address || piece.location.city || "",
        url: piece.location.url || undefined,
      };
    }

    const script = document.createElement("script");
    script.type = "application/ld+json";
    script.textContent = JSON.stringify(ld);
    document.head.appendChild(script);
  }

  function renderPiecePager(pieces, current) {
    const pager = document.getElementById("piece-pager");
    if (!pager) return;

    const group = pieces.filter((p) => p.status === current.status);
    if (group.length < 2) {
      pager.hidden = true;
      return;
    }

    const idx = group.findIndex((p) => p.id === current.id);
    const prev = group[(idx - 1 + group.length) % group.length];
    const next = group[(idx + 1) % group.length];

    const backHref =
      current.status === "on-display"
        ? "on-display.html"
        : current.status === "past"
        ? "past.html"
        : "available.html";
    const backLabel =
      current.status === "on-display"
        ? "All In Galleries"
        : current.status === "past"
        ? "All Past Work"
        : "All Available";

    pager.hidden = false;
    pager.innerHTML =
      '<div class="container piece-pager-grid">' +
      '<a class="piece-pager-link" href="piece.html?id=' + encodeURIComponent(prev.id) + '">' +
      '<span class="piece-pager-dir">&larr; Previous</span>' +
      '<span class="piece-pager-name">' + escapeHtml(prev.title) + "</span>" +
      "</a>" +
      '<div class="piece-pager-center">' +
      '<a class="btn btn-sm" href="' + backHref + '">' + escapeHtml(backLabel) + "</a>" +
      "</div>" +
      '<a class="piece-pager-link piece-pager-link-next" href="piece.html?id=' + encodeURIComponent(next.id) + '">' +
      '<span class="piece-pager-dir">Next &rarr;</span>' +
      '<span class="piece-pager-name">' + escapeHtml(next.title) + "</span>" +
      "</a>" +
      "</div>";
  }

  async function initPiecePage() {
    const root = document.getElementById("piece-root");
    const crumbBack = document.getElementById("crumb-back");
    const crumbTitle = document.getElementById("crumb-title");
    const lightboxDialog = document.getElementById("lightbox");
    if (!root) return;

    setupSinglePlayback();

    const params = new URLSearchParams(window.location.search);
    const id = params.get("id");
    const studioMode = params.get("studio") === "1" || params.get("qr") === "1";

    if (!id) {
      root.innerHTML =
        '<div class="notice-box">' +
        "<strong>No piece selected.</strong>" +
        '<p>Browse the gallery to explore Chet Noll\'s welded steel musical scores.</p>' +
        '<p><a class="btn btn-gold" href="available.html">View Available Works</a></p>' +
        "</div>";
      return;
    }

    try {
      const pieces = await loadPieces();
      const piece = pieces.find((p) => p.id === id);

      if (!piece) {
        document.title = "Piece Not Found | Music in Metal";
        root.innerHTML =
          '<div class="notice-box">' +
          "<strong>Piece not found.</strong>" +
          "<p>We could not find a work matching that identifier. It may have been updated or renamed.</p>" +
          '<p><a class="btn btn-gold" href="available.html">View Available Works</a></p>' +
          "</div>";
        return;
      }

      updatePieceSeo(piece);

      if (crumbTitle) crumbTitle.textContent = piece.title;
      if (crumbBack) {
        if (piece.status === "on-display") {
          crumbBack.href = "on-display.html";
          crumbBack.textContent = "In Galleries";
        } else if (piece.status === "past") {
          crumbBack.href = "past.html";
          crumbBack.textContent = "Past Work";
        } else {
          crumbBack.href = "available.html";
          crumbBack.textContent = "Available";
        }
      }

      const images = piece.images && piece.images.length ? piece.images : [];
      const firstImg = images[0] || { src: "", alt: piece.title };

      const specs = [];
      if (piece.materials) specs.push(["Materials", piece.materials]);
      if (piece.dimensions) specs.push(["Dimensions", piece.dimensions]);
      if (piece.year) specs.push(["Year", piece.year]);
      if (piece.catalogueNumber) specs.push(["Catalogue No.", piece.catalogueNumber]);

      const specsHtml = specs
        .map(
          ([label, val]) =>
            "<div><dt>" + escapeHtml(label) + "</dt><dd>" + escapeHtml(val) + "</dd></div>"
        )
        .join("");

      const descHtml = String(piece.description || "")
        .split(/\n\s*\n/)
        .map((para) => para.trim())
        .filter(Boolean)
        .map((para) => "<p>" + escapeHtml(para) + "</p>")
        .join("");

      let statusHtml = "";
      if (piece.status === "available") {
        const subject = "Inquiry: " + piece.title;
        const formattedTitle = piece.title.includes('"')
          ? piece.title
          : '"' + piece.title + '"';
        const body =
          "Hello Chet,\n\n" +
          "I am writing to inquire about acquiring " +
          formattedTitle +
          (piece.catalogueNumber ? " (Catalogue No. " + piece.catalogueNumber + ")" : "") +
          ".\n\n" +
          "[Please share any questions, preferred viewing arrangements, or shipping details here.]\n\n" +
          "Thank you,\n[Your name]";

        statusHtml =
          '<div class="status-panel">' +
          '<span class="eyebrow">Available for Acquisition</span>' +
          (piece.valuedAt
            ? '<p class="status-valuation">Valued at ' + escapeHtml(piece.valuedAt) + "</p>"
            : "") +
          '<a class="btn btn-primary" href="' +
          escapeHtml(buildMailto(subject, body)) +
          '">Inquire about acquiring this piece</a>' +
          '<p class="status-panel-note">Opens your email client with a pre-filled message addressed to ' +
          escapeHtml(SITE_CONFIG.INQUIRY_EMAIL) +
          ".</p>" +
          renderCopyEmailControl() +
          '<div class="status-bridge-link">' +
          '<a class="text-link" href="available.html#collecting-guide">Lighting, hanging &amp; shipping guide &rarr;</a>' +
          "</div>" +
          "</div>";
      } else if (piece.status === "on-display") {
        const loc = piece.location || {};
        const venue = loc.venue || "Venue details forthcoming";
        const addressLine = loc.address || loc.city || "";
        const venueUrl = safeHref(loc.url);
        const embedUrl = buildGoogleMapEmbedUrl(loc);
        const mapLink = buildGoogleMapLinkUrl(loc);
        const remoteSubject = "Inquiry: " + piece.title + " (On Display)";
        const remoteBody =
          "Hello Chet,\n\n" +
          "I saw " +
          piece.title +
          " listed on display at " +
          venue +
          " and am writing from outside the region to inquire about it.\n\n" +
          "Thank you,\n[Your name]";

        statusHtml =
          '<div class="status-panel status-panel-gold">' +
          '<span class="eyebrow">Currently on Display</span>' +
          '<p class="venue-name">' + escapeHtml(venue) + "</p>" +
          (addressLine ? '<p class="venue-city">' + escapeHtml(addressLine) + "</p>" : "") +
          (embedUrl
            ? '<div class="map-embed">' +
              '<iframe src="' +
              escapeHtml(embedUrl) +
              '" title="Map showing ' +
              escapeHtml(venue) +
              (loc.city ? " in " + escapeHtml(loc.city) : "") +
              '" loading="lazy" referrerpolicy="no-referrer-when-downgrade" allowfullscreen></iframe>' +
              "</div>"
            : "") +
          '<div class="status-panel-actions">' +
          (venueUrl
            ? '<a class="btn btn-gold" href="' +
              escapeHtml(venueUrl) +
              '" target="_blank" rel="noopener noreferrer">Visit gallery website' +
              '<span class="visually-hidden"> (opens in new tab)</span></a>'
            : "") +
          (mapLink
            ? '<a class="btn btn-sm" href="' +
              escapeHtml(mapLink) +
              '" target="_blank" rel="noopener noreferrer">Open in Google Maps' +
              '<span class="visually-hidden"> (opens in new tab)</span></a>'
            : "") +
          "</div>" +
          '<p class="status-panel-note">In-person inquiries for exhibited works are handled through the gallery.</p>' +
          '<div class="status-bridge-link">' +
          '<a class="text-link" href="' +
          escapeHtml(buildMailto(remoteSubject, remoteBody)) +
          '">Visiting from outside the region? Inquire with the artist &rarr;</a>' +
          renderCopyEmailControl() +
          "</div>" +
          "</div>";
      } else {
        statusHtml =
          '<div class="status-panel status-panel-archive">' +
          '<span class="eyebrow">Past Work · Archive</span>' +
          "<p>This sculpture is part of Chet Noll's archived body of work" +
          (piece.year ? " (" + escapeHtml(piece.year) + ")" : "") +
          ".</p>" +
          '<div class="status-bridge-link">' +
          '<a class="text-link" href="commissions.html">Drawn to this score? Inquire about commissioning a bespoke passage &rarr;</a>' +
          "</div>" +
          "</div>";
      }

      const thumbsHtml =
        images.length > 1
          ? '<div class="piece-thumbnails-wrap">' +
            '<p class="piece-thumbnails-label"><span>Gallery Views</span><span>' +
            images.length +
            " views</span></p>" +
            '<ul class="piece-thumbnails" aria-label="Additional views">' +
            images
              .map(
                (img, idx) =>
                  '<li><button type="button" class="piece-thumb" data-thumb-idx="' +
                  idx +
                  '" aria-label="View photograph ' +
                  (idx + 1) +
                  " of " +
                  images.length +
                  '"' +
                  (idx === 0 ? ' aria-current="true"' : "") +
                  ">" +
                  (img.thumb
                    ? '<picture><source srcset="' +
                      escapeHtml(img.thumb) +
                      '" type="image/webp"><img src="' +
                      escapeHtml(img.src) +
                      '" alt="" loading="lazy" decoding="async"></picture>'
                    : '<img src="' +
                      escapeHtml(img.src) +
                      '" alt="" loading="lazy" decoding="async">') +
                  "</button></li>"
              )
              .join("") +
            "</ul></div>"
          : "";

      const qrHtml = renderPieceQrModule(piece, studioMode);

      root.innerHTML =
        '<div class="piece-detail-grid">' +
        '<div class="piece-gallery">' +
        '<button type="button" class="piece-gallery-main" id="gallery-main-btn" aria-label="Enlarge photograph of ' +
        escapeHtml(piece.title) +
        '">' +
        '<img id="gallery-main-img" src="' +
        escapeHtml(firstImg.src) +
        '" alt="' +
        escapeHtml(firstImg.alt) +
        '" fetchpriority="high">' +
        '<span class="piece-zoom-hint"><span>Click image to enlarge</span><span>' +
        (images.length > 1 ? images.length + " photographs" : "1 photograph") +
        "</span></span>" +
        "</button>" +
        thumbsHtml +
        "</div>" +
        '<div class="piece-info">' +
        '<span class="eyebrow">' +
        (piece.status === "on-display"
          ? "In Galleries"
          : piece.status === "past"
          ? "Archive"
          : "Available Work") +
        "</span>" +
        "<h1>" + escapeHtml(piece.title) + "</h1>" +
        (piece.subtitle
          ? '<p class="piece-subtitle">' + formatScoreSubtitle(piece.subtitle) + "</p>"
          : "") +
        '<dl class="piece-specs">' + specsHtml + "</dl>" +
        '<div class="audio-module" id="piece-audio"></div>' +
        '<div class="piece-description">' + descHtml + "</div>" +
        statusHtml +
        qrHtml +
        "</div>" +
        "</div>";

      bindCopyEmailButtons(root);

      const lightbox = initLightbox(lightboxDialog, images, piece.title);
      const mainBtn = document.getElementById("gallery-main-btn");
      const mainImg = document.getElementById("gallery-main-img");
      let activeIdx = 0;

      if (mainBtn && images.length) {
        mainBtn.addEventListener("click", () => lightbox.openAt(activeIdx));
      }

      const thumbBtns = root.querySelectorAll(".piece-thumb");
      thumbBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
          const idx = parseInt(btn.getAttribute("data-thumb-idx"), 10);
          if (isNaN(idx) || !images[idx]) return;
          activeIdx = idx;
          mainImg.src = images[idx].src;
          mainImg.alt = images[idx].alt;
          thumbBtns.forEach((b) => b.removeAttribute("aria-current"));
          btn.setAttribute("aria-current", "true");
        });
      });

      initCustomAudioPlayer(document.getElementById("piece-audio"), piece);
      renderPiecePager(pieces, piece);
    } catch (_err) {
      renderLoadError(root);
    }
  }

  function initCommissionsPage() {
    const btn = document.getElementById("commission-inquire-btn");
    if (!btn) return;
    const body =
      "Hello Chet,\n\n" +
      "I would like to inquire about commissioning a Music in Metal sculpture.\n\n" +
      "Composer & piece title: \n" +
      "Favorite measures or passage: \n" +
      "Approximate desired width or wall space: \n" +
      "Wall-hung or freestanding wood base: \n" +
      "Target timeline (if any): \n\n" +
      "Thank you,\n[Your name]";
    btn.setAttribute("href", buildMailto("Commission request", body));
  }

  function renderYouTubePlayer(slotEl, videoId, title, autoplay) {
    if (!slotEl || !videoId) return;
    const safeTitle = title || "Music in Metal video on YouTube";
    const watchUrl = "https://www.youtube.com/watch?v=" + encodeURIComponent(videoId);

    // YouTube blocks inline iframe playback (Error 153) when opened directly via file://
    // because no HTTP Referer header exists. Render a clean click-to-watch poster card instead.
    if (window.location.protocol === "file:") {
      const thumbUrl = "https://i.ytimg.com/vi/" + encodeURIComponent(videoId) + "/hqdefault.jpg";
      slotEl.innerHTML =
        '<a class="video-embed-wrap video-local-fallback" href="' +
        escapeHtml(watchUrl) +
        '" target="_blank" rel="noopener noreferrer">' +
        '<img src="' +
        escapeHtml(thumbUrl) +
        '" alt="' +
        escapeHtml(safeTitle) +
        '" loading="lazy" decoding="async">' +
        '<span class="video-local-overlay">' +
        '<span class="video-local-play" aria-hidden="true">&#9654;</span>' +
        '<span class="video-local-label">Watch on YouTube</span>' +
        '<span class="video-local-hint">Inline playback works over http://localhost or GitHub Pages</span>' +
        "</span>" +
        "</a>";
      return;
    }

    const embedSrc =
      "https://www.youtube-nocookie.com/embed/" +
      encodeURIComponent(videoId) +
      (autoplay ? "?autoplay=1&rel=0" : "?rel=0");

    slotEl.innerHTML =
      '<div class="video-embed-wrap">' +
      '<iframe width="560" height="315" src="' +
      escapeHtml(embedSrc) +
      '" title="' +
      escapeHtml(safeTitle) +
      '" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" ' +
      'allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" ' +
      "allowfullscreen></iframe>" +
      "</div>";
  }

  function initPhotoLightbox(dialogId, defaultTitle) {
    const dialog = document.getElementById(dialogId) || document.querySelector("dialog.lightbox");
    const triggers = Array.from(document.querySelectorAll(".process-trigger"));
    if (!dialog || !triggers.length) return;

    const items = triggers.map((btn) => {
      const group = btn.getAttribute("data-lightbox-group") || "process";
      return {
        src: btn.getAttribute("data-lightbox-src") || "",
        alt: btn.getAttribute("data-lightbox-caption") || "",
        title: group === "exhibitions" ? "Exhibitions & Performances" : defaultTitle,
      };
    });

    const lightbox = initLightbox(dialog, items, defaultTitle);
    triggers.forEach((btn, idx) => {
      btn.addEventListener("click", () => lightbox.openAt(idx));
    });
  }

  function initAboutPage() {
    initPhotoLightbox("about-lightbox", "Exhibitions & Performances");

    // Wire curatorial / exhibition inquiry button on About page
    const curatorialBtn = document.getElementById("curatorial-inquire-btn");
    if (curatorialBtn) {
      const body =
        "Hello Chet,\n\n" +
        "I am writing regarding an exhibition, concert hall showcase, or lecture-recital opportunity for Music in Metal.\n\n" +
        "Organization / Venue: \n" +
        "Proposed dates or season: \n\n" +
        "Thank you,\n[Your name]";
      curatorialBtn.setAttribute("href", buildMailto("Exhibition or Recital Inquiry", body));
    }
  }

  function initStudioPage() {
    initPhotoLightbox("studio-lightbox", "In the Studio");

    const section = document.getElementById("video") || document.getElementById("youtube-section");
    if (!section) return;

    const channelUrl = safeHref(SITE_CONFIG.YOUTUBE_CHANNEL_URL || SITE_CONFIG.YOUTUBE_URL);
    const videoUrl = safeHref(SITE_CONFIG.YOUTUBE_VIDEO_URL || SITE_CONFIG.YOUTUBE_URL);
    const defaultVideoId = parseYouTubeVideoId(videoUrl);

    if (!channelUrl && !defaultVideoId) {
      section.hidden = true;
      return;
    }

    section.hidden = false;
    const link = document.getElementById("youtube-channel-link");
    if (link) {
      if (channelUrl || videoUrl) {
        link.setAttribute("href", channelUrl || videoUrl);
        link.hidden = false;
      } else {
        link.hidden = true;
      }
    }

    const embedSlot = document.getElementById("youtube-embed-slot");
    const nowPlayingEl = document.getElementById("studio-video-now-playing");
    const directLinkEl = document.getElementById("studio-video-direct-link");
    const playlistBtns = Array.from(section.querySelectorAll(".video-playlist-btn"));

    function selectVideo(videoId, videoTitle, autoplay) {
      if (!videoId) return;
      renderYouTubePlayer(embedSlot, videoId, videoTitle || "Music in Metal video on YouTube", autoplay);
      if (nowPlayingEl && videoTitle) {
        nowPlayingEl.textContent = "Featured: " + videoTitle;
      }
      if (directLinkEl) {
        directLinkEl.setAttribute("href", "https://www.youtube.com/watch?v=" + encodeURIComponent(videoId));
      }
      playlistBtns.forEach((btn) => {
        const isCurrent = btn.getAttribute("data-video-id") === videoId;
        btn.classList.toggle("is-active", isCurrent);
        btn.setAttribute("aria-pressed", isCurrent ? "true" : "false");
      });
    }

    const initialBtn =
      playlistBtns.find((b) => b.getAttribute("data-video-id") === defaultVideoId) ||
      playlistBtns[0];
    const initialId = defaultVideoId || (initialBtn ? initialBtn.getAttribute("data-video-id") : null);
    const initialTitle = initialBtn
      ? initialBtn.getAttribute("data-video-title")
      : "Music in Metal video on YouTube";

    if (initialId) {
      selectVideo(initialId, initialTitle, false);
    }

    playlistBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const vid = btn.getAttribute("data-video-id");
        const vTitle = btn.getAttribute("data-video-title") || "";
        selectVideo(vid, vTitle, true);
      });
    });
  }

  async function initQrPage() {
    const grid = document.getElementById("qr-grid");
    const warning = document.getElementById("qr-warning");
    const baseDisplay = document.getElementById("qr-base-url");
    const printBtn = document.getElementById("qr-print-btn");

    if (printBtn) {
      printBtn.addEventListener("click", () => window.print());
    }

    const baseUrl = String(SITE_CONFIG.SITE_BASE_URL || "").trim().replace(/\/+$/, "");
    if (baseDisplay) baseDisplay.textContent = baseUrl || "(not configured)";
    if (warning) warning.hidden = !isUnsafeBaseUrl(baseUrl);

    if (!grid) return;
    if (!window.QRCodeSVG) {
      grid.innerHTML = '<p class="lead">QR generator script failed to load.</p>';
      return;
    }

    try {
      const pieces = await loadPieces();
      const printable = pieces.filter(
        (p) => p.status === "available" || p.status === "on-display"
      );

      if (!printable.length) {
        grid.innerHTML = "<p>No available or on-display pieces found.</p>";
        return;
      }

      grid.innerHTML = printable
        .map((piece) => {
          const url = baseUrl + "/piece.html?id=" + encodeURIComponent(piece.id);
          const svg = window.QRCodeSVG.renderSVG(url, {
            size: 180,
            quietZone: 4,
            label: "QR code linking to " + piece.title,
          });
          const statusLabel =
            piece.status === "on-display" ? "In Galleries" : "Available";
          return (
            '<article class="qr-card">' +
            svg +
            '<h2 class="qr-card-title">' + escapeHtml(piece.title) + "</h2>" +
            '<p class="qr-card-status">' +
            escapeHtml(statusLabel) +
            (piece.catalogueNumber ? " · No. " + escapeHtml(piece.catalogueNumber) : "") +
            "</p>" +
            '<p class="qr-card-url">' + escapeHtml(url) + "</p>" +
            "</article>"
          );
        })
        .join("");
    } catch (_err) {
      renderLoadError(grid);
    }
  }

  /* ---------- Bootstrap ---------- */

  document.addEventListener("DOMContentLoaded", () => {
    initSharedChrome();
    initScrollReveal(document);

    const page = document.body.dataset.page || "";
    switch (page) {
      case "home":
        initHomePage();
        break;
      case "available":
        initGalleryPage(
          "available",
          "available",
          "There are currently no available works listed. Please check back soon or inquire about a commission."
        );
        break;
      case "on-display":
        initGalleryPage(
          "on-display",
          "on-display",
          "No works are currently listed on public display."
        );
        break;
      case "past":
        initGalleryPage("past", "past", "No archived works are listed yet.");
        break;
      case "piece":
        initPiecePage();
        break;
      case "commissions":
        initCommissionsPage();
        break;
      case "studio":
        initStudioPage();
        break;
      case "about":
        initAboutPage();
        break;
      case "qr":
        initQrPage();
        break;
      default:
        break;
    }
  });
})();
