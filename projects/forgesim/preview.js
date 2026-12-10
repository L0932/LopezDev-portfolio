const previewPlayer = document.querySelector("[data-preview-player]");

if (previewPlayer) {
  let playerFrame;

  for (const link of document.querySelectorAll("[data-play-preview]")) {
    link.addEventListener("click", (event) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

      event.preventDefault();
      if (!playerFrame) {
        playerFrame = document.createElement("iframe");
        playerFrame.title = "ForgeSim preview walkthrough";
        playerFrame.src = "https://www.youtube-nocookie.com/embed/Zy7cbPEg-zg?autoplay=1";
        playerFrame.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
        playerFrame.referrerPolicy = "strict-origin-when-cross-origin";
        previewPlayer.replaceChildren(playerFrame);
      }

      previewPlayer.scrollIntoView({ block: "nearest" });
      playerFrame.focus({ preventScroll: true });
    });
  }
}
