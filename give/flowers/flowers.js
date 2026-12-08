/* Memorial flowers form. Season, year and open/closed come from the Settings tab of the
   Google Sheet (see settings.js), with defaults in occasions.js. */
(function () {
  var page = document.getElementById("fl-page");
  if (!page || typeof FLOWERS === "undefined") return;
  var key = page.getAttribute("data-season");
  var S = FLOWERS.seasons[key];
  if (!S) return;

  var wrap = document.getElementById("fl-wrap"), steps = document.getElementById("fl-steps");
  var embed = document.getElementById("fl-embed");
  // The embed address doesn't depend on the settings, and REALM's loader reads it at page load.
  if (embed) embed.setAttribute("data-embed-giving-form-url", S.embed || FLOWERS.embed);
  // Hold the form back (keeping its space) until we know whether the season is open.
  wrap.style.visibility = "hidden"; steps.style.visibility = "hidden";

  flowersSettings(function () {
    var title = S.label + " " + S.year;
    var realm = S.realm || FLOWERS.realm;
    document.getElementById("fl-title").textContent = "Flowers for " + title;
    var dl = document.getElementById("fl-deadline");
    if (dl && S.deadline) { dl.textContent = S.deadline; dl.hidden = false; }
    document.getElementById("fl-realm").href = realm;

    if (!S.open) {
      wrap.style.display = "none"; steps.style.display = "none";
      if (embed) embed.parentNode.removeChild(embed);
      var c = document.getElementById("fl-closed"); c.style.display = "block";
      document.getElementById("fl-closed-title").textContent = "Names for " + title + " are not being collected right now.";
      return;
    }
    wrap.style.visibility = ""; steps.style.visibility = "";

    var f = document.getElementById("fl"), go = document.getElementById("fl-go"), st = document.getElementById("fl-status");
    function mark(k, bad) { var el = f.querySelector('[data-f="' + k + '"]'); if (el) el.classList.toggle("invalid", bad); }
    function fail(msg) { st.textContent = msg; st.className = "fl-status show"; go.disabled = false; go.textContent = "Save names & continue to give"; }

    f.addEventListener("submit", function (e) {
      e.preventDefault(); st.className = "fl-status";
      if (f.website.value) return;
      var v = { name: f.name.value.trim(), email: f.email.value.trim(), phone: f.phone.value.trim(),
                memory: f.memory.value.trim(), honor: f.honor.value.trim(), amount: f.amount.value.trim(),
                note: f.note.value.trim(), occasion: S.label, year: S.year, page: location.href };
      var bad = { name: v.name.length < 2, email: !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.email), names: !v.memory && !v.honor };
      ["name", "email", "names"].forEach(function (k) { mark(k, bad[k]); });
      if (bad.name || bad.email || bad.names) {
        var first = bad.name ? "name" : bad.email ? "email" : "memory";
        var el = f.querySelector('[data-f="' + first + '"]'); el.scrollIntoView({ behavior: "smooth", block: "center" });
        var i = el.querySelector("input,textarea"); if (i) i.focus(); return;
      }
      if (!FLOWERS.endpoint || FLOWERS.endpoint.indexOf("http") !== 0) { fail("This form isn’t connected yet. Please write to giving@stjcsh.org with your names."); return; }
      go.disabled = true; go.textContent = "Saving…";
      fetch(FLOWERS.endpoint, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(v) })
        .then(function (r) { return r.json(); })
        .then(function (j) {
          if (j && j.error === "closed") { fail("Sorry, names for " + title + " have just closed. Please write to giving@stjcsh.org."); return; }
          if (!j || !j.ok) throw new Error("failed");
          wrap.classList.add("fl-on");
          var s1 = document.getElementById("fl-s1"), s2 = document.getElementById("fl-s2");
          if (s1) { s1.className = "is-done"; s1.querySelector(".n").textContent = "✓"; s1.querySelector("p").innerHTML = "<strong>Names saved.</strong>"; }
          if (s2) { s2.querySelector("p").innerHTML = "<strong>Make your gift.</strong> Complete it below."; }
          var parts = [];
          if (v.memory) parts.push("in memory of " + v.memory.split(/\r?\n/).join(", "));
          if (v.honor) parts.push("in thanksgiving for " + v.honor.split(/\r?\n/).join(", "));
          document.getElementById("fl-recap").textContent = "Saved for " + title + ": " + parts.join("; ") + ".";
          steps.scrollIntoView({ behavior: "smooth", block: "start" });
        })
        .catch(function () { fail("Sorry, that didn’t go through. Please try again, or write to giving@stjcsh.org with your names."); });
    });
    ["name", "email"].forEach(function (k) { f[k].addEventListener("input", function () { mark(k, false); }); });
    ["memory", "honor"].forEach(function (k) { f[k].addEventListener("input", function () { mark("names", false); }); });
  });
})();
