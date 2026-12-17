// こあまる家：自動チェック
// アプリをブラウザで開いて、壊れていないかを確かめる（ログイン前の画面まで。家計のデータには触れない）
// 使い方：リポジトリの一番上で `python3 -m http.server 8080` を動かしてから `node .github/scripts/check.js`
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '../..');
const BASE = process.env.CHECK_URL || 'http://localhost:8080/';
const SHOT = process.env.CHECK_SHOT || path.join(ROOT, 'check-screenshot.png');
const problems = [];
const ng = msg => { problems.push(msg); console.log('✗ ' + msg); };
const ok = msg => console.log('✓ ' + msg);

// 1) JSONファイルが正しい形か
for (const f of ['manifest.json', 'coamaru-import-koamaruke.json']) {
  try { JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8')); ok(f + ' は正しいJSON'); }
  catch (e) { ng(f + ' のJSONが壊れています：' + e.message); }
}

// 2) sw.js がキャッシュするファイルが全部あるか
{
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const m = sw.match(/const CORE\s*=\s*\[([^\]]*)\]/);
  if (!m) ng('sw.js の CORE 一覧が見つかりません');
  else {
    const files = [...m[1].matchAll(/'([^']+)'/g)].map(x => x[1]).filter(f => f !== './');
    const miss = files.filter(f => !fs.existsSync(path.join(ROOT, f)));
    if (miss.length) ng('sw.js がキャッシュするファイルが見つかりません：' + miss.join(', '));
    else ok('sw.js がキャッシュするファイルはすべてあります（' + files.length + '件）');
  }
}

// 3) ブラウザで開く
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const jsErrors = [], missing = [];
  const base = new URL(BASE);
  page.on('pageerror', e => jsErrors.push(e.message.split('\n')[0]));
  page.on('response', r => {
    const u = new URL(r.url());
    if (u.origin === base.origin && r.status() >= 400) missing.push(r.status() + ' ' + u.pathname);
  });

  try {
    await page.goto(new URL('index.html', BASE).href, { waitUntil: 'load', timeout: 60000 });
    await page.waitForTimeout(6000);

    const st = await page.evaluate(() => ({
      version: window.APP_VERSION || null,
      gate: !!document.querySelector('#authGate.on'),
      hud: typeof window.cmHudOpen === 'function',
      db: !!(window.claude && window.claude.use),
      lucide: typeof window.lucide === 'object',
      sw: !!(navigator.serviceWorker && navigator.serviceWorker.controller)
    }));

    jsErrors.length ? ng('JavaScriptのエラー：\n    ' + [...new Set(jsErrors)].join('\n    ')) : ok('JavaScriptのエラーなし');
    missing.length ? ng('読み込めないファイル：\n    ' + [...new Set(missing)].join('\n    ')) : ok('ファイルはすべて読み込めました');
    st.version ? ok('アプリのバージョン：' + st.version) : ng('APP_VERSION が設定されていません（アプリが途中で止まっている可能性）');
    st.gate ? ok('ログイン画面が出ています') : ng('ログイン画面が出ません（Firebaseの読み込みに失敗している可能性）');
    st.hud ? ok('HUD（hud.js）が読み込まれています') : ng('HUD（hud.js）が読み込まれていません');
    st.db ? ok('Firebase との接続部分が動いています') : ng('Firebase との接続部分（firebase-bridge.js）が動いていません');
    st.lucide ? ok('アイコン（lucide）が読み込まれています') : ng('アイコン（lucide）が読み込まれていません');

    // オフライン用の仕組み（Service Worker）が登録できるか
    const swOk = await page.evaluate(async () => {
      if (!navigator.serviceWorker) return 'unsupported';
      try { const r = await navigator.serviceWorker.getRegistration(); return r ? 'ok' : 'none'; } catch (e) { return 'error'; }
    });
    swOk === 'ok' ? ok('Service Worker が登録されています') : ng('Service Worker が登録されていません（' + swOk + '）');

    await page.screenshot({ path: SHOT });

    // HUD を開いて、ほかの画面に隠れていないか・カードの形が崩れていないか
    if (st.hud) {
      await page.addStyleTag({ content: '#authGate,#boot{display:none!important}' });
      await page.evaluate(() => window.cmHudOpen());
      await page.waitForTimeout(1500);
      const hud = await page.evaluate(() => {
        const h = document.getElementById('cmHud');
        const top = document.elementFromPoint(innerWidth / 2, innerHeight / 3);
        const cards = [...h.querySelectorAll('section.cd')].map(c => getComputedStyle(c).aspectRatio);
        return { onTop: !!(top && h.contains(top)), cover: top ? (top.closest('[id]') || top).id : '', cards };
      });
      hud.onTop ? ok('HUD が一番手前に表示されています') : ng('HUD がほかの画面（#' + hud.cover + '）の下に隠れています');
      // アプリ本体の別の .cd（カレンダーのマス）の形が混ざっていないか
      const bad = hud.cards.filter(x => x !== 'auto');
      bad.length ? ng('HUD のカードにカレンダーのマスの形（aspect-ratio: ' + bad[0] + '）が混ざって縦に伸びています') : ok('HUD のカードの形は正常です');
    }
  } catch (e) {
    ng('アプリを開けませんでした：' + e.message);
  }
  await browser.close();

  console.log('');
  if (problems.length) {
    console.log(`問題が ${problems.length} 件ありました`);
    if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,
      `## ❌ こあまる家：自動チェックで問題が見つかりました\n\n` + problems.map(p => '- ' + p.replace(/\n\s*/g, ' / ')).join('\n') + '\n');
    process.exit(1);
  }
  console.log('すべてOKです');
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, '## ✅ こあまる家：自動チェックはすべてOK\n');
})();
