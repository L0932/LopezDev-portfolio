// Use Decap's widget renderer so Markdown and draft images preview as you edit.
(function registerForgeSimPreview() {
  const { CMS, h } = window;
  if (!CMS || !h) return;

  CMS.registerPreviewStyle("/style.css");
  CMS.registerPreviewStyle("/mediaqueries.css");
  CMS.registerPreviewStyle("/projects/forgesim/article.css");

  const defaultPoster = "/projects/forgesim/posts/scene-hierarchy/forgesim-video-poster.png";
  const formatDate = new Intl.DateTimeFormat("en-US", {
    dateStyle: "long",
    timeZone: "UTC"
  });

  function ArticlePreview({ entry, widgetFor, getAsset }) {
    const data = entry.getIn(["data"]).toJS();
    const publicationDate = new Date(data.date);
    const dateLabel = Number.isFinite(publicationDate.getTime())
      ? formatDate.format(publicationDate)
      : "";
    const videos = (data.videos || []).filter(video => video.file).map((video, index) =>
      h("figure", { className: "case-cover", key: index },
        h("video", {
          className: "article-video",
          style: { aspectRatio: "16 / 9", objectFit: "contain" },
          controls: true,
          muted: true,
          playsInline: true,
          preload: "none",
          src: getAsset(video.file).toString(),
          poster: video.poster ? getAsset(video.poster).toString() : defaultPoster
        }),
        video.caption && h("figcaption", {}, video.caption)
      )
    );

    return h("main", { className: "case-intro" },
      h("div", { className: "container" },
        h("article", { className: "case-decisions" },
          h("header", {},
            h("p", { className: "section-eyebrow" }, "Article",
              dateLabel && h("time", { dateTime: data.date }, " · " + dateLabel)
            ),
            h("h1", {}, data.title || "Untitled article"),
            h("p", { className: "case-hero-summary" }, data.summary)
          ),
          h("div", { className: "case-decision article-content" }, widgetFor("body")),
          ...videos
        )
      )
    );
  }

  CMS.registerPreviewTemplate("forgesim_articles", ArticlePreview);
})();
