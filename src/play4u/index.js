// Play4u for Nuvio — converted from the TJ-Plugins SkyStream plugin (plugin.skystream.js, embedded as-is).
// Play4u's own search API knows each title's IMDb id (the site is keyed by it), so findEpisode asks it
// first (one request) and only falls back to the plugin's normal search when the id is not the same title.
import make from "./plugin.skystream.js";
import manifest from "./skystream.json";
import { makeProvider, call } from "../_lib/adapter.js";
import { tmdbInfo } from "../_lib/tmdb.js";
import { loose, parseTitle } from "../_lib/titles.js";

var SITE = "https://play4u.org";

function same(a, b) {
  return loose(parseTitle(String(a || "")).norm) === loose(parseTitle(String(b || "")).norm);
}

async function findEpisode(tm, info, left) {
  var queries = [tm.title].concat(tm.alts || []).filter(function (q, i, a) { return q && a.indexOf(q) === i; });
  for (var qi = 0; qi < queries.length && left() > 20000; qi++) {
    var r = await call({ search: apiSearch }, "search", [parseTitle(queries[qi]).clean || queries[qi]], Math.min(12000, left() - 18000));
    var list = (r && r.success !== false && r.data) || [];
    for (var i = 0; i < list.length; i++) {
      var it = list[i] || {};
      var p = null;
      try { p = JSON.parse(it.url); } catch (_) { p = null; }
      if (!p || !p.key) continue;
      var wantsSeries = p.k === "s";
      if (wantsSeries !== (info.k === "s")) continue;
      if (!same(it.title, tm.title) && !(tm.alts || []).some(function (a) { return same(it.title, a); })) continue;
      if (tm.year && it.year && Math.abs(it.year - tm.year) > 1) continue;
      p.t = it.title;
      return JSON.stringify({ key: p.key, t: it.title, y: it.year || tm.year, k: p.k, s: info.S, e: info.E });
    }
  }
  return null;
}

// small standalone copy of the plugin's search (same API), so findEpisode does not depend on the embedded module
async function apiSearch(query, cb) {
  try {
    var url = SITE + "/api/search.php?q=" + encodeURIComponent(query) + "&per_page=30";
    var r = await http_get(url, { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36", "Accept": "application/json" });
    var j = {};
    try { j = JSON.parse(String((r && r.body) || "")); } catch (_) { j = {}; }
    var out = (j.items || []).map(function (x) {
      if (!x) return null;
      var key = x.imdb_id || x.imdb || x.key || "";
      if (!key) return null;
      var kind = String(x.type || x.media_type || "").toLowerCase();
      return { title: String(x.title || ""), url: JSON.stringify({ key: key, t: String(x.title || ""), y: +x.year || 0, k: (/tv|series|show/.test(kind) || !!x.seasons) ? "s" : "m" }), year: +x.year || 0, type: (/tv|series|show/.test(kind) || !!x.seasons) ? "series" : "movie" };
    }).filter(Boolean);
    cb({ success: true, data: out });
  } catch (e) { cb({ success: false, message: String((e && e.message) || e) }); }
}

export const getStreams = makeProvider({ id: "play4u", name: "Play4u", make, manifest, mode: "search", findEpisode });
