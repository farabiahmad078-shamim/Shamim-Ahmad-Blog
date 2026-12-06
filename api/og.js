// Serves a post page with per-post Open Graph tags for link previews.
// Crawlers (Facebook / WhatsApp / Telegram / X) read these tags from the
// HTML they fetch; humans get the same HTML and the SPA renders the post
// from the /post/<slug> path. The slug's post is read from Firestore
// (public read, same web API key the site itself already ships).
// Unknown slug or any fetch failure -> the home page, unchanged.
const SITE = "https://shamim-ahmad-blog.vercel.app";
const FIREBASE_API_KEY = "AIzaSyBRyf1dW-Rn8hDT4_d2C3ayVapdwU6pAPE";
const FIREBASE_PROJECT = "shamim-ahmad-blog";
// Posts whose cover lives only as a bundled base64 image inside index.html:
// their public cover files, so OG can point at a real URL.
const BUNDLED_COVER_URL = {
  "valo-thumbnail-kemon-hoy": SITE + "/covers/cover-valo-thumbnail-kemon-hoy.jpg",
  "talking-head-editing-guide": SITE + "/covers/cover-talking-head-editing-guide.jpg",
  "color-grading-basics": SITE + "/covers/cover-color-grading-basics.jpg",
  "reels-prothom-3-second-hook": SITE + "/covers/cover-reels-prothom-3-second-hook.jpg",
  "motion-graphics-keno-dorkar": SITE + "/covers/cover-motion-graphics-keno-dorkar.jpg",
  "shoot-er-age-preparation": SITE + "/covers/cover-shoot-er-age-preparation.jpg"
};
const FALLBACK_IMAGE = SITE + "/covers/og-home.jpg";
// Post covers are 1672x941; the home hero image is 1200x630.
const POST_IMAGE_SIZE = { w: "1672", h: "941" };
const HOME_IMAGE_SIZE = { w: "1200", h: "630" };

function esc(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;")
    .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
function strField(f, name) {
  const v = f && f[name];
  return v && typeof v.stringValue === "string" ? v.stringValue : "";
}
function replaceTag(html, re, replacement) {
  return re.test(html) ? html.replace(re, replacement) : html;
}

module.exports = async (req, res) => {
  const slug = String((req.query && req.query.slug) || "").trim();
  let html = "";
  try {
    const r = await fetch(SITE + "/");
    html = await r.text();
  } catch (e) { /* fall through: 502 below */ }
  if (!html) {
    res.status(502).send("Blog is unavailable right now.");
    return;
  }
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "public, max-age=300, s-maxage=3600");
  if (!slug) {
    res.send(html);
    return;
  }
  let post = null;
  try {
    const q = await fetch(
      "https://firestore.googleapis.com/v1/projects/" + FIREBASE_PROJECT +
      "/databases/(default)/documents/posts?pageSize=50&key=" + FIREBASE_API_KEY
    );
    const data = await q.json();
    for (const doc of (data.documents || [])) {
      const f = doc.fields || {};
      if (strField(f, "slug") === slug && strField(f, "status") !== "draft") {
        post = f;
        break;
      }
    }
  } catch (e) { /* fall through: home tags */ }
  if (!post) {
    res.send(html);
    return;
  }
  const title = strField(post, "title");
  const excerpt = strField(post, "excerpt") || title;
  const cover = strField(post, "cover") || strField(post, "thumbnail") ||
    BUNDLED_COVER_URL[slug] || FALLBACK_IMAGE;
  const isFallback = cover === FALLBACK_IMAGE;
  const size = isFallback ? HOME_IMAGE_SIZE : POST_IMAGE_SIZE;
  const pageTitle = title + " — শামীম আহমাদের ব্লগ";
  const pageUrl = SITE + "/post/" + encodeURIComponent(slug);

  html = replaceTag(html,
    /<meta property="og:type" content="[^"]*" \/>/,
    '<meta property="og:type" content="article" />');
  html = replaceTag(html,
    /<title>[^<]*<\/title>/,
    "<title>" + esc(pageTitle) + "</title>");
  html = replaceTag(html,
    /<meta property="og:title" content="[^"]*" \/>/,
    '<meta property="og:title" content="' + esc(pageTitle) + '" />');
  html = replaceTag(html,
    /<meta property="og:description" content="[^"]*" \/>/,
    '<meta property="og:description" content="' + esc(excerpt) + '" />');
  html = replaceTag(html,
    /<meta property="og:url" content="[^"]*" \/>/,
    '<meta property="og:url" content="' + esc(pageUrl) + '" />');
  html = replaceTag(html,
    /<meta property="og:image" content="[^"]*" \/>/,
    '<meta property="og:image" content="' + esc(cover) + '" />');
  html = replaceTag(html,
    /<meta property="og:image:width" content="[^"]*" \/>/,
    '<meta property="og:image:width" content="' + size.w + '" />');
  html = replaceTag(html,
    /<meta property="og:image:height" content="[^"]*" \/>/,
    '<meta property="og:image:height" content="' + size.h + '" />');
  html = replaceTag(html,
    /<meta property="og:image:alt" content="[^"]*" \/>/,
    '<meta property="og:image:alt" content="' + esc(title) + '" />');
  html = replaceTag(html,
    /<meta name="twitter:title" content="[^"]*" \/>/,
    '<meta name="twitter:title" content="' + esc(pageTitle) + '" />');
  html = replaceTag(html,
    /<meta name="twitter:description" content="[^"]*" \/>/,
    '<meta name="twitter:description" content="' + esc(excerpt) + '" />');
  html = replaceTag(html,
    /<meta name="twitter:image" content="[^"]*" \/>/,
    '<meta name="twitter:image" content="' + esc(cover) + '" />');
  res.send(html);
};
