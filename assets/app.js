const state = {
  filter: "all",
  query: "",
  catalog: null,
  detailPlat: "",
};

const $ = (sel) => document.querySelector(sel);

function formatTime(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour12: false,
    timeZone: "Asia/Shanghai",
  }).format(d);
}

function platformMatch(app, filter) {
  const p = app.platforms || [];
  if (filter === "all") return true;
  if (filter === "ios") return p.includes("ios");
  if (filter === "harmony") return p.includes("harmony");
  if (filter === "both") return p.includes("ios") && p.includes("harmony");
  return true;
}

function textMatch(app, query) {
  if (!query) return true;
  const q = query.toLowerCase();
  const listings = app.listings || {};
  const hay = [
    app.name,
    app.summary,
    listings.ios?.description,
    listings.ios?.name,
    listings.harmony?.description,
    listings.harmony?.name,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  return hay.includes(q);
}

function escapeHtml(s) {
  return String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function iconHtml(app, size) {
  const src = app.icon || app.listings?.ios?.icon || app.listings?.harmony?.icon;
  if (src) {
    return `<div class="icon" aria-hidden="true"><img src="${escapeHtml(src)}" alt="" width="${size}" height="${size}" referrerpolicy="no-referrer" /></div>`;
  }
  const ch = (app.name || "?").trim().charAt(0) || "?";
  return `<div class="icon" aria-hidden="true">${escapeHtml(ch)}</div>`;
}

function badges(app) {
  const p = app.platforms || [];
  const bits = [];
  if (app.status === "unpublished" || app.statusLabel) {
    bits.push(`<span class="badge warn">${escapeHtml(app.statusLabel || "未上架 · 提供 TestFlight")}</span>`);
  }
  if (p.includes("ios") && app.downloads?.ios) bits.push(`<span class="badge">iOS</span>`);
  if (p.includes("harmony") && app.downloads?.harmony) bits.push(`<span class="badge harmony">鸿蒙</span>`);
  if (app.downloads?.testflight) bits.push(`<span class="badge">TestFlight</span>`);
  const china = app.chinaMainland;
  if (china?.label) {
    bits.push(
      `<span class="badge ${china.available ? "cn-yes" : "cn-no"}">${escapeHtml(china.label)}</span>`
    );
  }
  return bits.join("");
}

function links(app) {
  const d = app.downloads || {};
  const items = [];
  if (d.testflight) {
    items.push(`<a class="primary" href="${escapeHtml(d.testflight)}" target="_blank" rel="noopener noreferrer">TestFlight 下载</a>`);
  }
  if (d.ios) {
    items.push(`<a class="${d.testflight ? "" : "primary"}" href="${escapeHtml(d.ios)}" target="_blank" rel="noopener noreferrer">App Store 下载</a>`);
  }
  if (d.harmony) {
    items.push(`<a href="${escapeHtml(d.harmony)}" target="_blank" rel="noopener noreferrer">华为应用市场</a>`);
  }
  return items.join("");
}

function shotsHtml(urls, name) {
  const shots = (urls || []).filter(Boolean);
  if (!shots.length) return "";
  return `<div class="shots">${shots
    .map(
      (u, i) =>
        `<a href="${escapeHtml(u)}" target="_blank" rel="noopener noreferrer" aria-label="${escapeHtml(name)} 截图 ${i + 1}"><img src="${escapeHtml(u)}" alt="${escapeHtml(name)} 截图 ${i + 1}" loading="lazy" height="280" referrerpolicy="no-referrer" /></a>`
    )
    .join("")}</div>`;
}

function currentRoute() {
  const hash = (location.hash || "#/").replace(/^#/, "");
  const m = hash.match(/^\/app\/([^/?#]+)/);
  return m ? { view: "detail", id: decodeURIComponent(m[1]) } : { view: "list" };
}

function visibleApps() {
  return (state.catalog?.apps || []).filter(
    (a) => platformMatch(a, state.filter) && textMatch(a, state.query)
  );
}

function renderList() {
  const list = $("#list");
  const apps = visibleApps();
  if (!apps.length) {
    list.innerHTML = `<div class="empty">没有匹配的应用。试试清空搜索，或换一个平台筛选。</div>`;
    return;
  }
  list.innerHTML = apps
    .map(
      (app) => `
      <a class="card" href="#/app/${encodeURIComponent(app.id)}">
        ${iconHtml(app, 76)}
        <div class="card-body">
          <h2>${escapeHtml(app.name || "未命名应用")}</h2>
          <p class="summary">${escapeHtml(app.summary || "暂无简介")}</p>
          <div class="badges">${badges(app)}</div>
        </div>
      </a>`
    )
    .join("");
}

function listingFor(app, plat) {
  const listings = app.listings || {};
  if (plat && listings[plat]) return listings[plat];
  return listings.ios || listings.harmony || null;
}

function renderDetail(app) {
  const detail = $("#detail");
  const plats = ["ios", "harmony"].filter((p) => app.listings?.[p]);
  if (!state.detailPlat || !plats.includes(state.detailPlat)) {
    state.detailPlat = plats[0] || "";
  }
  const listing = listingFor(app, state.detailPlat);
  const desc =
    listing?.description || app.summary || "暂无商店简介。可通过下方商店页面查看最新介绍。";
  const tabs =
    plats.length > 1
      ? `<div class="tabs" role="tablist" aria-label="商店平台">${plats
          .map(
            (p) =>
              `<button type="button" role="tab" data-plat="${p}" aria-pressed="${String(p === state.detailPlat)}">${p === "ios" ? "App Store" : "华为应用市场"}</button>`
          )
          .join("")}</div>`
      : "";
  detail.innerHTML = `
    <a class="back" href="#/">返回全部应用</a>
    <div class="detail-hero">
      ${iconHtml(app, 96)}
      <div class="detail-copy">
        <h1>${escapeHtml(app.name || "未命名应用")}</h1>
        <p class="updated">更新 ${formatTime(app.updatedAt)}</p>
        <div class="badges">${badges(app)}</div>
        <div class="actions">${links(app)}</div>
      </div>
    </div>
    ${tabs}
    <div class="panel">
      <p class="source-note">${escapeHtml(listing?.sourceNote || "介绍来自应用商店公开页面")}</p>
      <p class="listing-desc">${escapeHtml(desc)}</p>
      ${shotsHtml(listing?.screenshots, app.name || "应用")}
    </div>`;
  detail.querySelectorAll("[data-plat]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.detailPlat = btn.getAttribute("data-plat");
      renderDetail(app);
    });
  });
}

function render() {
  if (!state.catalog) return;
  const route = currentRoute();
  const intro = $("#intro");
  const toolbar = $("#toolbar");
  const list = $("#list");
  const detail = $("#detail");
  if (route.view === "detail") {
    const app = (state.catalog.apps || []).find((a) => a.id === route.id);
    intro.hidden = true;
    toolbar.hidden = true;
    list.hidden = true;
    detail.hidden = false;
    if (!app) {
      detail.innerHTML = `<a class="back" href="#/">返回全部应用</a><div class="empty">没有找到这款应用。</div>`;
      document.title = "未找到应用 · AppTool";
      return;
    }
    renderDetail(app);
    document.title = `${app.name || "应用"} · AppTool`;
    return;
  }
  intro.hidden = false;
  toolbar.hidden = false;
  list.hidden = false;
  detail.hidden = true;
  detail.innerHTML = "";
  document.title = `${state.catalog.brand?.name || "AppTool"} · 全栈工程师作品集`;
  renderList();
}

function bindToolbar() {
  document.querySelectorAll("[data-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.filter = btn.getAttribute("data-filter");
      document.querySelectorAll("[data-filter]").forEach((b) => {
        b.setAttribute("aria-pressed", String(b === btn));
      });
      render();
    });
  });
  $("#search").addEventListener("input", (e) => {
    state.query = e.target.value.trim();
    render();
  });
  window.addEventListener("hashchange", () => {
    state.detailPlat = "";
    render();
    window.scrollTo(0, 0);
  });
}

