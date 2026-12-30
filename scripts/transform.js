const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

// ============ CONFIG ============
// Source 1: ppv.st (sab sports)
const SOURCE_URL = "https://api.ppv.st/api/streams";

// Source 2: XO API (is mein saari sports hain, abhi sirf Cricket aur Football uthate hain)
const XO_URL =
  "https://xo.livexoapp10.workers.dev/api/public/tonight-events?fresh=true";

// true = XO se cricket mile to ppv.st ka cricket hide,
// XO fail ho (ya cricket na de) to ppv.st ka cricket dikhega
const HIDE_PPV_CRICKET = true;

// true = XO se football mile to ppv.st ka football hide,
// XO fail ho (ya football na de) to ppv.st ka football dikhega
const HIDE_PPV_FOOTBALL = true;

// XO ke cricket matches ka combined_logo (sirf cricket par)
const CRICKET_LOGO =
  "https://media.istockphoto.com/id/2171292064/vector/triangle-shape-with-cricket-ball-logo-template-cricket-ball-vector-design-illustration.jpg?s=612x612&w=0&k=20&c=PwZQC0n8glR2AkOwEFxyqslYkX7xsFfLSNZeHM2M3cA=";

// XO ke football matches ka combined_logo (sirf football par)
const FOOTBALL_LOGO =
  "https://i.pinimg.com/564x/19/13/cc/1913ccce9ec75befa579af95663d61ee.jpg";

// XO ki kaunsi sports uthani hain: API ka "sport" naam -> category aur logo
// (naam pura match hota hai, is liye "American Football" football mein nahi aata)
const XO_SPORTS = {
  cricket: { sportName: "Cricket", logo: CRICKET_LOGO },
  football: { sportName: "Football", logo: FOOTBALL_LOGO },
};

const OUTPUT_PATH = path.join(__dirname, "..", "output.json");

const DEFAULT_LOGO =
  "https://static.vecteezy.com/system/resources/previews/016/314/808/original/transparent-live-transparent-live-icon-free-png.png";

// ---------- Generic sport IDs ----------
const SPORT_ID_MAP = {
  football: 1,
  basketball: 2,
  cricket: 3,
  "ice hockey": 4,
  tennis: 5,
  volleyball: 6,
  handball: 7,
  "table tennis": 8,
  badminton: 9,
  "american football": 10,
  rugby: 11,
  baseball: 12,
  darts: 13,
  mma: 14,
  boxing: 15,
  golf: 16,
  motorsport: 17,
  cycling: 20,
  sailing: 21,
  padel: 22,
  "australian football": 23,
  fight: 18,
};
const DEFAULT_SPORT_ID = 99;

const CATEGORY_ALIASES = {
  "american football": "american football",
  hockey: "ice hockey",
  "motor sports": "motorsport",
  "motor sport": "motorsport",
  motorsports: "motorsport",
  soccer: "football",
  fight: "fight",
  fighting: "fight",
  wrestling: "fight",
};


const KNOWN_GENERIC_SPORTS = Object.keys(SPORT_ID_MAP);


