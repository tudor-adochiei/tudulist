/**
 * Lets the page open without a connection. The service worker, public/sw.js, copies every file that passes through it.
 * The files of a first visit were loaded before it was there, so they are asked for once more.
 */
export async function keepPageForOffline(): Promise<void> {
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    const loaded = performance.getEntriesByType("resource").map(({ name }) => name);
    for (const file of ["/", ...loaded.filter((name) => !name.includes("/api/"))]) void fetch(file);
  });
  await navigator.serviceWorker.register("/sw.js");
}
