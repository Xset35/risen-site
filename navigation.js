"use strict";
document.addEventListener("pointerdown", () => {
  document.documentElement.setAttribute("data-pointer", "");
}, true);
document.addEventListener("click", event => {
  if (event.detail !== 1 || event.target.isContentEditable || event.target.closest("input, textarea")) return;
  const selection = window.getSelection();
  if (selection?.rangeCount && selection.isCollapsed) selection.removeAllRanges();
});
document.addEventListener("keydown", event => {
  if (["Tab", "Enter", " ", "Escape", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.key)) {
    document.documentElement.removeAttribute("data-pointer");
  }
}, true);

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

if ("IntersectionObserver" in window && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
  const sections = document.querySelectorAll(
    "main > section:not(.world-layout), .world-cover, .world-aside, .rule-group, .bug-report, .footer-main"
  );
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add("section-arrive");
      observer.unobserve(entry.target);
    }
  });
  sections.forEach(section => observer.observe(section));
}
