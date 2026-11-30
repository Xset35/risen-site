"use strict";
const menu = document.getElementById("navigation");
const menuToggle = document.getElementById("menu-toggle");
function toggleMenu(open) {
  menu.classList.toggle("open", open);
  menuToggle.setAttribute("aria-expanded", String(open));
  menuToggle.setAttribute("aria-label", open ? "Закрыть меню" : "Открыть меню");
}
menuToggle.addEventListener("click", () => toggleMenu(!menu.classList.contains("open")));
menu.addEventListener("click", () => toggleMenu(false));
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && menu.classList.contains("open")) {
    toggleMenu(false);
    menuToggle.focus();
  }
});
