"use strict";

const search = document.querySelector("#rule-query");
const clearSearch = document.querySelector("#rule-clear");
const result = document.querySelector(".rule-result");
const normalize = text => text.toLocaleLowerCase("ru").replaceAll("ё", "е").trim();
const groups = Array.from(document.querySelectorAll(".rule-group"), element => ({
  element,
  title: normalize(element.querySelector("summary span").textContent),
  count: element.querySelector("summary small"),
  rows: Array.from(element.querySelectorAll("dl > div"), row => ({
    row,
    text: normalize(Array.from(row.children, cell => cell.textContent).join(" "))
  }))
}));
const total = groups.reduce((sum, group) => sum + group.rows.length, 0);
let previousOpen = null;

function filterRules() {
  const query = normalize(search.value);
  const words = query.split(/\s+/).filter(Boolean);
  if (query && !previousOpen) previousOpen = groups.map(group => group.element.open);

  let matched = 0;
  for (const [index, group] of groups.entries()) {
    let visible = 0;
    for (const {row, text} of group.rows) {
      const matches = words.every(word => group.title.includes(word) || text.includes(word));
      row.hidden = !matches;
      if (matches) visible++;
    }
    group.element.hidden = !visible;
    group.count.textContent = visible;
    if (query) group.element.open = Boolean(visible);
    else if (previousOpen) group.element.open = previousOpen[index];
    matched += visible;
  }
  if (!query) previousOpen = null;
  clearSearch.hidden = !query;
  result.textContent = !query ? "Разделов: " + groups.length + " · Параметров: " + total :
    matched ? "Найдено параметров: " + matched + " из " + total : "Совпадений нет. Попробуй другое слово.";
}
search.addEventListener("input", filterRules);
clearSearch.addEventListener("click", () => {
  search.value = "";
  filterRules();
  search.focus();
});
document.querySelector(".rule-tools").hidden = false;
filterRules();

