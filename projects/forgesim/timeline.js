(async function initializeTimeline() {
  const timeline = document.querySelector("[data-timeline]");
  if (!timeline) return;

  const archive = timeline.querySelector("[data-timeline-archive]");
  const period = timeline.querySelector("[data-timeline-period]");
  const typeFilter = timeline.querySelector("[data-timeline-type-filter]");
  const typeSelect = typeFilter.querySelector("select");
  const feed = timeline.querySelector(".timeline-feed");
  const existingReleaseLinks = new Set(
    [...feed.querySelectorAll('[data-post-type~="release"] a')].map((link) => link.href)
  );

  // Keep the curated cards and their summaries when a release already has one.
  for (const release of await forgeSimReleases) {
    const url = `https://github.com/L0932/ForgeSim/releases/tag/${release.tag_name}`;
    if (existingReleaseLinks.has(url)) continue;
    existingReleaseLinks.add(url);

    const article = document.createElement("article");
    article.className = "timeline-post";
    article.dataset.postType = "release";

    const meta = document.createElement("p");
    meta.className = "timeline-post-meta";
    const label = document.createElement("span");
    label.className = "timeline-post-type";
    label.textContent = "Release notes";
    const time = document.createElement("time");
    const published = new Date(release.published_at);
    time.dateTime = published.toISOString().slice(0, 10);
    time.textContent = published.toLocaleDateString("en-US", {
      dateStyle: "long",
      timeZone: "UTC"
    });
    meta.append(label, time);

    const title = document.createElement("h3");
    title.textContent = release.name?.trim() || `ForgeSim ${release.tag_name.slice(1)}`;
    const link = document.createElement("a");
    link.href = url;
    link.textContent = `Read the ${release.tag_name.slice(1)} release notes`;
    article.append(meta, title, link);
    feed.append(article);
  }

  const posts = [...timeline.querySelectorAll(".timeline-post")].map((article) => ({
    article,
    date: article.querySelector("time").dateTime,
    types: (article.dataset.postType || "").split(/\s+/)
  }));
  if (!posts.length) return;

  posts.sort((a, b) => b.date.localeCompare(a.date));
  const dates = [...new Set(posts.map(({ date }) => date))];
  const years = [...new Set(dates.map((date) => date.slice(0, 4)))];
  const buttons = [];
  let selectedPrefix = "";
  let selectedPeriod = "Latest updates";

  function renderPosts() {
    const type = typeSelect.value;
    let hasMatches = false;
    for (const { article, date, types } of posts) {
      const matches = date.startsWith(selectedPrefix) &&
        (!type || types.includes(type));
      article.hidden = !matches;
      hasMatches ||= matches;
    }
    period.textContent = hasMatches
      ? selectedPeriod
      : `${selectedPeriod} · No posts match these filters.`;
  }

  const formatDate = (date, options) => new Intl.DateTimeFormat("en-US", {
    ...options,
    timeZone: "UTC"
  }).format(new Date(date));

  for (const { article } of posts) {
    article.parentElement.append(article);
  }

  function addFilter(parent, prefix, label, buttonText = label) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = buttonText;
    button.setAttribute("aria-pressed", "false");
    buttons.push(button);
    button.addEventListener("click", () => {
      selectedPrefix = prefix;
      selectedPeriod = label;
      for (const filter of buttons) {
        filter.setAttribute("aria-pressed", String(filter === button));
      }
      renderPosts();
    });
    parent.append(button);
    return button;
  }

  function addGroup(parent, label, open) {
    const group = document.createElement("details");
    const summary = document.createElement("summary");
    group.open = open;
    summary.textContent = label;
    group.append(summary);
    parent.append(group);
    return group;
  }

  const latest = addFilter(archive, "", "Latest updates", "Latest");
  for (const year of years) {
    const yearGroup = addGroup(archive, year, dates[0].startsWith(year));
    addFilter(yearGroup, year, year, `All of ${year}`);

    const yearDates = dates.filter((date) => date.startsWith(year));
    const months = [...new Set(yearDates.map((date) => date.slice(0, 7)))];
    for (const month of months) {
      const monthName = formatDate(month + "-01", { month: "long" });
      const monthGroup = addGroup(yearGroup, monthName, dates[0].startsWith(month));
      addFilter(monthGroup, month, `${monthName} ${year}`, `All of ${monthName}`);

      for (const date of yearDates.filter((day) => day.startsWith(month))) {
        addFilter(
          monthGroup,
          date,
          formatDate(date, { month: "long", day: "numeric", year: "numeric" }),
          formatDate(date, { month: "short", day: "numeric" })
        );
      }
    }
  }

  typeSelect.addEventListener("change", renderPosts);
  latest.click();
  typeFilter.hidden = false;
  archive.hidden = false;
  period.hidden = false;
})();
