(() => {
  "use strict";

  const site = document.getElementById("site-content");
  const exitScreen = document.getElementById("exit-screen");
  const disclaimer = document.getElementById("disclaimer-dialog");
  const contact = document.getElementById("contact-dialog");
  const practice = document.getElementById("practice-dialog");
  const menuToggle = document.getElementById("menu-toggle");
  const navigation = document.getElementById("primary-nav");
  const acceptanceKey = "ip-legal:disclaimer:v1";
  let accepted = false;

  try {
    accepted = sessionStorage.getItem(acceptanceKey) === "accepted";
  } catch {
    // The notice still works when the browser blocks session storage.
  }

  function recordAcceptance(value) {
    accepted = value;
    try {
      if (value) sessionStorage.setItem(acceptanceKey, "accepted");
      else sessionStorage.removeItem(acceptanceKey);
    } catch {
      // Keep the visitor's choice for the current page.
    }
  }

  function setMenu(open) {
    menuToggle.setAttribute("aria-expanded", String(open));
    menuToggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    navigation.toggleAttribute("data-open", open);
  }

  const sections = Array.from(navigation.querySelectorAll('a[href^="#"]'), (link) => ({
    link,
    section: document.getElementById(link.hash.slice(1))
  })).filter(({ section }) => section);
  const header = navigation.closest("header");
  let navFrame = 0;

  function updateCurrentSection() {
    navFrame = 0;
    const viewport = document.documentElement.clientHeight;
    const headerBottom = Math.max(0, header?.getBoundingClientRect().bottom || 0);
    const readingLine = headerBottom + Math.min(96, viewport * 0.12);
    const visible = sections.map(({ link, section }) => ({
      link, bounds: section.getBoundingClientRect()
    })).filter(({ bounds }) => bounds.bottom > headerBottom && bounds.top < viewport)
      .sort((first, second) => first.bounds.top - second.bounds.top);
    const atEnd = window.scrollY > 0 &&
      window.scrollY + viewport >= document.documentElement.scrollHeight - 2;
    const active = atEnd ? visible.at(-1) :
      visible.find(({ bounds }) => bounds.bottom > readingLine) || visible.at(-1);
    for (const { link } of sections) {
      if (link === active?.link) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    }
  }

  function scheduleNavUpdate() {
    if (!navFrame) navFrame = requestAnimationFrame(updateCurrentSection);
  }
  window.addEventListener("scroll", scheduleNavUpdate, { passive: true });
  window.addEventListener("resize", scheduleNavUpdate);
  window.addEventListener("pageshow", scheduleNavUpdate);
  scheduleNavUpdate();

  const metricCounters = Array.from(document.querySelectorAll("[data-count-up]"));
  const numberFormatter = new Intl.NumberFormat("en-IN");
  const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

  function setCounterValue(counter, value) {
    const suffix = counter.dataset.countSuffix || "";
    counter.textContent = numberFormatter.format(value) + suffix;
  }

  if (reducedMotion || !("IntersectionObserver" in window)) {
    metricCounters.forEach((counter) => {
      setCounterValue(counter, Number(counter.dataset.countTo));
    });
  } else if (metricCounters.length) {
    const counterObserver = new IntersectionObserver((entries, observer) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;

        const counter = entry.target;
        observer.unobserve(counter);
        const target = Number(counter.dataset.countTo);
        const suffix = counter.dataset.countSuffix || "";
        if (!Number.isFinite(target)) continue;

        const startedAt = performance.now();
        const duration = 1300;
        const animate = (now) => {
          const progress = Math.min((now - startedAt) / duration, 1);
          const eased = 1 - Math.pow(1 - progress, 3);
          counter.textContent = numberFormatter.format(Math.round(target * eased)) + suffix;
          if (progress < 1) requestAnimationFrame(animate);
        };

        setCounterValue(counter, 0);
        requestAnimationFrame(animate);
      }
    }, { threshold: 0.55 });

    for (const counter of metricCounters) {
      counterObserver.observe(counter);
    }
  }

  function openDialog(dialog) {
    setMenu(false);
    const previous = document.querySelector("dialog[open]");
    if (previous && previous !== dialog) previous.close();
    if (!dialog.open) dialog.showModal();
  }

  function acceptNotice() {
    const returningFromExit = site.hidden;
    recordAcceptance(true);
    site.hidden = false;
    exitScreen.hidden = true;
    disclaimer.close();
    if (returningFromExit) {
      const heading = site.querySelector("h1");
      if (heading) {
        heading.tabIndex = -1;
        heading.focus();
      }
    }
    scheduleNavUpdate();
  }

  function declineNotice() {
    recordAcceptance(false);
    site.hidden = true;
    exitScreen.hidden = false;
    disclaimer.close();
    exitScreen.querySelector("[data-open-disclaimer]")?.focus();
  }

  const number = (document.body.dataset.whatsappNumber || "").trim();
  const hasNumber = /^\+?[1-9]\d{6,14}$/.test(number);
  for (const link of document.querySelectorAll("[data-whatsapp-link]")) {
    if (hasNumber) {
      link.href = "https://wa.me/" + number.replace(/^\+/, "");
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.hidden = false;
    } else if (contact.contains(link)) {
      link.hidden = true;
    } else {
      link.href = "#contact-dialog";
      link.dataset.openContact = "";
      link.hidden = false;
    }
  }
  const status = contact.querySelector("[data-whatsapp-status]");
  if (status) status.hidden = hasNumber;

  const consultationForm = document.getElementById("consultation-form");
  if (consultationForm) {
    consultationForm.addEventListener("submit", (event) => {
      event.preventDefault();
      if (!hasNumber) {
        openDialog(contact);
        return;
      }

      const formData = new FormData(consultationForm);
      const email = String(formData.get("email") || "").trim();
      const details = String(formData.get("details") || "").trim();
      const enquiry = [
        "Online consultation request",
        "Name: " + String(formData.get("name") || "").trim(),
        "Phone: " + String(formData.get("phone") || "").trim(),
        "Legal matter: " + String(formData.get("matter") || "").trim(),
        ...(email ? ["Email: " + email] : []),
        ...(details ? ["Brief description: " + details] : [])
      ].join("\n");
      const whatsappUrl = "https://wa.me/" + number.replace(/^\+/, "") +
        "?text=" + encodeURIComponent(enquiry);
      const whatsappWindow = window.open(whatsappUrl, "_blank");
      if (whatsappWindow) whatsappWindow.opener = null;
      else window.location.assign(whatsappUrl);
    });
  }

  menuToggle.addEventListener("click", () => {
    setMenu(!navigation.hasAttribute("data-open"));
  });

  document.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;

    if (target.closest("[data-open-disclaimer]")) {
      event.preventDefault();
      openDialog(disclaimer);
    } else if (target.closest("[data-accept]")) {
      acceptNotice();
    } else if (target.closest("[data-decline]")) {
      declineNotice();
    } else if (target.closest("[data-open-contact]")) {
      event.preventDefault();
      openDialog(contact);
    } else if (target.closest("[data-practice]")) {
      event.preventDefault();
      const trigger = target.closest("[data-practice]");
      practice.querySelector("[data-practice-title]").textContent = trigger.dataset.practice;
      practice.querySelector("[data-practice-description]").textContent = trigger.dataset.description || "";
      openDialog(practice);
    } else if (target.closest("[data-close-dialog]")) {
      target.closest("dialog")?.close();
    } else if (navigation.hasAttribute("data-open") &&
               !menuToggle.contains(target) &&
               (!navigation.contains(target) || target.closest("a"))) {
      setMenu(false);
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && navigation.hasAttribute("data-open")) {
      setMenu(false);
      menuToggle.focus();
    }
  });

  // An initial visit requires a choice. A visitor reviewing the notice may dismiss it.
  disclaimer.addEventListener("cancel", (event) => {
    if (!accepted && !site.hidden) event.preventDefault();
  });
  if (!accepted) openDialog(disclaimer);
})();