function appleIdFromApp(app) {
  const listed = app.listings?.ios?.appleId;
  if (listed) return String(listed);
  const url = app.downloads?.ios || "";
  const m = url.match(/\/id(\d+)/);
  return m ? m[1] : null;
}

function storeCountryFromApp(app) {
  const listed = app.listings?.ios?.storeCountry;
  if (listed) return String(listed).toLowerCase();
  const url = app.downloads?.ios || "";
  const m = url.match(/apps\.apple\.com\/([a-z]{2})\//i);
  return (m ? m[1] : "us").toLowerCase();
}

function itunesJsonp(ids, country) {
  return new Promise((resolve, reject) => {
    const cb = `itunesCb${Date.now()}${Math.random().toString(36).slice(2)}`;
    const script = document.createElement("script");
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error("itunes timeout"));
    }, 10000);
    function cleanup() {
      clearTimeout(timer);
      try {
        delete window[cb];
      } catch {
        window[cb] = undefined;
      }
      script.remove();
    }
    window[cb] = (data) => {
      cleanup();
      resolve(data);
    };
    script.onerror = () => {
      cleanup();
      reject(new Error("itunes jsonp"));
    };
    script.src = `https://itunes.apple.com/lookup?id=${ids.join(",")}&country=${country}&callback=${cb}`;
    document.head.appendChild(script);
  });
}

