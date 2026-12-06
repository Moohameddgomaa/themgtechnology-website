/* ==========================================================================
   The Mind Gate Technology · Smooth in-page navigation
   Scrolls to a section without adding "#section" to the address bar.
   ========================================================================== */
(function () {
  "use strict";

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  document.addEventListener("click", function (event) {
    var link = event.target.closest('a[href^="#"]');
    if (!link) return;

    var id = link.getAttribute("href").slice(1);
    var target = id ? document.getElementById(id) : null;
    if (!target) return;

    event.preventDefault();
    target.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth" });

    // Move keyboard focus to the section so screen readers and Tab follow the jump.
    if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
    target.focus({ preventScroll: true });

    // Keep the address bar clean.
    history.replaceState(null, "", window.location.pathname + window.location.search);
  });
})();