const LEAGUE_KEYWORDS = [
  // Cricket
  ["ipl", "cricket"],
  ["psl", "cricket"],
  ["bbl", "cricket"],
  ["big bash", "cricket"],
  ["cpl", "cricket"],
  ["bpl cricket", "cricket"],
  ["lpl", "cricket"],
  ["ilt20", "cricket"],
  ["sa20", "cricket"],
  ["mlc", "cricket"],
  ["t20", "cricket"],
  ["t10", "cricket"],
  ["odi", "cricket"],
  ["test match", "cricket"],
  ["1st test", "cricket"],
  ["2nd test", "cricket"],
  ["3rd test", "cricket"],
  ["4th test", "cricket"],
  ["5th test", "cricket"],
  ["icc", "cricket"],
  ["cwc", "cricket"],
  ["wtc", "cricket"],
  ["the hundred", "cricket"],
  ["ranji", "cricket"],
  ["duleep", "cricket"],
  ["county championship", "cricket"],
  ["sheffield shield", "cricket"],
  ["asia cup", "cricket"],
  ["cricket", "cricket"],
  ["ETPL", "cricket"],

  // Table Tennis (specific before "tennis")
  ["table tennis", "table tennis"],
  ["ttcup", "table tennis"],
  ["wtt", "table tennis"],
  ["ittf", "table tennis"],

  // Tennis
  ["atp", "tennis"],
  ["wta", "tennis"],
  ["itf", "tennis"],
  ["utr", "tennis"],
  [/\bw1[0-9]\b/, "tennis"],
  [/\bw[2-6][0-9]\b/, "tennis"],
  [/\bm1[0-9]\b/, "tennis"],
  [/\bm[2-6][0-9]\b/, "tennis"],
  ["grand slam", "tennis"],
  ["wimbledon", "tennis"],
  ["us open", "tennis"],
  ["french open", "tennis"],
  ["roland garros", "tennis"],
  ["australian open", "tennis"],
  ["davis cup", "tennis"],
  ["billie jean king cup", "tennis"],
  ["fed cup", "tennis"],
  ["challenger", "tennis"],
  ["laver cup", "tennis"],

  // Padel
  ["padel", "padel"],
  ["premier padel", "padel"],
  ["fip", "padel"],

  // Basketball
  ["nba", "basketball"],
  ["wnba", "basketball"],
  ["euroleague", "basketball"],
  ["eurocup basketball", "basketball"],
  ["ncaa basketball", "basketball"],
  ["ncaab", "basketball"],
  ["march madness", "basketball"],
  ["cba", "basketball"],
  ["nbl", "basketball"],
  ["fiba", "basketball"],

  // American Football
  ["nfl", "american football"],
  ["ncaaf", "american football"],
  ["college football", "american football"],
  ["cfl", "american football"],
  ["xfl", "american football"],
  ["ufl", "american football"],

  // Australian Rules Football
  ["afl", "australian football"],
  ["aussie rules", "australian football"],

  // Ice Hockey
  ["nhl", "ice hockey"],
  ["khl", "ice hockey"],
  ["ahl", "ice hockey"],
  ["iihf", "ice hockey"],
  ["shl", "ice hockey"],

  // Baseball
  ["mlb", "baseball"],
  ["npb", "baseball"],
  ["kbo", "baseball"],
  ["milb", "baseball"],
  ["wbc", "baseball"],

  // Rugby
  ["rugby world cup", "rugby"],
  ["rwc", "rugby"],
  ["six nations", "rugby"],
  ["super rugby", "rugby"],
  ["premiership rugby", "rugby"],
  ["top 14", "rugby"],
  ["urc", "rugby"],
  ["nrl", "rugby"],
  ["rugby league", "rugby"],
  ["rugby union", "rugby"],
  ["rugby", "rugby"],

  // MMA / Boxing
  ["ufc", "mma"],
  ["bellator", "mma"],
  ["one championship", "mma"],
  ["pfl", "mma"],
  ["mma", "mma"],
  ["boxing", "boxing"],

  // Golf
  ["pga", "golf"],
  ["lpga", "golf"],
  ["dp world tour", "golf"],
  ["liv golf", "golf"],
  ["ryder cup", "golf"],
  ["masters", "golf"],
  ["european tour golf", "golf"],
  ["golf", "golf"],

  // Motorsport
  ["formula 1", "motorsport"],
  ["formula 2", "motorsport"],
  ["formula 3", "motorsport"],
  ["formula e", "motorsport"],
  [/\bf1\b/, "motorsport"],
  [/\bf2\b/, "motorsport"],
  [/\bf3\b/, "motorsport"],
  ["motogp", "motorsport"],
  ["wrc", "motorsport"],
  ["wec", "motorsport"],
  ["nascar", "motorsport"],
  ["indycar", "motorsport"],
  ["motorsport", "motorsport"],
  ["auto racing", "motorsport"],
  ["FIA Formula 3 Championship Sprint", "motorsport"],

  // Cycling
  ["tour de france", "cycling"],
  ["giro d'italia", "cycling"],
  ["vuelta", "cycling"],
  ["uci", "cycling"],
  ["cycling", "cycling"],

  // Sailing
  ["sailgp", "sailing"],
  ["america's cup", "sailing"],
  ["sailing", "sailing"],

  // Volleyball
  ["fivb", "volleyball"],
  ["vnl", "volleyball"],
  ["volleyball nations league", "volleyball"],
  ["volleyball", "volleyball"],

  // Handball
  ["ehf", "handball"],
  ["ihf", "handball"],
  ["handball", "handball"],

  // Badminton
  ["bwf", "badminton"],
  ["badminton", "badminton"],

  // Darts
  ["pdc", "darts"],
  ["darts", "darts"],

  // USL (US soccer leagues)
  ["usl", "football"],

  // Football / Soccer - generic hone ki wajah se END mein
  ["fifa", "football"],
  ["uefa", "football"],
  ["champions league", "football"],
  ["europa league", "football"],
  ["conference league", "football"],
  ["premier league", "football"],
  ["epl", "football"],
  ["la liga", "football"],
  ["serie a", "football"],
  ["serie b", "football"],
  ["bundesliga", "football"],
  ["ligue 1", "football"],
  ["eredivisie", "football"],
  ["primeira liga", "football"],
  ["super lig", "football"],
  ["saudi pro league", "football"],
  ["j1 league", "football"],
  ["k league", "football"],
  ["a-league", "football"],
  ["brasileirao", "football"],
  ["liga mx", "football"],
  ["mls", "football"],
  ["copa america", "football"],
  ["afcon", "football"],
  ["concacaf", "football"],
  ["afc champions league", "football"],
  ["caf champions league", "football"],
  ["friendlies", "football"],
  ["euro", "football"],
  ["Superettan", "football"],
  ["Liga", "football"],
  ["Major League Soccer", "football"],
  ["NWSL", "football"],
  ["Eerste Divisie", "football"],
  ["Ligue", "football"],
  ["Championship", "football"],
  ["FA WSL", "football"],
  ["FA Cup", "football"],
  ["Süper Lig", "football"],
  ["Primera División", "football"],
  ["Western Australia NPL", "football"],
  ["Thai League 1", "football"],
  ["Pro League", "football"],
  ["First League", "football"],
  ["Liga 1", "football"],
  ["Campionato Primavera", "football"],
  ["world cup", "football"],
];
// =================================

