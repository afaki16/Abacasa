// Abacasa tanıtım sayfası: uygulama bağlantıları ve yıl.
// Diller ayrı sayfalardır: Türkçe / (index.html), İngilizce /en/ (build/build.mjs ile üretilir).
// Sayfanın dili tarayıcıya ya da kayıtlı tercihe göre değişmez; TR / EN bağlantıları diğer sayfaya gider.

(function () {
  'use strict';

  // Web uygulamasının adresi. data-app="/yol" taşıyan bağlantılar buna göre kurulur.
  var APP_URL = 'https://app.abacasa.app';

  // Eski İngilizce adres (/?lang=en) yeni sayfaya gider
  if (document.documentElement.lang === 'tr' && new URLSearchParams(location.search).get('lang') === 'en') {
    location.replace('/en/' + location.hash);
    return;
  }

  document.querySelectorAll('[data-app]').forEach(function (a) {
    a.href = APP_URL + a.getAttribute('data-app');
  });

  var year = document.getElementById('year');
  if (year) year.textContent = String(new Date().getFullYear());
})();