async function itunesLookup(ids, country) {
  if (!ids.length) return [];
  const url = `https://itunes.apple.com/lookup?id=${ids.join(",")}&country=${country}`;
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error("itunes http");
    const data = await res.json();
    return data.results || [];
  } catch {
    const data = await itunesJsonp(ids, country);
    return data.results || [];
  }
}

function applyItunesResult(app, result) {
  const listing = app.listings?.ios;
  if (!listing || !result) return;
  if (result.artworkUrl512) {
    listing.icon = result.artworkUrl512;
    app.icon = result.artworkUrl512;
  }
  const shots = result.screenshotUrls?.length
    ? result.screenshotUrls
    : result.ipadScreenshotUrls;
  if (shots?.length) listing.screenshots = shots;
  if (result.description) {
    listing.description = result.description;
    if (!app.summary) app.summary = result.description;
  }
}

async function enrichIosFromAppStore(catalog) {
  const groups = new Map();
  for (const app of catalog.apps || []) {
    if (!app.listings?.ios || !app.downloads?.ios) continue;
    const id = appleIdFromApp(app);
    if (!id) continue;
    const country = storeCountryFromApp(app);
    if (!groups.has(country)) groups.set(country, []);
    groups.get(country).push({ id, app });
  }
  const jobs = [];
  for (const [country, items] of groups) {
    const unique = [...new Map(items.map((x) => [x.id, x])).values()];
    for (let i = 0; i < unique.length; i += 20) {
      const chunk = unique.slice(i, i + 20);
      jobs.push(
        itunesLookup(
          chunk.map((x) => x.id),
          country
        )
          .then((results) => {
            const byId = new Map(results.map((r) => [String(r.trackId), r]));
            for (const item of chunk) applyItunesResult(item.app, byId.get(item.id));
          })
          .catch(() => {})
      );
    }
  }
  await Promise.all(jobs);
}

async function boot() {
  bindToolbar();
  const res = await fetch("./data/catalog.json", { cache: "no-store" });
  if (!res.ok) throw new Error("catalog.json missing");
  state.catalog = await res.json();
  const brand = state.catalog.brand || {};
  const stats = state.catalog.stats || {};
  $("#brand").textContent = brand.name || "AppTool";
  $("#tagline").textContent =
    "独立完成多款 iOS / 鸿蒙应用上架与迭代。点开任意一款，查看介绍、截图和下载入口。";
  $("#stat-products").textContent = String(stats.products ?? "—");
  $("#stat-ios").textContent = String(stats.ios ?? "—");
  $("#stat-harmony").textContent = String(stats.harmony ?? "—");
  $("#stat-ios-cn").textContent = String(stats.iosChinaMainland ?? "—");
  $("#generated-at").textContent = formatTime(state.catalog.updatedAt);
  render();
  try {
    await enrichIosFromAppStore(state.catalog);
    render();
  } catch {
    // Keep catalog fallback images.
  }
}

boot().catch((err) => {
  $("#list").innerHTML = `<div class="empty">加载失败：${escapeHtml(err.message)}。请刷新页面重试。</div>`;
});
