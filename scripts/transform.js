const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

// ============ CONFIG ============
// Source 1: ppv.st (sab sports)
const SOURCE_URL = "https://api.ppv.st/api/streams";

// Source 2: Willow events (ye sab matches Cricket category mein jayenge)
const WILLOW_URL =
  "https://raw.githubusercontent.com/srhady/willow-event/refs/heads/main/live_sports.json";

// true = ppv.st ke cricket matches nahi dikhenge, cricket sirf Willow se aayega
// (baad mein ppv cricket wapas chahiye ho to isay false kar dein)
const HIDE_PPV_CRICKET = true;

// Source 3: footystreams.pk (website se scrape, sab matches Football mein)
const FOOTY_BASE_URL = "https://footystreams.pk";

// true = footystreams se football mile to ppv.st ka football hide,
// footystreams se kuch na mile to ppv.st ka football dikhega
const HIDE_PPV_FOOTBALL_WHEN_FOOTY = true;

// Willow ka "time" (jaise "Tomorrow 8 AM BDT") BDT yani UTC+6 mein hota hai
const WILLOW_TZ_OFFSET_HOURS = 6;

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
const MONTH_NAMES = [
  "jan",
  "feb",
  "mar",
  "apr",
  "may",
  "jun",
  "jul",
  "aug",
  "sep",
  "oct",
  "nov",
  "dec",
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

// ================= WILLOW (Source 2) =================

function willowReferenceDate(headerInfo) {
  const raw = (headerInfo && headerInfo.LastUpdate) || "";
  const m = String(raw).match(/(\d{1,2})-(\d{1,2})-(\d{4})/);
  if (m) {
    return { y: +m[3], mo: +m[2] - 1, d: +m[1] };
  }
  // Fallback: abhi ka waqt, BDT mein
  const bdt = new Date(Date.now() + WILLOW_TZ_OFFSET_HOURS * 3600 * 1000);
  return {
    y: bdt.getUTCFullYear(),
    mo: bdt.getUTCMonth(),
    d: bdt.getUTCDate(),
  };
}

function parseWillowTime(str, ref) {
  if (!str) return null;
  const text = String(str).toLowerCase();

  const t = text.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)/);
  if (!t) return null;
  let hour = parseInt(t[1], 10) % 12;
  if (t[3] === "pm") hour += 12;
  const minute = t[2] ? parseInt(t[2], 10) : 0;

  let y = ref.y;
  let mo = ref.mo;
  let d = ref.d;

  const md = text.match(
    /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})\b/,
  );
  if (md) {
    mo = MONTH_NAMES.indexOf(md[1]);
    d = parseInt(md[2], 10);
    // Saal nahi diya hota: reference se 6 mahine se zyada peeche ho to agla saal
    const refMs = Date.UTC(ref.y, ref.mo, ref.d);
    if (refMs - Date.UTC(y, mo, d) > 182 * 24 * 3600 * 1000) y += 1;
  } else if (/\btomorrow\b/.test(text)) {
    d += 1; // Date.UTC khud month/year aage kar deta hai
  }
  // Na din likha ho na date (jaise "7:30 AM BDT" ya "Today ...") = aaj

  const ms =
    Date.UTC(y, mo, d, hour, minute) - WILLOW_TZ_OFFSET_HOURS * 3600 * 1000;
  return Math.floor(ms / 1000);
}

