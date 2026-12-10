(function initializeTimeline() {
  const timeline = document.querySelector("[data-timeline]");
  if (!timeline) return;

  const archive = timeline.querySelector("[data-timeline-archive]");
  const period = timeline.querySelector("[data-timeline-period]");
  const posts = [...timeline.querySelectorAll(".timeline-post")].map((article) => ({
    article,
    date: article.querySelector("time").dateTime
  }));
  if (!posts.length) return;

  posts.sort((a, b) => b.date.localeCompare(a.date));
  const dates = [...new Set(posts.map(({ date }) => date))];
  const years = [...new Set(dates.map((date) => date.slice(0, 4)))];
  const buttons = [];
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
      for (const { article, date } of posts) {
        article.hidden = !date.startsWith(prefix);
      }
      for (const filter of buttons) {
        filter.setAttribute("aria-pressed", String(filter === button));
      }
      period.textContent = label;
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

  latest.click();
  archive.hidden = false;
  period.hidden = false;
})();
