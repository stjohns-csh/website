/* ---------------------------------------------------------------------
   MEMORIAL FLOWERS: DEFAULTS

   You do NOT normally edit this file. The year and open/closed setting for each
   season live in the "Settings" tab of the Google Sheet "Flower Names". Change them
   there and the website follows within about a minute.

   This file only supplies the starting values, used if the Sheet can't be reached,
   plus the connection details:
     endpoint  the Google Apps Script web-app URL (tools/flowers-apps-script.gs)
     embed     the REALM giving form shown on the page after names are saved
     realm     the plain REALM link, shown as a backup under the embedded form
   A season may set its own `embed` / `realm` if you ever make a separate REALM form.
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
