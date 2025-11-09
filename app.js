// app.js
(function () {
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));

  const welcome = $("#welcome");
  const topbar = $("#topbar");
  const layout = $("#layout");
  const footer = $("#footer");
  const enterBtn = $("#enterBtn");

  const districtSel = $("#district");
  const countInput = $("#count");
  const patrolList = $("#patrolList");
  const routeFrame = $("#routeFrame");
  const viewerHeader = $("#viewerHeader");
  const prevBtn = $("#prevBtn");
  const nextBtn = $("#nextBtn");
  const showCombinedBtn = $("#showCombined");
  const form = $("#configForm");

  const API = "https://back-python-f73p.onrender.com";

  let current = 1;
  let k = 0;
  let district = "chorrillos";

  // === Infra de reintento =====================================================
  let currentAbort = null;

  function delay(ms) {
    return new Promise((res) => setTimeout(res, ms));
  }

  /**
   * Espera hasta que la URL responda 2xx (HEAD/GET), reintentando con backoff.
   * - backoff inicial: 500ms; factor 1.8; máx 5s
   * - sin tiempo límite duro: reintenta hasta éxito o cancelación
   */
  async function waitUntilAvailable(url, { method = "HEAD" } = {}) {
    // Cancelar cualquier espera previa
    if (currentAbort) currentAbort.abort();
    currentAbort = new AbortController();
    const { signal } = currentAbort;

    let attempt = 0;
    let backoff = 500;

    // Algunos servidores no manejan bien HEAD; si falla, probamos GET sin cache
    const methods = method === "HEAD" ? ["HEAD", "GET"] : [method, "GET"];

    while (true) {
      attempt++;
      for (const m of methods) {
        try {
          const resp = await fetch(url + `?t=${Date.now()}`, {
            method: m,
            cache: "no-store",
            signal
          });
          if (resp.ok) return; // 2xx => listo
        } catch (_) {
          // ignorar (red, CORS local, etc.)
        }
      }

      // Esperar y aumentar backoff
      await delay(backoff);
      backoff = Math.min(Math.floor(backoff * 1.8), 5000);
      // Si durante la espera se cambió de ruta, se abortará y salimos
      if (signal.aborted) throw new Error("retry-cancelled");
    }
  }

  async function setIframeWhenReady(url, titleText) {
    viewerHeader.textContent = titleText + " — generando…";
    try {
      await waitUntilAvailable(url, { method: "HEAD" });
      // Si no fue cancelado, colocar src definitivo
      routeFrame.src = url + `?t=${Date.now()}`;
      viewerHeader.textContent = titleText;
    } catch (e) {
      // Si fue cancelado por navegación, no mostrar error
      if (String(e && e.message) !== "retry-cancelled") {
        viewerHeader.textContent = titleText + " — error de red";
      }
    }
  }

  // === UI helper ==============================================================
  function setActiveItem(i) {
    $$(".patrol-item").forEach((li) =>
      li.classList.toggle("active", Number(li.dataset.i) === i)
    );
  }

  function patrolPath(i) {
    return `${API}/files/out_runs/${district}/patrol_${i}.html`;
  }

  function combinedPath() {
    return `${API}/files/out_runs/${district}/combined.html`;
  }

  function loadPatrol(i) {
    current = i;
    setActiveItem(i);
    const title = `Distrito: ${district} — Patrulla ${i}`;
    const url = patrolPath(i);
    // No asignamos directamente el src; esperamos a que exista (reintentos)
    setIframeWhenReady(url, title);
  }

  function showCombined() {
    const title = `Distrito: ${district} — Mapa combinado`;
    const url = combinedPath();
    setIframeWhenReady(url, title);
  }

  function buildList() {
    patrolList.innerHTML = "";
    for (let i = 1; i <= k; i++) {
      const li = document.createElement("button");
      li.type = "button";
      li.className = "patrol-item";
      li.dataset.i = String(i);
      li.innerHTML = `<span class="pill">#${i}</span> <span>patrol_${i}.html</span>`;
      li.addEventListener("click", () => loadPatrol(i));
      patrolList.appendChild(li);
    }
    setActiveItem(current);
  }

  // === Eventos ================================================================
  enterBtn.addEventListener("click", () => {
    welcome.style.display = "none";
    topbar.style.display = "";
    layout.style.display = "grid";
    footer.style.display = "";
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    district = districtSel.value.trim();
    k = Math.max(15, Math.min(80, parseInt(countInput.value || "15", 10)));
    current = 1;

    const res = await fetch(`${API}/api/run`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ district, k }),
    })
      .then((r) => r.json())
      .catch(() => ({ ok: false, error: "No se pudo conectar con el backend" }));

    if (!res.ok) {
      alert(res.error || "Error");
      return;
    }

    buildList();
    loadPatrol(1);
  });

  prevBtn.addEventListener("click", () => {
    if (!k) return;
    const i = current <= 1 ? k : current - 1;
    loadPatrol(i);
  });

  nextBtn.addEventListener("click", () => {
    if (!k) return;
    const i = current >= k ? 1 : current + 1;
    loadPatrol(i);
  });

  showCombinedBtn.addEventListener("click", showCombined);
})();
