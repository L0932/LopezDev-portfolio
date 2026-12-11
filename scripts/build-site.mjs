import { cp, mkdir, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import MarkdownIt from "markdown-it";
import { categoryLabels, downloadUrl, hasCategory, isDownloadAttachment, postCategories } from "../admin/post-fields.mjs";

const markdown = new MarkdownIt({ html: false });
const sources = "content/forgesim";
const site = "dist";
const project = "projects/forgesim";
const articleRoot = join(project, "posts");
const marker = "<!-- Generated ForgeSim articles -->";
const galleryMarker = "<!-- Generated ForgeSim gallery -->";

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

async function renderGallery() {
  const source = "content/forgesim-gallery.json";
  const { screenshots, credits = "" } = JSON.parse(await readFile(source, "utf8"));
  if (!Array.isArray(screenshots) || !screenshots.length || typeof credits !== "string") {
    throw new Error(`${source} needs at least one screenshot and optional text credits.`);
  }

  const entries = await Promise.all(screenshots.map(async (screenshot, index) => {
    const { image, title, description, alt, short_title = "" } = screenshot ?? {};
    if (![title, description, alt].every(value => typeof value === "string" && value.trim()) ||
        typeof short_title !== "string") {
      throw new Error(`Screenshot ${index + 1} in ${source} needs a title, caption, and alt text.`);
    }
    if (typeof image !== "string" || !image.startsWith("/assets/") ||
        !/\.(png|jpe?g|webp|avif|gif)$/i.test(image) || /[\\\x00-\x1f\x7f]/.test(image) ||
        image.slice(1).split("/").some(part => !part || part === "." || part === "..")) {
      throw new Error(`Invalid image path for screenshot ${index + 1} in ${source}: ${image}`);
    }

    const info = await stat(image.slice(1)).catch(error => {
      if (error.code === "ENOENT") return null;
      throw error;
    });
    if (!info) {
      console.warn(`Skipping screenshot ${index + 1} in ${source}: missing image ${image}`);
      return null;
    }
    if (!info.isFile()) {
      throw new Error(`Image for screenshot ${index + 1} in ${source} is not a file: ${image}`);
    }

    return {
      image: image.split("/").map(encodeURIComponent).join("/"),
      title: escape(title), description: escape(description), alt: escape(alt),
      shortTitle: escape(short_title.trim() || title)
    };
  }));

  const images = entries.filter(Boolean);
  if (!images.length) return "";

  const thumbnails = images.map(({ image, title, description, alt, shortTitle }, index) =>
    `        <a class="gallery-thumbnail${index === 0 ? " is-active" : ""}" href="${image}"
           target="_blank" rel="noopener noreferrer" data-title="${title}"
           data-description="${description}" data-alt="${alt}">
          <img src="${image}" alt="" loading="lazy" />
          <span>${shortTitle}</span>
        </a>`
  ).join("\n");
  const fields = { ...images[0], credits: markdown.renderInline(credits), total: images.length, thumbnails };
  const template = await readFile("templates/forgesim-gallery.html", "utf8");
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => fields[key]);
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

async function renderDownloads(downloads, file) {
  if (!downloads.length) return "";
  const items = await Promise.all(downloads.map(async download => {
    const { label, url, license, credits = "" } = download ?? {};
    const href = downloadUrl(url);
    if (![label, license].every(value => typeof value === "string" && value.trim()) ||
        !href || typeof credits !== "string") {
      throw new Error(`Each download in ${file} needs link text, a ZIP attachment or HTTPS URL, and a license.`);
    }
    const attachment = isDownloadAttachment(url);
    if (attachment && !(await stat(url.slice(1)).catch(() => null))?.isFile()) {
      throw new Error(`Missing ZIP attachment in ${file}: ${url}`);
    }

    return `<li><a href="${escape(href)}"${attachment ? " download" : ""}>${escape(label)}</a><br />
              License: ${escape(license)}${credits.trim() ? `<br />Credits: ${escape(credits)}` : ""}</li>`;
  }));
  return `<section class="case-decision article-content article-downloads" aria-labelledby="downloads-title">
          <h2 id="downloads-title">Downloads</h2>
          <ul>${items.join("\n")}</ul>
        </section>`;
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

  const { title, date, summary, body, categories = [], downloads = [], videos = [] } =
    JSON.parse(await readFile(join(sources, file), "utf8"));
  if (![title, date, summary, body].every(value => typeof value === "string" && value.trim()) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(date) || !Array.isArray(videos) || !Array.isArray(downloads)) {
    throw new Error(`Invalid article fields: ${file}`);
  }
  if (!Array.isArray(categories) || !categories.every(hasCategory)) {
    throw new Error(`Invalid timeline categories in ${file}.`);
  }
  const published = new Date(date);
  if (!Number.isFinite(published.getTime()) || published.toISOString().slice(0, 10) !== date) {
    throw new Error(`Invalid publication date in ${file}: ${date}`);
  }

  const types = postCategories(categories);
  const labels = types.map(type => categoryLabels[type]);
  const fields = {
    title: escape(title),
    date,
    summary: escape(summary),
    displayDate: displayDate.format(published),
    categories: labels.join(" · "),
    body: markdown.render(body),
    downloads: await renderDownloads(downloads, file),
    videos: (await Promise.all(videos.map(renderVideo))).join("\n")
  };
  articles.push({ slug, fields, types, labels });
}

const overview = await readFile(join(project, "index.html"), "utf8");
if (overview.split(marker).length !== 2) throw new Error("Expected one ForgeSim article marker.");
if (overview.split(galleryMarker).length !== 2) throw new Error("Expected one ForgeSim gallery marker.");
const gallery = await renderGallery();

const servicesPath = join("services", "index.html");
const services = await readFile(servicesPath, "utf8");
// Set FREELANCE_AVAILABILITY in the build environment to show a public status.
const availabilityLabels = new Map([
  ["available", "Available for freelance projects"],
  ["limited", "Limited availability for freelance projects"],
  ["unavailable", "Currently unavailable for freelance projects"]
]);
const availability = availabilityLabels.get(process.env.FREELANCE_AVAILABILITY?.trim().toLowerCase());
const servicesPage = services.replace("<!-- Freelance availability -->", availability
  ? `<p class="services-availability">${availability}</p>`
  : "");

await rm(site, { recursive: true, force: true });
await mkdir(site);
const staticFiles = ["_redirects", "admin", "assets", "index.html", "mediaqueries.css",
  "projects", "robots.txt", "script.js", "services", "sitemap.xml", "style.css"];
await Promise.all(staticFiles.map(path => cp(path, join(site, path), { recursive: true })));
await writeFile(join(site, servicesPath), servicesPage);

articles.sort((a, b) => b.fields.date.localeCompare(a.fields.date) || a.slug.localeCompare(b.slug));
const cards = [];
for (const { slug, fields, types, labels } of articles) {
  const output = join(site, articleRoot, slug);
  await mkdir(output, { recursive: true });
  const html = template.replace(/\{\{(\w+)\}\}/g, (_, key) => fields[key]);
  await writeFile(join(output, "index.html"), html);
  cards.push(`        <article class="timeline-post" data-post-type="${types.join(" ")}">
          <p class="timeline-post-meta">
            ${labels.map(label => `<span class="timeline-post-type">${label}</span>`).join("\n            ")}
            <time datetime="${fields.date}">${fields.displayDate}</time>
          </p>
          <h3>${fields.title}</h3>
          <p>${fields.summary}</p>
          <a href="./posts/${slug}/">${types.includes("article") ? "Read the article" : "View post"}</a>
        </article>`);
}

const page = overview.replace(galleryMarker, () => gallery.trimEnd())
  .replace(marker, () => [marker, ...cards].join("\n"));
await writeFile(join(site, project, "index.html"), page);
console.log(`Built portfolio with ${articles.length} generated ForgeSim article(s).`);