function getWillowLinks(value) {
  let entries = [];
  if (value && typeof value === "object" && !Array.isArray(value)) {
    entries = Object.entries(value).map(([name, url]) => ({ name, url }));
  } else if (Array.isArray(value)) {
    entries = value.map((url) => ({ name: "", url }));
  } else {
    entries = String(value || "")
      .split(/[\s,]+/)
      .map((url) => ({ name: "", url }));
  }
  return entries
    .map((e) => ({
      name: String(e.name || "").trim(),
      url: String(e.url || "").trim(),
    }))
    .filter((e) => /^https?:\/\//i.test(e.url));
}

function splitDrmKey(drmKey) {
  const raw = String(drmKey || "").trim();
  if (!raw) return { first: null, second: null };
  const i = raw.indexOf(":");
  if (i === -1) return { first: raw, second: null };
  return {
    first: raw.slice(0, i).trim() || null,
    second: raw.slice(i + 1).trim() || null,
  };
}

function isWillowLive(m) {
  return /live/i.test(m.status || "");
}

function transformWillowMatch(m, ref) {
  const fullTitle = (m.title || m.synopsis || "").trim() || "Unknown Match";
  const matchId = generateMatchId(`willow-${m.match_id || fullTitle}`);
  const isLive = isWillowLive(m);

  const segments = fullTitle.split(/\s+-\s+/);
  const lastPart = segments[segments.length - 1] || "";
  let home = "";
  let away = "";
  if (/\s(vs|v)\.?\s/i.test(lastPart)) {
    const parts = lastPart.split(/\s+(?:vs|v)\.?\s+/i);
    home = (parts[0] || "").trim();
    away = (parts[1] || "").trim();
  }
  const leagueName =
    segments.length > 1 && (home || away)
      ? segments.slice(0, -1).join(" - ")
      : fullTitle;

  const title = home && away ? `${home} vs ${away}` : fullTitle;

  const { first, second } = splitDrmKey(m.drm_key);
  const links = getWillowLinks(m.stream_url_alpha);
  // Amazon wala server sab se pehle, baqi usi order mein jo source mein hai
  const isAmazon = (l) => /amazon/i.test(l.name);
  const ordered = [
    ...links.filter(isAmazon),
    ...links.filter((l) => !isAmazon(l)),
  ];

  const seenUrls = new Set();
  const streams = ordered
    .filter((l) => !seenUrls.has(l.url) && seenUrls.add(l.url))
    .map((l, i, arr) => ({
      server_name: l.name || (arr.length > 1 ? `Willow ${i + 1}` : "Willow"),
      play_url: l.url, // <- stream_url_alpha ki value
      is_new_format: true,
      required_referer: first, // <- drm_key colon se pehle
      required_referer2: second, // <- drm_key colon ke baad
    }));

  return {
    match_id: matchId,
    sport_name: "Cricket", // Willow ke sab matches cricket mein
    sport_id: getSportId("cricket"),
    slug: slugify(title, matchId),
    title: title, // <- sirf "Team A vs Team B"
    status: isLive ? "LIVE" : "NS", // <- status
    league: {
      league_name: leagueName,
      league_logo: "",
    },
    venue: "TBA",
    teams: {
      home_name: home || "Unknown",
      away_name: away || "Unknown",
      combined_logo: m.cover_image || DEFAULT_LOGO, // <- cover_image
    },
    timing: buildTiming(isLive, parseWillowTime(m.time, ref)), // <- time
    streams: streams,
  };
}

function transformWillow(data) {
  const matches = Array.isArray(data && data.Matches)
    ? data.Matches
    : Array.isArray(data)
      ? data
      : [];
  const ref = willowReferenceDate(data && data.HeaderInfo);
  return matches
    .filter(Boolean)
    .map((m) => ({ live: isWillowLive(m), out: transformWillowMatch(m, ref) }));
}

// =====================================================

// ================= FOOTYSTREAMS (Source 3) =================
// footy.py wali Python script ka JavaScript version

// Wahi headers jo Python script bhejti thi
const FOOTY_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  Referer: FOOTY_BASE_URL + "/",
};

// Python mein bhi yahi Referer tha, wahi play ke liye required_referer
const FOOTY_REFERER = FOOTY_BASE_URL + "/";

async function footyGet(url, timeoutMs) {
  const res = await fetch(url, {
    headers: FOOTY_HEADERS,
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
  return res.text();
}

function footyCleanText(html) {
  return String(html || "")
    .replace(/<[^>]+>/g, "")
    .trim();
}

function footyAbsolute(url) {
  if (!url) return url;
  if (url.startsWith("http")) return url;
  if (url.startsWith("//")) return "https:" + url;
  return FOOTY_BASE_URL + (url.startsWith("/") ? "" : "/") + url;
}

// Watch page se asal player ka embed URL (iframe), warna .m3u8 link
function footyExtractEmbedUrl(watchHtml) {
  const iframe = watchHtml.match(/<iframe[^>]*src=["']([^"']+)["']/i);
  if (iframe) return footyAbsolute(iframe[1]);
  const m3u8 = watchHtml.match(/["'](https?:\/\/[^"']+\.m3u8[^"']*)["']/i);
  if (m3u8) return m3u8[1];
  return null;
}

// Kai kaam ek saath, magar ek waqt mein zyada se zyada `limit`
async function mapLimit(items, limit, fn) {
  const results = new Array(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i], i);
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, worker),
  );
  return results;
}