async function fetchSourceJson(url, extraHeaders = {}) {

  const headers = {
    "User-Agent":
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36",
    Accept: "application/json, text/plain, */*",
    "Accept-Language": "en-US,en;q=0.9",
    "Cache-Control": "no-cache",
    ...extraHeaders,
  };

  // 3 baar try karta hai; fail ho to response ka shuru wala hissa log karta hai
  let lastError;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(url, { headers });
      if (res.ok) return res.json();

      const body = (await res.text()).slice(0, 300).replace(/\s+/g, " ");
      lastError = new Error(
        `Fetch failed: ${res.status} ${res.statusText} | ${body}`,
      );
    } catch (err) {
      lastError = err;
    }
    console.log(`Attempt ${attempt} failed: ${lastError.message}`);
    if (attempt < 3) {
      await new Promise((r) => setTimeout(r, 2000 * attempt));
    }
  }
  throw lastError;
}

const ACRONYM_SPORT_NAMES = {
  mma: "MMA",
};

function capitalizeWords(text) {
  const lower = (text || "").toLowerCase().trim();
  if (ACRONYM_SPORT_NAMES[lower]) {
    return ACRONYM_SPORT_NAMES[lower];
  }
  return (text || "")
    .split(" ")
    .map((w) => (w.length ? w[0].toUpperCase() + w.slice(1) : w))
    .join(" ");
}

