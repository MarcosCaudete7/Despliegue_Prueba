/* ==========================================================================
   LA FORJA DEL LÚPULO — Motor Interactivo Vanilla JS
   - Tabla de Cata Global (Flight 4 cervezas) persistente en localStorage
   - Simulador Físico de Tiraje de Caña en HTML5 Canvas (index.html)
   - Laboratorio de Recetas BrewLab con cálculo SRM/IBU/ABV + Radar (instalaciones.html)
   - Explorador de Catálogo + Comparador VS Radar Dual + Modal Cata (catalogo.html)
   - Sommelier de Maridaje + Cuenta Atrás + RSVP Eventos (efemerides.html)
   - Mapa SVG Interactivo del Taproom + Generador de Pase Digital (visitas.html)
   ========================================================================== */

(function () {
  "use strict";

  const DATA = window.BREWERY_DATA || { beers: [], yeasts: {}, events: [], tables: [] };

  const STORAGE_KEYS = {
    FLIGHT: "forja_flight_v1",
    RATINGS: "forja_ratings_v1",
    RECIPES: "forja_recipes_v1",
    RSVPS: "forja_rsvps_v1",
    BOOKING: "forja_last_booking_v1"
  };

  /* ------------------------------------------------------------------------
     Utilidades de Almacenamiento Local y Notificaciones Toast
     ------------------------------------------------------------------------ */
  function readJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function writeJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (_) {
      /* Ignorar modo privado sin cuota */
    }
  }

  function getBeerById(id) {
    return DATA.beers.find((b) => b.id === id) || null;
  }

  let toastWrap = null;
  function showToast(message) {
    if (!toastWrap) {
      toastWrap = document.createElement("div");
      toastWrap.className = "toast-container";
      toastWrap.setAttribute("aria-live", "polite");
      document.body.appendChild(toastWrap);
    }
    const item = document.createElement("div");
    item.className = "toast";
    item.textContent = message;
    toastWrap.appendChild(item);
    setTimeout(() => {
      item.style.opacity = "0";
      item.style.transform = "translateY(8px)";
      item.style.transition = "all 220ms ease";
      setTimeout(() => item.remove(), 240);
    }, 2900);
  }

  /* ------------------------------------------------------------------------
     Generador Vectorial de Gráficos Radar Sensoriales (1 o 2 Cervezas)
     ------------------------------------------------------------------------ */
  const RADAR_AXES = [
    { key: "amargor", label: "Amargor" },
    { key: "lupulo", label: "Lúpulo" },
    { key: "frescura", label: "Frescura" },
    { key: "cuerpo", label: "Cuerpo" },
    { key: "malta", label: "Malta" }
  ];

  function buildRadarSVG(datasets, size = 250) {
    const cx = size / 2;
    const cy = size / 2;
    const maxR = size * 0.34;
    const levels = [0.25, 0.5, 0.75, 1];

    function polarToXY(index, ratio) {
      const angle = (Math.PI * 2 * index) / RADAR_AXES.length - Math.PI / 2;
      return [cx + Math.cos(angle) * maxR * ratio, cy + Math.sin(angle) * maxR * ratio];
    }

    let gridPolys = "";
    levels.forEach((lvl) => {
      const pts = RADAR_AXES.map((_, idx) => polarToXY(idx, lvl).join(",")).join(" ");
      gridPolys += `<polygon points="${pts}" fill="none" stroke="rgba(245,241,232,0.12)" stroke-width="1"/>`;
    });

    let axisLines = "";
    let axisLabels = "";
    RADAR_AXES.forEach((ax, idx) => {
      const [x, y] = polarToXY(idx, 1);
      const [lx, ly] = polarToXY(idx, 1.23);
      axisLines += `<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke="rgba(245,241,232,0.14)" stroke-width="1"/>`;
      axisLabels += `<text x="${lx}" y="${ly + 3}" text-anchor="middle" fill="#B7C0CE" font-family="monospace" font-size="10">${ax.label}</text>`;
    });

    let dataPolys = "";
    datasets.forEach((ds) => {
      const pts = RADAR_AXES.map((ax, idx) => {
        const val = Math.max(8, Math.min(100, Number(ds.values[ax.key] || 50))) / 100;
        return polarToXY(idx, val).join(",");
      }).join(" ");
      dataPolys += `<polygon points="${pts}" fill="${ds.fill}" stroke="${ds.stroke}" stroke-width="2.2"/>`;
      RADAR_AXES.forEach((ax, idx) => {
        const val = Math.max(8, Math.min(100, Number(ds.values[ax.key] || 50))) / 100;
        const [px, py] = polarToXY(idx, val);
        dataPolys += `<circle cx="${px}" cy="${py}" r="3.2" fill="${ds.stroke}"/>`;
      });
    });

    return `
      <svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" role="img" aria-label="Gráfico radar sensorial">
        ${gridPolys}
        ${axisLines}
        ${dataPolys}
        ${axisLabels}
      </svg>
    `;
  }

  /* ------------------------------------------------------------------------
     Sistema Global: "Mi Tabla de Cata (Flight de 4 Cervezas)"
     ------------------------------------------------------------------------ */
  function getFlightIds() {
    const saved = readJSON(STORAGE_KEYS.FLIGHT, ["solera-pils", "neipa-bruma"]);
    return Array.isArray(saved) ? saved.filter((id) => getBeerById(id)).slice(0, 4) : [];
  }

  function setFlightIds(ids) {
    const clean = ids.filter((id) => getBeerById(id)).slice(0, 4);
    writeJSON(STORAGE_KEYS.FLIGHT, clean);
    syncFlightUI();
  }

  function addToFlight(beerId) {
    const beer = getBeerById(beerId);
    if (!beer) return;
    const current = getFlightIds();
    if (current.includes(beerId)) {
      showToast(`"${beer.name}" ya está en tu Tabla de Cata.`);
      openFlightDrawer();
      return;
    }
    if (current.length >= 4) {
      showToast("Tu tabla ya tiene 4 vasos. Quita uno para añadir otra cerveza.");
      openFlightDrawer();
      return;
    }
    current.push(beerId);
    setFlightIds(current);
    showToast(`🍺 Añadida "${beer.name}" a tu Tabla de Cata (${current.length}/4).`);
  }

  function removeFromFlight(beerId) {
    const current = getFlightIds().filter((id) => id !== beerId);
    setFlightIds(current);
  }

  let drawerEl = null;
  let backdropEl = null;

  function ensureFlightDrawer() {
    if (drawerEl) return;
    backdropEl = document.createElement("div");
    backdropEl.className = "drawer-backdrop";
    backdropEl.addEventListener("click", closeFlightDrawer);

    drawerEl = document.createElement("aside");
    drawerEl.className = "flight-drawer";
    drawerEl.setAttribute("aria-label", "Mi Tabla de Cata de 4 cervezas");

    document.body.appendChild(backdropEl);
    document.body.appendChild(drawerEl);
  }

  function openFlightDrawer() {
    ensureFlightDrawer();
    syncFlightUI();
    drawerEl.classList.add("open");
    backdropEl.classList.add("open");
  }

  function closeFlightDrawer() {
    if (!drawerEl) return;
    drawerEl.classList.remove("open");
    backdropEl.classList.remove("open");
  }

  function syncFlightUI() {
    const ids = getFlightIds();
    const beers = ids.map(getBeerById).filter(Boolean);

    // Actualizar botón en el LeftBar y contadores globales
    document.querySelectorAll(".js-flight-count").forEach((el) => {
      el.textContent = `${beers.length}/4`;
    });

    document.querySelectorAll(".js-flight-dots").forEach((wrap) => {
      let dotsHtml = "";
      for (let i = 0; i < 4; i++) {
        const b = beers[i];
        const bg = b ? b.colorHex : "rgba(8,10,15,0.6)";
        const border = b ? "#F5F1E8" : "rgba(245,241,232,0.3)";
        dotsHtml += `<span class="flight-dot" style="background:${bg};border-color:${border};" title="${b ? b.name : "Vaso libre"}"></span>`;
      }
      wrap.innerHTML = dotsHtml;
    });

    // Actualizar botones "+ Tabla de Cata" en tarjetas si existen
    document.querySelectorAll("[data-add-flight]").forEach((btn) => {
      const id = btn.getAttribute("data-add-flight");
      const inFlight = ids.includes(id);
      btn.textContent = inFlight ? "✓ En tu Tabla" : "+ Tabla de Cata";
      btn.classList.toggle("btn-hop", inFlight);
      btn.classList.toggle("btn-outline", !inFlight);
    });

    // Actualizar resumen en página de visitas si existe
    if (typeof window.syncBookingFlightSummary === "function") {
      window.syncBookingFlightSummary();
    }

    if (!drawerEl) return;

    // Orden recomendado Cicerone (por intensidad: ABV * 10 + IBU * 0.4)
    const ordered = [...beers].sort((a, b) => (a.abv * 10 + a.ibu * 0.4) - (b.abv * 10 + b.ibu * 0.4));
    const totalPrice = beers.reduce((acc, b) => acc + b.priceFlight, 0);
    const avgAbv = beers.length ? (beers.reduce((a, b) => a + b.abv, 0) / beers.length).toFixed(1) : "0.0";

    let slotsHtml = "";
    for (let i = 0; i < 4; i++) {
      const b = ordered[i];
      if (b) {
        slotsHtml += `
          <div>
            <div class="tray-slot-glass filled">
              <div style="height:20%;background:${b.foamHex};"></div>
              <div style="height:68%;background:${b.colorHex};"></div>
            </div>
            <span class="mono-tag" style="font-size:0.65rem;color:var(--accent-brass);display:block;margin-top:0.35rem;">#${i + 1} · ${b.abv}%</span>
          </div>
        `;
      } else {
        slotsHtml += `
          <div>
            <div class="tray-slot-glass"></div>
            <span class="mono-tag" style="font-size:0.65rem;color:var(--text-muted);display:block;margin-top:0.35rem;">Vaso ${i + 1}</span>
          </div>
        `;
      }
    }

    const listHtml = ordered.length
      ? ordered
          .map(
            (b, idx) => `
          <div class="flight-item-row">
            <div>
              <span class="mono-tag" style="color:var(--accent-brass);font-size:0.68rem;">PASO ${idx + 1} · ${b.style}</span>
              <div style="font-weight:600;font-size:0.95rem;">${b.name}</div>
              <span class="mono-tag" style="color:var(--text-muted);font-size:0.72rem;">${b.abv}% ABV · ${b.ibu} IBU · ${b.priceFlight.toFixed(2)} €</span>
            </div>
            <button type="button" class="btn btn-outline btn-sm" data-remove-flight="${b.id}" aria-label="Quitar ${b.name}">✕</button>
          </div>
        `
          )
          .join("")
      : `<p style="color:var(--text-muted);font-size:0.9rem;padding:1rem 0;">Tu tabla de madera está vacía. Añade hasta 4 cervezas desde cualquier sección o carga la selección del maestro cervecero.</p>`;

    drawerEl.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid var(--border-subtle);padding-bottom:1rem;">
        <div>
          <span class="mono-tag" style="color:var(--accent-brass);">FLIGHT DE DEGUSTACIÓN · 4 × 150 ml</span>
          <h2 class="card-title" style="margin:0.15rem 0 0;font-size:1.4rem;">Mi Tabla de Cata</h2>
        </div>
        <button type="button" class="btn btn-outline btn-sm" id="close-flight-btn">Cerrar ✕</button>
      </div>

      <div class="flight-tray-visual">
        ${slotsHtml}
      </div>

      <p style="font-size:0.8rem;color:var(--text-muted);margin-bottom:0.9rem;">
        Ordenadas automáticamente según criterio <strong>Cicerone®</strong> (de menor a mayor intensidad en boca).
      </p>

      <div style="flex:1;">
        ${listHtml}
      </div>

      <div style="border-top:1px solid var(--border-subtle);padding-top:1rem;margin-top:1rem;">
        <div style="display:flex;justify-content:space-between;font-family:var(--font-mono);font-size:0.82rem;margin-bottom:0.9rem;">
          <span>Media ABV: <strong>${avgAbv}%</strong></span>
          <span>Total Tabla: <strong style="color:var(--accent-brass);">${totalPrice.toFixed(2)} €</strong></span>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:0.55rem;">
          <button type="button" class="btn btn-outline btn-sm" id="preset-flight-btn" style="flex:1;">Selección Maestro (4)</button>
          <button type="button" class="btn btn-outline btn-sm" id="clear-flight-btn">Vaciar</button>
        </div>
        <a href="visitas.html#reserva" class="btn btn-primary" style="width:100%;margin-top:0.65rem;">Reservar Mesa con esta Tabla →</a>
      </div>
    `;

    drawerEl.querySelector("#close-flight-btn").addEventListener("click", closeFlightDrawer);
    drawerEl.querySelector("#clear-flight-btn").addEventListener("click", () => {
      setFlightIds([]);
      showToast("Tabla de cata vaciada.");
    });
    drawerEl.querySelector("#preset-flight-btn").addEventListener("click", () => {
      setFlightIds(["solera-pils", "frambuesa-sour", "neipa-bruma", "abismo-stout"]);
      showToast("✨ Cargada la Selección de 4 Estilos del Maestro Cervecero.");
    });
    drawerEl.querySelectorAll("[data-remove-flight]").forEach((btn) => {
      btn.addEventListener("click", () => removeFromFlight(btn.getAttribute("data-remove-flight")));
    });
  }

  /* ------------------------------------------------------------------------
     PÁGINA 00 (index.html): Simulador de Tiraje de Caña en Canvas + Tapboard
     ------------------------------------------------------------------------ */
  function initHomeTapSimulator() {
    const canvas = document.getElementById("pour-canvas");
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    const tapStrip = document.getElementById("tap-selector-strip");
    const pourBtn = document.getElementById("btn-pour-hold");
    const tiltBtn = document.getElementById("btn-pour-tilt");
    const autoBtn = document.getElementById("btn-pour-auto");
    const resetBtn = document.getElementById("btn-pour-reset");

    const hudLiquid = document.getElementById("hud-liquid");
    const hudFoam = document.getElementById("hud-foam");
    const hudScore = document.getElementById("hud-score");
    const activeTapLabel = document.getElementById("active-tap-label");

    const tapBeers = DATA.beers.filter((b) => b.onTap);
    let currentBeer = tapBeers[0] || DATA.beers[0];

    // Estado físico del vaso
    let liquidPct = 0;      // 0..100
    let foamPct = 0;        // 0..45
    let tilted = true;      // 45 grados inicial como buen tirador
    let currentAngle = -0.36;
    let isPouring = false;
    let autoPouring = true; // Demo automática al cargar la portada
    let streamPhase = 0;

    const bubbles = Array.from({ length: 44 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 1.2 + Math.random() * 2.3,
      speed: 0.004 + Math.random() * 0.009
    }));

    function renderTapPills() {
      if (!tapStrip) return;
      tapStrip.innerHTML = tapBeers
        .map(
          (b) => `
          <button type="button" class="tap-pill ${b.id === currentBeer.id ? "active" : ""}" data-tap-id="${b.id}">
            <span class="tap-swatch" style="background:${b.colorHex};"></span>
            <span>${b.name}</span>
          </button>
        `
        )
        .join("");

      tapStrip.querySelectorAll("[data-tap-id]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const picked = getBeerById(btn.getAttribute("data-tap-id"));
          if (!picked) return;
          currentBeer = picked;
          liquidPct = 0;
          foamPct = 0;
          tilted = true;
          autoPouring = true;
          renderTapPills();
          updateTapLabel();
        });
      });
    }

    function updateTapLabel() {
      if (activeTapLabel) {
        activeTapLabel.textContent = `${currentBeer.code} · ${currentBeer.name} (${currentBeer.style} · ${currentBeer.abv}% ABV)`;
      }
    }

    function computePourScore() {
      const total = liquidPct + foamPct;
      if (total < 30) return "Tirando...";
      if (total > 103) return "0/100 · ¡Derrame!";
      // Tiraje ideal: líquido 80-86%, espuma 13-18%
      const liqDiff = Math.abs(liquidPct - 83);
      const foamDiff = Math.abs(foamPct - 15);
      const raw = Math.max(0, Math.round(100 - liqDiff * 1.6 - foamDiff * 2.4));
      if (raw >= 92) return `${raw}/100 · ¡Maestra!`;
      if (raw >= 75) return `${raw}/100 · Muy buena`;
      return `${raw}/100 · Mejorable`;
    }

    function stepPhysics() {
      // Auto-tiraje inicial de exhibición para que el usuario vea el vaso vivo nada más entrar
      if (autoPouring) {
        if (liquidPct < 68) {
          tilted = true;
          isPouring = true;
        } else if (liquidPct < 83.5) {
          tilted = false;
          isPouring = true;
        } else {
          isPouring = false;
          autoPouring = false;
        }
      }

      const targetAngle = tilted ? -0.34 : 0;
      currentAngle += (targetAngle - currentAngle) * 0.12;

      if (isPouring && liquidPct + foamPct < 106) {
        // Si el vaso está vertical genera mucha más espuma; inclinado genera líquido limpio
        if (tilted) {
          liquidPct += 0.55;
          foamPct += 0.07;
        } else {
          liquidPct += 0.36;
          foamPct += 0.24;
        }
      } else if (!isPouring && foamPct > 0.5 && liquidPct > 0) {
        // Asentamiento muy sutil de la espuma
        if (foamPct > 16.5) {
          foamPct -= 0.015;
          liquidPct = Math.min(88, liquidPct + 0.008);
        }
      }

      if (tiltBtn) {
        tiltBtn.textContent = tilted ? "📐 Vaso a 45° (Enderezar)" : "🍺 Vaso a 90° (Inclinar 45°)";
      }
      if (hudLiquid) hudLiquid.textContent = `${Math.min(100, Math.round(liquidPct))} %`;
      if (hudFoam) hudFoam.textContent = `${Math.round(foamPct)} %`;
      if (hudScore) hudScore.textContent = computePourScore();
    }

    function drawScene() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      streamPhase += 0.18;

      // Grifo superior de latón/cobre
      ctx.save();
      ctx.fillStyle = "#2A3446";
      ctx.fillRect(142, 6, 56, 16);
      ctx.fillStyle = "#E5A43B";
      ctx.beginPath();
      ctx.roundRect(158, 18, 24, 24, 5);
      ctx.fill();
      ctx.fillStyle = "#B87A22";
      ctx.fillRect(165, 42, 10, 14);
      ctx.restore();

      // Chorro de cerveza cayendo del grifo
      if (isPouring && liquidPct + foamPct < 106) {
        ctx.save();
        const wobble = Math.sin(streamPhase) * 1.4;
        ctx.strokeStyle = currentBeer.colorHex;
        ctx.lineWidth = 6.5;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(170, 55);
        ctx.lineTo(170 + wobble, 255);
        ctx.stroke();

        ctx.strokeStyle = "rgba(255,255,255,0.38)";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(168, 56);
        ctx.lineTo(168 + wobble, 250);
        ctx.stroke();
        ctx.restore();
      }

      // Vaso de Pinta con rotación suave
      ctx.save();
      ctx.translate(170, 195);
      ctx.rotate(currentAngle);

      const topW = 114;
      const botW = 82;
      const glassH = 176;
      const topY = -glassH / 2;
      const botY = glassH / 2;

      // Ruta interior del vaso para recorte (clip)
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(-topW / 2 + 4, topY + 4);
      ctx.lineTo(topW / 2 - 4, topY + 4);
      ctx.lineTo(botW / 2 - 4, botY - 6);
      ctx.lineTo(-botW / 2 + 4, botY - 6);
      ctx.closePath();
      ctx.clip();

      const innerH = glassH - 10;
      const liqH = (Math.min(100, liquidPct) / 100) * innerH;
      const fmH = (Math.min(45, foamPct) / 100) * innerH;
      const liqTopY = botY - 6 - liqH;
      const foamTopY = liqTopY - fmH;

      // Líquido de cerveza
      if (liqH > 0) {
        ctx.fillStyle = currentBeer.colorHex;
        ctx.fillRect(-topW, liqTopY, topW * 2, liqH + 10);

        // Brillo lateral cálido
        const grad = ctx.createLinearGradient(-topW / 2, 0, topW / 2, 0);
        grad.addColorStop(0, "rgba(0,0,0,0.28)");
        grad.addColorStop(0.35, "rgba(255,255,255,0.14)");
        grad.addColorStop(1, "rgba(0,0,0,0.34)");
        ctx.fillStyle = grad;
        ctx.fillRect(-topW, liqTopY, topW * 2, liqH + 10);

        // Burbujas ascendentes de carbonatación
        ctx.fillStyle = "rgba(255, 252, 240, 0.55)";
        bubbles.forEach((b) => {
          b.y -= b.speed * (isPouring ? 2.1 : 1);
          if (b.y < 0) {
            b.y = 1;
            b.x = 0.12 + Math.random() * 0.76;
          }
          const bx = -botW / 2 + b.x * botW;
          const by = liqTopY + b.y * liqH;
          ctx.beginPath();
          ctx.arc(bx, by, b.r, 0, Math.PI * 2);
          ctx.fill();
        });
      }

      // Corona cremosa de espuma
      if (fmH > 1) {
        ctx.fillStyle = currentBeer.foamHex || "#FFFDF7";
        ctx.fillRect(-topW, foamTopY, topW * 2, fmH + 2);

        // Pompas redondeadas en la cresta de la espuma
        for (let x = -topW / 2; x <= topW / 2; x += 14) {
          ctx.beginPath();
          ctx.arc(x, foamTopY + 2, 8, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();

      // Marca punteada de "Corona Ideal 85/15"
      const idealLineY = botY - 6 - innerH * 0.84;
      ctx.strokeStyle = "rgba(229, 164, 59, 0.45)";
      ctx.setLineDash([3, 4]);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-topW / 2 + 6, idealLineY);
      ctx.lineTo(topW / 2 - 6, idealLineY);
      ctx.stroke();
      ctx.setLineDash([]);

      // Contorno de cristal de la pinta + base gruesa
      ctx.strokeStyle = "rgba(245, 241, 232, 0.62)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-topW / 2, topY);
      ctx.lineTo(topW / 2, topY);
      ctx.lineTo(botW / 2, botY);
      ctx.lineTo(-botW / 2, botY);
      ctx.closePath();
      ctx.stroke();

      // Reflejo de cristal izquierdo
      ctx.strokeStyle = "rgba(255, 255, 255, 0.25)";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-topW / 2 + 11, topY + 14);
      ctx.lineTo(-botW / 2 + 10, botY - 18);
      ctx.stroke();

      ctx.restore();
    }

    function loop() {
      stepPhysics();
      drawScene();
      requestAnimationFrame(loop);
    }

    function startManualPour(e) {
      if (e) e.preventDefault();
      autoPouring = false;
      if (liquidPct + foamPct >= 102) {
        liquidPct = 0;
        foamPct = 0;
      }
      isPouring = true;
    }

    function stopManualPour() {
      if (!autoPouring && isPouring) {
        isPouring = false;
        if (liquidPct >= 76 && liquidPct <= 88 && foamPct >= 11 && foamPct <= 21) {
          showToast(`🏆 ¡Caña Maestra de ${currentBeer.name}! Proporción de espuma digna de Cicerone.`);
        }
      }
    }

    if (pourBtn) {
      pourBtn.addEventListener("mousedown", startManualPour);
      pourBtn.addEventListener("touchstart", startManualPour, { passive: false });
      window.addEventListener("mouseup", stopManualPour);
      window.addEventListener("touchend", stopManualPour);
    }

    canvas.addEventListener("mousedown", startManualPour);
    canvas.addEventListener("touchstart", startManualPour, { passive: false });

    if (tiltBtn) {
      tiltBtn.addEventListener("click", () => {
        autoPouring = false;
        tilted = !tilted;
      });
    }

    if (autoBtn) {
      autoBtn.addEventListener("click", () => {
        liquidPct = 0;
        foamPct = 0;
        tilted = true;
        autoPouring = true;
      });
    }

    if (resetBtn) {
      resetBtn.addEventListener("click", () => {
        autoPouring = false;
        isPouring = false;
        liquidPct = 0;
        foamPct = 0;
        tilted = true;
      });
    }

    renderTapPills();
    updateTapLabel();
    loop();

    // Pizarra de Grifos en Vivo en index.html
    const tapboard = document.getElementById("live-tapboard");
    if (tapboard) {
      const kegLevels = [86, 62, 74, 51, 91, 38];
      tapboard.innerHTML = tapBeers
        .map((b, i) => {
          const lvl = kegLevels[i % kegLevels.length];
          return `
            <article class="tap-row-card">
              <div style="display:flex;align-items:center;gap:1rem;">
                <div class="tap-glass-mini" aria-hidden="true">
                  <div class="tap-glass-foam" style="background:${b.foamHex};"></div>
                  <div class="tap-glass-liquid" style="background:${b.colorHex};"></div>
                </div>
                <div>
                  <span class="mono-tag" style="color:var(--accent-brass);font-size:0.7rem;">${b.code} · ${b.style}</span>
                  <h3 style="font-family:var(--font-serif);font-size:1.25rem;font-weight:500;">${b.name}</h3>
                  <span class="mono-tag" style="color:var(--text-muted);font-size:0.73rem;">${b.abv}% ABV · ${b.ibu} IBU · ${b.ebc} EBC</span>
                </div>
              </div>
              <div style="display:flex;flex-direction:column;align-items:flex-end;gap:0.5rem;">
                <div class="keg-level-wrap">
                  <span class="mono-tag" style="font-size:0.68rem;color:var(--text-muted);">Barril ${lvl}%</span>
                  <div class="keg-bar"><div class="keg-fill" style="width:${lvl}%;"></div></div>
                </div>
                <button type="button" class="btn btn-outline btn-sm" data-add-flight="${b.id}">+ Tabla de Cata</button>
              </div>
            </article>
          `;
        })
        .join("");

      tapboard.querySelectorAll("[data-add-flight]").forEach((btn) => {
        btn.addEventListener("click", () => addToFlight(btn.getAttribute("data-add-flight")));
      });
      syncFlightUI();
    }
  }

  /* ------------------------------------------------------------------------
     PÁGINA 01 (instalaciones.html): BREWLAB — Simulador de Recetas Cerveceras
     ------------------------------------------------------------------------ */
  function ebcToHex(ebc) {
    const srm = ebc * 0.508;
    const r = Math.round(Math.min(255, Math.max(18, 255 * Math.pow(0.975, srm))));
    const g = Math.round(Math.min(242, Math.max(11, 245 * Math.pow(0.88, srm))));
    const b = Math.round(Math.min(180, Math.max(8, 220 * Math.pow(0.7, srm))));
    return `rgb(${r}, ${g}, ${b})`;
  }

  function classifyStyle(abv, ibu, ebc, dryHop, yeastKey) {
    if (ebc >= 65 && abv >= 8.2) return "Russian Imperial Stout";
    if (ebc >= 52) return "Robust Porter / Stout";
    if (ebc >= 28 && ibu >= 42) return "Red IPA / Imperial Amber";
    if (ebc >= 26) return "Irish Red / Brown Ale";
    if (yeastKey === "abbey" && abv >= 7.2) return "Belgian Abbey Tripel";
    if (yeastKey === "lager34" && ibu >= 30) return "Czech Premium Pilsner";
    if (yeastKey === "lager34") return "Munich Helles Lager";
    if (dryHop >= 120 && yeastKey === "london3") return "New England Hazy IPA";
    if (abv >= 7.6 && ibu >= 60) return "West Coast Double IPA";
    if (ibu >= 45) return "American Pale / West Coast IPA";
    return "Golden Craft Blonde Ale";
  }

  function initBrewLab() {
    const maltInput = document.getElementById("bl-malt");
    if (!maltInput) return;

    const roastInput = document.getElementById("bl-roast");
    const bitterInput = document.getElementById("bl-bitter");
    const dryhopInput = document.getElementById("bl-dryhop");
    const yeastSelect = document.getElementById("bl-yeast");
    const recipeNameInput = document.getElementById("bl-name");
    const saveBtn = document.getElementById("bl-save-btn");
    const savedGrid = document.getElementById("bl-saved-grid");

    let currentCalculated = null;

    function updateCalculation() {
      const maltKg = parseFloat(maltInput.value);
      const roastEbc = parseFloat(roastInput.value);
      const bitterG = parseFloat(bitterInput.value);
      const dryhopG = parseFloat(dryhopInput.value);
      const yeastKey = yeastSelect.value;
      const yeast = DATA.yeasts[yeastKey] || DATA.yeasts.us05;

      document.getElementById("val-malt").textContent = `${maltKg.toFixed(1)} kg`;
      document.getElementById("val-roast").textContent = `${Math.round(roastEbc)} EBC`;
      document.getElementById("val-bitter").textContent = `${Math.round(bitterG)} g`;
      document.getElementById("val-dryhop").textContent = `${Math.round(dryhopG)} g`;

      // Cálculos cerveceros para lote de 20 L (eficiencia 74%)
      const gravityPts = maltKg * 11.2;
      const og = 1 + gravityPts / 1000;
      const fg = 1 + (gravityPts * (1 - yeast.attenuation)) / 1000;
      const abv = Math.max(3.2, (og - fg) * 131.25);
      const ibu = Math.round(Math.min(110, bitterG * 0.68 * (1.16 - (og - 1) * 1.4) + dryhopG * 0.05));
      const ebc = Math.round(Math.min(110, 5 + (maltKg - 3) * 1.4 + roastEbc * 0.72));
      const color = ebcToHex(ebc);
      const styleName = classifyStyle(abv, ibu, ebc, dryhopG, yeastKey);

      const foamColor = ebc > 58 ? "#D7B894" : ebc > 30 ? "#F4E7D3" : "#FFFDF8";
      const foamHeight = Math.min(28, Math.max(13, 14 + dryhopG * 0.04 + maltKg * 0.7));

      document.getElementById("bl-out-style").textContent = styleName;
      document.getElementById("bl-out-abv").textContent = `${abv.toFixed(1)} %`;
      document.getElementById("bl-out-ibu").textContent = `${ibu} IBU`;
      document.getElementById("bl-out-ebc").textContent = `${ebc} EBC`;
      document.getElementById("bl-out-og").textContent = `${og.toFixed(3)} / ${fg.toFixed(3)}`;
      document.getElementById("bl-yeast-note").textContent = yeast.profile;

      const liqEl = document.getElementById("bl-liquid");
      const foamEl = document.getElementById("bl-foam");
      if (liqEl) liqEl.style.backgroundColor = color;
      if (foamEl) {
        foamEl.style.backgroundColor = foamColor;
        foamEl.style.height = `${foamHeight}%`;
      }

      const radarValues = {
        amargor: Math.min(100, ibu * 1.15),
        malta: Math.min(100, 22 + maltKg * 6.5 + roastEbc * 0.3),
        lupulo: Math.min(100, 18 + bitterG * 0.35 + dryhopG * 0.42),
        cuerpo: Math.min(100, 20 + (maltKg - 3) * 11 + (1 - yeast.attenuation) * 110),
        frescura: Math.max(20, Math.min(98, 102 - ebc * 0.45 - (abv - 4) * 5 + yeast.esterBonus * 0.4))
      };

      const radarContainer = document.getElementById("bl-radar");
      if (radarContainer) {
        radarContainer.innerHTML = buildRadarSVG(
          [{ values: radarValues, fill: "rgba(229, 164, 59, 0.28)", stroke: "#E5A43B" }],
          230
        );
      }

      currentCalculated = {
        maltKg,
        roastEbc,
        bitterG,
        dryhopG,
        yeastKey,
        abv: abv.toFixed(1),
        ibu,
        ebc,
        color,
        styleName
      };
    }

    function renderSavedRecipes() {
      if (!savedGrid) return;
      const list = readJSON(STORAGE_KEYS.RECIPES, []);
      if (!list.length) {
        savedGrid.innerHTML = `<p style="color:var(--text-muted);font-size:0.92rem;">Aún no has embotellado ninguna receta personalizada. Ajusta los parámetros arriba y pulsa «Embotellar Receta».</p>`;
        return;
      }

      savedGrid.innerHTML = list
        .map(
          (r) => `
          <article class="card" style="padding:1.35rem;">
            <div style="display:flex;align-items:center;gap:0.9rem;margin-bottom:0.9rem;">
              <span style="width:28px;height:40px;border-radius:4px 4px 10px 10px;border:2px solid rgba(255,255,255,0.4);background:${r.color};flex-shrink:0;"></span>
              <div>
                <span class="mono-tag" style="color:var(--accent-brass);font-size:0.7rem;">${r.styleName}</span>
                <h3 style="font-family:var(--font-serif);font-size:1.25rem;">${r.name}</h3>
              </div>
            </div>
            <p class="mono-tag" style="color:var(--text-secondary);font-size:0.75rem;margin-bottom:1rem;">
              ${r.abv}% ABV · ${r.ibu} IBU · ${r.ebc} EBC · ${r.maltKg}kg Malta · ${r.dryhopG}g Dry-Hop
            </p>
            <div style="display:flex;gap:0.5rem;">
              <button type="button" class="btn btn-outline btn-sm" data-load-recipe="${r.id}">Cargar en Caldera</button>
              <button type="button" class="btn btn-outline btn-sm" data-del-recipe="${r.id}">✕</button>
            </div>
          </article>
        `
        )
        .join("");

      savedGrid.querySelectorAll("[data-load-recipe]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const found = list.find((x) => x.id === btn.getAttribute("data-load-recipe"));
          if (!found) return;
          maltInput.value = found.maltKg;
          roastInput.value = found.roastEbc;
          bitterInput.value = found.bitterG;
          dryhopInput.value = found.dryhopG;
          yeastSelect.value = found.yeastKey;
          if (recipeNameInput) recipeNameInput.value = found.name;
          updateCalculation();
          showToast(`⚗️ Receta "${found.name}" cargada en el BrewLab.`);
        });
      });

      savedGrid.querySelectorAll("[data-del-recipe]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const next = list.filter((x) => x.id !== btn.getAttribute("data-del-recipe"));
          writeJSON(STORAGE_KEYS.RECIPES, next);
          renderSavedRecipes();
        });
      });
    }

    [maltInput, roastInput, bitterInput, dryhopInput, yeastSelect].forEach((el) => {
      el.addEventListener("input", updateCalculation);
    });

    if (saveBtn) {
      saveBtn.addEventListener("click", () => {
        if (!currentCalculated) return;
        const customName = (recipeNameInput && recipeNameInput.value.trim()) || `Lote Artesano #${Math.floor(100 + Math.random() * 900)}`;
        const list = readJSON(STORAGE_KEYS.RECIPES, []);
        list.unshift({
          id: "rec-" + Date.now(),
          name: customName,
          ...currentCalculated
        });
        writeJSON(STORAGE_KEYS.RECIPES, list.slice(0, 9));
        if (recipeNameInput) recipeNameInput.value = "";
        renderSavedRecipes();
        showToast(`🍾 ¡Receta "${customName}" (${currentCalculated.styleName}) embotellada y guardada!`);
      });
    }

    updateCalculation();
    renderSavedRecipes();
  }

  /* ------------------------------------------------------------------------
     PÁGINA 02 (catalogo.html): Explorador + Comparador VS Radar + Modal Cata
     ------------------------------------------------------------------------ */
  function initCatalogExplorer() {
    const grid = document.getElementById("beer-catalog-grid");
    if (!grid) return;

    const searchInput = document.getElementById("cat-search");
    const sortSelect = document.getElementById("cat-sort");
    const maxAbvInput = document.getElementById("cat-max-abv");
    const maxAbvLabel = document.getElementById("cat-max-abv-val");
    const chips = document.querySelectorAll("[data-cat-chip]");
    const vsContainer = document.getElementById("vs-comparator-mount");
    const modalWrap = document.getElementById("beer-detail-modal");

    let activeCategory = "all";
    let compareIds = ["neipa-bruma", "cobre-west"]; // Pre-cargado con un duelo épico NEIPA vs West Coast IPA o ocultable
    let vsVisible = false;

    function getRatings() {
      return readJSON(STORAGE_KEYS.RATINGS, {});
    }

    function setRating(beerId, score) {
      const all = getRatings();
      all[beerId] = score;
      writeJSON(STORAGE_KEYS.RATINGS, all);
      renderCatalog();
    }

    function toggleCompare(beerId) {
      if (compareIds.includes(beerId)) {
        compareIds = compareIds.filter((id) => id !== beerId);
      } else {
        if (compareIds.length >= 2) {
          compareIds.shift();
        }
        compareIds.push(beerId);
      }
      vsVisible = compareIds.length > 0;
      renderVSComparator();
      renderCatalog();
    }

    function renderVSComparator() {
      if (!vsContainer) return;
      if (!vsVisible || compareIds.length === 0) {
        vsContainer.innerHTML = "";
        return;
      }

      const b1 = getBeerById(compareIds[0]);
      const b2 = compareIds[1] ? getBeerById(compareIds[1]) : null;

      const datasets = [];
      if (b1) datasets.push({ values: b1.radar, fill: "rgba(229,164,59,0.28)", stroke: "#E5A43B" });
      if (b2) datasets.push({ values: b2.radar, fill: "rgba(88,185,130,0.28)", stroke: "#58B982" });

      vsContainer.innerHTML = `
        <div class="vs-comparator-panel">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.75rem;">
            <div>
              <span class="mono-tag" style="color:var(--accent-hop);">DUELO SENSORIAL · COMPARADOR CARA A CARA</span>
              <h2 class="card-title" style="margin:0.15rem 0 0;">${b1.name} ${b2 ? `vs. ${b2.name}` : "(Selecciona una 2ª cerveza para enfrentar)"}</h2>
            </div>
            <button type="button" class="btn btn-outline btn-sm" id="close-vs-btn">Ocultar Comparador ✕</button>
          </div>

          <div class="vs-grid">
            <div style="background:var(--bg-elevated);padding:1.15rem;border-radius:var(--radius-md);border-left:3px solid #E5A43B;">
              <span class="mono-tag" style="color:#E5A43B;">ESQUINA DORADA</span>
              <h3 style="font-family:var(--font-serif);font-size:1.35rem;margin:0.2rem 0;">${b1.name}</h3>
              <p style="font-size:0.84rem;color:var(--text-muted);margin-bottom:0.75rem;">${b1.style}</p>
              <div class="mono-tag" style="font-size:0.78rem;">ABV: <strong>${b1.abv}%</strong> · IBU: <strong>${b1.ibu}</strong> · EBC: <strong>${b1.ebc}</strong></div>
            </div>

            <div class="radar-box">
              ${buildRadarSVG(datasets, 245)}
            </div>

            ${
              b2
                ? `
              <div style="background:var(--bg-elevated);padding:1.15rem;border-radius:var(--radius-md);border-left:3px solid #58B982;">
                <span class="mono-tag" style="color:#58B982;">ESQUINA LÚPULO</span>
                <h3 style="font-family:var(--font-serif);font-size:1.35rem;margin:0.2rem 0;">${b2.name}</h3>
                <p style="font-size:0.84rem;color:var(--text-muted);margin-bottom:0.75rem;">${b2.style}</p>
                <div class="mono-tag" style="font-size:0.78rem;">ABV: <strong>${b2.abv}%</strong> · IBU: <strong>${b2.ibu}</strong> · EBC: <strong>${b2.ebc}</strong></div>
              </div>
            `
                : `
              <div style="background:var(--bg-elevated);padding:1.15rem;border-radius:var(--radius-md);border:1px dashed var(--border-hairline);text-align:center;color:var(--text-muted);font-size:0.88rem;">
                Pulsa <strong>«Comparar VS»</strong> en cualquier otra cerveza del catálogo para superponer su polígono sensorial.
              </div>
            `
            }
          </div>
        </div>
      `;

      vsContainer.querySelector("#close-vs-btn").addEventListener("click", () => {
        vsVisible = false;
        renderVSComparator();
      });
    }

    function openBeerModal(beerId) {
      const b = getBeerById(beerId);
      if (!b || !modalWrap) return;
      const ratings = getRatings();
      const myScore = ratings[b.id] || 0;

      let starsHtml = "";
      for (let s = 1; s <= 5; s++) {
        starsHtml += `<button type="button" class="hop-rate-btn ${s <= myScore ? "rated" : ""}" data-rate-val="${s}">🌿 ${s}</button>`;
      }

      modalWrap.innerHTML = `
        <div class="beer-modal" role="dialog" aria-modal="true" aria-label="Ficha de cata de ${b.name}">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:1rem;">
            <div>
              <span class="mono-tag" style="color:var(--accent-brass);">${b.code} · ${b.style}</span>
              <h2 class="section-title" style="margin:0.2rem 0 0;">${b.name}</h2>
            </div>
            <button type="button" class="btn btn-outline btn-sm" id="close-beer-modal">✕</button>
          </div>

          <div style="display:grid;grid-template-columns:1fr 220px;gap:1.5rem;align-items:center;margin-block:1.15rem;">
            <div>
              <p style="color:var(--text-secondary);font-size:0.95rem;margin-bottom:1rem;">${b.desc}</p>
              <div class="mono-tag" style="font-size:0.78rem;color:var(--text-secondary);display:flex;flex-direction:column;gap:0.35rem;">
                <div><strong>Maltas:</strong> ${b.malts.join(", ")}</div>
                <div><strong>Lúpulos:</strong> ${b.hops.join(", ")}</div>
                <div><strong>Levadura:</strong> ${b.yeast}</div>
                <div><strong>Servicio:</strong> ${b.glass} a ${b.temp}</div>
              </div>
            </div>
            <div class="radar-box" style="background:var(--bg-abyss);border-radius:var(--radius-md);border:1px solid var(--border-subtle);">
              ${buildRadarSVG([{ values: b.radar, fill: "rgba(229,164,59,0.28)", stroke: "#E5A43B" }], 210)}
            </div>
          </div>

          <div style="background:var(--bg-elevated);padding:1rem;border-radius:var(--radius-sm);margin-bottom:1.2rem;">
            <span class="mono-tag" style="color:var(--accent-hop);display:block;margin-bottom:0.35rem;">MARIDAJES RECOMENDADOS</span>
            <p style="font-size:0.9rem;color:var(--text-primary);">${b.pairings.join(" · ")}</p>
          </div>

          <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:1rem;border-top:1px solid var(--border-subtle);padding-top:1rem;">
            <div>
              <span class="mono-tag" style="font-size:0.7rem;color:var(--text-muted);display:block;margin-bottom:0.3rem;">TU VALORACIÓN PERSONAL</span>
              <div class="hop-rating-bar">${starsHtml}</div>
            </div>
            <button type="button" class="btn btn-primary" id="modal-add-flight">+ Añadir a Tabla de Cata (${b.priceFlight.toFixed(2)} €)</button>
          </div>
        </div>
      `;

      modalWrap.classList.add("open");
      modalWrap.querySelector("#close-beer-modal").addEventListener("click", () => modalWrap.classList.remove("open"));
      modalWrap.querySelector("#modal-add-flight").addEventListener("click", () => {
        addToFlight(b.id);
        modalWrap.classList.remove("open");
      });
      modalWrap.querySelectorAll("[data-rate-val]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const val = Number(btn.getAttribute("data-rate-val"));
          setRating(b.id, val);
          showToast(`🌿 Has valorado "${b.name}" con ${val}/5 lúpulos.`);
          openBeerModal(b.id);
        });
      });
    }

    if (modalWrap) {
      modalWrap.addEventListener("click", (e) => {
        if (e.target === modalWrap) modalWrap.classList.remove("open");
      });
    }

    function renderCatalog() {
      const q = (searchInput ? searchInput.value : "").trim().toLowerCase();
      const maxAbv = maxAbvInput ? parseFloat(maxAbvInput.value) : 12;
      const sortBy = sortSelect ? sortSelect.value : "featured";
      const ratings = getRatings();

      if (maxAbvLabel) maxAbvLabel.textContent = `≤ ${maxAbv.toFixed(1)} %`;

      let list = DATA.beers.filter((b) => {
        if (activeCategory !== "all" && b.category !== activeCategory) return false;
        if (b.abv > maxAbv) return false;
        if (q) {
          const hay = `${b.name} ${b.style} ${b.desc} ${b.hops.join(" ")} ${b.malts.join(" ")}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });

      if (sortBy === "abv-desc") list.sort((a, b) => b.abv - a.abv);
      if (sortBy === "abv-asc") list.sort((a, b) => a.abv - b.abv);
      if (sortBy === "ibu-desc") list.sort((a, b) => b.ibu - a.ibu);
      if (sortBy === "rated") list.sort((a, b) => (ratings[b.id] || 0) - (ratings[a.id] || 0));

      const countEl = document.getElementById("cat-results-count");
      if (countEl) countEl.textContent = `${list.length} cervezas mostradas`;

      if (!list.length) {
        grid.innerHTML = `<div class="card" style="grid-column:1/-1;text-align:center;"><p>No hay cervezas que coincidan con esos filtros. Prueba a ampliar el límite de ABV o limpiar la búsqueda.</p></div>`;
        return;
      }

      grid.innerHTML = list
        .map((b) => {
          const isComp = vsVisible && compareIds.includes(b.id);
          const userRate = ratings[b.id] ? ` · 🌿 ${ratings[b.id]}/5` : "";
          return `
            <article class="beer-card ${isComp ? "comparing" : ""}">
              <div class="beer-card-visual">
                <div class="beer-pint-illustration" aria-hidden="true">
                  <div style="height:22%;background:${b.foamHex};"></div>
                  <div style="flex:1;background:${b.colorHex};"></div>
                </div>
                <div style="flex:1;">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;margin-bottom:0.35rem;">
                    <span class="beer-badge-code">${b.code}</span>
                    <span class="mono-tag" style="font-size:0.72rem;color:var(--accent-hop);">${b.pricePint.toFixed(2)} € Pinta${userRate}</span>
                  </div>
                  <h2 style="font-family:var(--font-serif);font-size:1.45rem;font-weight:500;line-height:1.15;">${b.name}</h2>
                  <span style="font-size:0.84rem;color:var(--accent-brass);">${b.style}</span>
                </div>
              </div>

              <div class="beer-card-body">
                <p class="card-text" style="margin-bottom:0.4rem;">${b.desc}</p>
                <div class="beer-specs-strip">
                  <div><span>ABV</span><strong>${b.abv}%</strong></div>
                  <div><span>AMARGOR</span><strong>${b.ibu} IBU</strong></div>
                  <div><span>COLOR</span><strong>${b.ebc} EBC</strong></div>
                  <div><span>DENSIDAD</span><strong>${b.og.toFixed(3)}</strong></div>
                </div>
                <div class="beer-card-actions">
                  <button type="button" class="btn btn-outline btn-sm" data-open-modal="${b.id}">Ficha & Cata</button>
                  <button type="button" class="btn ${isComp ? "btn-hop" : "btn-outline"} btn-sm" data-toggle-vs="${b.id}">${isComp ? "✓ En VS" : "Comparar VS"}</button>
                  <button type="button" class="btn btn-outline btn-sm" data-add-flight="${b.id}" style="margin-left:auto;">+ Tabla de Cata</button>
                </div>
              </div>
            </article>
          `;
        })
        .join("");

      grid.querySelectorAll("[data-open-modal]").forEach((btn) => {
        btn.addEventListener("click", () => openBeerModal(btn.getAttribute("data-open-modal")));
      });
      grid.querySelectorAll("[data-toggle-vs]").forEach((btn) => {
        btn.addEventListener("click", () => toggleCompare(btn.getAttribute("data-toggle-vs")));
      });
      grid.querySelectorAll("[data-add-flight]").forEach((btn) => {
        btn.addEventListener("click", () => addToFlight(btn.getAttribute("data-add-flight")));
      });

      syncFlightUI();
    }

    chips.forEach((chip) => {
      chip.addEventListener("click", () => {
        chips.forEach((c) => c.classList.remove("active"));
        chip.classList.add("active");
        activeCategory = chip.getAttribute("data-cat-chip");
        renderCatalog();
      });
    });

    const openVsTrigger = document.getElementById("btn-launch-vs");
    if (openVsTrigger) {
      openVsTrigger.addEventListener("click", () => {
        vsVisible = !vsVisible;
        if (vsVisible && compareIds.length === 0) compareIds = ["neipa-bruma", "cobre-west"];
        renderVSComparator();
        renderCatalog();
      });
    }

    if (searchInput) searchInput.addEventListener("input", renderCatalog);
    if (sortSelect) sortSelect.addEventListener("change", renderCatalog);
    if (maxAbvInput) maxAbvInput.addEventListener("input", renderCatalog);

    renderCatalog();
  }

  /* ------------------------------------------------------------------------
     PÁGINA 03 (efemerides.html): Cuenta Atrás + Sommelier Interactivo + Eventos
     ------------------------------------------------------------------------ */
  function initEventsAndSommelier() {
    const cdDays = document.getElementById("cd-days");
    if (cdDays) {
      // Próximo gran pinchado de barrica: siempre futuro relativo para que la cuenta atrás esté viva
      const targetDate = new Date();
      targetDate.setDate(targetDate.getDate() + 8);
      targetDate.setHours(20, 0, 0, 0);

      function tickCountdown() {
        const diff = Math.max(0, targetDate.getTime() - Date.now());
        const d = Math.floor(diff / 86400000);
        const h = Math.floor((diff % 86400000) / 3600000);
        const m = Math.floor((diff % 3600000) / 60000);
        const s = Math.floor((diff % 60000) / 1000);
        cdDays.textContent = String(d).padStart(2, "0");
        document.getElementById("cd-hours").textContent = String(h).padStart(2, "0");
        document.getElementById("cd-mins").textContent = String(m).padStart(2, "0");
        document.getElementById("cd-secs").textContent = String(s).padStart(2, "0");
      }
      tickCountdown();
      setInterval(tickCountdown, 1000);
    }

    // Sommelier Cervecero Interactivo
    const sommelierResults = document.getElementById("sommelier-results");
    if (sommelierResults) {
      let foodTag = "burger";
      let moodTag = "lupulada";

      function renderSommelier() {
        const scored = DATA.beers
          .map((b) => {
            let pts = 55;
            if (b.tags.includes(foodTag)) pts += 25;
            if (b.tags.includes(moodTag)) pts += 18;
            return { beer: b, affinity: Math.min(99, pts) };
          })
          .sort((a, b) => b.affinity - a.affinity)
          .slice(0, 3);

        sommelierResults.innerHTML = scored
          .map(
            ({ beer, affinity }, idx) => `
            <div style="display:flex;align-items:center;justify-content:space-between;gap:1rem;padding:1rem;background:var(--bg-elevated);border:1px solid ${idx === 0 ? "var(--accent-brass)" : "var(--border-subtle)"};border-radius:var(--radius-md);margin-bottom:0.75rem;">
              <div style="display:flex;align-items:center;gap:0.9rem;">
                <div class="tap-glass-mini" aria-hidden="true">
                  <div class="tap-glass-foam" style="background:${beer.foamHex};"></div>
                  <div class="tap-glass-liquid" style="background:${beer.colorHex};"></div>
                </div>
                <div>
                  <span class="mono-tag" style="color:var(--accent-hop);font-size:0.7rem;">#${idx + 1} · AFINIDAD ${affinity}% · ${beer.style}</span>
                  <h3 style="font-family:var(--font-serif);font-size:1.22rem;">${beer.name} (${beer.abv}%)</h3>
                  <p style="font-size:0.83rem;color:var(--text-secondary);">Ideal con: ${beer.pairings.join(" · ")}</p>
                </div>
              </div>
              <button type="button" class="btn btn-outline btn-sm" data-add-flight="${beer.id}">+ Tabla de Cata</button>
            </div>
          `
          )
          .join("");

        sommelierResults.querySelectorAll("[data-add-flight]").forEach((btn) => {
          btn.addEventListener("click", () => addToFlight(btn.getAttribute("data-add-flight")));
        });
        syncFlightUI();
      }

      document.querySelectorAll("[data-somm-food]").forEach((btn) => {
        btn.addEventListener("click", () => {
          document.querySelectorAll("[data-somm-food]").forEach((b) => b.classList.remove("active"));
          btn.classList.add("active");
          foodTag = btn.getAttribute("data-somm-food");
          renderSommelier();
        });
      });

      document.querySelectorAll("[data-somm-mood]").forEach((btn) => {
        btn.addEventListener("click", () => {
          document.querySelectorAll("[data-somm-mood]").forEach((b) => b.classList.remove("active"));
          btn.classList.add("active");
          moodTag = btn.getAttribute("data-somm-mood");
          renderSommelier();
        });
      });

      renderSommelier();
    }

    // Calendario de Eventos con filtro y RSVP en localStorage
    const timelineEl = document.getElementById("events-timeline-mount");
    if (timelineEl) {
      let evtFilter = "all";

      function renderEvents() {
        const rsvps = readJSON(STORAGE_KEYS.RSVPS, []);
        const filtered = DATA.events.filter((e) => evtFilter === "all" || e.type === evtFilter);

        timelineEl.innerHTML = filtered
          .map((ev) => {
            const joined = rsvps.includes(ev.id);
            return `
              <article class="timeline-item">
                <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.5rem;">
                  <span class="timeline-date">${ev.date} · ${ev.badge.toUpperCase()}</span>
                  <span class="visibility-pill ${joined ? "vis-optimal" : "vis-high"}">${joined ? "✓ Plaza Apuntada" : ev.spots}</span>
                </div>
                <h3 class="card-title" style="font-size:1.3rem;margin-top:0.25rem;">${ev.title}</h3>
                <p class="card-text" style="margin-bottom:0.9rem;">${ev.desc}</p>
                <button type="button" class="btn ${joined ? "btn-hop" : "btn-outline"} btn-sm" data-rsvp-id="${ev.id}">
                  ${joined ? "✓ Recordatorio Guardado (Cancelar)" : "Apuntarme al Evento"}
                </button>
              </article>
            `;
          })
          .join("");

        timelineEl.querySelectorAll("[data-rsvp-id]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const id = btn.getAttribute("data-rsvp-id");
            const cur = readJSON(STORAGE_KEYS.RSVPS, []);
            const exists = cur.includes(id);
            const next = exists ? cur.filter((x) => x !== id) : [...cur, id];
            writeJSON(STORAGE_KEYS.RSVPS, next);
            showToast(exists ? "Reserva de evento cancelada." : "🎟️ ¡Plaza pre-reservada en tu agenda cervecera!");
            renderEvents();
          });
        });
      }

      document.querySelectorAll("[data-evt-filter]").forEach((btn) => {
        btn.addEventListener("click", () => {
          document.querySelectorAll("[data-evt-filter]").forEach((b) => b.classList.remove("active"));
          btn.classList.add("active");
          evtFilter = btn.getAttribute("data-evt-filter");
          renderEvents();
        });
      });

      renderEvents();
    }
  }

  /* ------------------------------------------------------------------------
     PÁGINA 04 (visitas.html): Mapa SVG Interactivo del Taproom + Reserva
     ------------------------------------------------------------------------ */
  function initTaproomBooking() {
    const mapNodes = document.querySelectorAll("[data-table-id]");
    const form = document.getElementById("taproom-booking-form");
    if (!form) return;

    const tableInput = document.getElementById("mesa-seleccionada");
    const tableInfo = document.getElementById("selected-table-info");
    const guestsInput = document.getElementById("asistentes");
    const packSelect = document.getElementById("modalidad");
    const includeFlightCheck = document.getElementById("include-flight");
    const priceDisplay = document.getElementById("live-booking-total");
    const flightSummaryBox = document.getElementById("booking-flight-preview");
    const ticketMount = document.getElementById("digital-ticket-mount");

    let selectedTableId = "M3";

    const PACK_PRICES = {
      taproom: 0,
      tour: 16,
      maridaje: 32,
      homebrew: 55
    };

    function selectTable(id) {
      const tbl = DATA.tables.find((t) => t.id === id);
      if (!tbl) return;
      if (tbl.status === "busy") {
        showToast("Esa mesa ya está reservada para esta noche. Elige una en verde.");
        return;
      }
      selectedTableId = tbl.id;
      mapNodes.forEach((node) => {
        node.classList.toggle("selected", node.getAttribute("data-table-id") === selectedTableId);
      });
      if (tableInput) tableInput.value = `${tbl.id} · ${tbl.name} (${tbl.zone})`;
      if (tableInfo) {
        tableInfo.textContent = `Seleccionada: ${tbl.name} · Zona ${tbl.zone} · Hasta ${tbl.seats} personas`;
      }
      updatePrice();
    }

    function updatePrice() {
      const guests = Math.max(1, parseInt(guestsInput.value || "2", 10));
      const packCost = PACK_PRICES[packSelect.value] || 0;
      const flightBeers = getFlightIds().map(getBeerById).filter(Boolean);
      const flightCost = includeFlightCheck && includeFlightCheck.checked
        ? flightBeers.reduce((a, b) => a + b.priceFlight, 0)
        : 0;

      const total = guests * packCost + flightCost;
      if (priceDisplay) {
        priceDisplay.textContent = total === 0 ? "Reserva de mesa gratuita (pago en barra)" : `${total.toFixed(2)} € estimado`;
      }
    }

    window.syncBookingFlightSummary = function () {
      if (!flightSummaryBox) return;
      const beers = getFlightIds().map(getBeerById).filter(Boolean);
      if (!beers.length) {
        flightSummaryBox.innerHTML = `<span style="color:var(--text-muted);">No tienes cervezas en tu Tabla de Cata ahora mismo. Puedes añadirlas en el <a href="catalogo.html" style="color:var(--accent-brass);text-decoration:underline;">Catálogo</a>.</span>`;
      } else {
        const sum = beers.reduce((a, b) => a + b.priceFlight, 0).toFixed(2);
        flightSummaryBox.innerHTML = `<strong>Tu Tabla de Cata (${beers.length}/4 · +${sum} €):</strong> ${beers.map((b) => b.name).join(" · ")}`;
      }
      updatePrice();
    };

    function renderTicket(booking) {
      if (!ticketMount || !booking) return;
      ticketMount.innerHTML = `
        <div class="booking-ticket" role="status">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.75rem;">
            <span class="mono-tag" style="color:var(--accent-hop);">✓ PASE DE RESERVA CONFIRMADO</span>
            <span class="mono-tag" style="background:var(--accent-brass);color:var(--bg-abyss);padding:0.15rem 0.55rem;border-radius:4px;font-weight:700;">${booking.code}</span>
          </div>
          <h3 style="font-family:var(--font-serif);font-size:1.35rem;margin-bottom:0.35rem;">${booking.name} · ${booking.guests} personas</h3>
          <p class="mono-tag" style="font-size:0.78rem;color:var(--text-secondary);margin-bottom:0.45rem;">
            📅 ${booking.date} · 🪑 ${booking.table}
          </p>
          <p style="font-size:0.86rem;color:var(--text-muted);">
            Experiencia: <strong style="color:var(--text-primary);">${booking.packLabel}</strong>
            ${booking.flightNames ? `<br>🍺 Tabla preparada al llegar: <strong style="color:var(--accent-brass);">${booking.flightNames}</strong>` : ""}
          </p>
        </div>
      `;
    }

    mapNodes.forEach((node) => {
      node.addEventListener("click", () => selectTable(node.getAttribute("data-table-id")));
    });

    [guestsInput, packSelect, includeFlightCheck].forEach((el) => {
      if (el) el.addEventListener("input", updatePrice);
      if (el) el.addEventListener("change", updatePrice);
    });

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const name = document.getElementById("nombre").value.trim();
      const date = document.getElementById("fecha").value;
      const guests = guestsInput.value;
      const packLabel = packSelect.options[packSelect.selectedIndex].text;
      const flightBeers = includeFlightCheck && includeFlightCheck.checked
        ? getFlightIds().map(getBeerById).filter(Boolean).map((b) => b.name).join(", ")
        : "";

      const booking = {
        code: "FORJA-" + Math.floor(1000 + Math.random() * 9000),
        name,
        date,
        guests,
        table: tableInput.value,
        packLabel,
        flightNames: flightBeers
      };

      writeJSON(STORAGE_KEYS.BOOKING, booking);
      renderTicket(booking);
      showToast(`🍻 ¡Mesa reservada! Código de pase: ${booking.code}`);
    });

    selectTable(selectedTableId);
    window.syncBookingFlightSummary();

    const lastBooking = readJSON(STORAGE_KEYS.BOOKING, null);
    if (lastBooking) renderTicket(lastBooking);
  }

  /* ------------------------------------------------------------------------
     Inicialización General al Cargar el DOM
     ------------------------------------------------------------------------ */
  document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll(".js-open-flight").forEach((btn) => {
      btn.addEventListener("click", openFlightDrawer);
    });

    // Cerrar LeftBar móvil al pulsar un subenlace interno (#ancla)
    const navToggle = document.getElementById("nav-toggle");
    document.querySelectorAll(".sidebar-subnav a").forEach((a) => {
      a.addEventListener("click", () => {
        if (navToggle) navToggle.checked = false;
      });
    });

    syncFlightUI();
    initHomeTapSimulator();
    initBrewLab();
    initCatalogExplorer();
    initEventsAndSommelier();
    initTaproomBooking();
  });
})();
