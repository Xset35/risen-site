"use strict";

const byId = id => document.getElementById(id);
const data = window.risenCatalog;
const mods = data.mods;
const picks = [
  {id:"project-z", title:"Project Z", category:"Выживание", description:"Особые заражённые, контракты и новые механики выживания.", tips:["Ищи контрактные предметы. Прочитанный контракт появится в журнале заданий.","У боссов и мини-боссов свои атаки и эффекты. Подбирай снаряжение под противника."]},
  {id:"stashnet", title:"Сеть хранения", category:"Предметы и крафт", description:"Храни запасы на дисках и открывай сеть базы через терминал."},
  {id:"BdubsVehicles", title:"Транспорт Bdub", category:"Транспорт", description:"Собери мотоцикл или внедорожник для вылазок за пределы базы."}
];
function el(tag, className, value) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (value !== undefined) node.textContent = value;
  return node;
}
function icon(id) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns,"svg");
  const use = document.createElementNS(ns,"use");
  use.setAttribute("href","#i-"+id);
  svg.setAttribute("aria-hidden","true");
  svg.append(use);
  return svg;
}
// Size the closed summaries from the independent left column so an answer adds space only below its button.
const questions = document.querySelector(".questions");
if ("ResizeObserver" in window) {
  const intro = document.querySelector(".help-intro-content");
  new ResizeObserver(() => {
    const rows = questions.childElementCount;
    const rowHeight = (intro.getBoundingClientRect().height - questions.clientTop) / rows;
    const border = parseFloat(getComputedStyle(questions.firstElementChild).borderBottomWidth);
    questions.style.setProperty("--faq-summary-height", (rowHeight - border) + "px");
  }).observe(intro);
}

const releaseButtons = [...document.querySelectorAll("a[data-download]")];
const latestDownload = releaseButtons[0].href;
const latestPage = latestDownload.slice(0, latestDownload.lastIndexOf("/download/"));
const releaseApi = "https://api.github.com/repos/Xset35/RISEN-Launcher/releases/latest";
const releaseRefreshMs = 5 * 60 * 1000;
let lastReleaseCheck = -Infinity;
let checkingRelease = false;

function displayRelease(info, url = latestDownload, label = "Скачать лаунчер") {
  byId("file-info").textContent = info;
  for (const link of releaseButtons) {
    link.href = url;
    link.lastChild.textContent = label;
    if (url === "downloads/RisenLauncher.exe") link.download = "RisenLauncher.exe";
    else link.removeAttribute("download");
  }
}

function versionLabel(tag) {
  const version = tag.replace(/^(?:launcher[-_])?v?\.?(?=\d)/i, "")
    .replace(/^(\d+\.\d+\.\d+)\.0$/, "$1");
  return /^\d/.test(version) ? "v" + version : version;
}

