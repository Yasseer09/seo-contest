(() => {
  if (location.pathname !== "/clubs/robotica" || location.search) {
    throw new Error("Open Robótica with no filters before installing the delay.");
  }
  if (window.seaDemoDelay) {
    throw new Error("Restore the previous delay before installing another one.");
  }

  const originalFetch = window.fetch;
  const marker = document.documentElement.dataset;
  let releaseResponse;
  marker.seaDemoDelay = "armed";

  window.fetch = async (...args) => {
    const input = args[0];
    const url = new URL(input instanceof Request ? input.url : input, location.href);
    const response = await originalFetch.apply(window, args);
    if (
      marker.seaDemoDelay === "armed" &&
      url.pathname === "/clubs/robotica" &&
      url.searchParams.get("q") === "Pablo" &&
      response.ok &&
      response.headers.get("content-type")?.includes("text/x-component")
    ) {
      const gate = new Promise((resolve) => {
        releaseResponse = resolve;
      });
      marker.seaDemoDelay = "held";
      await gate;
    }
    return response;
  };

  function restore() {
    window.fetch = originalFetch;
    releaseResponse?.();
    delete marker.seaDemoDelay;
    delete window.seaDemoDelay;
  }

  function clubState() {
    const heading = document.querySelector("main h1");
    const rows = [...document.querySelectorAll("main tbody tr")].map((row) =>
      row.innerText.replace(/\s+/g, " ").trim(),
    );
    if (
      location.pathname !== "/clubs/ciberseguridad" ||
      heading?.innerText !== "Ciberseguridad" ||
      !rows.some((row) => row.includes("Carmen Díaz")) ||
      !rows.some((row) => row.includes("Lucía Martín (tú)") && row.includes("MEMBER")) ||
      rows.some((row) => row.includes("Pablo Torres"))
    ) {
      throw new Error("Ciberseguridad must show its own directory and Lucía as MEMBER.");
    }

    const controls = [...document.querySelectorAll('main button, main a, main [role="menuitem"]')]
      .filter((element) => element.getClientRects().length > 0)
      .map((element) => ({
        name: element.getAttribute("aria-label") ?? element.innerText.trim(),
        disabled: element.matches(":disabled, [aria-disabled=true]"),
      }));
    return { club: heading.innerText, viewer: heading.parentElement.parentElement.innerText, rows, controls };
  }

  window.seaDemoDelay = {
    restore,
    async verify() {
      try {
        if (marker.seaDemoDelay !== "held") {
          throw new Error("No successful Robótica directory response was held.");
        }
        const before = clubState();
        releaseResponse();
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const after = clubState();
        if (JSON.stringify(before) !== JSON.stringify(after)) {
          throw new Error("The visible club context changed after releasing the Robótica response.");
        }
        return { result: "passed", club: after.club, rows: after.rows.length, controls: after.controls.length };
      } finally {
        restore();
      }
    },
  };
  return "armed";
})()
