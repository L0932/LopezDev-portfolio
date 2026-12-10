import { cp, mkdir, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import MarkdownIt from "markdown-it";

const markdown = new MarkdownIt({ html: false });
const sources = "content/forgesim";
const site = "dist";
const project = "projects/forgesim";
const articleRoot = join(project, "posts");
const marker = "<!-- Generated ForgeSim articles -->";

const escape = value => markdown.utils.escapeHtml(value);
const displayDate = new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "UTC" });

async function mediaPath(value, extension) {
  if (typeof value !== "string" ||
      !/^\/assets\/forgesim-posts\/[a-z0-9][a-z0-9._/-]*$/i.test(value) ||
      value.split("/").some(segment => segment === "." || segment === "..") ||
      !extension.test(value) ||
      !(await stat(value.slice(1)).catch(() => null))?.isFile()) {
    throw new Error(`Missing or invalid article media: ${value}`);
  }
  return escape(value);
}

async function renderVideo(video) {
  const file = await mediaPath(video.file, /\.mp4$/i);
  const poster = video.poster
    ? await mediaPath(video.poster, /\.(png|jpe?g|webp|avif)$/i)
    : "/projects/forgesim/posts/scene-hierarchy/forgesim-video-poster.png";
  if (typeof video.caption !== "string" || !video.caption.trim()) {
    throw new Error("Each demo video needs a caption.");
  }

  return `<figure class="case-cover">
          <video class="article-video" controls muted playsinline preload="none" poster="${poster}">
            <source src="${file}" type="video/mp4" />
          </video>
          <figcaption>${escape(video.caption)}</figcaption>
        </figure>`;
}

const template = await readFile("templates/forgesim-article.html", "utf8");
const articles = [];
for (const file of await readdir(sources)) {
  if (!file.endsWith(".json")) continue;
  const slug = file.slice(0, -5);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) ||
      await stat(join(articleRoot, slug)).catch(error => {
        if (error.code !== "ENOENT") throw error;
        return null;
      })) {
    throw new Error(`Invalid article slug or existing page: ${file}`);
  }

  const { title, date, summary, body, videos = [] } = JSON.parse(await readFile(join(sources, file), "utf8"));
  if (![title, date, summary, body].every(value => typeof value === "string" && value.trim()) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(date) || !Array.isArray(videos)) {
    throw new Error(`Invalid article fields: ${file}`);
  }
  const published = new Date(date);
  if (!Number.isFinite(published.getTime()) || published.toISOString().slice(0, 10) !== date) {
    throw new Error(`Invalid publication date in ${file}: ${date}`);
  }

  const fields = {
    title: escape(title),
    date,
    summary: escape(summary),
    displayDate: displayDate.format(published),
    body: markdown.render(body),
    videos: (await Promise.all(videos.map(renderVideo))).join("\n")
  };
  articles.push({ slug, fields });
}

const overview = await readFile(join(project, "index.html"), "utf8");
if (overview.split(marker).length !== 2) throw new Error("Expected one ForgeSim article marker.");

await rm(site, { recursive: true, force: true });
await mkdir(site);
const staticFiles = ["_redirects", "admin", "assets", "index.html", "mediaqueries.css",
  "projects", "robots.txt", "script.js", "sitemap.xml", "style.css"];
await Promise.all(staticFiles.map(path => cp(path, join(site, path), { recursive: true })));

articles.sort((a, b) => b.fields.date.localeCompare(a.fields.date) || a.slug.localeCompare(b.slug));
const cards = [];
for (const { slug, fields } of articles) {
  const output = join(site, articleRoot, slug);
  await mkdir(output, { recursive: true });
  const html = template.replace(/\{\{(\w+)\}\}/g, (_, key) => fields[key]);
  await writeFile(join(output, "index.html"), html);
  cards.push(`        <article class="timeline-post" data-post-type="article">
          <p class="timeline-post-meta">
            <span class="timeline-post-type">Article</span>
            <time datetime="${fields.date}">${fields.displayDate}</time>
          </p>
          <h3>${fields.title}</h3>
          <p>${fields.summary}</p>
          <a href="./posts/${slug}/">Read the article</a>
        </article>`);
}

await writeFile(join(site, project, "index.html"), overview.replace(marker, () => [marker, ...cards].join("\n")));
console.log(`Built portfolio with ${articles.length} generated ForgeSim article(s).`);