async function refreshRelease() {
  const now = performance.now();
  if (document.hidden || checkingRelease || now - lastReleaseCheck < releaseRefreshMs) return;
  lastReleaseCheck = now;
  checkingRelease = true;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);
  try {
    const response = await fetch(releaseApi, {
      cache: "no-cache", credentials: "omit", signal: controller.signal
    });
    if (!response.ok) throw new Error("Release metadata unavailable");
    const release = await response.json();
    if (typeof release.tag_name !== "string" || !release.tag_name || !Array.isArray(release.assets)) {
      throw new Error("Invalid release metadata");
    }
    const asset = release.assets.find(file => file.name === "RisenLauncher.exe" && file.state === "uploaded");
    const version = versionLabel(release.tag_name);
    if (asset) {
      const size = (asset.size / 1048576).toLocaleString("ru-RU", {maximumFractionDigits: 1});
      displayRelease(version + " · " + size + " МБ");
    } else {
      displayRelease(version + " · файл лаунчера пока не прикреплён", latestPage, "Открыть релиз");
    }
  } catch {
    const localPreview = location.protocol === "file:" || ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
    if (localPreview) {
      displayRelease("Локальная копия · " + versionLabel(data.release.version) + " · " + data.release.size + " МБ", "downloads/RisenLauncher.exe");
    } else {
      displayRelease("Последний релиз на GitHub");
    }
  } finally {
    clearTimeout(timeout);
    checkingRelease = false;
  }
}
refreshRelease();
document.addEventListener("visibilitychange", refreshRelease);
window.addEventListener("pageshow", refreshRelease);
window.setInterval(refreshRelease, releaseRefreshMs);
function openDialog(dialog) {
  dialog.showModal();
  document.body.classList.add("modal-open");
}
for (const dialog of document.querySelectorAll("dialog")) {
  dialog.querySelector("[data-close]").addEventListener("click",()=>dialog.close());
  dialog.addEventListener("close",()=>{
    document.body.classList.toggle("modal-open", Boolean(document.querySelector("dialog[open]")));
  });
  dialog.addEventListener("click",event=>{
    if (event.target !== dialog) return;
    const box=dialog.getBoundingClientRect();
    if(event.clientX<box.left || event.clientX>box.right || event.clientY<box.top || event.clientY>box.bottom) dialog.close();
  });
}
function showMod(pick, entry) {
  byId("mod-photo").src=entry.image;
  byId("mod-category").textContent=pick.category;
  byId("mod-title").textContent=pick.title;
  byId("mod-description").textContent=pick.id==="project-z" ? pick.description : entry.description;
  byId("mod-tips").replaceChildren(...(pick.tips || entry.tips).map(tip=>el("li","",tip)));
  openDialog(byId("mod-dialog"));
}
for (const pick of picks) {
  const entry = mods.find(mod=>mod.id===pick.id);
  const card=el("button","card");
  card.type="button";
  card.setAttribute("aria-label","Подробнее о модификации «"+pick.title+"»");
  const img=el("img","card-image");
  img.src=entry.image; img.width=1200; img.height=400; img.loading="lazy";
  img.alt="";
  const body=el("span","card-body");
  const heading=el("span","card-line");
  heading.append(el("span","card-category",pick.category),icon("external"));
  body.append(heading,el("span","card-title",pick.title),el("span","card-desc",pick.description));
  card.append(img,body);
  card.addEventListener("click",()=>showMod(pick,entry));
  byId("featured").append(card);
}
const catalogButton = byId("open-catalog");
catalogButton.textContent="Весь каталог";
catalogButton.append(el("span","count",String(mods.length)),icon("arrow"));
const categories=[...new Set(mods.flatMap(mod=>[mod.category,...(mod.topics || []).map(topic=>topic.category)]))].sort((a,b)=>a.localeCompare(b,"ru"));
for (const category of categories) {
  const option = el("option","",category);
  option.value=category;
  byId("category").append(option);
}
function fold(value) {
  return value.toLocaleLowerCase("ru").replace(/ё/g,"е");
}
function filterCatalog() {
  const query=fold(byId("search").value.trim());
  const category=byId("category").value;
  function matchesText(entry) {
    return fold([entry.id, entry.title, entry.category, entry.description].join(" ")).includes(query);
  }
  const entries = [];
  for (const mod of mods) {
    const parentCategory = !category || mod.category === category;
    const parentText = matchesText(mod);
    const topics = (mod.topics || []).filter(topic =>
      (parentCategory || topic.category === category) && (parentText || matchesText(topic)));
    if ((parentCategory && parentText) || topics.length) entries.push({mod, topics});
  }
  byId("results").textContent=entries.length ? "Найдено: "+entries.length+" из "+mods.length : "По этому запросу модификаций нет. Попробуй изменить поиск или категорию.";
  const rows=entries.map(({mod, topics})=>{
    const detail=el("details");
    const title=el("summary","",mod.title);
    detail.append(title,el("small","",mod.category),el("p","",mod.description));
    detail.addEventListener("toggle", function showBanner() {
      if (!detail.open) return;
      const image = el("img", "catalog-banner");
      image.width = 960;
      image.height = 320;
      image.alt = "";
      image.src = mod.image;
      title.after(image);
      detail.removeEventListener("toggle", showBanner);
    });
    for(const tip of mod.tips) detail.append(el("p","",tip));
    if (topics.length) {
      const sections = el("div", "catalog-topics");
      for (const topic of topics) {
        const section = el("details");
        section.append(el("summary", "", topic.title), el("p", "", topic.description));
        for (const tip of topic.tips) section.append(el("p", "", tip));
        sections.append(section);
      }
      detail.append(sections);
    }
    return detail;
  });
  byId("catalog-items").replaceChildren(...rows);
  byId("catalog-items").scrollTop=0;
}
catalogButton.addEventListener("click",()=>{
  filterCatalog(); openDialog(byId("catalog-dialog")); byId("search").focus();
});
byId("search").addEventListener("input",filterCatalog);
byId("category").addEventListener("change",filterCatalog);

const copy=byId("copy-address");
copy.addEventListener("click",async()=>{
  const address=byId("server-address");
  try {
    await navigator.clipboard.writeText(address.textContent);
    byId("copy-status").textContent="Адрес скопирован";
  } catch {
    const range=document.createRange();range.selectNodeContents(address);
    const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);
    byId("copy-status").textContent="Адрес выделен для копирования";
  }
});