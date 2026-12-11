export const categoryLabels = Object.freeze({
  article: "Article",
  video: "Video",
  announcement: "Announcement",
  asset: "Asset",
  "sample-project": "Sample Project"
});

export function hasCategory(category) {
  return typeof category === "string" && Object.hasOwn(categoryLabels, category);
}

export function postCategories(categories = []) {
  const selected = Array.isArray(categories) ? categories.filter(hasCategory) : [];
  return selected.length ? [...new Set(selected)] : ["article"];
}

export function isDownloadAttachment(value) {
  return typeof value === "string" && value.startsWith("/assets/forgesim-posts/") &&
    /\.zip$/i.test(value) && !/[\\\x00-\x1f\x7f]/.test(value) &&
    value.slice(1).split("/").every(segment => segment && segment !== "." && segment !== "..");
}

export function downloadUrl(value) {
  if (isDownloadAttachment(value)) return value.split("/").map(encodeURIComponent).join("/");
  if (typeof value !== "string" || !/^https:\/\/[^\s/]+\S*$/i.test(value)) return "";
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password ? url.href : "";
  } catch {
    return "";
  }
}