// Event page ki links table: har row ek source (channel, mobile, quality, ads, language)
async function footyExtractStreams(eventHtml) {
  const rows = [
    ...eventHtml.matchAll(
      /<tr[^>]*class=["'][^"']*hover:bg-neutral-600[^"']*["'][^>]*>([\s\S]*?)<\/tr>/gi,
    ),
  ].map((m) => m[1]);

  const parsed = [];
  for (const row of rows) {
    const link = row.match(/<a[^>]*href=["']([^"']+)["']/i);
    if (!link) continue;
    const cells = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)]
      .map((m) => footyCleanText(m[1]))
      .filter((c) => c && c.toLowerCase() !== "watch");
    parsed.push({
      watchUrl: footyAbsolute(link[1]),
      channel: cells[0] || null,
      mobile: cells[1] || null,
      quality: cells[2] || null,
      ads: cells[3] || null,
      language: cells[4] || null,
    });
  }

  // Har Watch page khol kar embed URL nikalo
  return mapLimit(parsed, 4, async (st) => {
    let embedUrl = null;
    try {
      embedUrl = footyExtractEmbedUrl(await footyGet(st.watchUrl, 15000));
    } catch (e) {
      console.log(`  [footy] Watch page fail: ${st.watchUrl} (${e.message})`);
    }
    return { ...st, embedUrl };
  });
}

