import fs from "node:fs";
import path from "node:path";
import sanFranciscoJourney from "@/content/photo_maps/san_francisco.json";

const root = process.cwd();
const contentRoot = path.join(root, "src", "content", "blog");

export const seriesConfig = {
  becoming_dr_mana: {
    contentDir: "becoming_dr_mana",
    legacyCategory: "phdblog",
    legacyBase: "phdblog",
    title: "Becoming Dr. Mana",
    description: "A graduate-school archive about doctoral work, research identity, academic pressure, and the life I tried to keep building around the PhD.",
    cover: "/assets/images/phdblog_cover.webp",
    tags: ["Academic Life", "Research", "Doctoral Archive"],
    startingPointLabel: "First volume",
    subjectSlug: "research",
    subjectTitle: "Research",
    archived: true
  },
  europe_2023: {
    contentDir: path.join("travel", "europe_2023"),
    legacyCategory: "EUblog",
    legacyBase: "e_ublog",
    title: "Europe 2023",
    description: "A professional and personal archive from a multi-purpose European summer trip.",
    cover: "/assets/images/eu23cover.webp",
    tags: ["Travel"],
    subjectSlug: "travel",
    subjectTitle: "Travel",
    startingPointLabel: "First dispatch",
    landingHref: "/e_ublog",
    postBase: "/e_ublog"
  },
  travel: {
    contentDir: "travel",
    legacyCategory: "travel",
    legacyBase: "blog/travel",
    title: "Travel",
    description: "Travel writing from the Manalogue.",
    cover: "/assets/images/eu23cover.webp",
    tags: ["Travel"],
    subject: true,
    subjectSlug: "travel",
    subjectTitle: "Travel"
  },
  americanito_bcn: {
    contentDir: "americanito_bcn",
    legacyCategory: "bcnblog",
    legacyBase: "bcnblog",
    title: "Americanito in Barcelona",
    description: "A personal week-by-week archive from life abroad in Spain.",
    cover: "/assets/images/barcapic.webp",
    tags: ["Travel", "Barcelona", "Personal Archive"],
    subjectSlug: "travel",
    subjectTitle: "Travel",
    startingPointLabel: "First week",
    archived: true
  },
  consulting: {
    legacyCategory: "consulting",
    legacyBase: "blog/consulting",
    title: "Consulting",
    description: "Short essays on casino analytics, AI, marketing, personalization, and the operator-facing questions behind consulting work.",
    cover: "/assets/images/consultant_pic.webp",
    tags: ["Consulting", "Casino Marketing"],
    subject: true,
    subjectSlug: "consulting",
    subjectTitle: "Consulting",
    startingPointLabel: "First note"
  },
  research: {
    legacyCategory: "research",
    legacyBase: "blog/research",
    title: "Research",
    description: "Notes from research talks, conference rooms, academic communities, and the questions connecting gambling, hospitality, AI, and analytics.",
    cover: "/assets/photos/conf_gambling_risk_2026.webp",
    tags: ["Research", "Gaming Research"],
    subject: true,
    subjectSlug: "research",
    subjectTitle: "Research",
    startingPointLabel: "First research note",
    standalone: true
  },
  teaching: {
    legacyCategory: "teaching",
    legacyBase: "blog/teaching",
    title: "Teaching Notes",
    description: "Reflections on courses, classrooms, student engagement, hospitality education, and the moments that make teaching feel alive.",
    cover: "/assets/photos/fab333_2026_2.webp",
    tags: ["Teaching", "Hospitality Education", "FAB 333"],
    subject: true,
    subjectSlug: "teaching",
    subjectTitle: "Teaching",
    startingPointLabel: "First reflection",
    standalone: true
  }
};

const seriesByLegacyCategory = Object.fromEntries(
  Object.entries(seriesConfig).map(([seriesSlug, config]) => [config.legacyCategory, { seriesSlug, ...config }])
);

