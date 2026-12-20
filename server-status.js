(() => {
  "use strict";

  const query = "https://api.qgshosting.com/status/index.php/source/31.25.241.197:26900";
  const key = "risen:7dtd:status:v1";
  const interval = 1000;
  const freshFor = 10000;
  const keepFor = 60000;
  let latest, timer, active;
  let failures = 0;
  let expiry;
  let lastCapacity;

  function counts({ online, max }) {
    return Number.isSafeInteger(online) && Number.isSafeInteger(max) &&
      online >= 0 && max > 0 && online <= max;
  }

  function readCache() {
    try {
      const saved = JSON.parse(localStorage.getItem(key));
      if (saved && Number.isSafeInteger(saved.at) && saved.at <= Date.now() &&
          saved.at > (latest?.at ?? 0) && (saved.offline === true || counts(saved))) {
        latest = saved;
      }
    } catch { /* Storage may be disabled. Keep the in-memory result. */ }
  }

  function render() {
    const badge = document.getElementById("server-status");
    const label = badge?.querySelector("span");
    const count = badge?.querySelector("b");
    if (!label || !count) return; // The script can start before the header is parsed.

    const age = latest ? Date.now() - latest.at : Infinity;
    let state = failures > 1 ? "unknown" : "pending";
    let title = state === "unknown" ? "Нет данных" : "Проверка…";
    let players = "";
    if (latest && age >= 0 && age < (latest.offline ? freshFor : keepFor)) {
      if (latest.offline) {
        state = "offline";
        title = "Офлайн";
      } else {
        state = age < freshFor ? "online" : "stale";
        title = state === "online" ? "Онлайн" : "Было";
        players = latest.online + " / " + latest.max;
      }
    }

    clearTimeout(expiry);
    if (state === "online" || state === "offline" || state === "stale") {
      expiry = setTimeout(render, (state === "stale" ? keepFor : freshFor) - age);
    }
    if (badge.dataset.state === state && label.textContent === title && count.textContent === players) return;
    badge.dataset.state = state;
    badge.title = state === "stale" ? "Последний известный онлайн. Обновляем данные…" : "Статус сервера";
    label.textContent = title;
    count.textContent = players;
    if (players && latest.max !== lastCapacity) {
      lastCapacity = latest.max;
      badge.dispatchEvent(new CustomEvent("server-capacity", { detail: lastCapacity }));
    }
  }

  // GitHub Pages cannot make A2S queries. Both routes read the same QGS status.
  const routes = [
    "https://allorigins.hexlet.app/get?disableCache=true&url=" + encodeURIComponent(query),
    "https://proxy.cors.dev/" + query
  ];
  const retryAt = [0, 0];
  let preferred = 0;

  async function request(route, signal) {
    if (retryAt[route] > Date.now()) throw new Error("Cooling down");
    const response = await fetch(routes[route],
      { signal, cache: "no-store", credentials: "omit", referrerPolicy: "no-referrer" });
    if (response.status === 429) {
      const wait = response.headers.get("Retry-After");
      retryAt[route] = (/^\d+$/.test(wait) ? Date.now() + Number(wait) * 1000 : Date.parse(wait)) || Date.now() + 10000;
      throw new Error("Rate limited");
    }
    let status = response.status;
    let data = await response.json();
    if (route === 0) {
      if (!response.ok || data.status?.url !== query || typeof data.contents !== "string") {
        throw new Error("Invalid status envelope");
      }
      status = data.status.http_code;
      if (status === 429) {
        // The upstream service is rate limiting, so pause both routes.
        retryAt.fill(Date.now() + 10000);
        throw new Error("Upstream rate limited");
      }
      data = JSON.parse(data.contents);
    }
    if (status === 503 && data.status === "offline" &&
        (!data.address || data.address === "31.25.241.197") &&
        (!data.port || Number(data.port) === 26900)) return { offline: true };
    if (status !== 200 || data.status !== "online" || data.address !== "31.25.241.197" ||
        Number(data.port) !== 26900 || data.game_name !== "7DTD" || !counts(data.players ?? {})) {
      throw new Error("Invalid server status");
    }
    return { online: data.players.online, max: data.players.max };
  }

  async function poll(signal) {
    // Start the backup only on failure or a slow response. Remember the faster route.
    const first = preferred;
    const primary = request(first, signal);
    const backup = new Promise(resolve => {
      const timer = setTimeout(resolve, 1500);
      const start = () => { clearTimeout(timer); resolve(); };
      primary.catch(start);
      signal.addEventListener("abort", start, { once: true });
    }).then(() => {
      if (signal.aborted) throw new Error("Cancelled");
      return request(1 - first, signal);
    });
    const winner = await Promise.any([
      primary.then(result => ({ route: first, result })),
      backup.then(result => ({ route: 1 - first, result }))
    ]);
    if (!signal.aborted) preferred = winner.route;
    return winner.result;
  }

  async function refresh() {
    if (active || document.hidden) return;
    clearTimeout(timer);
    readCache();
    render();

    const job = active = new AbortController();
    const started = performance.now();
    const timeout = setTimeout(() => job.abort(), 7000);
    try {
      const result = await poll(job.signal);
      if (active !== job) return;
      latest = { ...result, at: Date.now() };
      failures = 0;
      try { localStorage.setItem(key, JSON.stringify(latest)); } catch { /* Optional. */ }
    } catch {
      if (active === job) failures++;
    } finally {
      clearTimeout(timeout);
      job.abort();
      if (active === job) {
        active = null;
        render();
        const delay = failures ? Math.min(10000, interval * 2 ** (failures - 1)) :
          Math.max(100, interval - (performance.now() - started));
        timer = setTimeout(refresh, delay);
      }
    }
  }

  function stop() {
    clearTimeout(timer);
    clearTimeout(expiry);
    active?.abort();
    active = null;
  }

  document.addEventListener("visibilitychange", () => document.hidden ? stop() : refresh());
  window.addEventListener("pagehide", stop);
  window.addEventListener("pageshow", event => { if (event.persisted) refresh(); });
  window.addEventListener("online", refresh);
  window.addEventListener("storage", event => {
    if (event.key !== key || !event.newValue || document.hidden) return;
    readCache();
    render();
    // Another tab is already polling. Take over if it stops updating.
    if (!active) {
      clearTimeout(timer);
      timer = setTimeout(refresh, interval * 2);
    }
  });
  if (document.readyState === "loading") {
    document.addEventListener("readystatechange", render, { once: true });
  }
  document.addEventListener("DOMContentLoaded", () => {
    // site.js subscribes after parsing the catalog. Replay an early cached capacity.
    if (lastCapacity && Date.now() - latest.at < keepFor && !latest.offline) {
      document.getElementById("server-status")?.dispatchEvent(
        new CustomEvent("server-capacity", { detail: latest.max }));
    }
    render();
  }, { once: true });
  refresh();
})();