// Homepage -> matches -> event pages -> streams
async function getFootyMatches() {
  const homeHtml = await footyGet(FOOTY_BASE_URL + "/", 20000);

  const events = [
    ...homeHtml.matchAll(
      /<a[^>]*href=["'](?:https:\/\/footystreams\.pk)?\/events\/([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi,
    ),
  ];

  const now = Date.now();
  const seenSlugs = new Set();
  const candidates = [];

  for (const [, slug, content] of events) {
    if (!slug.includes("-vs-")) continue;
    if (seenSlugs.has(slug)) continue;

    // Sirf live ya agle 24 ghante wale matches (Python jaisa)
    const startM = content.match(/data-start=["']([^"']+)["']/);
    const endM = content.match(/data-end=["']([^"']+)["']/);
    const startMs = startM ? Date.parse(startM[1]) : NaN;
    const endMs = endM ? Date.parse(endM[1]) : NaN;
    if (!isNaN(startMs) && !isNaN(endMs)) {
      if (!(startMs - 24 * 3600 * 1000 <= now && now <= endMs)) continue;
    }

    const teamBlocks = [
      ...content.matchAll(
        /<div[^>]*class=["'][^"']*flex gap-2 items-center[^"']*["'][^>]*>([\s\S]*?)<\/div>/g,
      ),
    ].map((m) => m[1]);

    const teams = [];
    const images = [];
    for (const block of teamBlocks) {
      const name = footyCleanText(block);
      if (name) teams.push(name);
      const img = block.match(/<img[^>]*src=["']([^"']+)["']/i);
      if (img) images.push(footyAbsolute(img[1]));
    }
    if (teams.length < 2 || images.length < 2) continue;

    seenSlugs.add(slug);
    candidates.push({
      slug,
      home: teams[0],
      away: teams[1],
      homeLogo: images[0],
      awayLogo: images[1],
      startMs: isNaN(startMs) ? null : startMs,
      endMs: isNaN(endMs) ? null : endMs,
      eventUrl: footyAbsolute(`/events/${slug}`),
    });
  }

  console.log(
    `[footy] ${candidates.length} match(es) mile, streams nikal raha hoon...`,
  );

  return mapLimit(candidates, 3, async (c) => {
    let streams = [];
    try {
      streams = await footyExtractStreams(await footyGet(c.eventUrl, 15000));
    } catch (e) {
      console.log(`  [footy] Event page fail: ${c.eventUrl} (${e.message})`);
    }
    return { ...c, streams };
  });
}

function isFootyLive(c) {
  if (!c.startMs) return false;
  const now = Date.now();
  return now >= c.startMs && (!c.endMs || now <= c.endMs);
}

function transformFootyMatch(c) {
  const title = `${c.home} vs ${c.away}`;
  const matchId = generateMatchId(`footy-${c.slug}`);
  const isLive = isFootyLive(c);

  // Embed URL wale links hi rakho (duplicate hata kar)
  const seen = new Set();
  const usable = c.streams.filter(
    (st) => st.embedUrl && !seen.has(st.embedUrl) && seen.add(st.embedUrl),
  );

  // Har channel ke andar SD pehle, HD baad mein (ppv.st jaisa)
  const channelOrder = new Map();
  usable.forEach((st) => {
    const key = String(st.channel || "")
      .toLowerCase()
      .trim();
    if (!channelOrder.has(key)) channelOrder.set(key, channelOrder.size);
  });
  const ordered = usable
    .map((st, i) => ({ st, i }))
    .sort((a, b) => {
      const ka = channelOrder.get(
        String(a.st.channel || "")
          .toLowerCase()
          .trim(),
      );
      const kb = channelOrder.get(
        String(b.st.channel || "")
          .toLowerCase()
          .trim(),
      );
      if (ka !== kb) return ka - kb;
      const qa = ppvQualityRank(a.st.quality);
      const qb = ppvQualityRank(b.st.quality);
      if (qa !== qb) return qa - qb;
      return a.i - b.i;
    })
    .map((x) => x.st);

  const streams = ordered.map((st, i) => {
    let name = st.channel || `Link ${i + 1}`;
    if (st.quality) name += ` (${st.quality})`;
    if (st.language) name += ` - ${st.language}`;
    return {
      server_name: name,
      play_url: st.embedUrl, // <- Watch page ka embed URL
      is_new_format: true,
      required_referer: FOOTY_REFERER, // <- Python script wala Referer
      required_referer2: null,
    };
  });

  const startAt = c.startMs ? Math.floor(c.startMs / 1000) : null;

  return {
    match_id: matchId,
    sport_name: "Football", // footystreams ke sab matches football mein
    sport_id: getSportId("football"),
    slug: slugify(title, matchId),
    title: title,
    status: isLive ? "LIVE" : "NS",
    league: {
      league_name: "Football",
      league_logo: "",
    },
    venue: "TBA",
    teams: {
      home_name: c.home,
      away_name: c.away,
      combined_logo: c.homeLogo || DEFAULT_LOGO, // <- team 1 ka logo
    },
    timing: buildTiming(isLive, startAt), // <- data-start
    streams: streams,
  };
}

// ===========================================================

function transformPlaylist(ppvData, willowData, footyMatches) {
  const byStart = (a, b) =>
    (a.timing.start_time_timestamp || 0) - (b.timing.start_time_timestamp || 0);

  // Source 1 (ppv.st)
  const ppvAll = ppvData
    ? extractMatches(ppvData).map((m) => ({
        live: isLiveMatch(m),
        out: transformMatch(m),
      }))
    : [];

  let ppvFiltered = HIDE_PPV_CRICKET
    ? ppvAll.filter((x) => x.out.sport_id !== getSportId("cricket"))
    : ppvAll;

  // Source 3 (footystreams) - football
  const footyAll = (footyMatches || []).map((c) => ({
    live: isFootyLive(c),
    out: transformFootyMatch(c),
  }));

  // footystreams se kam az kam ek chalne wala link mila -> ppv.st ka football hide
  // kuch na mila -> ppv.st ka football dikhao
  const footyHasData = footyAll.some((x) => x.out.streams.length > 0);
  if (HIDE_PPV_FOOTBALL_WHEN_FOOTY && footyHasData) {
    ppvFiltered = ppvFiltered.filter(
      (x) => x.out.sport_id !== getSportId("football"),
    );
  }
  console.log(
    footyHasData
      ? "[footy] Data mila: football footystreams se, ppv.st ka football hide"
      : "[footy] Data nahi mila: ppv.st ka football dikhaya ja raha hai",
  );

  // Source 2 (Willow) - cricket
  const willowAll = willowData ? transformWillow(willowData) : [];

  // footystreams se link na mile to us ke matches bhi na dikhao (double na hon)
  const footyUsed = footyHasData ? footyAll : [];

  const all = [...ppvFiltered, ...willowAll, ...footyUsed];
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
    console.log("Fetching sources (ppv.st + Willow + footystreams)...");
    const [ppvResult, willowResult, footyResult] = await Promise.allSettled([
      fetchSourceJson(SOURCE_URL, {
        Referer: "https://ppv.st/",
        Origin: "https://ppv.st",
      }),
      fetchSourceJson(WILLOW_URL),
      getFootyMatches(),
    ]);

    const ppvData = ppvResult.status === "fulfilled" ? ppvResult.value : null;
    const willowData =
      willowResult.status === "fulfilled" ? willowResult.value : null;

    if (!ppvData) console.error("ppv.st failed:", ppvResult.reason.message);
    if (!willowData)
      console.error("Willow failed:", willowResult.reason.message);
    const footyMatches =
      footyResult.status === "fulfilled" ? footyResult.value : null;
    if (!footyMatches)
      console.error("footystreams failed:", footyResult.reason.message);

    if (!ppvData && !willowData && !footyMatches) {
      throw new Error("Saare sources fail ho gaye, output update nahi hua");
    }

    console.log("Transforming to app model format...");
    const transformed = transformPlaylist(ppvData, willowData, footyMatches);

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