function normalize(text) {
  return (text || "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

function classifySport(category, league) {
  // "american-football" -> "american football"
  let catLower = (category || "")
    .toLowerCase()
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (CATEGORY_ALIASES[catLower]) catLower = CATEGORY_ALIASES[catLower];
  const leagueLower = (league || "").toLowerCase().trim();

  // Case 1: Category already ek generic sport ka naam hai
  if (KNOWN_GENERIC_SPORTS.includes(catLower)) {
    return {
      sportName: capitalizeWords(catLower),
      leagueName: league && league.trim() ? league : capitalizeWords(catLower),
    };
  }

  // Case 2: Category ya League mein koi known keyword dhoondein
  const searchTextNormalized = normalize(`${category} ${league}`);
  const searchTextRaw = `${catLower} ${leagueLower}`;

  for (const [keyword, sport] of LEAGUE_KEYWORDS) {
    const isMatch =
      keyword instanceof RegExp
        ? keyword.test(searchTextRaw)
        : searchTextNormalized.includes(normalize(keyword));
    if (isMatch) {
      return {
        sportName: capitalizeWords(sport),
        leagueName: league && league.trim() ? league : category,
      };
    }
  }

  // Case 3: Fallback - category ko hi sport_name maan lein
  return {
    sportName: catLower ? capitalizeWords(catLower) : "Other",
    leagueName: league && league.trim() ? league : category || "Unknown League",
  };
}

function slugify(text, fallbackId) {
  const base = (text || "match")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
  return `${base}-${fallbackId}`;
}


function generateMatchId(key) {
  const hash = crypto
    .createHash("md5")
    .update(key || "")
    .digest("hex");
  const num = parseInt(hash.slice(0, 9), 16);
  return 1000000000 + (num % 900000000);
}

function getSportId(sportName) {
  const key = (sportName || "").toLowerCase().trim();
  return SPORT_ID_MAP[key] ?? DEFAULT_SPORT_ID;
}

// Time sirf unix timestamp (seconds) mein diya jata hai,
// app khud har user ke area ke hisab se local time dikhayegi
function buildTiming(isLive, startAt) {
  const ts = startAt || (isLive ? Math.floor(Date.now() / 1000) : null);
  return {
    start_time_timestamp: ts,
    start_time_local: ts,
    countdown_seconds: null,
  };
}


function isLiveMatch(m) {
  if (Number(m.always_live) === 1) return true;
  const now = Math.floor(Date.now() / 1000);
  const start = Number(m.starts_at) || 0;
  const end = Number(m.ends_at) || 0;
  if (!start) return false;
  return now >= start && (!end || now < end);
}


function getReferer(iframeUrl) {
  try {
    return new URL(iframeUrl).origin + "/";
  } catch (e) {
    return null;
  }
}


function buildServer(name, iframeUrl, index) {
  return {
    server_name: (name || "").trim() || `Server ${index + 1}`,
    play_url: iframeUrl,
    is_new_format: true,
    required_referer: getReferer(iframeUrl),
    required_referer2: null,
  };
}

// ppv.st ka source_tag "SD | ESPN" ya "HD | ESPN" jaisa hota hai
// SD = 0 (pehle), HD = 1 (baad mein), quality na likhi ho = 2 (aakhir mein)
function ppvQualityRank(name) {
  const q = String(name || "").toLowerCase();
  if (/\bsd\b/.test(q)) return 0;
  if (/\b(hd|fhd|uhd)\b/.test(q)) return 1;
  return 2;
}

// "SD | ESPN" -> "espn" (SD/HD hata kar sirf channel ka naam)
function ppvChannelKey(name) {
  return String(name || "")
    .replace(/\b(sd|hd|fhd|uhd)\b/gi, "")
    .replace(/[|\-:]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

// Har channel ke andar SD pehle aur HD baad mein:
// "SD | ESPN" -> "HD | ESPN" -> "SD | Away" -> "HD | Away"
// Channels ka order wahi rehta hai jo API mein pehli baar aaya.
// Sirf SD ya sirf HD ho to jo available hai wahi aata hai.
function sortPpvCandidates(candidates) {
  const channelOrder = new Map();
  candidates.forEach((c) => {
    const key = ppvChannelKey(c.name);
    if (!channelOrder.has(key)) channelOrder.set(key, channelOrder.size);
  });
  return candidates
    .map((c, i) => ({ c, i }))
    .sort((a, b) => {
      const ka = channelOrder.get(ppvChannelKey(a.c.name));
      const kb = channelOrder.get(ppvChannelKey(b.c.name));
      if (ka !== kb) return ka - kb;
      const qa = ppvQualityRank(a.c.name);
      const qb = ppvQualityRank(b.c.name);
      if (qa !== qb) return qa - qb;
      return a.i - b.i;
    })
    .map((x) => x.c);
}

function transformMatch(m) {
  const title = (m.name || "").trim() || "Unknown Match";
  const matchId = generateMatchId(String(m.id || m.uri_name || title));

  const isLive = isLiveMatch(m);
  const { sportName, leagueName } = classifySport(
    m.category_name || m._category,
    m.tag,
  );

 
  let home = "";
  let away = "";
  if (/\s(vs|at)\.?\s/i.test(title)) {
    const parts = title.split(/\s+(?:vs|at)\.?\s+/i);
    home = (parts[0] || "").trim();
    away = (parts[1] || "").trim();
  }

 
  const candidates = [{ name: m.source_tag, iframe: m.iframe }];
  if (Array.isArray(m.substreams)) {
    for (const sub of m.substreams) {
      if (sub) candidates.push({ name: sub.source_tag, iframe: sub.iframe });
    }
  }

  const seen = new Set();
  const unique = candidates.filter(
    (c) => c.iframe && !seen.has(c.iframe) && seen.add(c.iframe),
  );
  // SD pehle, HD baad mein (har channel ke andar)
  const streams = sortPpvCandidates(unique).map((c, i) =>
    buildServer(c.name, c.iframe, i),
  );

  const startAt = Number(m.starts_at) || null; // 24/7 channels mein 0 hota hai

  return {
    match_id: matchId,
    sport_name: sportName,
    sport_id: getSportId(sportName),
    slug: slugify(title, matchId),
    title: title, // <- name
    status: isLive ? "LIVE" : "NS", // <- always_live / starts_at-ends_at
    league: {
      league_name: leagueName || "", // <- tag
      league_logo: "",
    },
    venue: "TBA",
    teams: {
      home_name: home || "Unknown",
      away_name: away || "Unknown",
      combined_logo: m.poster || DEFAULT_LOGO, // <- poster
    },
    timing: buildTiming(isLive, startAt), // <- starts_at
    streams: streams, // <- iframe + substreams[].iframe (referer = iframe domain)
  };
}


function extractMatches(data) {
  const groups = Array.isArray(data)
    ? data
    : Array.isArray(data && data.streams)
      ? data.streams
      : [];

  const matches = [];
  for (const group of groups) {
    if (group && Array.isArray(group.streams)) {
      for (const m of group.streams) {
        matches.push({ ...m, _category: group.category });
      }
    } else if (group && group.iframe) {
      matches.push(group);
    }
  }
  return matches;
}

// ================= XO API (Source 2) =================

// Response mein "live" jaisi lists hoti hain; root ki saari lists se
// matches nikal lete hain (ek hi match do lists mein ho to ek baar)
function extractXoEvents(data) {
  const lists = [];
  if (Array.isArray(data)) lists.push(data);
  else if (data && typeof data === "object") {
    for (const v of Object.values(data)) {
      if (Array.isArray(v)) lists.push(v);
      else if (v && typeof v === "object") {
        for (const w of Object.values(v)) if (Array.isArray(w)) lists.push(w);
      }
    }
  }
  const seen = new Set();
  const events = [];
  for (const list of lists) {
    for (const ev of list) {
      if (!ev || typeof ev !== "object" || !Array.isArray(ev.sources)) continue;
      const key = String(ev.id || ev.slug || ev.title || "");
      if (seen.has(key)) continue;
      seen.add(key);
      events.push(ev);
    }
  }
  return events;
}

// API ka "sport" ("Cricket", "Football") -> XO_SPORTS wali setting, warna null
function getXoSport(ev) {
  const key = String(ev.sport || "").trim().toLowerCase();
  return XO_SPORTS[key] || null;
}

function isXoLive(ev) {
  return /live/i.test(ev.status || "");
}

// "https://...cenc.mpd|user-agent=Mozilla/5.0..." -> sirf link
function cleanXoStreamUrl(url) {
  return String(url || "")
    .split("|")[0]
    .trim();
}

// clearKeys { "kid": "key" } -> kid = required_referer, key = required_referer2
function getXoClearKey(clearKeys) {
  if (clearKeys && typeof clearKeys === "object" && !Array.isArray(clearKeys)) {
    const first = Object.entries(clearKeys)[0];
    if (first) return { first: first[0] || null, second: first[1] || null };
  }
  if (typeof clearKeys === "string" && clearKeys.includes(":")) {
    const i = clearKeys.indexOf(":");
    return {
      first: clearKeys.slice(0, i).trim() || null,
      second: clearKeys.slice(i + 1).trim() || null,
    };
  }
  return { first: null, second: null };
}

function transformXoMatch(ev, sport) {
  const home = (ev.homeTeam || (ev.teamA && ev.teamA.name) || "").trim();
  const away = (ev.awayTeam || (ev.teamB && ev.teamB.name) || "").trim();
  const title =
    (ev.title || "").trim() ||
    (home && away ? `${home} vs ${away}` : "Unknown Match");
  const matchId = generateMatchId(`xo-${ev.id || ev.slug || title}`);
  const isLive = isXoLive(ev);

  // Sources usi order mein jo API mein hain (duplicate link hata kar)
  const seen = new Set();
  const streams = [];
  ev.sources.forEach((src, i) => {
    if (!src) return;
    const url = cleanXoStreamUrl(src.streamURL);
    if (!/^https?:\/\//i.test(url) || seen.has(url)) return;
    seen.add(url);
    // clearKeys na hon to null ki jagah "no"
    const keys = getXoClearKey(src.clearKeys);
    const first = keys.first || "no";
    const second = keys.second || "no";
    streams.push({
      server_name: (src.title || "").trim() || `Server ${i + 1}`, // <- sources[].title
      play_url: url, // <- streamURL ("|" ke baad wala hissa hata kar)
      is_new_format: true,
      required_referer: first, // <- clearKeys ki key
      required_referer2: second, // <- clearKeys ki value
    });
  });

  const startMs = Date.parse(ev.startTime || "");
  const startAt = isNaN(startMs) ? null : Math.floor(startMs / 1000);

  return {
    match_id: matchId,
    sport_name: sport.sportName, // <- "Cricket" ya "Football"
    sport_id: getSportId(sport.sportName),
    slug: slugify(title, matchId),
    title: title, // <- title
    status: isLive ? "LIVE" : "NS", // <- status
    league: {
      league_name: (ev.eventType || "").trim() || sport.sportName, // <- eventType
      league_logo: "",
    },
    venue: "TBA",
    teams: {
      home_name: home || "Unknown", // <- homeTeam
      away_name: away || "Unknown", // <- awayTeam
      combined_logo: sport.logo, // <- cricket ka apna logo, football ka apna
    },
    timing: buildTiming(isLive, startAt), // <- startTime
    streams: streams,
  };
}

// Sirf Cricket aur Football wale matches
function transformXo(data) {
  const result = [];
  for (const ev of extractXoEvents(data)) {
    const sport = getXoSport(ev);
    if (!sport) continue;
    result.push({ live: isXoLive(ev), out: transformXoMatch(ev, sport) });
  }
  return result;
}

// =====================================================

function transformPlaylist(ppvData, xoData) {
  const byStart = (a, b) =>
    (a.timing.start_time_timestamp || 0) - (b.timing.start_time_timestamp || 0);

  // Source 1 (ppv.st)
  const ppvAll = ppvData
    ? extractMatches(ppvData).map((m) => ({
        live: isLiveMatch(m),
        out: transformMatch(m),
      }))
    : [];


  // Source 2 (XO) - cricket aur football
  const xoAll = xoData ? transformXo(xoData) : [];

  // Har sport ka faisla alag:
  // XO se us sport ka match mila -> ppv.st ka wo sport hide
  // XO fail ho gaya ya wo sport nahi diya -> ppv.st ka wo sport dikhao
  let ppvFiltered = ppvAll;
  const rules = [
    { name: "cricket", hide: HIDE_PPV_CRICKET },
    { name: "football", hide: HIDE_PPV_FOOTBALL },
  ];
  for (const rule of rules) {
    const id = getSportId(rule.name);
    const count = xoAll.filter((x) => x.out.sport_id === id).length;
    if (rule.hide && count > 0) {
      ppvFiltered = ppvFiltered.filter((x) => x.out.sport_id !== id);
      console.log(`[xo] ${count} ${rule.name} match(es): ${rule.name} XO se, ppv.st ka ${rule.name} hide`);
    } else {
      console.log(`[xo] ${rule.name} nahi mila: ppv.st ka ${rule.name} dikhaya ja raha hai`);
    }
  }

  const all = [...ppvFiltered, ...xoAll];
  const liveMatches = all
    .filter((x) => x.live)
    .map((x) => x.out)
    .sort(byStart);
  const upcomingMatches = all
    .filter((x) => !x.live)
    .map((x) => x.out)
    .sort(byStart);

  return {
    playlist_info: {
      last_update_time: new Date().toISOString(),
    },
    live_matches: liveMatches,
    total_upcoming_matches: upcomingMatches.length,
    upcoming_matches: upcomingMatches,
  };
}

async function main() {
  try {
    // Dono sources ek saath fetch; ek fail ho to doosre ka data phir bhi aaye
    console.log("Fetching source JSON (ppv.st + XO)...");
    const [ppvResult, xoResult] = await Promise.allSettled([
      fetchSourceJson(SOURCE_URL, {
        Referer: "https://ppv.st/",
        Origin: "https://ppv.st",
      }),
      fetchSourceJson(XO_URL),
    ]);

    const ppvData = ppvResult.status === "fulfilled" ? ppvResult.value : null;
    const xoData = xoResult.status === "fulfilled" ? xoResult.value : null;

    if (!ppvData) console.error("ppv.st failed:", ppvResult.reason.message);
    if (!xoData) console.error("XO failed:", xoResult.reason.message);
    if (!ppvData && !xoData) {
      throw new Error("Dono sources fail ho gaye, output update nahi hua");
    }

    console.log("Transforming to app model format...");
    const transformed = transformPlaylist(ppvData, xoData);

    fs.writeFileSync(
      OUTPUT_PATH,
      JSON.stringify(transformed, null, 2),
      "utf-8",
    );

    console.log(`Saved to ${OUTPUT_PATH}`);
    console.log(`Live matches: ${transformed.live_matches.length}`);
    console.log(`Upcoming matches: ${transformed.upcoming_matches.length}`);
  } catch (err) {
    console.error("Error:", err.message);
    process.exit(1);
  }
}

main();
