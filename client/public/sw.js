// Keeps a copy of the app's own files, so that the page also opens without a connection.
// The network always comes first, so a copy never hides a new version. The tasks are not here, but in IndexedDB.
const COPIES = "tudulist-files";

addEventListener("install", () => skipWaiting());
addEventListener("activate", (event) => event.waitUntil(clients.claim()));
addEventListener("fetch", (event) => {
  if (!new URL(event.request.url).pathname.startsWith("/api/")) event.respondWith(load(event));
});

async function load(event) {
  const copies = await caches.open(COPIES);
  try {
    const response = await fetch(event.request);
    if (response.ok) event.waitUntil(copies.put(event.request, response.clone()));
    return response;
  } catch (error) {
    // A script tag asks with an Origin header and fetch() without one. The files are the same either way.
    const copy = await copies.match(event.request, { ignoreVary: true });
    if (!copy) throw error;
    return copy;
  }
}
