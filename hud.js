// こあまる家：HUD画面（月次レポート）
// アプリの計算（calc・設定・記録）をそのまま読むだけ。データは書き換えない。
// 開き方：設定タブの「HUDを開く」／ URLの最後に ?hud=1 をつける
(function(){
  if (window.__cmHud) return; window.__cmHud = true;

  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const Y = n => (n < 0 ? '−' : '') + '¥' + Math.abs(Math.round(+n || 0)).toLocaleString('ja-JP');
  const T = id => { const e = $(id); return e ? e.textContent.trim() : ''; };
  const g = (f, d) => { try { const v = f(); return v == null ? d : v; } catch (e) { return d; } };

  // ---------- 見た目 ----------
  const css = `
  #cmHud{position:fixed;inset:0;z-index:55;display:none;overflow-y:auto;-webkit-overflow-scrolling:touch;color:#f4f4f4;
    font-family:"Noto Sans JP",system-ui,sans-serif;background-color:#040404;
    background-image:linear-gradient(rgba(176,120,255,.05) 1px,transparent 1px),linear-gradient(90deg,rgba(176,120,255,.05) 1px,transparent 1px),
      radial-gradient(circle at 20% 0%,rgba(176,120,255,.28),transparent 55%),radial-gradient(circle at 90% 100%,rgba(225,225,225,.16),transparent 50%);
    background-size:34px 34px,34px 34px,auto,auto}
  #cmHud.on{display:block}
  #cmHud .num{font-family:"Orbitron","Segoe UI",system-ui,sans-serif;letter-spacing:.03em}
  #cmHud .hh{display:flex;justify-content:space-between;align-items:center;padding:calc(12px + env(safe-area-inset-top)) 16px 12px;border-bottom:1px solid rgba(176,120,255,.28)}
  #cmHud .lg{font-weight:700;letter-spacing:.12em;color:#b078ff;text-shadow:0 0 12px #b078ff;font-family:"Orbitron",sans-serif}
  #cmHud .lg small{display:block;font-size:9px;color:#b078ff;letter-spacing:.18em;text-shadow:none}
  #cmHud .hr{display:flex;align-items:center;gap:10px}
  #cmHud .ck{text-align:right;font-size:14px;color:#b078ff}
  #cmHud .ck small{display:block;font-size:10px;color:#b078ff}
  #cmHud .hb{width:40px;height:40px;border-radius:50%;border:1px solid rgba(176,120,255,.4);background:rgba(176,120,255,.08);color:#b078ff;font-size:16px;line-height:1}
  #cmHud .hg{display:grid;gap:12px;padding:12px 12px calc(96px + env(safe-area-inset-bottom));grid-template-columns:1fr}
  @media(min-width:900px){#cmHud .hg{grid-template-columns:1.1fr 1fr 1fr;padding:18px 18px 40px;gap:16px}#cmHud .sp2{grid-column:span 2}}
  /* アプリ本体のカレンダーにも .cd があるので、HUDのカードはここで打ち消す */
  #cmHud .cd{aspect-ratio:auto;display:block;gap:0;font-size:inherit;align-items:initial;justify-content:initial;background:rgba(176,120,255,.06)!important;border:1px solid rgba(176,120,255,.28)!important}
  #cmHud .cd{position:relative;background:rgba(176,120,255,.06);border:1px solid rgba(176,120,255,.28);border-radius:14px;padding:14px;
    box-shadow:0 0 22px rgba(176,120,255,.12) inset,0 0 18px rgba(176,120,255,.1)}
  #cmHud .cd:before,#cmHud .cd:after{content:"";position:absolute;width:12px;height:12px;border:2px solid #b078ff;opacity:.9}
  #cmHud .cd:before{top:-1px;left:-1px;border-right:0;border-bottom:0;border-radius:14px 0 0 0}
  #cmHud .cd:after{bottom:-1px;right:-1px;border-left:0;border-top:0;border-radius:0 0 14px 0}
  #cmHud h3{font-size:11px;letter-spacing:.22em;color:#b078ff;margin:0 0 10px;font-weight:500}
  #cmHud .big{font-size:40px;color:#b078ff;text-shadow:0 0 18px rgba(176,120,255,.8);line-height:1.15;word-break:break-all}
  #cmHud .big.ng{color:#ff5577;text-shadow:0 0 18px rgba(255,85,119,.7)}
  #cmHud .mini{font-size:12px;color:#b078ff;margin-top:8px;line-height:1.7}
  #cmHud .row{display:flex;justify-content:space-between;align-items:center;gap:10px}
  #cmHud .ring{position:relative;width:128px;height:128px;flex:none}
  #cmHud .ring svg{transform:rotate(-90deg)}
  #cmHud .ring .c{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center}
  #cmHud .ring .c b{font-size:23px}
  #cmHud .ring .c small{font-size:10px;color:#b078ff}
  #cmHud .bar{height:8px;background:rgba(255,255,255,.07);border-radius:99px;overflow:hidden;margin:6px 0 12px}
  #cmHud .bar i{display:block;height:100%;border-radius:99px;box-shadow:0 0 10px currentColor;transition:width 1.2s cubic-bezier(.2,.8,.2,1)}
  #cmHud .lbl{display:flex;justify-content:space-between;gap:8px;font-size:12px}
  #cmHud .dot{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:6px}
  #cmHud .pay{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 0;border-bottom:1px dashed rgba(176,120,255,.28);font-size:13px}
  #cmHud .pay:last-child{border:0}
  #cmHud .pay em{font-style:normal;font-size:11px;margin-left:8px;color:#ffc857}
  #cmHud .pay.od em{color:#ff5577}
  #cmHud .none{font-size:12px;color:#b078ff}
  #cmHud .sona{position:fixed;right:14px;bottom:calc(16px + env(safe-area-inset-bottom));z-index:51;display:flex;align-items:center;gap:8px;min-height:48px;padding:0 18px;
    border-radius:999px;border:1px solid rgba(176,120,255,.6);background:linear-gradient(90deg,rgba(176,120,255,.5),rgba(176,120,255,.35));color:#fff;font-weight:800;font-size:14px;letter-spacing:.06em;
    box-shadow:0 0 22px rgba(176,120,255,.5)}
  #cmHud .sona i{width:9px;height:9px;border-radius:50%;background:#2ef2b0;box-shadow:0 0 10px #2ef2b0}
  `;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  const root = document.createElement('div'); root.id = 'cmHud';
  root.innerHTML = `
    <div class="hh">
      <div class="lg">COAMARU<small>零式会社 こあまる ・ MONTHLY REPORT</small></div>
      <div class="hr">
        <div class="ck num" id="hClock"></div>
        <button class="hb" id="hFs" type="button" aria-label="全画面">⛶</button>
        <button class="hb" id="hX" type="button" aria-label="閉じる">✕</button>
      </div>
    </div>
    <div class="hg">
      <section class="cd"><h3>BALANCE / 利用可能額</h3><div class="big num" id="hBal">—</div><div class="mini" id="hBalSub"></div><div class="mini" id="hPeriod"></div></section>
      <section class="cd"><h3>BUDGET / 使った割合（予算は目安）</h3>
        <div class="row">
          <div class="ring"><svg width="128" height="128" viewBox="0 0 128 128">
            <circle cx="64" cy="64" r="54" fill="none" stroke="rgba(255,255,255,.08)" stroke-width="10"/>
            <circle id="hRc" cx="64" cy="64" r="54" fill="none" stroke="#2ef2b0" stroke-width="10" stroke-linecap="round" stroke-dasharray="339.3" stroke-dashoffset="339.3" style="transition:stroke-dashoffset 1.4s;filter:drop-shadow(0 0 6px currentColor)"/>
          </svg><div class="c"><b class="num" id="hRp">0%</b><small>使った割合</small></div></div>
          <div class="mini" style="flex:1;margin:0;line-height:2" id="hBud"></div>
        </div></section>
      <section class="cd"><h3>INCOME / 2人の収支</h3><div id="hInc"></div></section>
      <section class="cd"><h3>SAVINGS / 貯金の目標</h3><div id="hSave"></div></section>
      <section class="cd"><h3>DEBT / 返済（アヴァンス法務事務所）</h3><div id="hDebt"></div></section>
      <section class="cd"><h3>SPENDING / 支出の内訳</h3><div id="hCats"></div></section>
      <section class="cd sp2"><h3>UPCOMING / もうすぐの支払い</h3><div id="hPays"></div></section>
    </div>
    <button class="sona fxai" type="button"><i></i>SoNaと話す</button>`;
  document.body.appendChild(root);

  // ---------- 数字のカウントアップ ----------
  function countTo(el, text) {
    const neg = /[−-]/.test(text), n = parseInt(String(text).replace(/[^\d]/g, ''), 10);
    if (isNaN(n)) { el.textContent = text || '—'; return; }
    const t0 = performance.now(), ms = 1100;
    (function f(t) {
      const p = Math.min((t - t0) / ms, 1), e = 1 - Math.pow(1 - p, 3);
      el.textContent = (neg ? '−' : '') + '¥' + Math.round(n * e).toLocaleString('ja-JP');
      if (p < 1 && root.classList.contains('on')) requestAnimationFrame(f); else el.textContent = text;
    })(t0);
  }

  // ---------- 中身を描く ----------
  let first = true;
  function bar(label, right, pct, color) {
    return `<div class="lbl"><span>${label}</span><b class="num">${right}</b></div><div class="bar"><i style="width:${Math.max(0, Math.min(100, pct))}%;background:${color};color:${color}"></i></div>`;
  }
  function draw() {
    const c = g(() => calc(), null);

    // 利用可能額：アプリのホームと同じ数字をそのまま使う
    const balText = T('leftBig') || (c ? Y(c.left) : '—');
    const balEl = $('hBal');
    balEl.classList.toggle('ng', /^[−-]/.test(balText));
    if (first) countTo(balEl, balText); else balEl.textContent = balText;
    const pd = g(() => { const e = $('perday'); return e ? [...e.children].map(x => x.textContent.replace(/\s+/g, ' ').trim()).filter(Boolean).join(' ・ ') : ''; }, '');
    $('hBalSub').textContent = pd;
    $('hPeriod').textContent = T('pLabel');

    // 使った割合
    if (c) {
      const used = (c.living || 0) + (c.free || 0), bud = (c.lb || 0) + (c.freeBudget || 0);
      const pct = bud > 0 ? Math.round(used / bud * 100) : 0;
      const col = pct > 100 ? '#ff5577' : pct > 85 ? '#ffc857' : '#2ef2b0';
      const rc = $('hRc'); rc.style.stroke = col; rc.style.color = col;
      rc.style.strokeDashoffset = 339.3 * (1 - Math.min(pct, 100) / 100);
      const rp = $('hRp'); rp.textContent = pct + '%'; rp.style.color = col; rp.style.textShadow = '0 0 12px ' + col;
      $('hBud').innerHTML = `予算の目安 <b class="num" style="color:#f4f4f4">${Y(bud)}</b><br>使った額 <b class="num" style="color:#f4f4f4">${Y(used)}</b>`;
    }

    // 2人の収支
    if (c) {
      const ia = g(() => incOf(P) || {}, {});
      const me = +ia.me || 0, ko = +ia.ko || 0;
      const out = (c.fix || 0) + (c.subs || 0) + (c.living || 0) + (c.free || 0);
      let h = '';
      h += `<div class="lbl"><span><i class="dot" style="background:#b078ff"></i>MARU 月収</span><b class="num">${Y(me)}</b></div><div style="height:8px"></div>`;
      h += `<div class="lbl"><span><i class="dot" style="background:#f0f0f0"></i>KOKOA 月収</span><b class="num">${Y(ko)}</b></div><div style="height:8px"></div>`;
      h += `<div class="lbl"><span>収入 合計</span><b class="num" style="color:#2ef2b0">${Y(c.inc)}</b></div><div style="height:8px"></div>`;
      h += `<div class="lbl"><span>固定費・サブスク</span><b class="num">${Y((c.fix || 0) + (c.subs || 0))}</b></div><div style="height:8px"></div>`;
      h += `<div class="lbl"><span>今月の貯金</span><b class="num" style="color:#b078ff">${Y(c.sv)}</b></div>`;
      $('hInc').innerHTML = h;
    }

    // 貯金の目標
    {
      const G = g(() => S.goals, []) || [], now = +g(() => S.savedNow, 0) || 0;
      const goals = G.filter(x => x && (+x.target) > 0);
      let h = `<div class="mini" style="margin:0 0 10px">今の貯金 <b class="num" style="color:#f4f4f4">${Y(now)}</b></div>`;
      if (!goals.length) h += '<div class="none">設定タブで目標を追加すると出ます</div>';
      goals.slice(0, 3).forEach(x => {
        const p = Math.min(100, now / (+x.target) * 100);
        const n = x.ym ? g(() => paydaysUntil(x.ym).n, null) : null;
        h += bar(esc(x.name || '目標') + (n != null ? `<small style="color:#b078ff"> ・あと${n}ヶ月</small>` : ''), `${Math.round(p)}% / ${Y(x.target)}`, p, '#b078ff');
      });
      $('hSave').innerHTML = h;
    }

    // 返済
    {
      const d = g(() => S.debt, null) || {};
      const C = (d.creditors || []).filter(x => +x.settle > 0);
      let h = '';
      if (C.length) {
        const st2 = C.reduce((a, x) => a + (+x.settle || 0), 0), rem = C.reduce((a, x) => a + (+x.remain || 0), 0);
        const paid = st2 - rem, p = st2 ? paid / st2 * 100 : 0;
        h += bar('返済ずみ', `${p.toFixed(1)}%`, p, '#f0f0f0');
        h += `<div class="mini" style="margin:0">残りの金額 <b class="num" style="color:#f4f4f4">${Y(rem)}</b>`;
      } else if (d.monthly) {
        h += `<div class="mini" style="margin:0">毎月 <b class="num" style="color:#f4f4f4">${Y(d.monthly)}</b>`;
      } else { h = '<div class="none">設定タブで返済を入力すると出ます</div>'; }
      if (h && d.end && (C.length || d.monthly)) {
        const now = new Date(); let y = now.getFullYear(), m = now.getMonth() + 1; if (now.getDate() > (+d.day || 27)) { m++; if (m > 12) { m = 1; y++; } }
        const ep = String(d.end).split('-').map(Number), left = Math.max(0, (ep[0] - y) * 12 + (ep[1] - m) + 1);
        h += `<br>${ep[0]}年${ep[1]}月に完済予定（残り <b class="num" style="color:#f4f4f4">${left}</b> 回）`;
      }
      if (h && h.indexOf('mini') > -1) h += '</div>';
      $('hDebt').innerHTML = h;
    }

    // 支出の内訳（この期間の記録）
    if (c) {
      const m = {}; (c.rows || []).forEach(r => { const k = (g(() => OLDMAP[r.category], null) || r.category || 'その他'); m[k] = (m[k] || 0) + (+r.amount || 0); });
      const L = Object.entries(m).sort((a, b) => b[1] - a[1]), tot = L.reduce((a, x) => a + x[1], 0);
      const top = L.slice(0, 6);
      $('hCats').innerHTML = top.length
        ? top.map(([k, v]) => { const col = g(() => COLORS[k], null) || '#b078ff'; return `<div class="lbl"><span><i class="dot" style="background:${col}"></i>${esc(k)}</span><b class="num">${Y(v)}</b></div><div class="bar"><i style="width:${tot ? Math.round(v / tot * 100) : 0}%;background:${col};color:${col}"></i></div>`; }).join('')
        : '<div class="none">この期間の記録はまだありません</div>';
    }

    // もうすぐの支払い（未払いの分は赤）
    {
      const od = g(() => overdueList(), []) || [];
      const L = g(() => dueList().L, []) || [];
      const rows = [];
      od.forEach(x => { if (!g(() => isPaid(x.pk), false)) rows.push(`<div class="pay od"><span>${esc(x.n)}<em>未払い</em></span><span class="num">${Y(x.a)}</span></div>`); });
      L.filter(x => !g(() => isPaid(x.pk), false)).slice(0, 6).forEach(x => {
        const lab = x.diff === 0 ? '今日' : `あと${x.diff}日`;
        rows.push(`<div class="pay"><span>${esc(x.n)}<em>${lab}</em></span><span class="num">${Y(x.a)} <small style="color:#b078ff">${x.date.getMonth() + 1}/${x.date.getDate()}</small></span></div>`);
      });
      $('hPays').innerHTML = rows.length ? rows.join('') : '<div class="none">いま払う予定はありません</div>';
    }
    first = false;
  }

  // ---------- 開く・閉じる ----------
  let timer = null, clk = null;
  function tick() {
    const d = new Date();
    $('hClock').innerHTML = d.toLocaleTimeString('ja-JP', { hour12: false }) + '<small>' + d.toLocaleDateString('ja-JP', { year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'short' }) + '</small>';
  }
  function open() {
    first = true; root.classList.add('on'); tick(); draw();
    clearInterval(timer); clearInterval(clk);
    timer = setInterval(() => { try { draw(); } catch (e) {} }, 3000);
    clk = setInterval(tick, 1000);
  }
  function close() {
    root.classList.remove('on'); clearInterval(timer); clearInterval(clk);
    try { if (document.fullscreenElement) document.exitFullscreen(); } catch (e) {}
  }
  window.cmHudOpen = open; window.cmHudClose = close;
  $('hX').onclick = close;
  const fs = $('hFs');
  if (!root.requestFullscreen) fs.style.display = 'none';
  fs.onclick = () => { try { document.fullscreenElement ? document.exitFullscreen() : root.requestFullscreen(); } catch (e) {} };
  addEventListener('keydown', e => { if (e.key === 'Escape' && root.classList.contains('on') && !(document.getElementById('fxComm') || { classList: { contains: () => false } }).classList.contains('on')) close(); });

  // 設定タブのボタン
  setInterval(() => {
    const bx = document.querySelector('#kmTools .kmTools');
    if (!bx || document.getElementById('kmHud')) return;
    const b = document.createElement('button'); b.id = 'kmHud'; b.type = 'button'; b.textContent = 'HUDを開く';
    b.onclick = open; bx.insertBefore(b, bx.firstChild);
  }, 2000);

  // URLに ?hud=1 があれば、データが読めたら自動で開く
  if (/[?&]hud=1\b/.test(location.search)) {
    const t0 = Date.now(), w = setInterval(() => {
      const ok = /\d/.test(T('leftBig')) && !(document.getElementById('authGate') || { classList: { contains: () => false } }).classList.contains('on');
      if (ok) { clearInterval(w); open(); } else if (Date.now() - t0 > 30000) clearInterval(w);
    }, 500);
  }

  // バージョン表示
  try { const v = document.querySelector('#fxVer b'); if (v && window.APP_VERSION) v.textContent = 'CoaMaru v' + window.APP_VERSION; } catch (e) {}
})();
