(function () {
  "use strict";
  var d = document.documentElement;
  d.classList.add("js");
  var rm = false;
  try { rm = window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) {}
  if (rm) d.classList.add("rm");
  var seen = false;
  try { seen = sessionStorage.getItem("mg-intro") === "1"; } catch (e) {}
  var atTop = (window.pageYOffset || 0) < 40;
  if (!rm && !seen && atTop) d.classList.add("intro");
  // Safety net: never leave the page covered if the main script fails to run.
  setTimeout(function () { d.classList.add("ready"); d.classList.remove("intro"); }, 6000);
})();
