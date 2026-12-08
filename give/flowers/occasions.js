/* ---------------------------------------------------------------------
   MEMORIAL FLOWERS: THE ONE FILE TO EDIT EACH SEASON

   To start a new year for a season (the "reset"):
     1. Change that season's `year`.
     2. Set `open: true`  (or `false` to close it once the names are in).
   That is all. The page heading, the confirmation email and the Google Sheet
   all follow. Each season and year gets its own tab in the Sheet
   ("Easter 2027", "Easter 2028", ...), so years never mix and old tabs stay put.

   ENDPOINT is the Google Apps Script web-app URL (tools/flowers-apps-script.gs).
   `embed` and `realm` are the REALM giving form shown on the page and its plain link.
   A season can set its own `embed` / `realm` if you ever make a separate REALM form;
   they all share one for now.
   `deadline` is optional text, e.g. "Please send names by March 14."
   --------------------------------------------------------------------- */
var FLOWERS = {
  endpoint: "https://script.google.com/macros/s/AKfycbxGXhDEl0SliyW3iNAWrfvjjQUsOhNrMBmJgUPjU9zJ_JcJL8vp0_izQzk9_SiK208/exec",
  realm: "https://onrealm.org/stjcsh/-/form/give/flowers",   // plain link, used as the backup under the embedded form
  embed: "https://onrealm.org/stjcsh/give/flowers",          // the form shown on the page after names are saved
  seasons: {
    "christmas":  { label: "Christmas",  year: 2026, open: true,  deadline: "", realm: "" },
    "all-saints": { label: "All Saints", year: 2027, open: false, deadline: "", realm: "" },
    "easter":     { label: "Easter",     year: 2027, open: true,  deadline: "", realm: "" }
  }
};
