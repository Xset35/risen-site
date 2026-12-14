(() => {
  const badge = document.getElementById("server-status");
  const label = badge.querySelector("span");
  const count = badge.querySelector("b");
  // GitHub Pages cannot send UDP. QGS queries the same A2S port as the launcher.
  const url = "https://proxy.cors.dev/https://api.qgshosting.com/status/index.php/source/31.25.241.197:26900";
  let pending = false;

  function show(state, title, players = "") {
    badge.dataset.state = state;
    if (label.textContent !== title) label.textContent = title;
    if (count.textContent !== players) count.textContent = players;
  }

  async function refresh() {
    if (document.hidden || pending) return;
    pending = true;
    const request = new AbortController();
    const timeout = setTimeout(() => request.abort(), 4500);
    try {
      const response = await fetch(url, { signal: request.signal, cache: "no-store", credentials: "omit" });
      const data = await response.json();
      if (response.status === 503 && data.status === "offline") {
        show("offline", "Офлайн");
        return;
      }
      if (!response.ok || data.status !== "online" || data.address !== "31.25.241.197" ||
          Number(data.port) !== 26900 || data.game_name !== "7DTD") throw new Error("Invalid server status");
      const { online, max } = data.players ?? {};
      const validCount = Number.isSafeInteger(online) && Number.isSafeInteger(max) && online >= 0 && max > 0 && online <= max;
      show("online", "Онлайн", validCount ? `${online} / ${max}` : "");
      if (validCount) badge.dispatchEvent(new CustomEvent("server-capacity", { detail: max }));
    } catch {
      show("unknown", "Нет данных");
    } finally {
      clearTimeout(timeout);
      pending = false;
    }
  }

  refresh();
  setInterval(refresh, 5000);
  document.addEventListener("visibilitychange", refresh);
})();
