const CACHE_NAME = "wrc-app-v149";
const APP_SHELL = [
  "./modules/arena/arena-engine.mjs",
  "./modules/arena/arena-commands.mjs",
  "./modules/arena/arena-store.mjs",
  "./modules/arena/arena-ui.mjs",
  "./modules/arena/arena.css",
  "./",
  "./index.html",
  "./style.css",
  "./config.js",
  "./entries-service.js",
  "./entries-utils.js",
  "./insights-rendering.js",
  "./scoring.js",
  "./utils.js",
  "./wurstrand-logo.png",
  "./wursti-monatsziel.png",
  "./wursti-run-sprite.png",
  "./wursti-wave.png",
  "./player-assets/thorsten.png",
  "./player-assets/basti.png",
  "./player-assets/marian-gomesch.png",
  "./player-assets/fabi.png",
  "./merch-assets/wrc-performance-hoodie.webp",
  "./merch-assets/bertha-bohne-plueschtier.webp",
  "./merch-assets/wrc-trinkflasche.webp",
  "./merch-assets/ich-haette-gewonnen-pokal.webp",
  "./merch-assets/marians-meistertorte.webp",
  "./merch-assets/anti-ausreden-spray.webp",
  "./merch-assets/wrc-duftbaum.webp",
  "./merch-assets/wrc-energy-drink.webp",
  "./merch-assets/wrc-power-socken.webp",
  "./merch-assets/wursti-di-pizza-kochbuch.webp",
  "./merch-assets/wrc-mystery-box.webp",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png",
  "./icons/apple-touch-icon.png",
  "./modules/daily/daily.css",
  "./modules/daily/daily-pool.js",
  "./modules/daily/daily-manager.js",
  "./modules/daily/daily-storage.js",
  "./modules/daily/daily.js",
  "./modules/dart/dart.css",
  "./modules/dart/dart.js",
  "./modules/dart-stats/dart-stats.css",
  "./modules/dart-stats/dart-stats.js",
  "./modules/dart-caller/dart-caller.css",
  "./modules/dart-caller/dart-caller-audio.js",
  "./modules/dart-caller/dart-walkon-catalog.js",
  "./modules/dart-caller/dart-walkons.js",
  "./modules/dart-caller/dart-walkons.css",
  "./modules/dart-caller/dart-caller.js",
  "./modules/dart-caller/dart-fitness.js",
  "./modules/dart-caller/dart-cricket.css",
  "./modules/dart-caller/dart-cricket.js",
  "./modules/frisbee/frisbee.css",
  "./modules/frisbee/frisbee.js",
  "./modules/uno/uno.css",
  "./modules/uno/uno.js",
  "./modules/uno/uno-rules-data.js",
  "./modules/uno/uno-rules.js",
  "./modules/uno/uno-rules.css",
  "./modules/uno/uno-rules-images/uno-flip-dunkel-eins-tauschkarte.png",
  "./modules/uno/uno-rules-images/uno-flip-dunkel-farbwahl.png",
  "./modules/uno/uno-rules-images/uno-flip-dunkel-plus5.png",
  "./modules/uno/uno-rules-images/uno-flip-dunkel-richtungswechsel-kreis.png",
  "./modules/uno/uno-rules-images/uno-flip-dunkel-richtungswechsel-pfeile.png",
  "./modules/uno/uno-rules-images/uno-flip-dunkel-ziehen-bis-farbe.png",
  "./modules/uno/uno-rules-images/uno-flip-hell-aussetzen.png",
  "./modules/uno/uno-rules-images/uno-flip-hell-flip.png",
  "./modules/uno/uno-rules-images/uno-flip-hell-plus1.png",
  "./modules/uno/uno-rules-images/uno-flip-hell-plus2-farbwahl.png",
  "./modules/table-tennis/table-tennis.css",
  "./modules/table-tennis/table-tennis.js",
  "./modules/game-collection/game-collection.css",
  "./modules/game-collection/game-collection.js",
  "./modules/mascots/mascots.css",
  "./modules/mascots/mascots.js",
  "./modules/post/post.css",
  "./modules/post/post-data.js",
  "./modules/post/post.js",
  "./modules/community-birthdays/community-birthdays.js",
  "./modules/seasonal/seasonal.css",
  "./modules/seasonal/seasonal.js",
  "./modules/year-review/year-review.css",
  "./modules/year-review/year-review.js",
  "./modules/insights/insights.js",
  "./modules/insights/occasions.js",
  "./modules/year-review/wrapped-data.js",
  "./modules/year-review/wrapped-story.js",
  "./modules/birthday/birthday.js",
  "./modules/birthday/birthday-scene.js",
  "./modules/birthday/birthday-scene.css",
  "./modules/birthday/member-birthday-data.js",
  "./modules/birthday/member-birthday.js",
  "./modules/birthday/member-birthday.css",
  "./modules/birthday/jubilee-gala.js",
  "./modules/birthday/jubilee-gala.css",
  "./modules/birthday/fabi-2026.json",
  "./modules/holidays/holiday-calendar.js",
  "./modules/holidays/holiday-data.js",
  "./modules/holidays/holidays.js",
  "./modules/holidays/newyear.js",
  "./modules/holidays/newyear.css",
  "./modules/holidays/annual-notice.js",
  "./modules/holidays/annual-notice.css",
  "./modules/holidays/spring-core.js",
  "./modules/holidays/spring-data.js",
  "./modules/holidays/spring-insights.js",
  "./modules/holidays/spring-art.js",
  "./modules/holidays/spring-locations.js",
  "./modules/holidays/spring-ui.js",
  "./modules/holidays/spring.css",
  "./modules/holidays/christmas-season.js",
  "./modules/holidays/holidays.css",
  "./modules/holidays/halloween-core.js",
  "./modules/holidays/halloween-data.js",
  "./modules/holidays/halloween.js",
  "./modules/holidays/halloween.css",
  "./modules/bob/bob.css",
  "./modules/bob/bob-core.js",
  "./modules/bob/bob-data.js",
  "./modules/bob/bob.js",
  "./modules/bob/bob-crop.js",
  "./modules/bob/frames/baroque.svg",
  "./modules/bob/frames/rococo.svg",
  "./modules/bob/frames/renaissance.svg",
  "./modules/bob/frames/antique.svg",
  "./modules/dashboard/dashboard.css",
  "./modules/dashboard/month-crests.css",
  "./modules/dashboard/month-crests.js",
  "./modules/dashboard/month-crests/01.webp",
  "./modules/dashboard/month-crests/02.webp",
  "./modules/dashboard/month-crests/03.webp",
  "./modules/dashboard/month-crests/04.webp",
  "./modules/dashboard/month-crests/05.webp",
  "./modules/dashboard/month-crests/06.webp",
  "./modules/dashboard/month-crests/07.webp",
  "./modules/dashboard/month-crests/08.webp",
  "./modules/dashboard/month-crests/09.webp",
  "./modules/dashboard/month-crests/10.webp",
  "./modules/dashboard/month-crests/11.webp",
  "./modules/dashboard/month-crests/12.webp",
  "./modules/dashboard/stories-core.js",
  "./modules/dashboard/stories.js",
  "./modules/month-archive/month-archive.css",
  "./modules/analysis/analysis.css",
  "./modules/wursti-walk/wursti-walk.css",
  "./modules/wursti-walk/wursti-walk.js",
  "./modules/merch/merch.css",
  "./modules/merch/merch.js",
  "./modules/pwa/pwa.css",
  "./modules/pwa/pwa.js",
  "./modules/clubs/clubs.css",
  "./modules/clubs/clubs.js",
  "./modules/bonus-streaks/bonus-streaks-core.js",
  "./modules/bonus-streaks/bonus-streaks.js",
  "./modules/bonus-streaks/bonus-streaks.css",
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys
          .filter(key => key.startsWith("wrc-app-") && key !== CACHE_NAME)
          .map(key => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const request = event.request;

  if (request.method !== "GET") return;

  const requestUrl = new URL(request.url);
  if (requestUrl.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then(response => {
          if (!response.ok) throw new Error("Navigation unavailable");
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put("./index.html", copy));
          return response;
        })
        .catch(() => caches.open(CACHE_NAME).then(cache => cache.match("./index.html")))
    );
    return;
  }

  const isCodeAsset = ["script", "style"].includes(request.destination)
    || /\.(?:m?js|css)$/.test(requestUrl.pathname);

  if (isCodeAsset) {
    event.respondWith(
      fetch(request)
        .then(response => {
          if (!response.ok) throw new Error("Asset unavailable");
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => caches.open(CACHE_NAME).then(cache => cache.match(request)))
    );
    return;
  }

  event.respondWith(
    caches.open(CACHE_NAME).then(cache => cache.match(request)).then(cachedResponse => {
      if (cachedResponse) return cachedResponse;
      const networkResponse = fetch(request)
        .then(response => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
          }
          return response;
        });

      return cachedResponse || networkResponse;
    })
  );
});
