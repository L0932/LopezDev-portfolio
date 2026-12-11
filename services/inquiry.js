const packageSelect = document.querySelector("#inquiry-package");

for (const link of document.querySelectorAll("[data-package]")) {
  link.addEventListener("click", event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;

    const requestedPackage = link.dataset.package;
    if ([...packageSelect.options].some(option => option.value === requestedPackage)) {
      packageSelect.value = requestedPackage;
    }
  });
}
