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
function setupNews() {
  const list = document.querySelector("#news .news-list");
  const stories = [...document.querySelectorAll("#news .news-feature")];
  if (!list || !stories.length) return;

  let selected = 0;
  const tabs = stories.map((story, index) => {
    const tab = el("button", "news-tab");
    tab.type = "button";
    tab.id = "news-tab-" + index;
    story.id = "news-story-" + index;
    tab.setAttribute("role", "tab");
    tab.setAttribute("aria-controls", story.id);
    tab.append(story.querySelector("time").cloneNode(true), story.querySelector("h3").textContent);
    story.setAttribute("role", "tabpanel");
    story.setAttribute("aria-labelledby", tab.id);
    story.tabIndex = 0;
    tab.addEventListener("click", () => selectStory(index));
    return tab;
  });

  function setActive(index, active) {
    tabs[index].setAttribute("aria-selected", String(active));
    tabs[index].tabIndex = active ? 0 : -1;
    stories[index].hidden = !active;
  }

  // A taller cover or a longer title can resize the rows after a click.
  function revealTab() {
    const tab = tabs[selected];
    const bottom = tab.offsetTop + tab.offsetHeight;
    if (tab.offsetTop < list.scrollTop) list.scrollTop = tab.offsetTop;
    else if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight;
  }

  function selectStory(index, navigating = false) {
    if (index !== selected) {
      setActive(selected, false);
      const details = stories[selected].querySelector("details");
      if (details) details.open = false;
      selected = index;
      setActive(selected, true);
    }
    revealTab();
    if (navigating) {
      tabs[index].focus({preventScroll: true});
      tabs[index].scrollIntoView({block: "nearest"});
    } else if (stories[index].getBoundingClientRect().top < 0) {
      stories[index].scrollIntoView({block: "start"});
    }
  }

  list.addEventListener("keydown", event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    let index;
    switch (event.key) {
      case "ArrowUp": index = (selected + tabs.length - 1) % tabs.length; break;
      case "ArrowDown": index = (selected + 1) % tabs.length; break;
      case "Home": index = 0; break;
      case "End": index = tabs.length - 1; break;
      default: return;
    }
    event.preventDefault();
    selectStory(index, true);
  });
  tabs.forEach((tab, index) => setActive(index, index === selected));
  list.replaceChildren(...tabs);
  list.hidden = false;
  if ("ResizeObserver" in window) {
    new ResizeObserver(() => {
      if (list.contains(document.activeElement)) revealTab();
    }).observe(list);
  }
}
setupNews();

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
const playerDownload = new URL(releaseButtons[0].href);
const releaseInfoUrl = new URL("latest.json", playerDownload);
const releaseRefreshMs = 60 * 1000;
let lastReleaseCheck = -Infinity;
let checkingRelease = false;

async function refreshRelease() {
  const now = performance.now();
  if (document.hidden || checkingRelease || now - lastReleaseCheck < releaseRefreshMs) return;
  lastReleaseCheck = now;
  checkingRelease = true;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);
  try {
    // Pages can cache the manifest for ten minutes. Share one fresh URL per refresh interval.
    releaseInfoUrl.searchParams.set("t", String(Math.floor(Date.now() / releaseRefreshMs)));
    const response = await fetch(releaseInfoUrl, {
      cache: "no-cache", credentials: "omit", signal: controller.signal
    });
    if (!response.ok) return;
    const {version, size} = await response.json();
    if (typeof version !== "string" || !/^\d+\.\d+\.\d+$/.test(version) ||
        !Number.isSafeInteger(size) || size <= 0) return;

    const url = new URL(playerDownload);
    url.searchParams.set("v", version);
    for (const link of releaseButtons) link.href = url.href;
    const megabytes = (size / 1048576).toLocaleString("ru-RU", {maximumFractionDigits: 1});
    byId("file-info").textContent = "v" + version + " · " + megabytes + " МБ";
  } catch {
    // The permanent download link also works without the version label.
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
