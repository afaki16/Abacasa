// abacasa-monitor — 5 dakikada bir API /health, web uygulaması ve tanıtım sitesi kontrolü, Telegram'a bildirim.
// Durum KV'de (tek anahtar `state`), yalnızca DEĞİŞİNCE yazılır (ücretsiz plan: 1.000 yazma/gün).
// Secret'lar (wrangler secret put): TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID.

const TIMEOUT_MS = 10_000;
const HEARTBEAT_MS = 7 * 24 * 60 * 60 * 1000;

// Hedefler wrangler.jsonc `vars`'tan; test sırasında URL geçici olarak bozulabilir.
function targets(env) {
  // Prod: 2 ardışık hatada sesli bildirim. `expect`: 200 yanıtının gövdesinde bulunması gereken metin.
  return [
    { key: 'api', label: '[ABACASA API]', url: env.API_HEALTH_URL, expect: 'Healthy', failsBeforeAlert: 2, silent: false },
    { key: 'web', label: '[ABACASA WEB]', url: env.WEB_URL, expect: '<title>Abacasa', failsBeforeAlert: 2, silent: false },
    { key: 'site', label: '[ABACASA SİTE]', url: env.SITE_URL, expect: 'Abacasa', failsBeforeAlert: 2, silent: false },
    // Test ortamı (develop): 3 ardışık hatada sessiz bildirim.
    { key: 'api-test', label: '[ABACASA TEST API]', url: env.TEST_API_HEALTH_URL, expect: 'Healthy', failsBeforeAlert: 3, silent: true },
    { key: 'web-test', label: '[ABACASA TEST WEB]', url: env.TEST_WEB_URL, expect: '<title>Abacasa', failsBeforeAlert: 3, silent: true },
  ].filter((t) => t.url);
}

async function check(url, expect) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      headers: { 'User-Agent': 'abacasa-monitor', 'Cache-Control': 'no-cache' },
      redirect: 'manual',
    });
    const body = await res.text();
    if (res.status !== 200) return { ok: false, error: `HTTP ${res.status}` };
    if (!body.includes(expect)) return { ok: false, error: `HTTP 200 ama beklenmeyen gövde: ${body.slice(0, 120)}` };
    return { ok: true };
  } catch (err) {
    if (err?.name === 'AbortError') return { ok: false, error: `zaman aşımı (${TIMEOUT_MS / 1000} sn)` };
    return { ok: false, error: `bağlantı hatası: ${err?.message ?? err}` };
  } finally {
    clearTimeout(timer);
  }
}

const fmt = new Intl.DateTimeFormat('tr-TR', {
  timeZone: 'Europe/Istanbul', day: '2-digit', month: '2-digit', year: 'numeric',
  hour: '2-digit', minute: '2-digit', second: '2-digit',
});
const istanbul = (ms) => `${fmt.format(new Date(ms))} (TR)`;

function duration(ms) {
  const m = Math.round(ms / 60000);
  if (m < 60) return `${m} dk`;
  const h = Math.floor(m / 60);
  return h < 24 ? `${h} sa ${m % 60} dk` : `${Math.floor(h / 24)} gün ${h % 24} sa`;
}

async function telegram(env, text, silent) {
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) {
    console.log('Telegram secret yok, mesaj gönderilmedi:', text);
    return false;
  }
  const res = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: env.TELEGRAM_CHAT_ID,
      text,
      disable_notification: silent,
      // Adres için önizleme ("health.json 15 B") eklenmesin.
      link_preview_options: { is_disabled: true },
    }),
  });
  if (!res.ok) console.log('Telegram hatası', res.status, (await res.text()).slice(0, 200));
  return res.ok;
}

async function run(env) {
  const now = Date.now();
  const before = (await env.STATE.get('state')) ?? '{}';
  const state = JSON.parse(before);
  state.targets ??= {};

  const list = targets(env);
  const results = await Promise.all(list.map((t) => check(t.url, t.expect)));

  for (const [i, t] of list.entries()) {
    const r = results[i];
    const s = (state.targets[t.key] ??= { failures: 0, down: false });
    console.log(t.key, r.ok ? 'ok' : r.error);

    if (r.ok) {
      if (s.down) {
        await telegram(env,
          `✅ ${t.label} RECOVERED\n${t.url}\nKesinti süresi: ${duration(now - s.firstFailAt)}\n` +
          `Başlangıç: ${istanbul(s.firstFailAt)}\nDüzelme: ${istanbul(now)}`, t.silent);
      }
      state.targets[t.key] = { failures: 0, down: false };
      continue;
    }

    s.failures += 1;
    s.firstFailAt ??= now;
    s.lastError = r.error;
    if (!s.down && s.failures >= t.failsBeforeAlert) {
      const sent = await telegram(env,
        `🔴 ${t.label} DOWN\n${t.url}\nHata: ${r.error}\n` +
        `İlk hata: ${istanbul(s.firstFailAt)}\nArt arda ${s.failures} başarısız kontrol`, t.silent);
      // Gönderilemezse bir sonraki kontrolde yeniden dener.
      if (sent) s.down = true;
    }
  }

  // Haftalık "izleme çalışıyor" mesajı (ilk çalıştırmada da gelir).
  if (!state.lastHeartbeat || now - state.lastHeartbeat >= HEARTBEAT_MS) {
    const lines = list.map((t, i) => `${t.label}: ${results[i].ok ? 'ayakta' : `SORUNLU (${results[i].error})`}`);
    const sent = await telegram(env,
      `🟢 İzleme çalışıyor — abacasa-monitor\n${lines.join('\n')}\nKontrol: 5 dakikada bir\n${istanbul(now)}`, true);
    if (sent) state.lastHeartbeat = now;
  }

  const after = JSON.stringify(state);
  if (after !== before) await env.STATE.put('state', after);
}

export default {
  async scheduled(_controller, env, ctx) {
    ctx.waitUntil(run(env));
  },
};