function parseValue(value = "") {
  return value.trim().replace(/^["']|["']$/g, "");
}

function parseList(value = "") {
  return parseValue(value)
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function parseBoolean(value = "") {
  return ["true", "yes", "1"].includes(parseValue(value).toLowerCase());
}

function uniqueTags(tags = []) {
  const seen = new Set();
  return tags.filter((tag) => {
    const key = tag.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function parseFrontMatter(source) {
  if (!source.startsWith("---")) {
    return { data: {}, body: source };
  }

  const end = source.indexOf("\n---", 3);
  if (end === -1) {
    return { data: {}, body: source };
  }

  const raw = source.slice(3, end).trim();
  const body = source.slice(end + 4).trim();
  const data = {};

  for (const line of raw.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const match = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (match) {
      data[match[1]] = parseValue(match[2]);
    }
  }

  return { data, body };
}

function slugFromFile(file) {
  return path.basename(file).replace(/\.mdx$/, "").replace(/_/g, "-");
}

function stripHtml(value) {
  return value
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function estimateReadingMinutes(content) {
  const words = stripHtml(content).split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 225));
}

function makeExcerpt(content) {
  const text = stripHtml(content);
  if (text.length <= 180) return text;
  return `${text.slice(0, 177).trim()}...`;
}

function addLazyImageHints(content) {
  return content.replace(/<img\b[^>]*>/gi, (tag) => {
    let nextTag = tag;

    if (!/\sloading\s*=/.test(nextTag)) {
      nextTag = nextTag.replace(/<img\b/i, '<img loading="lazy"');
    }

    if (!/\sdecoding\s*=/.test(nextTag)) {
      nextTag = nextTag.replace(/<img\b/i, '<img decoding="async"');
    }

    return nextTag;
  });
}

function normalizeBody(body) {
  return addLazyImageHints(body
    .replace(/className=/g, "class=")
    .replace(/\/>/g, ">")
    .trim());
}

function getHeadings(contentHtml) {
  return Array.from(contentHtml.matchAll(/<h([2-3])[^>]*>(.*?)<\/h\1>/gi)).map((match) => ({
    level: Number(match[1]),
    text: stripHtml(match[2])
  }));
}

function getImages(contentHtml) {
  return Array.from(contentHtml.matchAll(/<img[^>]+src=["']([^"']+)["'][^>]*>/gi))
    .map((match) => match[1])
    .filter(Boolean);
}

function readSeriesPosts(seriesSlug, { includeDrafts = false } = {}) {
  const config = seriesConfig[seriesSlug];
  const seriesDir = path.join(contentRoot, config?.contentDir || seriesSlug);

  if (!config || !fs.existsSync(seriesDir)) return [];

  return fs
    .readdirSync(seriesDir)
    .filter((file) => file.endsWith(".mdx"))
    .sort()
    .map((file) => {
      const sourcePath = path.join(seriesDir, file);
      const source = fs.readFileSync(sourcePath, "utf8");
      const { data, body } = parseFrontMatter(source);
      // Unfinished shells must not generate routes, search entries, or sitemap URLs.
      if (parseBoolean(data.draft) && !includeDrafts) return null;
      const slug = slugFromFile(file);
      const contentHtml = normalizeBody(body);
      const title = data.title || slug;
      const date = data.date || "";
      const frontMatterTags = parseList(data.tags);
      const seriesTags = config.tags || [];
      const tags = uniqueTags([...(config.subject ? [] : [config.title]), ...seriesTags, ...frontMatterTags]);
      const images = seriesSlug === "travel" && slug === "day-in-sf"
        ? sanFranciscoJourney.stops.map((stop) => stop.image)
        : getImages(contentHtml);
      const cover = data.cover || config.cover || "";
      const previewImage = data.cover || images[0] || config.cover || "";
      const routeHref = config.postBase ? `${config.postBase}/${slug}` : `/blog/${seriesSlug}/${slug}`;
      const legacyHref = data.legacyPath || `/${config.legacyBase}/${slug}`;
      const canonicalHref = config.archived ? `/${config.legacyBase}/${slug}` : routeHref;
      const href = canonicalHref;

      return {
        sourcePath,
        seriesSlug,
        seriesTitle: config.subject ? config.subjectTitle : config.title,
        collectionTitle: config.title,
        isSeries: !config.subject,
        subjectSlug: config.subjectSlug || "",
        subjectTitle: config.subjectTitle || "The Manalogue",
        landingHref: config.landingHref || "",
        legacyBase: config.legacyBase,
        legacyCategory: config.legacyCategory,
        standalone: Boolean(config.standalone),
        slug,
        title,
        date,
        cover,
        previewImage,
        archived: Boolean(config.archived),
        href,
        routeHref,
        legacyHref,
        canonicalHref,
        contentHtml,
        excerpt: makeExcerpt(contentHtml),
        images,
        readingMinutes: estimateReadingMinutes(contentHtml),
        headings: getHeadings(contentHtml),
        relatedHrefs: parseList(data.related),
        tags,
        map: {
          featured: parseBoolean(data.mapFeatured),
          country: data.country || "",
          city: data.city || "",
          region: data.region || "",
          company: data.company || "",
          logo: data.logo || "",
          workType: data.workType || "",
          coordinates: parseList(data.coordinates).map(Number).filter(Number.isFinite)
        }
      };
    }).filter(Boolean);
}

export function getAllPosts({ includeDrafts = false } = {}) {
  return Object.keys(seriesConfig).flatMap((series) => readSeriesPosts(series, { includeDrafts }));
}

export function getVisiblePosts() {
  return getAllPosts().filter((post) => !post.archived);
}

export function getRecentPosts(count = 6) {
  return getVisiblePosts()
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, count);
}

export function getMapFeaturedPosts() {
  return getAllPosts().filter((post) => post.map.featured);
}

export function getSeriesPosts(seriesSlug) {
  return readSeriesPosts(seriesSlug);
}

export function getSeriesInfo(seriesSlug) {
  const info = seriesConfig[seriesSlug];
  if (!info) return null;
  const posts = readSeriesPosts(seriesSlug);
  const coverImages = Array.from(new Set([
    info.cover,
    ...posts.flatMap((post) => post.images)
  ].filter(Boolean))).slice(0, 8);
  return { seriesSlug, ...info, coverImages };
}

export function isPublicSeries(seriesSlug) {
  const info = seriesConfig[seriesSlug];
  return Boolean(info && !info.archived && !info.standalone && !info.subject && !info.landingHref);
}

export function getPost(seriesSlug, slug) {
  // Allow direct local previews without publishing drafts into any index/export.
  return readSeriesPosts(seriesSlug, { includeDrafts: process.env.NODE_ENV === "development" })
    .find((post) => post.slug === slug) || null;
}

export function getLegacyPost(category, slug) {
  const series = seriesByLegacyCategory[category];
  if (!series) return null;
  return getPost(series.seriesSlug, slug);
}

export function getAdjacentPosts(post) {
  const posts = getSeriesPosts(post.seriesSlug);
  const index = posts.findIndex((candidate) => candidate.slug === post.slug);

  return {
    previous: index > 0 ? posts[index - 1] : null,
    next: index >= 0 && index < posts.length - 1 ? posts[index + 1] : null
  };
}

export function getRelatedPosts(post, count = 3) {
  const currentTags = new Set(post.tags.map((tag) => tag.toLowerCase()));
  const candidates = getAllPosts()
    .filter((candidate) => candidate.href !== post.href && (!candidate.archived || post.archived));
  const byHref = new Map(candidates.map((candidate) => [candidate.href, candidate]));
  const curated = [...new Set(post.relatedHrefs || [])].map((href) => byHref.get(href)).filter(Boolean);
  if (curated.length > 0) return curated.slice(0, count);

  return candidates
    .map((candidate) => {
      const tagScore = candidate.tags.filter((tag) => currentTags.has(tag.toLowerCase())).length;
      const seriesScore = candidate.seriesSlug === post.seriesSlug ? 3 : 0;
      return {
        ...candidate,
        relatedScore: seriesScore + tagScore
      };
    })
    .filter((candidate) => candidate.relatedScore > 0)
    .sort((a, b) => {
      if (b.relatedScore !== a.relatedScore) return b.relatedScore - a.relatedScore;
      return b.date.localeCompare(a.date);
    })
    .slice(0, count);
}

export function getSeriesSummaries() {
  return Object.entries(seriesConfig)
    .filter(([, config]) => !config.archived && !config.standalone && !config.subject)
    .map(([seriesSlug, config]) => ({
      seriesSlug,
      ...config,
      posts: readSeriesPosts(seriesSlug)
    }));
}
