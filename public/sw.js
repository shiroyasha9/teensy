// The old app installed a service worker. This one replaces it, clears its caches and removes itself.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => {
	event.waitUntil(
		(async () => {
			for (const name of await caches.keys()) {
				await caches.delete(name);
			}
			await self.registration.unregister();
		})(),
	);
});
