// こあまる家：月次レポートをメールで届ける
// 公開中のアプリにログインして HUD（?hud=1）を開き、その画面と数字をメールで送る。
// ※ このリポジトリは公開なので、家計の数字はログに出さず、ファイルとしても残さない。
//
// 必要な GitHub Secrets：
//   COAMARU_EMAIL / COAMARU_PASSWORD … アプリにログインするアカウント
//   GMAIL_USER / GMAIL_APP_PASSWORD   … 送信に使う Gmail と、その「アプリ パスワード」
//   REPORT_TO                         … 送り先（カンマ区切りで複数可。省略時は GMAIL_USER）
const { chromium } = require('playwright');
const nodemailer = require('nodemailer');

const need = k => { const v = process.env[k]; if (!v) { console.log(`Secret ${k} が設定されていません`); process.exit(1); } return v; };
const APP_URL = process.env.APP_URL || 'https://coamaru.github.io/CoaMaru/';
const EMAIL = need('COAMARU_EMAIL'), PASSWORD = need('COAMARU_PASSWORD');
const GMAIL_USER = need('GMAIL_USER'), GMAIL_PASS = need('GMAIL_APP_PASSWORD');
const TO = process.env.REPORT_TO || GMAIL_USER;
const DRY = process.env.DRY_RUN === '1';

