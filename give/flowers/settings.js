/* Reads the live settings (year, open/closed, message) from the Settings tab of the
   Google Sheet, so they can be changed without touching the website's files.
   If the Sheet can't be reached within 4 seconds, the defaults in occasions.js are used. */
function flowersSettings(cb) {
  var done = false;
  function finish() { if (done) return; done = true; cb(); }
  setTimeout(finish, 4000);
  if (typeof FLOWERS === "undefined" || !FLOWERS.endpoint) return finish();
  fetch(FLOWERS.endpoint + "?action=settings")
    .then(function (r) { return r.json(); })
    .then(function (j) {
      if (done) return;
      if (j && j.ok && j.seasons) {
        Object.keys(j.seasons).forEach(function (k) {
          var s = FLOWERS.seasons[k], x = j.seasons[k];
          if (!s || !x) return;
          if (x.year) s.year = x.year;
          s.open = !!x.open;
          s.deadline = x.deadline || "";
        });
      }
      finish();
    })
    .catch(finish);
}
