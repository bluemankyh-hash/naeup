/* 나의 업무 — 앱 화면 보관 담당 (서비스 워커)
   · 화면 파일(index.html)은 보관본을 바로 보여 주고, 뒤에서 새 버전을 받아 바꿔 둠
   · 주소에 ?v= · ?code= 같은 꼬리가 붙은 열기(새 버전 적용·로그인)는 항상 인터넷에서 새로 받음
   · version.json 과 구글 서버 호출(자료)은 보관하지 않음 → 자료는 항상 최신 */
var CACHE = 'naeup-shell-v1';
var LIBS = /cdnjs\.cloudflare\.com\/ajax\/libs\/(pdf\.js|xlsx)\/|cdn\.jsdelivr\.net\/gh\/orioncactus\/pretendard/;

self.addEventListener('install', function(e) {
  e.waitUntil(caches.open(CACHE).then(function(c) { return c.addAll(['./', './manifest.json', './icon-192.png']).catch(function() {}); }));
  self.skipWaiting();
});
self.addEventListener('activate', function(e) {
  e.waitUntil(caches.keys().then(function(keys) {
    return Promise.all(keys.filter(function(k) { return k.indexOf('naeup-shell-') === 0 && k !== CACHE; }).map(function(k) { return caches.delete(k); }));
  }).then(function() { return self.clients.claim(); }));
});

function putShell(res) {
  if (!res || !res.ok || res.type !== 'basic') return Promise.resolve();
  var copy = res.clone();
  return caches.open(CACHE).then(function(c) { return c.put('./', copy); }).catch(function() {});
}

self.addEventListener('fetch', function(e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);

  // 1) 앱 화면 열기
  // 나의 업무 첫 화면(./ 또는 index.html)만 보관본으로 열기 — naraj.html 같은 다른 화면은 그대로 인터넷에서
  if (req.mode === 'navigate' && url.origin === location.origin && /\/(index\.html)?$/.test(url.pathname)) {
    if (url.search) {   // 새 버전 적용(?v=)·로그인(?code=) → 인터넷 먼저
      e.respondWith(fetch(req, { cache: 'no-cache' }).then(function(res) { e.waitUntil(putShell(res)); return res; }).catch(function() {
        return caches.match('./').then(function(r) { return r || Response.error(); });
      }));
      return;
    }
    e.respondWith(caches.match('./').then(function(cached) {
      var net = fetch(req, { cache: 'no-cache' }).then(function(res) { e.waitUntil(putShell(res)); return res; });
      if (cached) { e.waitUntil(net.catch(function() {})); return cached; }   // 보관본 바로 + 뒤에서 새로 받기
      return net;
    }));
    return;
  }

  // 2) 엑셀·PDF 도구, 글꼴: 한 번 받으면 보관본 사용
  if (LIBS.test(req.url)) {
    e.respondWith(caches.match(req).then(function(hit) {
      return hit || fetch(req).then(function(res) {
        if (res && (res.ok || res.type === 'opaque')) { var cp = res.clone(); caches.open(CACHE).then(function(c) { c.put(req, cp); }); }
        return res;
      });
    }));
    return;
  }

  // 3) 아이콘·manifest: 보관본 먼저
  if (url.origin === location.origin && /\.(png|json)$/.test(url.pathname) && !/version\.json$/.test(url.pathname)) {
    e.respondWith(caches.match(req).then(function(hit) { return hit || fetch(req); }));
  }
  // 그 밖(version.json, 구글 서버 호출 등)은 손대지 않음
});