const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 430, height: 932 }, deviceScaleFactor: 2, locale: 'ja-JP', timezoneId: 'Asia/Tokyo' });
  let shot, data;
  try {
    console.log('アプリを開いています…');
    await page.goto(new URL('?hud=1', APP_URL).href, { waitUntil: 'load', timeout: 60000 });

    console.log('ログインしています…');
    await page.waitForSelector('#authGate.on #agMail', { timeout: 60000 });
    await page.fill('#agMail', EMAIL);
    await page.fill('#agPass', PASSWORD);
    await page.click('#agLogin');
    // ※ HUD はログイン画面の裏でも開いてしまうので、「本当にログインできたか」で判断する
    const res = await page.waitForFunction(() => {
      const e = document.querySelector('#agErr');
      if (e && e.textContent.trim()) return 'err:' + e.textContent.trim();
      try { if (firebase.auth().currentUser) return 'ok'; } catch (_) {}
      return false;
    }, null, { timeout: 60000, polling: 500 }).then(h => h.jsonValue()).catch(() => 'err:時間切れ');
    if (res !== 'ok') throw new Error('ログインできませんでした：' + res.slice(4));

    // ログイン状態のまま読み直して、2人のデータで HUD を開き直す
    await page.reload({ waitUntil: 'load', timeout: 60000 });
    await page.waitForFunction(() => {
      const g = document.querySelector('#authGate');
      let u = null; try { u = firebase.auth().currentUser; } catch (_) {}
      return u && !(g && g.classList.contains('on')) && document.querySelector('#cmHud.on');
    }, null, { timeout: 90000, polling: 500 }).catch(() => { throw new Error('ログイン後に HUD が開きませんでした'); });

    // 数字のアニメーションが終わり、最新の内容で描き直されるのを待つ
    await page.waitForTimeout(5000);
    console.log('HUD を読み取っています…');

    data = await page.evaluate(() => {
      const t = id => { const e = document.getElementById(id); return e ? e.innerText.trim() : ''; };
      // 「項目名：金額」の形で1行ずつにする
      const clean = s => s.replace(/[ \t]+/g, ' ').trim();
      const line = el => {
        if (el.matches('.lbl')) return [...el.children].map(c => clean(c.innerText)).filter(Boolean).join('：');
        if (el.matches('.pay')) return [...el.children].map(c => clean(c.innerText.replace(/\n+/g, ' '))).join('　');
        if (el.matches('.ring')) return '使った割合：' + clean((el.querySelector('b') || {}).innerText || '');
        return clean(el.innerText);
      };
      const sec = [...document.querySelectorAll('#cmHud section.cd')].map(s => {
        const items = [...s.querySelectorAll('.big, .mini, .none, .lbl, .pay, .ring')]
          .filter(el => !el.parentElement.closest('.big, .mini, .none, .lbl, .pay, .ring'));
        return { title: (s.querySelector('h3') || {}).innerText || '', text: items.map(line).filter(Boolean).join('\n') };
      });
      return { period: t('hPeriod'), balance: t('hBal'), sections: sec, version: window.APP_VERSION || '' };
    });

    // 画面全体（HUD はスクロールするので、中身の高さに合わせて撮る）
    const h = await page.evaluate(() => document.getElementById('cmHud').scrollHeight);
    // 写真に要らないもの（下のタブバー・SoNaボタン・起動画面）は隠す
    await page.addStyleTag({ content: '#jvBar,#boot,#cmHud .sona{display:none!important}' });
    await page.setViewportSize({ width: 430, height: Math.min(Math.max(h, 932), 4000) });
    await page.waitForTimeout(800);
    shot = await page.locator('#cmHud').screenshot();
  } finally {
    await browser.close();
  }

  // メールを組み立てる
  const now = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Tokyo' }));
  const subject = `【こあまる家】月次レポート ${now.getFullYear()}年${now.getMonth() + 1}月（${data.period.replace(/（今）/, '')}）`;
  const rows = data.sections.map(s => `
    <tr><td style="padding:14px 16px;border-bottom:1px solid #2a2a30">
      <div style="font-size:11px;letter-spacing:.08em;color:#b078ff;font-weight:700">${esc(s.title)}</div>
      <div style="white-space:pre-line;font-size:14px;line-height:1.7;color:#f2f2f2;margin-top:6px">${esc(s.text)}</div>
    </td></tr>`).join('');
  const html = `
  <div style="background:#040404;padding:20px 0;font-family:'Hiragino Sans','Noto Sans JP',sans-serif">
    <table role="presentation" width="100%" style="max-width:520px;margin:0 auto;background:#141416;border:1px solid #3a2a55;border-radius:16px;border-collapse:separate;overflow:hidden">
      <tr><td style="padding:18px 16px;border-bottom:1px solid #3a2a55">
        <div style="font-weight:800;letter-spacing:.14em;color:#b078ff">COAMARU</div>
        <div style="font-size:12px;color:#9a9a9e">月次レポート ・ ${esc(data.period)}</div>
      </td></tr>
      ${rows}
      <tr><td style="padding:14px 16px"><img src="cid:hud" alt="HUD" style="width:100%;border-radius:10px;display:block"></td></tr>
      <tr><td style="padding:10px 16px 16px;font-size:11px;color:#77777c">
        アプリ（v${esc(data.version)}）の HUD 画面から自動で作りました。<a href="${esc(APP_URL)}?hud=1" style="color:#b078ff">アプリで開く</a>
      </td></tr>
    </table>
  </div>`;
  const text = `${subject}\n\n` + data.sections.map(s => `■ ${s.title}\n${s.text}`).join('\n\n') + `\n\nアプリ：${APP_URL}?hud=1`;

  if (DRY) { console.log('DRY_RUN=1 なので送信しません'); return; }

  console.log('メールを送っています…');
  const tr = nodemailer.createTransport({ service: 'gmail', auth: { user: GMAIL_USER, pass: GMAIL_PASS } });
  await tr.sendMail({
    from: `"こあまる家" <${GMAIL_USER}>`, to: TO, subject, text, html,
    attachments: [{ filename: 'coamaru-hud.png', content: shot, cid: 'hud' }]
  });
  console.log('送信しました');
})().catch(e => {
  // 失敗の理由だけを出す（家計の数字は出さない）
  console.log('レポートを作れませんでした：' + String(e && e.message || e).split('\n')[0]);
  process.exit(1);
});
