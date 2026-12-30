/**
 * Entervive — progressive enhancement module (zero tracking, zero storage)
 * 1. Content-aware responsive popover navigation (ResizeObserver + native Popover API)
 * 2. Scroll-driven reading progress fallback for browsers without animation-timeline
 * 3. Accessible code snippet copy buttons with polite live-region announcements
 */

const supportsNativePopover = Object.hasOwn(HTMLElement.prototype, "popover");

function initNavbar() {
  const header = document.querySelector(".site-header");
  const inner = header?.querySelector(".header-inner");
  const button = header?.querySelector(".menu-button");
  const menu = header?.querySelector(".site-menu");

  if (!header || !inner || !button || !menu) return;

  let lastCollapsedWidth = 0;

  const isMenuOpen = () =>
    supportsNativePopover
      ? menu.matches(":popover-open")
      : menu.classList.contains(":popover-open");

  const openMenu = () => {
    if (supportsNativePopover) {
      if (menu.hasAttribute("popover") && !menu.matches(":popover-open")) {
        menu.showPopover();
      }
    } else {
      menu.classList.add(":popover-open");
      button.setAttribute("aria-expanded", "true");
    }
  };

  const closeMenu = () => {
    if (supportsNativePopover) {
      if (menu.hasAttribute("popover") && menu.matches(":popover-open")) {
        menu.hidePopover();
      }
    } else {
      menu.classList.remove(":popover-open");
      button.setAttribute("aria-expanded", "false");
    }
  };

  // Manual lightweight fallback only when native Popover API is unavailable
  if (!supportsNativePopover) {
    button.setAttribute("aria-expanded", "false");
    button.addEventListener("click", () => {
      if (isMenuOpen()) closeMenu();
      else openMenu();
    });

    document.addEventListener("click", (event) => {
      if (
        !header.classList.contains("is-wide") &&
        isMenuOpen() &&
        !menu.contains(event.target) &&
        !button.contains(event.target)
      ) {
        closeMenu();
      }
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !header.classList.contains("is-wide") && isMenuOpen()) {
        closeMenu();
        button.focus();
      }
    });
  } else {
    menu.addEventListener("toggle", (event) => {
      button.setAttribute("aria-expanded", String(event.newState === "open"));
    });
  }

  // Close mobile popover when jumping to an in-page section anchor
  menu.addEventListener("click", (event) => {
    const link = event.target.closest('a[href^="#"]');
    if (link && !header.classList.contains("is-wide") && isMenuOpen()) {
      closeMenu();
    }
  });

  const measureLayout = (force = false) => {
    const currentWidth = header.clientWidth;
    const currentlyWide = header.classList.contains("is-wide");

    // Avoid thrashing on shrink when already collapsed
    if (!force && !currentlyWide && currentWidth <= lastCollapsedWidth) {
      return;
    }

    const wasOpen = !currentlyWide && isMenuOpen();

    header.classList.add("is-measuring");
    menu.removeAttribute("popover");
    header.classList.add("is-wide");

    const fitsInline = inner.scrollWidth <= inner.clientWidth + 1;

    if (fitsInline) {
      menu.classList.remove(":popover-open");
      button.removeAttribute("aria-expanded");
      lastCollapsedWidth = 0;
    } else {
      header.classList.remove("is-wide");
      menu.setAttribute("popover", "auto");
      lastCollapsedWidth = currentWidth;
      if (wasOpen) {
        openMenu();
      } else {
        button.setAttribute("aria-expanded", "false");
      }
    }

    requestAnimationFrame(() => {
      header.classList.remove("is-measuring");
    });
  };

  measureLayout(true);

  if ("ResizeObserver" in window) {
    const observer = new ResizeObserver(() => measureLayout(false));
    observer.observe(header);
    observer.observe(menu);
  } else {
    window.addEventListener("resize", () => measureLayout(false), { passive: true });
  }

  if (document.fonts?.ready) {
    document.fonts.ready.then(() => measureLayout(true));
  }
}

function initReadingProgress() {
  const bar = document.querySelector(".reading-progress");
  if (!bar) return;

  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const supportsScrollTimeline =
    typeof CSS !== "undefined" &&
    typeof CSS.supports === "function" &&
    CSS.supports("animation-timeline", "scroll()");

  if (prefersReducedMotion || supportsScrollTimeline) return;

  let ticking = false;
  const update = () => {
    ticking = false;
    const scrollable = document.documentElement.scrollHeight - window.innerHeight;
    const ratio = scrollable > 0 ? Math.min(1, Math.max(0, window.scrollY / scrollable)) : 0;
    bar.style.transform = `scaleX(${ratio})`;
  };

  const onScroll = () => {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(update);
    }
  };

  update();
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll, { passive: true });
}

function initCodeCopy() {
  const buttons = document.querySelectorAll(".copy-button[data-copy-target]");
  if (!buttons.length || !navigator.clipboard) return;

  let announcer = document.getElementById("site-live-status");
  if (!announcer) {
    announcer = document.createElement("p");
    announcer.id = "site-live-status";
    announcer.className = "visually-hidden";
    announcer.setAttribute("role", "status");
    announcer.setAttribute("aria-live", "polite");
    document.body.append(announcer);
  }

  for (const btn of buttons) {
    const defaultLabel = btn.textContent.trim();
    let timerId = null;

    btn.addEventListener("click", async () => {
      const targetId = btn.getAttribute("data-copy-target");
      const codeEl = targetId ? document.getElementById(targetId) : null;
      if (!codeEl) return;

      try {
        await navigator.clipboard.writeText(codeEl.textContent.trim());
        btn.textContent = "Skopiowano";
        announcer.textContent = "";
        requestAnimationFrame(() => {
          announcer.textContent = "Kod został skopiowany do schowka.";
        });
      } catch {
        btn.textContent = "Błąd kopiowania";
        announcer.textContent = "Nie udało się skopiować kodu do schowka.";
      }

      if (timerId) clearTimeout(timerId);
      timerId = setTimeout(() => {
        btn.textContent = defaultLabel;
      }, 2200);
    });
  }
}

initNavbar();
initReadingProgress();
initCodeCopy();
