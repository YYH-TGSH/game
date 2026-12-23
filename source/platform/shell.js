// 平台殼：畫面切換 + 遊戲啟動（兩款 app 已由 build 預先編譯，點進去直接執行）
(function () {
  var booted = { sudoku: false, hashi: false, mines: false, akari: false };
  var statusEl = null;
  var platLogBuf = []; window.__PLAT_LOG = platLogBuf; // 環形錯誤簿（稽核 I-01：正式站沒有診斷面板，至少留記憶體紀錄可查）
  var errBarTimer = null;
  function showErrBar(msg) { // 正式站可見錯誤橫幅：❌ 級 status 不再寫進不存在的面板就消失，使用者截圖能帶回病名
    try {
      var bar = document.getElementById('plat-errbar'); if (!bar) return;
      var tx = document.getElementById('plat-errbar-text'); if (tx) tx.textContent = msg; // 先寫文字再顯示：第一幀即完整可讀
      if (errBarTimer) { clearTimeout(errBarTimer); errBarTimer = null; }
      bar.classList.remove('plat-err-out');
      bar.style.display = 'flex';
      bar.classList.remove('plat-err-in'); void bar.offsetWidth; bar.classList.add('plat-err-in'); // 重掛進場動畫（連續錯誤也重播）
      var x = document.getElementById('plat-errbar-x'); if (x && !x._wired) { x._wired = 1; x.onclick = function () { hideErrBar(); }; }
      var rl = document.getElementById('plat-errbar-reload'); if (rl && !rl._wired) { rl._wired = 1; if (typeof PLAT_ICONS !== 'undefined' && PLAT_ICONS) rl.innerHTML = platIconify('🔄 重新載入'); rl.onclick = function () { location.reload(); }; } // v1.81.0：錯誤橫幅重載鈕 SVG
    } catch (e) {}
  }
  function hideErrBar() { // 退場：淡出 150ms 後才 display:none（reduced-motion 時 CSS 已關動畫，計時照走無感）
    try {
      var bar = document.getElementById('plat-errbar'); if (!bar || bar.style.display === 'none') return;
      bar.classList.remove('plat-err-in'); bar.classList.add('plat-err-out');
      if (errBarTimer) clearTimeout(errBarTimer);
      errBarTimer = setTimeout(function () { bar.style.display = 'none'; bar.classList.remove('plat-err-out'); errBarTimer = null; }, 160);
    } catch (e) {}
  }
  window.__PLAT_ERRBAR = { show: showErrBar, hide: hideErrBar }; // 測試/稽核用
  function status(msg) {
    platLogBuf.push({ t: Date.now(), msg: String(msg) }); if (platLogBuf.length > 80) platLogBuf.shift();
    if (!statusEl) statusEl = document.getElementById('plat-status-body');
    if (statusEl) { var d = document.createElement('div'); d.textContent = msg; statusEl.appendChild(d); }
    if (String(msg).indexOf('❌') >= 0) showErrBar(String(msg));
  }
  window.__PLAT_status = status;
  window.addEventListener('error', function (e) {
    status('❌ error: ' + (e.message || e.type));
  });
  window.addEventListener('unhandledrejection', function (e) {
    status('❌ rejection: ' + (e.reason && e.reason.message ? e.reason.message : e.reason));
  });
  function ensureBoundary() {
    if (window.PlatBoundary || !window.React) return;
    window.PlatBoundary = class extends React.Component {
      constructor(p) { super(p); this.state = { err: null }; }
      static getDerivedStateFromError(e) { return { err: e }; }
      componentDidCatch(e, info) {
        status('❌ 渲染錯誤本名: ' + (e && e.message ? e.message : e));
        if (e && e.stack) status('stack: ' + e.stack.split('\n').slice(0, 3).join(' | ').slice(0, 320));
      }
      render() {
        if (!this.state.err) return this.props.children;
        // v1.19.0：渲染錯誤不再吞成空白（舊版 return null＝整面深藍、無從診斷）——顯示錯誤本名＋重新整理鈕，
        // 使用者截圖就能把病名帶回來。
        var e = this.state.err;
        return React.createElement('div', { style: { padding: '28px 16px', textAlign: 'center', color: '#fff' } },
          React.createElement('div', { style: { fontSize: '40px', color: '#f59e0b' }, dangerouslySetInnerHTML: { __html: (typeof PLAT_ICONS !== 'undefined' && PLAT_ICONS) ? platIcon('warn') : '⚠️' } }), // v1.81.0：框架圖示 SVG（混版/未就緒退 emoji）
          React.createElement('div', { style: { fontWeight: 900, fontSize: '18px', margin: '10px 0 6px' } }, '遊戲畫面出錯了'),
          React.createElement('div', { style: { fontSize: '13px', opacity: .85, wordBreak: 'break-all', maxWidth: '520px', margin: '0 auto' } }, String(e && e.message ? e.message : e)),
          React.createElement('button', { className: 'plat-btn-hard plat-btn-hard-3', onClick: function () { location.reload(); }, style: { marginTop: '14px', padding: '10px 22px', borderRadius: '12px', border: '3px solid #1e293b', background: '#f59e0b', color: '#1e293b', fontWeight: 900, fontSize: '15px', cursor: 'pointer', boxShadow: '3px 3px 0 #1e293b' }, dangerouslySetInnerHTML: { __html: (typeof PLAT_ICONS !== 'undefined' && PLAT_ICONS) ? platIconify('🔄 重新整理') : '🔄 重新整理' } })); // v1.81.0：🔄→SVG＋硬邊框硬陰影
      }
    };
  }
  function loadCode(name, cb) {
    var el = document.getElementById('code-' + name);
    if (el) { cb(el.textContent); return; }
    var attempt = 0;
    (function tryFetch() {
      attempt++;
      fetch('js/' + name + '/app.compiled.js?v=' + PLAT_VERSION).then(function (r) { // 帶版號破快取：三款程式走 fetch 載入，不帶版號會吃 GitHub Pages 的 10 分鐘舊快取（v1.17.1 使用者回報「推了沒感覺」的真通道）
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.text();
      }).then(cb).catch(function (e) {
        if (attempt < 3) { status('⏳ 載入 ' + name + ' 失敗（' + e.message + '），自動重試 ' + attempt + '/2…'); setTimeout(tryFetch, 1500); return; }
        booted[name] = false;
        status('❌ 載入 ' + name + ' 程式失敗: ' + e.message);
        if (window.__PLAT_TOAST) window.__PLAT_TOAST('❌ 遊戲程式載入失敗，請檢查網路連線後再試一次');
      });
    })();
  }
  // 掛載失敗橫幅（v1.19.0）：遊戲 view 頂端亮出問題＋一顆「重新載入這款遊戲」鈕（走 __PLAT_REBOOT）
  var GAME_TITLES = { sudoku: '🔢 數獨', hashi: '🌉 數橋', mines: '💣 踩地雷', akari: '💡 美術燈' };
  function showBootErr(name) {
    var view = document.getElementById('view-' + name); if (!view) return;
    if (document.getElementById('plat-boot-err-' + name)) return;
    var bar = document.createElement('div');
    bar.id = 'plat-boot-err-' + name;
    bar.style.cssText = 'position:relative;z-index:300;margin:10px;padding:14px 16px;border-radius:16px;background:#fef2f2;color:#991b1b;border:3px solid #1e293b;text-align:center;box-shadow:4px 4px 0 #1e293b'; // v1.81.0：boot 橫幅硬邊框硬陰影（去柔影）
    bar.innerHTML = '<div style="font-weight:900;font-size:16px">' + ((typeof PLAT_ICONS !== 'undefined' && PLAT_ICONS) ? platIconify('⚠️ ' + (GAME_TITLES[name] || name) + ' 沒有成功載入') : ('⚠️ ' + (GAME_TITLES[name] || name) + ' 沒有成功載入')) + '</div>' +
      '<div style="font-size:13px;opacity:.9;margin-top:4px">可能是網路不穩或快取問題，點下面按鈕重試一次。</div>';
    var btn = document.createElement('button');
    btn.className = 'plat-btn-hard plat-btn-hard-3';
    btn.innerHTML = (typeof PLAT_ICONS !== 'undefined' && PLAT_ICONS) ? platIconify('🔄 重新載入') : '🔄 重新載入'; // v1.81.0：🔄→SVG
    btn.style.cssText = 'margin-top:10px;padding:9px 22px;border-radius:12px;border:3px solid #1e293b;background:#f59e0b;color:#1e293b;font-weight:900;font-size:15px;cursor:pointer;box-shadow:3px 3px 0 #1e293b';
    btn.onclick = function () { hideBootErr(name); if (window.__PLAT_REBOOT) window.__PLAT_REBOOT(name); };
    bar.appendChild(btn);
    view.insertBefore(bar, view.firstChild);
    status('❌ 已亮出掛載失敗橫幅: ' + name);
  }
  function hideBootErr(name) { var b = document.getElementById('plat-boot-err-' + name); if (b) b.remove(); }
  function boot(name) {
    if (booted[name]) { status(name + ' 已啟動過（略過）'); return; }
    if (!(window.React && window.ReactDOM)) {
      if (!boot['w_' + name]) { boot['w_' + name] = 1; status('⏳ 等函式庫（React）載入完成…'); }
      if ((boot['w_' + name] || 0) > 40) { status('❌ 函式庫載入逾時，可能是網路問題'); return; }
      boot['w_' + name] = (boot['w_' + name] || 0) + 1;
      setTimeout(function () { boot(name); }, 500);
      return;
    }
    booted[name] = true;
    var t0 = Date.now();
    ensureBoundary();
    loadCode(name, function (src) {
      try {
        status('▶ 啟動 ' + name + '（程式 ' + Math.round(src.length / 1024) + 'KB）…');
        new Function(src)();
        status('▶ ' + name + ' 執行完成 ' + (Date.now() - t0) + 'ms，檢查掛載…');
        setTimeout(function () {
          var root = document.getElementById(name + '-root');
          var n = root ? root.childElementCount : -1;
          status((n > 0 ? '✅ ' : '❌ ') + name + ' 掛載子元素: ' + n);
          if (n > 0) { hideBootErr(name); return; }
          // 掛載閘門（v1.19.0）：1.2 秒沒掛上不算定罪（真機慢），再等 2 秒複查；仍是空殼就亮出可見橫幅＋重試鈕——
          // 絕不重演「整面深藍空白、錯誤只寫在隱藏日誌」的啞巴失敗。
          setTimeout(function () {
            var r2 = document.getElementById(name + '-root');
            var n2 = r2 ? r2.childElementCount : -1;
            status('掛載複查 ' + name + ': ' + n2);
            if (n2 > 0) hideBootErr(name); else showBootErr(name);
          }, 2000);
        }, 1200);
      } catch (e) {
        booted[name] = false;
        status('❌ ' + name + ' 執行例外: ' + (e && e.message ? e.message : e));
      }
    });
  }
  window.__PLAT_BOOT = function (name) { if (!booted[name]) boot(name); }; // 背景預載：只執行＋掛載遊戲到隱藏的 view，不切畫面
  window.__PLAT_REBOOT = function (name) { booted[name] = false; boot(name); }; // 載入卡住時強制重啟一款遊戲
  // （v1.8.0 起）左上角「🏠 平台」鈕已移除：回大廳改由兩款遊戲主畫面最下方的藍色大按鈕擔任（使用者指定）
  var currentView = 'home';
  window.PLAT_show = function (name) {
    // v1.11.0：房間進行中要求看「大廳」＝回殼的房間框架頁（不載入遊戲）；賽中＝回該局遊戲畫面。
    // 注意：Net 活在下方另一個 IIFE，這裡只能透過 window.__PLAT_NET 取（舊版直接寫 Net 永遠是 undefined、整段是死碼）。
    if (name === 'lobby') {
      var N2 = window.__PLAT_NET;
      if (N2 && N2.active) {
        var fromView = document.body.getAttribute('data-view');
        if ((fromView === 'sudoku' || fromView === 'hashi' || fromView === 'mines' || fromView === 'akari') && !N2.inMatch) N2.armed.game = fromView; // 從哪款按多人連線，房間頁就先停在那款的分頁
        if (N2.inMatch) { window.PLAT_show(N2.inMatch); return; }
        if (window.__PLAT_SHOW_HUB) { window.__PLAT_SHOW_HUB(); return; }
      }
    }
    currentView = name;
    ['home', 'sudoku', 'hashi', 'mines', 'akari', 'lobby'].forEach(function (v) {
      var vel = document.getElementById('view-' + v); if (!vel) return; // 防空：混版快取（新殼+舊頁面缺某款 view）不能讓整個切換死掉（v1.14.1 實機事故：房主開數獨整面空白）
      if (v === name) { if (vel._outT) { clearTimeout(vel._outT); vel._outT = null; } vel.classList.remove('plat-view-out'); vel.classList.add('active'); }
      else if (vel.classList.contains('active')) { // 退場補強（v1.53.0）：舊畫面 90ms 淡出後才卸載，與新畫面淡入組成 crossfade，不再瞬斷
        vel.classList.add('plat-view-out');
        if (vel._outT) clearTimeout(vel._outT);
        vel._outT = setTimeout(function () { vel.classList.remove('active'); vel.classList.remove('plat-view-out'); vel._outT = null; }, 90);
      } else vel.classList.remove('active');
    });
    document.body.setAttribute('data-view', name);
    try {
      if (name !== 'lobby' && window.__PLAT_RESCUE_ROOM) window.__PLAT_RESCUE_ROOM();
      if (window.PlatTutorial && window.PlatTutorial.hide) window.PlatTutorial.hide();
      if (window.PlatCalendar && window.PlatCalendar.hide) window.PlatCalendar.hide();
      if (window.PlatLeaveMenu && window.PlatLeaveMenu.hide) window.PlatLeaveMenu.hide();
      if (window.PlatSetup && window.PlatSetup.hide) window.PlatSetup.hide();
    } catch (e) {}
    // 先 boot 遊戲、再做裝飾更新：dock/rejoin 只是外觀與探測，萬一丟錯絕不能擋住遊戲載入（v1.19.0 靈魂拷問盤點）
    if (name === 'sudoku' || name === 'hashi' || name === 'mines' || name === 'akari') {
      try { boot(name); } catch (e) { status('❌ ' + name + ' 啟動例外: ' + (e && e.message ? e.message : e)); }
      try { if (window.PlatHome && window.PlatHome._showGame) window.PlatHome._showGame(name); } catch (e) {} // 已 boot 的遊戲：主畫面單例若被他款搶走，切回來時以註冊表重掛（見 PlatHome.PHREG）
    }
    if (name === 'home') { try { if (window.__PLAT_HOME_DAILY) window.__PLAT_HOME_DAILY(); } catch (e) {} } // 回首頁刷新每日狀態（完成每日題回來立刻看得到）
    try { if (window.__PLAT_UPDATE_DOCK) window.__PLAT_UPDATE_DOCK(); } catch (e) { status('dock 更新失敗（不擋遊戲）: ' + (e && e.message ? e.message : e)); } // updateDock 在另一個 IIFE：舊版直接寫函數名永遠是 undefined、dock 在回主頁時不會收
    if (name === 'lobby' && window.__PLAT_REFRESH_REJOIN) window.__PLAT_REFRESH_REJOIN(); // 進多人連線才探測房間存續（主畫面不放重連鈕）
    window.scrollTo(0, 0);
  };
  status('殼就緒。點上面的遊戲按鈕開始。');
})();

// ==================== Phase C：共用連線（PlatNet） ====================
// 殼持有唯一的 RealPeer 連線：大廳/名單/聊天/視訊都在殼層；
// 遊戲透過 PlatPeer shim 共用同一條連線進多人（訊息以 __plat 信封與遊戲訊息多工）。
(function () {
  var RealPeer = window.Peer;
  window.__RealPeer = RealPeer;
  window.__PLAT_PLATFORM = true;
  var PLAT_VERSION = '2.0.0';
  window.PLAT_START_WAIT_MS = 60000; // 開始按鈕門檻（兩款共用單一來源）：全員準備，或等待室開滿此毫秒數（防掛機卡房）房主才能開始；測試可調
  // 連線設定：v1.7.1 回滾 v1.6.1 的 OpenRelay TURN——該組公開帳密已失效，死中繼反而讓交涉整體卡死（使用者實測：加了之後連原本能連的都連不上）。
  // 回到 PeerJS 預設（v1.6.0 以前的做法）：同區網/友善 NAT 直連。跨網路穿透需要有在運作的中繼服務（需註冊），使用者 2026-10-18 決定不註冊任何服務，此路暫擱置。
  window.PLAT_VERSION = PLAT_VERSION;

  // ---- vendored: qrcode-generator 1.4.4 (MIT License, Copyright (c) 2009 Kazuhiko Arase) — 邀請 QR 生成，單檔零外連（v1.51.0）----
  var qrcode=function(){var t=function(t,r){var e=t,n=g[r],o=null,i=0,a=null,u=[],f={},c=function(t,r){o=function(t){for(var r=new Array(t),e=0;e<t;e+=1){r[e]=new Array(t);for(var n=0;n<t;n+=1)r[e][n]=null}return r}(i=4*e+17),l(0,0),l(i-7,0),l(0,i-7),s(),h(),d(t,r),e>=7&&v(t),null==a&&(a=p(e,n,u)),w(a,r)},l=function(t,r){for(var e=-1;e<=7;e+=1)if(!(t+e<=-1||i<=t+e))for(var n=-1;n<=7;n+=1)r+n<=-1||i<=r+n||(o[t+e][r+n]=0<=e&&e<=6&&(0==n||6==n)||0<=n&&n<=6&&(0==e||6==e)||2<=e&&e<=4&&2<=n&&n<=4)},h=function(){for(var t=8;t<i-8;t+=1)null==o[t][6]&&(o[t][6]=t%2==0);for(var r=8;r<i-8;r+=1)null==o[6][r]&&(o[6][r]=r%2==0)},s=function(){for(var t=B.getPatternPosition(e),r=0;r<t.length;r+=1)for(var n=0;n<t.length;n+=1){var i=t[r],a=t[n];if(null==o[i][a])for(var u=-2;u<=2;u+=1)for(var f=-2;f<=2;f+=1)o[i+u][a+f]=-2==u||2==u||-2==f||2==f||0==u&&0==f}},v=function(t){for(var r=B.getBCHTypeNumber(e),n=0;n<18;n+=1){var a=!t&&1==(r>>n&1);o[Math.floor(n/3)][n%3+i-8-3]=a}for(n=0;n<18;n+=1){a=!t&&1==(r>>n&1);o[n%3+i-8-3][Math.floor(n/3)]=a}},d=function(t,r){for(var e=n<<3|r,a=B.getBCHTypeInfo(e),u=0;u<15;u+=1){var f=!t&&1==(a>>u&1);u<6?o[u][8]=f:u<8?o[u+1][8]=f:o[i-15+u][8]=f}for(u=0;u<15;u+=1){f=!t&&1==(a>>u&1);u<8?o[8][i-u-1]=f:u<9?o[8][15-u-1+1]=f:o[8][15-u-1]=f}o[i-8][8]=!t},w=function(t,r){for(var e=-1,n=i-1,a=7,u=0,f=B.getMaskFunction(r),c=i-1;c>0;c-=2)for(6==c&&(c-=1);;){for(var g=0;g<2;g+=1)if(null==o[n][c-g]){var l=!1;u<t.length&&(l=1==(t[u]>>>a&1)),f(n,c-g)&&(l=!l),o[n][c-g]=l,-1==(a-=1)&&(u+=1,a=7)}if((n+=e)<0||i<=n){n-=e,e=-e;break}}},p=function(t,r,e){for(var n=A.getRSBlocks(t,r),o=b(),i=0;i<e.length;i+=1){var a=e[i];o.put(a.getMode(),4),o.put(a.getLength(),B.getLengthInBits(a.getMode(),t)),a.write(o)}var u=0;for(i=0;i<n.length;i+=1)u+=n[i].dataCount;if(o.getLengthInBits()>8*u)throw"code length overflow. ("+o.getLengthInBits()+">"+8*u+")";for(o.getLengthInBits()+4<=8*u&&o.put(0,4);o.getLengthInBits()%8!=0;)o.putBit(!1);for(;!(o.getLengthInBits()>=8*u||(o.put(236,8),o.getLengthInBits()>=8*u));)o.put(17,8);return function(t,r){for(var e=0,n=0,o=0,i=new Array(r.length),a=new Array(r.length),u=0;u<r.length;u+=1){var f=r[u].dataCount,c=r[u].totalCount-f;n=Math.max(n,f),o=Math.max(o,c),i[u]=new Array(f);for(var g=0;g<i[u].length;g+=1)i[u][g]=255&t.getBuffer()[g+e];e+=f;var l=B.getErrorCorrectPolynomial(c),h=k(i[u],l.getLength()-1).mod(l);for(a[u]=new Array(l.getLength()-1),g=0;g<a[u].length;g+=1){var s=g+h.getLength()-a[u].length;a[u][g]=s>=0?h.getAt(s):0}}var v=0;for(g=0;g<r.length;g+=1)v+=r[g].totalCount;var d=new Array(v),w=0;for(g=0;g<n;g+=1)for(u=0;u<r.length;u+=1)g<i[u].length&&(d[w]=i[u][g],w+=1);for(g=0;g<o;g+=1)for(u=0;u<r.length;u+=1)g<a[u].length&&(d[w]=a[u][g],w+=1);return d}(o,n)};f.addData=function(t,r){var e=null;switch(r=r||"Byte"){case"Numeric":e=M(t);break;case"Alphanumeric":e=x(t);break;case"Byte":e=m(t);break;case"Kanji":e=L(t);break;default:throw"mode:"+r}u.push(e),a=null},f.isDark=function(t,r){if(t<0||i<=t||r<0||i<=r)throw t+","+r;return o[t][r]},f.getModuleCount=function(){return i},f.make=function(){if(e<1){for(var t=1;t<40;t++){for(var r=A.getRSBlocks(t,n),o=b(),i=0;i<u.length;i++){var a=u[i];o.put(a.getMode(),4),o.put(a.getLength(),B.getLengthInBits(a.getMode(),t)),a.write(o)}var g=0;for(i=0;i<r.length;i++)g+=r[i].dataCount;if(o.getLengthInBits()<=8*g)break}e=t}c(!1,function(){for(var t=0,r=0,e=0;e<8;e+=1){c(!0,e);var n=B.getLostPoint(f);(0==e||t>n)&&(t=n,r=e)}return r}())},f.createTableTag=function(t,r){t=t||2;var e="";e+='<table style="',e+=" border-width: 0px; border-style: none;",e+=" border-collapse: collapse;",e+=" padding: 0px; margin: "+(r=void 0===r?4*t:r)+"px;",e+='">',e+="<tbody>";for(var n=0;n<f.getModuleCount();n+=1){e+="<tr>";for(var o=0;o<f.getModuleCount();o+=1)e+='<td style="',e+=" border-width: 0px; border-style: none;",e+=" border-collapse: collapse;",e+=" padding: 0px; margin: 0px;",e+=" width: "+t+"px;",e+=" height: "+t+"px;",e+=" background-color: ",e+=f.isDark(n,o)?"#000000":"#ffffff",e+=";",e+='"/>';e+="</tr>"}return e+="</tbody>",e+="</table>"},f.createSvgTag=function(t,r,e,n){var o={};"object"==typeof arguments[0]&&(t=(o=arguments[0]).cellSize,r=o.margin,e=o.alt,n=o.title),t=t||2,r=void 0===r?4*t:r,(e="string"==typeof e?{text:e}:e||{}).text=e.text||null,e.id=e.text?e.id||"qrcode-description":null,(n="string"==typeof n?{text:n}:n||{}).text=n.text||null,n.id=n.text?n.id||"qrcode-title":null;var i,a,u,c,g=f.getModuleCount()*t+2*r,l="";for(c="l"+t+",0 0,"+t+" -"+t+",0 0,-"+t+"z ",l+='<svg version="1.1" xmlns="http://www.w3.org/2000/svg"',l+=o.scalable?"":' width="'+g+'px" height="'+g+'px"',l+=' viewBox="0 0 '+g+" "+g+'" ',l+=' preserveAspectRatio="xMinYMin meet"',l+=n.text||e.text?' role="img" aria-labelledby="'+y([n.id,e.id].join(" ").trim())+'"':"",l+=">",l+=n.text?'<title id="'+y(n.id)+'">'+y(n.text)+"</title>":"",l+=e.text?'<description id="'+y(e.id)+'">'+y(e.text)+"</description>":"",l+='<rect width="100%" height="100%" fill="white" cx="0" cy="0"/>',l+='<path d="',a=0;a<f.getModuleCount();a+=1)for(u=a*t+r,i=0;i<f.getModuleCount();i+=1)f.isDark(a,i)&&(l+="M"+(i*t+r)+","+u+c);return l+='" stroke="transparent" fill="black"/>',l+="</svg>"},f.createDataURL=function(t,r){t=t||2,r=void 0===r?4*t:r;var e=f.getModuleCount()*t+2*r,n=r,o=e-r;return I(e,e,(function(r,e){if(n<=r&&r<o&&n<=e&&e<o){var i=Math.floor((r-n)/t),a=Math.floor((e-n)/t);return f.isDark(a,i)?0:1}return 1}))},f.createImgTag=function(t,r,e){t=t||2,r=void 0===r?4*t:r;var n=f.getModuleCount()*t+2*r,o="";return o+="<img",o+=' src="',o+=f.createDataURL(t,r),o+='"',o+=' width="',o+=n,o+='"',o+=' height="',o+=n,o+='"',e&&(o+=' alt="',o+=y(e),o+='"'),o+="/>"};var y=function(t){for(var r="",e=0;e<t.length;e+=1){var n=t.charAt(e);switch(n){case"<":r+="&lt;";break;case">":r+="&gt;";break;case"&":r+="&amp;";break;case'"':r+="&quot;";break;default:r+=n}}return r};return f.createASCII=function(t,r){if((t=t||1)<2)return function(t){t=void 0===t?2:t;var r,e,n,o,i,a=1*f.getModuleCount()+2*t,u=t,c=a-t,g={"██":"█","█ ":"▀"," █":"▄","  ":" "},l={"██":"▀","█ ":"▀"," █":" ","  ":" "},h="";for(r=0;r<a;r+=2){for(n=Math.floor((r-u)/1),o=Math.floor((r+1-u)/1),e=0;e<a;e+=1)i="█",u<=e&&e<c&&u<=r&&r<c&&f.isDark(n,Math.floor((e-u)/1))&&(i=" "),u<=e&&e<c&&u<=r+1&&r+1<c&&f.isDark(o,Math.floor((e-u)/1))?i+=" ":i+="█",h+=t<1&&r+1>=c?l[i]:g[i];h+="\n"}return a%2&&t>0?h.substring(0,h.length-a-1)+Array(a+1).join("▀"):h.substring(0,h.length-1)}(r);t-=1,r=void 0===r?2*t:r;var e,n,o,i,a=f.getModuleCount()*t+2*r,u=r,c=a-r,g=Array(t+1).join("██"),l=Array(t+1).join("  "),h="",s="";for(e=0;e<a;e+=1){for(o=Math.floor((e-u)/t),s="",n=0;n<a;n+=1)i=1,u<=n&&n<c&&u<=e&&e<c&&f.isDark(o,Math.floor((n-u)/t))&&(i=0),s+=i?g:l;for(o=0;o<t;o+=1)h+=s+"\n"}return h.substring(0,h.length-1)},f.renderTo2dContext=function(t,r){r=r||2;for(var e=f.getModuleCount(),n=0;n<e;n++)for(var o=0;o<e;o++)t.fillStyle=f.isDark(n,o)?"black":"white",t.fillRect(n*r,o*r,r,r)},f};t.stringToBytes=(t.stringToBytesFuncs={default:function(t){for(var r=[],e=0;e<t.length;e+=1){var n=t.charCodeAt(e);r.push(255&n)}return r}}).default,t.createStringToBytes=function(t,r){var e=function(){for(var e=S(t),n=function(){var t=e.read();if(-1==t)throw"eof";return t},o=0,i={};;){var a=e.read();if(-1==a)break;var u=n(),f=n()<<8|n();i[String.fromCharCode(a<<8|u)]=f,o+=1}if(o!=r)throw o+" != "+r;return i}(),n="?".charCodeAt(0);return function(t){for(var r=[],o=0;o<t.length;o+=1){var i=t.charCodeAt(o);if(i<128)r.push(i);else{var a=e[t.charAt(o)];"number"==typeof a?(255&a)==a?r.push(a):(r.push(a>>>8),r.push(255&a)):r.push(n)}}return r}};var r,e,n,o,i,a=1,u=2,f=4,c=8,g={L:1,M:0,Q:3,H:2},l=0,h=1,s=2,v=3,d=4,w=5,p=6,y=7,B=(r=[[],[6,18],[6,22],[6,26],[6,30],[6,34],[6,22,38],[6,24,42],[6,26,46],[6,28,50],[6,30,54],[6,32,58],[6,34,62],[6,26,46,66],[6,26,48,70],[6,26,50,74],[6,30,54,78],[6,30,56,82],[6,30,58,86],[6,34,62,90],[6,28,50,72,94],[6,26,50,74,98],[6,30,54,78,102],[6,28,54,80,106],[6,32,58,84,110],[6,30,58,86,114],[6,34,62,90,118],[6,26,50,74,98,122],[6,30,54,78,102,126],[6,26,52,78,104,130],[6,30,56,82,108,134],[6,34,60,86,112,138],[6,30,58,86,114,142],[6,34,62,90,118,146],[6,30,54,78,102,126,150],[6,24,50,76,102,128,154],[6,28,54,80,106,132,158],[6,32,58,84,110,136,162],[6,26,54,82,110,138,166],[6,30,58,86,114,142,170]],e=1335,n=7973,i=function(t){for(var r=0;0!=t;)r+=1,t>>>=1;return r},(o={}).getBCHTypeInfo=function(t){for(var r=t<<10;i(r)-i(e)>=0;)r^=e<<i(r)-i(e);return 21522^(t<<10|r)},o.getBCHTypeNumber=function(t){for(var r=t<<12;i(r)-i(n)>=0;)r^=n<<i(r)-i(n);return t<<12|r},o.getPatternPosition=function(t){return r[t-1]},o.getMaskFunction=function(t){switch(t){case l:return function(t,r){return(t+r)%2==0};case h:return function(t,r){return t%2==0};case s:return function(t,r){return r%3==0};case v:return function(t,r){return(t+r)%3==0};case d:return function(t,r){return(Math.floor(t/2)+Math.floor(r/3))%2==0};case w:return function(t,r){return t*r%2+t*r%3==0};case p:return function(t,r){return(t*r%2+t*r%3)%2==0};case y:return function(t,r){return(t*r%3+(t+r)%2)%2==0};default:throw"bad maskPattern:"+t}},o.getErrorCorrectPolynomial=function(t){for(var r=k([1],0),e=0;e<t;e+=1)r=r.multiply(k([1,C.gexp(e)],0));return r},o.getLengthInBits=function(t,r){if(1<=r&&r<10)switch(t){case a:return 10;case u:return 9;case f:case c:return 8;default:throw"mode:"+t}else if(r<27)switch(t){case a:return 12;case u:return 11;case f:return 16;case c:return 10;default:throw"mode:"+t}else{if(!(r<41))throw"type:"+r;switch(t){case a:return 14;case u:return 13;case f:return 16;case c:return 12;default:throw"mode:"+t}}},o.getLostPoint=function(t){for(var r=t.getModuleCount(),e=0,n=0;n<r;n+=1)for(var o=0;o<r;o+=1){for(var i=0,a=t.isDark(n,o),u=-1;u<=1;u+=1)if(!(n+u<0||r<=n+u))for(var f=-1;f<=1;f+=1)o+f<0||r<=o+f||0==u&&0==f||a==t.isDark(n+u,o+f)&&(i+=1);i>5&&(e+=3+i-5)}for(n=0;n<r-1;n+=1)for(o=0;o<r-1;o+=1){var c=0;t.isDark(n,o)&&(c+=1),t.isDark(n+1,o)&&(c+=1),t.isDark(n,o+1)&&(c+=1),t.isDark(n+1,o+1)&&(c+=1),0!=c&&4!=c||(e+=3)}for(n=0;n<r;n+=1)for(o=0;o<r-6;o+=1)t.isDark(n,o)&&!t.isDark(n,o+1)&&t.isDark(n,o+2)&&t.isDark(n,o+3)&&t.isDark(n,o+4)&&!t.isDark(n,o+5)&&t.isDark(n,o+6)&&(e+=40);for(o=0;o<r;o+=1)for(n=0;n<r-6;n+=1)t.isDark(n,o)&&!t.isDark(n+1,o)&&t.isDark(n+2,o)&&t.isDark(n+3,o)&&t.isDark(n+4,o)&&!t.isDark(n+5,o)&&t.isDark(n+6,o)&&(e+=40);var g=0;for(o=0;o<r;o+=1)for(n=0;n<r;n+=1)t.isDark(n,o)&&(g+=1);return e+=Math.abs(100*g/r/r-50)/5*10},o),C=function(){for(var t=new Array(256),r=new Array(256),e=0;e<8;e+=1)t[e]=1<<e;for(e=8;e<256;e+=1)t[e]=t[e-4]^t[e-5]^t[e-6]^t[e-8];for(e=0;e<255;e+=1)r[t[e]]=e;var n={glog:function(t){if(t<1)throw"glog("+t+")";return r[t]},gexp:function(r){for(;r<0;)r+=255;for(;r>=256;)r-=255;return t[r]}};return n}();function k(t,r){if(void 0===t.length)throw t.length+"/"+r;var e=function(){for(var e=0;e<t.length&&0==t[e];)e+=1;for(var n=new Array(t.length-e+r),o=0;o<t.length-e;o+=1)n[o]=t[o+e];return n}(),n={getAt:function(t){return e[t]},getLength:function(){return e.length},multiply:function(t){for(var r=new Array(n.getLength()+t.getLength()-1),e=0;e<n.getLength();e+=1)for(var o=0;o<t.getLength();o+=1)r[e+o]^=C.gexp(C.glog(n.getAt(e))+C.glog(t.getAt(o)));return k(r,0)},mod:function(t){if(n.getLength()-t.getLength()<0)return n;for(var r=C.glog(n.getAt(0))-C.glog(t.getAt(0)),e=new Array(n.getLength()),o=0;o<n.getLength();o+=1)e[o]=n.getAt(o);for(o=0;o<t.getLength();o+=1)e[o]^=C.gexp(C.glog(t.getAt(o))+r);return k(e,0).mod(t)}};return n}var A=function(){var t=[[1,26,19],[1,26,16],[1,26,13],[1,26,9],[1,44,34],[1,44,28],[1,44,22],[1,44,16],[1,70,55],[1,70,44],[2,35,17],[2,35,13],[1,100,80],[2,50,32],[2,50,24],[4,25,9],[1,134,108],[2,67,43],[2,33,15,2,34,16],[2,33,11,2,34,12],[2,86,68],[4,43,27],[4,43,19],[4,43,15],[2,98,78],[4,49,31],[2,32,14,4,33,15],[4,39,13,1,40,14],[2,121,97],[2,60,38,2,61,39],[4,40,18,2,41,19],[4,40,14,2,41,15],[2,146,116],[3,58,36,2,59,37],[4,36,16,4,37,17],[4,36,12,4,37,13],[2,86,68,2,87,69],[4,69,43,1,70,44],[6,43,19,2,44,20],[6,43,15,2,44,16],[4,101,81],[1,80,50,4,81,51],[4,50,22,4,51,23],[3,36,12,8,37,13],[2,116,92,2,117,93],[6,58,36,2,59,37],[4,46,20,6,47,21],[7,42,14,4,43,15],[4,133,107],[8,59,37,1,60,38],[8,44,20,4,45,21],[12,33,11,4,34,12],[3,145,115,1,146,116],[4,64,40,5,65,41],[11,36,16,5,37,17],[11,36,12,5,37,13],[5,109,87,1,110,88],[5,65,41,5,66,42],[5,54,24,7,55,25],[11,36,12,7,37,13],[5,122,98,1,123,99],[7,73,45,3,74,46],[15,43,19,2,44,20],[3,45,15,13,46,16],[1,135,107,5,136,108],[10,74,46,1,75,47],[1,50,22,15,51,23],[2,42,14,17,43,15],[5,150,120,1,151,121],[9,69,43,4,70,44],[17,50,22,1,51,23],[2,42,14,19,43,15],[3,141,113,4,142,114],[3,70,44,11,71,45],[17,47,21,4,48,22],[9,39,13,16,40,14],[3,135,107,5,136,108],[3,67,41,13,68,42],[15,54,24,5,55,25],[15,43,15,10,44,16],[4,144,116,4,145,117],[17,68,42],[17,50,22,6,51,23],[19,46,16,6,47,17],[2,139,111,7,140,112],[17,74,46],[7,54,24,16,55,25],[34,37,13],[4,151,121,5,152,122],[4,75,47,14,76,48],[11,54,24,14,55,25],[16,45,15,14,46,16],[6,147,117,4,148,118],[6,73,45,14,74,46],[11,54,24,16,55,25],[30,46,16,2,47,17],[8,132,106,4,133,107],[8,75,47,13,76,48],[7,54,24,22,55,25],[22,45,15,13,46,16],[10,142,114,2,143,115],[19,74,46,4,75,47],[28,50,22,6,51,23],[33,46,16,4,47,17],[8,152,122,4,153,123],[22,73,45,3,74,46],[8,53,23,26,54,24],[12,45,15,28,46,16],[3,147,117,10,148,118],[3,73,45,23,74,46],[4,54,24,31,55,25],[11,45,15,31,46,16],[7,146,116,7,147,117],[21,73,45,7,74,46],[1,53,23,37,54,24],[19,45,15,26,46,16],[5,145,115,10,146,116],[19,75,47,10,76,48],[15,54,24,25,55,25],[23,45,15,25,46,16],[13,145,115,3,146,116],[2,74,46,29,75,47],[42,54,24,1,55,25],[23,45,15,28,46,16],[17,145,115],[10,74,46,23,75,47],[10,54,24,35,55,25],[19,45,15,35,46,16],[17,145,115,1,146,116],[14,74,46,21,75,47],[29,54,24,19,55,25],[11,45,15,46,46,16],[13,145,115,6,146,116],[14,74,46,23,75,47],[44,54,24,7,55,25],[59,46,16,1,47,17],[12,151,121,7,152,122],[12,75,47,26,76,48],[39,54,24,14,55,25],[22,45,15,41,46,16],[6,151,121,14,152,122],[6,75,47,34,76,48],[46,54,24,10,55,25],[2,45,15,64,46,16],[17,152,122,4,153,123],[29,74,46,14,75,47],[49,54,24,10,55,25],[24,45,15,46,46,16],[4,152,122,18,153,123],[13,74,46,32,75,47],[48,54,24,14,55,25],[42,45,15,32,46,16],[20,147,117,4,148,118],[40,75,47,7,76,48],[43,54,24,22,55,25],[10,45,15,67,46,16],[19,148,118,6,149,119],[18,75,47,31,76,48],[34,54,24,34,55,25],[20,45,15,61,46,16]],r=function(t,r){var e={};return e.totalCount=t,e.dataCount=r,e},e={};return e.getRSBlocks=function(e,n){var o=function(r,e){switch(e){case g.L:return t[4*(r-1)+0];case g.M:return t[4*(r-1)+1];case g.Q:return t[4*(r-1)+2];case g.H:return t[4*(r-1)+3];default:return}}(e,n);if(void 0===o)throw"bad rs block @ typeNumber:"+e+"/errorCorrectionLevel:"+n;for(var i=o.length/3,a=[],u=0;u<i;u+=1)for(var f=o[3*u+0],c=o[3*u+1],l=o[3*u+2],h=0;h<f;h+=1)a.push(r(c,l));return a},e}(),b=function(){var t=[],r=0,e={getBuffer:function(){return t},getAt:function(r){var e=Math.floor(r/8);return 1==(t[e]>>>7-r%8&1)},put:function(t,r){for(var n=0;n<r;n+=1)e.putBit(1==(t>>>r-n-1&1))},getLengthInBits:function(){return r},putBit:function(e){var n=Math.floor(r/8);t.length<=n&&t.push(0),e&&(t[n]|=128>>>r%8),r+=1}};return e},M=function(t){var r=a,e=t,n={getMode:function(){return r},getLength:function(t){return e.length},write:function(t){for(var r=e,n=0;n+2<r.length;)t.put(o(r.substring(n,n+3)),10),n+=3;n<r.length&&(r.length-n==1?t.put(o(r.substring(n,n+1)),4):r.length-n==2&&t.put(o(r.substring(n,n+2)),7))}},o=function(t){for(var r=0,e=0;e<t.length;e+=1)r=10*r+i(t.charAt(e));return r},i=function(t){if("0"<=t&&t<="9")return t.charCodeAt(0)-"0".charCodeAt(0);throw"illegal char :"+t};return n},x=function(t){var r=u,e=t,n={getMode:function(){return r},getLength:function(t){return e.length},write:function(t){for(var r=e,n=0;n+1<r.length;)t.put(45*o(r.charAt(n))+o(r.charAt(n+1)),11),n+=2;n<r.length&&t.put(o(r.charAt(n)),6)}},o=function(t){if("0"<=t&&t<="9")return t.charCodeAt(0)-"0".charCodeAt(0);if("A"<=t&&t<="Z")return t.charCodeAt(0)-"A".charCodeAt(0)+10;switch(t){case" ":return 36;case"$":return 37;case"%":return 38;case"*":return 39;case"+":return 40;case"-":return 41;case".":return 42;case"/":return 43;case":":return 44;default:throw"illegal char :"+t}};return n},m=function(r){var e=f,n=t.stringToBytes(r),o={getMode:function(){return e},getLength:function(t){return n.length},write:function(t){for(var r=0;r<n.length;r+=1)t.put(n[r],8)}};return o},L=function(r){var e=c,n=t.stringToBytesFuncs.SJIS;if(!n)throw"sjis not supported.";!function(){var t=n("友");if(2!=t.length||38726!=(t[0]<<8|t[1]))throw"sjis not supported."}();var o=n(r),i={getMode:function(){return e},getLength:function(t){return~~(o.length/2)},write:function(t){for(var r=o,e=0;e+1<r.length;){var n=(255&r[e])<<8|255&r[e+1];if(33088<=n&&n<=40956)n-=33088;else{if(!(57408<=n&&n<=60351))throw"illegal char at "+(e+1)+"/"+n;n-=49472}n=192*(n>>>8&255)+(255&n),t.put(n,13),e+=2}if(e<r.length)throw"illegal char at "+(e+1)}};return i},D=function(){var t=[],r={writeByte:function(r){t.push(255&r)},writeShort:function(t){r.writeByte(t),r.writeByte(t>>>8)},writeBytes:function(t,e,n){e=e||0,n=n||t.length;for(var o=0;o<n;o+=1)r.writeByte(t[o+e])},writeString:function(t){for(var e=0;e<t.length;e+=1)r.writeByte(t.charCodeAt(e))},toByteArray:function(){return t},toString:function(){var r="";r+="[";for(var e=0;e<t.length;e+=1)e>0&&(r+=","),r+=t[e];return r+="]"}};return r},S=function(t){var r=t,e=0,n=0,o=0,i={read:function(){for(;o<8;){if(e>=r.length){if(0==o)return-1;throw"unexpected end of file./"+o}var t=r.charAt(e);if(e+=1,"="==t)return o=0,-1;t.match(/^\s$/)||(n=n<<6|a(t.charCodeAt(0)),o+=6)}var i=n>>>o-8&255;return o-=8,i}},a=function(t){if(65<=t&&t<=90)return t-65;if(97<=t&&t<=122)return t-97+26;if(48<=t&&t<=57)return t-48+52;if(43==t)return 62;if(47==t)return 63;throw"c:"+t};return i},I=function(t,r,e){for(var n=function(t,r){var e=t,n=r,o=new Array(t*r),i={setPixel:function(t,r,n){o[r*e+t]=n},write:function(t){t.writeString("GIF87a"),t.writeShort(e),t.writeShort(n),t.writeByte(128),t.writeByte(0),t.writeByte(0),t.writeByte(0),t.writeByte(0),t.writeByte(0),t.writeByte(255),t.writeByte(255),t.writeByte(255),t.writeString(","),t.writeShort(0),t.writeShort(0),t.writeShort(e),t.writeShort(n),t.writeByte(0);var r=a(2);t.writeByte(2);for(var o=0;r.length-o>255;)t.writeByte(255),t.writeBytes(r,o,255),o+=255;t.writeByte(r.length-o),t.writeBytes(r,o,r.length-o),t.writeByte(0),t.writeString(";")}},a=function(t){for(var r=1<<t,e=1+(1<<t),n=t+1,i=u(),a=0;a<r;a+=1)i.add(String.fromCharCode(a));i.add(String.fromCharCode(r)),i.add(String.fromCharCode(e));var f,c,g,l=D(),h=(f=l,c=0,g=0,{write:function(t,r){if(t>>>r!=0)throw"length over";for(;c+r>=8;)f.writeByte(255&(t<<c|g)),r-=8-c,t>>>=8-c,g=0,c=0;g|=t<<c,c+=r},flush:function(){c>0&&f.writeByte(g)}});h.write(r,n);var s=0,v=String.fromCharCode(o[s]);for(s+=1;s<o.length;){var d=String.fromCharCode(o[s]);s+=1,i.contains(v+d)?v+=d:(h.write(i.indexOf(v),n),i.size()<4095&&(i.size()==1<<n&&(n+=1),i.add(v+d)),v=d)}return h.write(i.indexOf(v),n),h.write(e,n),h.flush(),l.toByteArray()},u=function(){var t={},r=0,e={add:function(n){if(e.contains(n))throw"dup key:"+n;t[n]=r,r+=1},size:function(){return r},indexOf:function(r){return t[r]},contains:function(r){return void 0!==t[r]}};return e};return i}(t,r),o=0;o<r;o+=1)for(var i=0;i<t;i+=1)n.setPixel(i,o,e(i,o));var a=D();n.write(a);for(var u=function(){var t=0,r=0,e=0,n="",o={},i=function(t){n+=String.fromCharCode(a(63&t))},a=function(t){if(t<0);else{if(t<26)return 65+t;if(t<52)return t-26+97;if(t<62)return t-52+48;if(62==t)return 43;if(63==t)return 47}throw"n:"+t};return o.writeByte=function(n){for(t=t<<8|255&n,r+=8,e+=1;r>=6;)i(t>>>r-6),r-=6},o.flush=function(){if(r>0&&(i(t<<6-r),t=0,r=0),e%3!=0)for(var o=3-e%3,a=0;a<o;a+=1)n+="="},o.toString=function(){return n},o}(),f=a.toByteArray(),c=0;c<f.length;c+=1)u.writeByte(f[c]);return u.flush(),"data:image/gif;base64,"+u};return t}();qrcode.stringToBytesFuncs["UTF-8"]=function(t){return function(t){for(var r=[],e=0;e<t.length;e++){var n=t.charCodeAt(e);n<128?r.push(n):n<2048?r.push(192|n>>6,128|63&n):n<55296||n>=57344?r.push(224|n>>12,128|n>>6&63,128|63&n):(e++,n=65536+((1023&n)<<10|1023&t.charCodeAt(e)),r.push(240|n>>18,128|n>>12&63,128|n>>6&63,128|63&n))}return r}(t)},function(t){"function"==typeof define&&define.amd?define([],t):"object"==typeof exports&&(module.exports=t())}((function(){return qrcode}));
//# sourceMappingURL=/sm/26b4b0d0b1e283d6b3ec9857ac597d7a60c76ac17be1ef4c965f03086de426bb.map
  // ---- end vendored qrcode-generator ----

  // ---- vendored: jsQR 1.4.0 (Apache License 2.0, Copyright (c) Cosmo Wolfe) — QR 解碼後備（v1.82.0）----
  // 原生 BarcodeDetector 不支援時（如 iOS Safari）用它從相機畫面解碼；單檔內嵌、零外連，不引 CDN runtime 依賴。
!function(o,e){"object"==typeof exports&&"object"==typeof module?module.exports=e():"function"==typeof define&&define.amd?define([],e):"object"==typeof exports?exports.jsQR=e():o.jsQR=e()}("undefined"!=typeof self?self:this,(function(){return function(o){var e={};function r(t){if(e[t])return e[t].exports;var c=e[t]={i:t,l:!1,exports:{}};return o[t].call(c.exports,c,c.exports,r),c.l=!0,c.exports}return r.m=o,r.c=e,r.d=function(o,e,t){r.o(o,e)||Object.defineProperty(o,e,{configurable:!1,enumerable:!0,get:t})},r.n=function(o){var e=o&&o.__esModule?function(){return o.default}:function(){return o};return r.d(e,"a",e),e},r.o=function(o,e){return Object.prototype.hasOwnProperty.call(o,e)},r.p="",r(r.s=3)}([function(o,e,r){"use strict";Object.defineProperty(e,"__esModule",{value:!0});var t=function(){function o(o,e){this.width=e,this.height=o.length/e,this.data=o}return o.createEmpty=function(e,r){return new o(new Uint8ClampedArray(e*r),e)},o.prototype.get=function(o,e){return!(o<0||o>=this.width||e<0||e>=this.height)&&!!this.data[e*this.width+o]},o.prototype.set=function(o,e,r){this.data[e*this.width+o]=r?1:0},o.prototype.setRegion=function(o,e,r,t,c){for(var s=e;s<e+t;s++)for(var a=o;a<o+r;a++)this.set(a,s,!!c)},o}();e.BitMatrix=t},function(o,e,r){"use strict";Object.defineProperty(e,"__esModule",{value:!0});var t=r(2);e.addOrSubtractGF=function(o,e){return o^e};var c=function(){function o(o,e,r){this.primitive=o,this.size=e,this.generatorBase=r,this.expTable=new Array(this.size),this.logTable=new Array(this.size);for(var c=1,s=0;s<this.size;s++)this.expTable[s]=c,(c*=2)>=this.size&&(c=(c^this.primitive)&this.size-1);for(s=0;s<this.size-1;s++)this.logTable[this.expTable[s]]=s;this.zero=new t.default(this,Uint8ClampedArray.from([0])),this.one=new t.default(this,Uint8ClampedArray.from([1]))}return o.prototype.multiply=function(o,e){return 0===o||0===e?0:this.expTable[(this.logTable[o]+this.logTable[e])%(this.size-1)]},o.prototype.inverse=function(o){if(0===o)throw new Error("Can't invert 0");return this.expTable[this.size-this.logTable[o]-1]},o.prototype.buildMonomial=function(o,e){if(o<0)throw new Error("Invalid monomial degree less than 0");if(0===e)return this.zero;var r=new Uint8ClampedArray(o+1);return r[0]=e,new t.default(this,r)},o.prototype.log=function(o){if(0===o)throw new Error("Can't take log(0)");return this.logTable[o]},o.prototype.exp=function(o){return this.expTable[o]},o}();e.default=c},function(o,e,r){"use strict";Object.defineProperty(e,"__esModule",{value:!0});var t=r(1),c=function(){function o(o,e){if(0===e.length)throw new Error("No coefficients.");this.field=o;var r=e.length;if(r>1&&0===e[0]){for(var t=1;t<r&&0===e[t];)t++;if(t===r)this.coefficients=o.zero.coefficients;else{this.coefficients=new Uint8ClampedArray(r-t);for(var c=0;c<this.coefficients.length;c++)this.coefficients[c]=e[t+c]}}else this.coefficients=e}return o.prototype.degree=function(){return this.coefficients.length-1},o.prototype.isZero=function(){return 0===this.coefficients[0]},o.prototype.getCoefficient=function(o){return this.coefficients[this.coefficients.length-1-o]},o.prototype.addOrSubtract=function(e){var r;if(this.isZero())return e;if(e.isZero())return this;var c=this.coefficients,s=e.coefficients;c.length>s.length&&(c=(r=[s,c])[0],s=r[1]);for(var a=new Uint8ClampedArray(s.length),n=s.length-c.length,d=0;d<n;d++)a[d]=s[d];for(d=n;d<s.length;d++)a[d]=t.addOrSubtractGF(c[d-n],s[d]);return new o(this.field,a)},o.prototype.multiply=function(e){if(0===e)return this.field.zero;if(1===e)return this;for(var r=this.coefficients.length,t=new Uint8ClampedArray(r),c=0;c<r;c++)t[c]=this.field.multiply(this.coefficients[c],e);return new o(this.field,t)},o.prototype.multiplyPoly=function(e){if(this.isZero()||e.isZero())return this.field.zero;for(var r=this.coefficients,c=r.length,s=e.coefficients,a=s.length,n=new Uint8ClampedArray(c+a-1),d=0;d<c;d++)for(var l=r[d],i=0;i<a;i++)n[d+i]=t.addOrSubtractGF(n[d+i],this.field.multiply(l,s[i]));return new o(this.field,n)},o.prototype.multiplyByMonomial=function(e,r){if(e<0)throw new Error("Invalid degree less than 0");if(0===r)return this.field.zero;for(var t=this.coefficients.length,c=new Uint8ClampedArray(t+e),s=0;s<t;s++)c[s]=this.field.multiply(this.coefficients[s],r);return new o(this.field,c)},o.prototype.evaluateAt=function(o){var e=0;if(0===o)return this.getCoefficient(0);var r=this.coefficients.length;if(1===o)return this.coefficients.forEach((function(o){e=t.addOrSubtractGF(e,o)})),e;e=this.coefficients[0];for(var c=1;c<r;c++)e=t.addOrSubtractGF(this.field.multiply(o,e),this.coefficients[c]);return e},o}();e.default=c},function(o,e,r){"use strict";Object.defineProperty(e,"__esModule",{value:!0});var t=r(4),c=r(5),s=r(11),a=r(12);function n(o){var e=a.locate(o);if(!e)return null;for(var r=0,t=e;r<t.length;r++){var n=t[r],d=s.extract(o,n),l=c.decode(d.matrix);if(l)return{binaryData:l.bytes,data:l.text,chunks:l.chunks,version:l.version,location:{topRightCorner:d.mappingFunction(n.dimension,0),topLeftCorner:d.mappingFunction(0,0),bottomRightCorner:d.mappingFunction(n.dimension,n.dimension),bottomLeftCorner:d.mappingFunction(0,n.dimension),topRightFinderPattern:n.topRight,topLeftFinderPattern:n.topLeft,bottomLeftFinderPattern:n.bottomLeft,bottomRightAlignmentPattern:n.alignmentPattern}}}return null}var d={inversionAttempts:"attemptBoth"};function l(o,e,r,c){void 0===c&&(c={});var s=d;Object.keys(s||{}).forEach((function(o){s[o]=c[o]||s[o]}));var a="attemptBoth"===s.inversionAttempts||"invertFirst"===s.inversionAttempts,l="onlyInvert"===s.inversionAttempts||"invertFirst"===s.inversionAttempts,i=t.binarize(o,e,r,a),B=i.binarized,k=i.inverted,u=n(l?k:B);return u||"attemptBoth"!==s.inversionAttempts&&"invertFirst"!==s.inversionAttempts||(u=n(l?B:k)),u}l.default=l,e.default=l},function(o,e,r){"use strict";Object.defineProperty(e,"__esModule",{value:!0});var t=r(0);function c(o,e,r){return o<e?e:o>r?r:o}var s=function(){function o(o,e){this.width=o,this.data=new Uint8ClampedArray(o*e)}return o.prototype.get=function(o,e){return this.data[e*this.width+o]},o.prototype.set=function(o,e,r){this.data[e*this.width+o]=r},o}();e.binarize=function(o,e,r,a){if(o.length!==e*r*4)throw new Error("Malformed data passed to binarizer.");for(var n=new s(e,r),d=0;d<e;d++)for(var l=0;l<r;l++){var i=o[4*(l*e+d)+0],B=o[4*(l*e+d)+1],k=o[4*(l*e+d)+2];n.set(d,l,.2126*i+.7152*B+.0722*k)}for(var u=Math.ceil(e/8),C=Math.ceil(r/8),m=new s(u,C),f=0;f<C;f++)for(var w=0;w<u;w++){var P=0,v=1/0,h=0;for(l=0;l<8;l++)for(d=0;d<8;d++){var y=n.get(8*w+d,8*f+l);P+=y,v=Math.min(v,y),h=Math.max(h,y)}var p=P/Math.pow(8,2);if(h-v<=24&&(p=v/2,f>0&&w>0)){var b=(m.get(w,f-1)+2*m.get(w-1,f)+m.get(w-1,f-1))/4;v<b&&(p=b)}m.set(w,f,p)}var g=t.BitMatrix.createEmpty(e,r),x=null;for(a&&(x=t.BitMatrix.createEmpty(e,r)),f=0;f<C;f++)for(w=0;w<u;w++){for(var M=c(w,2,u-3),L=c(f,2,C-3),N=(P=0,-2);N<=2;N++)for(var I=-2;I<=2;I++)P+=m.get(M+N,L+I);var O=P/25;for(N=0;N<8;N++)for(I=0;I<8;I++){d=8*w+N,l=8*f+I;var z=n.get(d,l);g.set(d,l,z<=O),a&&x.set(d,l,!(z<=O))}}return a?{binarized:g,inverted:x}:{binarized:g}}},function(o,e,r){"use strict";Object.defineProperty(e,"__esModule",{value:!0});var t=r(0),c=r(6),s=r(9),a=r(10);function n(o,e){for(var r=o^e,t=0;r;)t++,r&=r-1;return t}function d(o,e){return e<<1|o}var l=[{bits:21522,formatInfo:{errorCorrectionLevel:1,dataMask:0}},{bits:20773,formatInfo:{errorCorrectionLevel:1,dataMask:1}},{bits:24188,formatInfo:{errorCorrectionLevel:1,dataMask:2}},{bits:23371,formatInfo:{errorCorrectionLevel:1,dataMask:3}},{bits:17913,formatInfo:{errorCorrectionLevel:1,dataMask:4}},{bits:16590,formatInfo:{errorCorrectionLevel:1,dataMask:5}},{bits:20375,formatInfo:{errorCorrectionLevel:1,dataMask:6}},{bits:19104,formatInfo:{errorCorrectionLevel:1,dataMask:7}},{bits:30660,formatInfo:{errorCorrectionLevel:0,dataMask:0}},{bits:29427,formatInfo:{errorCorrectionLevel:0,dataMask:1}},{bits:32170,formatInfo:{errorCorrectionLevel:0,dataMask:2}},{bits:30877,formatInfo:{errorCorrectionLevel:0,dataMask:3}},{bits:26159,formatInfo:{errorCorrectionLevel:0,dataMask:4}},{bits:25368,formatInfo:{errorCorrectionLevel:0,dataMask:5}},{bits:27713,formatInfo:{errorCorrectionLevel:0,dataMask:6}},{bits:26998,formatInfo:{errorCorrectionLevel:0,dataMask:7}},{bits:5769,formatInfo:{errorCorrectionLevel:3,dataMask:0}},{bits:5054,formatInfo:{errorCorrectionLevel:3,dataMask:1}},{bits:7399,formatInfo:{errorCorrectionLevel:3,dataMask:2}},{bits:6608,formatInfo:{errorCorrectionLevel:3,dataMask:3}},{bits:1890,formatInfo:{errorCorrectionLevel:3,dataMask:4}},{bits:597,formatInfo:{errorCorrectionLevel:3,dataMask:5}},{bits:3340,formatInfo:{errorCorrectionLevel:3,dataMask:6}},{bits:2107,formatInfo:{errorCorrectionLevel:3,dataMask:7}},{bits:13663,formatInfo:{errorCorrectionLevel:2,dataMask:0}},{bits:12392,formatInfo:{errorCorrectionLevel:2,dataMask:1}},{bits:16177,formatInfo:{errorCorrectionLevel:2,dataMask:2}},{bits:14854,formatInfo:{errorCorrectionLevel:2,dataMask:3}},{bits:9396,formatInfo:{errorCorrectionLevel:2,dataMask:4}},{bits:8579,formatInfo:{errorCorrectionLevel:2,dataMask:5}},{bits:11994,formatInfo:{errorCorrectionLevel:2,dataMask:6}},{bits:11245,formatInfo:{errorCorrectionLevel:2,dataMask:7}}],i=[function(o){return(o.y+o.x)%2==0},function(o){return o.y%2==0},function(o){return o.x%3==0},function(o){return(o.y+o.x)%3==0},function(o){return(Math.floor(o.y/2)+Math.floor(o.x/3))%2==0},function(o){return o.x*o.y%2+o.x*o.y%3==0},function(o){return(o.y*o.x%2+o.y*o.x%3)%2==0},function(o){return((o.y+o.x)%2+o.y*o.x%3)%2==0}];function B(o,e,r){for(var c=i[r.dataMask],s=o.height,a=function(o){var e=17+4*o.versionNumber,r=t.BitMatrix.createEmpty(e,e);r.setRegion(0,0,9,9,!0),r.setRegion(e-8,0,8,9,!0),r.setRegion(0,e-8,9,8,!0);for(var c=0,s=o.alignmentPatternCenters;c<s.length;c++)for(var a=s[c],n=0,d=o.alignmentPatternCenters;n<d.length;n++){var l=d[n];6===a&&6===l||6===a&&l===e-7||a===e-7&&6===l||r.setRegion(a-2,l-2,5,5,!0)}return r.setRegion(6,9,1,e-17,!0),r.setRegion(9,6,e-17,1,!0),o.versionNumber>6&&(r.setRegion(e-11,0,3,6,!0),r.setRegion(0,e-11,6,3,!0)),r}(e),n=[],l=0,B=0,k=!0,u=s-1;u>0;u-=2){6===u&&u--;for(var C=0;C<s;C++)for(var m=k?s-1-C:C,f=0;f<2;f++){var w=u-f;if(!a.get(w,m)){B++;var P=o.get(w,m);c({y:m,x:w})&&(P=!P),l=d(P,l),8===B&&(n.push(l),B=0,l=0)}}k=!k}return n}function k(o){var e=function(o){var e=o.height,r=Math.floor((e-17)/4);if(r<=6)return a.VERSIONS[r-1];for(var t=0,c=5;c>=0;c--)for(var s=e-9;s>=e-11;s--)t=d(o.get(s,c),t);var l=0;for(s=5;s>=0;s--)for(c=e-9;c>=e-11;c--)l=d(o.get(s,c),l);for(var i,B=1/0,k=0,u=a.VERSIONS;k<u.length;k++){var C=u[k];if(C.infoBits===t||C.infoBits===l)return C;var m=n(t,C.infoBits);m<B&&(i=C,B=m),(m=n(l,C.infoBits))<B&&(i=C,B=m)}return B<=3?i:void 0}(o);if(!e)return null;var r=function(o){for(var e=0,r=0;r<=8;r++)6!==r&&(e=d(o.get(r,8),e));for(var t=7;t>=0;t--)6!==t&&(e=d(o.get(8,t),e));var c=o.height,s=0;for(t=c-1;t>=c-7;t--)s=d(o.get(8,t),s);for(r=c-8;r<c;r++)s=d(o.get(r,8),s);for(var a=1/0,i=null,B=0,k=l;B<k.length;B++){var u=k[B],C=u.bits,m=u.formatInfo;if(C===e||C===s)return m;var f=n(e,C);f<a&&(i=m,a=f),e!==s&&(f=n(s,C))<a&&(i=m,a=f)}return a<=3?i:null}(o);if(!r)return null;var t=function(o,e,r){var t=e.errorCorrectionLevels[r],c=[],s=0;if(t.ecBlocks.forEach((function(o){for(var e=0;e<o.numBlocks;e++)c.push({numDataCodewords:o.dataCodewordsPerBlock,codewords:[]}),s+=o.dataCodewordsPerBlock+t.ecCodewordsPerBlock})),o.length<s)return null;o=o.slice(0,s);for(var a=t.ecBlocks[0].dataCodewordsPerBlock,n=0;n<a;n++)for(var d=0,l=c;d<l.length;d++)l[d].codewords.push(o.shift());if(t.ecBlocks.length>1){var i=t.ecBlocks[0].numBlocks,B=t.ecBlocks[1].numBlocks;for(n=0;n<B;n++)c[i+n].codewords.push(o.shift())}for(;o.length>0;)for(var k=0,u=c;k<u.length;k++)u[k].codewords.push(o.shift());return c}(B(o,e,r),e,r.errorCorrectionLevel);if(!t)return null;for(var i=t.reduce((function(o,e){return o+e.numDataCodewords}),0),k=new Uint8ClampedArray(i),u=0,C=0,m=t;C<m.length;C++){var f=m[C],w=s.decode(f.codewords,f.codewords.length-f.numDataCodewords);if(!w)return null;for(var P=0;P<f.numDataCodewords;P++)k[u++]=w[P]}try{return c.decode(k,e.versionNumber)}catch(o){return null}}e.decode=function(o){if(null==o)return null;var e=k(o);if(e)return e;for(var r=0;r<o.width;r++)for(var t=r+1;t<o.height;t++)o.get(r,t)!==o.get(t,r)&&(o.set(r,t,!o.get(r,t)),o.set(t,r,!o.get(t,r)));return k(o)}},function(o,e,r){"use strict";Object.defineProperty(e,"__esModule",{value:!0});var t,c,s=r(7),a=r(8);function n(o,e){for(var r=[],t="",c=[10,12,14][e],s=o.readBits(c);s>=3;){if((l=o.readBits(10))>=1e3)throw new Error("Invalid numeric value above 999");var a=Math.floor(l/100),n=Math.floor(l/10)%10,d=l%10;r.push(48+a,48+n,48+d),t+=a.toString()+n.toString()+d.toString(),s-=3}if(2===s){if((l=o.readBits(7))>=100)throw new Error("Invalid numeric value above 99");a=Math.floor(l/10),n=l%10;r.push(48+a,48+n),t+=a.toString()+n.toString()}else if(1===s){var l;if((l=o.readBits(4))>=10)throw new Error("Invalid numeric value above 9");r.push(48+l),t+=l.toString()}return{bytes:r,text:t}}!function(o){o.Numeric="numeric",o.Alphanumeric="alphanumeric",o.Byte="byte",o.Kanji="kanji",o.ECI="eci"}(t=e.Mode||(e.Mode={})),function(o){o[o.Terminator=0]="Terminator",o[o.Numeric=1]="Numeric",o[o.Alphanumeric=2]="Alphanumeric",o[o.Byte=4]="Byte",o[o.Kanji=8]="Kanji",o[o.ECI=7]="ECI"}(c||(c={}));var d=["0","1","2","3","4","5","6","7","8","9","A","B","C","D","E","F","G","H","I","J","K","L","M","N","O","P","Q","R","S","T","U","V","W","X","Y","Z"," ","$","%","*","+","-",".","/",":"];function l(o,e){for(var r=[],t="",c=[9,11,13][e],s=o.readBits(c);s>=2;){var a=o.readBits(11),n=Math.floor(a/45),l=a%45;r.push(d[n].charCodeAt(0),d[l].charCodeAt(0)),t+=d[n]+d[l],s-=2}if(1===s){n=o.readBits(6);r.push(d[n].charCodeAt(0)),t+=d[n]}return{bytes:r,text:t}}function i(o,e){for(var r=[],t="",c=[8,16,16][e],s=o.readBits(c),a=0;a<s;a++){var n=o.readBits(8);r.push(n)}try{t+=decodeURIComponent(r.map((function(o){return"%"+("0"+o.toString(16)).substr(-2)})).join(""))}catch(o){}return{bytes:r,text:t}}function B(o,e){for(var r=[],t="",c=[8,10,12][e],s=o.readBits(c),n=0;n<s;n++){var d=o.readBits(13),l=Math.floor(d/192)<<8|d%192;l+=l<7936?33088:49472,r.push(l>>8,255&l),t+=String.fromCharCode(a.shiftJISTable[l])}return{bytes:r,text:t}}e.decode=function(o,e){for(var r,a,d,k,u=new s.BitStream(o),C=e<=9?0:e<=26?1:2,m={text:"",bytes:[],chunks:[],version:e};u.available()>=4;){var f=u.readBits(4);if(f===c.Terminator)return m;if(f===c.ECI)0===u.readBits(1)?m.chunks.push({type:t.ECI,assignmentNumber:u.readBits(7)}):0===u.readBits(1)?m.chunks.push({type:t.ECI,assignmentNumber:u.readBits(14)}):0===u.readBits(1)?m.chunks.push({type:t.ECI,assignmentNumber:u.readBits(21)}):m.chunks.push({type:t.ECI,assignmentNumber:-1});else if(f===c.Numeric){var w=n(u,C);m.text+=w.text,(r=m.bytes).push.apply(r,w.bytes),m.chunks.push({type:t.Numeric,text:w.text})}else if(f===c.Alphanumeric){var P=l(u,C);m.text+=P.text,(a=m.bytes).push.apply(a,P.bytes),m.chunks.push({type:t.Alphanumeric,text:P.text})}else if(f===c.Byte){var v=i(u,C);m.text+=v.text,(d=m.bytes).push.apply(d,v.bytes),m.chunks.push({type:t.Byte,bytes:v.bytes,text:v.text})}else if(f===c.Kanji){var h=B(u,C);m.text+=h.text,(k=m.bytes).push.apply(k,h.bytes),m.chunks.push({type:t.Kanji,bytes:h.bytes,text:h.text})}}if(0===u.available()||0===u.readBits(u.available()))return m}},function(o,e,r){"use strict";Object.defineProperty(e,"__esModule",{value:!0});var t=function(){function o(o){this.byteOffset=0,this.bitOffset=0,this.bytes=o}return o.prototype.readBits=function(o){if(o<1||o>32||o>this.available())throw new Error("Cannot read "+o.toString()+" bits");var e=0;if(this.bitOffset>0){var r=8-this.bitOffset,t=o<r?o:r,c=255>>8-t<<(s=r-t);e=(this.bytes[this.byteOffset]&c)>>s,o-=t,this.bitOffset+=t,8===this.bitOffset&&(this.bitOffset=0,this.byteOffset++)}if(o>0){for(;o>=8;)e=e<<8|255&this.bytes[this.byteOffset],this.byteOffset++,o-=8;if(o>0){var s;c=255>>(s=8-o)<<s;e=e<<o|(this.bytes[this.byteOffset]&c)>>s,this.bitOffset+=o}}return e},o.prototype.available=function(){return 8*(this.bytes.length-this.byteOffset)-this.bitOffset},o}();e.BitStream=t},function(o,e,r){"use strict";Object.defineProperty(e,"__esModule",{value:!0}),e.shiftJISTable={32:32,33:33,34:34,35:35,36:36,37:37,38:38,39:39,40:40,41:41,42:42,43:43,44:44,45:45,46:46,47:47,48:48,49:49,50:50,51:51,52:52,53:53,54:54,55:55,56:56,57:57,58:58,59:59,60:60,61:61,62:62,63:63,64:64,65:65,66:66,67:67,68:68,69:69,70:70,71:71,72:72,73:73,74:74,75:75,76:76,77:77,78:78,79:79,80:80,81:81,82:82,83:83,84:84,85:85,86:86,87:87,88:88,89:89,90:90,91:91,92:165,93:93,94:94,95:95,96:96,97:97,98:98,99:99,100:100,101:101,102:102,103:103,104:104,105:105,106:106,107:107,108:108,109:109,110:110,111:111,112:112,113:113,114:114,115:115,116:116,117:117,118:118,119:119,120:120,121:121,122:122,123:123,124:124,125:125,126:8254,33088:12288,33089:12289,33090:12290,33091:65292,33092:65294,33093:12539,33094:65306,33095:65307,33096:65311,33097:65281,33098:12443,33099:12444,33100:180,33101:65344,33102:168,33103:65342,33104:65507,33105:65343,33106:12541,33107:12542,33108:12445,33109:12446,33110:12291,33111:20189,33112:12293,33113:12294,33114:12295,33115:12540,33116:8213,33117:8208,33118:65295,33119:92,33120:12316,33121:8214,33122:65372,33123:8230,33124:8229,33125:8216,33126:8217,33127:8220,33128:8221,33129:65288,33130:65289,33131:12308,33132:12309,33133:65339,33134:65341,33135:65371,33136:65373,33137:12296,33138:12297,33139:12298,33140:12299,33141:12300,33142:12301,33143:12302,33144:12303,33145:12304,33146:12305,33147:65291,33148:8722,33149:177,33150:215,33152:247,33153:65309,33154:8800,33155:65308,33156:65310,33157:8806,33158:8807,33159:8734,33160:8756,33161:9794,33162:9792,33163:176,33164:8242,33165:8243,33166:8451,33167:65509,33168:65284,33169:162,33170:163,33171:65285,33172:65283,33173:65286,33174:65290,33175:65312,33176:167,33177:9734,33178:9733,33179:9675,33180:9679,33181:9678,33182:9671,33183:9670,33184:9633,33185:9632,33186:9651,33187:9650,33188:9661,33189:9660,33190:8251,33191:12306,33192:8594,33193:8592,33194:8593,33195:8595,33196:12307,33208:8712,33209:8715,33210:8838,33211:8839,33212:8834,33213:8835,33214:8746,33215:8745,33224:8743,33225:8744,33226:172,33227:8658,33228:8660,33229:8704,33230:8707,33242:8736,33243:8869,33244:8978,33245:8706,33246:8711,33247:8801,33248:8786,33249:8810,33250:8811,33251:8730,33252:8765,33253:8733,33254:8757,33255:8747,33256:8748,33264:8491,33265:8240,33266:9839,33267:9837,33268:9834,33269:8224,33270:8225,33271:182,33276:9711,33359:65296,33360:65297,33361:65298,33362:65299,33363:65300,33364:65301,33365:65302,33366:65303,33367:65304,33368:65305,33376:65313,33377:65314,33378:65315,33379:65316,33380:65317,33381:65318,33382:65319,33383:65320,33384:65321,33385:65322,33386:65323,33387:65324,33388:65325,33389:65326,33390:65327,33391:65328,33392:65329,33393:65330,33394:65331,33395:65332,33396:65333,33397:65334,33398:65335,33399:65336,33400:65337,33401:65338,33409:65345,33410:65346,33411:65347,33412:65348,33413:65349,33414:65350,33415:65351,33416:65352,33417:65353,33418:65354,33419:65355,33420:65356,33421:65357,33422:65358,33423:65359,33424:65360,33425:65361,33426:65362,33427:65363,33428:65364,33429:65365,33430:65366,33431:65367,33432:65368,33433:65369,33434:65370,33439:12353,33440:12354,33441:12355,33442:12356,33443:12357,33444:12358,33445:12359,33446:12360,33447:12361,33448:12362,33449:12363,33450:12364,33451:12365,33452:12366,33453:12367,33454:12368,33455:12369,33456:12370,33457:12371,33458:12372,33459:12373,33460:12374,33461:12375,33462:12376,33463:12377,33464:12378,33465:12379,33466:12380,33467:12381,33468:12382,33469:12383,33470:12384,33471:12385,33472:12386,33473:12387,33474:12388,33475:12389,33476:12390,33477:12391,33478:12392,33479:12393,33480:12394,33481:12395,33482:12396,33483:12397,33484:12398,33485:12399,33486:12400,33487:12401,33488:12402,33489:12403,33490:12404,33491:12405,33492:12406,33493:12407,33494:12408,33495:12409,33496:12410,33497:12411,33498:12412,33499:12413,33500:12414,33501:12415,33502:12416,33503:12417,33504:12418,33505:12419,33506:12420,33507:12421,33508:12422,33509:12423,33510:12424,33511:12425,33512:12426,33513:12427,33514:12428,33515:12429,33516:12430,33517:12431,33518:12432,33519:12433,33520:12434,33521:12435,33600:12449,33601:12450,33602:12451,33603:12452,33604:12453,33605:12454,33606:12455,33607:12456,33608:12457,33609:12458,33610:12459,33611:12460,33612:12461,33613:12462,33614:12463,33615:12464,33616:12465,33617:12466,33618:12467,33619:12468,33620:12469,33621:12470,33622:12471,33623:12472,33624:12473,33625:12474,33626:12475,33627:12476,33628:12477,33629:12478,33630:12479,33631:12480,33632:12481,33633:12482,33634:12483,33635:12484,33636:12485,33637:12486,33638:12487,33639:12488,33640:12489,33641:12490,33642:12491,33643:12492,33644:12493,33645:12494,33646:12495,33647:12496,33648:12497,33649:12498,33650:12499,33651:12500,33652:12501,33653:12502,33654:12503,33655:12504,33656:12505,33657:12506,33658:12507,33659:12508,33660:12509,33661:12510,33662:12511,33664:12512,33665:12513,33666:12514,33667:12515,33668:12516,33669:12517,33670:12518,33671:12519,33672:12520,33673:12521,33674:12522,33675:12523,33676:12524,33677:12525,33678:12526,33679:12527,33680:12528,33681:12529,33682:12530,33683:12531,33684:12532,33685:12533,33686:12534,33695:913,33696:914,33697:915,33698:916,33699:917,33700:918,33701:919,33702:920,33703:921,33704:922,33705:923,33706:924,33707:925,33708:926,33709:927,33710:928,33711:929,33712:931,33713:932,33714:933,33715:934,33716:935,33717:936,33718:937,33727:945,33728:946,33729:947,33730:948,33731:949,33732:950,33733:951,33734:952,33735:953,33736:954,33737:955,33738:956,33739:957,33740:958,33741:959,33742:960,33743:961,33744:963,33745:964,33746:965,33747:966,33748:967,33749:968,33750:969,33856:1040,33857:1041,33858:1042,33859:1043,33860:1044,33861:1045,33862:1025,33863:1046,33864:1047,33865:1048,33866:1049,33867:1050,33868:1051,33869:1052,33870:1053,33871:1054,33872:1055,33873:1056,33874:1057,33875:1058,33876:1059,33877:1060,33878:1061,33879:1062,33880:1063,33881:1064,33882:1065,33883:1066,33884:1067,33885:1068,33886:1069,33887:1070,33888:1071,33904:1072,33905:1073,33906:1074,33907:1075,33908:1076,33909:1077,33910:1105,33911:1078,33912:1079,33913:1080,33914:1081,33915:1082,33916:1083,33917:1084,33918:1085,33920:1086,33921:1087,33922:1088,33923:1089,33924:1090,33925:1091,33926:1092,33927:1093,33928:1094,33929:1095,33930:1096,33931:1097,33932:1098,33933:1099,33934:1100,33935:1101,33936:1102,33937:1103,33951:9472,33952:9474,33953:9484,33954:9488,33955:9496,33956:9492,33957:9500,33958:9516,33959:9508,33960:9524,33961:9532,33962:9473,33963:9475,33964:9487,33965:9491,33966:9499,33967:9495,33968:9507,33969:9523,33970:9515,33971:9531,33972:9547,33973:9504,33974:9519,33975:9512,33976:9527,33977:9535,33978:9501,33979:9520,33980:9509,33981:9528,33982:9538,34975:20124,34976:21782,34977:23043,34978:38463,34979:21696,34980:24859,34981:25384,34982:23030,34983:36898,34984:33909,34985:33564,34986:31312,34987:24746,34988:25569,34989:28197,34990:26093,34991:33894,34992:33446,34993:39925,34994:26771,34995:22311,34996:26017,34997:25201,34998:23451,34999:22992,35e3:34427,35001:39156,35002:32098,35003:32190,35004:39822,35005:25110,35006:31903,35007:34999,35008:23433,35009:24245,35010:25353,35011:26263,35012:26696,35013:38343,35014:38797,35015:26447,35016:20197,35017:20234,35018:20301,35019:20381,35020:20553,35021:22258,35022:22839,35023:22996,35024:23041,35025:23561,35026:24799,35027:24847,35028:24944,35029:26131,35030:26885,35031:28858,35032:30031,35033:30064,35034:31227,35035:32173,35036:32239,35037:32963,35038:33806,35039:34915,35040:35586,35041:36949,35042:36986,35043:21307,35044:20117,35045:20133,35046:22495,35047:32946,35048:37057,35049:30959,35050:19968,35051:22769,35052:28322,35053:36920,35054:31282,35055:33576,35056:33419,35057:39983,35058:20801,35059:21360,35060:21693,35061:21729,35062:22240,35063:23035,35064:24341,35065:39154,35066:28139,35067:32996,35068:34093,35136:38498,35137:38512,35138:38560,35139:38907,35140:21515,35141:21491,35142:23431,35143:28879,35144:32701,35145:36802,35146:38632,35147:21359,35148:40284,35149:31418,35150:19985,35151:30867,35152:33276,35153:28198,35154:22040,35155:21764,35156:27421,35157:34074,35158:39995,35159:23013,35160:21417,35161:28006,35162:29916,35163:38287,35164:22082,35165:20113,35166:36939,35167:38642,35168:33615,35169:39180,35170:21473,35171:21942,35172:23344,35173:24433,35174:26144,35175:26355,35176:26628,35177:27704,35178:27891,35179:27945,35180:29787,35181:30408,35182:31310,35183:38964,35184:33521,35185:34907,35186:35424,35187:37613,35188:28082,35189:30123,35190:30410,35191:39365,35192:24742,35193:35585,35194:36234,35195:38322,35196:27022,35197:21421,35198:20870,35200:22290,35201:22576,35202:22852,35203:23476,35204:24310,35205:24616,35206:25513,35207:25588,35208:27839,35209:28436,35210:28814,35211:28948,35212:29017,35213:29141,35214:29503,35215:32257,35216:33398,35217:33489,35218:34199,35219:36960,35220:37467,35221:40219,35222:22633,35223:26044,35224:27738,35225:29989,35226:20985,35227:22830,35228:22885,35229:24448,35230:24540,35231:25276,35232:26106,35233:27178,35234:27431,35235:27572,35236:29579,35237:32705,35238:35158,35239:40236,35240:40206,35241:40644,35242:23713,35243:27798,35244:33659,35245:20740,35246:23627,35247:25014,35248:33222,35249:26742,35250:29281,35251:20057,35252:20474,35253:21368,35254:24681,35255:28201,35256:31311,35257:38899,35258:19979,35259:21270,35260:20206,35261:20309,35262:20285,35263:20385,35264:20339,35265:21152,35266:21487,35267:22025,35268:22799,35269:23233,35270:23478,35271:23521,35272:31185,35273:26247,35274:26524,35275:26550,35276:27468,35277:27827,35278:28779,35279:29634,35280:31117,35281:31166,35282:31292,35283:31623,35284:33457,35285:33499,35286:33540,35287:33655,35288:33775,35289:33747,35290:34662,35291:35506,35292:22057,35293:36008,35294:36838,35295:36942,35296:38686,35297:34442,35298:20420,35299:23784,35300:25105,35301:29273,35302:30011,35303:33253,35304:33469,35305:34558,35306:36032,35307:38597,35308:39187,35309:39381,35310:20171,35311:20250,35312:35299,35313:22238,35314:22602,35315:22730,35316:24315,35317:24555,35318:24618,35319:24724,35320:24674,35321:25040,35322:25106,35323:25296,35324:25913,35392:39745,35393:26214,35394:26800,35395:28023,35396:28784,35397:30028,35398:30342,35399:32117,35400:33445,35401:34809,35402:38283,35403:38542,35404:35997,35405:20977,35406:21182,35407:22806,35408:21683,35409:23475,35410:23830,35411:24936,35412:27010,35413:28079,35414:30861,35415:33995,35416:34903,35417:35442,35418:37799,35419:39608,35420:28012,35421:39336,35422:34521,35423:22435,35424:26623,35425:34510,35426:37390,35427:21123,35428:22151,35429:21508,35430:24275,35431:25313,35432:25785,35433:26684,35434:26680,35435:27579,35436:29554,35437:30906,35438:31339,35439:35226,35440:35282,35441:36203,35442:36611,35443:37101,35444:38307,35445:38548,35446:38761,35447:23398,35448:23731,35449:27005,35450:38989,35451:38990,35452:25499,35453:31520,35454:27179,35456:27263,35457:26806,35458:39949,35459:28511,35460:21106,35461:21917,35462:24688,35463:25324,35464:27963,35465:28167,35466:28369,35467:33883,35468:35088,35469:36676,35470:19988,35471:39993,35472:21494,35473:26907,35474:27194,35475:38788,35476:26666,35477:20828,35478:31427,35479:33970,35480:37340,35481:37772,35482:22107,35483:40232,35484:26658,35485:33541,35486:33841,35487:31909,35488:21e3,35489:33477,35490:29926,35491:20094,35492:20355,35493:20896,35494:23506,35495:21002,35496:21208,35497:21223,35498:24059,35499:21914,35500:22570,35501:23014,35502:23436,35503:23448,35504:23515,35505:24178,35506:24185,35507:24739,35508:24863,35509:24931,35510:25022,35511:25563,35512:25954,35513:26577,35514:26707,35515:26874,35516:27454,35517:27475,35518:27735,35519:28450,35520:28567,35521:28485,35522:29872,35523:29976,35524:30435,35525:30475,35526:31487,35527:31649,35528:31777,35529:32233,35530:32566,35531:32752,35532:32925,35533:33382,35534:33694,35535:35251,35536:35532,35537:36011,35538:36996,35539:37969,35540:38291,35541:38289,35542:38306,35543:38501,35544:38867,35545:39208,35546:33304,35547:20024,35548:21547,35549:23736,35550:24012,35551:29609,35552:30284,35553:30524,35554:23721,35555:32747,35556:36107,35557:38593,35558:38929,35559:38996,35560:39e3,35561:20225,35562:20238,35563:21361,35564:21916,35565:22120,35566:22522,35567:22855,35568:23305,35569:23492,35570:23696,35571:24076,35572:24190,35573:24524,35574:25582,35575:26426,35576:26071,35577:26082,35578:26399,35579:26827,35580:26820,35648:27231,35649:24112,35650:27589,35651:27671,35652:27773,35653:30079,35654:31048,35655:23395,35656:31232,35657:32e3,35658:24509,35659:35215,35660:35352,35661:36020,35662:36215,35663:36556,35664:36637,35665:39138,35666:39438,35667:39740,35668:20096,35669:20605,35670:20736,35671:22931,35672:23452,35673:25135,35674:25216,35675:25836,35676:27450,35677:29344,35678:30097,35679:31047,35680:32681,35681:34811,35682:35516,35683:35696,35684:25516,35685:33738,35686:38816,35687:21513,35688:21507,35689:21931,35690:26708,35691:27224,35692:35440,35693:30759,35694:26485,35695:40653,35696:21364,35697:23458,35698:33050,35699:34384,35700:36870,35701:19992,35702:20037,35703:20167,35704:20241,35705:21450,35706:21560,35707:23470,35708:24339,35709:24613,35710:25937,35712:26429,35713:27714,35714:27762,35715:27875,35716:28792,35717:29699,35718:31350,35719:31406,35720:31496,35721:32026,35722:31998,35723:32102,35724:26087,35725:29275,35726:21435,35727:23621,35728:24040,35729:25298,35730:25312,35731:25369,35732:28192,35733:34394,35734:35377,35735:36317,35736:37624,35737:28417,35738:31142,35739:39770,35740:20136,35741:20139,35742:20140,35743:20379,35744:20384,35745:20689,35746:20807,35747:31478,35748:20849,35749:20982,35750:21332,35751:21281,35752:21375,35753:21483,35754:21932,35755:22659,35756:23777,35757:24375,35758:24394,35759:24623,35760:24656,35761:24685,35762:25375,35763:25945,35764:27211,35765:27841,35766:29378,35767:29421,35768:30703,35769:33016,35770:33029,35771:33288,35772:34126,35773:37111,35774:37857,35775:38911,35776:39255,35777:39514,35778:20208,35779:20957,35780:23597,35781:26241,35782:26989,35783:23616,35784:26354,35785:26997,35786:29577,35787:26704,35788:31873,35789:20677,35790:21220,35791:22343,35792:24062,35793:37670,35794:26020,35795:27427,35796:27453,35797:29748,35798:31105,35799:31165,35800:31563,35801:32202,35802:33465,35803:33740,35804:34943,35805:35167,35806:35641,35807:36817,35808:37329,35809:21535,35810:37504,35811:20061,35812:20534,35813:21477,35814:21306,35815:29399,35816:29590,35817:30697,35818:33510,35819:36527,35820:39366,35821:39368,35822:39378,35823:20855,35824:24858,35825:34398,35826:21936,35827:31354,35828:20598,35829:23507,35830:36935,35831:38533,35832:20018,35833:27355,35834:37351,35835:23633,35836:23624,35904:25496,35905:31391,35906:27795,35907:38772,35908:36705,35909:31402,35910:29066,35911:38536,35912:31874,35913:26647,35914:32368,35915:26705,35916:37740,35917:21234,35918:21531,35919:34219,35920:35347,35921:32676,35922:36557,35923:37089,35924:21350,35925:34952,35926:31041,35927:20418,35928:20670,35929:21009,35930:20804,35931:21843,35932:22317,35933:29674,35934:22411,35935:22865,35936:24418,35937:24452,35938:24693,35939:24950,35940:24935,35941:25001,35942:25522,35943:25658,35944:25964,35945:26223,35946:26690,35947:28179,35948:30054,35949:31293,35950:31995,35951:32076,35952:32153,35953:32331,35954:32619,35955:33550,35956:33610,35957:34509,35958:35336,35959:35427,35960:35686,35961:36605,35962:38938,35963:40335,35964:33464,35965:36814,35966:39912,35968:21127,35969:25119,35970:25731,35971:28608,35972:38553,35973:26689,35974:20625,35975:27424,35976:27770,35977:28500,35978:31348,35979:32080,35980:34880,35981:35363,35982:26376,35983:20214,35984:20537,35985:20518,35986:20581,35987:20860,35988:21048,35989:21091,35990:21927,35991:22287,35992:22533,35993:23244,35994:24314,35995:25010,35996:25080,35997:25331,35998:25458,35999:26908,36e3:27177,36001:29309,36002:29356,36003:29486,36004:30740,36005:30831,36006:32121,36007:30476,36008:32937,36009:35211,36010:35609,36011:36066,36012:36562,36013:36963,36014:37749,36015:38522,36016:38997,36017:39443,36018:40568,36019:20803,36020:21407,36021:21427,36022:24187,36023:24358,36024:28187,36025:28304,36026:29572,36027:29694,36028:32067,36029:33335,36030:35328,36031:35578,36032:38480,36033:20046,36034:20491,36035:21476,36036:21628,36037:22266,36038:22993,36039:23396,36040:24049,36041:24235,36042:24359,36043:25144,36044:25925,36045:26543,36046:28246,36047:29392,36048:31946,36049:34996,36050:32929,36051:32993,36052:33776,36053:34382,36054:35463,36055:36328,36056:37431,36057:38599,36058:39015,36059:40723,36060:20116,36061:20114,36062:20237,36063:21320,36064:21577,36065:21566,36066:23087,36067:24460,36068:24481,36069:24735,36070:26791,36071:27278,36072:29786,36073:30849,36074:35486,36075:35492,36076:35703,36077:37264,36078:20062,36079:39881,36080:20132,36081:20348,36082:20399,36083:20505,36084:20502,36085:20809,36086:20844,36087:21151,36088:21177,36089:21246,36090:21402,36091:21475,36092:21521,36160:21518,36161:21897,36162:22353,36163:22434,36164:22909,36165:23380,36166:23389,36167:23439,36168:24037,36169:24039,36170:24055,36171:24184,36172:24195,36173:24218,36174:24247,36175:24344,36176:24658,36177:24908,36178:25239,36179:25304,36180:25511,36181:25915,36182:26114,36183:26179,36184:26356,36185:26477,36186:26657,36187:26775,36188:27083,36189:27743,36190:27946,36191:28009,36192:28207,36193:28317,36194:30002,36195:30343,36196:30828,36197:31295,36198:31968,36199:32005,36200:32024,36201:32094,36202:32177,36203:32789,36204:32771,36205:32943,36206:32945,36207:33108,36208:33167,36209:33322,36210:33618,36211:34892,36212:34913,36213:35611,36214:36002,36215:36092,36216:37066,36217:37237,36218:37489,36219:30783,36220:37628,36221:38308,36222:38477,36224:38917,36225:39321,36226:39640,36227:40251,36228:21083,36229:21163,36230:21495,36231:21512,36232:22741,36233:25335,36234:28640,36235:35946,36236:36703,36237:40633,36238:20811,36239:21051,36240:21578,36241:22269,36242:31296,36243:37239,36244:40288,36245:40658,36246:29508,36247:28425,36248:33136,36249:29969,36250:24573,36251:24794,36252:39592,36253:29403,36254:36796,36255:27492,36256:38915,36257:20170,36258:22256,36259:22372,36260:22718,36261:23130,36262:24680,36263:25031,36264:26127,36265:26118,36266:26681,36267:26801,36268:28151,36269:30165,36270:32058,36271:33390,36272:39746,36273:20123,36274:20304,36275:21449,36276:21766,36277:23919,36278:24038,36279:24046,36280:26619,36281:27801,36282:29811,36283:30722,36284:35408,36285:37782,36286:35039,36287:22352,36288:24231,36289:25387,36290:20661,36291:20652,36292:20877,36293:26368,36294:21705,36295:22622,36296:22971,36297:23472,36298:24425,36299:25165,36300:25505,36301:26685,36302:27507,36303:28168,36304:28797,36305:37319,36306:29312,36307:30741,36308:30758,36309:31085,36310:25998,36311:32048,36312:33756,36313:35009,36314:36617,36315:38555,36316:21092,36317:22312,36318:26448,36319:32618,36320:36001,36321:20916,36322:22338,36323:38442,36324:22586,36325:27018,36326:32948,36327:21682,36328:23822,36329:22524,36330:30869,36331:40442,36332:20316,36333:21066,36334:21643,36335:25662,36336:26152,36337:26388,36338:26613,36339:31364,36340:31574,36341:32034,36342:37679,36343:26716,36344:39853,36345:31545,36346:21273,36347:20874,36348:21047,36416:23519,36417:25334,36418:25774,36419:25830,36420:26413,36421:27578,36422:34217,36423:38609,36424:30352,36425:39894,36426:25420,36427:37638,36428:39851,36429:30399,36430:26194,36431:19977,36432:20632,36433:21442,36434:23665,36435:24808,36436:25746,36437:25955,36438:26719,36439:29158,36440:29642,36441:29987,36442:31639,36443:32386,36444:34453,36445:35715,36446:36059,36447:37240,36448:39184,36449:26028,36450:26283,36451:27531,36452:20181,36453:20180,36454:20282,36455:20351,36456:21050,36457:21496,36458:21490,36459:21987,36460:22235,36461:22763,36462:22987,36463:22985,36464:23039,36465:23376,36466:23629,36467:24066,36468:24107,36469:24535,36470:24605,36471:25351,36472:25903,36473:23388,36474:26031,36475:26045,36476:26088,36477:26525,36478:27490,36480:27515,36481:27663,36482:29509,36483:31049,36484:31169,36485:31992,36486:32025,36487:32043,36488:32930,36489:33026,36490:33267,36491:35222,36492:35422,36493:35433,36494:35430,36495:35468,36496:35566,36497:36039,36498:36060,36499:38604,36500:39164,36501:27503,36502:20107,36503:20284,36504:20365,36505:20816,36506:23383,36507:23546,36508:24904,36509:25345,36510:26178,36511:27425,36512:28363,36513:27835,36514:29246,36515:29885,36516:30164,36517:30913,36518:31034,36519:32780,36520:32819,36521:33258,36522:33940,36523:36766,36524:27728,36525:40575,36526:24335,36527:35672,36528:40235,36529:31482,36530:36600,36531:23437,36532:38635,36533:19971,36534:21489,36535:22519,36536:22833,36537:23241,36538:23460,36539:24713,36540:28287,36541:28422,36542:30142,36543:36074,36544:23455,36545:34048,36546:31712,36547:20594,36548:26612,36549:33437,36550:23649,36551:34122,36552:32286,36553:33294,36554:20889,36555:23556,36556:25448,36557:36198,36558:26012,36559:29038,36560:31038,36561:32023,36562:32773,36563:35613,36564:36554,36565:36974,36566:34503,36567:37034,36568:20511,36569:21242,36570:23610,36571:26451,36572:28796,36573:29237,36574:37196,36575:37320,36576:37675,36577:33509,36578:23490,36579:24369,36580:24825,36581:20027,36582:21462,36583:23432,36584:25163,36585:26417,36586:27530,36587:29417,36588:29664,36589:31278,36590:33131,36591:36259,36592:37202,36593:39318,36594:20754,36595:21463,36596:21610,36597:23551,36598:25480,36599:27193,36600:32172,36601:38656,36602:22234,36603:21454,36604:21608,36672:23447,36673:23601,36674:24030,36675:20462,36676:24833,36677:25342,36678:27954,36679:31168,36680:31179,36681:32066,36682:32333,36683:32722,36684:33261,36685:33311,36686:33936,36687:34886,36688:35186,36689:35728,36690:36468,36691:36655,36692:36913,36693:37195,36694:37228,36695:38598,36696:37276,36697:20160,36698:20303,36699:20805,36700:21313,36701:24467,36702:25102,36703:26580,36704:27713,36705:28171,36706:29539,36707:32294,36708:37325,36709:37507,36710:21460,36711:22809,36712:23487,36713:28113,36714:31069,36715:32302,36716:31899,36717:22654,36718:29087,36719:20986,36720:34899,36721:36848,36722:20426,36723:23803,36724:26149,36725:30636,36726:31459,36727:33308,36728:39423,36729:20934,36730:24490,36731:26092,36732:26991,36733:27529,36734:28147,36736:28310,36737:28516,36738:30462,36739:32020,36740:24033,36741:36981,36742:37255,36743:38918,36744:20966,36745:21021,36746:25152,36747:26257,36748:26329,36749:28186,36750:24246,36751:32210,36752:32626,36753:26360,36754:34223,36755:34295,36756:35576,36757:21161,36758:21465,36759:22899,36760:24207,36761:24464,36762:24661,36763:37604,36764:38500,36765:20663,36766:20767,36767:21213,36768:21280,36769:21319,36770:21484,36771:21736,36772:21830,36773:21809,36774:22039,36775:22888,36776:22974,36777:23100,36778:23477,36779:23558,36780:23567,36781:23569,36782:23578,36783:24196,36784:24202,36785:24288,36786:24432,36787:25215,36788:25220,36789:25307,36790:25484,36791:25463,36792:26119,36793:26124,36794:26157,36795:26230,36796:26494,36797:26786,36798:27167,36799:27189,36800:27836,36801:28040,36802:28169,36803:28248,36804:28988,36805:28966,36806:29031,36807:30151,36808:30465,36809:30813,36810:30977,36811:31077,36812:31216,36813:31456,36814:31505,36815:31911,36816:32057,36817:32918,36818:33750,36819:33931,36820:34121,36821:34909,36822:35059,36823:35359,36824:35388,36825:35412,36826:35443,36827:35937,36828:36062,36829:37284,36830:37478,36831:37758,36832:37912,36833:38556,36834:38808,36835:19978,36836:19976,36837:19998,36838:20055,36839:20887,36840:21104,36841:22478,36842:22580,36843:22732,36844:23330,36845:24120,36846:24773,36847:25854,36848:26465,36849:26454,36850:27972,36851:29366,36852:30067,36853:31331,36854:33976,36855:35698,36856:37304,36857:37664,36858:22065,36859:22516,36860:39166,36928:25325,36929:26893,36930:27542,36931:29165,36932:32340,36933:32887,36934:33394,36935:35302,36936:39135,36937:34645,36938:36785,36939:23611,36940:20280,36941:20449,36942:20405,36943:21767,36944:23072,36945:23517,36946:23529,36947:24515,36948:24910,36949:25391,36950:26032,36951:26187,36952:26862,36953:27035,36954:28024,36955:28145,36956:30003,36957:30137,36958:30495,36959:31070,36960:31206,36961:32051,36962:33251,36963:33455,36964:34218,36965:35242,36966:35386,36967:36523,36968:36763,36969:36914,36970:37341,36971:38663,36972:20154,36973:20161,36974:20995,36975:22645,36976:22764,36977:23563,36978:29978,36979:23613,36980:33102,36981:35338,36982:36805,36983:38499,36984:38765,36985:31525,36986:35535,36987:38920,36988:37218,36989:22259,36990:21416,36992:36887,36993:21561,36994:22402,36995:24101,36996:25512,36997:27700,36998:28810,36999:30561,37e3:31883,37001:32736,37002:34928,37003:36930,37004:37204,37005:37648,37006:37656,37007:38543,37008:29790,37009:39620,37010:23815,37011:23913,37012:25968,37013:26530,37014:36264,37015:38619,37016:25454,37017:26441,37018:26905,37019:33733,37020:38935,37021:38592,37022:35070,37023:28548,37024:25722,37025:23544,37026:19990,37027:28716,37028:30045,37029:26159,37030:20932,37031:21046,37032:21218,37033:22995,37034:24449,37035:24615,37036:25104,37037:25919,37038:25972,37039:26143,37040:26228,37041:26866,37042:26646,37043:27491,37044:28165,37045:29298,37046:29983,37047:30427,37048:31934,37049:32854,37050:22768,37051:35069,37052:35199,37053:35488,37054:35475,37055:35531,37056:36893,37057:37266,37058:38738,37059:38745,37060:25993,37061:31246,37062:33030,37063:38587,37064:24109,37065:24796,37066:25114,37067:26021,37068:26132,37069:26512,37070:30707,37071:31309,37072:31821,37073:32318,37074:33034,37075:36012,37076:36196,37077:36321,37078:36447,37079:30889,37080:20999,37081:25305,37082:25509,37083:25666,37084:25240,37085:35373,37086:31363,37087:31680,37088:35500,37089:38634,37090:32118,37091:33292,37092:34633,37093:20185,37094:20808,37095:21315,37096:21344,37097:23459,37098:23554,37099:23574,37100:24029,37101:25126,37102:25159,37103:25776,37104:26643,37105:26676,37106:27849,37107:27973,37108:27927,37109:26579,37110:28508,37111:29006,37112:29053,37113:26059,37114:31359,37115:31661,37116:32218,37184:32330,37185:32680,37186:33146,37187:33307,37188:33337,37189:34214,37190:35438,37191:36046,37192:36341,37193:36984,37194:36983,37195:37549,37196:37521,37197:38275,37198:39854,37199:21069,37200:21892,37201:28472,37202:28982,37203:20840,37204:31109,37205:32341,37206:33203,37207:31950,37208:22092,37209:22609,37210:23720,37211:25514,37212:26366,37213:26365,37214:26970,37215:29401,37216:30095,37217:30094,37218:30990,37219:31062,37220:31199,37221:31895,37222:32032,37223:32068,37224:34311,37225:35380,37226:38459,37227:36961,37228:40736,37229:20711,37230:21109,37231:21452,37232:21474,37233:20489,37234:21930,37235:22766,37236:22863,37237:29245,37238:23435,37239:23652,37240:21277,37241:24803,37242:24819,37243:25436,37244:25475,37245:25407,37246:25531,37248:25805,37249:26089,37250:26361,37251:24035,37252:27085,37253:27133,37254:28437,37255:29157,37256:20105,37257:30185,37258:30456,37259:31379,37260:31967,37261:32207,37262:32156,37263:32865,37264:33609,37265:33624,37266:33900,37267:33980,37268:34299,37269:35013,37270:36208,37271:36865,37272:36973,37273:37783,37274:38684,37275:39442,37276:20687,37277:22679,37278:24974,37279:33235,37280:34101,37281:36104,37282:36896,37283:20419,37284:20596,37285:21063,37286:21363,37287:24687,37288:25417,37289:26463,37290:28204,37291:36275,37292:36895,37293:20439,37294:23646,37295:36042,37296:26063,37297:32154,37298:21330,37299:34966,37300:20854,37301:25539,37302:23384,37303:23403,37304:23562,37305:25613,37306:26449,37307:36956,37308:20182,37309:22810,37310:22826,37311:27760,37312:35409,37313:21822,37314:22549,37315:22949,37316:24816,37317:25171,37318:26561,37319:33333,37320:26965,37321:38464,37322:39364,37323:39464,37324:20307,37325:22534,37326:23550,37327:32784,37328:23729,37329:24111,37330:24453,37331:24608,37332:24907,37333:25140,37334:26367,37335:27888,37336:28382,37337:32974,37338:33151,37339:33492,37340:34955,37341:36024,37342:36864,37343:36910,37344:38538,37345:40667,37346:39899,37347:20195,37348:21488,37349:22823,37350:31532,37351:37261,37352:38988,37353:40441,37354:28381,37355:28711,37356:21331,37357:21828,37358:23429,37359:25176,37360:25246,37361:25299,37362:27810,37363:28655,37364:29730,37365:35351,37366:37944,37367:28609,37368:35582,37369:33592,37370:20967,37371:34552,37372:21482,37440:21481,37441:20294,37442:36948,37443:36784,37444:22890,37445:33073,37446:24061,37447:31466,37448:36799,37449:26842,37450:35895,37451:29432,37452:40008,37453:27197,37454:35504,37455:20025,37456:21336,37457:22022,37458:22374,37459:25285,37460:25506,37461:26086,37462:27470,37463:28129,37464:28251,37465:28845,37466:30701,37467:31471,37468:31658,37469:32187,37470:32829,37471:32966,37472:34507,37473:35477,37474:37723,37475:22243,37476:22727,37477:24382,37478:26029,37479:26262,37480:27264,37481:27573,37482:30007,37483:35527,37484:20516,37485:30693,37486:22320,37487:24347,37488:24677,37489:26234,37490:27744,37491:30196,37492:31258,37493:32622,37494:33268,37495:34584,37496:36933,37497:39347,37498:31689,37499:30044,37500:31481,37501:31569,37502:33988,37504:36880,37505:31209,37506:31378,37507:33590,37508:23265,37509:30528,37510:20013,37511:20210,37512:23449,37513:24544,37514:25277,37515:26172,37516:26609,37517:27880,37518:34411,37519:34935,37520:35387,37521:37198,37522:37619,37523:39376,37524:27159,37525:28710,37526:29482,37527:33511,37528:33879,37529:36015,37530:19969,37531:20806,37532:20939,37533:21899,37534:23541,37535:24086,37536:24115,37537:24193,37538:24340,37539:24373,37540:24427,37541:24500,37542:25074,37543:25361,37544:26274,37545:26397,37546:28526,37547:29266,37548:30010,37549:30522,37550:32884,37551:33081,37552:33144,37553:34678,37554:35519,37555:35548,37556:36229,37557:36339,37558:37530,37559:38263,37560:38914,37561:40165,37562:21189,37563:25431,37564:30452,37565:26389,37566:27784,37567:29645,37568:36035,37569:37806,37570:38515,37571:27941,37572:22684,37573:26894,37574:27084,37575:36861,37576:37786,37577:30171,37578:36890,37579:22618,37580:26626,37581:25524,37582:27131,37583:20291,37584:28460,37585:26584,37586:36795,37587:34086,37588:32180,37589:37716,37590:26943,37591:28528,37592:22378,37593:22775,37594:23340,37595:32044,37596:29226,37597:21514,37598:37347,37599:40372,37600:20141,37601:20302,37602:20572,37603:20597,37604:21059,37605:35998,37606:21576,37607:22564,37608:23450,37609:24093,37610:24213,37611:24237,37612:24311,37613:24351,37614:24716,37615:25269,37616:25402,37617:25552,37618:26799,37619:27712,37620:30855,37621:31118,37622:31243,37623:32224,37624:33351,37625:35330,37626:35558,37627:36420,37628:36883,37696:37048,37697:37165,37698:37336,37699:40718,37700:27877,37701:25688,37702:25826,37703:25973,37704:28404,37705:30340,37706:31515,37707:36969,37708:37841,37709:28346,37710:21746,37711:24505,37712:25764,37713:36685,37714:36845,37715:37444,37716:20856,37717:22635,37718:22825,37719:23637,37720:24215,37721:28155,37722:32399,37723:29980,37724:36028,37725:36578,37726:39003,37727:28857,37728:20253,37729:27583,37730:28593,37731:3e4,37732:38651,37733:20814,37734:21520,37735:22581,37736:22615,37737:22956,37738:23648,37739:24466,37740:26007,37741:26460,37742:28193,37743:30331,37744:33759,37745:36077,37746:36884,37747:37117,37748:37709,37749:30757,37750:30778,37751:21162,37752:24230,37753:22303,37754:22900,37755:24594,37756:20498,37757:20826,37758:20908,37760:20941,37761:20992,37762:21776,37763:22612,37764:22616,37765:22871,37766:23445,37767:23798,37768:23947,37769:24764,37770:25237,37771:25645,37772:26481,37773:26691,37774:26812,37775:26847,37776:30423,37777:28120,37778:28271,37779:28059,37780:28783,37781:29128,37782:24403,37783:30168,37784:31095,37785:31561,37786:31572,37787:31570,37788:31958,37789:32113,37790:21040,37791:33891,37792:34153,37793:34276,37794:35342,37795:35588,37796:35910,37797:36367,37798:36867,37799:36879,37800:37913,37801:38518,37802:38957,37803:39472,37804:38360,37805:20685,37806:21205,37807:21516,37808:22530,37809:23566,37810:24999,37811:25758,37812:27934,37813:30643,37814:31461,37815:33012,37816:33796,37817:36947,37818:37509,37819:23776,37820:40199,37821:21311,37822:24471,37823:24499,37824:28060,37825:29305,37826:30563,37827:31167,37828:31716,37829:27602,37830:29420,37831:35501,37832:26627,37833:27233,37834:20984,37835:31361,37836:26932,37837:23626,37838:40182,37839:33515,37840:23493,37841:37193,37842:28702,37843:22136,37844:23663,37845:24775,37846:25958,37847:27788,37848:35930,37849:36929,37850:38931,37851:21585,37852:26311,37853:37389,37854:22856,37855:37027,37856:20869,37857:20045,37858:20970,37859:34201,37860:35598,37861:28760,37862:25466,37863:37707,37864:26978,37865:39348,37866:32260,37867:30071,37868:21335,37869:26976,37870:36575,37871:38627,37872:27741,37873:20108,37874:23612,37875:24336,37876:36841,37877:21250,37878:36049,37879:32905,37880:34425,37881:24319,37882:26085,37883:20083,37884:20837,37952:22914,37953:23615,37954:38894,37955:20219,37956:22922,37957:24525,37958:35469,37959:28641,37960:31152,37961:31074,37962:23527,37963:33905,37964:29483,37965:29105,37966:24180,37967:24565,37968:25467,37969:25754,37970:29123,37971:31896,37972:20035,37973:24316,37974:20043,37975:22492,37976:22178,37977:24745,37978:28611,37979:32013,37980:33021,37981:33075,37982:33215,37983:36786,37984:35223,37985:34468,37986:24052,37987:25226,37988:25773,37989:35207,37990:26487,37991:27874,37992:27966,37993:29750,37994:30772,37995:23110,37996:32629,37997:33453,37998:39340,37999:20467,38e3:24259,38001:25309,38002:25490,38003:25943,38004:26479,38005:30403,38006:29260,38007:32972,38008:32954,38009:36649,38010:37197,38011:20493,38012:22521,38013:23186,38014:26757,38016:26995,38017:29028,38018:29437,38019:36023,38020:22770,38021:36064,38022:38506,38023:36889,38024:34687,38025:31204,38026:30695,38027:33833,38028:20271,38029:21093,38030:21338,38031:25293,38032:26575,38033:27850,38034:30333,38035:31636,38036:31893,38037:33334,38038:34180,38039:36843,38040:26333,38041:28448,38042:29190,38043:32283,38044:33707,38045:39361,38046:40614,38047:20989,38048:31665,38049:30834,38050:31672,38051:32903,38052:31560,38053:27368,38054:24161,38055:32908,38056:30033,38057:30048,38058:20843,38059:37474,38060:28300,38061:30330,38062:37271,38063:39658,38064:20240,38065:32624,38066:25244,38067:31567,38068:38309,38069:40169,38070:22138,38071:22617,38072:34532,38073:38588,38074:20276,38075:21028,38076:21322,38077:21453,38078:21467,38079:24070,38080:25644,38081:26001,38082:26495,38083:27710,38084:27726,38085:29256,38086:29359,38087:29677,38088:30036,38089:32321,38090:33324,38091:34281,38092:36009,38093:31684,38094:37318,38095:29033,38096:38930,38097:39151,38098:25405,38099:26217,38100:30058,38101:30436,38102:30928,38103:34115,38104:34542,38105:21290,38106:21329,38107:21542,38108:22915,38109:24199,38110:24444,38111:24754,38112:25161,38113:25209,38114:25259,38115:26e3,38116:27604,38117:27852,38118:30130,38119:30382,38120:30865,38121:31192,38122:32203,38123:32631,38124:32933,38125:34987,38126:35513,38127:36027,38128:36991,38129:38750,38130:39131,38131:27147,38132:31800,38133:20633,38134:23614,38135:24494,38136:26503,38137:27608,38138:29749,38139:30473,38140:32654,38208:40763,38209:26570,38210:31255,38211:21305,38212:30091,38213:39661,38214:24422,38215:33181,38216:33777,38217:32920,38218:24380,38219:24517,38220:30050,38221:31558,38222:36924,38223:26727,38224:23019,38225:23195,38226:32016,38227:30334,38228:35628,38229:20469,38230:24426,38231:27161,38232:27703,38233:28418,38234:29922,38235:31080,38236:34920,38237:35413,38238:35961,38239:24287,38240:25551,38241:30149,38242:31186,38243:33495,38244:37672,38245:37618,38246:33948,38247:34541,38248:39981,38249:21697,38250:24428,38251:25996,38252:27996,38253:28693,38254:36007,38255:36051,38256:38971,38257:25935,38258:29942,38259:19981,38260:20184,38261:22496,38262:22827,38263:23142,38264:23500,38265:20904,38266:24067,38267:24220,38268:24598,38269:25206,38270:25975,38272:26023,38273:26222,38274:28014,38275:29238,38276:31526,38277:33104,38278:33178,38279:33433,38280:35676,38281:36e3,38282:36070,38283:36212,38284:38428,38285:38468,38286:20398,38287:25771,38288:27494,38289:33310,38290:33889,38291:34154,38292:37096,38293:23553,38294:26963,38295:39080,38296:33914,38297:34135,38298:20239,38299:21103,38300:24489,38301:24133,38302:26381,38303:31119,38304:33145,38305:35079,38306:35206,38307:28149,38308:24343,38309:25173,38310:27832,38311:20175,38312:29289,38313:39826,38314:20998,38315:21563,38316:22132,38317:22707,38318:24996,38319:25198,38320:28954,38321:22894,38322:31881,38323:31966,38324:32027,38325:38640,38326:25991,38327:32862,38328:19993,38329:20341,38330:20853,38331:22592,38332:24163,38333:24179,38334:24330,38335:26564,38336:20006,38337:34109,38338:38281,38339:38491,38340:31859,38341:38913,38342:20731,38343:22721,38344:30294,38345:30887,38346:21029,38347:30629,38348:34065,38349:31622,38350:20559,38351:22793,38352:29255,38353:31687,38354:32232,38355:36794,38356:36820,38357:36941,38358:20415,38359:21193,38360:23081,38361:24321,38362:38829,38363:20445,38364:33303,38365:37610,38366:22275,38367:25429,38368:27497,38369:29995,38370:35036,38371:36628,38372:31298,38373:21215,38374:22675,38375:24917,38376:25098,38377:26286,38378:27597,38379:31807,38380:33769,38381:20515,38382:20472,38383:21253,38384:21574,38385:22577,38386:22857,38387:23453,38388:23792,38389:23791,38390:23849,38391:24214,38392:25265,38393:25447,38394:25918,38395:26041,38396:26379,38464:27861,38465:27873,38466:28921,38467:30770,38468:32299,38469:32990,38470:33459,38471:33804,38472:34028,38473:34562,38474:35090,38475:35370,38476:35914,38477:37030,38478:37586,38479:39165,38480:40179,38481:40300,38482:20047,38483:20129,38484:20621,38485:21078,38486:22346,38487:22952,38488:24125,38489:24536,38490:24537,38491:25151,38492:26292,38493:26395,38494:26576,38495:26834,38496:20882,38497:32033,38498:32938,38499:33192,38500:35584,38501:35980,38502:36031,38503:37502,38504:38450,38505:21536,38506:38956,38507:21271,38508:20693,38509:21340,38510:22696,38511:25778,38512:26420,38513:29287,38514:30566,38515:31302,38516:37350,38517:21187,38518:27809,38519:27526,38520:22528,38521:24140,38522:22868,38523:26412,38524:32763,38525:20961,38526:30406,38528:25705,38529:30952,38530:39764,38531:40635,38532:22475,38533:22969,38534:26151,38535:26522,38536:27598,38537:21737,38538:27097,38539:24149,38540:33180,38541:26517,38542:39850,38543:26622,38544:40018,38545:26717,38546:20134,38547:20451,38548:21448,38549:25273,38550:26411,38551:27819,38552:36804,38553:20397,38554:32365,38555:40639,38556:19975,38557:24930,38558:28288,38559:28459,38560:34067,38561:21619,38562:26410,38563:39749,38564:24051,38565:31637,38566:23724,38567:23494,38568:34588,38569:28234,38570:34001,38571:31252,38572:33032,38573:22937,38574:31885,38575:27665,38576:30496,38577:21209,38578:22818,38579:28961,38580:29279,38581:30683,38582:38695,38583:40289,38584:26891,38585:23167,38586:23064,38587:20901,38588:21517,38589:21629,38590:26126,38591:30431,38592:36855,38593:37528,38594:40180,38595:23018,38596:29277,38597:28357,38598:20813,38599:26825,38600:32191,38601:32236,38602:38754,38603:40634,38604:25720,38605:27169,38606:33538,38607:22916,38608:23391,38609:27611,38610:29467,38611:30450,38612:32178,38613:32791,38614:33945,38615:20786,38616:26408,38617:40665,38618:30446,38619:26466,38620:21247,38621:39173,38622:23588,38623:25147,38624:31870,38625:36016,38626:21839,38627:24758,38628:32011,38629:38272,38630:21249,38631:20063,38632:20918,38633:22812,38634:29242,38635:32822,38636:37326,38637:24357,38638:30690,38639:21380,38640:24441,38641:32004,38642:34220,38643:35379,38644:36493,38645:38742,38646:26611,38647:34222,38648:37971,38649:24841,38650:24840,38651:27833,38652:30290,38720:35565,38721:36664,38722:21807,38723:20305,38724:20778,38725:21191,38726:21451,38727:23461,38728:24189,38729:24736,38730:24962,38731:25558,38732:26377,38733:26586,38734:28263,38735:28044,38736:29494,38737:29495,38738:30001,38739:31056,38740:35029,38741:35480,38742:36938,38743:37009,38744:37109,38745:38596,38746:34701,38747:22805,38748:20104,38749:20313,38750:19982,38751:35465,38752:36671,38753:38928,38754:20653,38755:24188,38756:22934,38757:23481,38758:24248,38759:25562,38760:25594,38761:25793,38762:26332,38763:26954,38764:27096,38765:27915,38766:28342,38767:29076,38768:29992,38769:31407,38770:32650,38771:32768,38772:33865,38773:33993,38774:35201,38775:35617,38776:36362,38777:36965,38778:38525,38779:39178,38780:24958,38781:25233,38782:27442,38784:27779,38785:28020,38786:32716,38787:32764,38788:28096,38789:32645,38790:34746,38791:35064,38792:26469,38793:33713,38794:38972,38795:38647,38796:27931,38797:32097,38798:33853,38799:37226,38800:20081,38801:21365,38802:23888,38803:27396,38804:28651,38805:34253,38806:34349,38807:35239,38808:21033,38809:21519,38810:23653,38811:26446,38812:26792,38813:29702,38814:29827,38815:30178,38816:35023,38817:35041,38818:37324,38819:38626,38820:38520,38821:24459,38822:29575,38823:31435,38824:33870,38825:25504,38826:30053,38827:21129,38828:27969,38829:28316,38830:29705,38831:30041,38832:30827,38833:31890,38834:38534,38835:31452,38836:40845,38837:20406,38838:24942,38839:26053,38840:34396,38841:20102,38842:20142,38843:20698,38844:20001,38845:20940,38846:23534,38847:26009,38848:26753,38849:28092,38850:29471,38851:30274,38852:30637,38853:31260,38854:31975,38855:33391,38856:35538,38857:36988,38858:37327,38859:38517,38860:38936,38861:21147,38862:32209,38863:20523,38864:21400,38865:26519,38866:28107,38867:29136,38868:29747,38869:33256,38870:36650,38871:38563,38872:40023,38873:40607,38874:29792,38875:22593,38876:28057,38877:32047,38878:39006,38879:20196,38880:20278,38881:20363,38882:20919,38883:21169,38884:23994,38885:24604,38886:29618,38887:31036,38888:33491,38889:37428,38890:38583,38891:38646,38892:38666,38893:40599,38894:40802,38895:26278,38896:27508,38897:21015,38898:21155,38899:28872,38900:35010,38901:24265,38902:24651,38903:24976,38904:28451,38905:29001,38906:31806,38907:32244,38908:32879,38976:34030,38977:36899,38978:37676,38979:21570,38980:39791,38981:27347,38982:28809,38983:36034,38984:36335,38985:38706,38986:21172,38987:23105,38988:24266,38989:24324,38990:26391,38991:27004,38992:27028,38993:28010,38994:28431,38995:29282,38996:29436,38997:31725,38998:32769,38999:32894,39e3:34635,39001:37070,39002:20845,39003:40595,39004:31108,39005:32907,39006:37682,39007:35542,39008:20525,39009:21644,39010:35441,39011:27498,39012:36036,39013:33031,39014:24785,39015:26528,39016:40434,39017:20121,39018:20120,39019:39952,39020:35435,39021:34241,39022:34152,39023:26880,39024:28286,39025:30871,39026:33109,39071:24332,39072:19984,39073:19989,39074:20010,39075:20017,39076:20022,39077:20028,39078:20031,39079:20034,39080:20054,39081:20056,39082:20098,39083:20101,39084:35947,39085:20106,39086:33298,39087:24333,39088:20110,39089:20126,39090:20127,39091:20128,39092:20130,39093:20144,39094:20147,39095:20150,39096:20174,39097:20173,39098:20164,39099:20166,39100:20162,39101:20183,39102:20190,39103:20205,39104:20191,39105:20215,39106:20233,39107:20314,39108:20272,39109:20315,39110:20317,39111:20311,39112:20295,39113:20342,39114:20360,39115:20367,39116:20376,39117:20347,39118:20329,39119:20336,39120:20369,39121:20335,39122:20358,39123:20374,39124:20760,39125:20436,39126:20447,39127:20430,39128:20440,39129:20443,39130:20433,39131:20442,39132:20432,39133:20452,39134:20453,39135:20506,39136:20520,39137:20500,39138:20522,39139:20517,39140:20485,39141:20252,39142:20470,39143:20513,39144:20521,39145:20524,39146:20478,39147:20463,39148:20497,39149:20486,39150:20547,39151:20551,39152:26371,39153:20565,39154:20560,39155:20552,39156:20570,39157:20566,39158:20588,39159:20600,39160:20608,39161:20634,39162:20613,39163:20660,39164:20658,39232:20681,39233:20682,39234:20659,39235:20674,39236:20694,39237:20702,39238:20709,39239:20717,39240:20707,39241:20718,39242:20729,39243:20725,39244:20745,39245:20737,39246:20738,39247:20758,39248:20757,39249:20756,39250:20762,39251:20769,39252:20794,39253:20791,39254:20796,39255:20795,39256:20799,39257:20800,39258:20818,39259:20812,39260:20820,39261:20834,39262:31480,39263:20841,39264:20842,39265:20846,39266:20864,39267:20866,39268:22232,39269:20876,39270:20873,39271:20879,39272:20881,39273:20883,39274:20885,39275:20886,39276:20900,39277:20902,39278:20898,39279:20905,39280:20906,39281:20907,39282:20915,39283:20913,39284:20914,39285:20912,39286:20917,39287:20925,39288:20933,39289:20937,39290:20955,39291:20960,39292:34389,39293:20969,39294:20973,39296:20976,39297:20981,39298:20990,39299:20996,39300:21003,39301:21012,39302:21006,39303:21031,39304:21034,39305:21038,39306:21043,39307:21049,39308:21071,39309:21060,39310:21067,39311:21068,39312:21086,39313:21076,39314:21098,39315:21108,39316:21097,39317:21107,39318:21119,39319:21117,39320:21133,39321:21140,39322:21138,39323:21105,39324:21128,39325:21137,39326:36776,39327:36775,39328:21164,39329:21165,39330:21180,39331:21173,39332:21185,39333:21197,39334:21207,39335:21214,39336:21219,39337:21222,39338:39149,39339:21216,39340:21235,39341:21237,39342:21240,39343:21241,39344:21254,39345:21256,39346:30008,39347:21261,39348:21264,39349:21263,39350:21269,39351:21274,39352:21283,39353:21295,39354:21297,39355:21299,39356:21304,39357:21312,39358:21318,39359:21317,39360:19991,39361:21321,39362:21325,39363:20950,39364:21342,39365:21353,39366:21358,39367:22808,39368:21371,39369:21367,39370:21378,39371:21398,39372:21408,39373:21414,39374:21413,39375:21422,39376:21424,39377:21430,39378:21443,39379:31762,39380:38617,39381:21471,39382:26364,39383:29166,39384:21486,39385:21480,39386:21485,39387:21498,39388:21505,39389:21565,39390:21568,39391:21548,39392:21549,39393:21564,39394:21550,39395:21558,39396:21545,39397:21533,39398:21582,39399:21647,39400:21621,39401:21646,39402:21599,39403:21617,39404:21623,39405:21616,39406:21650,39407:21627,39408:21632,39409:21622,39410:21636,39411:21648,39412:21638,39413:21703,39414:21666,39415:21688,39416:21669,39417:21676,39418:21700,39419:21704,39420:21672,39488:21675,39489:21698,39490:21668,39491:21694,39492:21692,39493:21720,39494:21733,39495:21734,39496:21775,39497:21780,39498:21757,39499:21742,39500:21741,39501:21754,39502:21730,39503:21817,39504:21824,39505:21859,39506:21836,39507:21806,39508:21852,39509:21829,39510:21846,39511:21847,39512:21816,39513:21811,39514:21853,39515:21913,39516:21888,39517:21679,39518:21898,39519:21919,39520:21883,39521:21886,39522:21912,39523:21918,39524:21934,39525:21884,39526:21891,39527:21929,39528:21895,39529:21928,39530:21978,39531:21957,39532:21983,39533:21956,39534:21980,39535:21988,39536:21972,39537:22036,39538:22007,39539:22038,39540:22014,39541:22013,39542:22043,39543:22009,39544:22094,39545:22096,39546:29151,39547:22068,39548:22070,39549:22066,39550:22072,39552:22123,39553:22116,39554:22063,39555:22124,39556:22122,39557:22150,39558:22144,39559:22154,39560:22176,39561:22164,39562:22159,39563:22181,39564:22190,39565:22198,39566:22196,39567:22210,39568:22204,39569:22209,39570:22211,39571:22208,39572:22216,39573:22222,39574:22225,39575:22227,39576:22231,39577:22254,39578:22265,39579:22272,39580:22271,39581:22276,39582:22281,39583:22280,39584:22283,39585:22285,39586:22291,39587:22296,39588:22294,39589:21959,39590:22300,39591:22310,39592:22327,39593:22328,39594:22350,39595:22331,39596:22336,39597:22351,39598:22377,39599:22464,39600:22408,39601:22369,39602:22399,39603:22409,39604:22419,39605:22432,39606:22451,39607:22436,39608:22442,39609:22448,39610:22467,39611:22470,39612:22484,39613:22482,39614:22483,39615:22538,39616:22486,39617:22499,39618:22539,39619:22553,39620:22557,39621:22642,39622:22561,39623:22626,39624:22603,39625:22640,39626:27584,39627:22610,39628:22589,39629:22649,39630:22661,39631:22713,39632:22687,39633:22699,39634:22714,39635:22750,39636:22715,39637:22712,39638:22702,39639:22725,39640:22739,39641:22737,39642:22743,39643:22745,39644:22744,39645:22757,39646:22748,39647:22756,39648:22751,39649:22767,39650:22778,39651:22777,39652:22779,39653:22780,39654:22781,39655:22786,39656:22794,39657:22800,39658:22811,39659:26790,39660:22821,39661:22828,39662:22829,39663:22834,39664:22840,39665:22846,39666:31442,39667:22869,39668:22864,39669:22862,39670:22874,39671:22872,39672:22882,39673:22880,39674:22887,39675:22892,39676:22889,39744:22904,39745:22913,39746:22941,39747:20318,39748:20395,39749:22947,39750:22962,39751:22982,39752:23016,39753:23004,39754:22925,39755:23001,39756:23002,39757:23077,39758:23071,39759:23057,39760:23068,39761:23049,39762:23066,39763:23104,39764:23148,39765:23113,39766:23093,39767:23094,39768:23138,39769:23146,39770:23194,39771:23228,39772:23230,39773:23243,39774:23234,39775:23229,39776:23267,39777:23255,39778:23270,39779:23273,39780:23254,39781:23290,39782:23291,39783:23308,39784:23307,39785:23318,39786:23346,39787:23248,39788:23338,39789:23350,39790:23358,39791:23363,39792:23365,39793:23360,39794:23377,39795:23381,39796:23386,39797:23387,39798:23397,39799:23401,39800:23408,39801:23411,39802:23413,39803:23416,39804:25992,39805:23418,39806:23424,39808:23427,39809:23462,39810:23480,39811:23491,39812:23495,39813:23497,39814:23508,39815:23504,39816:23524,39817:23526,39818:23522,39819:23518,39820:23525,39821:23531,39822:23536,39823:23542,39824:23539,39825:23557,39826:23559,39827:23560,39828:23565,39829:23571,39830:23584,39831:23586,39832:23592,39833:23608,39834:23609,39835:23617,39836:23622,39837:23630,39838:23635,39839:23632,39840:23631,39841:23409,39842:23660,39843:23662,39844:20066,39845:23670,39846:23673,39847:23692,39848:23697,39849:23700,39850:22939,39851:23723,39852:23739,39853:23734,39854:23740,39855:23735,39856:23749,39857:23742,39858:23751,39859:23769,39860:23785,39861:23805,39862:23802,39863:23789,39864:23948,39865:23786,39866:23819,39867:23829,39868:23831,39869:23900,39870:23839,39871:23835,39872:23825,39873:23828,39874:23842,39875:23834,39876:23833,39877:23832,39878:23884,39879:23890,39880:23886,39881:23883,39882:23916,39883:23923,39884:23926,39885:23943,39886:23940,39887:23938,39888:23970,39889:23965,39890:23980,39891:23982,39892:23997,39893:23952,39894:23991,39895:23996,39896:24009,39897:24013,39898:24019,39899:24018,39900:24022,39901:24027,39902:24043,39903:24050,39904:24053,39905:24075,39906:24090,39907:24089,39908:24081,39909:24091,39910:24118,39911:24119,39912:24132,39913:24131,39914:24128,39915:24142,39916:24151,39917:24148,39918:24159,39919:24162,39920:24164,39921:24135,39922:24181,39923:24182,39924:24186,39925:40636,39926:24191,39927:24224,39928:24257,39929:24258,39930:24264,39931:24272,39932:24271,4e4:24278,40001:24291,40002:24285,40003:24282,40004:24283,40005:24290,40006:24289,40007:24296,40008:24297,40009:24300,40010:24305,40011:24307,40012:24304,40013:24308,40014:24312,40015:24318,40016:24323,40017:24329,40018:24413,40019:24412,40020:24331,40021:24337,40022:24342,40023:24361,40024:24365,40025:24376,40026:24385,40027:24392,40028:24396,40029:24398,40030:24367,40031:24401,40032:24406,40033:24407,40034:24409,40035:24417,40036:24429,40037:24435,40038:24439,40039:24451,40040:24450,40041:24447,40042:24458,40043:24456,40044:24465,40045:24455,40046:24478,40047:24473,40048:24472,40049:24480,40050:24488,40051:24493,40052:24508,40053:24534,40054:24571,40055:24548,40056:24568,40057:24561,40058:24541,40059:24755,40060:24575,40061:24609,40062:24672,40064:24601,40065:24592,40066:24617,40067:24590,40068:24625,40069:24603,40070:24597,40071:24619,40072:24614,40073:24591,40074:24634,40075:24666,40076:24641,40077:24682,40078:24695,40079:24671,40080:24650,40081:24646,40082:24653,40083:24675,40084:24643,40085:24676,40086:24642,40087:24684,40088:24683,40089:24665,40090:24705,40091:24717,40092:24807,40093:24707,40094:24730,40095:24708,40096:24731,40097:24726,40098:24727,40099:24722,40100:24743,40101:24715,40102:24801,40103:24760,40104:24800,40105:24787,40106:24756,40107:24560,40108:24765,40109:24774,40110:24757,40111:24792,40112:24909,40113:24853,40114:24838,40115:24822,40116:24823,40117:24832,40118:24820,40119:24826,40120:24835,40121:24865,40122:24827,40123:24817,40124:24845,40125:24846,40126:24903,40127:24894,40128:24872,40129:24871,40130:24906,40131:24895,40132:24892,40133:24876,40134:24884,40135:24893,40136:24898,40137:24900,40138:24947,40139:24951,40140:24920,40141:24921,40142:24922,40143:24939,40144:24948,40145:24943,40146:24933,40147:24945,40148:24927,40149:24925,40150:24915,40151:24949,40152:24985,40153:24982,40154:24967,40155:25004,40156:24980,40157:24986,40158:24970,40159:24977,40160:25003,40161:25006,40162:25036,40163:25034,40164:25033,40165:25079,40166:25032,40167:25027,40168:25030,40169:25018,40170:25035,40171:32633,40172:25037,40173:25062,40174:25059,40175:25078,40176:25082,40177:25076,40178:25087,40179:25085,40180:25084,40181:25086,40182:25088,40183:25096,40184:25097,40185:25101,40186:25100,40187:25108,40188:25115,40256:25118,40257:25121,40258:25130,40259:25134,40260:25136,40261:25138,40262:25139,40263:25153,40264:25166,40265:25182,40266:25187,40267:25179,40268:25184,40269:25192,40270:25212,40271:25218,40272:25225,40273:25214,40274:25234,40275:25235,40276:25238,40277:25300,40278:25219,40279:25236,40280:25303,40281:25297,40282:25275,40283:25295,40284:25343,40285:25286,40286:25812,40287:25288,40288:25308,40289:25292,40290:25290,40291:25282,40292:25287,40293:25243,40294:25289,40295:25356,40296:25326,40297:25329,40298:25383,40299:25346,40300:25352,40301:25327,40302:25333,40303:25424,40304:25406,40305:25421,40306:25628,40307:25423,40308:25494,40309:25486,40310:25472,40311:25515,40312:25462,40313:25507,40314:25487,40315:25481,40316:25503,40317:25525,40318:25451,40320:25449,40321:25534,40322:25577,40323:25536,40324:25542,40325:25571,40326:25545,40327:25554,40328:25590,40329:25540,40330:25622,40331:25652,40332:25606,40333:25619,40334:25638,40335:25654,40336:25885,40337:25623,40338:25640,40339:25615,40340:25703,40341:25711,40342:25718,40343:25678,40344:25898,40345:25749,40346:25747,40347:25765,40348:25769,40349:25736,40350:25788,40351:25818,40352:25810,40353:25797,40354:25799,40355:25787,40356:25816,40357:25794,40358:25841,40359:25831,40360:33289,40361:25824,40362:25825,40363:25260,40364:25827,40365:25839,40366:25900,40367:25846,40368:25844,40369:25842,40370:25850,40371:25856,40372:25853,40373:25880,40374:25884,40375:25861,40376:25892,40377:25891,40378:25899,40379:25908,40380:25909,40381:25911,40382:25910,40383:25912,40384:30027,40385:25928,40386:25942,40387:25941,40388:25933,40389:25944,40390:25950,40391:25949,40392:25970,40393:25976,40394:25986,40395:25987,40396:35722,40397:26011,40398:26015,40399:26027,40400:26039,40401:26051,40402:26054,40403:26049,40404:26052,40405:26060,40406:26066,40407:26075,40408:26073,40409:26080,40410:26081,40411:26097,40412:26482,40413:26122,40414:26115,40415:26107,40416:26483,40417:26165,40418:26166,40419:26164,40420:26140,40421:26191,40422:26180,40423:26185,40424:26177,40425:26206,40426:26205,40427:26212,40428:26215,40429:26216,40430:26207,40431:26210,40432:26224,40433:26243,40434:26248,40435:26254,40436:26249,40437:26244,40438:26264,40439:26269,40440:26305,40441:26297,40442:26313,40443:26302,40444:26300,40512:26308,40513:26296,40514:26326,40515:26330,40516:26336,40517:26175,40518:26342,40519:26345,40520:26352,40521:26357,40522:26359,40523:26383,40524:26390,40525:26398,40526:26406,40527:26407,40528:38712,40529:26414,40530:26431,40531:26422,40532:26433,40533:26424,40534:26423,40535:26438,40536:26462,40537:26464,40538:26457,40539:26467,40540:26468,40541:26505,40542:26480,40543:26537,40544:26492,40545:26474,40546:26508,40547:26507,40548:26534,40549:26529,40550:26501,40551:26551,40552:26607,40553:26548,40554:26604,40555:26547,40556:26601,40557:26552,40558:26596,40559:26590,40560:26589,40561:26594,40562:26606,40563:26553,40564:26574,40565:26566,40566:26599,40567:27292,40568:26654,40569:26694,40570:26665,40571:26688,40572:26701,40573:26674,40574:26702,40576:26803,40577:26667,40578:26713,40579:26723,40580:26743,40581:26751,40582:26783,40583:26767,40584:26797,40585:26772,40586:26781,40587:26779,40588:26755,40589:27310,40590:26809,40591:26740,40592:26805,40593:26784,40594:26810,40595:26895,40596:26765,40597:26750,40598:26881,40599:26826,40600:26888,40601:26840,40602:26914,40603:26918,40604:26849,40605:26892,40606:26829,40607:26836,40608:26855,40609:26837,40610:26934,40611:26898,40612:26884,40613:26839,40614:26851,40615:26917,40616:26873,40617:26848,40618:26863,40619:26920,40620:26922,40621:26906,40622:26915,40623:26913,40624:26822,40625:27001,40626:26999,40627:26972,40628:27e3,40629:26987,40630:26964,40631:27006,40632:26990,40633:26937,40634:26996,40635:26941,40636:26969,40637:26928,40638:26977,40639:26974,40640:26973,40641:27009,40642:26986,40643:27058,40644:27054,40645:27088,40646:27071,40647:27073,40648:27091,40649:27070,40650:27086,40651:23528,40652:27082,40653:27101,40654:27067,40655:27075,40656:27047,40657:27182,40658:27025,40659:27040,40660:27036,40661:27029,40662:27060,40663:27102,40664:27112,40665:27138,40666:27163,40667:27135,40668:27402,40669:27129,40670:27122,40671:27111,40672:27141,40673:27057,40674:27166,40675:27117,40676:27156,40677:27115,40678:27146,40679:27154,40680:27329,40681:27171,40682:27155,40683:27204,40684:27148,40685:27250,40686:27190,40687:27256,40688:27207,40689:27234,40690:27225,40691:27238,40692:27208,40693:27192,40694:27170,40695:27280,40696:27277,40697:27296,40698:27268,40699:27298,40700:27299,40768:27287,40769:34327,40770:27323,40771:27331,40772:27330,40773:27320,40774:27315,40775:27308,40776:27358,40777:27345,40778:27359,40779:27306,40780:27354,40781:27370,40782:27387,40783:27397,40784:34326,40785:27386,40786:27410,40787:27414,40788:39729,40789:27423,40790:27448,40791:27447,40792:30428,40793:27449,40794:39150,40795:27463,40796:27459,40797:27465,40798:27472,40799:27481,40800:27476,40801:27483,40802:27487,40803:27489,40804:27512,40805:27513,40806:27519,40807:27520,40808:27524,40809:27523,40810:27533,40811:27544,40812:27541,40813:27550,40814:27556,40815:27562,40816:27563,40817:27567,40818:27570,40819:27569,40820:27571,40821:27575,40822:27580,40823:27590,40824:27595,40825:27603,40826:27615,40827:27628,40828:27627,40829:27635,40830:27631,40832:40638,40833:27656,40834:27667,40835:27668,40836:27675,40837:27684,40838:27683,40839:27742,40840:27733,40841:27746,40842:27754,40843:27778,40844:27789,40845:27802,40846:27777,40847:27803,40848:27774,40849:27752,40850:27763,40851:27794,40852:27792,40853:27844,40854:27889,40855:27859,40856:27837,40857:27863,40858:27845,40859:27869,40860:27822,40861:27825,40862:27838,40863:27834,40864:27867,40865:27887,40866:27865,40867:27882,40868:27935,40869:34893,40870:27958,40871:27947,40872:27965,40873:27960,40874:27929,40875:27957,40876:27955,40877:27922,40878:27916,40879:28003,40880:28051,40881:28004,40882:27994,40883:28025,40884:27993,40885:28046,40886:28053,40887:28644,40888:28037,40889:28153,40890:28181,40891:28170,40892:28085,40893:28103,40894:28134,40895:28088,40896:28102,40897:28140,40898:28126,40899:28108,40900:28136,40901:28114,40902:28101,40903:28154,40904:28121,40905:28132,40906:28117,40907:28138,40908:28142,40909:28205,40910:28270,40911:28206,40912:28185,40913:28274,40914:28255,40915:28222,40916:28195,40917:28267,40918:28203,40919:28278,40920:28237,40921:28191,40922:28227,40923:28218,40924:28238,40925:28196,40926:28415,40927:28189,40928:28216,40929:28290,40930:28330,40931:28312,40932:28361,40933:28343,40934:28371,40935:28349,40936:28335,40937:28356,40938:28338,40939:28372,40940:28373,40941:28303,40942:28325,40943:28354,40944:28319,40945:28481,40946:28433,40947:28748,40948:28396,40949:28408,40950:28414,40951:28479,40952:28402,40953:28465,40954:28399,40955:28466,40956:28364,161:65377,162:65378,163:65379,164:65380,165:65381,166:65382,167:65383,168:65384,169:65385,170:65386,171:65387,172:65388,173:65389,174:65390,175:65391,176:65392,177:65393,178:65394,179:65395,180:65396,181:65397,182:65398,183:65399,184:65400,185:65401,186:65402,187:65403,188:65404,189:65405,190:65406,191:65407,192:65408,193:65409,194:65410,195:65411,196:65412,197:65413,198:65414,199:65415,200:65416,201:65417,202:65418,203:65419,204:65420,205:65421,206:65422,207:65423,208:65424,209:65425,210:65426,211:65427,212:65428,213:65429,214:65430,215:65431,216:65432,217:65433,218:65434,219:65435,220:65436,221:65437,222:65438,223:65439,57408:28478,57409:28435,57410:28407,57411:28550,57412:28538,57413:28536,57414:28545,57415:28544,57416:28527,57417:28507,57418:28659,57419:28525,57420:28546,57421:28540,57422:28504,57423:28558,57424:28561,57425:28610,57426:28518,57427:28595,57428:28579,57429:28577,57430:28580,57431:28601,57432:28614,57433:28586,57434:28639,57435:28629,57436:28652,57437:28628,57438:28632,57439:28657,57440:28654,57441:28635,57442:28681,57443:28683,57444:28666,57445:28689,57446:28673,57447:28687,57448:28670,57449:28699,57450:28698,57451:28532,57452:28701,57453:28696,57454:28703,57455:28720,57456:28734,57457:28722,57458:28753,57459:28771,57460:28825,57461:28818,57462:28847,57463:28913,57464:28844,57465:28856,57466:28851,57467:28846,57468:28895,57469:28875,57470:28893,57472:28889,57473:28937,57474:28925,57475:28956,57476:28953,57477:29029,57478:29013,57479:29064,57480:29030,57481:29026,57482:29004,57483:29014,57484:29036,57485:29071,57486:29179,57487:29060,57488:29077,57489:29096,57490:29100,57491:29143,57492:29113,57493:29118,57494:29138,57495:29129,57496:29140,57497:29134,57498:29152,57499:29164,57500:29159,57501:29173,57502:29180,57503:29177,57504:29183,57505:29197,57506:29200,57507:29211,57508:29224,57509:29229,57510:29228,57511:29232,57512:29234,57513:29243,57514:29244,57515:29247,57516:29248,57517:29254,57518:29259,57519:29272,57520:29300,57521:29310,57522:29314,57523:29313,57524:29319,57525:29330,57526:29334,57527:29346,57528:29351,57529:29369,57530:29362,57531:29379,57532:29382,57533:29380,57534:29390,57535:29394,57536:29410,57537:29408,57538:29409,57539:29433,57540:29431,57541:20495,57542:29463,57543:29450,57544:29468,57545:29462,57546:29469,57547:29492,57548:29487,57549:29481,57550:29477,57551:29502,57552:29518,57553:29519,57554:40664,57555:29527,57556:29546,57557:29544,57558:29552,57559:29560,57560:29557,57561:29563,57562:29562,57563:29640,57564:29619,57565:29646,57566:29627,57567:29632,57568:29669,57569:29678,57570:29662,57571:29858,57572:29701,57573:29807,57574:29733,57575:29688,57576:29746,57577:29754,57578:29781,57579:29759,57580:29791,57581:29785,57582:29761,57583:29788,57584:29801,57585:29808,57586:29795,57587:29802,57588:29814,57589:29822,57590:29835,57591:29854,57592:29863,57593:29898,57594:29903,57595:29908,57596:29681,57664:29920,57665:29923,57666:29927,57667:29929,57668:29934,57669:29938,57670:29936,57671:29937,57672:29944,57673:29943,57674:29956,57675:29955,57676:29957,57677:29964,57678:29966,57679:29965,57680:29973,57681:29971,57682:29982,57683:29990,57684:29996,57685:30012,57686:30020,57687:30029,57688:30026,57689:30025,57690:30043,57691:30022,57692:30042,57693:30057,57694:30052,57695:30055,57696:30059,57697:30061,57698:30072,57699:30070,57700:30086,57701:30087,57702:30068,57703:30090,57704:30089,57705:30082,57706:30100,57707:30106,57708:30109,57709:30117,57710:30115,57711:30146,57712:30131,57713:30147,57714:30133,57715:30141,57716:30136,57717:30140,57718:30129,57719:30157,57720:30154,57721:30162,57722:30169,57723:30179,57724:30174,57725:30206,57726:30207,57728:30204,57729:30209,57730:30192,57731:30202,57732:30194,57733:30195,57734:30219,57735:30221,57736:30217,57737:30239,57738:30247,57739:30240,57740:30241,57741:30242,57742:30244,57743:30260,57744:30256,57745:30267,57746:30279,57747:30280,57748:30278,57749:30300,57750:30296,57751:30305,57752:30306,57753:30312,57754:30313,57755:30314,57756:30311,57757:30316,57758:30320,57759:30322,57760:30326,57761:30328,57762:30332,57763:30336,57764:30339,57765:30344,57766:30347,57767:30350,57768:30358,57769:30355,57770:30361,57771:30362,57772:30384,57773:30388,57774:30392,57775:30393,57776:30394,57777:30402,57778:30413,57779:30422,57780:30418,57781:30430,57782:30433,57783:30437,57784:30439,57785:30442,57786:34351,57787:30459,57788:30472,57789:30471,57790:30468,57791:30505,57792:30500,57793:30494,57794:30501,57795:30502,57796:30491,57797:30519,57798:30520,57799:30535,57800:30554,57801:30568,57802:30571,57803:30555,57804:30565,57805:30591,57806:30590,57807:30585,57808:30606,57809:30603,57810:30609,57811:30624,57812:30622,57813:30640,57814:30646,57815:30649,57816:30655,57817:30652,57818:30653,57819:30651,57820:30663,57821:30669,57822:30679,57823:30682,57824:30684,57825:30691,57826:30702,57827:30716,57828:30732,57829:30738,57830:31014,57831:30752,57832:31018,57833:30789,57834:30862,57835:30836,57836:30854,57837:30844,57838:30874,57839:30860,57840:30883,57841:30901,57842:30890,57843:30895,57844:30929,57845:30918,57846:30923,57847:30932,57848:30910,57849:30908,57850:30917,57851:30922,57852:30956,57920:30951,57921:30938,57922:30973,57923:30964,57924:30983,57925:30994,57926:30993,57927:31001,57928:31020,57929:31019,57930:31040,57931:31072,57932:31063,57933:31071,57934:31066,57935:31061,57936:31059,57937:31098,57938:31103,57939:31114,57940:31133,57941:31143,57942:40779,57943:31146,57944:31150,57945:31155,57946:31161,57947:31162,57948:31177,57949:31189,57950:31207,57951:31212,57952:31201,57953:31203,57954:31240,57955:31245,57956:31256,57957:31257,57958:31264,57959:31263,57960:31104,57961:31281,57962:31291,57963:31294,57964:31287,57965:31299,57966:31319,57967:31305,57968:31329,57969:31330,57970:31337,57971:40861,57972:31344,57973:31353,57974:31357,57975:31368,57976:31383,57977:31381,57978:31384,57979:31382,57980:31401,57981:31432,57982:31408,57984:31414,57985:31429,57986:31428,57987:31423,57988:36995,57989:31431,57990:31434,57991:31437,57992:31439,57993:31445,57994:31443,57995:31449,57996:31450,57997:31453,57998:31457,57999:31458,58e3:31462,58001:31469,58002:31472,58003:31490,58004:31503,58005:31498,58006:31494,58007:31539,58008:31512,58009:31513,58010:31518,58011:31541,58012:31528,58013:31542,58014:31568,58015:31610,58016:31492,58017:31565,58018:31499,58019:31564,58020:31557,58021:31605,58022:31589,58023:31604,58024:31591,58025:31600,58026:31601,58027:31596,58028:31598,58029:31645,58030:31640,58031:31647,58032:31629,58033:31644,58034:31642,58035:31627,58036:31634,58037:31631,58038:31581,58039:31641,58040:31691,58041:31681,58042:31692,58043:31695,58044:31668,58045:31686,58046:31709,58047:31721,58048:31761,58049:31764,58050:31718,58051:31717,58052:31840,58053:31744,58054:31751,58055:31763,58056:31731,58057:31735,58058:31767,58059:31757,58060:31734,58061:31779,58062:31783,58063:31786,58064:31775,58065:31799,58066:31787,58067:31805,58068:31820,58069:31811,58070:31828,58071:31823,58072:31808,58073:31824,58074:31832,58075:31839,58076:31844,58077:31830,58078:31845,58079:31852,58080:31861,58081:31875,58082:31888,58083:31908,58084:31917,58085:31906,58086:31915,58087:31905,58088:31912,58089:31923,58090:31922,58091:31921,58092:31918,58093:31929,58094:31933,58095:31936,58096:31941,58097:31938,58098:31960,58099:31954,58100:31964,58101:31970,58102:39739,58103:31983,58104:31986,58105:31988,58106:31990,58107:31994,58108:32006,58176:32002,58177:32028,58178:32021,58179:32010,58180:32069,58181:32075,58182:32046,58183:32050,58184:32063,58185:32053,58186:32070,58187:32115,58188:32086,58189:32078,58190:32114,58191:32104,58192:32110,58193:32079,58194:32099,58195:32147,58196:32137,58197:32091,58198:32143,58199:32125,58200:32155,58201:32186,58202:32174,58203:32163,58204:32181,58205:32199,58206:32189,58207:32171,58208:32317,58209:32162,58210:32175,58211:32220,58212:32184,58213:32159,58214:32176,58215:32216,58216:32221,58217:32228,58218:32222,58219:32251,58220:32242,58221:32225,58222:32261,58223:32266,58224:32291,58225:32289,58226:32274,58227:32305,58228:32287,58229:32265,58230:32267,58231:32290,58232:32326,58233:32358,58234:32315,58235:32309,58236:32313,58237:32323,58238:32311,58240:32306,58241:32314,58242:32359,58243:32349,58244:32342,58245:32350,58246:32345,58247:32346,58248:32377,58249:32362,58250:32361,58251:32380,58252:32379,58253:32387,58254:32213,58255:32381,58256:36782,58257:32383,58258:32392,58259:32393,58260:32396,58261:32402,58262:32400,58263:32403,58264:32404,58265:32406,58266:32398,58267:32411,58268:32412,58269:32568,58270:32570,58271:32581,58272:32588,58273:32589,58274:32590,58275:32592,58276:32593,58277:32597,58278:32596,58279:32600,58280:32607,58281:32608,58282:32616,58283:32617,58284:32615,58285:32632,58286:32642,58287:32646,58288:32643,58289:32648,58290:32647,58291:32652,58292:32660,58293:32670,58294:32669,58295:32666,58296:32675,58297:32687,58298:32690,58299:32697,58300:32686,58301:32694,58302:32696,58303:35697,58304:32709,58305:32710,58306:32714,58307:32725,58308:32724,58309:32737,58310:32742,58311:32745,58312:32755,58313:32761,58314:39132,58315:32774,58316:32772,58317:32779,58318:32786,58319:32792,58320:32793,58321:32796,58322:32801,58323:32808,58324:32831,58325:32827,58326:32842,58327:32838,58328:32850,58329:32856,58330:32858,58331:32863,58332:32866,58333:32872,58334:32883,58335:32882,58336:32880,58337:32886,58338:32889,58339:32893,58340:32895,58341:32900,58342:32902,58343:32901,58344:32923,58345:32915,58346:32922,58347:32941,58348:20880,58349:32940,58350:32987,58351:32997,58352:32985,58353:32989,58354:32964,58355:32986,58356:32982,58357:33033,58358:33007,58359:33009,58360:33051,58361:33065,58362:33059,58363:33071,58364:33099,58432:38539,58433:33094,58434:33086,58435:33107,58436:33105,58437:33020,58438:33137,58439:33134,58440:33125,58441:33126,58442:33140,58443:33155,58444:33160,58445:33162,58446:33152,58447:33154,58448:33184,58449:33173,58450:33188,58451:33187,58452:33119,58453:33171,58454:33193,58455:33200,58456:33205,58457:33214,58458:33208,58459:33213,58460:33216,58461:33218,58462:33210,58463:33225,58464:33229,58465:33233,58466:33241,58467:33240,58468:33224,58469:33242,58470:33247,58471:33248,58472:33255,58473:33274,58474:33275,58475:33278,58476:33281,58477:33282,58478:33285,58479:33287,58480:33290,58481:33293,58482:33296,58483:33302,58484:33321,58485:33323,58486:33336,58487:33331,58488:33344,58489:33369,58490:33368,58491:33373,58492:33370,58493:33375,58494:33380,58496:33378,58497:33384,58498:33386,58499:33387,58500:33326,58501:33393,58502:33399,58503:33400,58504:33406,58505:33421,58506:33426,58507:33451,58508:33439,58509:33467,58510:33452,58511:33505,58512:33507,58513:33503,58514:33490,58515:33524,58516:33523,58517:33530,58518:33683,58519:33539,58520:33531,58521:33529,58522:33502,58523:33542,58524:33500,58525:33545,58526:33497,58527:33589,58528:33588,58529:33558,58530:33586,58531:33585,58532:33600,58533:33593,58534:33616,58535:33605,58536:33583,58537:33579,58538:33559,58539:33560,58540:33669,58541:33690,58542:33706,58543:33695,58544:33698,58545:33686,58546:33571,58547:33678,58548:33671,58549:33674,58550:33660,58551:33717,58552:33651,58553:33653,58554:33696,58555:33673,58556:33704,58557:33780,58558:33811,58559:33771,58560:33742,58561:33789,58562:33795,58563:33752,58564:33803,58565:33729,58566:33783,58567:33799,58568:33760,58569:33778,58570:33805,58571:33826,58572:33824,58573:33725,58574:33848,58575:34054,58576:33787,58577:33901,58578:33834,58579:33852,58580:34138,58581:33924,58582:33911,58583:33899,58584:33965,58585:33902,58586:33922,58587:33897,58588:33862,58589:33836,58590:33903,58591:33913,58592:33845,58593:33994,58594:33890,58595:33977,58596:33983,58597:33951,58598:34009,58599:33997,58600:33979,58601:34010,58602:34e3,58603:33985,58604:33990,58605:34006,58606:33953,58607:34081,58608:34047,58609:34036,58610:34071,58611:34072,58612:34092,58613:34079,58614:34069,58615:34068,58616:34044,58617:34112,58618:34147,58619:34136,58620:34120,58688:34113,58689:34306,58690:34123,58691:34133,58692:34176,58693:34212,58694:34184,58695:34193,58696:34186,58697:34216,58698:34157,58699:34196,58700:34203,58701:34282,58702:34183,58703:34204,58704:34167,58705:34174,58706:34192,58707:34249,58708:34234,58709:34255,58710:34233,58711:34256,58712:34261,58713:34269,58714:34277,58715:34268,58716:34297,58717:34314,58718:34323,58719:34315,58720:34302,58721:34298,58722:34310,58723:34338,58724:34330,58725:34352,58726:34367,58727:34381,58728:20053,58729:34388,58730:34399,58731:34407,58732:34417,58733:34451,58734:34467,58735:34473,58736:34474,58737:34443,58738:34444,58739:34486,58740:34479,58741:34500,58742:34502,58743:34480,58744:34505,58745:34851,58746:34475,58747:34516,58748:34526,58749:34537,58750:34540,58752:34527,58753:34523,58754:34543,58755:34578,58756:34566,58757:34568,58758:34560,58759:34563,58760:34555,58761:34577,58762:34569,58763:34573,58764:34553,58765:34570,58766:34612,58767:34623,58768:34615,58769:34619,58770:34597,58771:34601,58772:34586,58773:34656,58774:34655,58775:34680,58776:34636,58777:34638,58778:34676,58779:34647,58780:34664,58781:34670,58782:34649,58783:34643,58784:34659,58785:34666,58786:34821,58787:34722,58788:34719,58789:34690,58790:34735,58791:34763,58792:34749,58793:34752,58794:34768,58795:38614,58796:34731,58797:34756,58798:34739,58799:34759,58800:34758,58801:34747,58802:34799,58803:34802,58804:34784,58805:34831,58806:34829,58807:34814,58808:34806,58809:34807,58810:34830,58811:34770,58812:34833,58813:34838,58814:34837,58815:34850,58816:34849,58817:34865,58818:34870,58819:34873,58820:34855,58821:34875,58822:34884,58823:34882,58824:34898,58825:34905,58826:34910,58827:34914,58828:34923,58829:34945,58830:34942,58831:34974,58832:34933,58833:34941,58834:34997,58835:34930,58836:34946,58837:34967,58838:34962,58839:34990,58840:34969,58841:34978,58842:34957,58843:34980,58844:34992,58845:35007,58846:34993,58847:35011,58848:35012,58849:35028,58850:35032,58851:35033,58852:35037,58853:35065,58854:35074,58855:35068,58856:35060,58857:35048,58858:35058,58859:35076,58860:35084,58861:35082,58862:35091,58863:35139,58864:35102,58865:35109,58866:35114,58867:35115,58868:35137,58869:35140,58870:35131,58871:35126,58872:35128,58873:35148,58874:35101,58875:35168,58876:35166,58944:35174,58945:35172,58946:35181,58947:35178,58948:35183,58949:35188,58950:35191,58951:35198,58952:35203,58953:35208,58954:35210,58955:35219,58956:35224,58957:35233,58958:35241,58959:35238,58960:35244,58961:35247,58962:35250,58963:35258,58964:35261,58965:35263,58966:35264,58967:35290,58968:35292,58969:35293,58970:35303,58971:35316,58972:35320,58973:35331,58974:35350,58975:35344,58976:35340,58977:35355,58978:35357,58979:35365,58980:35382,58981:35393,58982:35419,58983:35410,58984:35398,58985:35400,58986:35452,58987:35437,58988:35436,58989:35426,58990:35461,58991:35458,58992:35460,58993:35496,58994:35489,58995:35473,58996:35493,58997:35494,58998:35482,58999:35491,59e3:35524,59001:35533,59002:35522,59003:35546,59004:35563,59005:35571,59006:35559,59008:35556,59009:35569,59010:35604,59011:35552,59012:35554,59013:35575,59014:35550,59015:35547,59016:35596,59017:35591,59018:35610,59019:35553,59020:35606,59021:35600,59022:35607,59023:35616,59024:35635,59025:38827,59026:35622,59027:35627,59028:35646,59029:35624,59030:35649,59031:35660,59032:35663,59033:35662,59034:35657,59035:35670,59036:35675,59037:35674,59038:35691,59039:35679,59040:35692,59041:35695,59042:35700,59043:35709,59044:35712,59045:35724,59046:35726,59047:35730,59048:35731,59049:35734,59050:35737,59051:35738,59052:35898,59053:35905,59054:35903,59055:35912,59056:35916,59057:35918,59058:35920,59059:35925,59060:35938,59061:35948,59062:35960,59063:35962,59064:35970,59065:35977,59066:35973,59067:35978,59068:35981,59069:35982,59070:35988,59071:35964,59072:35992,59073:25117,59074:36013,59075:36010,59076:36029,59077:36018,59078:36019,59079:36014,59080:36022,59081:36040,59082:36033,59083:36068,59084:36067,59085:36058,59086:36093,59087:36090,59088:36091,59089:36100,59090:36101,59091:36106,59092:36103,59093:36111,59094:36109,59095:36112,59096:40782,59097:36115,59098:36045,59099:36116,59100:36118,59101:36199,59102:36205,59103:36209,59104:36211,59105:36225,59106:36249,59107:36290,59108:36286,59109:36282,59110:36303,59111:36314,59112:36310,59113:36300,59114:36315,59115:36299,59116:36330,59117:36331,59118:36319,59119:36323,59120:36348,59121:36360,59122:36361,59123:36351,59124:36381,59125:36382,59126:36368,59127:36383,59128:36418,59129:36405,59130:36400,59131:36404,59132:36426,59200:36423,59201:36425,59202:36428,59203:36432,59204:36424,59205:36441,59206:36452,59207:36448,59208:36394,59209:36451,59210:36437,59211:36470,59212:36466,59213:36476,59214:36481,59215:36487,59216:36485,59217:36484,59218:36491,59219:36490,59220:36499,59221:36497,59222:36500,59223:36505,59224:36522,59225:36513,59226:36524,59227:36528,59228:36550,59229:36529,59230:36542,59231:36549,59232:36552,59233:36555,59234:36571,59235:36579,59236:36604,59237:36603,59238:36587,59239:36606,59240:36618,59241:36613,59242:36629,59243:36626,59244:36633,59245:36627,59246:36636,59247:36639,59248:36635,59249:36620,59250:36646,59251:36659,59252:36667,59253:36665,59254:36677,59255:36674,59256:36670,59257:36684,59258:36681,59259:36678,59260:36686,59261:36695,59262:36700,59264:36706,59265:36707,59266:36708,59267:36764,59268:36767,59269:36771,59270:36781,59271:36783,59272:36791,59273:36826,59274:36837,59275:36834,59276:36842,59277:36847,59278:36999,59279:36852,59280:36869,59281:36857,59282:36858,59283:36881,59284:36885,59285:36897,59286:36877,59287:36894,59288:36886,59289:36875,59290:36903,59291:36918,59292:36917,59293:36921,59294:36856,59295:36943,59296:36944,59297:36945,59298:36946,59299:36878,59300:36937,59301:36926,59302:36950,59303:36952,59304:36958,59305:36968,59306:36975,59307:36982,59308:38568,59309:36978,59310:36994,59311:36989,59312:36993,59313:36992,59314:37002,59315:37001,59316:37007,59317:37032,59318:37039,59319:37041,59320:37045,59321:37090,59322:37092,59323:25160,59324:37083,59325:37122,59326:37138,59327:37145,59328:37170,59329:37168,59330:37194,59331:37206,59332:37208,59333:37219,59334:37221,59335:37225,59336:37235,59337:37234,59338:37259,59339:37257,59340:37250,59341:37282,59342:37291,59343:37295,59344:37290,59345:37301,59346:37300,59347:37306,59348:37312,59349:37313,59350:37321,59351:37323,59352:37328,59353:37334,59354:37343,59355:37345,59356:37339,59357:37372,59358:37365,59359:37366,59360:37406,59361:37375,59362:37396,59363:37420,59364:37397,59365:37393,59366:37470,59367:37463,59368:37445,59369:37449,59370:37476,59371:37448,59372:37525,59373:37439,59374:37451,59375:37456,59376:37532,59377:37526,59378:37523,59379:37531,59380:37466,59381:37583,59382:37561,59383:37559,59384:37609,59385:37647,59386:37626,59387:37700,59388:37678,59456:37657,59457:37666,59458:37658,59459:37667,59460:37690,59461:37685,59462:37691,59463:37724,59464:37728,59465:37756,59466:37742,59467:37718,59468:37808,59469:37804,59470:37805,59471:37780,59472:37817,59473:37846,59474:37847,59475:37864,59476:37861,59477:37848,59478:37827,59479:37853,59480:37840,59481:37832,59482:37860,59483:37914,59484:37908,59485:37907,59486:37891,59487:37895,59488:37904,59489:37942,59490:37931,59491:37941,59492:37921,59493:37946,59494:37953,59495:37970,59496:37956,59497:37979,59498:37984,59499:37986,59500:37982,59501:37994,59502:37417,59503:38e3,59504:38005,59505:38007,59506:38013,59507:37978,59508:38012,59509:38014,59510:38017,59511:38015,59512:38274,59513:38279,59514:38282,59515:38292,59516:38294,59517:38296,59518:38297,59520:38304,59521:38312,59522:38311,59523:38317,59524:38332,59525:38331,59526:38329,59527:38334,59528:38346,59529:28662,59530:38339,59531:38349,59532:38348,59533:38357,59534:38356,59535:38358,59536:38364,59537:38369,59538:38373,59539:38370,59540:38433,59541:38440,59542:38446,59543:38447,59544:38466,59545:38476,59546:38479,59547:38475,59548:38519,59549:38492,59550:38494,59551:38493,59552:38495,59553:38502,59554:38514,59555:38508,59556:38541,59557:38552,59558:38549,59559:38551,59560:38570,59561:38567,59562:38577,59563:38578,59564:38576,59565:38580,59566:38582,59567:38584,59568:38585,59569:38606,59570:38603,59571:38601,59572:38605,59573:35149,59574:38620,59575:38669,59576:38613,59577:38649,59578:38660,59579:38662,59580:38664,59581:38675,59582:38670,59583:38673,59584:38671,59585:38678,59586:38681,59587:38692,59588:38698,59589:38704,59590:38713,59591:38717,59592:38718,59593:38724,59594:38726,59595:38728,59596:38722,59597:38729,59598:38748,59599:38752,59600:38756,59601:38758,59602:38760,59603:21202,59604:38763,59605:38769,59606:38777,59607:38789,59608:38780,59609:38785,59610:38778,59611:38790,59612:38795,59613:38799,59614:38800,59615:38812,59616:38824,59617:38822,59618:38819,59619:38835,59620:38836,59621:38851,59622:38854,59623:38856,59624:38859,59625:38876,59626:38893,59627:40783,59628:38898,59629:31455,59630:38902,59631:38901,59632:38927,59633:38924,59634:38968,59635:38948,59636:38945,59637:38967,59638:38973,59639:38982,59640:38991,59641:38987,59642:39019,59643:39023,59644:39024,59712:39025,59713:39028,59714:39027,59715:39082,59716:39087,59717:39089,59718:39094,59719:39108,59720:39107,59721:39110,59722:39145,59723:39147,59724:39171,59725:39177,59726:39186,59727:39188,59728:39192,59729:39201,59730:39197,59731:39198,59732:39204,59733:39200,59734:39212,59735:39214,59736:39229,59737:39230,59738:39234,59739:39241,59740:39237,59741:39248,59742:39243,59743:39249,59744:39250,59745:39244,59746:39253,59747:39319,59748:39320,59749:39333,59750:39341,59751:39342,59752:39356,59753:39391,59754:39387,59755:39389,59756:39384,59757:39377,59758:39405,59759:39406,59760:39409,59761:39410,59762:39419,59763:39416,59764:39425,59765:39439,59766:39429,59767:39394,59768:39449,59769:39467,59770:39479,59771:39493,59772:39490,59773:39488,59774:39491,59776:39486,59777:39509,59778:39501,59779:39515,59780:39511,59781:39519,59782:39522,59783:39525,59784:39524,59785:39529,59786:39531,59787:39530,59788:39597,59789:39600,59790:39612,59791:39616,59792:39631,59793:39633,59794:39635,59795:39636,59796:39646,59797:39647,59798:39650,59799:39651,59800:39654,59801:39663,59802:39659,59803:39662,59804:39668,59805:39665,59806:39671,59807:39675,59808:39686,59809:39704,59810:39706,59811:39711,59812:39714,59813:39715,59814:39717,59815:39719,59816:39720,59817:39721,59818:39722,59819:39726,59820:39727,59821:39730,59822:39748,59823:39747,59824:39759,59825:39757,59826:39758,59827:39761,59828:39768,59829:39796,59830:39827,59831:39811,59832:39825,59833:39830,59834:39831,59835:39839,59836:39840,59837:39848,59838:39860,59839:39872,59840:39882,59841:39865,59842:39878,59843:39887,59844:39889,59845:39890,59846:39907,59847:39906,59848:39908,59849:39892,59850:39905,59851:39994,59852:39922,59853:39921,59854:39920,59855:39957,59856:39956,59857:39945,59858:39955,59859:39948,59860:39942,59861:39944,59862:39954,59863:39946,59864:39940,59865:39982,59866:39963,59867:39973,59868:39972,59869:39969,59870:39984,59871:40007,59872:39986,59873:40006,59874:39998,59875:40026,59876:40032,59877:40039,59878:40054,59879:40056,59880:40167,59881:40172,59882:40176,59883:40201,59884:40200,59885:40171,59886:40195,59887:40198,59888:40234,59889:40230,59890:40367,59891:40227,59892:40223,59893:40260,59894:40213,59895:40210,59896:40257,59897:40255,59898:40254,59899:40262,59900:40264,59968:40285,59969:40286,59970:40292,59971:40273,59972:40272,59973:40281,59974:40306,59975:40329,59976:40327,59977:40363,59978:40303,59979:40314,59980:40346,59981:40356,59982:40361,59983:40370,59984:40388,59985:40385,59986:40379,59987:40376,59988:40378,59989:40390,59990:40399,59991:40386,59992:40409,59993:40403,59994:40440,59995:40422,59996:40429,59997:40431,59998:40445,59999:40474,6e4:40475,60001:40478,60002:40565,60003:40569,60004:40573,60005:40577,60006:40584,60007:40587,60008:40588,60009:40594,60010:40597,60011:40593,60012:40605,60013:40613,60014:40617,60015:40632,60016:40618,60017:40621,60018:38753,60019:40652,60020:40654,60021:40655,60022:40656,60023:40660,60024:40668,60025:40670,60026:40669,60027:40672,60028:40677,60029:40680,60030:40687,60032:40692,60033:40694,60034:40695,60035:40697,60036:40699,60037:40700,60038:40701,60039:40711,60040:40712,60041:30391,60042:40725,60043:40737,60044:40748,60045:40766,60046:40778,60047:40786,60048:40788,60049:40803,60050:40799,60051:40800,60052:40801,60053:40806,60054:40807,60055:40812,60056:40810,60057:40823,60058:40818,60059:40822,60060:40853,60061:40860,60062:40864,60063:22575,60064:27079,60065:36953,60066:29796,60067:20956,60068:29081}},function(o,e,r){"use strict";Object.defineProperty(e,"__esModule",{value:!0});var t=r(1),c=r(2);e.decode=function(o,e){var r=new Uint8ClampedArray(o.length);r.set(o);for(var s=new t.default(285,256,0),a=new c.default(s,r),n=new Uint8ClampedArray(e),d=!1,l=0;l<e;l++){var i=a.evaluateAt(s.exp(l+s.generatorBase));n[n.length-1-l]=i,0!==i&&(d=!0)}if(!d)return r;var B=new c.default(s,n),k=function(o,e,r,t){var c;e.degree()<r.degree()&&(e=(c=[r,e])[0],r=c[1]);for(var s=e,a=r,n=o.zero,d=o.one;a.degree()>=t/2;){var l=s,i=n;if(n=d,(s=a).isZero())return null;a=l;for(var B=o.zero,k=s.getCoefficient(s.degree()),u=o.inverse(k);a.degree()>=s.degree()&&!a.isZero();){var C=a.degree()-s.degree(),m=o.multiply(a.getCoefficient(a.degree()),u);B=B.addOrSubtract(o.buildMonomial(C,m)),a=a.addOrSubtract(s.multiplyByMonomial(C,m))}if(d=B.multiplyPoly(n).addOrSubtract(i),a.degree()>=s.degree())return null}var f=d.getCoefficient(0);if(0===f)return null;var w=o.inverse(f);return[d.multiply(w),a.multiply(w)]}(s,s.buildMonomial(e,1),B,e);if(null===k)return null;var u=function(o,e){var r=e.degree();if(1===r)return[e.getCoefficient(1)];for(var t=new Array(r),c=0,s=1;s<o.size&&c<r;s++)0===e.evaluateAt(s)&&(t[c]=o.inverse(s),c++);return c!==r?null:t}(s,k[0]);if(null==u)return null;for(var C=function(o,e,r){for(var c=r.length,s=new Array(c),a=0;a<c;a++){for(var n=o.inverse(r[a]),d=1,l=0;l<c;l++)a!==l&&(d=o.multiply(d,t.addOrSubtractGF(1,o.multiply(r[l],n))));s[a]=o.multiply(e.evaluateAt(n),o.inverse(d)),0!==o.generatorBase&&(s[a]=o.multiply(s[a],n))}return s}(s,k[1],u),m=0;m<u.length;m++){var f=r.length-1-s.log(u[m]);if(f<0)return null;r[f]=t.addOrSubtractGF(r[f],C[m])}return r}},function(o,e,r){"use strict";Object.defineProperty(e,"__esModule",{value:!0}),e.VERSIONS=[{infoBits:null,versionNumber:1,alignmentPatternCenters:[],errorCorrectionLevels:[{ecCodewordsPerBlock:7,ecBlocks:[{numBlocks:1,dataCodewordsPerBlock:19}]},{ecCodewordsPerBlock:10,ecBlocks:[{numBlocks:1,dataCodewordsPerBlock:16}]},{ecCodewordsPerBlock:13,ecBlocks:[{numBlocks:1,dataCodewordsPerBlock:13}]},{ecCodewordsPerBlock:17,ecBlocks:[{numBlocks:1,dataCodewordsPerBlock:9}]}]},{infoBits:null,versionNumber:2,alignmentPatternCenters:[6,18],errorCorrectionLevels:[{ecCodewordsPerBlock:10,ecBlocks:[{numBlocks:1,dataCodewordsPerBlock:34}]},{ecCodewordsPerBlock:16,ecBlocks:[{numBlocks:1,dataCodewordsPerBlock:28}]},{ecCodewordsPerBlock:22,ecBlocks:[{numBlocks:1,dataCodewordsPerBlock:22}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:1,dataCodewordsPerBlock:16}]}]},{infoBits:null,versionNumber:3,alignmentPatternCenters:[6,22],errorCorrectionLevels:[{ecCodewordsPerBlock:15,ecBlocks:[{numBlocks:1,dataCodewordsPerBlock:55}]},{ecCodewordsPerBlock:26,ecBlocks:[{numBlocks:1,dataCodewordsPerBlock:44}]},{ecCodewordsPerBlock:18,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:17}]},{ecCodewordsPerBlock:22,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:13}]}]},{infoBits:null,versionNumber:4,alignmentPatternCenters:[6,26],errorCorrectionLevels:[{ecCodewordsPerBlock:20,ecBlocks:[{numBlocks:1,dataCodewordsPerBlock:80}]},{ecCodewordsPerBlock:18,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:32}]},{ecCodewordsPerBlock:26,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:24}]},{ecCodewordsPerBlock:16,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:9}]}]},{infoBits:null,versionNumber:5,alignmentPatternCenters:[6,30],errorCorrectionLevels:[{ecCodewordsPerBlock:26,ecBlocks:[{numBlocks:1,dataCodewordsPerBlock:108}]},{ecCodewordsPerBlock:24,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:43}]},{ecCodewordsPerBlock:18,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:15},{numBlocks:2,dataCodewordsPerBlock:16}]},{ecCodewordsPerBlock:22,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:11},{numBlocks:2,dataCodewordsPerBlock:12}]}]},{infoBits:null,versionNumber:6,alignmentPatternCenters:[6,34],errorCorrectionLevels:[{ecCodewordsPerBlock:18,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:68}]},{ecCodewordsPerBlock:16,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:27}]},{ecCodewordsPerBlock:24,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:19}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:15}]}]},{infoBits:31892,versionNumber:7,alignmentPatternCenters:[6,22,38],errorCorrectionLevels:[{ecCodewordsPerBlock:20,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:78}]},{ecCodewordsPerBlock:18,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:31}]},{ecCodewordsPerBlock:18,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:14},{numBlocks:4,dataCodewordsPerBlock:15}]},{ecCodewordsPerBlock:26,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:13},{numBlocks:1,dataCodewordsPerBlock:14}]}]},{infoBits:34236,versionNumber:8,alignmentPatternCenters:[6,24,42],errorCorrectionLevels:[{ecCodewordsPerBlock:24,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:97}]},{ecCodewordsPerBlock:22,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:38},{numBlocks:2,dataCodewordsPerBlock:39}]},{ecCodewordsPerBlock:22,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:18},{numBlocks:2,dataCodewordsPerBlock:19}]},{ecCodewordsPerBlock:26,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:14},{numBlocks:2,dataCodewordsPerBlock:15}]}]},{infoBits:39577,versionNumber:9,alignmentPatternCenters:[6,26,46],errorCorrectionLevels:[{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:116}]},{ecCodewordsPerBlock:22,ecBlocks:[{numBlocks:3,dataCodewordsPerBlock:36},{numBlocks:2,dataCodewordsPerBlock:37}]},{ecCodewordsPerBlock:20,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:16},{numBlocks:4,dataCodewordsPerBlock:17}]},{ecCodewordsPerBlock:24,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:12},{numBlocks:4,dataCodewordsPerBlock:13}]}]},{infoBits:42195,versionNumber:10,alignmentPatternCenters:[6,28,50],errorCorrectionLevels:[{ecCodewordsPerBlock:18,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:68},{numBlocks:2,dataCodewordsPerBlock:69}]},{ecCodewordsPerBlock:26,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:43},{numBlocks:1,dataCodewordsPerBlock:44}]},{ecCodewordsPerBlock:24,ecBlocks:[{numBlocks:6,dataCodewordsPerBlock:19},{numBlocks:2,dataCodewordsPerBlock:20}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:6,dataCodewordsPerBlock:15},{numBlocks:2,dataCodewordsPerBlock:16}]}]},{infoBits:48118,versionNumber:11,alignmentPatternCenters:[6,30,54],errorCorrectionLevels:[{ecCodewordsPerBlock:20,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:81}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:1,dataCodewordsPerBlock:50},{numBlocks:4,dataCodewordsPerBlock:51}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:22},{numBlocks:4,dataCodewordsPerBlock:23}]},{ecCodewordsPerBlock:24,ecBlocks:[{numBlocks:3,dataCodewordsPerBlock:12},{numBlocks:8,dataCodewordsPerBlock:13}]}]},{infoBits:51042,versionNumber:12,alignmentPatternCenters:[6,32,58],errorCorrectionLevels:[{ecCodewordsPerBlock:24,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:92},{numBlocks:2,dataCodewordsPerBlock:93}]},{ecCodewordsPerBlock:22,ecBlocks:[{numBlocks:6,dataCodewordsPerBlock:36},{numBlocks:2,dataCodewordsPerBlock:37}]},{ecCodewordsPerBlock:26,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:20},{numBlocks:6,dataCodewordsPerBlock:21}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:7,dataCodewordsPerBlock:14},{numBlocks:4,dataCodewordsPerBlock:15}]}]},{infoBits:55367,versionNumber:13,alignmentPatternCenters:[6,34,62],errorCorrectionLevels:[{ecCodewordsPerBlock:26,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:107}]},{ecCodewordsPerBlock:22,ecBlocks:[{numBlocks:8,dataCodewordsPerBlock:37},{numBlocks:1,dataCodewordsPerBlock:38}]},{ecCodewordsPerBlock:24,ecBlocks:[{numBlocks:8,dataCodewordsPerBlock:20},{numBlocks:4,dataCodewordsPerBlock:21}]},{ecCodewordsPerBlock:22,ecBlocks:[{numBlocks:12,dataCodewordsPerBlock:11},{numBlocks:4,dataCodewordsPerBlock:12}]}]},{infoBits:58893,versionNumber:14,alignmentPatternCenters:[6,26,46,66],errorCorrectionLevels:[{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:3,dataCodewordsPerBlock:115},{numBlocks:1,dataCodewordsPerBlock:116}]},{ecCodewordsPerBlock:24,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:40},{numBlocks:5,dataCodewordsPerBlock:41}]},{ecCodewordsPerBlock:20,ecBlocks:[{numBlocks:11,dataCodewordsPerBlock:16},{numBlocks:5,dataCodewordsPerBlock:17}]},{ecCodewordsPerBlock:24,ecBlocks:[{numBlocks:11,dataCodewordsPerBlock:12},{numBlocks:5,dataCodewordsPerBlock:13}]}]},{infoBits:63784,versionNumber:15,alignmentPatternCenters:[6,26,48,70],errorCorrectionLevels:[{ecCodewordsPerBlock:22,ecBlocks:[{numBlocks:5,dataCodewordsPerBlock:87},{numBlocks:1,dataCodewordsPerBlock:88}]},{ecCodewordsPerBlock:24,ecBlocks:[{numBlocks:5,dataCodewordsPerBlock:41},{numBlocks:5,dataCodewordsPerBlock:42}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:5,dataCodewordsPerBlock:24},{numBlocks:7,dataCodewordsPerBlock:25}]},{ecCodewordsPerBlock:24,ecBlocks:[{numBlocks:11,dataCodewordsPerBlock:12},{numBlocks:7,dataCodewordsPerBlock:13}]}]},{infoBits:68472,versionNumber:16,alignmentPatternCenters:[6,26,50,74],errorCorrectionLevels:[{ecCodewordsPerBlock:24,ecBlocks:[{numBlocks:5,dataCodewordsPerBlock:98},{numBlocks:1,dataCodewordsPerBlock:99}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:7,dataCodewordsPerBlock:45},{numBlocks:3,dataCodewordsPerBlock:46}]},{ecCodewordsPerBlock:24,ecBlocks:[{numBlocks:15,dataCodewordsPerBlock:19},{numBlocks:2,dataCodewordsPerBlock:20}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:3,dataCodewordsPerBlock:15},{numBlocks:13,dataCodewordsPerBlock:16}]}]},{infoBits:70749,versionNumber:17,alignmentPatternCenters:[6,30,54,78],errorCorrectionLevels:[{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:1,dataCodewordsPerBlock:107},{numBlocks:5,dataCodewordsPerBlock:108}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:10,dataCodewordsPerBlock:46},{numBlocks:1,dataCodewordsPerBlock:47}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:1,dataCodewordsPerBlock:22},{numBlocks:15,dataCodewordsPerBlock:23}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:14},{numBlocks:17,dataCodewordsPerBlock:15}]}]},{infoBits:76311,versionNumber:18,alignmentPatternCenters:[6,30,56,82],errorCorrectionLevels:[{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:5,dataCodewordsPerBlock:120},{numBlocks:1,dataCodewordsPerBlock:121}]},{ecCodewordsPerBlock:26,ecBlocks:[{numBlocks:9,dataCodewordsPerBlock:43},{numBlocks:4,dataCodewordsPerBlock:44}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:17,dataCodewordsPerBlock:22},{numBlocks:1,dataCodewordsPerBlock:23}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:14},{numBlocks:19,dataCodewordsPerBlock:15}]}]},{infoBits:79154,versionNumber:19,alignmentPatternCenters:[6,30,58,86],errorCorrectionLevels:[{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:3,dataCodewordsPerBlock:113},{numBlocks:4,dataCodewordsPerBlock:114}]},{ecCodewordsPerBlock:26,ecBlocks:[{numBlocks:3,dataCodewordsPerBlock:44},{numBlocks:11,dataCodewordsPerBlock:45}]},{ecCodewordsPerBlock:26,ecBlocks:[{numBlocks:17,dataCodewordsPerBlock:21},{numBlocks:4,dataCodewordsPerBlock:22}]},{ecCodewordsPerBlock:26,ecBlocks:[{numBlocks:9,dataCodewordsPerBlock:13},{numBlocks:16,dataCodewordsPerBlock:14}]}]},{infoBits:84390,versionNumber:20,alignmentPatternCenters:[6,34,62,90],errorCorrectionLevels:[{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:3,dataCodewordsPerBlock:107},{numBlocks:5,dataCodewordsPerBlock:108}]},{ecCodewordsPerBlock:26,ecBlocks:[{numBlocks:3,dataCodewordsPerBlock:41},{numBlocks:13,dataCodewordsPerBlock:42}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:15,dataCodewordsPerBlock:24},{numBlocks:5,dataCodewordsPerBlock:25}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:15,dataCodewordsPerBlock:15},{numBlocks:10,dataCodewordsPerBlock:16}]}]},{infoBits:87683,versionNumber:21,alignmentPatternCenters:[6,28,50,72,94],errorCorrectionLevels:[{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:116},{numBlocks:4,dataCodewordsPerBlock:117}]},{ecCodewordsPerBlock:26,ecBlocks:[{numBlocks:17,dataCodewordsPerBlock:42}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:17,dataCodewordsPerBlock:22},{numBlocks:6,dataCodewordsPerBlock:23}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:19,dataCodewordsPerBlock:16},{numBlocks:6,dataCodewordsPerBlock:17}]}]},{infoBits:92361,versionNumber:22,alignmentPatternCenters:[6,26,50,74,98],errorCorrectionLevels:[{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:111},{numBlocks:7,dataCodewordsPerBlock:112}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:17,dataCodewordsPerBlock:46}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:7,dataCodewordsPerBlock:24},{numBlocks:16,dataCodewordsPerBlock:25}]},{ecCodewordsPerBlock:24,ecBlocks:[{numBlocks:34,dataCodewordsPerBlock:13}]}]},{infoBits:96236,versionNumber:23,alignmentPatternCenters:[6,30,54,74,102],errorCorrectionLevels:[{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:121},{numBlocks:5,dataCodewordsPerBlock:122}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:47},{numBlocks:14,dataCodewordsPerBlock:48}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:11,dataCodewordsPerBlock:24},{numBlocks:14,dataCodewordsPerBlock:25}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:16,dataCodewordsPerBlock:15},{numBlocks:14,dataCodewordsPerBlock:16}]}]},{infoBits:102084,versionNumber:24,alignmentPatternCenters:[6,28,54,80,106],errorCorrectionLevels:[{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:6,dataCodewordsPerBlock:117},{numBlocks:4,dataCodewordsPerBlock:118}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:6,dataCodewordsPerBlock:45},{numBlocks:14,dataCodewordsPerBlock:46}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:11,dataCodewordsPerBlock:24},{numBlocks:16,dataCodewordsPerBlock:25}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:30,dataCodewordsPerBlock:16},{numBlocks:2,dataCodewordsPerBlock:17}]}]},{infoBits:102881,versionNumber:25,alignmentPatternCenters:[6,32,58,84,110],errorCorrectionLevels:[{ecCodewordsPerBlock:26,ecBlocks:[{numBlocks:8,dataCodewordsPerBlock:106},{numBlocks:4,dataCodewordsPerBlock:107}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:8,dataCodewordsPerBlock:47},{numBlocks:13,dataCodewordsPerBlock:48}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:7,dataCodewordsPerBlock:24},{numBlocks:22,dataCodewordsPerBlock:25}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:22,dataCodewordsPerBlock:15},{numBlocks:13,dataCodewordsPerBlock:16}]}]},{infoBits:110507,versionNumber:26,alignmentPatternCenters:[6,30,58,86,114],errorCorrectionLevels:[{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:10,dataCodewordsPerBlock:114},{numBlocks:2,dataCodewordsPerBlock:115}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:19,dataCodewordsPerBlock:46},{numBlocks:4,dataCodewordsPerBlock:47}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:28,dataCodewordsPerBlock:22},{numBlocks:6,dataCodewordsPerBlock:23}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:33,dataCodewordsPerBlock:16},{numBlocks:4,dataCodewordsPerBlock:17}]}]},{infoBits:110734,versionNumber:27,alignmentPatternCenters:[6,34,62,90,118],errorCorrectionLevels:[{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:8,dataCodewordsPerBlock:122},{numBlocks:4,dataCodewordsPerBlock:123}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:22,dataCodewordsPerBlock:45},{numBlocks:3,dataCodewordsPerBlock:46}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:8,dataCodewordsPerBlock:23},{numBlocks:26,dataCodewordsPerBlock:24}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:12,dataCodewordsPerBlock:15},{numBlocks:28,dataCodewordsPerBlock:16}]}]},{infoBits:117786,versionNumber:28,alignmentPatternCenters:[6,26,50,74,98,122],errorCorrectionLevels:[{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:3,dataCodewordsPerBlock:117},{numBlocks:10,dataCodewordsPerBlock:118}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:3,dataCodewordsPerBlock:45},{numBlocks:23,dataCodewordsPerBlock:46}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:24},{numBlocks:31,dataCodewordsPerBlock:25}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:11,dataCodewordsPerBlock:15},{numBlocks:31,dataCodewordsPerBlock:16}]}]},{infoBits:119615,versionNumber:29,alignmentPatternCenters:[6,30,54,78,102,126],errorCorrectionLevels:[{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:7,dataCodewordsPerBlock:116},{numBlocks:7,dataCodewordsPerBlock:117}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:21,dataCodewordsPerBlock:45},{numBlocks:7,dataCodewordsPerBlock:46}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:1,dataCodewordsPerBlock:23},{numBlocks:37,dataCodewordsPerBlock:24}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:19,dataCodewordsPerBlock:15},{numBlocks:26,dataCodewordsPerBlock:16}]}]},{infoBits:126325,versionNumber:30,alignmentPatternCenters:[6,26,52,78,104,130],errorCorrectionLevels:[{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:5,dataCodewordsPerBlock:115},{numBlocks:10,dataCodewordsPerBlock:116}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:19,dataCodewordsPerBlock:47},{numBlocks:10,dataCodewordsPerBlock:48}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:15,dataCodewordsPerBlock:24},{numBlocks:25,dataCodewordsPerBlock:25}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:23,dataCodewordsPerBlock:15},{numBlocks:25,dataCodewordsPerBlock:16}]}]},{infoBits:127568,versionNumber:31,alignmentPatternCenters:[6,30,56,82,108,134],errorCorrectionLevels:[{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:13,dataCodewordsPerBlock:115},{numBlocks:3,dataCodewordsPerBlock:116}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:46},{numBlocks:29,dataCodewordsPerBlock:47}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:42,dataCodewordsPerBlock:24},{numBlocks:1,dataCodewordsPerBlock:25}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:23,dataCodewordsPerBlock:15},{numBlocks:28,dataCodewordsPerBlock:16}]}]},{infoBits:133589,versionNumber:32,alignmentPatternCenters:[6,34,60,86,112,138],errorCorrectionLevels:[{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:17,dataCodewordsPerBlock:115}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:10,dataCodewordsPerBlock:46},{numBlocks:23,dataCodewordsPerBlock:47}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:10,dataCodewordsPerBlock:24},{numBlocks:35,dataCodewordsPerBlock:25}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:19,dataCodewordsPerBlock:15},{numBlocks:35,dataCodewordsPerBlock:16}]}]},{infoBits:136944,versionNumber:33,alignmentPatternCenters:[6,30,58,86,114,142],errorCorrectionLevels:[{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:17,dataCodewordsPerBlock:115},{numBlocks:1,dataCodewordsPerBlock:116}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:14,dataCodewordsPerBlock:46},{numBlocks:21,dataCodewordsPerBlock:47}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:29,dataCodewordsPerBlock:24},{numBlocks:19,dataCodewordsPerBlock:25}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:11,dataCodewordsPerBlock:15},{numBlocks:46,dataCodewordsPerBlock:16}]}]},{infoBits:141498,versionNumber:34,alignmentPatternCenters:[6,34,62,90,118,146],errorCorrectionLevels:[{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:13,dataCodewordsPerBlock:115},{numBlocks:6,dataCodewordsPerBlock:116}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:14,dataCodewordsPerBlock:46},{numBlocks:23,dataCodewordsPerBlock:47}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:44,dataCodewordsPerBlock:24},{numBlocks:7,dataCodewordsPerBlock:25}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:59,dataCodewordsPerBlock:16},{numBlocks:1,dataCodewordsPerBlock:17}]}]},{infoBits:145311,versionNumber:35,alignmentPatternCenters:[6,30,54,78,102,126,150],errorCorrectionLevels:[{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:12,dataCodewordsPerBlock:121},{numBlocks:7,dataCodewordsPerBlock:122}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:12,dataCodewordsPerBlock:47},{numBlocks:26,dataCodewordsPerBlock:48}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:39,dataCodewordsPerBlock:24},{numBlocks:14,dataCodewordsPerBlock:25}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:22,dataCodewordsPerBlock:15},{numBlocks:41,dataCodewordsPerBlock:16}]}]},{infoBits:150283,versionNumber:36,alignmentPatternCenters:[6,24,50,76,102,128,154],errorCorrectionLevels:[{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:6,dataCodewordsPerBlock:121},{numBlocks:14,dataCodewordsPerBlock:122}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:6,dataCodewordsPerBlock:47},{numBlocks:34,dataCodewordsPerBlock:48}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:46,dataCodewordsPerBlock:24},{numBlocks:10,dataCodewordsPerBlock:25}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:15},{numBlocks:64,dataCodewordsPerBlock:16}]}]},{infoBits:152622,versionNumber:37,alignmentPatternCenters:[6,28,54,80,106,132,158],errorCorrectionLevels:[{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:17,dataCodewordsPerBlock:122},{numBlocks:4,dataCodewordsPerBlock:123}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:29,dataCodewordsPerBlock:46},{numBlocks:14,dataCodewordsPerBlock:47}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:49,dataCodewordsPerBlock:24},{numBlocks:10,dataCodewordsPerBlock:25}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:24,dataCodewordsPerBlock:15},{numBlocks:46,dataCodewordsPerBlock:16}]}]},{infoBits:158308,versionNumber:38,alignmentPatternCenters:[6,32,58,84,110,136,162],errorCorrectionLevels:[{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:122},{numBlocks:18,dataCodewordsPerBlock:123}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:13,dataCodewordsPerBlock:46},{numBlocks:32,dataCodewordsPerBlock:47}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:48,dataCodewordsPerBlock:24},{numBlocks:14,dataCodewordsPerBlock:25}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:42,dataCodewordsPerBlock:15},{numBlocks:32,dataCodewordsPerBlock:16}]}]},{infoBits:161089,versionNumber:39,alignmentPatternCenters:[6,26,54,82,110,138,166],errorCorrectionLevels:[{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:20,dataCodewordsPerBlock:117},{numBlocks:4,dataCodewordsPerBlock:118}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:40,dataCodewordsPerBlock:47},{numBlocks:7,dataCodewordsPerBlock:48}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:43,dataCodewordsPerBlock:24},{numBlocks:22,dataCodewordsPerBlock:25}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:10,dataCodewordsPerBlock:15},{numBlocks:67,dataCodewordsPerBlock:16}]}]},{infoBits:167017,versionNumber:40,alignmentPatternCenters:[6,30,58,86,114,142,170],errorCorrectionLevels:[{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:19,dataCodewordsPerBlock:118},{numBlocks:6,dataCodewordsPerBlock:119}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:18,dataCodewordsPerBlock:47},{numBlocks:31,dataCodewordsPerBlock:48}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:34,dataCodewordsPerBlock:24},{numBlocks:34,dataCodewordsPerBlock:25}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:20,dataCodewordsPerBlock:15},{numBlocks:61,dataCodewordsPerBlock:16}]}]}]},function(o,e,r){"use strict";Object.defineProperty(e,"__esModule",{value:!0});var t=r(0);function c(o,e,r,t){var c=o.x-e.x+r.x-t.x,s=o.y-e.y+r.y-t.y;if(0===c&&0===s)return{a11:e.x-o.x,a12:e.y-o.y,a13:0,a21:r.x-e.x,a22:r.y-e.y,a23:0,a31:o.x,a32:o.y,a33:1};var a=e.x-r.x,n=t.x-r.x,d=e.y-r.y,l=t.y-r.y,i=a*l-n*d,B=(c*l-n*s)/i,k=(a*s-c*d)/i;return{a11:e.x-o.x+B*e.x,a12:e.y-o.y+B*e.y,a13:B,a21:t.x-o.x+k*t.x,a22:t.y-o.y+k*t.y,a23:k,a31:o.x,a32:o.y,a33:1}}e.extract=function(o,e){for(var r,s,a=function(o,e,r,t){var s=c(o,e,r,t);return{a11:s.a22*s.a33-s.a23*s.a32,a12:s.a13*s.a32-s.a12*s.a33,a13:s.a12*s.a23-s.a13*s.a22,a21:s.a23*s.a31-s.a21*s.a33,a22:s.a11*s.a33-s.a13*s.a31,a23:s.a13*s.a21-s.a11*s.a23,a31:s.a21*s.a32-s.a22*s.a31,a32:s.a12*s.a31-s.a11*s.a32,a33:s.a11*s.a22-s.a12*s.a21}}({x:3.5,y:3.5},{x:e.dimension-3.5,y:3.5},{x:e.dimension-6.5,y:e.dimension-6.5},{x:3.5,y:e.dimension-3.5}),n=c(e.topLeft,e.topRight,e.alignmentPattern,e.bottomLeft),d=(s=a,{a11:(r=n).a11*s.a11+r.a21*s.a12+r.a31*s.a13,a12:r.a12*s.a11+r.a22*s.a12+r.a32*s.a13,a13:r.a13*s.a11+r.a23*s.a12+r.a33*s.a13,a21:r.a11*s.a21+r.a21*s.a22+r.a31*s.a23,a22:r.a12*s.a21+r.a22*s.a22+r.a32*s.a23,a23:r.a13*s.a21+r.a23*s.a22+r.a33*s.a23,a31:r.a11*s.a31+r.a21*s.a32+r.a31*s.a33,a32:r.a12*s.a31+r.a22*s.a32+r.a32*s.a33,a33:r.a13*s.a31+r.a23*s.a32+r.a33*s.a33}),l=t.BitMatrix.createEmpty(e.dimension,e.dimension),i=function(o,e){var r=d.a13*o+d.a23*e+d.a33;return{x:(d.a11*o+d.a21*e+d.a31)/r,y:(d.a12*o+d.a22*e+d.a32)/r}},B=0;B<e.dimension;B++)for(var k=0;k<e.dimension;k++){var u=i(k+.5,B+.5);l.set(k,B,o.get(Math.floor(u.x),Math.floor(u.y)))}return{matrix:l,mappingFunction:i}}},function(o,e,r){"use strict";Object.defineProperty(e,"__esModule",{value:!0});var t=function(o,e){return Math.sqrt(Math.pow(e.x-o.x,2)+Math.pow(e.y-o.y,2))};function c(o){return o.reduce((function(o,e){return o+e}))}function s(o,e,r,c){var s,a,n,d,l=[{x:Math.floor(o.x),y:Math.floor(o.y)}],i=Math.abs(e.y-o.y)>Math.abs(e.x-o.x);i?(s=Math.floor(o.y),a=Math.floor(o.x),n=Math.floor(e.y),d=Math.floor(e.x)):(s=Math.floor(o.x),a=Math.floor(o.y),n=Math.floor(e.x),d=Math.floor(e.y));for(var B=Math.abs(n-s),k=Math.abs(d-a),u=Math.floor(-B/2),C=s<n?1:-1,m=a<d?1:-1,f=!0,w=s,P=a;w!==n+C;w+=C){var v=i?P:w,h=i?w:P;if(r.get(v,h)!==f&&(f=!f,l.push({x:v,y:h}),l.length===c+1))break;if((u+=k)>0){if(P===d)break;P+=m,u-=B}}for(var y=[],p=0;p<c;p++)l[p]&&l[p+1]?y.push(t(l[p],l[p+1])):y.push(0);return y}function a(o,e,r,t){var c,a=e.y-o.y,n=e.x-o.x,d=s(o,e,r,Math.ceil(t/2)),l=s(o,{x:o.x-n,y:o.y-a},r,Math.ceil(t/2)),i=d.shift()+l.shift()-1;return(c=l.concat(i)).concat.apply(c,d)}function n(o,e){var r=c(o)/c(e),t=0;return e.forEach((function(e,c){t+=Math.pow(o[c]-e*r,2)})),{averageSize:r,error:t}}function d(o,e,r){try{var t=a(o,{x:-1,y:o.y},r,e.length),c=a(o,{x:o.x,y:-1},r,e.length),s=a(o,{x:Math.max(0,o.x-o.y)-1,y:Math.max(0,o.y-o.x)-1},r,e.length),d=a(o,{x:Math.min(r.width,o.x+o.y)+1,y:Math.min(r.height,o.y+o.x)+1},r,e.length),l=n(t,e),i=n(c,e),B=n(s,e),k=n(d,e),u=Math.sqrt(l.error*l.error+i.error*i.error+B.error*B.error+k.error*k.error),C=(l.averageSize+i.averageSize+B.averageSize+k.averageSize)/4;return u+(Math.pow(l.averageSize-C,2)+Math.pow(i.averageSize-C,2)+Math.pow(B.averageSize-C,2)+Math.pow(k.averageSize-C,2))/C}catch(o){return 1/0}}function l(o,e){for(var r=Math.round(e.x);o.get(r,Math.round(e.y));)r--;for(var t=Math.round(e.x);o.get(t,Math.round(e.y));)t++;for(var c=(r+t)/2,s=Math.round(e.y);o.get(Math.round(c),s);)s--;for(var a=Math.round(e.y);o.get(Math.round(c),a);)a++;return{x:c,y:(s+a)/2}}function i(o,e,r,s,n){var l,i,B;try{l=function(o,e,r,s){var n=(c(a(o,r,s,5))/7+c(a(o,e,s,5))/7+c(a(r,o,s,5))/7+c(a(e,o,s,5))/7)/4;if(n<1)throw new Error("Invalid module size");var d=Math.round(t(o,e)/n),l=Math.round(t(o,r)/n),i=Math.floor((d+l)/2)+7;switch(i%4){case 0:i++;break;case 2:i--}return{dimension:i,moduleSize:n}}(s,r,n,o),i=l.dimension,B=l.moduleSize}catch(o){return null}var k=r.x-s.x+n.x,u=r.y-s.y+n.y,C=(t(s,n)+t(s,r))/2/B,m=1-3/C,f={x:s.x+m*(k-s.x),y:s.y+m*(u-s.y)},w=e.map((function(e){var r=(e.top.startX+e.top.endX+e.bottom.startX+e.bottom.endX)/4,s=(e.top.y+e.bottom.y+1)/2;if(o.get(Math.floor(r),Math.floor(s))){var a=[e.top.endX-e.top.startX,e.bottom.endX-e.bottom.startX,e.bottom.y-e.top.y+1];c(a);return{x:r,y:s,score:d({x:Math.floor(r),y:Math.floor(s)},[1,1,1],o)+t({x:r,y:s},f)}}})).filter((function(o){return!!o})).sort((function(o,e){return o.score-e.score}));return{alignmentPattern:C>=15&&w.length?w[0]:f,dimension:i}}e.locate=function(o){for(var e=[],r=[],s=[],a=[],n=function(t){for(var n=0,d=!1,l=[0,0,0,0,0],i=function(e){var s=o.get(e,t);if(s===d)n++;else{l=[l[1],l[2],l[3],l[4],n],n=1,d=s;var i=c(l)/7,B=Math.abs(l[0]-i)<i&&Math.abs(l[1]-i)<i&&Math.abs(l[2]-3*i)<3*i&&Math.abs(l[3]-i)<i&&Math.abs(l[4]-i)<i&&!s,k=c(l.slice(-3))/3,u=Math.abs(l[2]-k)<k&&Math.abs(l[3]-k)<k&&Math.abs(l[4]-k)<k&&s;if(B){var C=e-l[3]-l[4],m=C-l[2],f={startX:m,endX:C,y:t};(w=r.filter((function(o){return m>=o.bottom.startX&&m<=o.bottom.endX||C>=o.bottom.startX&&m<=o.bottom.endX||m<=o.bottom.startX&&C>=o.bottom.endX&&l[2]/(o.bottom.endX-o.bottom.startX)<1.5&&l[2]/(o.bottom.endX-o.bottom.startX)>.5}))).length>0?w[0].bottom=f:r.push({top:f,bottom:f})}if(u){var w,P=e-l[4],v=P-l[3];f={startX:v,y:t,endX:P};(w=a.filter((function(o){return v>=o.bottom.startX&&v<=o.bottom.endX||P>=o.bottom.startX&&v<=o.bottom.endX||v<=o.bottom.startX&&P>=o.bottom.endX&&l[2]/(o.bottom.endX-o.bottom.startX)<1.5&&l[2]/(o.bottom.endX-o.bottom.startX)>.5}))).length>0?w[0].bottom=f:a.push({top:f,bottom:f})}}},B=-1;B<=o.width;B++)i(B);e.push.apply(e,r.filter((function(o){return o.bottom.y!==t&&o.bottom.y-o.top.y>=2}))),r=r.filter((function(o){return o.bottom.y===t})),s.push.apply(s,a.filter((function(o){return o.bottom.y!==t}))),a=a.filter((function(o){return o.bottom.y===t}))},B=0;B<=o.height;B++)n(B);e.push.apply(e,r.filter((function(o){return o.bottom.y-o.top.y>=2}))),s.push.apply(s,a);var k=e.filter((function(o){return o.bottom.y-o.top.y>=2})).map((function(e){var r=(e.top.startX+e.top.endX+e.bottom.startX+e.bottom.endX)/4,t=(e.top.y+e.bottom.y+1)/2;if(o.get(Math.round(r),Math.round(t))){var s=[e.top.endX-e.top.startX,e.bottom.endX-e.bottom.startX,e.bottom.y-e.top.y+1],a=c(s)/s.length;return{score:d({x:Math.round(r),y:Math.round(t)},[1,1,3,1,1],o),x:r,y:t,size:a}}})).filter((function(o){return!!o})).sort((function(o,e){return o.score-e.score})).map((function(o,e,r){if(e>4)return null;var t=r.filter((function(o,r){return e!==r})).map((function(e){return{x:e.x,y:e.y,score:e.score+Math.pow(e.size-o.size,2)/o.size,size:e.size}})).sort((function(o,e){return o.score-e.score}));if(t.length<2)return null;var c=o.score+t[0].score+t[1].score;return{points:[o].concat(t.slice(0,2)),score:c}})).filter((function(o){return!!o})).sort((function(o,e){return o.score-e.score}));if(0===k.length)return null;var u=function(o,e,r){var c,s,a,n,d,l,i,B=t(o,e),k=t(e,r),u=t(o,r);return k>=B&&k>=u?(d=(c=[e,o,r])[0],l=c[1],i=c[2]):u>=k&&u>=B?(d=(s=[o,e,r])[0],l=s[1],i=s[2]):(d=(a=[o,r,e])[0],l=a[1],i=a[2]),(i.x-l.x)*(d.y-l.y)-(i.y-l.y)*(d.x-l.x)<0&&(d=(n=[i,d])[0],i=n[1]),{bottomLeft:d,topLeft:l,topRight:i}}(k[0].points[0],k[0].points[1],k[0].points[2]),C=u.topRight,m=u.topLeft,f=u.bottomLeft,w=i(o,s,C,m,f),P=[];w&&P.push({alignmentPattern:{x:w.alignmentPattern.x,y:w.alignmentPattern.y},bottomLeft:{x:f.x,y:f.y},dimension:w.dimension,topLeft:{x:m.x,y:m.y},topRight:{x:C.x,y:C.y}});var v=l(o,C),h=l(o,m),y=l(o,f),p=i(o,s,v,h,y);return p&&P.push({alignmentPattern:{x:p.alignmentPattern.x,y:p.alignmentPattern.y},bottomLeft:{x:y.x,y:y.y},topLeft:{x:h.x,y:h.y},topRight:{x:v.x,y:v.y},dimension:p.dimension}),0===P.length?null:P}}]).default}));
  // ---- end vendored jsQR ----
  var platJsQR = (typeof window !== 'undefined' && typeof window.jsQR === 'function') ? window.jsQR : null;

  var PLAT_COLORS = ['#E3002B', '#F35B00', '#FFC90E', '#D7157A', '#E895C0', '#007A61', '#87D300', '#C4D600', '#8DD1BF', '#616130', '#00538A', '#008CC1', '#00C1D5', '#79C8ED', '#CDBB79', '#41136A', '#935CB9', '#BCA8D1', '#7A0026', '#BC7B70'];
  var RAINBOW_BG = 'linear-gradient(45deg, red, orange, yellow, green, blue, indigo, violet)';

  function $(id) { return document.getElementById(id); }
  function storeGet(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } }
  function storeSet(k, v) { try { window.localStorage.setItem(k, v); } catch (e) {} }
  // ===== PlatSave 存檔層（技能對照改造第 1 項・save-systems，v1.62.0）=====
  // 物件/陣列型存檔寫入包 envelope {__psv:1, t, data} 存回同一個 key（不改 key 名、舊資料原地相容）；
  // 純量（字串/數字旗標）維持裸值、只走 safe 存取。讀取行為矩陣：無值→fallback；envelope/舊格式(v0)
  // 驗證通過→回 data（v0 下次寫入自動升級）；驗證不過/解析失敗→清除該 key 自癒＋回 fallback；絕不 throw。
  // validator 由各遊戲以 register(prefix, fn) 集中登記（收編既有守衛、不發明新規則）；read 可傳 opts.validate 覆蓋（如回座的場次比對）。
  var PS_VER = 1;
  var psValidators = [];
  function psFindValidator(key) { var best = null; for (var i = 0; i < psValidators.length; i++) { var e = psValidators[i]; if (key.indexOf(e.prefix) === 0 && (!best || e.prefix.length > best.prefix.length)) best = e; } return best ? best.fn : null; }
  function psRemove(key) { try { window.localStorage.removeItem(key); } catch (e) {} }
  window.PlatSave = {
    register: function (prefix, fn) { psValidators.push({ prefix: prefix, fn: fn }); },
    getStr: function (key, fallback) { var v = storeGet(key); return (v === null || v === undefined) ? (fallback || '') : v; },
    setStr: function (key, val) { storeSet(key, String(val)); },
    remove: psRemove,
    write: function (key, data) { try { window.localStorage.setItem(key, JSON.stringify({ __psv: PS_VER, t: Date.now(), data: data })); } catch (e) {} },
    read: function (key, opts) {
      opts = opts || {};
      var fallback = ('fallback' in opts) ? opts.fallback : null;
      var raw = storeGet(key);
      if (raw === null || raw === undefined) return fallback;
      var parsed; try { parsed = JSON.parse(raw); } catch (e) { psRemove(key); return fallback; }
      var data = parsed;
      if (parsed && typeof parsed === 'object' && parsed.__psv === PS_VER && 'data' in parsed) data = parsed.data;
      var fn = opts.validate || psFindValidator(key);
      if (fn) { var ok = false; try { ok = !!fn(data, key); } catch (e) { ok = false; } if (!ok) { psRemove(key); return fallback; } }
      return data;
    }
  };
  window.PlatSave.register('plat_vpos', function (p) { return !!p && typeof p === 'object' && !Array.isArray(p); });
  // ===== PlatTap 手勢判定＋PlatZoom 縮放助手（技能對照改造第 2＋4 項，v1.63.0）=====
  // 原則：抽判定、不抽接線——tracker 只回答「這一下算什麼」（tap/drag/longpress/cancel＋尾隨 click 抑制窗），
  // 座標換算、動作、計時器與副作用全留在各款自己的 handler。門檻全部可由 opts 注入，預設＝三款現行共識。
  // cancel 只清本次手勢狀態：下一次 down 全新基準——漂移永遠對「本次 down 原點」量（地雷 lpPt/downPt 分離的前車之鑑，構造上不會再犯）。
  function platTapFactory(opts) {
    opts = opts || {};
    var slop = (opts.slop != null) ? opts.slop : 22;
    var tapMaxMs = (opts.tapMaxMs != null) ? opts.tapMaxMs : 0;
    var lpMs = (opts.longpressMs != null) ? opts.longpressMs : 0;
    var supMs = (opts.suppressMs != null) ? opts.suppressMs : 0;
    var g = null;
    var supT = -1, supTag;
    function drift(x, y) { return g ? Math.hypot(x - g.x0, y - g.y0) : 0; }
    function settle(x, y, t, isCancel) {
      if (!g) return { type: isCancel ? 'cancel' : 'none', dx: 0, dy: 0, drift: 0, dur: 0, longpress: false };
      t = (t != null ? t : Date.now());
      var hasXY = (typeof x === 'number' && typeof y === 'number');
      var d = hasXY ? drift(x, y) : 0, dur = t - g.t0, lp = g.lpFired, type;
      if (isCancel) type = 'cancel';
      else if (lp) type = 'longpress';
      else if (d > slop) type = 'drag';
      else if (tapMaxMs > 0 && dur >= tapMaxMs) type = 'cancel';
      else type = 'tap';
      var r = { type: type, dx: hasXY ? x - g.x0 : 0, dy: hasXY ? y - g.y0 : 0, drift: d, dur: dur, longpress: lp };
      g = null;
      return r;
    }
    return {
      down: function (x, y, t) { g = { x0: x, y0: y, t0: (t != null ? t : Date.now()), lpFired: false }; },
      move: function (x, y) { if (!g) return { dragging: false, drift: 0 }; var d = drift(x, y); return { dragging: d > slop, drift: d }; },
      poll: function (t) { if (g && lpMs > 0 && !g.lpFired && (t != null ? t : Date.now()) - g.t0 >= lpMs) { g.lpFired = true; return 'longpress'; } return null; },
      up: function (x, y, t) { return settle(x, y, t, false); },
      cancel: function (x, y, t) { return settle(x, y, t, true); },
      markSuppress: function (t, tag) { supT = (t != null ? t : Date.now()); supTag = tag; },
      shouldSuppressClick: function (t, tag) { if (supMs <= 0 || supT < 0) return false; if ((t != null ? t : Date.now()) - supT >= supMs) return false; return (supTag === undefined || tag === undefined || supTag === tag); },
      clearSuppress: function () { supT = -1; },
      active: function () { return !!g; }
    };
  }
  window.PlatTap = platTapFactory;
  // PlatZoom：統一持有 scale 與上下限；set 可帶單次 range（數獨 pinch 的 [0.4,3.5] 與按鈕 [0.1,5] 並存即靠此守恆）、setRaw 不夾（適應模式的計算值）。
  function platZoomFactory(opts) {
    opts = opts || {};
    var min = (opts.min != null) ? opts.min : 0.1;
    var max = (opts.max != null) ? opts.max : 5;
    var val = (opts.value != null) ? opts.value : 1;
    var clean2 = !!opts.cleanup2dp;
    function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }
    var api = {
      value: function () { return val; },
      set: function (v, range) { var lo = range ? range[0] : min, hi = range ? range[1] : max; val = clamp(v, lo, hi); return val; },
      setRaw: function (v) { val = v; return val; },
      add: function (d) { var v = val + d; if (clean2) v = Math.round(v * 100) / 100; return api.set(v); },
      reset: function () { val = 1; return val; },
      min: function () { return min; }, max: function () { return max; }
    };
    return api;
  }
  window.PlatZoom = platZoomFactory;
  // 程式化縮放的過渡武裝（通則，收編數獨/數橋 armZoomTransition 語意）：掛 width/height 200ms 過渡、260ms 後自動卸下；連續呼叫重掛 retarget。手勢捏合不經此路、維持即時跟手。
  window.PlatZoom.armTransition = function (el) {
    if (!el) return;
    el.style.transition = 'width 200ms cubic-bezier(0.22, 1, 0.36, 1), height 200ms cubic-bezier(0.22, 1, 0.36, 1)';
    if (el.__pzArmTimer) clearTimeout(el.__pzArmTimer);
    el.__pzArmTimer = setTimeout(function () { el.style.transition = ''; el.__pzArmTimer = null; }, 260);
  };
  // ===== PlatAudio 音效（技能對照改造第 3 項，v1.64.0；配方 v1.64.2 改版：使用者實機否決 B 柔和 → A 清脆＋complete/win 華麗琶音版） =====
  // sine 波、attack 約 20ms 線性淡入、指數衰減、主增益 0.5 天花板；WebAudio 即時合成、不引入音檔。
  // 靜音統一為殼級 plat_muted：首次讀取時保守合併舊 sudoku/hashi/mines_muted（任一曾靜音→靜音），舊 key 保留不刪、只不再寫。
  // iOS 政策：首次 pointerdown 才建立/resume AudioContext；無手勢前 play() 靜默丟棄、不 throw。同名事件 60ms 節流。
  window.PlatAudio = (function () {
    var RECIPES = {
      place:    { notes: [[880, 0, 0.07, 1, 'triangle']] },
    count:    { notes: [[880, 0, 0.09, 0.5, 'square']] },
    go:       { notes: [[1320, 0, 0.25, 0.55, 'square']] },
    star:     { notes: [[1568, 0, 0.18, 0.35, 'sine']] },
      error:    { notes: [[170, 0, 0.13, 1, 'triangle']] },
      boom:     { notes: [[140, 0, 0.22, 1, 'triangle']] },
      gift:     { notes: [[523, 0, 0.14, 0.7, 'triangle'], [659, 0.07, 0.18, 0.7, 'triangle']] },
      complete: { notes: [[523, 0, 0.16, 1, 'triangle'], [659, 0.07, 0.16, 1, 'triangle'], [784, 0.14, 0.16, 1, 'triangle'], [1046, 0.21, 0.30, 1, 'triangle'], [262, 0, 0.75, 0.22, 'sine'], [330, 0, 0.75, 0.22, 'sine'], [392, 0, 0.75, 0.22, 'sine']] },
      win:      { notes: [[523, 0, 0.16, 1, 'triangle'], [587, 0.08, 0.16, 1, 'triangle'], [659, 0.16, 0.16, 1, 'triangle'], [784, 0.24, 0.16, 1, 'triangle'], [880, 0.32, 0.16, 1, 'triangle'], [1046, 0.40, 0.24, 1, 'triangle'], [1046, 0.48, 1.0, 0.45, 'sine'], [1318, 0.48, 1.0, 0.45, 'sine'], [1568, 0.48, 1.0, 0.45, 'sine'], [262, 0, 1.2, 0.22, 'sine'], [330, 0, 1.2, 0.22, 'sine'], [392, 0, 1.2, 0.22, 'sine']] }
    };
    // 殼級功能音（v1.65.4 復原）：拉霸（1150ms）/摩天輪（2800ms）的滾動 tick＋落地叮噹——節奏逐字照舊 spinSound（tick 先密後疏的 ease-out 間隔、620/820 交替 square、落地 880＋1318 sine）。
    // 舊制走獨立的 platAC 第二引擎（只 resume suspended、不認 interrupted、不跟隨 plat_muted）→ 與 v1.65.3 同洞：中斷後整段靜音、靜音時照響。本批整組遷入 PlatAudio、platAC 退役。
    function spinRecipe(ms) {
      var notes = [], n = Math.max(6, Math.round(ms / 95));
      for (var i = 0; i < n; i++) { var p = i / n; notes.push([620 + (i % 2) * 200, (ms * (1 - Math.pow(1 - p, 2))) / 1000, 0.03, 0.12, 'square']); }
      notes.push([880, ms / 1000, 0.12, 0.18, 'sine']);
      notes.push([1318, ms / 1000 + 0.08, 0.2, 0.14, 'sine']);
      return { notes: notes };
    }
    RECIPES.spin = spinRecipe(1150);
    RECIPES.wheelspin = spinRecipe(2800);
    var ctx = null, master = null, unlocked = false, lastPlay = {}, mutedCache = null;
    function readMuted() {
      if (mutedCache !== null) return mutedCache;
      var v = storeGet('plat_muted');
      if (v === null || v === undefined || v === '') {
        var legacy = storeGet('sudoku_muted') === '1' || storeGet('hashi_muted') === '1' || storeGet('mines_muted') === '1';
        v = legacy ? '1' : '0';
        storeSet('plat_muted', v);
      }
      mutedCache = (v === '1');
      return mutedCache;
    }
    function ensureCtx() {
      if (ctx) return ctx;
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try { ctx = new AC(); master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination); } catch (e) { ctx = null; return null; }
      return ctx;
    }
    if (typeof document !== 'undefined' && document.addEventListener) {
      // 解鎖/恢復（v1.65.3）：iOS 中斷（通知/Siri/切 App/主畫面 App 凍結解凍）會把 ctx 打入 'interrupted'（iOS 17+）或 'suspended'；
      // 舊版只 resume 'suspended' → interrupted 永不恢復、音排進凍結的 currentTime、整場靜音（實機「數獨全程沒聲音」根因）。
      // pointerdown/touchend/click 三路手勢都嘗試恢復；回前景（visibilitychange）也補一次 resume 嘗試（不設 unlocked、手勢外未必生效、下一個 pointerdown 會再補）。
      var __paUnlock = function () {
        unlocked = true;
        var c = ensureCtx();
        if (c && (c.state === 'suspended' || c.state === 'interrupted')) { try { var p = c.resume(); if (p && p.catch) p.catch(function () {}); } catch (e) {} }
      };
      document.addEventListener('pointerdown', __paUnlock, true);
      document.addEventListener('touchend', __paUnlock, true);
      document.addEventListener('click', __paUnlock, true);
      document.addEventListener('visibilitychange', function () {
        if (document.hidden) return;
        var c = ensureCtx();
        if (c && (c.state === 'suspended' || c.state === 'interrupted')) { try { var p = c.resume(); if (p && p.catch) p.catch(function () {}); } catch (e) {} }
      });
    }
    function tone(freq, at, dur, vol, type) {
      var t = ctx.currentTime + at;
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(master);
      o.start(t); o.stop(t + dur + 0.05);
    }
    return {
      play: function (name) {
        try {
          if (readMuted()) return;
          var r = RECIPES[name]; if (!r) return;
          // 震動復原（v1.64.1 稽核裁示）：舊 SUDOKU/HASHI 引擎震型逐字抽出——place 10、error [30,30,30]、win 系 [50,50,100]（complete/win）、gift 10（數橋禮物補橋舊走 bridge 音＋buzz 10）；地雷原本無震動、boom 不震。受靜音閘門管轄（舊 play() 首行即擋）、不隨節流/未解鎖丟棄（舊制每次未靜音呼叫皆震）
          var vib = { place: 10, error: [30, 30, 30], complete: [50, 50, 100], win: [50, 50, 100], gift: 10 }[name];
          if (vib !== undefined) { try { if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(vib); } catch (e) {} }
          if (!unlocked || !ctx) return;
        if (ctx.state === 'suspended' || ctx.state === 'interrupted') { try { var rp = ctx.resume(); if (rp && rp.catch) rp.catch(function () {}); } catch (e) {} return; } // 非 running 不排音：排進凍結時鐘永遠不出聲、復原後還會爆出陳舊音（v1.65.3）
          var now = Date.now();
          if (lastPlay[name] && now - lastPlay[name] < 60) return; // 同名 60ms 節流
          lastPlay[name] = now;
          for (var i = 0; i < r.notes.length; i++) { var n = r.notes[i]; tone(n[0], n[1], n[2], n[3], n[4]); }
        } catch (e) {}
      },
      isMuted: function () { return readMuted(); },
      setMuted: function (m) { mutedCache = !!m; storeSet('plat_muted', m ? '1' : '0'); },
      toggleMuted: function () { var m = !readMuted(); mutedCache = m; storeSet('plat_muted', m ? '1' : '0'); return m; }
    };
  })();
  // ===== PlatHint 提示政策（v1.85.0）：四款共用狀態機——每局每人上限 5 次、冷卻 20 秒、無確定步不扣次數 =====
  // 確定步推理與盤面高亮由各遊戲自己做（只讀當前盤面、不讀解答鍵）；殼只管次數/冷卻/訊息/持久化。
  // 高亮與訊息只在本機（不送任何協議訊息）；合作每人各自一份。key＝本局識別（遊戲+房號+開局戳），
  // 回座/重連同 key 讀回已用次數（防重進農場）；新局 key 不同即全新 5 次。localStorage 全走 storeGet/storeSet（try/catch）。
  window.PlatHint = (function () {
    var MAX = 5;
    function cdMs() { var v = Number(window.PLAT_HINT_CD_MS); return (isFinite(v) && v >= 0) ? v : 20000; } // 測試可調（比照 PLAT_START_WAIT_MS）
    function fresh(key) { return { key: key || '', left: MAX, cdUntil: 0, msg: '', hl: null }; }
    function load(key) {
      var h = fresh(key);
      if (!key) return h;
      try {
        var p = JSON.parse(storeGet('plat_hint_' + key) || 'null');
        if (p && typeof p.left === 'number' && p.ts && (Date.now() - p.ts) <= 3 * 3600 * 1000) {
          h.left = Math.max(0, Math.min(MAX, Math.round(p.left)));
          h.cdUntil = (typeof p.cdUntil === 'number' && p.cdUntil > Date.now()) ? p.cdUntil : 0;
        }
      } catch (e) {}
      return h;
    }
    function save(h) { if (h && h.key) { try { storeSet('plat_hint_' + h.key, JSON.stringify({ left: h.left, cdUntil: h.cdUntil, ts: Date.now() })); } catch (e) {} } }
    return {
      MAX: MAX,
      create: function (key) { return load(key); },
      // 換局偵測：key 與目前不同就換一份（讀回同局存檔或全新）；同 key 原樣回傳
      ensure: function (h, key) { if (!h || h.key !== (key || '')) return load(key); return h; },
      cdLeft: function (h) { return h ? Math.max(0, Math.ceil(((h.cdUntil || 0) - Date.now()) / 1000)) : 0; },
      // finder() 回傳確定步描述 {text, ...高亮欄位} 或 null（無確定步/盤面矛盾）。
      // 回傳 'ok'（已扣次數+冷卻）| 'none'（無確定步、不扣）| 'cd' | 'empty'（用完、不扣）
      use: function (h, finder) {
        if (!h) return 'none';
        if (h.left <= 0) { h.msg = '提示已用完（每局 ' + MAX + ' 次）'; h.hl = null; return 'empty'; }
        var cd = this.cdLeft(h);
        if (cd > 0) { h.msg = '提示冷卻中，還要 ' + cd + ' 秒'; return 'cd'; }
        var step = null;
        try { step = finder ? finder() : null; } catch (e) { step = null; }
        if (!step) { h.msg = '目前無確定步'; h.hl = null; return 'none'; }
        h.left -= 1;
        h.cdUntil = Date.now() + cdMs();
        h.hl = step;
        h.msg = step.text || '看高亮的那一步';
        save(h);
        try { if (window.PlatAudio) window.PlatAudio.play('place'); } catch (e) {} // 既有 click 類音（place）；count/go/star 凍結配方不動
        return 'ok';
      },
      // PlatBar state 片段：enabled=false 回 null（不畫提示鈕：每日/對戰預設關/觀戰）
      barState: function (h, enabled) {
        if (!enabled || !h) return null;
        return { left: h.left, cdUntil: h.cdUntil || 0, msg: h.msg || '' };
      },
      debug: function (h) { return h ? { left: h.left, cd: this.cdLeft(h), msg: h.msg || '', hl: h.hl || null, key: h.key || '' } : null; }
    };
  })();
  function normName(s) { return (s || '').trim().toLowerCase(); }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); } // 補齊引號跳脫（稽核 B-02：esc 也用在 value="..." 屬性上下文，未跳脫的引號可突破屬性）；與 pbEsc 規格統一為五字元
  function platSafeColor(c) { // 顏色白名單（稽核 B-03）：只放行 PLAT_COLORS、rainbow 與 #rrggbb，其餘一律中性灰——防自報顏色拼進 style 字串時突破屬性/注入 CSS
    if (c === 'rainbow') return 'rainbow';
    if (typeof c === 'string' && (PLAT_COLORS.indexOf(c) >= 0 || /^#[0-9a-fA-F]{6}$/.test(c))) return c;
    return '#94a3b8';
  }

  function myUid() { // 殼層持久身份：斷線重連/接管後仍是同一個人（賽程積分綁這個，不綁連線 pid）
    var u = storeGet('plat_uid');
    if (!u) { u = 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 9); storeSet('plat_uid', u); }
    return u;
  }
  var Net = {
    active: false, isHost: false, code: '', peer: null, myPid: '', hostPid: '', myUid: '', timeOffset: 0, // 來賓端估計的「房主時鐘 − 本地時鐘」毫秒差（D-05），房主恆 0
    armed: { game: (function () { try { var g = localStorage.getItem('plat_armed_game'); return (g === 'hashi' || g === 'sudoku' || g === 'mines' || g === 'akari') ? g : 'sudoku'; } catch (e) { return 'sudoku'; } })(), mode: 'coop' }, armedByGame: { sudoku: 'coop', hashi: 'coop', mines: 'coop', akari: 'coop' }, roomTab: 'sudoku',
    me: { name: '', color: PLAT_COLORS[2] },
    roster: [], conns: {}, gamePeer: null, inMatch: null, liveMatch: null, // liveMatch: 房主權威的「本房有對局進行中」快照 {game, mode, players:[uid], tourn}——回房間頁的選手靠它看到回到對局鈕
    lastSeen: {}, hostSeen: 0, _lastPing: 0, _hostWarned: false,
    presence: { pingMs: 10000, offlineMs: 25000, removeMs: 60000 }, // 在線心跳：10s ping、25s 標離線、60s 移除（比賽中只標離線不移除）
    videoOn: false, localStream: null, micMuted: true, speakerOn: false,
    remoteStreams: {}, remoteMic: {}, calls: {}, speakPrompted: {}, speakPid: null,
    chatOpen: false, chatMin: false, unread: 0, ending: false, joinRetry: false, tourn: null
  };
  window.__PLAT_NET = Net;

  var SLOT_PREFIXES = ['呆萌', '閃電', '極速', '無敵', '暴走', '幸運', '沉穩', '神速', '迷糊', '熱血'];
  var SLOT_NAMES = ['柴犬', '柯基', '虎斑貓', '橘貓', '倉鼠', '兔兔', '刺蝟', '龍貓', '水豚', '樹懶', '狐獴', '羊駝', '企鵝', '海獺', '貓頭鷹', '松鼠', '無尾熊', '台灣黑熊', '石虎', '穿山甲', '梅花鹿', '台灣藍鵲', '帝雉', '獼猴', '山羌', '綠蠵龜', '飛魚', '螢火蟲', '獨角仙'];
  var SLOT_SUFFIXES = ['隊長', '大師', '魔王', '獵人', '騎士', '選手', '博士', '達人', '王', '俠'];
  var slotName = '', slotTimer = null;
  function updateLobPreviewName() {
    var inp = $('lob-name');
    var pv = $('lob-preview-name');
    if (pv) pv.textContent = (inp && inp.value.trim()) ? inp.value.trim() : '神秘玩家';
  }
  function setReelVals(pIdx, aIdx, sIdx) {
    var r1 = $('slot-r1'), r1p = $('slot-r1-prev'), r1n = $('slot-r1-next');
    var r2 = $('slot-r2'), r2p = $('slot-r2-prev'), r2n = $('slot-r2-next');
    var r3 = $('slot-r3'), r3p = $('slot-r3-prev'), r3n = $('slot-r3-next');
    var np = SLOT_PREFIXES.length, na = SLOT_NAMES.length, ns = SLOT_SUFFIXES.length;
    if (r1) r1.textContent = SLOT_PREFIXES[pIdx];
    if (r1p) r1p.textContent = SLOT_PREFIXES[(pIdx - 1 + np) % np];
    if (r1n) r1n.textContent = SLOT_PREFIXES[(pIdx + 1) % np];
    if (r2) r2.textContent = SLOT_NAMES[aIdx];
    if (r2p) r2p.textContent = SLOT_NAMES[(aIdx - 1 + na) % na];
    if (r2n) r2n.textContent = SLOT_NAMES[(aIdx + 1) % na];
    if (r3) r3.textContent = SLOT_SUFFIXES[sIdx];
    if (r3p) r3p.textContent = SLOT_SUFFIXES[(sIdx - 1 + ns) % ns];
    if (r3n) r3n.textContent = SLOT_SUFFIXES[(sIdx + 1) % ns];
  }
  // 拉霸/摩天輪音效（v1.65.4：遷入 PlatAudio 的 spin/wheelspin 事件——解鎖/中斷恢復/靜音跟隨全走殼級 PlatAudio；舊 platTone/platAC 第二引擎整組退役）
  function spinSound(totalMs) { // 滾動 tick 先密後疏（配合減速），落地叮噹兩聲
    try { if (window.PlatAudio) window.PlatAudio.play(totalMs >= 2000 ? 'wheelspin' : 'spin'); } catch (e) {}
  }
  function spinSlot(cb) {
    if (slotTimer) return;
    spinSound(1150);
    var body = $('slot-body'), el = $('slot-display'), lever = $('slot-lever');
    var t0 = Date.now();
    if (body) body.classList.add('slot-spinning');
    if (el) el.classList.add('slot-spinning');
    if (lever) { lever.classList.add('is-pulled'); setTimeout(function () { lever.classList.remove('is-pulled'); }, 260); }
    var pIdx = 0, aIdx = 0, sIdx = 0;
    (function tick() {
      pIdx = Math.floor(Math.random() * SLOT_PREFIXES.length);
      aIdx = Math.floor(Math.random() * SLOT_NAMES.length);
      sIdx = Math.floor(Math.random() * SLOT_SUFFIXES.length);
      setReelVals(pIdx, aIdx, sIdx);
      slotName = (SLOT_PREFIXES[pIdx] + SLOT_NAMES[aIdx] + SLOT_SUFFIXES[sIdx]).slice(0, 12);
      if (el) el.textContent = slotName;
      var elapsed = Date.now() - t0;
      if (elapsed < 1150) slotTimer = setTimeout(tick, 50 + (elapsed / 1150) * 160);
      else {
        slotTimer = null;
        if (body) { body.classList.remove('slot-spinning'); body.classList.add('slot-land'); setTimeout(function () { body.classList.remove('slot-land'); }, 350); }
        if (el) { el.classList.remove('slot-spinning'); el.classList.add('slot-land'); setTimeout(function () { el.classList.remove('slot-land'); }, 350); }
        var inp = $('lob-name'); if (inp) inp.value = slotName;
        updateLobPreviewName();
        if (cb) cb();
      }
    })();
  }

  // ---------- 訊息傳送 ----------
  Net.myUid = myUid();
  function platSend(conn, obj) { if (!conn) return; var m = { __plat: 1 }; for (var k in obj) m[k] = obj[k]; if (Net.isHost && (m.kind === 'roster' || m.kind === 'pong' || m.kind === 'launch')) m.now = Date.now(); /* 房主時間戳：來賓據此校正時鐘偏移（D-05） */ try { conn.send(m); } catch (e) {} }
  function platBroadcast(obj, exceptPid) {
    for (var pid in Net.conns) { if (pid !== exceptPid) platSend(Net.conns[pid], obj); }
  }
  function platToHost(obj) { var c = Net.conns[Net.hostPid]; if (c) platSend(c, obj); }
  window.__PLAT_TOAST = platToast;
  function platToast(msg) {
    var el = $('plat-toast');
    if (!el) {
      el = document.createElement('div'); el.id = 'plat-toast'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite'); // 狀態播報（稽核 F-01 快修：toast 是全平台的狀態通知通道）
      el.style.cssText = 'position:fixed;left:50%;bottom:118px;transform:translateX(-50%);z-index:100001;background:rgba(255,250,240,.97);color:#1e293b;font-weight:900;font-size:14px;padding:10px 18px;border-radius:999px;border:3px solid #1e293b;box-shadow:4px 4px 0 #1e293b;pointer-events:none;transition:opacity .3s;display:none;max-width:92vw;text-align:center'; // v1.79.0：通知卡換紙面＋硬邊框硬陰影（design_system），位置/時序不變
      var sp = document.createElement('span'); sp.id = 'plat-toast-text'; el.appendChild(sp);
      document.body.appendChild(el);
    }
    var span = el.querySelector('span');
    if (!span) { span = document.createElement('span'); el.appendChild(span); }
    clearTimeout(platToast._t); clearTimeout(platToast._t2);
    // v1.55.0 Toast 升級：隱藏中（或退場淡出中）→ 由下 rise 升入＋settle 落定（.plat-toast-in 的 keyframes 全程合併 translate(-50%) 置中）；
    // 已可見時連續通知 → 文字走 PlatLite 滾換，不再整句瞬換（every change moves）
    var fresh = (el.style.display === 'none' || !el.style.display || el.style.opacity === '0');
    // v1.79.0：開頭框架 emoji→SVG、其餘跳脫（文案可能含暱稱，不整串 iconify）；同文不重播比照 PlatLite
    function paintToast() {
      var lead = (typeof platLeadIcon === 'function') ? platLeadIcon(msg) : null;
      span.innerHTML = lead ? (platIcon(lead.icon) + ' ' + pbEsc(lead.rest)) : pbEsc(msg);
      el._toastText = String(msg);
    }
    if (fresh) {
      paintToast();
      el.style.display = 'block'; el.style.opacity = '1';
      el.classList.remove('plat-toast-in'); void el.offsetWidth; el.classList.add('plat-toast-in');
    } else {
      el.style.opacity = '1';
      if (el._toastText !== String(msg)) { paintToast(); try { span.classList.remove('plat-lite-in'); void span.offsetWidth; span.classList.add('plat-lite-in'); } catch (e) {} }
    }
    platToast._t = setTimeout(function () { el.style.opacity = '0'; platToast._t2 = setTimeout(function () { el.style.display = 'none'; el.classList.remove('plat-toast-in'); }, 320); }, 3600);
  }
  function platDistribute(obj, fromPid) {
    if (Net.isHost) platBroadcast(obj, fromPid); else platToHost(obj);
  }

  // ---------- 段位滑動指示片（v1.61.0 K1）：量測 selected 項 rect、在容器內絕對定位 pill 滑過去 ----------
  // memo 以 key 記上一位置：innerHTML 重建後 pill 是新元素，有舊位置→從舊位置啟用 transition 滑入（retarget 天然成立）；首次（無 memo）直接定位不播。
  var platSegMemo = {};
  // 版面定稿再量測（v1.65.2）：PlatSeg 的一次性量測可能落在暫態版面上（Tailwind Play CDN 工具類尚未生成、字體/捲軸未定——
  // 按鈕先以全寬堆疊排版，pill 吃下全寬幾何後凍結，定稿後永不校正＝數獨難度格黃條穿出卡片）。量測後以 50/250/700ms 三探針
  // 重量：與上次目標幾何不同才以無過渡 snap 校正並更新 memo（滑動中的合法過渡目標與量測一致→不打斷）；元素已卸載/零尺寸靜默跳過。
  var platSegSettleT = {};
  function platSegSettle(key) {
    var rec = platSegMemo[key]; if (!rec || !rec.container) return;
    var container = rec.container; if (!container.isConnected) return;
    var el = (rec.selEl && rec.selEl.isConnected) ? rec.selEl : container.querySelector('[data-seg-on="1"], .seg-on, .lob-tab-on');
    if (!el) return;
    var pill = null;
    for (var i = 0; i < container.children.length; i++) { var ch = container.children[i]; if (ch.classList && ch.classList.contains('plat-seg-pill')) { pill = ch; break; } }
    if (!pill) return;
    var cr = container.getBoundingClientRect(), r = el.getBoundingClientRect();
    if (!(r.width > 0 && r.height > 0)) return; // 隱藏/未定版面：不 snap 到零，留給下一探針或下次呼叫
    var x = r.left - cr.left + (container.scrollLeft || 0), y = r.top - cr.top + (container.scrollTop || 0), w = r.width, h = r.height;
    if (Math.abs(x - rec.x) <= 1 && Math.abs(y - rec.y) <= 1 && Math.abs(w - rec.w) <= 1 && Math.abs(h - rec.h) <= 1) return;
    pill.style.transition = 'none';
    pill.style.width = w + 'px'; pill.style.height = h + 'px';
    pill.style.transform = 'translate(' + x + 'px,' + y + 'px)';
    platSegMemo[key] = { x: x, y: y, w: w, h: h, el: pill, container: container, selEl: el, color: rec.color, from: { x: x, y: y, w: w, h: h }, at: Date.now() };
  }
  function platSegScheduleSettle(key) {
    var old = platSegSettleT[key]; if (old) old.forEach(clearTimeout);
    platSegSettleT[key] = [50, 250, 700].map(function (ms) { return setTimeout(function () { try { platSegSettle(key); } catch (e) {} }, ms); });
  }
  window.PlatSeg = function (container, key, selEl, color) {
    if (!container || !selEl) return;
    var pill = null;
    for (var i = 0; i < container.children.length; i++) { var ch = container.children[i]; if (ch.classList && ch.classList.contains('plat-seg-pill')) { pill = ch; break; } }
    if (!pill) { pill = document.createElement('div'); pill.className = 'plat-seg-pill'; container.insertBefore(pill, container.firstChild); }
    if (color) pill.style.background = color;
    var op = selEl.style && selEl.style.opacity; if (op) pill.style.opacity = op;
    var cr = container.getBoundingClientRect(), r = selEl.getBoundingClientRect();
    var x = r.left - cr.left + (container.scrollLeft || 0), y = r.top - cr.top + (container.scrollTop || 0), w = r.width, h = r.height;
    var prev = platSegMemo[key];
    var slideFrom = null;
    if (prev && (prev.x !== x || prev.y !== y || prev.w !== w || prev.h !== h)) slideFrom = prev; // 選取改變：從上一位置滑
    else if (prev && prev.el !== pill && prev.from && (Date.now() - (prev.at || 0) < 210)) slideFrom = prev.from; // 重建打斷滑動中：從原起點重播，畫面不跳
    if (slideFrom) {
      pill.style.transition = 'none';
      pill.style.width = slideFrom.w + 'px'; pill.style.height = slideFrom.h + 'px';
      pill.style.transform = 'translate(' + slideFrom.x + 'px,' + slideFrom.y + 'px)';
      void pill.offsetWidth;
      pill.style.transition = 'transform 200ms cubic-bezier(0.22, 1, 0.36, 1), width 200ms cubic-bezier(0.22, 1, 0.36, 1), height 200ms cubic-bezier(0.22, 1, 0.36, 1)';
      pill.style.width = w + 'px'; pill.style.height = h + 'px';
      pill.style.transform = 'translate(' + x + 'px,' + y + 'px)';
      platSegMemo[key] = { x: x, y: y, w: w, h: h, el: pill, container: container, selEl: selEl, color: color, from: { x: slideFrom.x, y: slideFrom.y, w: slideFrom.w, h: slideFrom.h }, at: Date.now() };
      platSegScheduleSettle(key);
      return;
    }
    if (!prev || prev.el !== pill) {
      // 首次、或 innerHTML 重建後的新 pill 元素（位置沒變也要直接定位，否則新元素是 0×0 未定位）
      pill.style.transition = 'none';
      pill.style.width = w + 'px'; pill.style.height = h + 'px';
      pill.style.transform = 'translate(' + x + 'px,' + y + 'px)';
    }
    // 同一 pill 元素＋位置相同：什麼都不做——不能把先前換選時設的 200ms transition 洗回 'none'（殼每秒 tick 重渲染會打到這條）
    platSegMemo[key] = { x: x, y: y, w: w, h: h, el: pill, container: container, selEl: selEl, color: color, from: prev ? prev.from : null, at: prev ? prev.at : 0 };
    platSegScheduleSettle(key);
  };
  // 玩家色 → 淡色版（泡泡底）：與白色以 22% 混色；rainbow 用紫系淡底
  function platTint(color) {
    if (!color || color === 'rainbow') return '#f3e8ff';
    var m = /^#?([0-9a-f]{6})$/i.exec(color); if (!m) return '#e0f2fe';
    var n = parseInt(m[1], 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    function mix(c) { return Math.round(c * 0.22 + 255 * 0.78); }
    return 'rgb(' + mix(r) + ',' + mix(g) + ',' + mix(b) + ')';
  }

  // ---------- 聊天 ----------
  function chatScrollBottom(list, smooth) {
    if (!list) return;
    try { if (smooth) list.scrollTo({ top: list.scrollHeight, behavior: 'smooth' }); else list.scrollTop = list.scrollHeight; }
    catch (e) { list.scrollTop = list.scrollHeight; }
  }
  function appendChat(m) {
    var list = $('plat-chat-list'); if (!list) return;
    var d = document.createElement('div');
    // v1.61.0 K2 泡泡造型（使用者拍板推翻行列式）：列只負責對齊，泡泡本體承載內容與底色。
    if (m.sys) {
      d.className = 'plat-msg sys';
      var sb = document.createElement('span');
      // v1.79.0：系統通知換卡呈現——開頭框架 emoji→SVG、其餘文字節點（暱稱不 iconify、不注入）；
      // 重連/房主移交類加 notice 卡樣式＋data 錨點（行為/文案不變，只換呈現）
      var lead = (typeof platLeadIcon === 'function') ? platLeadIcon(m.text) : null;
      var notice = /接管|重連|移交/.test(String(m.text || '')) ? (/接管|移交/.test(String(m.text || '')) ? 'host-transfer' : 'reconnect') : null;
      sb.className = 'plat-bubble-sys' + (notice ? ' plat-notice-card' : '');
      if (notice) sb.setAttribute('data-plat-notice', notice);
      if (lead) { var ic = document.createElement('span'); ic.innerHTML = platIcon(lead.icon); sb.appendChild(ic); sb.appendChild(document.createTextNode(' ' + lead.rest)); }
      else sb.textContent = m.text;
      d.appendChild(sb);
    } else if (m.mine) {
      d.className = 'plat-msg mine';
      var mb = document.createElement('span'); mb.className = 'plat-bubble mine-b'; mb.style.background = platTint(m.color);
      mb.appendChild(document.createTextNode(m.text || ''));
      d.appendChild(mb);
    } else {
      d.className = 'plat-msg';
      var ob = document.createElement('span'); ob.className = 'plat-bubble';
      var who = document.createElement('span'); who.className = 'who'; who.textContent = m.name || '玩家';
      who.style.color = (m.color === 'rainbow') ? '#a855f7' : (m.color || '#1e293b');
      ob.appendChild(who);
      ob.appendChild(document.createTextNode(m.text || ''));
      d.appendChild(ob);
    }
    // 進場（P1 沿用＋K2 方向）：他人由左下、自己由右下、系統置中升入；300ms 後只移除「進場」class
    //（'mine' 是 K2 的常駐對齊 class、不再隨進場移除）。
    d.classList.add('plat-msg-in');
    if (m.mine) d.classList.add('in-r'); else if (!m.sys) d.classList.add('in-l');
    (function (node) { setTimeout(function () { node.classList.remove('plat-msg-in'); node.classList.remove('in-l'); node.classList.remove('in-r'); }, 300); })(d);
    list.appendChild(d);
    while (list.children.length > 120) list.removeChild(list.firstChild); // 保留上限（B-06：防刷屏讓 DOM 無界累積）
    chatScrollBottom(list, !!(Net.chatOpen && !Net.chatMin)); // 面板開著時平滑捲到底（被推著走）；關著時維持瞬跳（無人看）
    if (!m.sys && !m.mine && (!Net.chatOpen || Net.chatMin)) { Net.unread++; renderUnread(); }
  }
  function sysChat(text) { appendChat({ sys: true, text: text }); }
  function renderUnread() {
    var b = $('dock-chat-badge'); if (b) { b.style.display = Net.unread > 0 ? 'flex' : 'none'; window.PlatLite(b, Net.unread > 99 ? '99+' : Net.unread); }
    var u = $('plat-chat-unread'); if (u) { u.style.display = (Net.chatOpen && Net.chatMin && Net.unread > 0) ? 'inline-block' : 'none'; window.PlatLite(u, Net.unread > 99 ? '99+' : Net.unread); }
    if (window.PlatDock) window.PlatDock._emit();
  }
  function syncChatVis() { try { document.body.classList.toggle('plat-chat-vis', !!Net.chatOpen); } catch (e) {} } // v1.61.3：聊天可見狀態給 CSS 留白規則用（捲動內容讓位浮動聊天列）
  function openChat() {
    Net.chatOpen = true; Net.chatMin = false; Net.chatClosedInRoom = false; Net.unread = 0; renderUnread(); syncChatVis();
    if (document.body.getAttribute('data-view') !== 'lobby') syncRoomChatDock(false);
    var w = $('plat-chat'); if (w) { if (w._fadeT) { clearTimeout(w._fadeT); w._fadeT = null; } w.style.opacity = ''; w.style.display = 'block'; }
    platPopOpen($('plat-chat-panel'), '50% 100%', 'block', true); // v1.55.0：面板本體收編 popover 通則（由下微放大落定）
    $('plat-chat-body').style.display = 'flex'; var cm0 = $('plat-chat-min'); if (cm0) cm0.innerHTML = platIcon('chevDown'); // v1.79.0：收合鈕 SVG（混版防空）
    var list = $('plat-chat-list'); if (list) list.scrollTop = list.scrollHeight;
  }
  function closeChat() {
    Net.chatOpen = false; Net.chatClosedInRoom = true; syncChatVis();
    var ep = $('plat-chat-emojis'); if (ep) platPopClose(ep);
    var cp = $('plat-chat-panel');
    if (cp && cp.classList.contains('stitch-inline-chat')) {
      cp.style.display = 'none';
      return;
    }
    platPopClose(cp, function () { var w = $('plat-chat'); if (w && !Net.chatOpen) w.style.display = 'none'; }, true);
  }
  var lastChatSent = { text: '', at: 0 };
  function sendChat() {
    var inp = $('plat-chat-input'); var text = (inp.value || '').trim().slice(0, 200); if (!text || !Net.active) return; // 送出端也截斷（B-06，不只靠 HTML maxlength）
    var now = Date.now();
    if (text === lastChatSent.text && now - lastChatSent.at < 800) { inp.value = ''; return; } // v1.61.2 送出冪等：同文 800ms 內重入＝實機事件層重複派發（連按/長按 repeat/webview 二次派發），吞掉但照清輸入框；不同文與 800ms 後同文照常送
    lastChatSent = { text: text, at: now };
    inp.value = '';
    var ep = $('plat-chat-emojis'); if (ep && ep.style.display && ep.style.display !== 'none') platPopClose(ep);
    var m = { kind: 'chat', pid: Net.myPid, name: Net.me.name, color: Net.me.color, text: text };
    appendChat({ name: m.name, color: m.color, text: text, mine: true });
    platDistribute(m, Net.myPid);
  }

  // ---------- 大廳 UI ----------
  function lobbyMsg(t) { // F2：連線狀態字改滾換（同字不重播）；v1.79.0 開頭框架 emoji→SVG、其餘跳脫（不整串 iconify）
    var el = $('lob-msg'); if (!el) return;
    var str = String(t || '');
    if (el._lobMsgText === str) return;
    el._lobMsgText = str;
    var lead = (typeof platLeadIcon === 'function') ? platLeadIcon(str) : null;
    el.innerHTML = lead ? (platIcon(lead.icon) + ' ' + pbEsc(lead.rest)) : pbEsc(str);
    try { el.classList.remove('plat-lite-in'); void el.offsetWidth; el.classList.add('plat-lite-in'); } catch (e) {}
  }

  // ===== 禮物 Fly（審查第 3 輪 H3・純顯示層）：圖示沿小弧線飛向目標錨點；不碰任何連線/數值，動畫與狀態更新並行。
  // 錨點由各遊戲在玩家晶片上標 data-fly-uid、在自己的道具區標 data-fly-me；byUid 依遊戲 view 作用域查詢（三款共存同一文件）。
  // 同時最多 3 顆在飛（多出的合併略過，避免里程碑連發時滿屏亂飛）；prefers-reduced-motion 不播；錨點不存在/無尺寸就靜默跳過。
  var platFlyActive = 0;
  window.PlatFly = {
    byUid: function (game, uid) { try { return document.querySelector('#view-' + game + ' [data-fly-uid="' + uid + '"]'); } catch (e) { return null; } },
    me: function (game) { try { return document.querySelector('#view-' + game + ' [data-fly-me]'); } catch (e) { return null; } },
    fly: function (fromEl, toEl, icon) {
      try {
        if (!fromEl || !toEl || fromEl === toEl) return;
        if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        if (platFlyActive >= 3) return;
        var a = fromEl.getBoundingClientRect(), b = toEl.getBoundingClientRect();
        if ((!a.width && !a.height) || (!b.width && !b.height)) return;
        platFlyActive++;
        var el = document.createElement('div');
        el.className = 'plat-fly-icon';
        el.textContent = icon || '🎁';
        el.style.cssText = 'position:fixed;left:0;top:0;z-index:99990;pointer-events:none;font-size:26px;line-height:1;will-change:transform;filter:drop-shadow(0 3px 5px rgba(0,0,0,.3));';
        document.body.appendChild(el);
        var ax = a.left + a.width / 2 - 13, ay = a.top + a.height / 2 - 13;
        var bx = b.left + b.width / 2 - 13, by = b.top + b.height / 2 - 13;
        var dx = bx - ax, dy = by - ay;
        var lift = Math.min(90, Math.max(28, Math.abs(dx) * 0.16 + 22));
        var anim = null;
        try {
          anim = el.animate([
            { transform: 'translate(' + ax + 'px,' + ay + 'px) scale(1)', opacity: 1 },
            { transform: 'translate(' + (ax + dx * 0.5) + 'px,' + (ay + dy * 0.5 - lift) + 'px) scale(1.18)', opacity: 1, offset: 0.55 },
            { transform: 'translate(' + bx + 'px,' + by + 'px) scale(0.92)', opacity: 1 }
          ], { duration: 520, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
        } catch (e) {}
        var done = function () { if (el.parentNode) el.parentNode.removeChild(el); platFlyActive--; };
        if (anim && anim.finished && anim.finished.then) anim.finished.then(done, done); else setTimeout(done, 560);
      } catch (err) {}
    }
  };
  function setLobMode(mode) {
    Net.lobMode = (mode === 'join') ? 'join' : 'create';
    var jr = $('lob-joinrow'); if (jr) jr.style.display = (Net.lobMode === 'join') ? 'inline-flex' : 'none';
    var bCreate = $('lob-go-create'), bJoin = $('lob-go-join');
    if (bCreate) bCreate.classList.toggle('is-on', Net.lobMode === 'create');
    if (bJoin) bJoin.classList.toggle('is-on', Net.lobMode === 'join');
    var cf = $('lob-confirm');
    if (cf) cf.textContent = (Net.lobMode === 'join') ? '加入房間並進入 →' : '建立房間並進入 →';
  }
  function showStep(s) {
    var ent = $('lob-step-entry'); if (ent) ent.style.display = 'none';
    var nk = $('lob-step-nick'); if (nk) nk.style.display = (s === 'room') ? 'none' : 'block';
    var rm = $('lob-step-room'); if (rm) rm.style.display = (s === 'room') ? 'block' : 'none';
    var outer = $('lob-outer-frame');
    if (outer) {
      outer.classList.toggle('stitch-room-outer', s === 'room');
      outer.style.maxWidth = (s === 'room') ? '1080px' : '1024px';
    }
    if (s === 'room') {
      Net.chatClosedInRoom = false;
    } else {
      if (window.__PLAT_RESCUE_ROOM) window.__PLAT_RESCUE_ROOM();
      setLobMode(Net.lobMode || 'create');
      refreshRejoin();
      Net.colorPicked = false;
      renderColors();
      updateLobPreviewName();
    }
    rejoinBusy(false);
  }
  function hubVisible() { var rm = $('lob-step-room'); return !!(rm && rm.style.display === 'block' && Net.active && !Net.inMatch); }
  // 回到房間鈕：先灰色探測房間還在不在，找到 → 亮藍色可點；房主同房號重開 → 綠色；找不到 → 灰色「房間已失效」。
  var REJOIN_ON = 'stitch-btn-lg w-full mt-4 py-2.5 px-4 text-sm md:text-base flex items-center justify-center gap-2 text-[#1e293b]';
  var REJOIN_OFF = 'w-full mt-4 py-2.5 px-4 rounded-xl border-2 border-slate-300 bg-slate-200 text-slate-500 font-black text-sm md:text-base flex items-center justify-center gap-2 cursor-not-allowed';
  var rejoinProbe = { code: null, state: 'idle', at: 0 }; // state: idle|probing|alive|dead
  var rejoinBusyOn = false;
  function refreshRejoin() {
    var rc = storeGet('plat_room');
    var b = $('lob-rejoin'); if (!b) return;
    if (!rc || Net.active) { b.style.display = 'none'; return; }
    b.style.display = 'flex';
    var fresh = rejoinProbe.code === rc && rejoinProbe.state !== 'idle' && (Date.now() - rejoinProbe.at < 20000);
    if (!fresh && rejoinProbe.state !== 'probing' && !Net.peer) probeRoom(rc);
    else renderRejoinBtn();
  }
  window.__PLAT_REFRESH_REJOIN = refreshRejoin;
  function renderRejoinBtn() {
    var b = $('lob-rejoin'); if (!b || rejoinBusyOn) return;
    var rc = storeGet('plat_room');
    if (!rc || Net.active) { b.style.display = 'none'; return; }
    b.style.display = 'flex';
    if (rejoinProbe.code === rc && rejoinProbe.state === 'alive') {
      b.disabled = false; b.className = REJOIN_ON; b.style.background = '#60a5fa';
      b.innerHTML = platIconify('↩ 回到房間') + ' <span id="lob-rejoin-code" style="font-family:var(--plat-font-mono)">' + pbEsc(rc) + '</span>';
    } else if (rejoinProbe.code === rc && rejoinProbe.state === 'dead') {
      if (storeGet('plat_room_role') === 'host' && rc === storeGet('plat_code')) {
        b.disabled = false; b.className = REJOIN_ON; b.style.background = '#4ade80';
        b.innerHTML = platIconify('🏠 用同房號重開房間') + ' <span id="lob-rejoin-code" style="font-family:var(--plat-font-mono)">' + pbEsc(rc) + '</span>';
      } else {
        b.disabled = true; b.className = REJOIN_OFF; b.style.background = '';
        b.innerHTML = platIconify('🚫 房間已失效') + ' (<span id="lob-rejoin-code" style="font-family:var(--plat-font-mono)">' + pbEsc(rc) + '</span>)';
      }
    } else {
      b.disabled = true; b.className = REJOIN_OFF + ' animate-pulse'; b.style.background = '';
      b.innerHTML = platIconify('🔍 正在尋找房間') + ' <span id="lob-rejoin-code" style="font-family:var(--plat-font-mono)">' + pbEsc(rc) + '</span>…';
    }
  }
  function probeRoom(code) {
    rejoinProbe = { code: code, state: 'probing', at: Date.now() };
    renderRejoinBtn();
    var done = false, pp = null;
    var finish = function (alive) {
      if (done) return; done = true;
      clearTimeout(timer);
      try { if (pp) pp.destroy(); } catch (e) {}
      if (rejoinProbe.code === code && rejoinProbe.state === 'probing') { rejoinProbe.state = alive ? 'alive' : 'dead'; rejoinProbe.at = Date.now(); }
      renderRejoinBtn();
    };
    var timer = setTimeout(function () { finish(false); }, 5000);
    try {
      pp = new RealPeer();
      pp.on('open', function () {
        var c = pp.connect('yyh-tgsh-' + code + '-host');
        c.on('open', function () { finish(true); });
        c.on('error', function () { finish(false); });
      });
      pp.on('error', function () { finish(false); });
    } catch (e) { finish(false); }
  }
  function rejoinBusy(on) { // 回到房間鈕的按下回饋：連線中改字＋脈動＋禁用，避免使用者以為沒點到
    rejoinBusyOn = !!on;
    ['lob-rejoin'].forEach(function (id) {
      var b = $(id); if (!b) return;
      if (on) {
        if (!b._origHtml) b._origHtml = b.innerHTML;
        b.disabled = true; b.classList.add('animate-pulse'); b.innerHTML = platIconify('⏳ 正在連線…');
      } else if (b._origHtml) {
        b.disabled = false; b.classList.remove('animate-pulse'); b.innerHTML = b._origHtml; b._origHtml = null;
        refreshRejoin();
      }
    });
    if (on) { clearTimeout(rejoinBusy._t); rejoinBusy._t = setTimeout(function () { rejoinBusy(false); }, 20000); }
    else clearTimeout(rejoinBusy._t);
  }
  function doRejoin() {
    var rc = storeGet('plat_room'); if (!rc) return;
    if (Net.active) { window.PLAT_show('lobby'); return; } // 已在房間裡：直接回房間頁，不要重複入房
    window.PLAT_show('lobby');
    var savedName = storeGet('plat_name');
    if (!savedName) { // 尚無身份（第一次）才退回暱稱步，房號已預填
      setLobMode('join'); lobbyMsg(''); showStep('nick');
      $('lob-code').value = rc;
      return;
    }
    // 一鍵重連：暱稱/顏色/房號/角色都照舊，直接連線，不經暱稱步
    Net.me.name = savedName;
    var savedColor = storeGet('plat_color'); if (savedColor) Net.me.color = savedColor;
    lobbyMsg('⏳ 正在連線…');
    rejoinBusy(true);
    if (rejoinProbe.code === rc && rejoinProbe.state === 'alive') { $('lob-code').value = rc; joinRoom(); } // 房間還在（含已被接管）→ 以來賓身分回座
    else if (storeGet('plat_room_role') === 'host' && rc === storeGet('plat_code')) createRoom(); // 房間不在了＋自己是原房主 → 同房號重開
    else { $('lob-code').value = rc; joinRoom(); }
  }
  function showIdle() { showStep('entry'); }
  function renderLobby() {
    document.body.classList.toggle('plat-room-on', !!Net.active);
    // 未連線時若使用者正在暱稱步，不可把畫面踢回入口步（拉霸選色等 render 呼叫會踩到）
    if (!Net.active) { var nk = $('lob-step-nick'); if (!nk || nk.style.display !== 'block') showIdle(); return; }
    if (hubVisible()) hubRender();
    renderTournCards();
    renderTourn();
    renderInvite();
  }
  // ---------- 邀請連結＋QR（v1.51.0）：房主房號固定，連結＝房號的另一種寫法 ----------
  function inviteUrl() { try { return location.origin + location.pathname + '?room=' + Net.code; } catch (e) { return ''; } }
  function drawInviteQR(text) {
    var cv = $('hub-invite-qr'); if (!cv || typeof qrcode !== 'function' || !text) return;
    if (cv._qrText === text) return;
    cv._qrText = text;
    try {
      var qr = qrcode(0, 'M'); qr.addData(text); qr.make();
      var n = qr.getModuleCount(), ctx = (cv.getContext && cv.getContext('2d')); if (!ctx) return;
      var cell = cv.width / (n + 8); // 左右各 4 模組靜默區，掃描器才讀得到
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.fillStyle = '#1e293b';
      for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) if (qr.isDark(r, c)) ctx.fillRect(Math.floor((c + 4) * cell), Math.floor((r + 4) * cell), Math.ceil(cell), Math.ceil(cell));
    } catch (e) {}
  }
  function renderInvite() {
    var box = $('hub-invite'); if (!box) return;
    var on = !!(Net.active && Net.isHost && Net.code);
    box.style.display = on ? 'block' : 'none';
    if (!on) return;
    var url = inviteUrl(), inp = $('hub-invite-link');
    if (inp && inp.value !== url) inp.value = url;
    drawInviteQR(url);
  }
  // ---------- QR 掃碼加入（v1.82.0）：解出邀請連結/房號 → 填入並走既有暱稱步 ----------
  // 解析容忍：完整邀請 URL（?room=NNNN／#room=NNNN）、純 4 碼房號；其他文字回 null（續掃、不誤判雜訊裡的數字）。
  function parseRoomCode(text) {
    if (text === null || text === undefined) return null;
    var t = String(text).trim();
    if (!t) return null;
    if (/^\d{4}$/.test(t)) return t;
    var m = /[?&#]room=(\d{4})(?!\d)/i.exec(t);
    if (m) return m[1];
    try { var d = decodeURIComponent(t); if (d !== t) { m = /[?&#]room=(\d{4})(?!\d)/i.exec(d); if (m) return m[1]; } } catch (e) {}
    return null;
  }
  var qrScan = { gen: 0, stream: null, timer: null, detector: null, busy: false };
  function qrScanStatus(t, isErr) { var el = $('plat-qr-status'); if (!el) return; el.textContent = t; if (isErr) el.setAttribute('data-err', '1'); else el.removeAttribute('data-err'); }
  function stopQrScan(keepOverlay) {
    qrScan.gen++;
    if (qrScan.timer) { clearInterval(qrScan.timer); qrScan.timer = null; }
    if (qrScan.stream) {
      try { qrScan.stream.getTracks().forEach(function (tr) { try { tr.stop(); } catch (e) {} }); } catch (e) {}
      qrScan.stream = null;
    }
    qrScan.detector = null; qrScan.busy = false;
    var v = $('plat-qr-video'); if (v) { try { v.pause(); } catch (e) {} try { v.srcObject = null; } catch (e) {} }
    var ov = $('plat-qr-scan'); if (ov && !keepOverlay) ov.style.display = 'none';
  }
  function qrScanFail(msg) { // 相機被擋/無相機/非 https/解碼不可用：停掉相機並留在 overlay 顯示紅字降級訊息
    var ov = $('plat-qr-scan');
    stopQrScan(!!ov);
    if (ov) ov.style.display = 'flex';
    qrScanStatus(msg + '，請手動輸入房號', true);
    setLobMode('join');
    showStep('nick');
    lobbyMsg('⚠️ ' + msg + '，請手動輸入房號');
    var inp = $('lob-code'); if (inp && !ov) { try { inp.focus(); inp.select(); } catch (e) {} }
  }
  function qrScanSuccess(code) {
    stopQrScan();
    if (window.PLAT_show) window.PLAT_show('lobby');
    setLobMode('join');
    showStep('nick');
    var inp = $('lob-code'); if (inp) inp.value = code;
    lobbyMsg('已掃到房號 ' + code + '，確認暱稱後進房');
    var nameInp = $('lob-name'); if (nameInp && !nameInp.value) { try { nameInp.focus(); } catch (e) {} }
  }
  function qrScanTick(gen) {
    if (gen !== qrScan.gen || qrScan.busy) return;
    var v = $('plat-qr-video'); if (!v) return;
    if (qrScan.detector) { // 原生 BarcodeDetector 優先
      qrScan.busy = true;
      var pr;
      try { pr = qrScan.detector.detect(v); } catch (e) { pr = null; qrScan.detector = null; }
      if (pr && pr.then) {
        pr.then(function (codes) {
          qrScan.busy = false;
          if (gen !== qrScan.gen) return;
          if (codes) for (var i = 0; i < codes.length; i++) {
            var code = parseRoomCode(codes[i] && codes[i].rawValue);
            if (code) { qrScanSuccess(code); return; }
          }
          qrScanStatus('把朋友的邀請 QR 放進框裡');
        }, function () { qrScan.busy = false; qrScan.detector = null; if (!platJsQR && gen === qrScan.gen) qrScanFail('這台裝置無法解碼 QR'); });
        return;
      }
      qrScan.busy = false;
      if (!platJsQR) { qrScanFail('這台裝置無法解碼 QR'); return; }
    }
    // jsQR 後備（iOS Safari 等無 BarcodeDetector）：截一幀到 canvas 解碼
    if (!platJsQR) { qrScanFail('這台裝置無法解碼 QR'); return; }
    try {
      if (!v.videoWidth || !v.videoHeight) return;
      var cv = $('plat-qr-canvas'); if (!cv) return;
      var scale = Math.min(1, 640 / v.videoWidth);
      cv.width = Math.max(1, Math.round(v.videoWidth * scale));
      cv.height = Math.max(1, Math.round(v.videoHeight * scale));
      var ctx = cv.getContext && cv.getContext('2d'); if (!ctx) return;
      ctx.drawImage(v, 0, 0, cv.width, cv.height);
      var img = ctx.getImageData(0, 0, cv.width, cv.height);
      var res = platJsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' });
      var code2 = res ? parseRoomCode(res.data) : null;
      if (code2) qrScanSuccess(code2);
    } catch (e) { /* 單幀失敗續掃，不卡死 */ }
  }
  function startQrScan() {
    var ov = $('plat-qr-scan');
    if (!ov) { qrScanFail('掃碼畫面載入失敗'); return; } // 混版防空：舊頁面缺 overlay 不丟錯
    if (ov.style.display !== 'none' && qrScan.stream) return; // 已在掃，不重入
    if (typeof window !== 'undefined' && window.isSecureContext === false) { qrScanFail('掃碼需要 https 安全連線'); return; }
    var md = (typeof navigator !== 'undefined') ? navigator.mediaDevices : null;
    if (!md || typeof md.getUserMedia !== 'function') { qrScanFail('這台裝置沒有可用的相機'); return; }
    var gen = ++qrScan.gen;
    ov.style.display = 'flex';
    qrScanStatus('正在開啟相機…');
    var gum;
    try { gum = md.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false }); }
    catch (e) { qrScanFail('相機開啟失敗'); return; }
    if (!gum || !gum.then) { qrScanFail('相機開啟失敗'); return; }
    gum.then(function (stream) {
      if (gen !== qrScan.gen) { // 等待期間已被取消：立刻停掉所有 tracks，不留相機
        try { stream.getTracks().forEach(function (tr) { try { tr.stop(); } catch (e) {} }); } catch (e) {}
        return;
      }
      qrScan.stream = stream;
      var v = $('plat-qr-video');
      if (v) { try { v.srcObject = stream; } catch (e) {} try { var pp = v.play && v.play(); if (pp && pp.catch) pp.catch(function () {}); } catch (e) {} }
      qrScan.detector = null;
      try {
        if (typeof window.BarcodeDetector === 'function') qrScan.detector = new window.BarcodeDetector({ formats: ['qr_code'] });
      } catch (e) { qrScan.detector = null; }
      if (!qrScan.detector && !platJsQR) { qrScanFail('這台裝置無法解碼 QR'); return; }
      qrScanStatus('把朋友的邀請 QR 放進框裡', false);
      qrScan.timer = setInterval(function () { qrScanTick(gen); }, 180);
      qrScanTick(gen);
    }, function (err) {
      if (gen !== qrScan.gen) return;
      var name = err && err.name;
      if (name === 'NotAllowedError' || name === 'SecurityError') qrScanFail('相機權限被拒絕');
      else if (name === 'NotFoundError' || name === 'OverconstrainedError') qrScanFail('找不到可用的相機');
      else qrScanFail('相機開啟失敗');
    });
  }
  window.__PLAT_PARSE_ROOM_CODE = parseRoomCode;
  window.__PLAT_QR_SCAN = { start: startQrScan, stop: stopQrScan, parse: parseRoomCode };
  // ---------- 代表色摩天輪工廠（v1.22.0） ----------
  // 大廳與選色覆蓋層（遊戲名條點自己、名單編輯器）共用同一份實作，畫面與行為保證一致。
  // 動畫一律 JS 逐格（requestAnimationFrame）驅動：轉子轉的同時把每台車廂反向轉回正立（CSS animation 做不到）。
  // 狀態：idle（未決定：慢轉 12°/s、圓心「？」）／spin（加速→高速→緩停 2.8s、停在目標車廂）／
  //       rest（已決定靜止對位）／rainbow（持續自轉 90°/s＋車廂與圓心彩虹色相動畫）。
  // 選色一律靠轉（＋連按 5 次彩虹），沒有任何直接指定顏色的入口——使用者定案。
  var FERRIS_SPIN_MS = 2800;
  function createFerris(mount, opts) {
    opts = opts || {};
    var SEG = 360 / PLAT_COLORS.length;
    var wrap = document.createElement('div'); wrap.className = 'fw-wrap';
    wrap.innerHTML = '<div class="fw-pointer">▼</div><div class="fw-stand"><span class="fw-leg l"></span><span class="fw-leg r"></span><span class="fw-base"></span></div><div class="fw-wheel"></div><div class="fw-rotor"><span class="fw-ring r1"></span><span class="fw-ring r2"></span></div><div class="fw-hub"></div>';
    mount.appendChild(wrap);
    var wheel = wrap.querySelector('.fw-wheel'), rotor = wrap.querySelector('.fw-rotor'), hub = wrap.querySelector('.fw-hub');
    hub.style.fontSize = '30px'; hub.style.color = '#b45309';
    var cabs = [];
    PLAT_COLORS.forEach(function (c, i) {
      var b = document.createElement('button');
      b.className = 'wseg'; b.title = c; b.style.transform = 'rotate(' + (i * SEG) + 'deg)';
      b.setAttribute('data-lob-color', String(i));
      var arm = document.createElement('span'); arm.className = 'cab-arm';
      var cab = document.createElement('span'); cab.className = 'cab'; cab.style.background = c;
      b.appendChild(arm); b.appendChild(cab);
      b.onclick = function () { if (opts.onPress) opts.onPress(); else api.spin(null); };
      rotor.appendChild(b); cabs.push(cab);
    });
    var rot = 0, mode = 'rest', rafId = null, lastTs = 0, spinGen = 0, spinning = false;
    function applyRot() {
      rotor.style.transform = 'rotate(' + rot + 'deg)';
      for (var i = 0; i < cabs.length; i++) cabs[i].style.transform = 'translate(-50%, 0) rotate(' + (-(rot + i * SEG)) + 'deg)'; // 車廂繞「最頂端尖尖的指點（吊掛點，transform-origin 在車廂上方 8px）」保持正立——吊著轉，不是繞車廂中心轉（實體物理）
    }
    function loop(ts) {
      if (mode !== 'idle' && mode !== 'rainbow') { rafId = null; return; }
      if (lastTs) { rot += (ts - lastTs) / 1000 * (mode === 'rainbow' ? 90 : 12); applyRot(); if (mode === 'idle') followHub(); }
      lastTs = ts; rafId = requestAnimationFrame(loop);
    }
    function startLoop(m) { mode = m; lastTs = 0; if (!rafId) rafId = requestAnimationFrame(loop); }
    function stopLoop() { if (rafId) { cancelAnimationFrame(rafId); rafId = null; } if (mode === 'idle' || mode === 'rainbow') mode = 'rest'; }
    function paintHub(color, mark) {
      hub.classList.remove('plat-rainbow-anim'); hub.style.background = '';
      if (mark) { hub.style.background = '#fff7e0'; hub.textContent = mark; }
      else if (color === 'rainbow') { hub.classList.add('plat-rainbow-anim'); hub.textContent = ''; }
      else { hub.style.background = color || '#ccc'; hub.textContent = ''; }
    }
    // 車廂指點（吊掛點）角＝ i*SEG（.cab 的指點定位在分段起點角上）——停車一律對齊車廂的指點（最頂端尖尖）到指針下，指針指著尖尖、不壓線
    function cabinIdxAt(rotDeg) { var m = ((-(rotDeg) % 360) + 360) % 360; return Math.round(m / SEG) % PLAT_COLORS.length; }
    function visualRot() { // spin 中 rotor 由 CSS transition 驅動，JS 的 rot 是終點值——讀實際矩陣角才能跟色
      try { var t = getComputedStyle(rotor).transform; if (!t || t === 'none') return rot; var mm = t.match(/matrix\(([^)]+)\)/); if (!mm) return rot; var v = mm[1].split(','); return Math.atan2(parseFloat(v[1]), parseFloat(v[0])) * 180 / Math.PI; } catch (e) { return rot; }
    }
    function followHub() { paintHub(PLAT_COLORS[cabinIdxAt(visualRot())], ''); } // 旋轉時圓心跟著指針下的車廂變色（使用者定案：不要問號）
    function alignTo(idx) {
      var wantMod = ((360 - idx * SEG) % 360 + 360) % 360;
      var curMod = ((rot % 360) + 360) % 360;
      rot += ((wantMod - curMod) + 360) % 360;
      rotor.classList.remove('spinning'); applyRot();
    }
    var api = {
      el: wrap, hubEl: hub, rotorEl: rotor, wheelEl: wheel,
      isRainbow: function () { return mode === 'rainbow'; },
      isSpinning: function () { return spinning; },
      spin: function (onDone) {
        if (spinning) return;
        if (mode === 'rainbow') api.rainbowOff();
        stopLoop();
        spinning = true;
        // 顏色不可重複（使用者定案）：房裡已被別人占用的顏色不進落點池，轉盤照跑、最後停在剩下的顏色上（20 人時最後一人就只剩最後一色）
        var taken = (opts.getTaken ? (opts.getTaken() || []) : []);
        var avail = [];
        for (var ai = 0; ai < PLAT_COLORS.length; ai++) { if (taken.indexOf(PLAT_COLORS[ai]) < 0) avail.push(ai); }
        if (!avail.length) { for (var aj = 0; aj < PLAT_COLORS.length; aj++) avail.push(aj); }
        var idx = avail[Math.floor(Math.random() * avail.length)];
        var c = PLAT_COLORS[idx];
        var wantMod = ((360 - idx * SEG) % 360 + 360) % 360;
        var curMod = ((rot % 360) + 360) % 360;
        rot += 6 * 360 + (((wantMod - curMod) + 360) % 360); // 先加速衝 6 圈再緩停到目標車廂正中心
        var gen = ++spinGen;
        rotor.classList.add('spinning'); applyRot();
        var follow = function () { if (gen !== spinGen || !spinning) return; followHub(); requestAnimationFrame(follow); };
        requestAnimationFrame(follow);
        setTimeout(function () {
          if (gen !== spinGen) return; // 被彩虹觸發作廢
          spinning = false; rotor.classList.remove('spinning');
          if (onDone) onDone(c);
        }, FERRIS_SPIN_MS + 60);
      },
      pointerColor: function () { return PLAT_COLORS[cabinIdxAt(visualRot())]; },
      rainbowOn: function () {
        spinGen++; spinning = false; rotor.classList.remove('spinning');
        wrap.classList.add('rainbow-mode'); rotor.classList.add('is-rainbow');
        paintHub('rainbow', '');
        startLoop('rainbow');
      },
      rainbowOff: function () {
        wrap.classList.remove('rainbow-mode'); rotor.classList.remove('is-rainbow');
        stopLoop(); applyRot();
      },
      setUndecided: function () {
        spinGen++; spinning = false; rotor.classList.remove('spinning');
        if (mode === 'rainbow') api.rainbowOff();
        followHub(); // 不再顯示問號：未決定時也在轉，圓心直接跟著指針下的車廂變色
        startLoop('idle');
      },
      setDecided: function (color) {
        spinGen++; spinning = false; rotor.classList.remove('spinning');
        if (mode === 'rainbow' && color !== 'rainbow') api.rainbowOff();
        stopLoop();
        paintHub(color, '');
        var idx = PLAT_COLORS.indexOf(color);
        if (idx >= 0) alignTo(idx);
      },
      destroy: function () { spinGen++; stopLoop(); if (wrap.parentNode) wrap.parentNode.removeChild(wrap); }
    };
    applyRot();
    return api;
  }
  // ---------- 大廳摩天輪（工廠實例 #1） ----------
  var lobWheel = null;
  // 房裡其他人已占用的顏色（名稱與顏色都要不同——使用者定案）：選色落點與彩虹觸發都要避開
  function takenColorsForPicker() {
    var t = [];
    if (Net.active && Net.roster) Net.roster.forEach(function (p) { if ((p.uid || p.pid) !== Net.myUid && p.color && t.indexOf(p.color) < 0) t.push(p.color); });
    return t;
  }
  function getLobWheel() { if (!lobWheel) { var m = $('lob-wheel-wrap'); if (!m) return null; lobWheel = createFerris(m, { onPress: function () { spinColor(); }, getTaken: takenColorsForPicker }); } return lobWheel; }
  function settleLobbyColor(c) {
    Net.me.color = c; storeSet('plat_color', c);
    if (c === 'rainbow') storeSet('plat_rainbow', '1'); // 觸發即解鎖（房間編輯等舊路徑相容）
    Net.colorPicked = true;
    renderColors(); if (Net.active) renderLobby();
  }
  var PLAT_COLOR_NAMES = {
    '#E3002B': '緋紅', '#F35B00': '橘紅', '#FFC90E': '金黃', '#D7157A': '桃紅', '#E895C0': '櫻粉',
    '#007A61': '翡翠', '#87D300': '萊姆', '#C4D600': '檸檬綠', '#8DD1BF': '薄荷', '#616130': '橄欖',
    '#00538A': '深海藍', '#008CC1': '晴空藍', '#00C1D5': '青藍', '#79C8ED': '天藍', '#CDBB79': '麥金',
    '#41136A': '深紫', '#935CB9': '紫羅蘭', '#BCA8D1': '薰衣草', '#7A0026': '酒紅', '#BC7B70': '珊瑚棕'
  };
  function renderColors() {
    var w = getLobWheel(); if (!w) return;
    var dot = $('lob-color-dot'), pvDot = $('lob-preview-dot'), cname = $('lob-color-name');
    var isRainbow = w.isRainbow() || (Net.colorPicked && Net.me.color === 'rainbow');
    function paintDot(el) {
      if (!el) return;
      el.classList.remove('plat-rainbow-anim'); el.style.background = ''; el.textContent = '';
      if (isRainbow) el.classList.add('plat-rainbow-anim');
      else if (!Net.colorPicked) { el.style.background = '#e2e8f0'; el.textContent = '?'; }
      else el.style.background = Net.me.color || '#ccc';
    }
    paintDot(dot);
    paintDot(pvDot);
    if (cname) {
      if (isRainbow) cname.textContent = '🌈 彩虹驚喜';
      else if (!Net.colorPicked) cname.textContent = '未決定';
      else cname.textContent = PLAT_COLOR_NAMES[Net.me.color] || '已選色';
    }
    if (w.isRainbow()) return;
    if (!Net.colorPicked) w.setUndecided(); else w.setDecided(Net.me.color);
  }
  // 彩虹模式開關（快速連按選色鈕 5 次觸發；世代/回呼由工廠與 spinColor 的 colorSpinCb 接手）
  function triggerRainbow() {
    var w = getLobWheel(); if (!w || w.isRainbow()) return;
    if (takenColorsForPicker().indexOf('rainbow') >= 0) { platToast('🌈 彩虹已被其他玩家使用，自動轉一般選色'); spinColor(); return; } // 顏色不可重複：彩虹被占用就不觸發
    var f = colorSpinCb; colorSpinCb = null;
    colorSpinning = false;
    w.rainbowOn();
    settleLobbyColor('rainbow');
    lobbyMsg('🌈 彩虹模式！摩天輪轉起來了');
    if (f) f();
  }
  var colorPressTimes = [];
  function onColorButton() {
    var now = Date.now();
    colorPressTimes = colorPressTimes.filter(function (t) { return now - t <= 2800; });
    colorPressTimes.push(now);
    if (colorPressTimes.length >= 5) { colorPressTimes = []; triggerRainbow(); return; }
    spinColor();
  }
  var colorSpinning = false, colorSpinCb = null;
  function spinColor(cb) {
    var w = getLobWheel(); if (!w) { if (cb) cb(); return; }
    if (colorSpinning) { if (cb) colorSpinCb = cb; return; } // 按鈕不 disable：連按要計數觸發彩虹，重疊 spin 由此守衛擋下
    colorSpinning = true;
    spinSound(FERRIS_SPIN_MS);
    w.spin(function (c) { // 工廠 spin 在彩虹中會先退出彩虹再正常轉
      colorSpinning = false;
      settleLobbyColor(c);
      var f = colorSpinCb; colorSpinCb = null; if (f) f();
    });
    if (cb) colorSpinCb = cb;
  }
  // ---------- 選色覆蓋層（工廠實例 #2）：遊戲名條點自己、名單編輯器改色都開這一張 ----------
  // window.__PLAT_PICK_COLOR(currentColor, cb, opts)：定色 cb(顏色)、取消 cb(null)。
  // 從遊戲呼叫視為「改自己的代表色」：定色後走殼的身份路徑同步名單（opts.noIdentity 時只回傳顏色，給編輯器儲存流程自己送）。
  var pickCtx = null;
  function applyPickedSelfColor(c) {
    if (c === 'rainbow') storeSet('plat_rainbow', '1');
    if (Net.isHost && Net.active) {
      var entry = null; Net.roster.forEach(function (p) { if ((p.uid || p.pid) === Net.myUid) entry = p; });
      if (entry) { hubApplyIdentity(entry, entry.name, c); return; }
    }
    if (Net.active) platToHost({ kind: 'identity', name: Net.me.name, color: c });
    Net.me.color = c; storeSet('plat_color', c); updateDock();
  }
  window.__PLAT_PICK_COLOR = function (currentColor, cb, opts) {
    opts = opts || {};
    if (pickCtx) { if (cb) cb(null); return; }
    var ov = $('plat-pick'); if (!ov) { if (cb) cb(null); return; }
    ov.style.display = 'flex';
    var mount = $('plat-pick-wheel'); mount.innerHTML = '';
    var presses = [];
    var wheel = createFerris(mount, { onPress: function () { ovPress(); }, getTaken: takenColorsForPicker });
    wheel.setDecided(currentColor || PLAT_COLORS[0]);
    var ctx = pickCtx = { done: false };
    function finish(c) {
      if (ctx.done) return; ctx.done = true; pickCtx = null;
      ov.style.display = 'none'; wheel.destroy();
      if (c && !opts.noIdentity) applyPickedSelfColor(c);
      if (cb) cb(c);
    }
    function ovSpin() {
      if (wheel.isSpinning()) return;
      spinSound(FERRIS_SPIN_MS);
      wheel.spin(function (c) { finish(c); });
    }
    function ovPress() {
      var now = Date.now();
      presses = presses.filter(function (t) { return now - t <= 2800; });
      presses.push(now);
      if (presses.length >= 5) { presses = []; if (takenColorsForPicker().indexOf('rainbow') >= 0) { platToast('🌈 彩虹已被其他玩家使用，自動轉一般選色'); ovSpin(); return; } wheel.rainbowOn(); finish('rainbow'); return; }
      ovSpin();
    }
    $('plat-pick-spin').onclick = ovPress;
    $('plat-pick-close').onclick = function () { if (!wheel.isSpinning()) finish(null); };
  };
  function readIdentity() { return Net.me.name || ''; }

  // ---------- 房間框架（v1.11.0）：進房先到殼的房間頁，不載入任何遊戲 ----------
  // 分頁（數獨/數橋/錦標賽）＋各款自己的設定表單＋準備/觀戰都在殼層；房主按開始才 doLaunch 載入遊戲。
  var HUB_SIZES = [{ id: 4, name: '4×4 幼幼班' }, { id: 9, name: '9×9 標準' }, { id: 16, name: '16×16 史詩' }];
  var HUB_DIFFS = [{ id: 'easy', name: '簡單' }, { id: 'medium', name: '普通' }, { id: 'hard', name: '困難' }]; // v1.79.0：option 放不了 SVG，去色點 emoji（value 不變）
  var HUB_LEVELS = [{ id: 1, name: '5×5 幼幼班' }, { id: 2, name: '10×10 標準' }, { id: 3, name: '10×20 手機直式' }, { id: 4, name: '15×15 魔王' }, { id: 5, name: '20×20 史詩' }, { id: 'custom', name: '自訂尺寸' }];
  var HUB_MINES_SIZES = [{ id: 9, name: '9×9・10 雷' }, { id: 16, name: '16×16・40 雷' }, { id: 'custom', name: '自訂盤面' }];
  var HUB_AKARI_SIZES = [{ id: 7, name: '7×7・小' }, { id: 10, name: '10×10・中' }, { id: 12, name: '12×12・大' }];
  function hubDefaults() {
    return {
      sudoku: { mode: 'coop', sizeId: 9, diffId: 'medium', winnersCount: 3, allowWeapons: true, allowGifts: true, allowYellowHint: false, showNumbersInGodMode: false, allowOthersToPlayAgain: true, allowQuickFill: false, allowTraversal: false, weaponStartTime: 60, itemsOn: null, hintOn: null },
      hashi: { mode: 'coop', sizeId: 2, itemsEnabled: true, godNumbers: true, customW: 15, customH: 15, itemsOn: null, hintOn: null },
      mines: { mode: 'coop', sizeId: 9, allowItems: true, itemStartTime: 60, customW: 16, customH: 16, customMines: 40, itemsOn: null, hintOn: null },
      akari: { mode: 'coop', sizeId: 10, allowItems: true, itemStartTime: 60, itemsOn: null, hintOn: null }
    };
  }
  function ensureHub() {
    if (Net.hub) return Net.hub;
    var cfg = hubDefaults();
    try { var saved = JSON.parse(storeGet('plat_hub_cfg') || 'null'); if (saved) { for (var g in cfg) { if (saved[g]) { for (var k in cfg[g]) { if (saved[g][k] !== undefined) cfg[g][k] = saved[g][k]; } } } } } catch (e) {}
    var tp = null; try { tp = JSON.parse(storeGet('plat_tourn_policy') || 'null'); } catch (e) {}
    Net.hub = { ready: {}, spec: {}, cfg: cfg, enteredAt: 0, _accent: null, _wired: false, tournItemsOn: (tp && typeof tp.itemsOn === 'boolean') ? tp.itemsOn : null, tournHintOn: (tp && typeof tp.hintOn === 'boolean') ? tp.hintOn : null, tournPick: { count: 5, mode: 'custom', rounds: ['sudoku', 'hashi', 'mines', 'akari', 'sudoku'], specs: [null, null, null, null, null] } }; // v1.83.0：預設與舊版相同（5 局・自訂・四款輪替起頭・規格跟隨下方設定）
    return Net.hub;
  }
  function hubSaveCfg() { var H = ensureHub(); try { storeSet('plat_hub_cfg', JSON.stringify(H.cfg)); storeSet('plat_tourn_policy', JSON.stringify({ itemsOn: H.tournItemsOn, hintOn: H.tournHintOn })); } catch (e) {} }
  // v1.85.0 道具/提示政策：預設單人/合作=提示開道具關、對戰/錦標賽=道具開提示關，房主可改（全員同上限）。
  // cfg.itemsOn/hintOn 為 null 時跟隨模式預設；切換模式時歸 null（見 hubWire 模式鈕）。合作道具恆關（現行合作無道具不變，房主也開不了）。
  function hubPolicy(c) { var coop = !c || c.mode === 'coop'; return { items: !coop && (!c || c.itemsOn !== false), hint: (c && c.hintOn != null) ? !!c.hintOn : coop }; }
  function hubTournPolicy() { var H = ensureHub(); return { items: H.tournItemsOn !== false, hint: !!H.tournHintOn }; }
  function hubPolicyBroadcast() { var H = ensureHub(); platBroadcast({ kind: 'hubpolicy', itemsOn: H.tournItemsOn, hintOn: H.tournHintOn }); } // 附加式訊息：舊版來賓不認 kind 直接忽略、不崩
  function hubAccent() { return Net.roomTab === 'tourn' ? '#f59e0b' : (Net.armed.game === 'hashi' ? '#4ade80' : (Net.armed.game === 'mines' ? '#fb923c' : (Net.armed.game === 'akari' ? '#60a5fa' : '#ffcc00'))); }
  function hubGameMode(game) { var H = ensureHub(); return H.cfg[game].mode; }
  function hubStateBroadcast() { platBroadcast({ kind: 'hubstate', ready: ensureHub().ready, spec: ensureHub().spec }); }
  function hubCfgBroadcast(game) { platBroadcast({ kind: 'hubcfg', game: game, cfg: ensureHub().cfg[game] }); }
  // ---------- 錦標賽卡片式選關（v1.74.0 項4；v1.83.0 升級：1–20 站・每站規格・平均循環/隨機/自訂排程）----------
  // 協定（附加式混版相容）：pick 新增 mode/specs、tourn-setup cfg 新增 mode/stations，舊欄位（count/rounds/四款全域設定）原樣保留；
  // 每站規格在開局時烘進 launch 的 sess.settings/sizeId/diffId（舊版既有欄位），舊來賓不認新欄位也能照每站規格跟完賽程。
  // specs[i] = null（跟隨下方四款全域設定）或 { game, sizeId?, diffId? }（只記有改的欄位；game 標籤不符該站遊戲時不生效，切回自動恢復）。
  var TOURN_SEQ = ['sudoku', 'hashi', 'mines', 'akari'];
  var TOURN_ACC = { sudoku: '#ffcc00', hashi: '#4ade80', mines: '#fb923c', akari: '#60a5fa' }; // v1.80.0：主題色對齊 --plat-mines/--plat-akari token
  var TOURN_SHORT = { sudoku: '🔢 數獨', hashi: '🌉 數橋', mines: '💣 地雷', akari: '💡 美術燈' };
  var TOURN_MODES = ['rotate', 'random', 'custom'];
  function tournNearest(v, list, fallback) { var n = Number(v); if (isNaN(n)) return fallback; var best = list[0], bd = 1e9; list.forEach(function (x) { var d = Math.abs(x - n); if (d < bd) { bd = d; best = x; } }); return best; }
  function tournNormMinesCustom(c) { c = c && typeof c === 'object' ? c : {}; return hubMinesCustom({ customW: c.w != null ? c.w : c.customW, customH: c.h != null ? c.h : c.customH, customMines: c.mines != null ? c.mines : c.customMines }); }
  function tournNormHashiCustom(c) { c = c && typeof c === 'object' ? c : {}; var w = Math.max(5, Math.min(100, Math.round(Number(c.w != null ? c.w : c.customW) || 15))); var h = Math.max(5, Math.min(100, Math.round(Number(c.h != null ? c.h : c.customH) || 15))); return { w: w, h: h }; }
  function tournNormSpec(game, spec, fb) { // 具體規格正規化：不支援的值夾回支援範圍/最接近值，舊版規格或損毀訊息都不讓開局失敗
    spec = spec && typeof spec === 'object' ? spec : {}; fb = fb && typeof fb === 'object' ? fb : {};
    function pick(k) { return spec[k] != null && spec[k] !== '' ? spec[k] : fb[k]; }
    if (game === 'sudoku') return { sizeId: tournNearest(pick('sizeId'), [4, 9, 16], 9), diffId: ['easy', 'medium', 'hard'].indexOf(pick('diffId')) >= 0 ? pick('diffId') : 'medium' };
    if (game === 'hashi') { if (String(pick('sizeId')) === 'custom') return { sizeId: 'custom', custom: tournNormHashiCustom(spec.custom || fb.custom || fb) }; var hs = Number(pick('sizeId')); if (isNaN(hs)) hs = 2; return { sizeId: Math.max(1, Math.min(5, Math.round(hs))), custom: null }; }
    if (game === 'mines') { if (String(pick('sizeId')) === 'custom') return { sizeId: 'custom', custom: tournNormMinesCustom(spec.custom || fb.custom || fb) }; return { sizeId: tournNearest(pick('sizeId'), [9, 16], 9), custom: null }; }
    return { sizeId: tournNearest(pick('sizeId'), [7, 10, 12], 10) }; // akari
  }
  function tournNormPickSpec(spec) { // pick 層的「逐站覆寫」正規化：保留 game 標籤與有改的欄位，值先夾到支援範圍
    if (!spec || typeof spec !== 'object' || TOURN_SEQ.indexOf(spec.game) < 0) return null;
    var out = { game: spec.game };
    if (spec.sizeId != null && spec.sizeId !== '') out.sizeId = ((spec.game === 'mines' || spec.game === 'hashi') && String(spec.sizeId) === 'custom') ? 'custom' : tournNormSpec(spec.game, spec, {}).sizeId;
    if (spec.game === 'sudoku' && ['easy', 'medium', 'hard'].indexOf(spec.diffId) >= 0) out.diffId = spec.diffId;
    if (spec.game === 'mines' && out.sizeId === 'custom') out.custom = tournNormMinesCustom(spec.custom || {});
    if (spec.game === 'hashi' && out.sizeId === 'custom') out.custom = tournNormHashiCustom(spec.custom || {});
    return (out.sizeId != null || out.diffId) ? out : null;
  }
  function tournNormPick(raw) { // 任何來源（舊版房主無新欄位/損毀訊息）→ 安全 pick：站數夾 1–20、遊戲白名單、缺站以輪替補齊
    raw = raw && typeof raw === 'object' ? raw : {};
    var roundsIn = Array.isArray(raw.rounds) ? raw.rounds : [];
    var count = Math.round(Number(raw.count)) || roundsIn.length || 5;
    count = Math.max(1, Math.min(20, count));
    var rounds = [], specs = [];
    for (var i = 0; i < count; i++) {
      var g = roundsIn[i];
      if (TOURN_SEQ.indexOf(g) < 0) g = rounds.length ? TOURN_SEQ[(TOURN_SEQ.indexOf(rounds[rounds.length - 1]) + 1) % 4] : 'sudoku';
      rounds.push(g);
      specs.push(tournNormPickSpec(Array.isArray(raw.specs) ? raw.specs[i] : null));
    }
    return { count: count, mode: TOURN_MODES.indexOf(raw.mode) >= 0 ? raw.mode : 'custom', rounds: rounds, specs: specs };
  }
  function tournPickGet() {
    var H = ensureHub();
    if (!H.tournPick || !H.tournPick.rounds) H.tournPick = tournNormPick(null);
    var p = H.tournPick;
    if (TOURN_MODES.indexOf(p.mode) < 0) p.mode = 'custom';
    if (!Array.isArray(p.specs)) p.specs = [];
    while (p.specs.length < p.count) p.specs.push(null);
    return p;
  }
  function tournPickChanged() { renderTournCards(); if (Net.isHost && Net.active) platBroadcast({ kind: 'tournpick', pick: tournPickGet() }); }
  function tournPickSetCount(n) {
    var p = tournPickGet(); n = Math.round(Number(n));
    if (isNaN(n) || n < 1 || n > 20) return;
    p.count = n;
    if (p.mode === 'rotate') p.rounds = tournBuildRounds('alt-s', n); // 平均循環：改站數整串重排均分
    else { var r = p.rounds.slice(0, n); while (r.length < n) { var last = r.length ? r[r.length - 1] : 'akari'; r.push(TOURN_SEQ[(TOURN_SEQ.indexOf(last) + 1) % 4]); } p.rounds = r; }
    p.specs = p.specs.slice(0, n); while (p.specs.length < n) p.specs.push(null);
    tournPickChanged();
  }
  function tournPickSetRound(i, g) { var p = tournPickGet(); if (p.mode === 'random') return; if (i >= 0 && i < p.count && TOURN_SEQ.indexOf(g) >= 0) { p.rounds[i] = g; p.mode = 'custom'; tournPickChanged(); } } // 手動點卡＝自訂（平均循環下點卡自動轉自訂）
  function tournPickSetMode(m) { var p = tournPickGet(); if (TOURN_MODES.indexOf(m) < 0) return; p.mode = m; if (m === 'rotate') p.rounds = tournBuildRounds('alt-s', p.count); tournPickChanged(); }
  function tournPickRotate() { tournPickSetMode('rotate'); }
  function tournPickAdd(g) {
    var p = tournPickGet();
    if (TOURN_SEQ.indexOf(g) < 0 || p.count >= 20) return;
    p.rounds = p.rounds.slice(0, p.count);
    p.specs = p.specs.slice(0, p.count);
    p.rounds.push(g);
    p.specs.push(null);
    p.count = p.rounds.length;
    p.mode = 'custom';
    tournPickChanged();
  }
  function tournPickDel(idx) {
    var p = tournPickGet();
    if (p.count <= 1 || idx < 0 || idx >= p.count) return;
    p.rounds = p.rounds.slice(0, p.count);
    p.specs = p.specs.slice(0, p.count);
    p.rounds.splice(idx, 1);
    p.specs.splice(idx, 1);
    p.count = p.rounds.length;
    p.mode = 'custom';
    tournPickChanged();
  }
  function tournPickSetSpec(i, field, value) {
    var p = tournPickGet();
    if (p.mode === 'random' || i < 0 || i >= p.count) return;
    var game = p.rounds[i];
    var cur = p.specs[i] && p.specs[i].game === game ? { game: game, sizeId: p.specs[i].sizeId, diffId: p.specs[i].diffId, custom: p.specs[i].custom } : { game: game };
    if (value === '' || value == null) { delete cur[field]; if (field === 'sizeId') delete cur.custom; }
    else if (field === 'sizeId') {
      if ((game === 'mines' || game === 'hashi') && String(value) === 'custom') {
        cur.sizeId = 'custom';
        if (!cur.custom) cur.custom = game === 'hashi' ? tournNormHashiCustom(tournGlobalCfg('hashi')) : tournNormMinesCustom(tournGlobalCfg('mines'));
      } else {
        cur.sizeId = Number(value);
        delete cur.custom;
      }
    }
    else if (field === 'diffId') cur.diffId = value;
    else return;
    p.specs[i] = tournNormPickSpec(cur);
    tournPickChanged();
  }
  function tournPickSetCustom(i, field, value) {
    var p = tournPickGet();
    if (p.mode === 'random' || i < 0 || i >= p.count) return;
    var game = p.rounds[i];
    if (game !== 'hashi' && game !== 'mines') return;
    var cur = p.specs[i] && p.specs[i].game === game ? { game: game, sizeId: 'custom', custom: Object.assign({}, p.specs[i].custom || {}) } : { game: game, sizeId: 'custom', custom: {} };
    var base = game === 'hashi' ? tournNormHashiCustom(Object.assign({}, tournGlobalCfg('hashi'), cur.custom)) : tournNormMinesCustom(Object.assign({}, tournGlobalCfg('mines'), cur.custom));
    base[field] = Number(value);
    cur.custom = game === 'hashi' ? tournNormHashiCustom(base) : tournNormMinesCustom(base);
    p.specs[i] = tournNormPickSpec(cur);
    tournPickChanged();
  }
  function tournGlobalCfg(game) { var c = ensureHub().cfg[game]; return c && typeof c === 'object' ? c : {}; }
  function tournSpecText(game, spec) { // 具體規格的人話標籤（卡片摘要/跟隨下方提示）
    var s = tournNormSpec(game, spec, tournGlobalCfg(game));
    function nameOf(list, id) { for (var i = 0; i < list.length; i++) if (String(list[i].id) === String(id)) return list[i].name; return String(id); }
    if (game === 'sudoku') return nameOf(HUB_SIZES, s.sizeId) + '・' + nameOf(HUB_DIFFS, s.diffId);
    if (game === 'hashi') return s.sizeId === 'custom' && s.custom ? ('自訂 ' + s.custom.w + '×' + s.custom.h) : nameOf(HUB_LEVELS, s.sizeId);
    if (game === 'mines') return s.sizeId === 'custom' && s.custom ? ('自訂 ' + s.custom.w + '×' + s.custom.h + '・' + s.custom.mines + '雷') : nameOf(HUB_MINES_SIZES, s.sizeId);
    return nameOf(HUB_AKARI_SIZES, s.sizeId);
  }
  function tournSpecSelect(i, field, label, options, curVal, followName, editable) {
    var h = '<label class="flex-1 min-w-0 flex items-center gap-1 text-[10px] font-black text-slate-600"><span class="shrink-0">' + label + '</span>';
    h += '<select data-tspec="' + i + ':' + field + '"' + (editable ? '' : ' disabled') + ' class="flex-1 min-w-0 bg-white border-2 border-slate-800 rounded-lg px-1.5 py-1 text-[11px] font-black text-slate-800">';
    h += '<option value=""' + (curVal == null || curVal === '' ? ' selected' : '') + '>預設（' + esc(followName || '全域') + '）</option>';
    options.forEach(function (o) { h += '<option value="' + o.id + '"' + (String(curVal) === String(o.id) ? ' selected' : '') + '>' + o.name + '</option>'; });
    return h + '</select></label>';
  }
  function tournCardsHtml(editable) {
    var p = tournPickGet();
    var h = '';
    if (p.mode === 'rotate') h += '<div class="text-[11px] font-black text-amber-700 bg-amber-50 border-2 border-amber-300 rounded-lg px-2 py-1">平均循環：四款輪替均分，每關盤面/難度皆可獨立調整；點任一關遊戲即改為自訂。</div>';
    else if (p.mode === 'random') h += '<div class="text-[11px] font-black text-amber-700 bg-amber-50 border-2 border-amber-300 rounded-lg px-2 py-1">隨機排程：開賽時才決定每關遊戲，已為您展開下方四款全域預設，可調整每款的盤面與難度。</div>';
    for (var i = 0; i < p.count; i++) {
      var cur = p.rounds[i] || 'sudoku';
      var spec = p.specs[i] && p.specs[i].game === cur ? p.specs[i] : null;
      var isRandom = p.mode === 'random';
      h += '<div class="tourn-pick-card"><div class="flex items-center gap-1.5 mb-1.5"><span class="tourn-pick-stage shrink-0 whitespace-nowrap">第 ' + (i + 1) + ' 關</span>';
      if (isRandom) h += '<span class="text-xs font-black text-slate-500">● ' + platIconify('🎲 開賽隨機') + '</span>';
      else h += '<span class="text-xs font-black shrink-0 whitespace-nowrap" style="color:' + TOURN_ACC[cur] + '">● ' + platIconify(TOURN_SHORT[cur]) + '</span><span class="ml-auto text-[11px] font-bold text-slate-500 text-right">' + tournSpecText(cur, spec) + '</span>';
      if (editable && p.count > 1) h += '<button type="button" data-tdel="' + i + '" title="刪除此關" aria-label="刪除第 ' + (i + 1) + ' 關" class="plat-btn-hard plat-btn-hard-1 ml-1 shrink-0 w-6 h-6 rounded-md bg-rose-50 border-2 border-slate-800 text-rose-700 font-black text-xs leading-none flex items-center justify-center">×</button>';
      h += '</div><div class="flex gap-1">'; // v1.79.0：卡片硬邊框硬陰影＋遊戲圖示 SVG（_21/_22）
      for (var k = 0; k < TOURN_SEQ.length; k++) {
        var g = TOURN_SEQ[k], on = !isRandom && g === cur;
        h += '<button data-tpick="' + i + ':' + g + '"' + (editable && !isRandom ? '' : ' disabled') + ' class="plat-btn-hard plat-btn-hard-2 flex-1 min-w-0 whitespace-nowrap px-0.5 py-1.5 rounded-lg border-2 text-[10px] font-black" style="' + (on ? 'background:' + TOURN_ACC[g] + ';border-color:#1e293b;color:#1e293b' : 'background:#f8fafc;border-color:#cbd5e1;color:#94a3b8') + '">' + platIconify(TOURN_SHORT[g]) + '</button>';
      }
      h += '</div>';
      if (!isRandom) {
        var gc = tournGlobalCfg(cur);
        var effSpec = tournNormSpec(cur, spec, gc);
        h += '<div class="flex flex-wrap gap-1.5 mt-1.5">';
        if (cur === 'sudoku') {
          var sParts = tournSpecText(cur, { sizeId: gc.sizeId, diffId: gc.diffId }).split('・');
          h += tournSpecSelect(i, 'sizeId', '盤面', HUB_SIZES, spec && spec.sizeId, sParts[0], editable);
          h += tournSpecSelect(i, 'diffId', '難度', HUB_DIFFS, spec && spec.diffId, sParts[1] || '', editable);
        } else if (cur === 'hashi') {
          h += tournSpecSelect(i, 'sizeId', '盤面', HUB_LEVELS.map(function (l) { return { id: l.id, name: l.id === 'custom' ? '自訂尺寸（5–100）' : l.name }; }), spec && spec.sizeId, tournSpecText(cur, gc), editable);
        } else if (cur === 'mines') {
          h += tournSpecSelect(i, 'sizeId', '雷區', HUB_MINES_SIZES.map(function (l) { return { id: l.id, name: l.id === 'custom' ? '自訂盤面' : l.name }; }), spec && spec.sizeId, tournSpecText(cur, gc), editable);
        } else {
          h += tournSpecSelect(i, 'sizeId', '盤面', HUB_AKARI_SIZES, spec && spec.sizeId, tournSpecText(cur, gc), editable);
        }
        h += '</div>';
        if (cur === 'hashi' && effSpec.sizeId === 'custom') {
          var hc = effSpec.custom || tournNormHashiCustom(gc);
          h += '<div class="flex flex-wrap items-center gap-1.5 mt-1.5 bg-emerald-50 border-2 border-slate-800 rounded-lg px-2 py-1 text-[11px] font-black text-slate-700">';
          h += '<label class="flex items-center gap-1">寬<input type="number" min="5" max="100" value="' + hc.w + '" data-tspec-cust="' + i + ':w"' + (editable ? '' : ' disabled') + ' class="w-14 bg-white border-2 border-slate-800 rounded px-1 py-0.5 text-center font-black"></label>';
          h += '<label class="flex items-center gap-1">高<input type="number" min="5" max="100" value="' + hc.h + '" data-tspec-cust="' + i + ':h"' + (editable ? '' : ' disabled') + ' class="w-14 bg-white border-2 border-slate-800 rounded px-1 py-0.5 text-center font-black"></label>';
          h += '<span class="text-[10px] text-slate-500">5–100</span></div>';
        }
        if (cur === 'mines' && effSpec.sizeId === 'custom') {
          var mc = effSpec.custom || tournNormMinesCustom(gc);
          h += '<div class="flex flex-wrap items-center gap-1.5 mt-1.5 bg-orange-50 border-2 border-slate-800 rounded-lg px-2 py-1 text-[11px] font-black text-slate-700">';
          h += '<label class="flex items-center gap-1">寬<input type="number" min="8" max="30" value="' + mc.w + '" data-tspec-cust="' + i + ':w"' + (editable ? '' : ' disabled') + ' class="w-12 bg-white border-2 border-slate-800 rounded px-1 py-0.5 text-center font-black"></label>';
          h += '<label class="flex items-center gap-1">高<input type="number" min="8" max="24" value="' + mc.h + '" data-tspec-cust="' + i + ':h"' + (editable ? '' : ' disabled') + ' class="w-12 bg-white border-2 border-slate-800 rounded px-1 py-0.5 text-center font-black"></label>';
          h += '<label class="flex items-center gap-1">雷<input type="number" min="5" max="' + (mc.w * mc.h - 9) + '" value="' + mc.mines + '" data-tspec-cust="' + i + ':mines"' + (editable ? '' : ' disabled') + ' class="w-14 bg-white border-2 border-slate-800 rounded px-1 py-0.5 text-center font-black"></label>';
          h += '</div>';
        }
      }
      h += '</div>';
    }
    if (editable && p.count < 20) {
      h += '<div class="grid grid-cols-2 sm:grid-cols-4 gap-1.5 pt-1">';
      TOURN_SEQ.forEach(function (g2) {
        h += '<button type="button" data-tadd="' + g2 + '" class="plat-btn-hard plat-btn-hard-2 px-2 py-1.5 rounded-lg border-2 border-slate-800 font-black text-xs text-slate-900 flex items-center justify-center gap-1" style="background:' + TOURN_ACC[g2] + '">+ 加入' + esc(TOURN_SHORT[g2].replace(/^[^\u4e00-\u9fff]+/, '')) + '</button>';
      });
      h += '</div>';
    }
    return h;
  }
  var _tRenderCache = {};
  function tournSetHtml(id, html) { var el = $(id); if (!el) return null; if (_tRenderCache[id] !== html) { _tRenderCache[id] = html; el.innerHTML = html; } return el; } // 內容沒變不重建：下拉選單開著時不被 renderLobby 打斷
  function renderTournCards() {
    var p = tournPickGet();
    var gd = $('t-global-details'); if (gd && p.mode === 'random') gd.open = true;
    var ch = '';
    [3, 5, 7, 10].forEach(function (n) { ch += '<button data-tcount="' + n + '" class="plat-btn-hard plat-btn-hard-2 flex-1 min-w-0 whitespace-nowrap px-0.5 py-1.5 rounded-lg border-2 font-black text-xs" style="' + (p.count === n ? 'background:#f59e0b;border-color:#1e293b;color:#1e293b' : 'background:#ffffff;border-color:#cbd5e1;color:#94a3b8') + '">' + n + '</button>'; }); // 快捷鈕只放數字（390 窄欄＋站數下拉並排不擠）
    ch += '<select data-tcount-sel="1" aria-label="站數（1 到 20）" class="shrink-0 bg-white border-2 border-slate-800 rounded-lg px-1 py-1.5 text-sm font-black text-slate-800" style="width:74px">';
    for (var n2 = 1; n2 <= 20; n2++) ch += '<option value="' + n2 + '"' + (p.count === n2 ? ' selected' : '') + '>' + n2 + ' 站</option>';
    ch += '</select>';
    tournSetHtml('t-count-row', ch);
    var mh = '';
    [['rotate', '平均循環'], ['random', '隨機'], ['custom', '自訂']].forEach(function (m) { mh += '<button data-tmode="' + m[0] + '" class="plat-btn-hard plat-btn-hard-2 flex-1 min-w-0 whitespace-nowrap px-0.5 py-1.5 rounded-lg border-2 font-black text-xs" style="' + (p.mode === m[0] ? 'background:#f59e0b;border-color:#1e293b;color:#1e293b' : 'background:#ffffff;border-color:#cbd5e1;color:#94a3b8') + '">' + m[1] + '</button>'; });
    tournSetHtml('t-mode-row', mh); // 舊頁面無此元素時 tournSetHtml 防空跳過
    var lab = $('t-sched-label'); if (lab) lab.textContent = p.mode === 'random' ? '賽程（開賽時隨機決定）' : (p.mode === 'rotate' ? '賽程（四款輪替均分）' : '賽程（點卡片換該關遊戲）');
    tournSetHtml('t-cards', tournCardsHtml(true));
    var guestHtml = '<div class="text-xs font-black text-slate-500 flex items-center justify-between px-1"><span>賽程預覽</span><span class="px-2 py-0.5 rounded-md bg-slate-200 border border-slate-400 text-slate-700">來賓唯讀</span></div>' + tournCardsHtml(false);
    var guest = tournSetHtml('t-cards-guest', guestHtml);
    if (guest) guest.style.display = (!Net.isHost && Net.active && Net.roomTab === 'tourn' && !Net.tourn) ? 'flex' : 'none';
  }
  function hubMinesCustom(c) { // 地雷自訂規格 clamp（與遊戲端 clampCustomSpec 同界：寬 8–30、高 8–24、雷 5..格數−9，首點保護圈要留 9 格）
    var w = Math.max(8, Math.min(30, Math.round(Number(c.customW) || 16)));
    var h = Math.max(8, Math.min(24, Math.round(Number(c.customH) || 16)));
    var m = Math.max(5, Math.min(w * h - 9, Math.round(Number(c.customMines) || 40)));
    return { w: w, h: h, mines: m };
  }
  function hubLaunchCfg(game) {
    var H = ensureHub(), c = H.cfg[game];
    var pol = hubPolicy(c); // v1.85.0：道具總開關 AND 既有細項開關；hintOn 附加欄位同步全房
    if (game === 'sudoku') { var wt = Number(c.weaponStartTime); if (isNaN(wt)) wt = 60; wt = Math.max(0, Math.min(600, wt));
      return { mode: c.mode, sizeId: Number(c.sizeId) || 9, diffId: c.diffId || 'medium', hintOn: pol.hint, itemsOn: pol.items,
      brawl: { winnersCount: Number(c.winnersCount) || 3, allowWeapons: pol.items && c.allowWeapons !== false, allowGifts: pol.items && c.allowGifts !== false, hintOn: pol.hint, allowYellowHint: !!c.allowYellowHint, showNumbersInGodMode: !!c.showNumbersInGodMode, allowOthersToPlayAgain: c.allowOthersToPlayAgain !== false, allowQuickFill: !!c.allowQuickFill, allowTraversal: !!c.allowTraversal, hideAnswers: true, weaponStartTime: wt } }; }
    if (game === 'mines') { var wt2 = Number(c.itemStartTime); if (isNaN(wt2)) wt2 = 60; wt2 = Math.max(0, Math.min(600, wt2));
      if (String(c.sizeId) === 'custom') return { mode: c.mode, sizeId: 'custom', custom: hubMinesCustom(c), allowItems: pol.items && c.allowItems !== false, itemStartTime: wt2, hintOn: pol.hint, itemsOn: pol.items, brawl: {} }; // 自訂盤：sizeId 保持字串 'custom'（Number() 會變 NaN 被吞成 9），規格走 custom 欄位給遊戲註冊
      return { mode: c.mode, sizeId: Number(c.sizeId) || 9, allowItems: pol.items && c.allowItems !== false, itemStartTime: wt2, hintOn: pol.hint, itemsOn: pol.items, brawl: {} }; }
    if (game === 'akari') { var wt3 = Number(c.itemStartTime); if (isNaN(wt3)) wt3 = 60; wt3 = Math.max(0, Math.min(600, wt3));
      return { mode: c.mode === 'coop' ? 'coop' : 'race', sizeId: [7, 10, 12].indexOf(Number(c.sizeId)) >= 0 ? Number(c.sizeId) : 10, allowItems: pol.items && c.allowItems !== false, itemStartTime: wt3, hintOn: pol.hint, itemsOn: pol.items, brawl: {} }; }
    return { mode: c.mode, sizeId: c.sizeId === 'custom' ? 'custom' : (Number(c.sizeId) || 2), customW: Math.max(5, Math.min(100, Number(c.customW) || 15)), customH: Math.max(5, Math.min(100, Number(c.customH) || 15)), hintOn: pol.hint, itemsOn: pol.items, brawl: { itemsEnabled: pol.items && c.itemsEnabled !== false, godNumbers: c.godNumbers !== false, hintOn: pol.hint } };
  }
  function hubSpecUids() { var H = ensureHub(); return Net.roster.filter(function (p) { return !!H.spec[p.uid || p.pid]; }).map(function (p) { return p.uid || p.pid; }); }
  function hubRacers() { var H = ensureHub(); return Net.roster.filter(function (p) { return !H.spec[p.uid || p.pid]; }); }
  function hubSpec() {
    var H = ensureHub();
    var game = Net.armed.game, c = H.cfg[game] || hubDefaults()[game] || hubDefaults().sudoku; // cfg 缺遊戲（舊版存檔/異常狀態）也不能讓房間頁掛掉
    var brawl = c.mode === 'brawl' || c.mode === 'race';
    var tournSetup = Net.roomTab === 'tourn' && !Net.tourn; // 錦標賽設定階段：準備與開始比照其他競速模式（v1.48.0 統一；原本錦標賽沒有準備步驟、房主在設定面板直接開賽，跟其他模式不一樣）
    var tournActive = Net.roomTab === 'tourn' && !!Net.tourn;
    if (tournSetup) brawl = true; else if (tournActive) brawl = false;
    var racers = hubRacers();
    var allReady = racers.length > 0 && racers.every(function (p) { return !!p.host || !!H.ready[p.uid || p.pid]; });
    var waited = H.enteredAt ? (Date.now() - H.enteredAt) : 0;
    var waitLeft = Math.max(0, (window.PLAT_START_WAIT_MS || 60000) - waited);
    var canStart = racers.length >= 2 && (!brawl || allReady || waitLeft <= 0);
    var players = Net.roster.map(function (p) {
      var key = p.uid || p.pid, isSpec = !!H.spec[key];
      var badge = null;
      if (isSpec) badge = { kind: 'spec', text: '👁️ 觀戰' };
      else if (p.host) badge = { kind: 'ready', text: '👑 房主' };
      else if (brawl) badge = H.ready[key] ? { kind: 'ready', text: '✅ 已準備' } : { kind: '', text: '未準備' };
      var editing = H._idEdit === key;
      return { key: key, name: p.name, color: p.color, isMe: key === Net.myUid, isHost: !!p.host, online: p.offline ? false : true, badge: badge,
        editable: !!(Net.isHost || key === Net.myUid), editing: editing,
        editName: editing ? (H._idName != null ? H._idName : p.name) : '', editColor: editing ? (H._idColor || p.color) : '',
        editRainbow: !!(editing && key === Net.myUid && storeGet('plat_rainbow') === '1') };
    });
    var start = null, waitingText = null;
    if (tournActive) { start = null; waitingText = null; }
    else if (tournSetup && Net.isHost) {
      var tNote = null;
      if (racers.length < 2) tNote = '等待選手加入（至少 2 位）…';
      else if (!allReady && waitLeft > 0) tNote = '等待全員準備（或 ' + Math.ceil(waitLeft / 1000) + ' 秒後開放開始）';
      start = { label: '🏆 開賽（全員進第 1 局）', disabled: !(racers.length >= 2 && (allReady || waitLeft <= 0)), note: tNote };
    }
    else if (Net.isHost) {
      var note = null;
      if (racers.length < 2) note = '等待選手加入（至少 2 位）…';
      else if (brawl && !allReady && waitLeft > 0) note = '等待全員準備（或 ' + Math.ceil(waitLeft / 1000) + ' 秒後開放開始）';
      start = { label: brawl ? '⚔️ 開始大亂鬥' : '🤝 開始合作', disabled: !canStart, note: note };
    } else waitingText = '等待房主開始…';
    var myIsSpec = !!H.spec[Net.myUid];
    return {
      title: '🏠 房間', code: Net.code, players: players,
      myReady: (brawl && !myIsSpec) ? !!H.ready[Net.myUid] : null,
      mySpectator: (!tournActive) ? myIsSpec : null,
      start: start, waitingText: waitingText, showRefresh: false
    };
  }
  function hubModeBtns(game, mode, cur) {
    var dis = Net.isHost ? '' : ' disabled';
    var on = 'background:#ffcc00;color:#1e293b;border:2px solid #1e293b;box-shadow:1px 1px 0 #1e293b';
    var off = 'background:#e2e8f0;color:#64748b;border:2px solid #cbd5e1';
    return '<button type="button" data-hub-mode="' + mode + '" data-hub-game="' + game + '"' + dis + ' class="px-2 py-1 rounded-lg font-black text-xs cursor-pointer whitespace-nowrap disabled:opacity-55" style="' + (cur === mode ? on : off) + '">' + (mode === 'coop' ? '多人合作' : '多人對戰') + '</button>';
  }
  function hubSel(game, key, val, opts) {
    var dis = Net.isHost ? '' : ' disabled';
    var h = '<select data-hub-key="' + key + '" data-hub-game="' + game + '"' + dis + ' class="flex-1 bg-white border-2 border-slate-800 rounded p-1.5 font-black text-slate-700 outline-none">';
    opts.forEach(function (o) { h += '<option value="' + o.id + '"' + (String(o.id) === String(val) ? ' selected' : '') + '>' + esc(o.name) + '</option>'; });
    return h + '</select>';
  }
  function hubChk(game, key, val, label) {
    var dis = Net.isHost ? '' : ' disabled';
    return '<label class="flex items-center justify-between font-bold text-slate-700 text-sm py-0.5"><span>' + platIconify(label) + '</span><input type="checkbox" data-hub-key="' + key + '" data-hub-game="' + game + '"' + (val ? ' checked' : '') + dis + ' class="w-5 h-5 accent-purple-500"></label>';
  }
  // v1.85.0 政策列（四款同形式）：道具（總開關）＋提示（每局每人 5 次、冷卻 20 秒）；合作道具恆關停用並註明
  function hubPolicyHtml(game, c) {
    var pol = hubPolicy(c), coop = c.mode === 'coop';
    var dis = Net.isHost ? '' : ' disabled';
    var h = '<div class="border-t-2 border-slate-200 pt-1 mt-0.5">';
    h += '<label class="flex items-center justify-between font-bold text-slate-700 text-sm py-0.5"><span>' + platIconify('🎁 道具') + (coop ? '<span class="text-xs text-slate-400 font-bold">（合作模式沒有道具）</span>' : '') + '</span><input type="checkbox" data-hub-key="itemsOn" data-hub-game="' + game + '" data-policy="items"' + (pol.items ? ' checked' : '') + ((coop || !Net.isHost) ? ' disabled' : '') + ' class="w-5 h-5 accent-purple-500"></label>';
    h += '<label class="flex items-center justify-between font-bold text-slate-700 text-sm py-0.5"><span>' + platIconify('💡 提示') + '<span class="text-xs text-slate-400 font-bold">（每人每局 5 次）</span></span><input type="checkbox" data-hub-key="hintOn" data-hub-game="' + game + '" data-policy="hint"' + (pol.hint ? ' checked' : '') + dis + ' class="w-5 h-5 accent-purple-500"></label>';
    return h + '</div>';
  }
  function hubNum(game, key, val, label, min, max) {
    var dis = Net.isHost ? '' : ' disabled';
    return '<label class="flex items-center justify-between font-bold text-slate-700 text-sm py-0.5"><span>' + label + '</span><input type="number" min="' + min + '" max="' + max + '" data-hub-key="' + key + '" data-hub-game="' + game + '" value="' + val + '"' + dis + ' class="w-20 bg-white border-2 border-slate-800 rounded p-1 font-black text-slate-700 outline-none"></label>';
  }
  function hubPillSet(game, key, val, opts) {
    var dis = Net.isHost ? '' : ' disabled';
    return '<div class="inline-flex items-center gap-1 flex-wrap">' + opts.map(function (o) {
      var on = String(o.id) === String(val);
      return '<button type="button" data-hub-set="' + pbEsc(game) + ':' + pbEsc(key) + ':' + pbEsc(o.id) + '"' + dis + ' class="stitch-room-spec-pill' + (on ? ' is-on' : '') + '">' + pbEsc(o.label) + '</button>';
    }).join('') + '</div>';
  }
  function hubTogglePill(game, key, val, labelOn, labelOff, disabled) {
    var dis = (!Net.isHost || disabled) ? ' disabled' : '';
    var nextVal = val ? '0' : '1';
    var style = val ? 'background:#4ade80;color:#1e293b;border:2px solid #1e293b' : 'background:#e2e8f0;color:#64748b;border:2px solid #cbd5e1';
    return '<button type="button" data-hub-toggle="' + pbEsc(game) + ':' + pbEsc(key) + ':' + nextVal + '"' + dis + ' class="px-2.5 py-1 rounded-lg font-black text-xs cursor-pointer shrink-0 disabled:opacity-60 disabled:cursor-not-allowed" style="' + style + '">' + pbEsc(val ? labelOn : labelOff) + '</button>';
  }
  function hubSettingsHtml() {
    var H = ensureHub();
    if (Net.roomTab === 'tourn') return '';
    var game = Net.armed.game, c = H.cfg[game] || hubDefaults()[game] || hubDefaults().sudoku;
    var pol = hubPolicy(c), coop = c.mode === 'coop';
    var gNames = { sudoku: '數獨棋盤規格', hashi: '數橋盤面規格', mines: '踩地雷雷區規格', akari: '美術燈畫廊規格' };
    var gAcc = { sudoku: '#ffcc00', hashi: '#4ade80', mines: '#fb923c', akari: '#60a5fa' }[game] || '#ffcc00';
    var h = '<div class="flex flex-col gap-3' + (Net.isHost ? '' : ' hub-locked') + '">';
    // Spec bar inside game card
    h += '<div class="p-3 bg-[#f1f5f9] border-2 border-[#1e293b] rounded-xl flex flex-col gap-2">';
    h += '<div class="flex items-center justify-between gap-2 flex-wrap"><span class="text-xs font-black text-[#1e293b]">' + pbEsc(gNames[game] || '棋盤規格') + '</span>';
    if (game === 'sudoku') {
      h += '<div class="shrink-0">' + hubSel('sudoku', 'sizeId', c.sizeId, [{ id: 4, name: '4×4 入門' }, { id: 9, name: '9×9 標準' }, { id: 16, name: '16×16 巨型' }]) + '</div>';
    } else if (game === 'hashi') {
      h += '<div class="shrink-0">' + hubSel('hashi', 'sizeId', c.sizeId, [{ id: 1, name: '5×5 入門' }, { id: 2, name: '10×10 標準' }, { id: 3, name: '10×20 長型' }, { id: 4, name: '15×15 中型' }, { id: 5, name: '20×20 大型' }, { id: 'custom', name: '自訂 (5–100)' }]) + '</div>';
    } else if (game === 'mines') {
      h += '<div class="shrink-0">' + hubSel('mines', 'sizeId', c.sizeId, [{ id: 9, name: '9×9 (10雷)' }, { id: 16, name: '16×16 (40雷)' }, { id: 'custom', name: '自訂盤面' }]) + '</div>';
    } else {
      h += '<div class="shrink-0">' + hubSel('akari', 'sizeId', c.sizeId, [{ id: 7, name: '7×7 小' }, { id: 10, name: '10×10 中' }, { id: 12, name: '12×12 大' }]) + '</div>';
    }
    h += '</div>';
    if (game === 'hashi' && String(c.sizeId) === 'custom') {
      h += '<div class="pt-2 border-t border-slate-300 flex items-center gap-3 flex-wrap text-xs font-black text-[#1e293b]">';
      h += '<span class="text-slate-500">自訂 5–100：</span>';
      h += hubNum('hashi', 'customW', c.customW, '寬', 5, 100) + hubNum('hashi', 'customH', c.customH, '高', 5, 100) + '</div>';
    }
    if (game === 'mines' && String(c.sizeId) === 'custom') {
      h += '<div class="pt-2 border-t border-slate-300 flex items-center gap-2 flex-wrap text-xs font-black text-[#1e293b]">';
      h += hubNum('mines', 'customW', c.customW, '寬(8-30)', 8, 30) + hubNum('mines', 'customH', c.customH, '高(8-24)', 8, 24) + hubNum('mines', 'customMines', c.customMines, '地雷', 5, 999) + '</div>';
    }
    h += '</div>';
    // Room & Game Controls Card (_5)
    h += '<div class="bg-white border-[3px] border-[#1e293b] rounded-2xl p-3 shadow-[3px_3px_0_#1e293b] flex flex-col gap-2.5">';
    h += '<div class="flex items-center justify-between gap-2"><h3 class="font-black text-base text-[#1e293b]">房間與遊戲控制項</h3><span class="text-[11px] font-bold text-slate-500">' + (Net.isHost ? '房主可自訂規則' : '來賓唯讀') + '</span></div>';
    h += '<div class="grid grid-cols-1 sm:grid-cols-2 gap-2">';
    // 1. Play Mode
    h += '<div class="flex items-center justify-between gap-1.5 p-2 bg-[#f1f5f9] border-2 border-[#1e293b] rounded-xl"><span class="text-xs font-black text-[#1e293b] shrink-0">遊玩模式</span><div class="inline-flex gap-1">' + hubModeBtns(game, game === 'sudoku' ? 'brawl' : 'race', c.mode) + hubModeBtns(game, 'coop', c.mode) + '</div></div>';
    // 2. Difficulty (Sudoku) or rule note
    if (game === 'sudoku') {
      h += '<div class="flex items-center justify-between gap-1.5 p-2 bg-[#f1f5f9] border-2 border-[#1e293b] rounded-xl"><span class="text-xs font-black text-[#1e293b] shrink-0">題目難度</span><div class="shrink-0">' + hubSel('sudoku', 'diffId', c.diffId, [{ id: 'easy', name: '簡單' }, { id: 'medium', name: '普通' }, { id: 'hard', name: '困難' }]) + '</div></div>';
    } else {
      h += '<div class="flex items-center justify-between gap-1.5 p-2 bg-[#f1f5f9] border-2 border-[#1e293b] rounded-xl"><span class="text-xs font-black text-[#1e293b] shrink-0">規則模式</span><span class="px-2 py-0.5 rounded-md border border-[#1e293b] text-[11px] font-black text-[#1e293b]" style="background:' + gAcc + '">' + (coop ? '同盤面協力' : '同題競速') + '</span></div>';
    }
    // 3. Items policy (real visible checkbox inside Stitch pill label)
    var itemsChkOn = pol.items && !coop;
    var itemsStyle = itemsChkOn ? 'background:#4ade80;color:#1e293b;border:2px solid #1e293b' : 'background:#e2e8f0;color:#64748b;border:2px solid #cbd5e1';
    h += '<label class="flex items-center justify-between gap-1.5 p-2 bg-[#f1f5f9] border-2 border-[#1e293b] rounded-xl cursor-pointer"><span class="flex flex-col leading-tight"><span class="text-xs font-black text-[#1e293b]">大亂鬥道具</span>' + (coop ? '<span class="text-[10px] font-bold text-slate-500">合作模式沒有道具</span>' : '') + '</span><span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-black text-xs shrink-0" style="' + itemsStyle + '"><input type="checkbox" data-hub-key="itemsOn" data-hub-game="' + game + '" data-policy="items"' + (itemsChkOn ? ' checked' : '') + ((coop || !Net.isHost) ? ' disabled' : '') + ' class="w-4 h-4 accent-[#1e293b] m-0">' + (itemsChkOn ? '開啟' : '關閉') + '</span></label>';
    // 4. Hint policy (real visible checkbox inside Stitch pill label)
    var hintStyle = pol.hint ? 'background:#4ade80;color:#1e293b;border:2px solid #1e293b' : 'background:#e2e8f0;color:#64748b;border:2px solid #cbd5e1';
    h += '<label class="flex items-center justify-between gap-1.5 p-2 bg-[#f1f5f9] border-2 border-[#1e293b] rounded-xl cursor-pointer"><span class="flex flex-col leading-tight"><span class="text-xs font-black text-[#1e293b]">提示功能</span><span class="text-[10px] font-bold text-slate-500">每人每局 5 次</span></span><span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-black text-xs shrink-0" style="' + hintStyle + '"><input type="checkbox" data-hub-key="hintOn" data-hub-game="' + game + '" data-policy="hint"' + (pol.hint ? ' checked' : '') + (Net.isHost ? '' : ' disabled') + ' class="w-4 h-4 accent-[#1e293b] m-0">' + (pol.hint ? '開啟' : '關閉') + '</span></label>';
    h += '</div>';
    // Collapsible Advanced Rules
    h += '<div class="border-t border-slate-200 pt-2">';
    h += '<button type="button" data-hub-adv-toggle="1" class="w-full flex items-center justify-between px-3 py-1.5 bg-[#f1f5f9] border-2 border-[#1e293b] rounded-lg text-xs font-black text-[#1e293b] cursor-pointer"><span>進階規則設定 ' + (H._advOpen ? '▴' : '▾') + '</span><span class="text-slate-500">' + (H._advOpen ? '收合' : '展開') + '</span></button>';
    if (H._advOpen) {
      h += '<div class="mt-2 p-2.5 bg-[#f8fafc] border-2 border-slate-300 rounded-xl flex flex-col gap-1.5 text-xs">';
      if (game === 'sudoku' && c.mode === 'brawl') {
        h += '<div class="flex gap-2 items-center"><span class="font-bold text-slate-500 shrink-0">結束條件</span>' + hubSel('sudoku', 'winnersCount', c.winnersCount, [1, 2, 3, 4, 5].map(function (n) { return { id: n, name: '前 ' + n + ' 名結束' }; })) + '</div>';
        h += hubChk('sudoku', 'allowWeapons', c.allowWeapons, '開啟陷害道具（水球/橡皮擦）');
        h += '<div class="flex gap-2 items-center"><span class="font-bold text-slate-500 shrink-0">陷害道具延遲</span>' + hubSel('sudoku', 'weaponStartTime', c.weaponStartTime, [0, 30, 60, 90, 120, 180].map(function (n) { return { id: n, name: n + ' 秒' }; })) + '</div>';
        h += hubChk('sudoku', 'allowQuickFill', c.allowQuickFill, '開啟快速填答');
        h += hubChk('sudoku', 'allowTraversal', c.allowTraversal, '開啟循環模式');
        h += hubChk('sudoku', 'allowGifts', c.allowGifts, '開啟獲得與贈送禮物功能');
        h += hubChk('sudoku', 'allowYellowHint', c.allowYellowHint, '開啟底塊提示');
        h += hubChk('sudoku', 'showNumbersInGodMode', c.showNumbersInGodMode, '上帝視角顯示數字');
        h += hubChk('sudoku', 'allowOthersToPlayAgain', c.allowOthersToPlayAgain, '允許其他玩家按再來一局');
      } else if (game === 'mines' && c.mode === 'race') {
        h += hubChk('mines', 'allowItems', c.allowItems, '開啟道具與禮物（❓問號干擾／⏪回填／🎁鎖定旗禮物）');
        h += '<div class="flex gap-2 items-center"><span class="font-bold text-slate-500 shrink-0">道具延遲</span>' + hubSel('mines', 'itemStartTime', c.itemStartTime, [0, 30, 60, 90, 120, 180].map(function (n) { return { id: n, name: n + ' 秒' }; })) + '</div>';
        h += '<div class="text-[11px] font-bold text-slate-500">競速規則：同一個盤面各玩各的，最快排完的人贏；踩到雷先扣愛心，用完才出局。</div>';
      } else if (game === 'akari' && c.mode === 'race') {
        h += hubChk('akari', 'allowItems', c.allowItems, '開啟道具與禮物（🎁鎖定燈禮物／⚡斷電陷阱）');
        h += '<div class="flex gap-2 items-center"><span class="font-bold text-slate-500 shrink-0">道具延遲</span>' + hubSel('akari', 'itemStartTime', c.itemStartTime, [0, 30, 60, 90, 120, 180].map(function (n) { return { id: n, name: n + ' 秒' }; })) + '</div>';
        h += '<div class="text-[11px] font-bold text-slate-500">競速規則：同一題各玩各的，最快點亮全盤的人贏；數字牆湊滿累積禮物額度。</div>';
      } else if (game === 'hashi' && c.mode === 'race') {
        h += hubChk('hashi', 'itemsEnabled', c.itemsEnabled, '里程碑道具發放');
        h += hubChk('hashi', 'godNumbers', c.godNumbers, '上帝視角顯示數字');
      } else {
        h += '<div class="text-[11px] font-bold text-slate-500">合作模式共用同一個盤面一起解題，沒有陷害道具與禮物。</div>';
      }
      h += '</div>';
    }
    h += '</div></div></div>';
    return h;
  }
  function hubRenderSettings() {
    if (!window.PlatRoom || !PlatRoom.getSlot || !PlatRoom.getSlot()) return;
    var slot = PlatRoom.getSlot();
    if (!slot.closest || !slot.closest('#lob-step-room')) return; // 只在房間框架的卡片裡寫殼表單
    var h = hubSettingsHtml();
    var H = ensureHub();
    if (H._slotHtml === h && slot.innerHTML) return; // 沒變就不重繪：房主操作到一半（開著下拉選單）不能被每秒刷新打斷
    H._slotHtml = h;
    slot.innerHTML = h;
  }
  function syncTournForm() {
    var H = ensureHub(), dis = !Net.isHost;
    var tSetup = $('lob-tourn-setup'); if (tSetup && tSetup.classList) tSetup.classList.toggle('hub-locked', dis); // 來賓端錦標賽表單同樣反灰
    function set(id, v, isChk) { var el = $(id); if (!el) return; if (!isChk && document.activeElement === el && (el.tagName === 'INPUT')) return; if (isChk) el.checked = !!v; else el.value = String(v); el.disabled = dis; } // 正在編輯的文字欄不覆寫：hubRender 每秒/每次名單變動都會跑，打字途中被蓋回舊值很惱人
    set('ts-size', H.cfg.sudoku.sizeId); set('ts-diff', H.cfg.sudoku.diffId);
    set('ts-weapons', H.cfg.sudoku.allowWeapons, 1); set('ts-gifts', H.cfg.sudoku.allowGifts, 1);
    set('ts-yellow', H.cfg.sudoku.allowYellowHint, 1); set('ts-god', H.cfg.sudoku.showNumbersInGodMode, 1);
    set('ts-quick', H.cfg.sudoku.allowQuickFill, 1); set('ts-trav', H.cfg.sudoku.allowTraversal, 1); set('ts-wtime', H.cfg.sudoku.weaponStartTime);
    set('th-size', H.cfg.hashi.sizeId);
    set('th-items', H.cfg.hashi.itemsEnabled, 1); set('th-god', H.cfg.hashi.godNumbers, 1);
    set('tm-size', H.cfg.mines.sizeId);
    set('ta-size', (H.cfg.akari || {}).sizeId);
    var tpol = hubTournPolicy(); set('t-items', tpol.items, 1); set('t-hint', tpol.hint, 1); // v1.85.0 錦標賽政策（預設道具開/提示關）
    var ae = document.activeElement;
    if (!ae || !ae.getAttribute || !ae.getAttribute('data-tspec-cust')) renderTournCards();
  }
  function hubRender() {
    if (!window.PlatRoom) return;
    var H = ensureHub();
    var slot = PlatRoom.getSlot && PlatRoom.getSlot();
    var attachedHere = !!(PlatRoom.isAttached() && slot && slot.closest && slot.closest('#lob-step-room'));
    if (!attachedHere || H._accent !== hubAccent()) {
      H._accent = hubAccent();
      PlatRoom.attach($('hub-room'), { accent: hubAccent(), onAction: hubOnAction });
    }
    PlatRoom.update(hubSpec());
    hubRenderSettings();
    syncTournForm();
  }
  // ---------- 對局進行中・回座（不小心跳出又回來接續）：房主在 doLaunch 記 liveMatch 並廣播；不在對局中的選手在房間頁看到「回到對局」鈕，點了請房主對他重發 launch（resume） ----------
  function setLiveMatch(ml) {
    Net.liveMatch = ml;
    if (Net.isHost) platBroadcast({ kind: 'match-live', ml: ml });
    renderResumeBanner();
  }
  function renderResumeBanner() {
    var el = $('hub-resume'); if (!el) return;
    var ml = Net.liveMatch;
    if (!Net.active || Net.inMatch || !ml) { el.style.display = 'none'; el.innerHTML = ''; return; }
    var names = { sudoku: '數獨', hashi: '數橋', mines: '踩地雷', akari: '美術燈' };
    var gn = names[ml.game] || ml.game;
    var mine = !!(ml.players && ml.players.indexOf(Net.myUid) >= 0);
    el.style.display = 'block';
    if (mine) {
      el.innerHTML = '<div class="lob-game-card" style="margin-bottom:10px"><div class="p-3 flex items-center gap-2"><span class="font-black text-slate-700 text-sm">' + platIconify('🎮 ') + pbEsc(gn) + (ml.tourn ? '錦標賽' : '對局') + '進行中——你還在這場比賽裡</span><button id="hub-resume-btn" class="plat-btn-hard plat-btn-hard-3 ml-auto shrink-0 bg-emerald-500 text-white border-[3px] border-slate-800 rounded-xl px-3 py-2 font-black text-sm shadow-[3px_3px_0px_rgba(30,41,59,1)]">' + platIconify('↩ 回到對局') + '</button></div></div>'; // v1.79.0：圖示 SVG
      var b = $('hub-resume-btn');
      if (b) b.onclick = function () { b.disabled = true; b.textContent = '連接中…'; platToHost({ kind: 'relaunch-me' }); setTimeout(function () { renderResumeBanner(); }, 3000); };
    } else {
      el.innerHTML = '<div class="text-center text-xs font-bold text-slate-400" style="margin-bottom:8px">' + platIconify('⏳ ') + pbEsc(gn) + '對局進行中，等他們打完…</div>';
    }
  }
  // ---------- 房間頁改暱稱/代表色（v1.12.0）：房主可改任何人、玩家可改自己；房主端驗證後寫回名單並廣播，被改的人由 roster 同步回 Net.me ----------
  function notifyGameIdentity(self, name, color) { // 名單身份（顏色）變更 → 通知進行中的遊戲跟著改（遊戲以 hooks.identity 接收）
    if (!Net.inMatch || !color) return;
    try { var hk = window['__PLAT_HOOKS_' + Net.inMatch]; if (hk && hk.identity) hk.identity({ self: !!self, name: name, color: color }); } catch (e) {}
  }
  function hubSyncMeFromRoster() {
    var me = null;
    Net.roster.forEach(function (p) { if ((p.uid || p.pid) === Net.myUid) me = p; });
    if (me && (me.name !== Net.me.name || me.color !== Net.me.color)) {
      Net.me.name = me.name; Net.me.color = me.color;
      storeSet('plat_name', me.name); storeSet('plat_color', me.color);
      updateDock();
    }
  }
  function hubApplyIdentity(entry, name, color) {
    name = (name || '').replace(/[<>&"']/g, '').trim().slice(0, 12); // 與 join 同規格：去 HTML 字元（B-02 統一消毒）
    if (!name) return '⚠️ 暱稱不能空白';
    var dup = Net.roster.some(function (p) { return p !== entry && normName(p.name) === normName(name); });
    if (dup) return '⚠️ 這個暱稱已經有人用了';
    if (color !== 'rainbow' && PLAT_COLORS.indexOf(color) < 0) color = entry.color;
    var old = entry.name;
    entry.name = name; entry.color = color;
    notifyGameIdentity((entry.uid || entry.pid) === Net.myUid, old, color);
    if ((entry.uid || entry.pid) === Net.myUid) { Net.me.name = name; Net.me.color = color; storeSet('plat_name', name); storeSet('plat_color', color); updateDock(); }
    platBroadcast({ kind: 'roster', players: Net.roster, code: Net.code });
    if (old !== name) sysChat('🪪 ' + old + ' 改名為 ' + name);
    renderLobby();
    return null;
  }
  function hubIdSave(uid) {
    var H = ensureHub();
    var entry = null; Net.roster.forEach(function (p) { if ((p.uid || p.pid) === uid) entry = p; });
    if (!entry) return;
    var inp = $('hub-id-name'); var name = inp ? inp.value : (H._idName || entry.name);
    var color = H._idColor || entry.color;
    H._idEdit = null; H._idName = null; H._idKey = '';
    if (Net.isHost) { var err = hubApplyIdentity(entry, name, color); if (err) lobbyMsg(err); }
    else if (uid === Net.myUid) {
      name = (name || '').trim().slice(0, 12);
      if (!name) { lobbyMsg('⚠️ 暱稱不能空白'); hubRender(); return; }
      if (Net.roster.some(function (p) { return (p.uid || p.pid) !== uid && normName(p.name) === normName(name); })) { lobbyMsg('⚠️ 這個暱稱已經有人用了'); hubRender(); return; }
      platToHost({ kind: 'identity', name: name, color: color });
    }
    hubRender();
  }
  function hubWire() {
    var H = ensureHub(); if (H._wired) return; H._wired = true;
    var root = $('view-lobby'); if (!root) return;
    root.addEventListener('change', function (e) {
      var t = e.target; if (!t || !Net.isHost) return;
      var H2 = ensureHub();
      if (t.hasAttribute && t.hasAttribute('data-hub-key')) {
        var g = t.getAttribute('data-hub-game'), k = t.getAttribute('data-hub-key');
        H2.cfg[g][k] = t.type === 'checkbox' ? t.checked : (isNaN(Number(t.value)) || t.value === '' ? t.value : Number(t.value));
        hubSaveCfg(); hubCfgBroadcast(g); hubRender();
        return;
      }
      var tid = t.id || '';
      if (tid === 't-items' || tid === 't-hint') { // v1.85.0 錦標賽道具/提示（附加式同步，舊來賓忽略）
        if (tid === 't-items') H2.tournItemsOn = !!t.checked; else H2.tournHintOn = !!t.checked;
        hubSaveCfg(); hubPolicyBroadcast(); hubRender(); return;
      }
      var TKEYS = { 'ts-size': ['sudoku', 'sizeId', 0], 'ts-diff': ['sudoku', 'diffId', 0], 'ts-weapons': ['sudoku', 'allowWeapons', 1], 'ts-gifts': ['sudoku', 'allowGifts', 1], 'ts-yellow': ['sudoku', 'allowYellowHint', 1], 'ts-god': ['sudoku', 'showNumbersInGodMode', 1], 'ts-quick': ['sudoku', 'allowQuickFill', 1], 'ts-trav': ['sudoku', 'allowTraversal', 1], 'ts-wtime': ['sudoku', 'weaponStartTime', 0], 'th-size': ['hashi', 'sizeId', 0], 'th-items': ['hashi', 'itemsEnabled', 1], 'th-god': ['hashi', 'godNumbers', 1], 'tm-size': ['mines', 'sizeId', 0], 'ta-size': ['akari', 'sizeId', 0] };
      if (TKEYS[tid]) {
        var tk = TKEYS[tid];
        H2.cfg[tk[0]][tk[1]] = tk[2] ? t.checked : (isNaN(Number(t.value)) ? t.value : Number(t.value));
        hubSaveCfg(); hubCfgBroadcast(tk[0]); hubRender();
      }
    });
    root.addEventListener('click', function (e) {
      var adv = e.target && e.target.closest ? e.target.closest('[data-hub-adv-toggle]') : null;
      if (adv) { var Hadv = ensureHub(); Hadv._advOpen = !Hadv._advOpen; hubRender(); return; }
      var hs = e.target && e.target.closest ? e.target.closest('[data-hub-set]') : null;
      if (hs && Net.isHost) {
        var sp = String(hs.getAttribute('data-hub-set')).split(':');
        var Hhs = ensureHub(), sg = sp[0], sk = sp[1], sv = sp.slice(2).join(':');
        Hhs.cfg[sg][sk] = (isNaN(Number(sv)) || sv === '') ? sv : Number(sv);
        hubSaveCfg(); hubCfgBroadcast(sg); hubRender(); return;
      }
      var ht = e.target && e.target.closest ? e.target.closest('[data-hub-toggle]') : null;
      if (ht && Net.isHost) {
        var tp = String(ht.getAttribute('data-hub-toggle')).split(':');
        var Hht = ensureHub(), tg = tp[0], tk2 = tp[1], tv = tp[2] === '1';
        Hht.cfg[tg][tk2] = tv;
        hubSaveCfg(); hubCfgBroadcast(tg); hubRender(); return;
      }
      var b = e.target && e.target.closest ? e.target.closest('[data-hub-mode]') : null;
      if (!b || !Net.isHost) return;
      var H2 = ensureHub(), g = b.getAttribute('data-hub-game');
      H2.cfg[g].mode = b.getAttribute('data-hub-mode');
      H2.cfg[g].itemsOn = null; H2.cfg[g].hintOn = null; // v1.85.0：換模式政策回該模式預設（合作提示開/道具關、對戰反之）
      Net.armedByGame[g] = H2.cfg[g].mode;
      hubSaveCfg(); hubCfgBroadcast(g); hubRender();
    });
    root.addEventListener('click', function (e) {
      var t = e.target; if (!t || !t.closest) return;
      var H3 = ensureHub();
      var eb = t.closest('[data-id-edit]');
      if (eb) { var uid3 = eb.getAttribute('data-id-edit'); var en3 = null; Net.roster.forEach(function (p) { if ((p.uid || p.pid) === uid3) en3 = p; }); if (en3 && (Net.isHost || uid3 === Net.myUid)) { H3._idEdit = uid3; H3._idColor = en3.color; H3._idName = en3.name; H3._idKey = ''; hubRender(); } return; }
      var cb3 = t.closest('[data-id-color]');
      if (cb3) { var inp3 = $('hub-id-name'); if (inp3) H3._idName = inp3.value; H3._idColor = cb3.getAttribute('data-id-color'); H3._idKey = ''; hubRender(); return; }
      var wb3 = t.closest('[data-id-wheel]');
      if (wb3) { var inp4 = $('hub-id-name'); if (inp4) H3._idName = inp4.value; window.__PLAT_PICK_COLOR(H3._idColor || PLAT_COLORS[0], function (c) { if (c) { H3._idColor = c; H3._idKey = ''; hubRender(); } }, { noIdentity: true }); return; }
      var sb3 = t.closest('[data-id-save]');
      if (sb3) { hubIdSave(sb3.getAttribute('data-id-save')); return; }
      if (t.closest('[data-id-cancel]')) { H3._idEdit = null; H3._idName = null; H3._idKey = ''; hubRender(); }
    });
    var _hubFp = '';
    setInterval(function () { // 開始閘門的 60 秒倒數 + 名單保鮮；狀態指紋沒變就跳過全量重繪（稽核 E-03：原本每秒整頁重建＋逐欄寫回表單，指紋含名單/準備/設定/錦標賽進度/等待秒數桶，任一變動仍會在 1 秒內刷新）
      if (!hubVisible()) return;
      var H = ensureHub();
      var waited = H.enteredAt ? (Date.now() - H.enteredAt) : 0;
      var waitBucket = H.enteredAt ? Math.ceil(Math.max(0, (window.PLAT_START_WAIT_MS || 60000) - waited) / 1000) : -1;
      var fp = '';
      try { fp = JSON.stringify([Net.roster, H.ready, H.spec, H.cfg, H._idEdit, Net.roomTab, Net.armed && Net.armed.game, waitBucket, Net.tourn && [Net.tourn.phase, Net.tourn.round, Net.tourn.settled, Net.tourn.acks && Object.keys(Net.tourn.acks).length, Net.tourn.totals]]); } catch (e) { fp = ''; }
      if (fp && fp === _hubFp) return;
      _hubFp = fp;
      hubRender();
    }, 1000);
  }
  function hubOnAction(name) {
    var H = ensureHub();
    if (name === 'ready' || name === 'spectator') {
      var isR = name === 'ready';
      var map = isR ? H.ready : H.spec, key = isR ? 'ready' : 'spec';
      var v = !map[Net.myUid];
      if (!isR && v) H.ready[Net.myUid] = false;
      if (Net.isHost) { map[Net.myUid] = v; hubStateBroadcast(); hubRender(); }
      else { var m = { kind: key, uid: Net.myUid }; m[key] = v; platToHost(m); map[Net.myUid] = v; hubRender(); }
    }
    else if (name === 'start') { if (!Net.inMatch) { var st0 = hubSpec(); if (st0 && st0.start && st0.start.disabled) { platToast(st0.start.note || '等待全員準備'); return; } } if (Net.roomTab === 'tourn' && !Net.tourn) tournCreate(); else hubStart(); } // 2026-11-21 閘門強制：disabled 只是視覺，handler 必須自己擋——dispatchEvent/程式化點擊繞過 disabled 也不能開局（探針 logs/probe-startgate-brawl.log：無人準備時 dispatch 點擊真的開局）
    else if (name === 'leave') leaveRoom();
    else if (name === 'refresh') hubRender();
  }
  function hubStart() {
    if (!Net.isHost || Net.tourn || Net.inMatch) return;
    var game = Net.armed.game;
    var payload = hubLaunchCfg(game);
    var mode = payload.mode;
    var specUids = hubSpecUids();
    Net.armed.mode = mode; Net.armedByGame[game] = mode;
    Net.lastLaunch = { game: game, mode: mode, cfg: payload };
    platBroadcast({ kind: 'launch', game: game, mode: mode, cfg: payload, spectators: specUids });
    doLaunch(game, mode, null, payload, false, specUids);
  }
  function platPreload() { var g = Net.armed && Net.armed.game; if (g && window.__PLAT_BOOT) { try { window.__PLAT_BOOT(g); } catch (e) {} } } // 把開局的載入成本移出關鍵路徑：進房間/換遊戲時就背景載好
  function showHubRoom() {
    if (!Net.active) return;
    rejoinBusy(false);
    var H = ensureHub();
    if (!H.enteredAt) H.enteredAt = Date.now();
    hubWire();
    ['home', 'sudoku', 'hashi', 'mines', 'akari', 'lobby'].forEach(function (v) {
      var vel = document.getElementById('view-' + v); if (vel) vel.classList.toggle('active', v === 'lobby'); // 防空同 PLAT_show（混版快取）
    });
    document.body.setAttribute('data-view', 'lobby');
    showStep('room');
    if (typeof updateDock === 'function') updateDock();
    hubRender();
    renderResumeBanner();
    renderTourn();
    window.scrollTo(0, 0);
  }
  window.__PLAT_SHOW_HUB = showHubRoom;
  var _showHubRoomOrig = showHubRoom; showHubRoom = function () { var r = _showHubRoomOrig.apply(null, arguments); platPreload(); return r; };
  window.__PLAT_SHOW_HUB = showHubRoom;

  // ---------- 連線管理 ----------
  function wireConn(c) {
    c.on('data', function (d) { routeData(c, d); });
    c.on('close', function () { onRealConnClose(c); });
    c.on('error', function () {});
  }
  function routeData(c, d) {
    if (d && typeof d === 'object' && d.__plat) { onPlatData(c, d); return; }
    var raw = d, pg = null;
    if (d && typeof d === 'object' && d.__pg) {
      // 遊戲訊息帶寄件遊戲戳記：不是目前對局遊戲的（背景另一款的自修 JOIN/心跳等）直接丟棄，
      // 否則會污染前景遊戲的 JOIN 處理（幻影玩家、名單互搶、RESUME 濫發重啟倒數）。
      pg = d.__pg;
      if (Net.inMatch && pg !== Net.inMatch) return;
      d = d.__pd;
    }
    tournSniff(c.peer, d);
    if (!Net.inMatch) return;
    if (pg && pg !== Net.inMatch) return;
    var vp = Net.gamePeer;
    if (vp && !vp._destroyed) { try { vp.wrapperFor(c)._deliverData(d); } catch (e) {} }
    else { var nq = (Net._dq = Net._dq || {})[c.peer] || (Net._dq[c.peer] = []); nq.push(pg ? raw : d); if (nq.length > 100) nq.shift(); }
  }
  function onRealConnClose(c) {
    var pid = c.peer;
    if (Net.conns[pid] && Net.conns[pid] !== c) return; // 舊連線的遲到 close（同對象已換綁/重連新連線）：忽略，避免誤觸接管或誤刪名單
    var vp = Net.gamePeer;
    if (vp && !vp._destroyed) { try { vp._notifyClose(c); } catch (e) {} }
    if (!Net.active || Net.ending) { delete Net.conns[pid]; return; }
    delete Net.conns[pid];
    closeCallOf(pid);
    if (!Net.isHost) {
      if (pid === Net.hostPid) { onHostConnLost(); }
    } else {
      var gone = null;
      Net.roster = Net.roster.filter(function (p) { if (p.pid === pid) { gone = p; return false; } return true; });
      if (gone) {
        sysChat('👋 ' + (gone.name || '玩家') + ' 離開了房間');
        if (Net.tourn && (Net.tourn.phase === 'playing' || Net.tourn.phase === 'playoff')) { var de = tournEntrantByPid(pid); if (de) { Net.tourn.disc[de.uid] = true; tournCheckDone(); } }
        platBroadcast({ kind: 'roster', players: Net.roster, code: Net.code });
        renderLobby();
      }
    }
  }
  // 在線心跳：來賓每 pingMs 向房主 ping（房主回 pong 兼證明房主存活）；房主以 lastSeen 判定離線/移除。
  // 傳輸層的 close 訊號在 App 被直接關掉時可能拖很久，心跳是即時性的後盾。參數在 Net.presence（測試可調）。
  setInterval(function () {
    if (!Net.active) return;
    var now = Date.now(), cfg = Net.presence;
    if (!Net.isHost) {
      if (now - (Net._lastPing || 0) >= cfg.pingMs) { Net._lastPing = now; platToHost({ kind: 'ping' }); }
      if (Net.hostSeen && now - Net.hostSeen > cfg.offlineMs && !Net._hostWarned) { Net._hostWarned = true; lobbyMsg('⚠️ 與房主連線中斷，嘗試重連中…'); }
      return;
    }
    var changed = false;
    Net.roster.slice().forEach(function (p) {
      if (p.host || p.pid === Net.myPid) return;
      var seen = Net.lastSeen[p.pid] || p._joinedAt || now;
      var silent = now - seen;
      if (silent > cfg.removeMs && !Net.inMatch) {
        Net.roster = Net.roster.filter(function (x) { return x.pid !== p.pid; });
        delete Net.lastSeen[p.pid];
        sysChat('📴 ' + (p.name || '玩家') + ' 已離線（無回應）');
        changed = true;
      } else if (silent > cfg.offlineMs && !p.offline) {
        p.offline = true; changed = true;
      }
    });
    if (changed) { platBroadcast({ kind: 'roster', players: Net.roster, code: Net.code }); renderLobby(); }
  }, 5000);
  function onPlatData(c, d) {
    var pid = c.peer;
    // 寄件者驗證（稽核 A-01/A-02）：房主權威訊息只認「房主連線」送來的；寄件者身分一律以連線 pid 查名單，不信任訊息自報的 pid/uid/name（identity 分支的既有範式，全面套用）
    var fromHost = !Net.isHost && pid === Net.hostPid;
    if (fromHost && typeof d.now === 'number') {
      var off0 = d.now - Date.now();
      if (isFinite(off0) && Math.abs(off0) < 86400000) Net.timeOffset = Net.timeOffset ? Math.round(Net.timeOffset * 0.6 + off0 * 0.4) : off0;
    }
    var senderEntry = null; Net.roster.forEach(function (p) { if (p.pid === pid) senderEntry = p; });
    switch (d.kind) {
      case 'join': {
        if (!Net.isHost) return;
        // 顏色不可重複（使用者定案：名稱與顏色都要不同）：來賓選的顏色已被占用 → 房主自動換第一個可用顏色（彩虹也算一色）；名稱重複在下方 reject 把關
        var joinColor = d.color, colorSubbed = false;
        if (joinColor) {
          var takenC = {}; Net.roster.forEach(function (p) { if ((p.uid || p.pid) !== d.uid && p.pid !== pid && p.color) takenC[p.color] = 1; });
          if (takenC[joinColor]) {
            for (var ci2 = 0; ci2 < PLAT_COLORS.length; ci2++) { if (!takenC[PLAT_COLORS[ci2]]) { joinColor = PLAT_COLORS[ci2]; colorSubbed = true; break; } }
          }
        }
        if (joinColor && joinColor !== 'rainbow' && PLAT_COLORS.indexOf(joinColor) < 0) { // 顏色白名單（B-03）：只接受摩天輪色票盤的顏色，自報的任意字串不進名單（名單顏色會被拼進 style 字串）
          for (var ci3 = 0; ci3 < PLAT_COLORS.length; ci3++) { if (!takenC[PLAT_COLORS[ci3]]) { joinColor = PLAT_COLORS[ci3]; colorSubbed = true; break; } }
          if (!colorSubbed) joinColor = PLAT_COLORS[0];
        }
        // 同 uid 回座（離房後一鍵重連/斷線重連）：舊條目還在名單裡（舊連線尚未逾時清除）時先換綁新 pid，不要誤判暱稱已被占用
        if (d.uid) {
          var reJ = null; Net.roster.forEach(function (p) { if ((p.uid || p.pid) === d.uid && p.pid !== pid) reJ = p; });
          if (reJ) {
            var oldPidJ = reJ.pid;
            reJ.pid = pid; reJ.name = d.name || reJ.name; reJ.color = joinColor || reJ.color; reJ.offline = false;
            delete Net.lastSeen[oldPidJ];
            var ocJ = Net.conns[oldPidJ]; if (ocJ) { delete Net.conns[oldPidJ]; try { ocJ.close(); } catch (e) {} }
          }
        }
        var safeName = String(d.name || '玩家').replace(/[<>&"']/g, '').slice(0, 12) || '玩家'; // 名稱來自網路輸入：一律去 HTML 字元＋截 12 字再進名單（名單多處以 innerHTML 渲染）
        var clash = Net.roster.some(function (p) { return p.pid !== pid && normName(p.name) === normName(safeName); });
        if (clash) { platSend(c, { kind: 'reject', reason: 'name_taken' }); return; }
        if (!Net.roster.some(function (p) { return p.pid === pid; })) {
          Net.roster.push({ pid: pid, uid: d.uid || pid, ver: d.ver || '', name: safeName, color: joinColor, host: false, _joinedAt: Date.now() });
        }
        if (colorSubbed) sysChat('🎨 ' + safeName + ' 選的顏色已被占用，自動換了一個顏色');
        Net.lastSeen[pid] = Date.now();
        tournRebind();
        platSend(c, { kind: 'roster', players: Net.roster, code: Net.code });
        platBroadcast({ kind: 'roster', players: Net.roster, code: Net.code }, pid);
        sysChat('👋 ' + safeName + ' 加入了房間');
        platSend(c, { kind: 'hubstate', ready: ensureHub().ready, spec: ensureHub().spec });
        platSend(c, { kind: 'hubcfg', game: 'sudoku', cfg: ensureHub().cfg.sudoku });
        platSend(c, { kind: 'hubcfg', game: 'hashi', cfg: ensureHub().cfg.hashi });
        platSend(c, { kind: 'hubcfg', game: 'mines', cfg: ensureHub().cfg.mines });
        platSend(c, { kind: 'hubcfg', game: 'akari', cfg: ensureHub().cfg.akari });
        platSend(c, { kind: 'tournpick', pick: tournPickGet() });
        platSend(c, { kind: 'hubpolicy', itemsOn: ensureHub().tournItemsOn, hintOn: ensureHub().tournHintOn }); // v1.85.0 附加式：舊來賓忽略
        // 進房同步房主目前選的遊戲/分頁：不送的話來賓只拿到三款設定、roomTab 停在預設數獨（房主在踩地雷、來賓看數獨）
        if (Net.roomTab === 'tourn' || Net.tourn) platSend(c, { kind: 'tab', tab: 'tourn' }); else platSend(c, { kind: 'arm', game: Net.armed.game });
        if (Net.tourn) { platSend(c, { kind: 'tourn-setup', cfg: tournPublicCfg() }); var tsm = tournStateMsg(); if (tsm) platSend(c, tsm); }
        if (Net.liveMatch) platSend(c, { kind: 'match-live', ml: Net.liveMatch });
        if (Net.inMatch) platSend(c, { kind: 'launch', game: Net.inMatch, mode: Net.matchMode || 'coop', cfg: (Net.lastLaunch && Net.lastLaunch.game === Net.inMatch) ? Net.lastLaunch.cfg : undefined, tourn: (Net.tourn && (Net.tourn.phase === 'playing' || Net.tourn.phase === 'playoff')) ? tournSess() : undefined, resume: !!(Net.liveMatch && d.uid && Net.liveMatch.players.indexOf(d.uid) >= 0), spectators: hubSpecUids() });
        renderLobby();
        if (Net.videoOn) callPeer(pid);
        if (Net.videoOn || Object.keys(Net.remoteStreams).length) platSend(c, { kind: 'mic', pid: Net.myPid, name: Net.me.name, muted: Net.micMuted });
        break;
      }
      case 'roster': {
        if (!fromHost) break;
        var prevRoster = Net.roster || [];
        Net.roster = d.players || [];
        // 採用端再消毒一次（B-02/B-03 縱深防禦：不完全信任送來的名單內容）
        Net.roster.forEach(function (p) { p.color = platSafeColor(p.color); if (p.name) p.name = String(p.name).replace(/[<>&"']/g, '').slice(0, 12); });
        if (d.code) Net.code = d.code;
        Net.hostSeen = Date.now(); Net._hostWarned = false; tournRebind(); hubSyncMeFromRoster(); renderLobby();
        Net.roster.forEach(function (p) { var o = null; prevRoster.forEach(function (q) { if ((q.uid || q.pid) === (p.uid || p.pid)) o = q; }); if (o && o.color !== p.color) notifyGameIdentity((p.uid || p.pid) === Net.myUid, p.name, p.color); });
      }
        if (!Net.isHost && !Net.inMatch && !Net.tourn) { var fbT = setTimeout(function () { if (Net.active && !Net.inMatch && !Net.tourn) maybeAutoEnterRoom(); }, 1500); }
        break;
      case 'ping': {
        if (!Net.isHost) return;
        Net.lastSeen[pid] = Date.now();
        platSend(c, { kind: 'pong' });
        var pp = Net.roster.find(function (x) { return x.pid === pid; });
        if (pp && pp.offline) { pp.offline = false; platBroadcast({ kind: 'roster', players: Net.roster, code: Net.code }); renderLobby(); }
        break;
      }
      case 'pong': if (!fromHost) break; Net.hostSeen = Date.now(); Net._hostWarned = false; break;
      case 'reject': if (!fromHost) break; lobbyMsg('⚠️ 暱稱已被使用，換一個名字再試'); teardownPeer(); showIdle(); break;
      case 'leave': {
        if (!Net.isHost) return;
        var gone2 = null;
        Net.roster = Net.roster.filter(function (p) { if (p.pid === pid) { gone2 = p; return false; } return true; }); // 以連線 pid 為準：送 leave 只能送走自己，不能指定別人（A-02）
        if (gone2) sysChat('👋 ' + (gone2.name || '玩家') + ' 離開了房間');
        platBroadcast({ kind: 'roster', players: Net.roster, code: Net.code });
        renderLobby();
        break;
      }
      case 'bye': if (!fromHost) break; endSession('房主已解散房間'); break;
      case 'chat': {
        if (!Net.isHost && !fromHost) break; // 聊天一律經房主轉播，來賓只收房主連線送來的
        var ctext = String(d.text == null ? '' : d.text).slice(0, 500); // 接收端長度上限（B-06：不只靠送出端 maxlength）
        if (!ctext) break;
        if (Net.isHost) {
          if (!senderEntry) break;
          var nowC = Date.now(); var winC = (Net._chatWin || (Net._chatWin = {}))[pid] || ((Net._chatWin || {})[pid] = []);
          while (winC.length && nowC - winC[0] > 3000) winC.shift();
          if (winC.length >= 6) break; // 每人 3 秒 6 則上限，超過丟棄（B-06 防刷屏）
          winC.push(nowC);
          appendChat({ name: senderEntry.name, color: senderEntry.color, text: ctext });
          platBroadcast({ kind: 'chat', pid: pid, name: senderEntry.name, color: senderEntry.color, text: ctext }, pid); // 身分由房主以名單蓋章，不用自報值
        } else {
          appendChat({ name: d.name, color: d.color, text: ctext });
        }
        break;
      }
      case 'mic': {
        if (!Net.isHost && !fromHost) break;
        if (Net.isHost && !senderEntry) break;
        var midP = Net.isHost ? pid : d.pid; // 房主端以連線 pid 為準；來賓端用房主蓋章的原寄件者 pid
        Net.remoteMic[midP] = d.muted;
        onRemoteMic({ pid: midP, name: Net.isHost ? senderEntry.name : d.name, muted: d.muted });
        if (Net.isHost) platBroadcast({ kind: 'mic', pid: midP, name: senderEntry.name, muted: d.muted }, pid);
        renderVideos();
        break;
      }
      case 'arm': if (fromHost && ['sudoku', 'hashi', 'mines', 'akari'].indexOf(d.game) >= 0) { Net.armed.game = d.game; Net.roomTab = d.game; renderTourn(); renderRoomTabs(); renderTournCards(); prRenderRegions(); if (hubVisible()) hubRender(); platPreload(); } break; // 未知 game 不寫入 armed，否則房主按開始時 hubLaunchCfg 會讀到 undefined 設定丟例外
      case 'tab': if (fromHost) { Net.roomTab = d.tab; renderTourn(); renderRoomTabs(); renderTournCards(); if (hubVisible()) hubRender(); } break;
      case 'ready': case 'spec': {
        if (!Net.isHost) return;
        var H9 = ensureHub(), uid9 = senderEntry ? (senderEntry.uid || senderEntry.pid) : pid;
        if (d.kind === 'ready') { H9.ready[uid9] = !!d.ready; }
        else { H9.spec[uid9] = !!d.spec; if (d.spec) H9.ready[uid9] = false; }
        hubStateBroadcast(); renderLobby();
        break;
      }
      case 'hubstate': { if (!fromHost) break; var H10 = ensureHub(); H10.ready = d.ready || {}; H10.spec = d.spec || {}; renderLobby(); break; }
      case 'hubcfg': { if (!fromHost) break; var H11 = ensureHub(); if (d.game && d.cfg) H11.cfg[d.game] = d.cfg; if (hubVisible()) hubRender(); break; }
      case 'hubpolicy': { if (!fromHost) break; var Hp = ensureHub(); Hp.tournItemsOn = (typeof d.itemsOn === 'boolean') ? d.itemsOn : null; Hp.tournHintOn = (typeof d.hintOn === 'boolean') ? d.hintOn : null; if (hubVisible()) hubRender(); break; } // v1.85.0 錦標賽政策同步（舊房主不送＝預設）
      case 'tournpick': { if (!fromHost) break; var H12 = ensureHub(); if (d.pick && d.pick.rounds && d.pick.rounds.length) { H12.tournPick = tournNormPick(d.pick); renderTournCards(); } break; } // v1.83.0：舊房主 pick 無 mode/specs→正規化為自訂＋跟隨下方，照舊跟賽程
      case 'identity': { // 房間頁改暱稱/代表色：來賓只能改自己（以寄件者 pid 為準，不信任訊息裡的 uid），房主驗證後套用到名單並廣播
        if (!Net.isHost) break;
        var ie2 = null; Net.roster.forEach(function (p) { if (p.pid === pid) ie2 = p; });
        if (ie2) { var ierr2 = hubApplyIdentity(ie2, d.name, d.color); if (ierr2) { var ic2 = Net.conns[pid]; if (ic2) platSend(ic2, { kind: 'identity-denied', msg: ierr2 }); } }
        break;
      }
      case 'identity-denied': if (!fromHost) break; lobbyMsg(d.msg || '⚠️ 修改失敗'); break;
      case 'launch': {
        if (!fromHost) break; // 開局只能由房主發起（接管重播走 restored 分支，寄件者仍是新房主連線）
        if (['sudoku', 'hashi', 'mines', 'akari'].indexOf(d.game) < 0) break; // 未知 game（跨版/損毀訊息）不可把畫面切成整面空白
        if (Net.restored) { Net.restored = false; Net.inMatch = d.game; Net.matchMode = d.mode || 'coop'; window.PLAT_show(d.game); renderLobby(); }
        else if (!Net.isHost) {
          var dupLaunch = Net.inMatch === d.game && !d.resume && (!d.tourn || (Net.tourn && Net.tourn.round === d.tourn.round));
          if (!dupLaunch) doLaunch(d.game, d.mode, d.tourn, d.cfg, d.resume, d.spectators);
        }
        break;
      }
      case 'match-live': { if (!fromHost) break; Net.liveMatch = d.ml || null; renderResumeBanner(); break; }
      case 'relaunch-me': { // 房間頁選手請求回座：房主驗證他是本場選手後，對他單獨重發 launch（resume）
        if (!Net.isHost || !Net.inMatch || !Net.liveMatch) break;
        var rme = null; Net.roster.forEach(function (p) { if (p.pid === pid) rme = p; });
        var rUid = rme ? (rme.uid || rme.pid) : null;
        if (!rUid || Net.liveMatch.players.indexOf(rUid) < 0) break;
        var rc9 = Net.conns[pid]; if (!rc9) break;
        platSend(rc9, { kind: 'launch', game: Net.inMatch, mode: Net.matchMode || 'coop', cfg: (Net.lastLaunch && Net.lastLaunch.game === Net.inMatch) ? Net.lastLaunch.cfg : undefined, tourn: (Net.tourn && (Net.tourn.phase === 'playing' || Net.tourn.phase === 'playoff')) ? tournSess() : undefined, resume: true, spectators: hubSpecUids() });
        break;
      }
      case 'return': if (fromHost) doReturnToLobby(); break;
      case 'host-leaving': if (fromHost) onHostConnLost(); break; // 房主主動退房：其餘人接管選舉（第一位非房主升格、同房號）；只認房主連線送來的，防假冒觸發選舉
      case 'tourn-setup': if (!fromHost) break; if (d.cfg && d.cfg.entrants) { Net.tourn = tournNewState(d.cfg, 'playing'); sysChat('🏆 錦標賽開始！共 ' + (d.cfg.totalRounds || 5) + ' 局'); renderTourn(); } break; // cfg 缺失/缺 entrants 時 tournNewState 會丟例外讓 Net.tourn 半成品，先擋下
      case 'tourn-ack': {
        if (Net.isHost && Net.tourn) {
          var ta = Net.tourn, all2 = (ta.acks = ta.acks || {});
          var ackKey = senderEntry ? (senderEntry.uid || senderEntry.pid) : pid; // 以連線 pid 查到的身分為準（A-02）
          var rec = all2[ackKey] || (all2[ackKey] = {});
          rec[d.what] = d.round; if (d.game) rec.enteredGame = d.game;
          renderTourn();
        }
        break;
      }
      case 'tourn-score': { if (!fromHost) break; var tst = Net.tourn; if (tst) { tst.totals = d.totals || tst.totals; tst.wins = d.wins || tst.wins; tst.history = d.history || tst.history; tst.round = d.round || tst.round; tst.phase = d.phase || 'standings'; if (d.game) tst.curGame = d.game; if (d.progress) tst.progress = d.progress; if (d.finishOrder) tst.finishOrder = d.finishOrder; if (d.boom) tst.boom = d.boom; if (d.tiedPids) tst.tiedPids = d.tiedPids; if (d.stats) tst.stats = d.stats; tst.nextAt = (typeof d.nextAt === 'number') ? d.nextAt : 0; tst.settled = (tst.phase !== 'playing' && tst.phase !== 'playoff'); if (!Net.isHost && !Net.inMatch && (tst.phase === 'standings' || tst.phase === 'playoff-pending')) platToHost({ kind: 'tourn-ack', what: 'lobby', round: tst.round, uid: Net.myUid }); } renderTourn(); break; }
      case 'tourn-countdown': { if (!fromHost) break; if (Net.tourn) { Net.tourn.nextAt = Number(d.nextAt) || 0; renderTourn(); } break; }
      case 'tourn-end': { if (!fromHost) break; var ten = Net.tourn; if (ten) { ten.phase = 'ended'; ten.champion = d.champion; ten.endNote = d.note || ''; ten.totals = d.totals || ten.totals; ten.wins = d.wins || ten.wins; ten.history = d.history || ten.history; ten.summaryStats = d.summaryStats || null; ten.awards = d.awards || null; ten.nextAt = 0; } if (Net.inMatch) doReturnToLobby(); if (d.champion) sysChat('🏆 總冠軍：' + d.champion.name + '！'); renderTourn(); break; }
      case 'tourn-abort': if (!fromHost) break; tournClear(); renderLobby(); break;
      case 'round-stats': {
        if (!Net.isHost || !Net.tourn) break;
        var rsUid = senderEntry ? (senderEntry.uid || senderEntry.pid) : pid;
        if (rsUid) {
          var stMap = (Net.tourn.stats = Net.tourn.stats || {});
          stMap[rsUid] = {
            timeMs: Number(d.timeMs) || 0,
            errors: Math.max(0, Number(d.errors) || 0),
            itemHits: Math.max(0, Number(d.itemHits) || 0),
            outcome: d.outcome || null
          };
          tournSnapshot(false);
        }
        break;
      }
      case 'cheer': {
        if (!Net.isHost && !fromHost) break;
        if (!d.action || ['cheer', 'clap', 'wow'].indexOf(d.action) < 0) break;
        if (Net.isHost) {
          if (!senderEntry) break;
          var nowCh = Date.now();
          Net._cheerCd = Net._cheerCd || {};
          if (Net._cheerCd[pid] && nowCh - Net._cheerCd[pid] < 2000) break;
          Net._cheerCd[pid] = nowCh;
          var cMsg = { kind: 'cheer', action: d.action, uid: senderEntry.uid || senderEntry.pid, name: senderEntry.name, color: senderEntry.color, at: nowCh };
          platBroadcast(cMsg);
          deliverCheer(cMsg);
        } else {
          deliverCheer(d);
        }
        break;
      }
    }
  }
  // ---------- 房主斷線接管（未收到 bye 的意外斷線才走這裡；主動解散已在 endSession 處理） ----------
  function onHostConnLost() {
    if (Net.isHost || !Net.active || Net.migrating) return;
    Net.migrating = true;
    sysChat('📡 房主連線中斷，正在自動接管重連…');
    lobbyMsg('📡 房主連線中斷，正在自動接管重連…');
    var cand = null;
    for (var i = 0; i < Net.roster.length; i++) { if (!Net.roster[i].host) { cand = Net.roster[i]; break; } }
    if (cand && cand.pid === Net.myPid) promoteToHost();
    else waitForNewHost();
  }
  function promoteToHost() {
    var code = Net.code;
    Net.roster = Net.roster.filter(function (pp) { return !pp.host; });
    Net.roster.forEach(function (pp) { if (pp.pid === Net.myPid) pp.host = true; });
    var tries = 0;
    (function attempt() {
      if (!Net.migrating) return;
      var peer = new RealPeer('yyh-tgsh-' + code + '-host');
      Net.peer = peer;
      peer.on('open', function (id) {
        Net.hostPid = id; Net.isHost = true; Net.migrating = false; Net.timeOffset = 0; // 升格房主後自己就是時間基準
        sysChat('👑 你已接管成為新房主，朋友們正在重連…');
        renderLobby(); updateDock();
        platBroadcast({ kind: 'roster', players: Net.roster, code: Net.code });
        migrateGame(true);
        if (Net.tourn) setTimeout(tournAdopt, 1200);
      });
      peer.on('connection', function (c) {
        Net.conns[c.peer] = c; wireConn(c);
        if (Net.gamePeer && !Net.gamePeer._destroyed) Net.gamePeer._deliver(c);
      });
      peer.on('call', function (call) { handleCall(call); });
      peer.on('error', function (err) {
        if (err && err.type === 'unavailable-id' && tries < 10 && Net.migrating) {
          tries++; try { peer.destroy(); } catch (e) {}
          setTimeout(attempt, 2000); return;
        }
        if (Net.migrating) { Net.migrating = false; endSession('⚠️ 接管失敗，連線結束'); }
      });
    })();
  }
  function waitForNewHost() {
    var tries = 0;
    (function attempt() {
      if (!Net.migrating) return;
      tries++;
      if (tries > 16) { Net.migrating = false; endSession('⚠️ 房主離線且接管逾時，連線結束'); return; }
      var c = Net.peer.connect(Net.hostPid);
      var done = false;
      c.on('open', function () {
        if (done) return; done = true;
        Net.conns[Net.hostPid] = c; wireConn(c);
        Net.migrating = false;
        Net.restored = !!Net.inMatch; // 接管重連：對局中才需要擋 launch 重播（遊戲已由 migrateGame 重設）；不在對局中（房間頁斷線）不可設，否則旗標殘留會吞掉下一局的 launch（v1.14.2 稽核修）
        platSend(c, { kind: 'join', name: Net.me.name, color: Net.me.color, uid: Net.myUid, ver: PLAT_VERSION });
        sysChat('📡 已重連到新房主');
        renderLobby(); updateDock();
        migrateGame(false);
      });
      setTimeout(function () { if (!done && Net.migrating) { try { c.close(); } catch (e) {} attempt(); } }, 3000);
    })();
  }
  function migrateGame(amHost) {
    var g = Net.inMatch; if (!g) return;
    var hk = window['__PLAT_HOOKS_' + g]; if (!hk) return;
    var sess = { code: Net.code, name: Net.me.name, color: Net.me.color, isHost: amHost, mode: Net.matchMode || 'coop' };
    window.__PLAT_CREATING_GAME = g;
    if (hk.migrate) { try { hk.migrate(amHost, sess); } catch (e) { console.error('[plat] migrate ' + g + ' failed', e); platToast('⚠️ 遊戲接管重設失敗，可能需要回房間頁重開'); } }
    else if (hk.enter) { try { hk.enter(sess); } catch (e) { console.error('[plat] migrate-enter ' + g + ' failed', e); platToast('⚠️ 遊戲接管重設失敗，可能需要回房間頁重開'); } }
    window.__PLAT_CREATING_GAME = null;
  }
  function teardownPeer() {
    Net.ending = true;
    try { if (Net.peer) Net.peer.destroy(); } catch (e) {}
    Net.peer = null; Net.conns = {}; Net.active = false; Net.ending = false;
  }
  function endSession(msg) {
    Net.migrating = false;
    Net.restored = false; // 場次結束一律清接管旗標，不讓它殘留吞下一局 launch
    rejoinBusy(false);
    if (Net.hub) { Net.hub.enteredAt = 0; Net.hub.ready = {}; Net.hub.spec = {}; }
    Net.lastLaunch = null;
    if (!Net.active && !Net.peer) { showIdle(); return; }
    var g = Net.inMatch; Net.inMatch = null; Net.matchMode = null;
    stopVideo();
    teardownPeer();
    Net.roster = []; Net.gamePeer = null; Net.isHost = false;
    tournClear();
    updateDock(); closeChat(); showIdle(); renderLobby();
    if (g) { var hk = window['__PLAT_HOOKS_' + g]; if (hk && hk.exit) { try { hk.exit(); } catch (e) {} } }
    window.PLAT_show('lobby');
    if (msg) lobbyMsg(msg);
  }
  function createRoom() {
    if (Net.peer && !Net.peer.destroyed) return; // 已有 peer 時重入建房只會產生雙 peer 狀態混亂
    var name = readIdentity();
    if (!name) { lobbyMsg('⚠️ 請先輸入暱稱'); return; }
    var code = storeGet('plat_code');
    if (!code) { code = String(Math.floor(1000 + Math.random() * 9000)); storeSet('plat_code', code); }
    Net.code = code; Net.joinRetry = false;
    storeSet('plat_room', code); storeSet('plat_room_role', 'host');
    lobbyMsg('正在建立房間…');
    makeHostPeer(code);
  }
  function makeHostPeer(code) {
    var p = new RealPeer('yyh-tgsh-' + code + '-host');
    Net.peer = p;
    p.on('open', function (id) {
      Net.myPid = id; Net.hostPid = id; Net.isHost = true; Net.active = true; Net.timeOffset = 0;
      Net.roster = [{ pid: id, uid: Net.myUid, ver: PLAT_VERSION, name: Net.me.name, color: Net.me.color, host: true }];
      lobbyMsg(''); renderLobby(); updateDock();
      sysChat('🏠 房間已建立，房號 ' + code + '（把房號告訴朋友）');
      maybeAutoEnterRoom();
    });
    p.on('connection', function (c) {
      Net.conns[c.peer] = c; wireConn(c);
      if (Net.gamePeer && !Net.gamePeer._destroyed) Net.gamePeer._deliver(c);
    });
    p.on('call', function (call) { handleCall(call); });
    p.on('error', function (err) {
      if (err && err.type === 'unavailable-id' && !Net.joinRetry) {
        Net.joinRetry = true;
        var nc = String(Math.floor(1000 + Math.random() * 9000));
        storeSet('plat_code', nc); Net.code = nc;
        try { p.destroy(); } catch (e) {}
        makeHostPeer(nc);
        return;
      }
      lobbyMsg('⚠️ 建立房間失敗：' + (err && err.type ? err.type : '未知錯誤'));
      teardownPeer(); showIdle();
    });
  }
  function joinRoom() {
    if (Net.peer && !Net.peer.destroyed) return; // 同 createRoom：防重入雙 peer
    var name = readIdentity();
    if (!name) { lobbyMsg('⚠️ 請先輸入暱稱'); return; }
    var code = ($('lob-code').value || '').trim();
    if (code.length !== 4) { lobbyMsg('⚠️ 請輸入 4 位數房號'); return; }
    Net.code = code; Net.hostPid = 'yyh-tgsh-' + code + '-host'; Net.timeOffset = 0; // 換房重新估計時鐘偏移
    storeSet('plat_room', code); storeSet('plat_room_role', 'guest');
    lobbyMsg('正在連線到房間 ' + code + '…');
    var p = new RealPeer();
    Net.peer = p;
    p.on('open', function (id) {
      Net.myPid = id;
      var c = p.connect(Net.hostPid);
      Net.conns[Net.hostPid] = c; wireConn(c);
      c.on('open', function () {
        Net.active = true; Net.isHost = false;
        platSend(c, { kind: 'join', name: Net.me.name, color: Net.me.color, uid: Net.myUid, ver: PLAT_VERSION });
        lobbyMsg('已連上房間，等待房主確認…');
        updateDock();
      });
    });
    p.on('call', function (call) { handleCall(call); });
    p.on('error', function (err) {
      if (err && err.type === 'peer-unavailable') { lobbyMsg('⚠️ 找不到這個房號，房主可能還沒建立房間'); storeSet('plat_room', ''); teardownPeer(); showIdle(); return; }
      if (!Net.active) { lobbyMsg('⚠️ 連線失敗：' + (err && err.type ? err.type : '')); teardownPeer(); showIdle(); }
    });
  }
  function leaveRoom() {
    if (!Net.active) { showIdle(); return; }
    if (Net.isHost) platBroadcast({ kind: 'bye' });
    else platToHost({ kind: 'leave', pid: Net.myPid });
    storeSet('plat_room', '');
    endSession('');
    lobbyMsg('已離開房間');
  }

  // ---------- 進/出對局 ----------
  function waitForHook(game, cb, retried) {
    var tries = 0;
    (function poll() {
      var hk = window['__PLAT_HOOKS_' + game];
      if (hk && hk.enter) { cb(hk); return; }
      tries++;
      if (tries === 25) platToast('⏳ 遊戲還在載入，正在等它就緒…');
      if (tries < 120) { setTimeout(poll, 400); return; }
      // 等滿 48 秒還沒就緒：不要默默死掉——強制重啟這款遊戲再等一輪（真機上 fetch/eval/掛載任何一步卡住都靠這裡自癒）
      if (!retried) {
        platToast('⏳ 遊戲載入卡住，正在自動重新載入…');
        if (window.__PLAT_REBOOT) { try { window.__PLAT_REBOOT(game); } catch (e) {} }
        waitForHook(game, cb, true);
      } else {
        platToast('⚠️ 遊戲載入逾時，請回房間頁後再試一次');
      }
    })();
  }
  function tournSelfAck(what, round, game) {
    var t = Net.tourn; if (!t) return;
    var all = (t.acks = t.acks || {});
    var a = all[Net.myUid] || (all[Net.myUid] = {});
    a[what] = round; if (game) a.enteredGame = game;
  }
  // v1.11.0：建/入房完成先進殼的房間框架頁（不載入遊戲）；房主在房間頁按開始才 doLaunch。
  function maybeAutoEnterRoom() {
    if (!Net.active || Net.inMatch || Net.tourn) return;
    showHubRoom();
  }
  function doLaunch(game, mode, tournSess, hubCfg, resumeFlag, spectatorsArg) {
    if (window.PlatCountdown) window.PlatCountdown.hide(); if (window.PlatResults) window.PlatResults.hide(); if (!(typeof POD !== 'undefined' && POD.shownAt && Date.now() - POD.shownAt < 6000)) podHide(); // 剛播的頒獎台不擋：來賓先收 tourn-score 播台、隨後才被 return 帶回，立刻 podHide 會讓玩家永遠看不到小局結算
    Net._dq = {};
    Net.inMatch = game; Net.matchMode = mode || 'coop';
    var specUids = Array.isArray(spectatorsArg) ? spectatorsArg : hubSpecUids();
    var isSpec = !!(ensureHub().spec[Net.myUid] || specUids.indexOf(Net.myUid) >= 0);
    if (Net.isHost && !resumeFlag) setLiveMatch({ game: game, mode: mode || 'coop', players: hubRacers().map(function (p) { return p.uid || p.pid; }), tourn: !!tournSess }); // 房主權威快照：本場選手名單（回座鈕的判定依據，排除觀戰者）；resume 重入不重快照
    if (tournSess) { Net.armed.game = game; Net.roomTab = game; } else { Net.armed = { game: game, mode: mode || 'coop' }; Net.roomTab = game; } // 賽程局開局也要切到該局遊戲的分頁：全員落進該局等待室（名單/準備/開始），不要停在錦標賽面板（局間回來由 doReturnToLobby 再切回 tourn）
    Net.armedByGame[game] = mode || 'coop';
    try { localStorage.setItem('plat_armed_game', game); } catch (e) {}
    if (tournSess && Net.tourn) { Net.tourn.phase = tournSess.playoff ? 'playoff' : 'playing'; Net.tourn.round = tournSess.round; Net.tourn.curGame = game; Net.tourn.settled = false; }
    // 切換遊戲時先釋放 PlatRoom 的外來綁定：舊遊戲的等待室節點只是被隱藏、仍連在文件上，
    // 遊戲端自我修復 effect 不會主動讓出（isAttached && 已連接就跳過），不先 detach 新遊戲永遠掛不上等待室
    if (window.PlatBar && window.PlatBar.isAttached() && !window.PlatBar._elConnected()) window.PlatBar.detach(window.PlatBar._el()); // 同上：PlatBar 若抱著已卸載的死節點先放掉，新局遊戲端才掛得上（v1.55.1）
    if (window.PlatRoom && window.PlatRoom.isAttached()) {
      var prSlotEl = window.PlatRoom.getSlot();
      var prOwnerView = prSlotEl && prSlotEl.closest ? prSlotEl.closest('[id^="view-"]') : null;
      if (!prOwnerView || prOwnerView.id !== 'view-' + game) window.PlatRoom.detach();
    }
    renderLobby();
    window.PLAT_show(game);
    waitForHook(game, function (hk) {
      if (Net.inMatch !== game) return;
      window.__PLAT_CREATING_GAME = game; // enter 內建立的 VirtualPeer 蓋上本遊戲戳記（背景遊戲訊息靠它在 routeData 被丟棄）
      try { hk.enter({ code: Net.code, isHost: Net.isHost, name: Net.me.name, color: Net.me.color, mode: mode || 'coop', tourn: tournSess || null, settings: hubCfg || (tournSess && tournSess.settings) || null, hub: true, resume: !!resumeFlag, spectator: isSpec, spectators: specUids }); } catch (e) { console.error('[plat] enter ' + game + ' failed', e); platToast('⚠️ 遊戲啟動失敗，請回房間頁再試一次'); }
      window.__PLAT_CREATING_GAME = null;
      if (tournSess) { if (Net.isHost) tournSelfAck('entered', tournSess.round, game); else platToHost({ kind: 'tourn-ack', what: 'entered', round: tournSess.round, game: game, uid: Net.myUid }); }
    });
  }
  function exitGameHook(g) { var hk = window['__PLAT_HOOKS_' + g]; if (hk && hk.exit) { try { hk.exit(); } catch (e) {} } }
  function doReturnToLobby() {
    var g = Net.inMatch; Net.inMatch = null; Net.matchMode = null; Net.restored = false; // 回房間頁＝本局結束：接管旗標一律清，launch 重播沒來也不許殘留到下一局
    var Hrst = ensureHub(); if (Hrst && Hrst.ready) { var hadReady = Object.keys(Hrst.ready).some(function (k) { return Hrst.ready[k]; }); Hrst.ready = {}; if (hadReady && Net.isHost) hubStateBroadcast(); } // 2026-11-21 稽核裁示：回房間頁重置全員 ready——閘門是「每局開始前全員當下同意」，上局的準備不帶進新局；錦標賽局間走 tourn acks、不依賴 H.ready，不受影響
    if (Net.isHost && Net.liveMatch) setLiveMatch(null); // 房主回房間頁＝本場散場（他是錨點）；來賓自己回頁不清——那是房間裡還在進行的比賽
    if (g) exitGameHook(g);
    Net._dq = {};
    // 注意：這裡不 podHide——頒獎台是回大廳的儀式，來賓先收到 tourn-score 播台、隨後才被 return 帶回大廳，藏掉就永遠看不到
    if (window.PlatCountdown) window.PlatCountdown.hide(); if (window.PlatResults) window.PlatResults.hide();
    if (Net.tourn) { if (Net.isHost) tournSelfAck('lobby', Net.tourn.round); else platToHost({ kind: 'tourn-ack', what: 'lobby', round: Net.tourn.round, uid: Net.myUid }); }
    // v1.11.0：還在房間裡就回殼的房間框架頁（賽程中停在錦標賽分頁），不載入遊戲、不經過選單頁
    if (Net.active) {
      Net.roomTab = Net.tourn ? 'tourn' : Net.armed.game;
      showHubRoom();
    } else { renderLobby(); window.PLAT_show('lobby'); }
  }
  window.__PLAT_NOTIFY = function (type) {
    if (type === 'game-exit') {
      if (!Net.inMatch) return;
      if (Net.isHost) { platBroadcast({ kind: 'return' }); doReturnToLobby(); }
      else doReturnToLobby(); // v1.12.0：來賓按回等待室＝只有自己回房間頁（其他人繼續對局），不再只清 inMatch 把人卡在遊戲首頁
    } else if (type === 'player-leave') {
      // v1.12.0：連線模式個人退出——只有自己離房回大廳，其他人繼續；房主退出先廣播 host-leaving，其餘人走接管選舉升格新房主
      if (!Net.active || Net.leaving) return;
      Net.leaving = true;
      if (Net.isHost) platBroadcast({ kind: 'host-leaving' });
      setTimeout(function () { Net.leaving = false; endSession('你已離開房間'); }, 350); // 留一點時間讓遊戲層的 LEAVE 訊號先送出
    } else if (type === 'host-gone') {
      onHostConnLost(); // 接管流程（殼層選舉升格），不再直接結束連線
    }
  };


  // ---------- 混合大亂鬥賽程 PlatTourn（房主權威；嗅探遊戲訊息計分；設計見 phase-d-design.md） ----------
  var TOURN_PTS = [10, 7, 5, 3, 2];
  function tournPts(rank) { return rank <= 5 ? TOURN_PTS[rank - 1] : 1; }
  function tournGameName(g) { return g === 'sudoku' ? '🔢 數獨' : (g === 'mines' ? '💣 踩地雷' : (g === 'akari' ? '💡 美術燈' : '🌉 數橋')); }
  function tournGameLabel(g) { return tournGameName(g) + ((g === 'mines' || g === 'akari') ? '競速' : '大亂鬥'); } // 地雷/美術燈錦標賽是純競速，不叫大亂鬥
  function tournGamePlain(g) { return (g === 'sudoku' ? '數獨' : (g === 'mines' ? '踩地雷' : (g === 'akari' ? '美術燈' : '數橋'))) + ((g === 'mines' || g === 'akari') ? '競速' : '大亂鬥'); } // v1.79.0：sysChat 純文字版（開頭獎盃已換 SVG，中段不再留遊戲 emoji）
  function tournUidByName(name) {
    var t = Net.tourn; if (!t || !name) return null;
    var n = normName(name);
    for (var i = 0; i < t.entrants.length; i++) if (normName(t.entrants[i].name) === n) return t.entrants[i].uid;
    return null;
  }
  function tournEntrant(key) { var t = Net.tourn; if (!t) return null; for (var i = 0; i < t.entrants.length; i++) if (t.entrants[i].uid === key) return t.entrants[i]; return null; }
  function tournEntrantByPid(pid) { var t = Net.tourn; if (!t) return null; for (var i = 0; i < t.entrants.length; i++) if (t.entrants[i].pid === pid) return t.entrants[i]; return null; }
  function tournRebind() { // 參賽者 pid 隨重連/接管變動：以 uid 把 entrant 的傳輸 pid 對回當下名單
    var t = Net.tourn; if (!t) return;
    t.entrants.forEach(function (e) {
      if (!e.uid) return;
      for (var i = 0; i < Net.roster.length; i++) { var rp = Net.roster[i]; if (rp.uid === e.uid) { e.pid = rp.pid; e.name = rp.name || e.name; e.color = rp.color || e.color; break; } }
    });
  }
  function tournStationSpec(t) { // 本站具體規格（v1.83.0）：stations 缺失（舊房主）/加賽/遊戲不符→null，走四款全域設定照舊
    if (!t || t.phase === 'playoff' || !Array.isArray(t.stations)) return null;
    var st = t.stations[t.round - 1];
    if (!st || st.game !== t.curGame) return null;
    return tournNormSpec(t.curGame, st.spec, t[t.curGame]);
  }
  function tournSess() {
    var t = Net.tourn; if (!t) return null;
    var S = t.sudoku || {}, Hh = t.hashi || {}, M = t.mines || {}, A = t.akari || {};
    var sp = tournStationSpec(t); // 每站規格烘進既有 settings/sizeId/diffId：舊版來賓不認 stations 也照本站規格開局
    var eff = sp || tournNormSpec(t.curGame, null, t[t.curGame]); // 全域值也正規化夾回支援範圍（跨版/損毀 cfg 不讓開局失敗）
    var tpol = (t.policy && typeof t.policy === 'object') ? { items: t.policy.items !== false, hint: !!t.policy.hint } : hubTournPolicy(); // v1.85.0 錦標賽政策（舊房主 cfg 無 policy＝預設道具開/提示關；hintOn 附加欄位舊來賓忽略）
    var settings = null;
    if (t.curGame === 'sudoku') settings = { mode: 'brawl', sizeId: eff.sizeId, diffId: eff.diffId, hintOn: tpol.hint, itemsOn: tpol.items,
      brawl: { winnersCount: t.entrants.length, allowWeapons: tpol.items && S.allowWeapons !== false, allowGifts: tpol.items && S.allowGifts !== false, allowYellowHint: !!S.allowYellowHint, showNumbersInGodMode: !!S.showNumbersInGodMode, allowOthersToPlayAgain: true, allowQuickFill: !!S.allowQuickFill, allowTraversal: !!S.allowTraversal, hideAnswers: true, weaponStartTime: (S.weaponStartTime == null ? 60 : S.weaponStartTime), hintOn: tpol.hint } };
    else if (t.curGame === 'hashi') settings = { mode: 'brawl', sizeId: eff.sizeId, customW: eff.custom ? eff.custom.w : undefined, customH: eff.custom ? eff.custom.h : undefined, custom: eff.custom || undefined, hintOn: tpol.hint, itemsOn: tpol.items,
      brawl: { itemsEnabled: tpol.items && Hh.itemsEnabled !== false, godNumbers: Hh.godNumbers !== false, hintOn: tpol.hint } };
    else if (t.curGame === 'mines') settings = { mode: 'brawl', sizeId: eff.sizeId, custom: eff.custom || undefined, allowItems: tpol.items && M.allowItems !== false, itemStartTime: (M.itemStartTime == null ? 60 : M.itemStartTime), hintOn: tpol.hint, itemsOn: tpol.items, brawl: {} };
    else if (t.curGame === 'akari') settings = { mode: 'race', sizeId: eff.sizeId, allowItems: tpol.items && A.allowItems !== false, itemStartTime: (A.itemStartTime == null ? 60 : A.itemStartTime), hintOn: tpol.hint, itemsOn: tpol.items, brawl: {} };
    return { round: t.round, total: t.totalRounds, playoff: t.phase === 'playoff', entrants: t.entrants.length, hintOn: tpol.hint, itemsOn: tpol.items,
      roster: t.entrants.map(function (e) { return { uid: e.uid, name: e.name, color: e.color }; }),
      sizeId: eff.sizeId, diffId: t.curGame === 'sudoku' ? eff.diffId : tournNormSpec('sudoku', null, S).diffId, customW: eff.custom ? eff.custom.w : undefined, customH: eff.custom ? eff.custom.h : undefined, roundSecs: t.roundSecs, settings: settings,
      station: sp ? { game: t.curGame, spec: sp } : undefined }; // station 為附加欄位（新版顯示/除錯用），舊版忽略
  }
  function tournBuildRounds(order, n) {
    n = n || 5;
    var rounds = [], i;
    var games = ['sudoku', 'hashi', 'mines', 'akari']; // 四款循環（數獨→數橋→地雷→美術燈），以選定的起頭款為首
    if (order === 'random') { for (i = 0; i < n; i++) rounds.push(games[Math.floor(Math.random() * games.length)]); return rounds; }
    var first = order === 'alt-h' ? 'hashi' : (order === 'alt-m' ? 'mines' : (order === 'alt-a' ? 'akari' : 'sudoku'));
    var start = games.indexOf(first);
    for (i = 0; i < n; i++) rounds.push(games[(start + i) % games.length]);
    return rounds;
  }
  // （v1.11.0 起錦標賽設定改讀房間框架的表單 hub cfg，不再讀各遊戲的等待室——遊戲在開賽前根本不載入）
  function tournPublicCfg() {
    var t = Net.tourn;
    return { rounds: t.rounds, order: t.order, mode: t.mode, stations: t.stations, sudoku: t.sudoku, hashi: t.hashi, mines: t.mines, akari: t.akari, roundSecs: t.roundSecs, totalRounds: t.totalRounds, entrants: t.entrants, policy: t.policy || hubTournPolicy() }; // mode/stations 為 v1.83.0、policy 為 v1.85.0 附加欄位，舊版忽略、照 rounds＋全域設定跟賽程
  }
  function tournNewState(cfg, phase) {
    Net._podiumKey = '';
    cfg = cfg && typeof cfg === 'object' ? cfg : {};
    var entrants = Array.isArray(cfg.entrants) ? cfg.entrants : [];
    var totals = {}, wins = {};
    entrants.forEach(function (e) { totals[e.uid] = 0; wins[e.uid] = 0; });
    var roundsIn = Array.isArray(cfg.rounds) ? cfg.rounds : [];
    var total = Math.round(Number(cfg.totalRounds)) || roundsIn.length || 5;
    total = Math.max(1, Math.min(20, total)); // v1.83.0：站數 1–20（舊房主最多 10，照舊）
    var rounds = [];
    for (var i = 0; i < total; i++) { var g = roundsIn[i]; if (TOURN_SEQ.indexOf(g) < 0) g = rounds.length ? TOURN_SEQ[(TOURN_SEQ.indexOf(rounds[rounds.length - 1]) + 1) % 4] : 'sudoku'; rounds.push(g); }
    var stations = null; // 舊房主 cfg 無 stations→null，全程走全域設定（行為與舊版逐字相同）
    if (Array.isArray(cfg.stations)) stations = rounds.map(function (g2, i2) { var st = cfg.stations[i2]; return { game: g2, spec: tournNormSpec(g2, st && st.game === g2 ? st.spec : null, cfg[g2]) }; });
    var mode = TOURN_MODES.indexOf(cfg.mode) >= 0 ? cfg.mode : (TOURN_MODES.indexOf(cfg.order) >= 0 ? cfg.order : 'custom');
    var secs = Number(cfg.roundSecs); if (isNaN(secs)) secs = 300;
    return { phase: phase, round: 1, totalRounds: total, order: cfg.order || mode, mode: mode, rounds: rounds, stations: stations,
      sudoku: cfg.sudoku || { sizeId: 9, diffId: 'medium' }, hashi: cfg.hashi || { sizeId: 2 }, mines: cfg.mines || { sizeId: 9, custom: null }, akari: cfg.akari || { sizeId: 10 }, policy: (cfg.policy && typeof cfg.policy === 'object') ? { items: cfg.policy.items !== false, hint: !!cfg.policy.hint } : { items: true, hint: false }, roundSecs: Math.max(0, secs), entrants: entrants,
      totals: totals, wins: wins, history: [], curGame: null, settled: false, startedAt: 0, endsAt: 0,
      progress: {}, finishOrder: [], boom: {}, stats: {}, uidMap: {}, cellTrack: {}, totalBlanks: 0, disc: {}, acks: {}, timer: null, armTimer: null, nextAt: 0, nextTimer: null, tiedPids: null, champion: null, endNote: '', summaryStats: null, awards: null };
  }
  function tournCreate() {
    if (!Net.isHost || Net.tourn) return;
    var sC = ensureHub().cfg.sudoku, hC = ensureHub().cfg.hashi, mC = ensureHub().cfg.mines, aC = ensureHub().cfg.akari || { sizeId: 10 };
    var pick = tournPickGet();
    var mode = TOURN_MODES.indexOf(pick.mode) >= 0 ? pick.mode : 'custom';
    // 排程模式（v1.83.0）：平均循環整串重排均分；隨機在開賽這一刻決定（房主權威，經 tourn-setup 同步全員）；自訂照卡片
    var rounds = mode === 'rotate' ? tournBuildRounds('alt-s', pick.count)
      : (mode === 'random' ? tournBuildRounds('random', pick.count) : pick.rounds.slice(0, pick.count));
    var cfg = { order: mode, mode: mode,
      sudoku: { sizeId: tournNormSpec('sudoku', sC, {}).sizeId, diffId: tournNormSpec('sudoku', sC, {}).diffId, allowWeapons: sC.allowWeapons !== false, allowGifts: sC.allowGifts !== false, allowYellowHint: !!sC.allowYellowHint, showNumbersInGodMode: !!sC.showNumbersInGodMode, allowQuickFill: !!sC.allowQuickFill, allowTraversal: !!sC.allowTraversal, weaponStartTime: (function () { var w = Number(sC.weaponStartTime); return isNaN(w) ? 60 : Math.max(0, Math.min(600, w)); })() },
      hashi: { sizeId: String(hC.sizeId) === 'custom' ? 'custom' : tournNormSpec('hashi', hC, {}).sizeId, custom: String(hC.sizeId) === 'custom' ? tournNormHashiCustom(hC) : null, itemsEnabled: hC.itemsEnabled !== false, godNumbers: hC.godNumbers !== false },
      mines: { sizeId: String(mC.sizeId) === 'custom' ? 'custom' : tournNormSpec('mines', mC, {}).sizeId, custom: String(mC.sizeId) === 'custom' ? hubMinesCustom(mC) : null, allowItems: mC.allowItems !== false, itemStartTime: (function () { var w = Number(mC.itemStartTime); return isNaN(w) ? 60 : Math.max(0, Math.min(600, w)); })() }, // 錦標賽地雷回合沿用對局設定的盤面（含自訂）
      akari: { sizeId: tournNormSpec('akari', aC, {}).sizeId, allowItems: aC.allowItems !== false, itemStartTime: (function () { var w = Number(aC.itemStartTime); return isNaN(w) ? 60 : Math.max(0, Math.min(600, w)); })() },
      policy: hubTournPolicy(), // v1.85.0 開賽定版（附加欄位，舊來賓忽略、道具欄位已烘進各局 settings）
      roundSecs: Number(($('t-secs') || {}).value) || 300, totalRounds: pick.count, rounds: rounds,
      entrants: hubRacers().map(function (p) { return { pid: p.pid, uid: p.uid || p.pid, name: p.name, color: p.color }; }) };
    // 每站具體規格：逐站覆寫（標籤相符才生效）疊在四款全域設定上，開賽即定版同步；隨機站抽到不同遊戲時覆寫不生效、跟隨全域
    cfg.stations = rounds.map(function (g, i) {
      var specIn = pick.specs[i] && pick.specs[i].game === g ? pick.specs[i] : null;
      var fb = g === 'mines' ? { sizeId: cfg.mines.sizeId, custom: cfg.mines.custom || hubMinesCustom(mC) } : (g === 'hashi' ? { sizeId: cfg.hashi.sizeId, custom: cfg.hashi.custom || tournNormHashiCustom(hC) } : cfg[g]);
      return { game: g, spec: tournNormSpec(g, specIn, fb) };
    });
    if (mode === 'random') pick.rounds = rounds.slice(); // 中止賽程後房主卡片顯示本屆抽到的賽程（再開賽會重抽）
    var badVer = Net.roster.filter(function (p) { return p.ver && p.ver !== PLAT_VERSION; });
    if (badVer.length) sysChat('⚠️ ' + badVer.map(function (p) { return (p.name || '玩家') + '（' + p.ver + '）'; }).join('、') + ' 的版本和房主（' + PLAT_VERSION + '）不同，可能連線異常');
    Net.tourn = tournNewState(cfg, 'playing');
    platBroadcast({ kind: 'tourn-setup', cfg: tournPublicCfg() });
    sysChat('🏆 錦標賽開始！共 ' + cfg.totalRounds + ' 局');
    tournStartRound();
  }
  function tournStartRound() {
    var t = Net.tourn; if (!t) return;
    t.curGame = t.phase === 'playoff' ? 'hashi' : t.rounds[t.round - 1];
    t.settled = false; t.startedAt = 0; t.endsAt = 0;
    t.progress = {}; t.finishOrder = []; t.boom = {}; t.stats = {}; t.uidMap = {}; t.cellTrack = {}; t.totalBlanks = 0; t.disc = {};
    t.nextAt = 0;
    if (t.timer) { clearTimeout(t.timer); t.timer = null; }
    if (t.armTimer) { clearTimeout(t.armTimer); t.armTimer = null; }
    if (t.nextTimer) { clearTimeout(t.nextTimer); t.nextTimer = null; }
    var sess = tournSess();
    var specUids = hubSpecUids();
    platBroadcast({ kind: 'launch', game: t.curGame, mode: 'brawl', tourn: sess, spectators: specUids });
    doLaunch(t.curGame, 'brawl', sess, null, false, specUids);
    sysChat('🏆 第 ' + t.round + ' 局：' + tournGamePlain(t.curGame));
    if (t.roundSecs > 0) {
      t.armTimer = setTimeout(function () {
        if (Net.tourn === t && !t.startedAt && !t.settled) { t.startedAt = Date.now(); t.endsAt = Date.now() + t.roundSecs * 1000; tournArmTimer(); }
      }, 120000);
    }
    renderTourn();
  }
  function tournArmTimer() {
    var t = Net.tourn; if (!t) return;
    if (t.timer) clearTimeout(t.timer);
    t.timer = setTimeout(function () { if (Net.tourn === t && !t.settled) tournSettle(); }, Math.max(0, t.endsAt - Date.now()) + 250);
  }
  function tournMarkFinished(key) {
    var t = Net.tourn; if (!t || !key || t.settled) return;
    if (t.finishOrder.indexOf(key) < 0) { t.finishOrder.push(key); t.progress[key] = 100; }
    tournSnapshot(true);
    tournCheckDone();
  }
  function tournCheckDone() {
    var t = Net.tourn; if (!t || t.settled) return;
    var anyFinished = t.finishOrder.length > 0;
    var done = t.entrants.every(function (e) {
      if (t.finishOrder.indexOf(e.uid) >= 0) return true;
      if (t.boom && t.boom[e.uid]) return true; // 踩地雷出局＝本局了結（照當時進度排名；不走 finishOrder 以免進度被灌成 100）
      // 未到者不擋結算（使用者 2026-10-24 規則）：本局從未進場（entered ack 非本局）且無任何進度流量，
      // 而其他人已完賽時視同了結——結算時他以進度 0 排最後；中途加入的權利只到結算發生前為止
      if (anyFinished) {
        var ack = (t.acks || {})[e.uid] || {};
        if (ack.entered !== t.round && !(t.progress[e.uid] > 0)) return true;
      }
      if (!t.disc[e.uid]) return false;
      // 斷線旗標只在本人真的不在房間時才算數：重連回來的選手還在玩，要等他完賽，不能提前結算
      var present = Net.roster.some(function (p) { return (p.uid || p.pid) === e.uid || p.pid === e.pid; });
      return !present;
    });
    if (done) tournSettle();
  }
  function tournDecideChampion() {
    var t = Net.tourn;
    var sorted = t.entrants.slice().sort(function (a, b) { return (t.totals[b.uid] || 0) - (t.totals[a.uid] || 0); });
    var top = t.totals[sorted[0].uid] || 0;
    var tied = sorted.filter(function (e) { return (t.totals[e.uid] || 0) === top; }).map(function (e) { return e.uid; });
    if (tied.length === 1) return { champion: tied[0], note: '' };
    var bestWins = -1; tied.forEach(function (k) { bestWins = Math.max(bestWins, t.wins[k] || 0); });
    var winTied = tied.filter(function (k) { return (t.wins[k] || 0) === bestWins; });
    if (winTied.length === 1) return { champion: winTied[0], note: '同分比冠軍局數（' + bestWins + ' 次第 1 名）決勝' };
    return { champion: null, tied: winTied };
  }
  // ===== v1.8.1 等待室分頁：分頁列長在等待室（PlatRoom）頂部，房內切換，不經過多人連線選單頁 =====
  var roomTabsSig = '';
  var _tournNodeCache = {};
  function tournNode(id) {
    var n = _tournNodeCache[id];
    if (n && n.id === id) return n;
    n = document.getElementById(id);
    if (n) _tournNodeCache[id] = n;
    return n || null;
  }
  function rescueTournNodes() {
    var home = document.getElementById('lob-panel-tourn'); if (!home) return;
    ['lob-tourn-setup', 'lob-tourn-note', 't-cards-guest', 'lob-tourn'].forEach(function (id) {
      var n = tournNode(id);
      if (n && n.parentNode !== home) home.appendChild(n);
    });
  }
  function renderRoomTabs() {
    if (typeof prRegion !== 'function' || typeof PR === 'undefined' || !PR.el) return;
    var tabsRg = prRegion('tabs'), tournRg = prRegion('tourn');
    if (!tabsRg && !tournRg) return;
    var showTourn = Net.roomTab === 'tourn';
    if (tournRg) {
      tournRg.style.display = showTourn ? 'block' : 'none';
      if (showTourn) {
        ['lob-tourn-setup', 'lob-tourn-note', 't-cards-guest', 'lob-tourn'].forEach(function (id) {
          var n = tournNode(id);
          if (n && n.parentNode !== tournRg) tournRg.appendChild(n);
        });
      } else rescueTournNodes();
    }
    var ro = prRegion('roster'), ct = prRegion('controls');
    if (ro) ro.style.display = '';
    if (ct) ct.style.display = '';
    var gameCard = prRegion('game-card');
    if (gameCard) gameCard.style.display = showTourn ? 'none' : '';
    if (PR.slot) PR.slot.style.display = showTourn ? 'none' : '';
    var t = Net.tourn;
    var tournLive = !!(t && t.phase !== 'ended');
    // Sync header segmented mode switcher (單局對戰 vs 錦標賽)
    var bSingle = PR.el.querySelector('[data-rtab-single]');
    var bTourn = PR.el.querySelector('[data-rtab="tourn"]');
    if (bSingle) {
      bSingle.classList.toggle('is-on', !showTourn);
      bSingle.disabled = !Net.isHost || tournLive;
      bSingle.title = !Net.isHost ? '由房主切換分頁，跟著房主同步' : (tournLive ? '賽程進行中不可切換' : '');
    }
    if (bTourn) {
      bTourn.classList.toggle('is-on', showTourn);
      bTourn.disabled = !Net.isHost;
      bTourn.title = !Net.isHost ? '由房主切換分頁，跟著房主同步' : '';
    }
    if (!tabsRg) return;
    var sig = [Net.armed.game, Net.armed.mode, Net.roomTab, Net.isHost ? 'H' : 'G', t ? t.phase + ':' + t.round : '-', tournLive ? 'L' : ''].join('|');
    if (sig === roomTabsSig && tabsRg.innerHTML) return;
    roomTabsSig = sig;
    var tiles = [
      { id: 'sudoku', zh: '數獨', en: 'Sudoku', bg: '#ffcc00' },
      { id: 'hashi', zh: '數橋', en: 'Hashi', bg: '#4ade80' },
      { id: 'mines', zh: '踩地雷', en: 'Mines', bg: '#fb923c' },
      { id: 'akari', zh: '美術燈', en: 'Akari', bg: '#60a5fa' }
    ];
    var h = '<div class="flex items-center justify-between gap-2 mb-2"><h3 class="font-black text-base text-[#1e293b]">選擇本局遊戲</h3>' + (Net.isHost ? '<span class="px-2 py-0.5 rounded-md border-2 border-[#1e293b] text-[11px] font-black text-[#1e293b]" style="background:#ffcc00">單局對戰</span>' : '<span class="px-2 py-0.5 rounded-md border border-slate-300 bg-slate-200 text-[11px] font-black text-slate-600">來賓唯讀</span>') + '</div>';
    h += '<div class="grid grid-cols-2 sm:grid-cols-4 gap-2" data-seg="roomtabs">';
    tiles.forEach(function (g) {
      var on = !showTourn && Net.armed.game === g.id;
      var dim = (tournLive && !on) || !Net.isHost;
      h += '<button type="button" data-rtab="' + g.id + '"' + (dim ? ' disabled' : '') + ' class="stitch-room-game-tile' + (on ? ' is-on' : '') + '" style="' + (on ? ('background:' + g.bg + ';border-color:#1e293b;color:#1e293b') : '') + '"><span class="text-sm md:text-base font-black leading-tight">' + g.zh + '</span><span class="text-[11px] font-bold opacity-75">' + g.en + '</span></button>';
    });
    h += '</div>';
    if (!showTourn) {
      if (tournLive) h += '<div class="text-center text-[11px] font-black text-amber-700 mt-2">' + platIconify('🏆 賽程進行中・本局由賽程決定') + '</div>';
      else if (Net.armed.game && Net.inMatch && Net.armed.game !== Net.inMatch) {
        var gn2 = Net.armed.game === 'hashi' ? '數橋' : (Net.armed.game === 'mines' ? '踩地雷' : (Net.armed.game === 'akari' ? '美術燈' : '數獨'));
        h += '<div class="text-center text-[11px] font-black text-sky-700 mt-2">' + (Net.isHost ? ('已選「' + gn2 + '」・按下方開始鈕帶大家過去') : ('房主已選「' + gn2 + '」・等房主開始後一起過去')) + '</div>';
      } else if (!Net.isHost) {
        h += '<div class="text-center text-[11px] font-black text-slate-400 mt-1.5">遊戲由房主選擇，跟著房主走</div>';
      }
    }
    tabsRg.innerHTML = h;
    var segC = tabsRg.querySelector('[data-seg="roomtabs"]'), segOn = segC && segC.querySelector('.lob-tab-on');
    if (segC && segOn) window.PlatSeg(segC, 'roomtabs', segOn, '#1e293b'); // K1：分頁指示片（首次定位不播、換頁才滑）
  }
  // 分頁選了別款遊戲時，房主按本房的「開始」＝帶全房去選定遊戲的等待室（回傳 true 表示已改道，不再啟動本房遊戲）
  function tryTransportStart() {
    if (!Net.isHost || Net.tourn || !Net.armed.game || !Net.inMatch || Net.armed.game === Net.inMatch) return false;
    var m = Net.armedByGame[Net.armed.game] || 'coop';
    platBroadcast({ kind: 'launch', game: Net.armed.game, mode: m });
    doLaunch(Net.armed.game, m);
    return true;
  }
  window.__PLAT_ROOMTAB = function (kind, val) {
    if (!Net.active || !Net.isHost) return;
    if (kind === 'tab' && val === 'tourn') { Net.roomTab = 'tourn'; platBroadcast({ kind: 'tab', tab: 'tourn' }); renderTourn(); renderRoomTabs(); if (hubVisible()) hubRender(); return; }
    var t = Net.tourn;
    if (kind === 'tab') {
      if (t && t.phase !== 'ended') return;
      if (t && t.phase === 'ended') tournAbort();
      // 分頁只是選遊戲（使用者定案）：只改選定＋廣播同步，不 launch、不換畫面；房主按等待室的開始鈕才帶大家過去
      Net.armed.game = val; Net.roomTab = val;
      platBroadcast({ kind: 'arm', game: val });
      platPreload();
      renderRoomTabs();
      prRenderRegions(); // 帶路標籤由 prRenderRegions 依 armed 重繪：不等遊戲端下一次 update（數橋等待室沒有每秒 update，標籤會永遠不變）
      if (hubVisible()) hubRender();
    }
  };
  function tournSettle() {
    var t = Net.tourn; if (!t || t.settled) return;
    t.settled = true;
    if (t.timer) { clearTimeout(t.timer); t.timer = null; }
    if (t.armTimer) { clearTimeout(t.armTimer); t.armTimer = null; }
    if (t.nextTimer) { clearTimeout(t.nextTimer); t.nextTimer = null; }
    var rest = t.entrants.filter(function (e) { return t.finishOrder.indexOf(e.uid) < 0; });
    rest.sort(function (a, b) { return (t.progress[b.uid] || 0) - (t.progress[a.uid] || 0); });
    var ordered = t.finishOrder.concat(rest.map(function (e) { return e.uid; }));
    var placements = ordered.map(function (key, i) {
      var en = tournEntrant(key);
      var st = (t.stats && t.stats[key]) || {};
      var isFin = t.finishOrder.indexOf(key) >= 0;
      var isBoom = !!(t.boom && t.boom[key]);
      var timeMs = (typeof st.timeMs === 'number' && st.timeMs > 0) ? st.timeMs : (isFin && t.startedAt ? Math.max(0, Date.now() - t.startedAt) : 0);
      return {
        uid: key, pid: en ? en.pid : null, name: en ? en.name : '玩家', color: en ? en.color : '#64748b',
        rank: i + 1, pts: tournPts(i + 1), progress: Math.floor(t.progress[key] || 0),
        finished: isFin, boom: isBoom,
        timeMs: timeMs, errors: Number(st.errors) || 0, itemHits: Number(st.itemHits) || 0
      };
    });
    placements.forEach(function (pl) { t.totals[pl.uid] = (t.totals[pl.uid] || 0) + pl.pts; if (pl.rank === 1) t.wins[pl.uid] = (t.wins[pl.uid] || 0) + 1; });
    t.history.push({ round: t.round, game: t.curGame, placements: placements });
    if (t.phase === 'playoff') {
      var champKey = null;
      for (var i = 0; i < placements.length; i++) { if (t.tiedPids && t.tiedPids.indexOf(placements[i].uid) >= 0) { champKey = placements[i].uid; break; } }
      tournFinish(champKey || placements[0].uid, '同分加賽決勝');
      return;
    }
    t.nextAt = 0;
    if (t.round >= t.totalRounds) {
      var res = tournDecideChampion();
      if (res.champion) { tournFinish(res.champion, res.note); return; }
      t.tiedPids = res.tied;
      t.phase = 'playoff-pending';
    } else {
      t.phase = 'standings';
      t.nextAt = Date.now() + 10000;
      t.nextTimer = setTimeout(function () {
        if (Net.tourn === t && t.phase === 'standings' && t.nextAt && Date.now() >= t.nextAt - 150) {
          t.nextAt = 0; t.nextTimer = null; t.round++; t.phase = 'playing'; tournStartRound();
        }
      }, 10050);
    }
    platBroadcast({ kind: 'tourn-score', round: t.round, game: t.curGame, placements: placements, totals: t.totals, wins: t.wins, history: t.history, phase: t.phase, stats: t.stats, nextAt: t.nextAt });
    tournReturnAll();
    renderTourn();
  }
  function tournCancelCountdown() {
    var t = Net.tourn;
    if (!t || !Net.isHost || t.phase !== 'standings') return;
    if (t.nextTimer) { clearTimeout(t.nextTimer); t.nextTimer = null; }
    t.nextAt = 0;
    platBroadcast({ kind: 'tourn-countdown', nextAt: 0 });
    renderTourn();
  }
  function tournFinish(champKey, note) {
    var t = Net.tourn; if (!t) return;
    t.phase = 'ended';
    t.nextAt = 0;
    if (t.nextTimer) { clearTimeout(t.nextTimer); t.nextTimer = null; }
    var en = tournEntrant(champKey);
    t.champion = { uid: champKey, pid: en ? en.pid : null, name: en ? en.name : '玩家' };
    t.endNote = note || '';
    var summaryStats = {};
    t.entrants.forEach(function (e) {
      summaryStats[e.uid] = { sumTimeMs: 0, finishedCount: 0, avgTimeMs: null, totalErrors: 0, totalItemHits: 0 };
    });
    (t.history || []).forEach(function (hr) {
      (hr.placements || []).forEach(function (pl) {
        var s = summaryStats[pl.uid];
        if (!s) return;
        s.totalErrors += (Number(pl.errors) || 0);
        s.totalItemHits += (Number(pl.itemHits) || 0);
        if (pl.finished && pl.timeMs > 0) { s.sumTimeMs += pl.timeMs; s.finishedCount++; }
      });
    });
    Object.keys(summaryStats).forEach(function (uid) {
      var s = summaryStats[uid];
      s.avgTimeMs = s.finishedCount > 0 ? Math.round(s.sumTimeMs / s.finishedCount) : null;
      delete s.sumTimeMs;
    });
    var fastest = null, disruptor = null, flawless = null, minErr = null;
    t.entrants.forEach(function (e) {
      var s = summaryStats[e.uid];
      if (!s) return;
      if (s.finishedCount > 0 && s.avgTimeMs !== null) {
        if (!fastest || s.avgTimeMs < fastest.avgTimeMs) {
          fastest = { uid: e.uid, name: e.name, color: e.color, label: '最速神手', avgTimeMs: s.avgTimeMs, valueText: homeFmtSecs(s.avgTimeMs / 1000) };
        }
      }
      if (s.totalItemHits > 0) {
        if (!disruptor || s.totalItemHits > disruptor.totalItemHits) {
          disruptor = { uid: e.uid, name: e.name, color: e.color, label: '干擾大師', totalItemHits: s.totalItemHits, valueText: s.totalItemHits + ' 次命中' };
        }
      }
      if (s.finishedCount > 0 && s.totalErrors === 0 && !flawless) {
        flawless = { uid: e.uid, name: e.name, color: e.color, label: '零失誤王', totalErrors: 0, valueText: '0 次失誤' };
      }
      if (s.finishedCount > 0) {
        if (!minErr || s.totalErrors < minErr.totalErrors) {
          minErr = { uid: e.uid, name: e.name, color: e.color, label: '最低失誤', totalErrors: s.totalErrors, valueText: s.totalErrors + ' 次失誤' };
        }
      }
    });
    if (!flawless && minErr) flawless = minErr;
    var awards = { fastest: fastest, disruptor: disruptor, flawless: flawless };
    t.summaryStats = summaryStats;
    t.awards = awards;
    platBroadcast({ kind: 'tourn-end', champion: t.champion, totals: t.totals, wins: t.wins, history: t.history, note: t.endNote, summaryStats: summaryStats, awards: awards });
    tournReturnAll();
    renderTourn();
  }
  function tournStateMsg() { // 完整賽程狀態（接管備份/重連同步用）
    var t = Net.tourn; if (!t) return null;
    return { kind: 'tourn-score', phase: t.phase, round: t.round, game: t.curGame, progress: t.progress, finishOrder: t.finishOrder, boom: t.boom, stats: t.stats, nextAt: t.nextAt || 0, totals: t.totals, wins: t.wins, history: t.history, tiedPids: t.tiedPids };
  }
  function tournSnapshot(force) { // 局中定期把進度/完賽序同步給全員，接管時新房主才有資料結算本局
    var t = Net.tourn; if (!t || !Net.isHost) return;
    var now = Date.now();
    if (!force && t._snapAt && now - t._snapAt < 2500) return;
    t._snapAt = now;
    var m = tournStateMsg(); if (m) platBroadcast(m);
  }
  function tournReturnAll() {
    if (Net.isHost) platBroadcast({ kind: 'return' });
    if (Net.inMatch) doReturnToLobby();
  }
  function tournAbort() {
    if (Net.isHost) { platBroadcast({ kind: 'tourn-abort' }); platBroadcast({ kind: 'tournpick', pick: tournPickGet() }); } // v1.83.0：中止後重同步賽程卡（隨機模式抽到的賽程也讓來賓一致）
    tournClear();
    renderLobby();
  }
  function tournClear() {
    var t = Net.tourn; if (!t) return;
    if (t.timer) clearTimeout(t.timer);
    if (t.armTimer) clearTimeout(t.armTimer);
    if (t.nextTimer) clearTimeout(t.nextTimer);
    Net.tourn = null;
  }
  function tournAdopt() { // 房主接管後續打：新房主用全員備份的狀態接著主持（局中斷→本局依備份進度結算；局間→直接接手面板）
    var t = Net.tourn; if (!t || !Net.isHost) return;
    if (t.timer) { clearTimeout(t.timer); t.timer = null; }
    if (t.armTimer) { clearTimeout(t.armTimer); t.armTimer = null; }
    if (t.nextTimer) { clearTimeout(t.nextTimer); t.nextTimer = null; }
    tournRebind();
    if (t.phase === 'playing' || t.phase === 'playoff') {
      t.settled = false;
      sysChat('👑 新房主接管賽程：本局依目前進度結算，賽程繼續進行');
      tournSettle();
    } else {
      sysChat('👑 新房主接管賽程：由新房主接著主持');
      var m2 = tournStateMsg(); if (m2) platBroadcast(m2);
      renderTourn();
    }
  }
  function tournRecordStats(uid, msg) {
    if (!uid || !msg || !Net.tourn) return;
    var t = Net.tourn;
    var st = (t.stats = t.stats || {})[uid] || (t.stats[uid] = { timeMs: 0, errors: 0, itemHits: 0, outcome: null });
    if (typeof msg.timeMs === 'number' && isFinite(msg.timeMs) && msg.timeMs > 0) st.timeMs = msg.timeMs;
    if (typeof msg.errorCount === 'number' && isFinite(msg.errorCount) && msg.errorCount >= 0) st.errors = msg.errorCount;
    if (typeof msg.itemHits === 'number' && isFinite(msg.itemHits) && msg.itemHits >= 0) st.itemHits = msg.itemHits;
  }
  window.__PLAT_REPORT_STATS = function (payload) {
    if (!payload || typeof payload !== 'object') return;
    if (Net.active && Net.isHost && Net.tourn) {
      var stMap = (Net.tourn.stats = Net.tourn.stats || {});
      stMap[Net.myUid] = {
        timeMs: Number(payload.timeMs) || 0,
        errors: Math.max(0, Number(payload.errors) || 0),
        itemHits: Math.max(0, Number(payload.itemHits) || 0),
        outcome: payload.outcome || null
      };
      tournSnapshot(false);
    } else if (Net.active) {
      platToHost({
        kind: 'round-stats',
        game: payload.game || Net.inMatch || '',
        timeMs: Number(payload.timeMs) || 0,
        errors: Math.max(0, Number(payload.errors) || 0),
        itemHits: Math.max(0, Number(payload.itemHits) || 0),
        outcome: payload.outcome || null
      });
    }
  };
  var CHEER_ACTIONS = [
    { id: 'cheer', emoji: '📣', label: '送出加油', text: '幫大家加油！' },
    { id: 'clap', emoji: '👏', label: '全場拍手', text: '全場拍手！' },
    { id: 'wow', emoji: '😮', label: '驚呼連連', text: '驚呼連連！' }
  ];
  var cheerLastSent = 0, cheerSubs = [];
  function deliverCheer(msg) {
    if (!msg) return;
    var act = null;
    for (var i = 0; i < CHEER_ACTIONS.length; i++) if (CHEER_ACTIONS[i].id === msg.action) { act = CHEER_ACTIONS[i]; break; }
    if (!act) return;
    cheerSubs.forEach(function (fn) { try { fn(msg, act); } catch (e) {} });
    var layer = $('plat-cheer-layer');
    if (!layer) return;
    while (layer.children.length >= 3) layer.removeChild(layer.firstChild);
    var pill = document.createElement('div');
    pill.className = 'plat-cheer-pill';
    var dot = document.createElement('span');
    dot.className = 'plat-cheer-dot' + (msg.color === 'rainbow' ? ' plat-rainbow-anim' : '');
    if (msg.color !== 'rainbow') dot.style.background = platSafeColor(msg.color);
    pill.appendChild(dot);
    var txt = document.createElement('span');
    txt.textContent = act.emoji + ' ' + (msg.name || '觀眾') + ' ' + act.text;
    pill.appendChild(txt);
    layer.appendChild(pill);
    setTimeout(function () {
      pill.classList.add('out');
      setTimeout(function () { if (pill.parentNode) pill.parentNode.removeChild(pill); }, 240);
    }, 2360);
  }
  window.PlatCheer = {
    ACTIONS: CHEER_ACTIONS,
    getCooldownMs: function () { return Math.max(0, 2000 - (Date.now() - cheerLastSent)); },
    send: function (actionId) {
      var ok = false;
      for (var i = 0; i < CHEER_ACTIONS.length; i++) if (CHEER_ACTIONS[i].id === actionId) ok = true;
      if (!ok || !Net.active) return false;
      if (Date.now() - cheerLastSent < 2000) return false;
      cheerLastSent = Date.now();
      if (Net.isHost) {
        var cMsg = { kind: 'cheer', action: actionId, uid: Net.myUid, name: Net.me.name, color: Net.me.color, at: cheerLastSent };
        platBroadcast(cMsg);
        deliverCheer(cMsg);
      } else {
        platToHost({ kind: 'cheer', action: actionId });
      }
      return true;
    },
    subscribe: function (fn) {
      if (typeof fn !== 'function') return function () {};
      cheerSubs.push(fn);
      return function () { cheerSubs = cheerSubs.filter(function (f) { return f !== fn; }); };
    }
  };
  // 嗅探遊戲訊息（只在房主端計分）：fromPid 是傳輸層 pid，身份以訊息內 uid/name 為準（轉發不影響）
  function tournSniff(fromPid, d) {
    var t = Net.tourn;
    if (!t || !Net.isHost || t.settled || !d || typeof d !== 'object' || d.__plat) return;
    if (t.phase !== 'playing' && t.phase !== 'playoff') return;
    if (d.type === 'JOIN' && d.uid && d.pName) t.uidMap[d.uid] = tournUidByName(d.pName) || (tournEntrantByPid(fromPid) || {}).uid || null;
    if (d.type === 'PLAYERS_UPDATE' && d.players) d.players.forEach(function (p) { if (p.id && p.name) { var pp = tournUidByName(p.name); if (pp) t.uidMap[p.id] = pp; } });
    if (d.uid && d.name) { var pn = tournUidByName(d.name); if (pn) t.uidMap[d.uid] = pn; }
    var pidOf = function (uid) { return (uid && t.uidMap[uid]) || null; };
    if (t.curGame === 'hashi') {
      if (d.type === 'RACE_START' && !t.startedAt) {
        t.startedAt = d.startAt || Date.now();
        if (t.roundSecs > 0) { t.endsAt = t.startedAt + t.roundSecs * 1000; tournArmTimer(); }
      } else if (d.type === 'RACE_PROGRESS') { var p1 = pidOf(d.uid); if (p1) { t.progress[p1] = d.progress || 0; tournRecordStats(p1, d); tournSnapshot(false); } }
      else if (d.type === 'RACE_FINISH' || d.type === 'RACE_DNF') { var p1f = pidOf(d.uid); tournRecordStats(p1f, d); tournMarkFinished(p1f); }
    } else if (t.curGame === 'sudoku') {
      if (d.type === 'SYNC' && d.data) {
        // 數獨 SYNC 是 delta 廣播：cells（出題時）與 countdownTarget（開賽時）永遠不在同一封，必須分開認
        var sCells = d.data.cells || (d.data.levelData && d.data.levelData.cells);
        if (sCells && !t.totalBlanks) t.totalBlanks = sCells.filter(function (c) { return !c.isGiven; }).length || 0;
        if (d.data.countdownTarget && !t.startedAt) {
          t.startedAt = d.data.countdownTarget;
          if (t.roundSecs > 0) { t.endsAt = t.startedAt + t.roundSecs * 1000; tournArmTimer(); }
        }
        if (d.data.brawlWinners) d.data.brawlWinners.forEach(function (w) { tournMarkFinished(pidOf(w.id)); });
      } else if (d.type === 'GHOST_I_WON') { var pw = pidOf(d.senderUid); tournRecordStats(pw, d); tournMarkFinished(pw); }
      else if (d.type === 'GHOST_SOLVED' && d.uid) {
        var m = t.cellTrack[d.uid] || (t.cellTrack[d.uid] = {});
        m[d.cellId] = d.value;
        var p2 = pidOf(d.uid);
        if (p2 && t.totalBlanks > 0) {
          var cnt = 0; for (var k in m) if (m[k] !== null && m[k] !== undefined) cnt++;
          t.progress[p2] = Math.floor(cnt * 100 / t.totalBlanks);
          tournSnapshot(false);
        }
      }
    } else if (t.curGame === 'mines') {
      // 踩地雷：進度是 0–1 小數，換算成百分比與另兩款同尺度；踩雷出局走 boom 集合（不進 finishOrder，進度才不會被灌成 100）
      if (d.type === 'MINE_START' && !t.startedAt) {
        t.startedAt = d.startAt || Date.now();
        if (t.roundSecs > 0) { t.endsAt = t.startedAt + t.roundSecs * 1000; tournArmTimer(); }
      } else if (d.type === 'MINE_PROGRESS') { var p5 = pidOf(d.uid); if (p5) { t.progress[p5] = Math.round((d.progress || 0) * 100); tournRecordStats(p5, d); tournSnapshot(false); } }
      else if (d.type === 'MINE_FINISH') { var p5f = pidOf(d.uid); tournRecordStats(p5f, d); tournMarkFinished(p5f); }
      else if (d.type === 'MINE_BOOM') { var p6 = pidOf(d.uid); if (p6) { t.progress[p6] = Math.round((d.progress || 0) * 100); (t.boom = t.boom || {})[p6] = true; tournRecordStats(p6, d); tournSnapshot(true); tournCheckDone(); } }
    } else if (t.curGame === 'akari') {
      // 美術燈：進度同地雷尺度（0–1 → %）；無出局，完賽走 finishOrder
      if (d.type === 'AKARI_START' && !t.startedAt) {
        t.startedAt = d.startAt || Date.now();
        if (t.roundSecs > 0) { t.endsAt = t.startedAt + t.roundSecs * 1000; tournArmTimer(); }
      } else if (d.type === 'AKARI_PROGRESS') { var p7 = pidOf(d.uid); if (p7) { t.progress[p7] = Math.round((d.progress || 0) * 100); tournRecordStats(p7, d); tournSnapshot(false); } }
      else if (d.type === 'AKARI_FINISH') { var p7f = pidOf(d.uid); tournRecordStats(p7f, d); tournMarkFinished(p7f); }
    }
  }
  // 錦標賽局中「結束本局」：v1.11.1 起不再有浮動鈕（太容易誤觸）——改藏進兩款遊戲標頭的「退出」選單裡，
  // 房主在賽局進行中按退出才會看到這個選項；遊戲端透過這兩個 hook 詢問/執行，條件與實作都只在殼端一份
  window.__PLAT_TOURN_CAN_FORCEEND = function () {
    var t = Net.tourn;
    return !!(Net.isHost && t && (t.phase === 'playing' || t.phase === 'playoff') && !t.settled);
  };
  window.__PLAT_TOURN_FORCEEND = function () { if (window.__PLAT_TOURN_CAN_FORCEEND()) tournSettle(); };
  var _tournCdTick = null;
  function renderTourn() {
    var setup = tournNode('lob-tourn-setup'), panel = tournNode('lob-tourn');
    if (!setup || !panel) return;
    if (_tournCdTick) { clearInterval(_tournCdTick); _tournCdTick = null; }
    var t = Net.tourn;
    setup.style.display = (Net.isHost && !t && Net.roomTab === 'tourn') ? 'block' : 'none'; // v1.8.2：等待室五戰分頁裡就顯示（舊條件 !Net.inMatch 在房內永遠成立不了 → 五戰分頁全白）
    var tnote = tournNode('lob-tourn-note'); if (tnote) tnote.style.display = (!Net.isHost && Net.active && !t && Net.roomTab === 'tourn') ? 'block' : 'none';
    if (!t) { panel.style.display = 'none'; panel.innerHTML = ''; return; }
    if (t.phase === 'standings' || t.phase === 'playoff-pending' || t.phase === 'ended') {
      var tkey = t.phase + ':' + t.round + ':' + t.history.length;
      if (Net._tabTournKey !== tkey) Net._tabTournKey = tkey;
    }
    panel.style.display = 'block';
    var html = '<div class="bg-white border-4 border-[#1e293b] rounded-2xl shadow-[4px_4px_0_#1e293b] overflow-hidden"><div class="px-4 py-2.5 border-b-[3px] border-[#1e293b] flex items-center justify-between gap-2" style="background:#ffcc00"><span class="font-black text-base text-[#1e293b]">' + platIconify('🏆 錦標賽') + '</span><span class="px-2 py-0.5 bg-white border-2 border-[#1e293b] rounded-md text-[11px] font-black text-[#1e293b]">進行中賽程</span></div><div class="p-3 md:p-4">';
    html += '<div class="flex flex-wrap gap-1.5 mb-3">';
    for (var i = 0; i < t.rounds.length; i++) {
      var rn = i + 1, g = t.rounds[i], st = 'bg-slate-100 text-slate-600 border-slate-300', mark = '';
      var doneR = false; t.history.forEach(function (h) { if (h.round === rn) doneR = true; });
      if (doneR) { st = 'bg-[#4ade80] text-[#1e293b] border-[#1e293b]'; mark = '✓ '; }
      else if (t.round === rn && (t.phase === 'playing' || t.phase === 'playoff')) { st = 'bg-[#ffcc00] text-[#1e293b] border-[#1e293b]'; mark = '▶ '; }
      var chipSpec = (Array.isArray(t.stations) && t.stations[i] && t.stations[i].game === g) ? '・' + tournSpecText(g, t.stations[i].spec) : '';
      html += '<span class="tourn-chip px-2 py-1 rounded-lg border-2 text-xs font-black ' + st + '">' + platIconify(mark + '第' + rn + '局 ' + tournGameName(g)) + chipSpec + '</span>';
    }
    var hasPlayoff = t.phase === 'playoff' || t.phase === 'playoff-pending';
    t.history.forEach(function (h) { if (h.round > t.totalRounds) hasPlayoff = true; });
    if (hasPlayoff) html += '<span class="px-2 py-1 rounded-lg border-2 border-[#1e293b] text-xs font-black bg-rose-200 text-[#1e293b]">加賽 數橋</span>';
    html += '</div>';
    if (t.phase === 'playing' || t.phase === 'playoff') html += '<div class="font-black text-[#1e293b] text-sm mb-2.5 px-3 py-2 bg-[#f1f5f9] border-2 border-[#1e293b] rounded-xl">' + prLiteSpan('tourn-status', '▶ ' + (t.phase === 'playoff' ? '加賽' : '第 ' + t.round + ' 局') + '進行中：' + tournGameLabel(t.curGame) + (t.roundSecs > 0 ? '（限時 ' + Math.round(t.roundSecs / 60) + ' 分鐘）' : ''), true) + '</div>';
    else if (t.phase === 'standings') html += '<div class="font-black text-[#1e293b] text-sm mb-2.5 px-3 py-2 bg-[#e0f2fe] border-2 border-[#1e293b] rounded-xl">' + prLiteSpan('tourn-status', '第 ' + t.round + ' 局結束，下一局：' + tournGameName(t.rounds[t.round]), true) + '</div>';
    else if (t.phase === 'playoff-pending') html += '<div class="font-black text-[#1e293b] text-sm mb-2.5 p-3 bg-[#fef3c7] border-[3px] border-[#1e293b] rounded-xl shadow-[2px_2px_0_#1e293b]"><div class="inline-block px-2 py-0.5 bg-[#ffcc00] border border-[#1e293b] rounded-full text-[11px] mb-1">同分加賽通知</div><div>' + prLiteSpan('tourn-status', '⚖️ 總分同分、冠軍局數也同分 — 加賽一局數橋決勝！', true) + '</div></div>';
    else if (t.phase === 'ended' && t.champion) html += '<div class="font-black text-[#1e293b] text-lg mb-2.5 text-center bg-[#ffcc00] border-[3px] border-[#1e293b] rounded-xl shadow-[3px_3px_0_#1e293b] px-3 py-2">' + platIcon('trophyGold') + ' ' + prLiteSpan('tourn-status', '總冠軍：' + t.champion.name) + '</div>' + (t.endNote ? '<div class="text-center text-xs text-slate-500 font-bold mb-1.5">' + esc(t.endNote) + '</div>' : '');
    if (Net.isHost && (t.phase === 'playing' || t.phase === 'playoff')) {
      html += '<div class="mb-2.5 flex flex-col gap-1.5">' + t.entrants.map(function (e) {
        var a = (t.acks || {})[e.uid] || {};
        var okIn = a.entered === t.round;
        return '<div class="flex items-center justify-between px-3 py-1.5 bg-[#f1f5f9] border-2 border-[#1e293b] rounded-xl text-xs font-black"><span class="text-[#1e293b]">' + esc(e.name) + (okIn ? ' 已進場' : ' 進場中…') + '</span>' + (okIn ? '<span class="px-2 py-0.5 bg-[#4ade80] border border-[#1e293b] rounded-full text-[11px] text-[#1e293b]">已就緒</span>' : (!okIn && e.pid !== Net.myPid ? '<button type="button" data-t-resend="' + e.pid + '" class="px-2 py-0.5 bg-white border-2 border-[#1e293b] rounded-lg text-[#1e293b] cursor-pointer">重送邀請</button>' : '<span class="px-2 py-0.5 bg-amber-200 border border-[#1e293b] rounded-full text-[11px]">載入中</span>')) + '</div>';
      }).join('') + '</div>';
      html += '<button type="button" id="t-forceend" class="stitch-btn-lg w-full mb-2.5 py-2.5 text-sm text-white" style="background:#dc2626">' + platIconify('⏹️ 結束本局（以目前進度結算）') + '</button>';
    }
    if (Net.isHost && t.phase === 'standings') {
      html += '<div class="mb-2.5 flex flex-col gap-1.5">' + t.entrants.map(function (e) {
        var a = (t.acks || {})[e.uid] || {};
        var okBack = a.lobby === t.round;
        return '<div class="flex items-center justify-between px-3 py-1.5 bg-[#f1f5f9] border-2 border-[#1e293b] rounded-xl text-xs font-black"><span class="text-[#1e293b]">' + esc(e.name) + (okBack ? ' 已回大廳' : ' 還在遊戲裡…') + '</span>' + (okBack ? '<span class="px-2 py-0.5 bg-[#4ade80] border border-[#1e293b] rounded-full text-[11px] text-[#1e293b]">待機中</span>' : (!okBack && e.pid !== Net.myPid ? '<button type="button" data-t-rtn="' + e.pid + '" class="px-2 py-0.5 bg-[#ffcc00] border-2 border-[#1e293b] rounded-lg text-[#1e293b] cursor-pointer">叫他回大廳</button>' : '<span class="px-2 py-0.5 bg-amber-200 border border-[#1e293b] rounded-full text-[11px]">返回中</span>')) + '</div>';
      }).join('') + '</div>';
    }
    var rows = t.entrants.slice().sort(function (a, b) { return (t.totals[b.uid] || 0) - (t.totals[a.uid] || 0); });
    if (t.phase === 'ended' && rows.length) {
      var podOrder = rows.length >= 3 ? [1, 0, 2] : (rows.length === 2 ? [1, 0] : [0]);
      var podH = ['108px', '82px', '64px'];
      var podMed = ['medalGold', 'medalSilver', 'medalBronze'];
      html += '<div class="flex items-end justify-center gap-2 my-3 pt-2">';
      podOrder.forEach(function (ri2) {
        var pe = rows[ri2]; if (!pe) return;
        var avg = t.summaryStats && t.summaryStats[pe.uid] && t.summaryStats[pe.uid].avgTimeMs ? homeFmtSecs(t.summaryStats[pe.uid].avgTimeMs / 1000) : '–';
        var bg = pe.color === 'rainbow' ? '' : 'background:' + platSafeColor(pe.color) + ';';
        html += '<div class="flex-1 max-w-[130px] flex flex-col items-center">';
        html += '<div class="text-xs font-black text-slate-800 truncate max-w-full mb-1">' + platIcon(podMed[ri2]) + ' ' + esc(pe.name) + '</div>';
        html += '<div class="w-full rounded-t-xl border-[3px] border-slate-800 shadow-[3px_3px_0px_#1e293b] flex flex-col items-center justify-center p-1.5 text-center' + (pe.color === 'rainbow' ? ' plat-rainbow-anim' : '') + '" style="height:' + podH[ri2] + ';' + bg + (ri2 === 0 ? 'background:#fde047;' : 'background:#ffffff;') + '">';
        html += '<div class="font-black text-base text-slate-900">' + (t.totals[pe.uid] || 0) + ' 分</div>';
        html += '<div class="font-mono text-[11px] font-bold text-slate-700">平均 ' + avg + '</div>';
        html += '</div></div>';
      });
      html += '</div>';
      if (t.awards) {
        html += '<div class="grid grid-cols-1 sm:grid-cols-3 gap-2 my-2.5">';
        [
          { key: 'fastest', icon: '⚡', title: '最速神手', bg: '#fef3c7' },
          { key: 'disruptor', icon: '🎯', title: '干擾大師', bg: '#ffedd5' },
          { key: 'flawless', icon: '✨', title: (t.awards.flawless && t.awards.flawless.label) || '零失誤王', bg: '#dcfce7' }
        ].forEach(function (aw) {
          var item = t.awards[aw.key];
          html += '<div class="rounded-xl border-2 border-slate-800 shadow-[2px_2px_0px_#1e293b] p-2 text-center" style="background:' + aw.bg + '">';
          html += '<div class="text-xs font-black text-slate-700">' + aw.icon + ' ' + aw.title + '</div>';
          if (item) html += '<div class="font-black text-sm text-slate-900 truncate mt-0.5">' + esc(item.name) + '</div><div class="font-mono text-[11px] font-bold text-slate-600">' + esc(item.valueText || '') + '</div>';
          else html += '<div class="text-xs font-bold text-slate-400 mt-1">從缺</div>';
          html += '</div>';
        });
        html += '</div>';
      }
    }
    html += '<div class="overflow-x-auto"><table class="w-full text-sm font-bold text-slate-600"><thead><tr class="text-xs text-slate-400"><th class="text-left py-1">選手</th>';
    for (var rh = 0; rh < t.history.length; rh++) html += '<th class="text-center px-1">R' + t.history[rh].round + '</th>';
    html += '<th class="text-right">總分</th></tr></thead><tbody>';
    rows.forEach(function (e, ri) {
      var cells = '';
      for (var r = 0; r < t.history.length; r++) {
        var pl = null;
        t.history[r].placements.forEach(function (x) { if (x.uid ? x.uid === e.uid : x.pid === e.pid) pl = x; });
        cells += '<td class="text-center px-1">' + (pl ? pl.pts : '–') + '</td>';
      }
      html += '<tr><td class="py-1">' + (ri < 3 ? platIcon(['medalGold', 'medalSilver', 'medalBronze'][ri]) + ' ' : '') + (ri + 1) + '. <span' + (e.color === 'rainbow' ? ' class="plat-rainbow-anim"' : '') + ' style="display:inline-block;width:10px;height:10px;border-radius:99px;' + (e.color === 'rainbow' ? '' : 'background:' + platSafeColor(e.color) + ';') + 'vertical-align:middle"></span> ' + esc(e.name) + (e.uid === Net.myUid ? '（你）' : '') + (t.wins[e.uid] ? ' <span class="text-xs text-slate-400">' + platIcon('crown') + '×' + t.wins[e.uid] + '</span>' : '') + '</td>' + cells + '<td class="text-right font-black text-slate-800"><span data-pc="' + (t.totals[e.uid] || 0) + '" data-pc-key="tourn-' + e.uid + '">' + (t.totals[e.uid] || 0) + '</span> 分</td></tr>';
    });
    html += '</tbody></table></div>';
    var last = t.history[t.history.length - 1];
    if (last && (t.phase === 'standings' || t.phase === 'playoff-pending' || t.phase === 'ended')) {
      html += '<div class="mt-2.5 flex flex-col gap-1">';
      last.placements.forEach(function (pl) {
        var stLabel = pl.finished ? ('完賽用時 ' + (pl.timeMs > 0 ? homeFmtSecs(pl.timeMs / 1000) : '–')) : (pl.boom ? ('💥 踩雷出局（進度 ' + pl.progress + '%）') : ('未完賽（進度 ' + pl.progress + '%）'));
        html += '<div class="flex items-center justify-between px-2.5 py-1.5 rounded-lg border-2 border-slate-800 bg-white text-xs font-black">';
        html += '<span>' + (pl.rank <= 3 ? platIcon(['medalGold', 'medalSilver', 'medalBronze'][pl.rank - 1]) + ' ' : '') + pl.rank + '. ' + esc(pl.name) + '</span>';
        html += '<span class="text-slate-600 font-mono">' + esc(stLabel) + ' · ' + pl.pts + ' 分</span>';
        html += '</div>';
      });
      html += '</div>';
      var myPl = null;
      last.placements.forEach(function (pl) { if (pl.uid === Net.myUid) myPl = pl; });
      if (myPl && t.phase === 'standings') {
        html += '<div class="mt-2 grid grid-cols-2 gap-2">';
        html += '<div class="rounded-lg border-2 border-slate-800 bg-rose-50 px-2.5 py-1.5 text-center"><div class="text-[11px] font-bold text-slate-500">本局錯誤次數</div><div class="font-mono font-black text-base text-slate-900">' + (myPl.errors || 0) + ' 次</div></div>';
        html += '<div class="rounded-lg border-2 border-slate-800 bg-sky-50 px-2.5 py-1.5 text-center"><div class="text-[11px] font-bold text-slate-500">道具命中對手</div><div class="font-mono font-black text-base text-slate-900">' + (myPl.itemHits || 0) + ' 次</div></div>';
        html += '</div>';
      }
    }
    var missingBack = t.entrants.filter(function (e) { var a = (t.acks || {})[e.uid] || {}; return a.lobby !== t.round; }).length;
    if (t.phase === 'standings') {
      var nextG = t.rounds[t.round];
      var cdRem = t.nextAt ? Math.max(0, Math.ceil((t.nextAt - Date.now()) / 1000)) : 0;
      if (t.nextAt > 0) {
        html += '<div id="t-cd-banner" class="mt-2.5 px-3 py-2 rounded-xl border-2 border-slate-800 bg-amber-100 text-center font-black text-sm text-slate-900">⏱️ 下一局（' + esc(tournGameName(nextG)) + '）倒數 <span id="t-cd-sec" class="font-mono">' + cdRem + '</span> 秒</div>';
      }
      if (Net.isHost) {
        html += '<button id="t-next" class="plat-btn-hard plat-btn-hard-3 w-full mt-2.5 py-2.5 ' + (missingBack ? 'bg-rose-400' : 'bg-[#f59e0b]') + ' border-[3px] border-slate-800 rounded-xl font-black text-slate-900 shadow-[3px_3px_0px_rgba(30,41,59,1)]">' + platIconify(missingBack ? '🚀 強制開始第 ' + (t.round + 1) + ' 局（還有 ' + missingBack + ' 人未回來）' : '▶ 立即進入第 ' + (t.round + 1) + ' 局：' + tournGameName(nextG)) + '</button>';
        if (t.nextAt > 0) html += '<button id="t-cd-cancel" class="plat-btn-hard plat-btn-hard-2 w-full mt-2 py-2 bg-white border-[3px] border-slate-800 rounded-xl font-black text-slate-700 shadow-[2px_2px_0px_rgba(30,41,59,1)]">取消倒數</button>';
      } else {
        html += '<div class="text-center text-slate-500 font-bold text-xs mt-2">' + platIconify('⏳ 等待房主或倒數進入下一局…') + '</div>';
      }
    }
    if (Net.isHost && t.phase === 'playoff-pending') html += '<button id="t-playoff" class="plat-btn-hard plat-btn-hard-3 w-full mt-3 py-2.5 bg-rose-400 border-[3px] border-slate-800 rounded-xl font-black text-slate-900 shadow-[3px_3px_0px_rgba(30,41,59,1)]">' + platIconify(missingBack ? '🚀 強制加賽（還有 ' + missingBack + ' 人未回來）' : '▶ 加賽一局：數橋大亂鬥') + '</button>';
    if (Net.isHost && (t.phase === 'standings' || t.phase === 'playoff-pending')) html += '<button id="t-abort" class="plat-btn-hard plat-btn-hard-3 w-full mt-2 py-2 bg-white border-[3px] border-slate-300 rounded-xl font-black text-slate-500 shadow-[3px_3px_0px_rgba(30,41,59,1)]">' + platIconify('✖ 中止賽程') + '</button>';
    if (Net.isHost && t.phase === 'ended') html += '<button id="t-abort" class="plat-btn-hard plat-btn-hard-3 w-full mt-3 py-2.5 bg-white border-[3px] border-slate-800 rounded-xl font-black text-slate-700 shadow-[3px_3px_0px_rgba(30,41,59,1)]">' + platIconify('🏁 結束賽程（回房間）') + '</button>';
    if (!Net.isHost && t.phase === 'playoff-pending') html += '<div class="text-center text-slate-400 font-bold text-xs mt-2">' + platIconify('⏳ 等待房主開始下一局…') + '</div>';
    html += '</div></div>';
    panel.innerHTML = html;
    platCountify(panel); // v1.53.0：總分以滾輪續滾到新值（跨局不重畫歸零）
    if (t.phase === 'standings' && t.nextAt > 0) {
      _tournCdTick = setInterval(function () {
        var secEl = panel.querySelector('#t-cd-sec');
        if (!secEl || !Net.tourn || !Net.tourn.nextAt) { clearInterval(_tournCdTick); _tournCdTick = null; return; }
        secEl.textContent = String(Math.max(0, Math.ceil((Net.tourn.nextAt - Date.now()) / 1000)));
      }, 300);
    }
    var feb = panel.querySelector('#t-forceend'); if (feb) feb.onclick = function () { if (Net.tourn && !Net.tourn.settled) tournSettle(); };
    var nb = panel.querySelector('#t-next'); if (nb) nb.onclick = function () { var tt = Net.tourn; if (!tt) return; if (tt.nextTimer) { clearTimeout(tt.nextTimer); tt.nextTimer = null; } tt.nextAt = 0; tt.round++; tt.phase = 'playing'; tournStartRound(); };
    var cdc = panel.querySelector('#t-cd-cancel'); if (cdc) cdc.onclick = function () { tournCancelCountdown(); };
    var pb = panel.querySelector('#t-playoff'); if (pb) pb.onclick = function () { var tt = Net.tourn; if (!tt) return; tt.round = tt.totalRounds + 1; tt.phase = 'playoff'; tournStartRound(); };
    var ab = panel.querySelector('#t-abort'); if (ab) ab.onclick = function () { tournAbort(); };
    panel.querySelectorAll('[data-t-resend]').forEach(function (b) { b.onclick = function () { var pid2 = b.getAttribute('data-t-resend'); var c2 = Net.conns[pid2]; var tt2 = Net.tourn; if (c2 && tt2) { platSend(c2, { kind: 'launch', game: tt2.curGame, mode: 'brawl', tourn: tournSess(), spectators: hubSpecUids() }); var en = tt2.entrants.find(function (x) { return x.pid === pid2; }); sysChat('📨 已重送進場邀請給 ' + (en ? en.name : '玩家')); } }; });
    panel.querySelectorAll('[data-t-rtn]').forEach(function (b) { b.onclick = function () { var pid3 = b.getAttribute('data-t-rtn'); var c3 = Net.conns[pid3]; if (c3) { platSend(c3, { kind: 'return' }); sysChat('📨 已請他回大廳'); } }; });
    // 小局結算頒獎台：history 新增一筆且處於結算相態時播一次（房主/來賓/接管皆經 renderTourn 觸發）
    if ((t.phase === 'standings' || t.phase === 'playoff-pending' || t.phase === 'ended') && t.history && t.history.length) {
      var hk2 = t.history.length + ':' + t.history[t.history.length - 1].round;
      if (Net._podiumKey !== hk2) { Net._podiumKey = hk2; try { podShow(t.history[t.history.length - 1], t); } catch (e) {} }
    }
  }

  // ---------- 視訊（v2.18 禮儀：麥克風預設關、喇叭預設關、發言提示） ----------
  function updateDock() {
    // v1.12.5：下方正方形 dock 條已刪（使用者指示）——聊天/視訊/離開房間統一收進 PlatRoom 卡片內的膠囊＋離開鈕（房間頁全分頁，含錦標賽）
    window.__PLAT_SESSION_ACTIVE = !!Net.active;
    if (typeof renderHomeActiveRoom === 'function') renderHomeActiveRoom();
    if (window.PlatDock) window.PlatDock._emit();
  }
  window.__PLAT_UPDATE_DOCK = updateDock;
  // 遊戲內底部列的平台按鈕 API（💬/🎥/🎤/🔈/回大廳）：遊戲在平台模式＋連線中時
  // 把這些按鈕畫進自己的底部工具列（與遊戲按鈕同排同款），殼的 strip 只留在大廳。
  window.PlatDock = {
    _subs: [],
    isActive: function () { return !!Net.active; },
    getState: function () {
      return { unread: Net.unread || 0, chatOpen: !!Net.chatOpen, videoOn: !!Net.videoOn, micMuted: !!Net.micMuted, speakerOn: !!Net.speakerOn, remoteCount: Object.keys(Net.remoteStreams).length };
    },
    toggleChat: function () { if (Net.chatOpen) closeChat(); else openChat(); if (window.PlatDock) window.PlatDock._emit(); },
    toggleVideo: function () { toggleVideo(); },
    toggleMic: function () { toggleMic(); },
    toggleSpeaker: function () { toggleSpeaker(); },
    goLobby: function () { window.PLAT_show('home'); }, // 回「大廳」= 平台主頁（使用者明示：不是多人連線選單、也不是等待室）
    subscribe: function (fn) {
      window.PlatDock._subs.push(fn);
      return function () { var i = window.PlatDock._subs.indexOf(fn); if (i >= 0) window.PlatDock._subs.splice(i, 1); };
    },
    _emit: function () { window.PlatDock._subs.slice().forEach(function (f) { try { f(); } catch (e) {} }); }
  };

  // ---------- 共用底部列 PlatBar（單一元件：兩款遊戲的對局底部列都由殼渲染） ----------
  // 遊戲只負責：留掛載點 div、attach(cfg)、狀態變動時 update(state)、卸載時 detach(el)。
  // cfg: { accent:'#ffcc00'|'#4ade80', onAction:function(name, payload) }
  // state: { mode, modes:[{icon,label}], modeTitle, zoomLabel, zoomGlyph,
  //          showInput, inputMode, showDraw, drawTool, showHostClear }
  // popover 開合（zoomOpen/drawOpen）由殼持有；模式鈕規則與數獨/數橋原行為一致：
  // 在塗鴉模式且 popover 關閉時按模式鈕 → 只重開 popover；其餘 → onAction('mode-press') 由遊戲切換。
  var PB = { el: null, cfg: null, state: null, zoomOpen: false, drawOpen: false, dockOpen: false, lastMode: -1, unsub: null, lastJson: null, _popOut: null };
  // PlatBar 子選單的 popover 退場（v1.55.0，P2 與 platPopOpen/Close 同通則）：bar 是 innerHTML 重畫模型、元素不能跨畫持有，
  // 改為「關閉時先把選單以 plat-pop-out 姿態多畫一幀屍體（175ms），時間到才真的不畫」——開＝plat-pop-in 插入即播、origin 對齊觸發邊。
  function pbDying(kind) { return !!(PB._popOut && PB._popOut.kind === kind && Date.now() < PB._popOut.until); }
  function pbArmPopOut(kind) { PB._popOut = { kind: kind, until: Date.now() + 175 }; setTimeout(function () { if (PB._popOut && Date.now() >= PB._popOut.until - 5) { PB._popOut = null; pbRender(); } }, 190); }
  function pbPopCloseMenu(kind) {
    if (kind === 'zoom') PB.zoomOpen = false; else if (kind === 'draw') PB.drawOpen = false; else if (kind === 'dock') PB.dockOpen = false;
    pbArmPopOut(kind); pbRender();
  }
  function pbPopOpenMenu(kind) {
    if (kind === 'zoom') PB.zoomOpen = true; else if (kind === 'draw') PB.drawOpen = true; else if (kind === 'dock') PB.dockOpen = true;
    if (PB._popOut && PB._popOut.kind === kind) PB._popOut = null;
    pbRender();
  }
  function pbEsc(t) { return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); } // 名稱/標籤進 innerHTML 前一律跳脫（原為直通，改造客戶端送 HTML 名稱可注入標記）
  // v1.78.0 框架圖示（改版第 2 批，依 design_system.md：inline SVG、2.5px 圓頭描邊、不用系統 emoji 當導航圖示）。
  // currentColor 跟隨按鈕文字色、尺寸 1em（.plat-ic 在 shell.css）；聊天 emoji 面板與棋盤 💡🚩💣 不走這裡、保留原樣。
  var PLAT_ICONS = {
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.2A2.6 2.6 0 1 1 12 12.4V14"/><circle cx="12" cy="17.2" r="0.7" fill="currentColor" stroke="none"/>',
    home: '<path d="M4 11l8-7 8 7"/><path d="M6 9.5V20h12V9.5"/><path d="M10 20v-5h4v5"/>',
    flame: '<path d="M12 3c.8 2.8-2.2 4.2-2.2 7a2.2 2.2 0 0 0 4.4 0c0-1-.5-1.8-1-2.6 2 1.2 3.3 3.2 3.3 5.6a4.5 4.5 0 0 1-9 0C7.5 8.5 11 6.5 12 3z"/>',
    chat: '<path d="M4 5h16v11H9l-5 4z"/>',
    video: '<rect x="3" y="7" width="12" height="10" rx="2"/><path d="M15 10.5 21 7v10l-6-3.5"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
    micOff: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M4 4l16 16"/>',
    speaker: '<path d="M4 10v4h4l5 4V6l-5 4z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/>',
    speakerOff: '<path d="M4 10v4h4l5 4V6l-5 4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l5 5"/>',
    hash: '<path d="M9 4 7 20M17 4l-2 16M4 9h17M3 15h17"/>',
    pointer: '<path d="M9 11V5a1.8 1.8 0 0 1 3.6 0v5l4.8 1.2c1 .3 1.6 1.2 1.4 2.3l-.7 4A4 4 0 0 1 14.2 21H12a5 5 0 0 1-4-2L4.6 14a1.8 1.8 0 0 1 2.8-2.2L9 13.5z"/>',
    pen: '<path d="M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19z"/><path d="M14.5 6.5l3 3"/>',
    eraser: '<path d="M7 20h13M5 15l8.5-8.5a2 2 0 0 1 2.8 0l3.2 3.2a2 2 0 0 1 0 2.8L13 19H8z"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
    chevUp: '<path d="M5 15l7-7 7 7"/>',
    chevDown: '<path d="M5 9l7 7 7-7"/>',
    book: '<path d="M12 6c-2-1.5-5-2-8-2v14c3 0 6 .5 8 2 2-1.5 5-2 8-2V4c-3 0-6 .5-8 2z"/><path d="M12 6v14"/>',
    door: '<path d="M6 21V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17"/><path d="M3 21h18"/><circle cx="15" cy="12" r="0.8" fill="currentColor" stroke="none"/>',
    flag: '<path d="M5 21V4"/><path d="M5 4h13l-2.5 4L18 12H5"/>',
    stop: '<rect x="6" y="6" width="12" height="12" rx="2"/>',
    gear: '<circle cx="12" cy="12" r="3.2"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>',
    slot: '<rect x="3" y="5" width="14" height="15" rx="2"/><path d="M6.5 10h7M6.5 14.5h7M17 10l4-4M21 6v4"/><circle cx="21" cy="4.5" r="1.3"/>',
    play: '<path d="M7 5l12 7-12 7z"/>',
    maximize: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
    puzzle: '<path d="M9 4h4v3a2 2 0 1 0 4 0h3v4h-3a2 2 0 1 0 0 4h3v5H9v-3a2 2 0 1 0-4 0H4v-4h3a2 2 0 1 0 0-4H4V4h5z"/>',
    rocket: '<path d="M12 3c3 2 4.5 5.5 4.5 9l-4.5 4.5L7.5 12C7.5 8.5 9 5 12 3z"/><circle cx="12" cy="9" r="1.8"/><path d="M7.5 12 4 13l1.5 3.5M16.5 12 20 13l-1.5 3.5M10 18c.5 1.5 1.5 2.5 2 3 .5-.5 1.5-1.5 2-3"/>',
    swords: '<path d="M5 4l11 11M19 4L8 15M5 4h4M5 4v4M19 4h-4M19 4v4M14 14l5 5M10 14l-5 5"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.7 3.8 9S14.5 18.4 12 21c-2.5-2.6-3.8-5.7-3.8-9S9.5 5.6 12 3z"/>',
    eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
    check: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.7 2.7L16.5 9"/>',
    refresh: '<path d="M20 12a8 8 0 1 1-2.3-5.6M20 3v5h-5"/>',
    bridge: '<path d="M3 17c3-4.5 15-4.5 18 0M3 21h18M6 15v6M12 13.5V21M18 15v6"/>',
    sprout: '<path d="M12 21v-8M12 13c0-3.5-2.5-6-7-6 0 4.5 2.5 7 7 6zM12 11c0-3.5 2.5-6 7-6 0 4.5-2.5 7-7 6z"/>',
    warn: '<path d="M12 4 2.8 20h18.4z"/><path d="M12 10v4.5"/><circle cx="12" cy="17.3" r="0.7" fill="currentColor" stroke="none"/>',
    x: '<path d="M5 5l14 14M19 5L5 19"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M3 20c.5-3.5 3-5.5 6-5.5s5.5 2 6 5.5"/><circle cx="17.5" cy="9" r="2.8"/><path d="M16.5 14.7c2.3.3 4 2 4.5 5.3"/>',
    ferris: '<circle cx="12" cy="10" r="7"/><circle cx="12" cy="10" r="1.2"/><path d="M12 3v14M5 10h14M7 5l10 10M17 5L7 15M8.5 21L12 14l3.5 7M5 21h14"/>',
    crown: '<path d="M4 18h16M4 18L3 8l5.5 4L12 5l3.5 7L21 8l-1 10z"/>',
    hand: '<path d="M8 12V5.5a1.5 1.5 0 0 1 3 0V11m0-6.5v-1a1.5 1.5 0 0 1 3 0V11m0-6a1.5 1.5 0 0 1 3 0v7m0-4a1.5 1.5 0 0 1 3 0v5a7 7 0 0 1-7 7h-1c-2.8 0-4.6-1.2-6-3.4L4.6 13a1.6 1.6 0 0 1 2.6-1.7L8 13z"/>',
    trophy: '<path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 5H4a3 3 0 0 0 3 4M17 5h3a3 3 0 0 1-3 4M12 14v3M8.5 20h7M10 17h4l.7 3H9.3z"/>',
    link: '<path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 1 0-5.7-5.7L12 6.6"/><path d="M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 1 0 5.7 5.7L12 17.4"/>',
    clipboard: '<rect x="6" y="4" width="12" height="17" rx="2"/><path d="M9 4a3 3 0 0 1 6 0M9.5 11h5M9.5 15h5"/>',
    bomb: '<circle cx="11" cy="13.5" r="6.5"/><path d="M11 4v3M4.5 6.5l2 2M17.5 6.5l-2 2M15.5 5.5l2-2.2M8.8 10.6a3.4 3.4 0 0 1 2-1.8"/>',
    bulb: '<path d="M9.5 18h5M10.2 21h3.6"/><path d="M12 3a6 6 0 0 1 3.6 10.8c-.6.5-1 1.2-1.1 2.2h-5c-.1-1-.5-1.7-1.1-2.2A6 6 0 0 1 12 3z"/><path d="M12 6.5v3M9.8 8l1.4 1.4M14.2 8l-1.4 1.4"/>',
    ban: '<circle cx="12" cy="12" r="9"/><path d="M5.5 5.5l13 13"/>',
    signal: '<path d="M12 20h.01M8.5 16.5a5 5 0 0 1 7 0M5.5 13a9.5 9.5 0 0 1 13 0M2.8 9.5a14 14 0 0 1 18.4 0"/>',
    smile: '<circle cx="12" cy="12" r="9"/><path d="M8.5 14.5a4.5 4.5 0 0 0 7 0"/><circle cx="9" cy="9.5" r="0.7" fill="currentColor" stroke="none"/><circle cx="15" cy="9.5" r="0.7" fill="currentColor" stroke="none"/>',
    back: '<path d="M9 6 4 11l5 5"/><path d="M4 11h9a7 7 0 0 1 0 14h-3"/>',
    gift: '<rect x="4" y="10" width="16" height="4"/><path d="M6 14v7h12v-7M12 10v11M12 10a3 3 0 1 1 3-3c0 2-3 3-3 3zM12 10a3 3 0 1 0-3-3c0 2 3 3 3 3z"/>',
    bolt: '<path d="M13 2 4.5 13.5H11L9.5 22 19 10h-6.5z"/>',
    rewind: '<path d="M11 6l-6 6 6 6zM20 6l-6 6 6 6z"/>',
    palette: '<path d="M12 3a9 9 0 1 0 0 18c1.4 0 2-1 2-2s-.6-1.6-.6-2.4c0-1 .8-1.6 2-1.6H18a3.5 3.5 0 0 0 3.5-3.5C21.5 7 17.2 3 12 3z"/><circle cx="7.5" cy="10.5" r="0.8" fill="currentColor" stroke="none"/><circle cx="12" cy="7.5" r="0.8" fill="currentColor" stroke="none"/><circle cx="16.5" cy="10.5" r="0.8" fill="currentColor" stroke="none"/>',
    idCard: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="11" r="2"/><path d="M5.5 17c.6-1.8 1.7-2.7 3-2.7s2.4.9 3 2.7M14.5 9.5H18M14.5 13H18"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3.5 7 12 13l8.5-6"/>',
    scale: '<path d="M12 4v16M7 20h10M12 6H5m7 0h7M5 6l-2.5 6a3.6 3.6 0 0 0 5 0zM19 6l-2.5 6a3.6 3.6 0 0 0 5 0z"/>',
    rainbow: '<path d="M4 18a8 8 0 0 1 16 0M7.5 18a4.5 4.5 0 0 1 9 0M3 21h18"/>',
    dice: '<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="8.5" cy="8.5" r="1" fill="currentColor" stroke="none"/><circle cx="15.5" cy="8.5" r="1" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1" fill="currentColor" stroke="none"/><circle cx="8.5" cy="15.5" r="1" fill="currentColor" stroke="none"/><circle cx="15.5" cy="15.5" r="1" fill="currentColor" stroke="none"/>',
    redo: '<path d="M15 6l5 5-5 5"/><path d="M20 11h-9a7 7 0 0 0 0 14h3"/>',
    save: '<path d="M5 3h11l5 5v13H5z"/><path d="M8 3v5h8V3M8 21v-7h8v7"/>',
    drop: '<path d="M12 3c3.5 4.2 6 7.6 6 11a6 6 0 1 1-12 0c0-3.4 2.5-6.8 6-11z"/>',
    broom: '<path d="M14 3l7 7M13 8l3 3-4.5 4.5a2.1 2.1 0 0 1-3 0l-2-2a2.1 2.1 0 0 1 0-3z"/><path d="M9 13l-5 8M12 15l-2.5 6M6.5 10.5L3 17"/>',
    pick: '<path d="M4 20L14 10M3 7c4-3 9-4 14-2-4.5.5-8 2-11 5M21 7c-1 4-3.5 7.5-7 10 .5-4.5 2-8 5-11"/>',
    heart: '<path d="M12 20.5S4 15.5 4 9.8A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 8 2.8c0 5.7-8 10.7-8 10.7z"/>',
    fog: '<path d="M7 18a4.5 4.5 0 1 1 .8-8.9A5.5 5.5 0 0 1 18.5 11 3.8 3.8 0 0 1 17.5 18z"/><path d="M6 21h12"/>',
    medal: '<path d="M8.5 3 12 9l3.5-6M8.5 3h7"/><circle cx="12" cy="15.5" r="5.5" fill="currentColor" fill-opacity=".35"/><path d="M12 12.8l.9 1.8 2 .3-1.45 1.4.35 2-1.8-.95-1.8.95.35-2L9.1 14.9l2-.3z" fill="currentColor" stroke="none"/>',
    star: '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z" fill="currentColor" fill-opacity=".35"/>',
    party: '<path d="M5 21l3.5-9L17 15.5z"/><path d="M14 4h.01M19 7h.01M9 5h.01M17 11h.01M12 8c1-1.5 2.5-1.5 3.5 0"/>',
    boom: '<path d="M12 3l1.8 4.2L18 5l-1 4.5L21.5 12 17 14.5l1 4.5-4.2-2.2L12 21l-1.8-4.2L6 19l1-4.5L2.5 12 7 9.5 6 5l4.2 2.2z"/>'
  };
  // v1.81.0：medal/trophy/star 金銀銅變體（medalGold/trophySilver/starGold…）——同形狀、以色區分名次；遊戲端 PlatIc 同名可用
  var PLAT_ICON_TINT = { Gold: '#ca8a04', Silver: '#64748b', Bronze: '#9a3412' };
  function platIcon(name) {
    var base = name, tint = '';
    ['Gold', 'Silver', 'Bronze'].forEach(function (sfx) { if (name.length > sfx.length && name.slice(-sfx.length) === sfx) { base = name.slice(0, -sfx.length); tint = PLAT_ICON_TINT[sfx]; } });
    return '<svg class="plat-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"' + (tint ? ' style="color:' + tint + '"' : '') + '>' + (PLAT_ICONS[base] || '') + '</svg>';
  }
  // 遊戲傳入的框架文案若帶已知 emoji 前綴（標題/離開選單/模式圖示），在殼渲染時換成 SVG——遊戲邏輯與文案本身不動。
  // 只換表內圖示；棋盤本體（遊戲 React 程式碼）不走這裡、原樣保留。v1.79.0 起房間/大廳/錦標賽導航標籤的 💣💡👑🏆 等一併換 SVG。
  var PLAT_ICON_EMOJI = { '👤': 'user', '📅': 'calendar', '❓': 'help', '🏠': 'home', '🔥': 'flame', '💬': 'chat', '🎥': 'video', '📹': 'video', '🎤': 'mic', '🔇': 'micOff', '🔊': 'speaker', '🔈': 'speakerOff', '🔍': 'search', '🔢': 'hash', '👆': 'pointer', '🖌️': 'pen', '🖋️': 'pen', '✏️': 'pen', '🧽': 'eraser', '🚮': 'trash', '⏱️': 'clock', '⏱': 'clock', '🔼': 'chevUp', '🔽': 'chevDown', '📜': 'book', '🚪': 'door', '🔌': 'door', '🏁': 'flag', '⏹️': 'stop', '⚙️': 'gear', '🎰': 'slot', '🎮': 'play', '🔲': 'maximize', '🧩': 'puzzle', '🚀': 'rocket', '⚔️': 'swords', '⚔': 'swords', '🤝': 'users', '🌐': 'globe', '👁️': 'eye', '👁': 'eye', '✅': 'check', '🔄': 'refresh', '🔁': 'refresh', '🌉': 'bridge', '🌱': 'sprout', '⚠️': 'warn', '⚠': 'warn', '✖️': 'x', '✖': 'x', '🎡': 'ferris', '▶': 'play', '⚙': 'gear', '✏': 'pen', '👑': 'crown', '✋': 'hand', '🏆': 'trophy', '🔗': 'link', '📋': 'clipboard', '💣': 'bomb', '💡': 'bulb', '🚫': 'ban', '📡': 'signal', '↩': 'back', '🎁': 'gift', '⚡': 'bolt', '⏪': 'rewind', '🎨': 'palette', '🪪': 'idCard', '📨': 'mail', '⚖️': 'scale', '⚖': 'scale', '🌈': 'rainbow', '⏳': 'clock', '👋': 'hand', '📴': 'signal', '🎲': 'dice', '↪': 'redo', '💾': 'save', '💧': 'drop', '🧹': 'broom', '⛏️': 'pick', '⛏': 'pick', '❤️': 'heart', '❤': 'heart', '🌫️': 'fog', '🌫': 'fog', '👥': 'users', '🥇': 'medalGold', '🥈': 'medalSilver', '🥉': 'medalBronze', '⭐': 'starGold', '🎉': 'party', '💥': 'boom' }; // v1.81.0：獎牌/星/慶祝/爆炸入表（暱稱不走 iconify、維持跳脫）
  window.PlatIcon = platIcon; window.PlatIconify = platIconify; // v1.80.0：遊戲端操作區 emoji→SVG 入口（遊戲以 typeof 守衛、混版舊殼退 emoji）
  function platIconify(text) {
    var h = pbEsc(text);
    Object.keys(PLAT_ICON_EMOJI).forEach(function (e) { if (h.indexOf(e) >= 0) h = h.split(e).join(platIcon(PLAT_ICON_EMOJI[e])); });
    return h;
  }
  // v1.79.0 通知文案（sysChat/lobbyMsg/toast）：只把「開頭」的框架 emoji 換成 SVG，其餘一律跳脫純文字——
  // 文案中段可能含玩家暱稱，絕不整串 iconify（暱稱裡的 emoji 原樣保留、也不可能注入標記）。
  function platLeadIcon(text) {
    var t = String(text == null ? '' : text);
    if (typeof PLAT_ICON_EMOJI === 'undefined' || !PLAT_ICON_EMOJI) return null;
    var keys = Object.keys(PLAT_ICON_EMOJI).sort(function (a, b) { return b.length - a.length; });
    for (var i = 0; i < keys.length; i++) {
      if (t.indexOf(keys[i]) === 0) return { icon: PLAT_ICON_EMOJI[keys[i]], rest: t.slice(keys[i].length).replace(/^\s+/, '') };
    }
    return null;
  }
  function pbRender() {
    if (!PB.el || !PB.state || !PB.cfg) return;
    var st = PB.state, ac = PB.cfg.accent || '#ffcc00';
    var dock = window.PlatDock;
    var ds = dock && dock.isActive() ? dock.getState() : null;
    var drawIdx = st.modes.length - 1;
    var h = '';
    h += '<div class="plat-bar-inner relative bg-[#fffaf0] border-t-4 border-[#1e293b] rounded-b-[12px] min-h-[3.5rem] md:min-h-[4.25rem] flex flex-nowrap items-center justify-between gap-x-2 gap-y-1 py-1 md:py-1.5 px-2 md:px-5" style="width:100%">';
    // v1.85.0 提示訊息泡（四款一致：確定步說明/「目前無確定步」/冷卻；只在本機顯示、不同步）
    if (st.hint && st.hint.msg) h += '<div data-hint-msg="1" class="absolute left-1/2 bottom-full mb-2 -translate-x-1/2 z-50 bg-slate-800 text-white border-[3px] border-slate-800 rounded-full px-4 py-1.5 font-black text-sm shadow-[3px_3px_0px_rgba(30,41,59,1)] whitespace-nowrap pointer-events-none">' + pbEsc(st.hint.msg) + '</div>';
    // 縮放組
    h += '<div class="flex items-center gap-1.5 md:gap-3 bg-slate-100 p-1 rounded-xl border-2 border-slate-300 relative">';
    h += '<button data-pb="zoom-toggle" title="縮放（點開/收合）" class="plat-btn-hard plat-btn-hard-2 w-11 h-11 md:w-14 md:h-14 bg-white border-[3px] border-slate-800 rounded-lg shadow-[2px_2px_0px_#1e293b] active:translate-y-[2px] active:shadow-none flex items-center justify-center text-base md:text-lg font-black transition-all" style="--pba:' + ac + '">' + (st.zoomLabel && st.zoomLabel !== '🔍' ? '<span class="text-xs md:text-sm">' + pbEsc(st.zoomLabel) + '</span>' : platIcon('search')) + '</button>';
    if (PB.zoomOpen || pbDying('zoom')) {
      h += '<div data-pbmenu="zoom" style="transform-origin:0% 100%" class="absolute bottom-full mb-3 left-0 flex flex-col gap-2 bg-white border-[3px] border-slate-800 p-2 rounded-2xl shadow-[4px_4px_0px_rgba(30,41,59,1)] z-50 ' + (PB.zoomOpen ? 'plat-pop-in' : 'plat-pop-out') + '">';
      h += '<button data-pb="zoom-in" title="放大" class="plat-btn-hard plat-btn-hard-2 w-12 h-12 bg-white border-[3px] border-slate-800 rounded-xl flex items-center justify-center text-xl font-black shadow-[2px_2px_0px_#1e293b] active:translate-y-[2px] active:shadow-none transition-all">＋</button>';
      h += '<button data-pb="zoom-out" title="縮小" class="plat-btn-hard plat-btn-hard-2 w-12 h-12 bg-white border-[3px] border-slate-800 rounded-xl flex items-center justify-center text-xl font-black shadow-[2px_2px_0px_#1e293b] active:translate-y-[2px] active:shadow-none transition-all">－</button>';
      h += '<button data-pb="zoom-cycle" title="循環切換縮放模式（自動適應）" class="plat-btn-hard plat-btn-hard-2 w-12 h-12 bg-slate-800 border-[3px] border-slate-800 rounded-xl flex items-center justify-center text-sm font-black text-white shadow-[2px_2px_0px_#1e293b] active:translate-y-[2px] active:shadow-none transition-all">' + (st.zoomGlyph && st.zoomGlyph !== '🔲' ? pbEsc(st.zoomGlyph) : platIcon('maximize')) + '</button>';
      h += '</div>';
    }
    h += '</div>';
    // 輸入方式組（數獨專屬，遊戲以 showInput 開啟）
    if (st.showInput) {
      var numOn = st.inputMode !== 'cell';
      h += '<div data-pbseg="input" class="plat-seg flex items-center bg-slate-800 p-1 rounded-2xl border-2 border-slate-800 shadow-inner">';
      h += '<button data-pb="input-num" class="px-3 md:px-5 py-1.5 md:py-2 rounded-xl font-black text-sm md:text-base flex items-center gap-1.5 md:gap-2 transition-all ' + (numOn ? 'shadow-md seg-on' : 'text-slate-400 hover:text-white') + '"' + (numOn ? ' style="background:' + ac + ';color:#0f172a"' : '') + '><span class="text-lg md:text-xl leading-none">'+platIcon('hash')+'</span><span class="hidden sm:inline">數字先行</span></button>';
      h += '<button data-pb="input-cell" class="px-3 md:px-5 py-1.5 md:py-2 rounded-xl font-black text-sm md:text-base flex items-center gap-1.5 md:gap-2 transition-all ' + (!numOn ? 'shadow-md seg-on' : 'text-slate-400 hover:text-white') + '"' + (!numOn ? ' style="background:#60a5fa;color:#0f172a"' : '') + '><span class="sm:hidden text-lg leading-none">'+platIcon('pointer')+'</span><span class="hidden sm:inline">'+platIcon('pointer')+' 格子先行</span></button>';
      h += '</div>';
    }
    // 模式組
    var md = st.modes[st.mode] || st.modes[0];
    var modeBg = (st.mode === drawIdx && st.modes.length > 2) ? '#4ade80' : ac; // v1.80.0：塗鴉態走 --plat-hashi 薄荷 token 值
    h += '<div class="flex items-center gap-1 md:gap-2 bg-slate-800 p-1 rounded-2xl border-2 border-slate-800 shadow-inner relative">';
    h += '<button data-pb="mode-press" title="' + pbEsc(st.modeTitle || '切換模式') + '" class="px-3 md:px-5 py-1.5 md:py-2 rounded-xl font-black text-sm md:text-base flex items-center gap-1.5 md:gap-2 transition-all shadow-md" style="background:' + modeBg + ';color:#0f172a"><span>' + platIconify(md.icon) + '</span><span class="hidden sm:inline">' + pbEsc(md.label) + '</span><span style="font-size:10px;opacity:.6">▾</span></button>';
    if (st.showDraw && (PB.drawOpen || pbDying('draw'))) {
      var penOn = st.drawTool !== 'eraser';
      h += '<div data-pbmenu="draw" style="transform-origin:100% 100%" class="absolute bottom-full mb-6 right-0 flex flex-col gap-3 bg-white border-[3px] border-slate-800 p-2.5 rounded-2xl shadow-[4px_4px_0px_rgba(30,41,59,1)] z-50 ' + (PB.drawOpen ? 'plat-pop-in' : 'plat-pop-out') + '">';
      h += '<button data-pb="draw-pen" title="畫筆模式" class="plat-btn-hard plat-btn-hard-2 w-12 h-12 border-[3px] rounded-xl flex items-center justify-center transition-all shadow-[2px_2px_0px_#1e293b] active:shadow-none active:translate-y-[2px] ' + (penOn ? 'bg-emerald-100 border-emerald-600' : 'bg-white border-slate-800 hover:bg-slate-50') + '"' + (penOn ? ' style="transform:scale(1.1)"' : '') + '>' + platIcon('pen') + '</button>';
      h += '<button data-pb="draw-eraser" title="橡皮擦 (雙擊清除自己所有塗鴉)" class="plat-btn-hard plat-btn-hard-2 w-12 h-12 border-[3px] rounded-xl flex items-center justify-center transition-all shadow-[2px_2px_0px_#1e293b] active:shadow-none active:translate-y-[2px] ' + (!penOn ? 'bg-orange-100 border-orange-600' : 'bg-white border-slate-800 hover:bg-slate-50') + '"' + (!penOn ? ' style="transform:scale(1.1)"' : '') + '>' + platIcon('eraser') + '</button>';
      if (st.showHostClear) h += '<button data-pb="draw-clear" title="房主：清除全場塗鴉" class="plat-btn-hard plat-btn-hard-2 w-12 h-12 bg-rose-50 border-[3px] border-rose-800 text-rose-800 rounded-xl flex items-center justify-center hover:bg-rose-100 shadow-[2px_2px_0px_#1e293b] active:shadow-none active:translate-y-[2px]">'+platIcon('trash')+'</button>';
      h += '</div>';
    }
    h += '</div>';
    // v1.85.0 提示鈕（四款同位置同形式：模式組右側、dock 左側；SVG 燈泡＋剩餘次數，冷卻中顯示秒數）
    if (st.hint) {
      var hintCd = Math.max(0, Math.ceil(((st.hint.cdUntil || 0) - Date.now()) / 1000));
      var hintOff = hintCd > 0 || !(st.hint.left > 0);
      h += '<button data-pb="hint" data-hint-btn="1" title="提示：指出一步確定步（每局 5 次、冷卻 20 秒）" class="plat-btn-hard plat-btn-hard-2 h-11 md:h-14 px-2 md:px-3 bg-white border-[3px] border-slate-800 rounded-lg shadow-[2px_2px_0px_#1e293b] active:translate-y-[2px] active:shadow-none flex items-center justify-center gap-1 font-black text-sm md:text-base text-slate-800 shrink-0' + (hintOff ? ' opacity-50' : '') + '">' + platIcon('bulb') + '<span class="hidden sm:inline">提示</span><span data-hint-left="1">' + (hintCd > 0 ? hintCd + 's' : '×' + st.hint.left) + '</span></button>';
      if (hintCd > 0 && !PB._hintTimer) PB._hintTimer = setTimeout(function () { PB._hintTimer = null; pbRender(); }, 300); // 冷卻倒數自走（不靠遊戲 render）
    }
    // 平台 dock capsule（連線中才出現）：列上只留 💬＋🎥；視訊相關控制（麥克風/喇叭/關閉）
    // 收進 🎥 的往上展開 popover（比照縮放/塗鴉），底部列永遠不換行成兩排。
    if (ds) {
      if (!ds.videoOn && ds.remoteCount === 0) PB.dockOpen = false;
      var dbtn = 'position:relative;display:flex;align-items:center;justify-content:center;padding:6px 10px;border-radius:12px;font-size:17px;line-height:1;background:transparent;border:none;cursor:pointer;color:#ffffff'; // v1.79.0：同 PlatRoom 膠囊配色
      var hasVidCtl = ds.videoOn || ds.remoteCount > 0;
      var popBtn = 'plat-btn-hard plat-btn-hard-2 w-12 h-12 border-[3px] border-slate-800 rounded-xl flex items-center justify-center text-xl shadow-[2px_2px_0px_#1e293b] active:translate-y-[2px] active:shadow-none transition-all bg-white';
      h += '<div class="pr-dock flex items-center gap-0.5 md:gap-1 p-1 relative">';
      h += '<button data-pb="dock-chat" title="聊天室" style="' + dbtn + (ds.chatOpen ? ';background:' + ac + ';color:#0f172a' : '') + '">' + platIcon('chat') + (ds.unread > 0 && !ds.chatOpen ? '<span style="position:absolute;top:1px;right:1px;min-width:15px;height:15px;padding:0 3px;border-radius:9999px;background:#ef4444;color:#fff;font-size:9px;font-weight:900;display:flex;align-items:center;justify-content:center;border:1.5px solid #1e293b">' + (ds.unread > 99 ? '99+' : ds.unread) + '</span>' : '') + '</button>';
      h += '<button data-pb="dock-video" title="視訊" style="' + dbtn + (ds.videoOn ? ';background:' + ac + ';color:#0f172a' : '') + '">' + platIcon('video') + (hasVidCtl ? '<span style="font-size:9px;opacity:.75;margin-left:1px">▴</span>' : '') + '</button>';
      if (hasVidCtl && (PB.dockOpen || pbDying('dock'))) {
        h += '<div data-pbmenu="dock" style="transform-origin:100% 100%" class="absolute bottom-full mb-3 right-0 flex flex-col gap-2 bg-white border-[3px] border-slate-800 p-2 rounded-2xl shadow-[4px_4px_0px_rgba(30,41,59,1)] z-50 ' + (PB.dockOpen ? 'plat-pop-in' : 'plat-pop-out') + '">';
        if (ds.videoOn) h += '<button data-pb="dock-mic" title="麥克風" class="' + popBtn + '"' + (!ds.micMuted ? ' style="background:' + ac + '"' : '') + '>' + platIcon(ds.micMuted ? 'micOff' : 'mic') + '</button>';
        h += '<button data-pb="dock-speaker" title="喇叭" class="' + popBtn + '"' + (ds.speakerOn ? ' style="background:' + ac + '"' : '') + '>' + platIcon(ds.speakerOn ? 'speaker' : 'speakerOff') + '</button>';
        if (ds.videoOn) h += '<button data-pb="dock-stop" title="關閉視訊" class="plat-btn-hard plat-btn-hard-2 w-12 h-12 bg-rose-50 border-[3px] border-rose-800 rounded-xl flex items-center justify-center shadow-[2px_2px_0px_#1e293b] active:translate-y-[2px] active:shadow-none transition-all"><span style="font-size:19px">'+platIcon('video')+'</span><span style="font-size:10px;vertical-align:top;color:#9f1239;font-weight:900">✕</span></button>';
        else h += '<button data-pb="dock-start" title="開啟視訊" class="' + popBtn + '">' + platIcon('video') + '</button>';
        h += '</div>';
      }
      h += '</div>';
    }
    h += '</div>';
    PB.el.innerHTML = h;
    // popover（視訊控制/縮放/塗鴉）開啟時要浮在視訊頭像上面，否則會被自己的頭像遮住按不到
    var anyPop = PB.dockOpen || PB.zoomOpen || PB.drawOpen || pbDying('zoom') || pbDying('draw') || pbDying('dock');
    PB.el.style.position = 'relative';
    PB.el.style.zIndex = anyPop ? '99990' : '';
    // K1：輸入方式段位指示片（殼重渲染後重新定位；memo 記舊位→換選才滑、每秒 tick 同位不動）
    var pbSegC = PB.el.querySelector('[data-pbseg="input"]');
    if (pbSegC) { var pbSegOn = pbSegC.querySelector('.seg-on'); if (pbSegOn) window.PlatSeg(pbSegC, 'pb-input', pbSegOn, st.inputMode !== 'cell' ? ac : '#60a5fa'); }
    var vv = $('plat-videos'); if (vv) vv.style.zIndex = anyPop ? '9990' : '';
  }
  function pbAct(name, payload) { if (PB.cfg && PB.cfg.onAction) { try { PB.cfg.onAction(name, payload); } catch (e) {} } }
  function pbClick(e) {
    var t = e.target && e.target.closest ? e.target.closest('[data-pb]') : null;
    if (!t || !PB.el.contains(t)) return;
    var k = t.getAttribute('data-pb');
    if (k === 'zoom-toggle') { if (PB.zoomOpen) pbPopCloseMenu('zoom'); else pbPopOpenMenu('zoom'); }
    else if (k === 'zoom-in') pbAct('zoom-in');
    else if (k === 'zoom-out') pbAct('zoom-out');
    else if (k === 'zoom-cycle') pbAct('zoom-cycle');
    else if (k === 'input-num') pbAct('input-set', 'num');
    else if (k === 'input-cell') pbAct('input-set', 'cell');
    else if (k === 'mode-press') {
      var st = PB.state; if (!st) return;
      var drawIdx = st.modes.length - 1;
      if (st.showDraw && st.mode === drawIdx && !PB.drawOpen) { pbPopOpenMenu('draw'); return; }
      pbAct('mode-press');
    }
    else if (k === 'draw-pen') pbAct('draw-tool', 'pen');
    else if (k === 'draw-eraser') pbAct('draw-tool', 'eraser');
    else if (k === 'draw-clear') pbAct('draw-clear');
    else if (k === 'hint') pbAct('hint'); // v1.85.0：遊戲端跑確定步推理＋高亮（殼 PlatHint 管次數/冷卻）
    else if (k === 'dock-chat' && window.PlatDock) window.PlatDock.toggleChat();
    else if (k === 'dock-video' && window.PlatDock) {
      var ds2 = window.PlatDock.isActive() ? window.PlatDock.getState() : null;
      if (ds2 && (ds2.videoOn || ds2.remoteCount > 0)) { if (PB.dockOpen) pbPopCloseMenu('dock'); else pbPopOpenMenu('dock'); }
      else window.PlatDock.toggleVideo();
    }
    else if (k === 'dock-start' && window.PlatDock) { pbPopCloseMenu('dock'); window.PlatDock.toggleVideo(); }
    else if (k === 'dock-stop' && window.PlatDock) { pbPopCloseMenu('dock'); window.PlatDock.toggleVideo(); }
    else if (k === 'dock-mic' && window.PlatDock) window.PlatDock.toggleMic();
    else if (k === 'dock-speaker' && window.PlatDock) window.PlatDock.toggleSpeaker();
  }
  function pbDblClick(e) {
    var t = e.target && e.target.closest ? e.target.closest('[data-pb]') : null;
    if (!t || !PB.el.contains(t)) return;
    if (t.getAttribute('data-pb') === 'draw-eraser') pbAct('draw-erase-dbl');
  }
  window.PlatBar = {
    attach: function (el, cfg) {
      if (!el) return;
      if (PB.el && PB.el !== el) window.PlatBar.detach(PB.el);
      PB.el = el; PB.cfg = cfg || {}; PB.lastJson = null;
      el.removeEventListener('click', pbClick);
      el.addEventListener('click', pbClick);
      el.removeEventListener('dblclick', pbDblClick);
      el.addEventListener('dblclick', pbDblClick);
      if (!PB.unsub && window.PlatDock) PB.unsub = window.PlatDock.subscribe(function () { pbRender(); });
      pbRender();
    },
    update: function (state) {
      if (!state) return;
      var j = null;
      try { j = JSON.stringify(state); } catch (e) {}
      if (j && j === PB.lastJson && PB.state) { PB.state = state; return; }
      PB.lastJson = j;
      var prevMode = PB.state ? PB.state.mode : -1;
      PB.state = state;
      if (state.mode !== prevMode) {
        var drawIdx = state.modes.length - 1;
        var ndOpen = !!(state.showDraw && state.mode === drawIdx);
        if (PB.drawOpen && !ndOpen) pbArmPopOut('draw'); // 模式切離塗鴉＝選單退場，照通則淡出後才消失
        PB.drawOpen = ndOpen;
        PB.lastMode = state.mode;
      }
      pbRender();
    },
    detach: function (el) {
      if (!PB.el || (el && el !== PB.el)) return;
      PB.el.removeEventListener('click', pbClick);
      PB.el.removeEventListener('dblclick', pbDblClick);
      PB.el.innerHTML = '';
      PB.el = null; PB.cfg = null; PB.state = null; PB.lastJson = null; PB.zoomOpen = false; PB.drawOpen = false; PB.dockOpen = false; PB._popOut = null;
      if (PB.unsub) { PB.unsub(); PB.unsub = null; }
    },
    isAttached: function () { return !!PB.el; },
    _el: function () { return PB.el; },
    _elConnected: function () { return !!(PB.el && PB.el.isConnected); }, // v1.55.1：遊戲端自我修復 attach 用（掛載節點被卸載重建時 PB.el 會變死節點）
    _debug: function () { return { attached: !!PB.el, inDoc: !!(PB.el && PB.el.isConnected), hasState: !!PB.state, mode0: PB.state && PB.state.modes && PB.state.modes[0] ? PB.state.modes[0].label : null, htmlLen: PB.el ? PB.el.innerHTML.length : -1, zoomOpen: PB.zoomOpen, drawOpen: PB.drawOpen }; }
  };
  // ---------- 框架層 F1（v1.69.0）：主畫面/頂欄/離開選單/教學/單機設定 由殼單一實作、四款改掛載（使用者裁示：框架層讀取四款，不要四款模擬同款長相） ----------
  // 模式比照 PlatBar：attach(el,cfg) / update(state) / detach / _elConnected 自我修復；overlay 型（教學/設定/離開選單）比照 PlatCalendar：殼持有單一 overlay 節點、show(cfg)/hide()。
  // cfg.onAction(name, payload)：遊戲只收動作、不碰 DOM。主題色/標題字/選項/規則內容由遊戲給（被允許的差異）。

  // ===== PlatLeaveMenu：離開選單（結束本局/回等待室/回大廳，文案由 buttons 決定） =====
  var PLM = { cfg: null, el: null };
  function plmRender() {
    if (!PLM.el) return;
    var cfg = PLM.cfg;
    if (!cfg) { PLM.el.style.display = 'none'; PLM.el.innerHTML = ''; return; }
    var h = '<div class="bg-white border-4 border-slate-800 rounded-2xl shadow-[8px_8px_0px_rgba(30,41,59,1)] p-6 w-full max-w-xs text-center animate-popIn" data-plm-card="1">'; // v1.78.0：主卡硬陰影 8px（--plat-shadow-lg 同值）
    h += '<div class="font-black text-xl text-slate-800 mb-4">' + pbEsc(cfg.title || '要離開對局嗎？') + '</div>';
    (cfg.buttons || []).forEach(function (b) {
      var cls = b.kind === 'danger' ? 'bg-rose-500 text-white' : 'bg-white text-slate-800';
      h += '<button data-plm="' + pbEsc(b.id) + '" class="plat-btn-hard plat-btn-hard-3 w-full py-3 mb-2 ' + cls + ' border-[3px] border-slate-800 rounded-xl font-black shadow-[3px_3px_0px_rgba(30,41,59,1)]">' + platIconify(b.label) + '</button>';
    });
    h += '<button data-plm="cancel" class="plat-btn-hard plat-btn-hard-2 w-full py-2 text-slate-400 font-bold hover:text-slate-700">取消</button></div>';
    PLM.el.innerHTML = h;
    PLM.el.style.display = 'flex';
  }
  function plmClick(e) {
    if (!PLM.el || !PLM.cfg) return;
    if (e.target === PLM.el) { window.PlatLeaveMenu.hide(); return; }
    var t = e.target && e.target.closest ? e.target.closest('[data-plm]') : null;
    if (!t || !PLM.el.contains(t)) return;
    var id = t.getAttribute('data-plm'), cfg = PLM.cfg;
    window.PlatLeaveMenu.hide();
    if (id !== 'cancel' && cfg.onAction) { try { cfg.onAction(id); } catch (err) {} }
  }
  window.PlatLeaveMenu = {
    show: function (cfg) {
      if (!PLM.el) {
        PLM.el = document.createElement('div');
        PLM.el.id = 'plat-leave-menu';
        PLM.el.className = 'fixed inset-0 flex items-center justify-center bg-slate-900/60 p-4';
        PLM.el.style.zIndex = '95'; PLM.el.style.display = 'none';
        PLM.el.setAttribute('data-plm-root', '1');
        PLM.el.addEventListener('click', plmClick);
        document.body.appendChild(PLM.el);
      }
      PLM.cfg = cfg || {};
      plmRender();
    },
    hide: function () { PLM.cfg = null; plmRender(); },
    isShown: function () { return !!PLM.cfg; },
    _debug: function () { return { shown: !!PLM.cfg, btns: PLM.cfg ? (PLM.cfg.buttons || []).length : 0 }; }
  };

  // ===== PlatTutorial：步進教學殼（固定高度步進卡、上/下一頁、頁點、關閉；遊戲只給 steps 內容） =====
  // step: { html, caption } 或 { mount(el, {setCaption}), caption }（互動示範用 mount 自行渲染進內容區；節點由殼快取、換頁不重掛，show 時清快取重掛）
  var PTU = { cfg: null, el: null, step: 0, cache: {} };
  function ptuRender() {
    if (!PTU.el) return;
    var cfg = PTU.cfg;
    if (!cfg) { PTU.el.style.display = 'none'; PTU.el.innerHTML = ''; PTU.cache = {}; return; }
    var steps = cfg.steps || [], i = Math.min(PTU.step, steps.length - 1), st = steps[i] || { html: '', caption: '' };
    var ac = cfg.accent || '#ffcc00';
    var h = '<div class="bg-[#fffaf0] border-4 border-slate-800 rounded-2xl shadow-[8px_8px_0px_rgba(30,41,59,1)] max-w-lg w-full max-h-[92vh] overflow-y-auto p-6 relative" data-ptu-card="1">';
    h += '<button data-ptu="close" class="plat-btn-hard plat-btn-hard-2 absolute top-3 right-3 w-9 h-9 bg-white border-[3px] border-slate-800 rounded-full font-black shadow-[2px_2px_0px_rgba(30,41,59,1)] z-10">✕</button>';
    h += '<h3 class="text-2xl font-black text-slate-800 inline-block pb-1 mb-5" style="border-bottom:4px solid ' + ac + '">' + platIconify(cfg.title || '❓ 玩法教學') + '</h3>';
    h += '<div class="h-[400px] flex flex-col justify-center bg-white border-[3px] border-slate-800 rounded-xl p-4 mb-4 shadow-[4px_4px_0px_rgba(30,41,59,1)]" data-ptu-step="' + i + '"><div class="flex flex-col items-center justify-center mb-3" data-ptu-content="1"></div><p class="text-center font-bold text-slate-700" data-ptu-cap="1">' + pbEsc(st.caption || '') + '</p></div>';
    h += '<div class="flex justify-center gap-2 mb-5">' + steps.map(function (_, di) { return '<div class="w-2.5 h-2.5 rounded-full border-2 border-slate-800" style="background:' + (di === i ? ac : '#ffffff') + '"></div>'; }).join('') + '</div>';
    h += '<div class="flex gap-3">';
    h += i > 0 ? '<button data-ptu="prev" class="plat-btn-hard flex-1 py-2.5 border-4 border-slate-800 rounded-xl font-black shadow-[4px_4px_0px_rgba(30,41,59,1)] bg-white text-slate-800">上一步</button>' : '<div class="flex-1"></div>';
    h += '<button data-ptu="close" class="plat-btn-hard flex-1 py-2.5 border-4 border-slate-800 rounded-xl font-black shadow-[4px_4px_0px_rgba(30,41,59,1)] bg-white text-slate-400">跳過</button>';
    h += i < steps.length - 1 ? '<button data-ptu="next" class="plat-btn-hard flex-1 py-2.5 border-4 border-slate-800 rounded-xl font-black shadow-[4px_4px_0px_rgba(30,41,59,1)] text-slate-900" style="background:' + ac + '">下一步</button>' : '<button data-ptu="done" class="plat-btn-hard flex-1 py-2.5 border-4 border-slate-800 rounded-xl font-black shadow-[4px_4px_0px_rgba(30,41,59,1)] bg-emerald-400 text-slate-900">開始遊戲 '+platIcon('play')+'</button>';
    h += '</div></div>';
    PTU.el.innerHTML = h;
    PTU.el.style.display = 'flex';
    var holder = PTU.el.querySelector('[data-ptu-content]');
    if (holder) {
      if (typeof st.mount === 'function') {
        var node = PTU.cache[i];
        if (!node) {
          node = document.createElement('div');
          node.className = 'flex flex-col items-center justify-center w-full';
          PTU.cache[i] = node;
          try { st.mount(node, { setCaption: function (txt) { if (PTU.cfg === cfg && PTU.step === i) { var cap = PTU.el.querySelector('[data-ptu-cap]'); if (cap) cap.textContent = txt; } } }); } catch (e) {}
        }
        holder.appendChild(node);
      } else {
        holder.innerHTML = st.html || '';
      }
    }
  }
  function ptuClose() { var cfg = PTU.cfg; PTU.cfg = null; ptuRender(); if (cfg && cfg.onClose) { try { cfg.onClose(); } catch (e) {} } }
  function ptuClick(e) {
    if (!PTU.el || !PTU.cfg) return;
    if (e.target === PTU.el) { ptuClose(); return; }
    var t = e.target && e.target.closest ? e.target.closest('[data-ptu]') : null;
    if (!t || !PTU.el.contains(t)) return;
    var k = t.getAttribute('data-ptu');
    if (k === 'prev') { PTU.step = Math.max(0, PTU.step - 1); ptuRender(); }
    else if (k === 'next') { PTU.step = Math.min((PTU.cfg.steps || []).length - 1, PTU.step + 1); ptuRender(); }
    else if (k === 'close' || k === 'done') ptuClose();
  }
  window.PlatTutorial = {
    show: function (cfg) {
      if (!PTU.el) {
        PTU.el = document.createElement('div');
        PTU.el.id = 'plat-tutorial';
        PTU.el.className = 'fixed inset-0 flex items-center justify-center bg-slate-900/70 p-4';
        PTU.el.style.zIndex = '120'; PTU.el.style.display = 'none';
        PTU.el.setAttribute('data-ptu-root', '1');
        PTU.el.addEventListener('click', ptuClick);
        document.body.appendChild(PTU.el);
      }
      PTU.cfg = cfg || {}; PTU.step = 0; PTU.cache = {};
      ptuRender();
    },
    hide: function () { PTU.cfg = null; PTU.cache = {}; ptuRender(); },
    isShown: function () { return !!PTU.cfg; },
    _debug: function () { return { shown: !!PTU.cfg, step: PTU.step, steps: PTU.cfg ? (PTU.cfg.steps || []).length : 0 }; }
  };

  // ===== PlatSetup：單機設定殼（modal＋選項組 list/seg＋開始/取消；instant=true 時點選項即開始） =====
  // cfg.custom（可選）：{ label, fields:[{key,label,min,max}], values:{}, validate(vals)->{values,note,startText} }
  // 自訂區塊：展開式數字欄位，validate 由遊戲提供（clamp/提示/開始鈕文案）；開始走 onStart('custom', validatedValues)
  // cfg.groups（可選，F3 v1.72.0）：多組選項 [{key,label,style:'seg'|'list',options:[{id,label}],value}]——seg 組走真 .plat-seg
  // ＋PlatSeg 滑動指示片（數獨難度形狀）；有 groups 時開始鈕走 onStart(valuesObject)、選項變更回呼 onGroupChange(key,id)
  var PSE = { cfg: null, el: null, sel: null, cust: null, custOpen: false, grp: null };
  function pseCustValidated() {
    var cfg = PSE.cfg, cu = cfg && cfg.custom;
    if (!cu) return null;
    var raw = Object.assign({}, PSE.cust || {});
    if (typeof cu.validate === 'function') { try { return cu.validate(raw) || { values: raw }; } catch (e) { return { values: raw }; } }
    return { values: raw };
  }
  function pseCustRefresh() { // 輸入時只就地更新提示與開始鈕文案（不整卡重繪，避免輸入框失焦）
    if (!PSE.el || !PSE.cfg || !PSE.cfg.custom) return;
    var v = pseCustValidated(); if (!v) return;
    var note = PSE.el.querySelector('[data-pse-cust-note]'); if (note) note.textContent = v.note || '';
    var btn = PSE.el.querySelector('[data-pse="cust-start"]'); if (btn) btn.innerHTML = platIconify(v.startText || '▶ 開始'); // v1.78.0：就地更新也要走 SVG（textContent 會把圖示洗回 emoji/▶）
  }
  function pseRender() {
    if (!PSE.el) return;
    var cfg = PSE.cfg;
    if (!cfg) { PSE.el.style.display = 'none'; PSE.el.innerHTML = ''; return; }
    var ac = cfg.accent || '#ffcc00', opts = cfg.options || [];
    var h = '<div class="bg-[#fffaf0] border-4 border-slate-800 rounded-2xl p-6 shadow-[8px_8px_0px_rgba(30,41,59,1)] w-full max-w-md animate-popIn" data-pse-card="1">';
    h += '<h2 class="text-2xl font-black text-slate-800 mb-2 inline-block pb-1" style="border-bottom:4px solid ' + ac + '">' + platIconify(cfg.title || '⚙️ 設定') + '</h2>';
    if (cfg.subtitle) h += '<p class="text-sm font-bold text-slate-600 mb-4">' + pbEsc(cfg.subtitle) + '</p>';
    if (cfg.groups) {
      cfg.groups.forEach(function (g) {
        h += '<div class="bg-white border-[3px] border-slate-800 rounded-2xl p-4 shadow-[4px_4px_0px_rgba(30,41,59,1)] mb-4" data-pse-groupcard="' + pbEsc(g.key) + '">';
        if (g.label) h += '<div class="font-black text-slate-400 text-xs uppercase tracking-[0.2em] mb-3">' + pbEsc(g.label) + '</div>';
        var gsel = PSE.grp ? PSE.grp[g.key] : g.value;
        if (g.style === 'seg') {
          h += '<div class="grid grid-cols-2 gap-3 plat-seg" data-pse-group="' + pbEsc(g.key) + '" data-seg="pse-' + pbEsc(g.key) + '">';
          (g.options || []).forEach(function (o) {
            var gon = String(o.id) === String(gsel);
            h += '<button data-pse-gopt="' + pbEsc(g.key) + '" data-pse-gid="' + pbEsc(o.id) + '"' + (gon ? ' data-seg-on="1"' : '') + ' class="plat-btn-hard plat-btn-hard-3 py-3 border-2 border-slate-800 rounded-xl font-black text-sm transition-all ' + (gon ? 'seg-on text-slate-900 shadow-[3px_3px_0px_#1e293b] -translate-y-0.5' : 'bg-slate-50 text-slate-400 hover:bg-white') + '"' + (gon ? ' style="background:' + ac + '"' : '') + '>' + platIconify(o.label) + '</button>';
          });
          h += '</div>';
        } else {
          h += '<div class="flex flex-col gap-2">';
          (g.options || []).forEach(function (o) {
            var gon2 = String(o.id) === String(gsel);
            h += '<button data-pse-gopt="' + pbEsc(g.key) + '" data-pse-gid="' + pbEsc(o.id) + '" class="plat-btn-hard plat-btn-hard-3 w-full text-left px-4 py-3 border-[3px] border-slate-800 rounded-xl font-black shadow-[3px_3px_0px_rgba(30,41,59,1)]" style="' + (gon2 ? 'background:' + ac + ';color:#0f172a' : 'background:#ffffff;color:#1e293b') + '">' + platIconify(o.label) + '</button>';
          });
          h += '</div>';
        }
        h += '</div>';
      });
    }
    if (cfg.mode === 'seg') {
      h += '<div class="flex bg-white border-[3px] border-slate-800 rounded-xl overflow-hidden font-black mb-4" data-pse-seg="1">';
      opts.forEach(function (o) {
        var on = String(o.id) === String(PSE.sel);
        h += '<button data-pse-opt="' + pbEsc(o.id) + '" class="plat-btn-hard plat-btn-hard-2 flex-1 px-2 py-3 text-base" style="' + (on ? 'background:' + ac + ';color:#0f172a' : 'color:#64748b') + '">' + platIconify(o.label) + '</button>';
      });
      h += '</div>';
    } else {
      h += '<div class="flex flex-col gap-2 mb-4">';
      opts.forEach(function (o) {
        var on = String(o.id) === String(PSE.sel);
        h += '<button data-pse-opt="' + pbEsc(o.id) + '" class="plat-btn-hard plat-btn-hard-3 w-full text-left px-4 py-3 border-[3px] border-slate-800 rounded-xl font-black shadow-[3px_3px_0px_rgba(30,41,59,1)]" style="' + (on ? 'background:' + ac + ';color:#0f172a' : 'background:#ffffff;color:#1e293b') + '">' + platIconify(o.label) + (o.sub ? '<span class="block text-xs font-bold opacity-70 mt-0.5">' + pbEsc(o.sub) + '</span>' : '') + '</button>';
      });
      h += '</div>';
    }
    if (cfg.custom) {
      var cu = cfg.custom, v = pseCustValidated() || { values: {} };
      h += '<div class="w-full bg-white border-[3px] border-slate-800 rounded-xl px-4 py-3 shadow-[3px_3px_0px_rgba(30,41,59,1)] mb-4" data-pse-cust="1">';
      h += '<button data-pse="cust-toggle" class="plat-btn-hard plat-btn-hard-2 w-full flex items-center justify-between font-black text-xl text-slate-800"><span>' + platIconify(cu.label || '⚙️ 自訂') + '</span><span class="text-sm text-slate-400">' + (PSE.custOpen ? '▾ 收起' : '▸ 展開') + '</span></button>';
      h += '<div class="plat-collapse-y' + (PSE.custOpen ? ' open' : '') + '"><div><div class="mt-3 flex flex-col gap-2">';
      (cu.fields || []).forEach(function (f) {
        h += '<label class="flex items-center justify-between font-bold text-slate-600 text-sm">' + pbEsc(f.label) + '<input data-pse-field="' + pbEsc(f.key) + '" type="number"' + (f.min != null ? ' min="' + f.min + '"' : '') + (f.max != null ? ' max="' + f.max + '"' : '') + ' value="' + pbEsc(PSE.cust && PSE.cust[f.key] != null ? PSE.cust[f.key] : '') + '" class="w-24 bg-white border-2 border-slate-800 rounded-lg p-1.5 font-black text-slate-800 text-center outline-none" /></label>';
      });
      h += '<div class="text-xs font-semibold text-slate-400 leading-relaxed" data-pse-cust-note="1">' + pbEsc(v.note || '') + '</div>';
      h += '<button data-pse="cust-start" class="plat-btn-hard plat-btn-hard-3 w-full py-3 border-[3px] border-slate-800 rounded-xl font-black text-lg text-slate-900 shadow-[3px_3px_0px_rgba(30,41,59,1)]" style="background:' + ac + '">' + platIconify(v.startText || '▶ 開始') + '</button>';
      h += '</div></div></div></div>';
    }
    if (!cfg.instant) h += '<button data-pse="start" class="plat-btn-hard w-full py-3 mb-2 border-4 border-slate-800 rounded-xl font-black text-lg text-slate-900 shadow-[4px_4px_0px_rgba(30,41,59,1)]" style="background:' + ac + '">' + platIconify(cfg.confirmText || '▶ 開始') + '</button>';
    h += '<button data-pse="cancel" class="plat-btn-hard w-full py-3 bg-white border-4 border-slate-800 rounded-xl font-black text-slate-800 shadow-[4px_4px_0px_rgba(30,41,59,1)]">取消</button>';
    h += '</div>';
    PSE.el.innerHTML = h;
    PSE.el.style.display = 'flex';
    if (cfg.groups && window.PlatSeg) { // seg 組：滑動指示片定位（量測在版面定稿後；PlatSeg 內部另有延遲複量）
      cfg.groups.forEach(function (g) {
        if (g.style !== 'seg') return;
        var c = PSE.el.querySelector('[data-seg="pse-' + g.key + '"]');
        var b = c && c.querySelector('[data-seg-on="1"]');
        if (c && b) { try { window.PlatSeg(c, 'pse-' + g.key, b, ac); } catch (e) {} }
      });
    }
  }
  function pseDone(start, custValues) {
    var cfg = PSE.cfg, sel = PSE.sel, grp = PSE.grp;
    PSE.cfg = null; PSE.cust = null; PSE.custOpen = false; PSE.grp = null; pseRender();
    if (!cfg) return;
    if (start && cfg.onStart) {
      try {
        if (cfg.groups) cfg.onStart(Object.assign({}, grp || {}));
        else cfg.onStart(custValues ? 'custom' : sel, custValues);
      } catch (e) {}
    }
    else if (!start && cfg.onCancel) { try { cfg.onCancel(); } catch (e) {} }
  }
  function pseClick(e) {
    if (!PSE.el || !PSE.cfg) return;
    if (e.target === PSE.el) { pseDone(false); return; }
    var t = e.target && e.target.closest ? e.target.closest('[data-pse-opt],[data-pse-gopt],[data-pse]') : null;
    if (!t || !PSE.el.contains(t)) return;
    var gopt = t.getAttribute('data-pse-gopt');
    if (gopt != null) {
      var g = (PSE.cfg.groups || []).filter(function (x) { return String(x.key) === String(gopt); })[0];
      var gid = t.getAttribute('data-pse-gid');
      var go = g && (g.options || []).filter(function (o) { return String(o.id) === String(gid); })[0];
      if (!PSE.grp) PSE.grp = {};
      PSE.grp[gopt] = go ? go.id : gid;
      if (PSE.cfg.onGroupChange) { try { PSE.cfg.onGroupChange(gopt, PSE.grp[gopt]); } catch (e) {} }
      // 就地更新選取態、不整卡重繪：seg 組的容器必須恆存，PlatSeg 的 pill 才能滑動（整卡重繪會讓每次點選都變「首次掛載直接定位」，K1 段位滑動就死了——比照 pseCustRefresh 的就地更新先例）
      var grpEl = PSE.el.querySelector('[data-pse-group="' + gopt + '"]');
      if (grpEl && g) {
        var ac2 = PSE.cfg.accent || '#ffcc00';
        grpEl.querySelectorAll('[data-pse-gopt]').forEach(function (b) {
          var on = String(b.getAttribute('data-pse-gid')) === String(PSE.grp[gopt]);
          if (g.style === 'seg') {
            if (on) { b.setAttribute('data-seg-on', '1'); b.className = 'plat-btn-hard plat-btn-hard-3 py-3 border-2 border-slate-800 rounded-xl font-black text-sm transition-all seg-on text-slate-900 shadow-[3px_3px_0px_#1e293b] -translate-y-0.5'; b.style.background = ac2; }
            else { b.removeAttribute('data-seg-on'); b.className = 'plat-btn-hard plat-btn-hard-3 py-3 border-2 border-slate-800 rounded-xl font-black text-sm transition-all bg-slate-50 text-slate-400 hover:bg-white'; b.style.background = ''; }
          } else { b.style.background = on ? ac2 : '#ffffff'; b.style.color = on ? '#0f172a' : '#1e293b'; }
        });
        if (g.style === 'seg' && window.PlatSeg) { var selB = grpEl.querySelector('[data-seg-on="1"]'); if (selB) { try { window.PlatSeg(grpEl, 'pse-' + g.key, selB, ac2); } catch (e) {} } }
      } else pseRender();
      return;
    }
    var opt = t.getAttribute('data-pse-opt');
    if (opt != null) {
      var found = (PSE.cfg.options || []).filter(function (o) { return String(o.id) === String(opt); })[0];
      PSE.sel = found ? found.id : opt;
      if (PSE.cfg.instant) pseDone(true); else pseRender();
      return;
    }
    var k = t.getAttribute('data-pse');
    if (k === 'start') pseDone(true);
    else if (k === 'cancel') pseDone(false);
    else if (k === 'cust-toggle') { PSE.custOpen = !PSE.custOpen; pseRender(); }
    else if (k === 'cust-start') { var v = pseCustValidated(); pseDone(true, v ? v.values : {}); }
  }
  function pseInput(e) {
    if (!PSE.el || !PSE.cfg || !PSE.cfg.custom) return;
    var t = e.target && e.target.closest ? e.target.closest('[data-pse-field]') : null;
    if (!t || !PSE.el.contains(t)) return;
    if (!PSE.cust) PSE.cust = {};
    PSE.cust[t.getAttribute('data-pse-field')] = t.value;
    pseCustRefresh();
  }
  window.PlatSetup = {
    show: function (cfg) {
      if (!PSE.el) {
        PSE.el = document.createElement('div');
        PSE.el.id = 'plat-setup';
        PSE.el.className = 'fixed inset-0 bg-slate-900/60 flex items-center justify-center p-4';
        PSE.el.style.zIndex = '70'; PSE.el.style.display = 'none';
        PSE.el.setAttribute('data-pse-root', '1');
        PSE.el.addEventListener('click', pseClick);
        PSE.el.addEventListener('input', pseInput);
        document.body.appendChild(PSE.el);
      }
      PSE.cfg = cfg || {}; PSE.sel = PSE.cfg.selectedId;
      PSE.cust = PSE.cfg.custom ? Object.assign({}, PSE.cfg.custom.values || {}) : null;
      PSE.custOpen = false;
      PSE.grp = null;
      if (PSE.cfg.groups) { PSE.grp = {}; PSE.cfg.groups.forEach(function (g) { PSE.grp[g.key] = g.value; }); }
      pseRender();
    },
    hide: function () { PSE.cfg = null; PSE.cust = null; PSE.custOpen = false; PSE.grp = null; pseRender(); },
    isShown: function () { return !!PSE.cfg; },
    _debug: function () { return { shown: !!PSE.cfg, sel: PSE.sel }; }
  };

  // ===== PlatHome：主畫面（紙卡＋字磚標題＋虛線英文徽章＋按鈕組＋◀日期▶列＋連勝/最佳＋Copyright 頁尾） =====
  // state: { dailyDate, dailyIsToday, dailyDone, canPrev, canNext, streak, bestText, inPlatform }
  var PH = { el: null, cfg: null, state: null, lastJson: null, unsub: null };
  function phAct(name, payload) { if (PH.cfg && PH.cfg.onAction) { try { PH.cfg.onAction(name, payload); } catch (e) {} } }
  function phDockHtml(ac) {
    var dock = window.PlatDock;
    if (!dock || !dock.isActive()) return '';
    var ds = dock.getState();
    var dbtn = 'position:relative;display:inline-flex;align-items:center;justify-content:center;padding:6px 8px;border-radius:10px;font-size:15px;line-height:1;background:transparent;border:none;cursor:pointer;color:#fff';
    var h = '<div class="inline-flex items-center gap-0.5 bg-[#1e293b] p-1 rounded-full border-2 border-[#1e293b] shadow-[2px_2px_0_#1e293b] shrink-0">';
    h += '<button data-ph="dock-chat" title="聊天室" style="' + dbtn + (ds.chatOpen ? ';background:' + ac + ';color:#1e293b' : '') + '">' + platIcon('chat') + (ds.unread > 0 && !ds.chatOpen ? '<span style="position:absolute;top:-2px;right:-2px;min-width:15px;height:15px;padding:0 3px;border-radius:9999px;background:#ef4444;color:#fff;font-size:9px;font-weight:900;display:flex;align-items:center;justify-content:center;border:1.5px solid #1e293b">' + (ds.unread > 99 ? '99+' : ds.unread) + '</span>' : '') + '</button>';
    h += '<button data-ph="dock-video" title="視訊" style="' + dbtn + (ds.videoOn ? ';background:' + ac + ';color:#1e293b' : '') + '">' + platIcon('video') + '</button>';
    if (ds.videoOn) h += '<button data-ph="dock-mic" title="麥克風" style="' + dbtn + (!ds.micMuted ? ';background:' + ac + ';color:#1e293b' : '') + '">' + platIcon(ds.micMuted ? 'micOff' : 'mic') + '</button>';
    if (ds.videoOn || ds.remoteCount > 0) h += '<button data-ph="dock-speaker" title="喇叭" style="' + dbtn + (ds.speakerOn ? ';background:' + ac + ';color:#1e293b' : '') + '">' + platIcon(ds.speakerOn ? 'speaker' : 'speakerOff') + '</button>';
    return h + '</div>';
  }
  function phRenderSolo(solo) {
    if (!solo) return '';
    var h = '';
    if (solo.groups && solo.groups.length) {
      solo.groups.forEach(function (g) {
        h += '<div class="mb-3">';
        if (g.label) h += '<div class="text-xs font-black text-[#1e293b] mb-1.5 tracking-wide">' + pbEsc(g.label) + '</div>';
        var cols = g.cols || 3;
        h += '<div style="display:grid;grid-template-columns:repeat(' + cols + ',minmax(0,1fr));gap:8px">';
        (g.options || []).forEach(function (o) {
          var on = String(o.id) === String(g.value);
          h += '<button type="button" data-ph-opt="' + pbEsc(g.key) + ':' + pbEsc(o.id) + '" class="stitch-opt-btn py-2 px-1.5 text-xs md:text-sm whitespace-nowrap overflow-hidden text-ellipsis' + (on ? ' is-on' : '') + '">' + pbEsc(o.label) + '</button>';
        });
        h += '</div></div>';
      });
    }
    if (solo.list && solo.list.length) {
      h += '<div class="mb-3">';
      if (solo.listLabel) h += '<div class="text-xs font-black text-[#1e293b] mb-1.5 tracking-wide">' + pbEsc(solo.listLabel) + '</div>';
      h += '<div class="flex flex-col gap-2">';
      solo.list.forEach(function (o) {
        var on = String(o.id) === String(solo.value);
        h += '<button type="button" data-ph-opt="' + pbEsc(solo.listKey || 'size') + ':' + pbEsc(o.id) + '" class="stitch-opt-btn w-full py-2.5 px-3 text-xs md:text-sm flex items-center ' + (o.right != null ? 'justify-between' : 'justify-center') + (on ? ' is-on' : '') + '"><span>' + pbEsc(o.label) + '</span>' + (o.right != null ? '<span style="opacity:' + (on ? '0.9' : '0.7') + ';font-family:var(--plat-font-mono);font-size:12px">' + pbEsc(o.right) + '</span>' : '') + '</button>';
      });
      h += '</div></div>';
    }
    if (solo.custom && solo.custom.open) {
      var cu = solo.custom;
      h += '<div class="mb-3 bg-white border-[2.5px] border-[#1e293b] rounded-xl p-2.5 shadow-[2px_2px_0_#1e293b]">';
      h += '<div style="display:grid;grid-template-columns:repeat(' + (cu.fields || []).length + ',minmax(0,1fr));gap:8px">';
      (cu.fields || []).forEach(function (f) {
        h += '<label class="flex flex-col gap-1 text-[11px] font-black text-slate-600"><span>' + pbEsc(f.label) + '</span><input data-ph-cust="' + pbEsc(f.key) + '" data-field="' + pbEsc(f.key) + '" data-pse-field="' + pbEsc(f.key) + '" name="' + pbEsc(f.key) + '" type="number"' + (f.min != null ? ' min="' + f.min + '"' : '') + (f.max != null ? ' max="' + f.max + '"' : '') + ' value="' + pbEsc(f.value != null ? f.value : '') + '" class="w-full px-2 py-1 border-2 border-[#1e293b] rounded-lg font-black text-sm text-center text-[#1e293b] bg-[#f8fafc] outline-none"></label>';
      });
      h += '</div>';
      if (cu.note) h += '<div data-ph-cust-note="1" class="text-[11px] font-bold text-slate-500 mt-1.5 leading-snug">' + pbEsc(cu.note) + '</div>';
      h += '</div>';
    }
    return h;
  }
  function phRender() {
    if (!PH.el || !PH.cfg) return;
    var cfg = PH.cfg, st = PH.state || {}, ac = cfg.accent || '#ffcc00';
    var rots = ['-rotate-2', 'rotate-2', '-rotate-1', 'rotate-2'];
    var bricks = (cfg.titleChars || []).map(function (ch, i) {
      return '<span class="inline-block px-3 py-1.5 md:px-4 md:py-2 border-[3px] md:border-4 border-[#1e293b] rounded-xl font-black text-2xl md:text-4xl text-[#1e293b] transform ' + rots[i % rots.length] + ' shadow-[3px_3px_0_#1e293b]" style="background:' + ac + ';font-family:var(--plat-font-display)">' + pbEsc(ch) + '</span>';
    }).join('');
    var soloCta = (st.solo && st.solo.cta) ? st.solo.cta : '開始單機挑戰';
    var soloBest = st.soloBest || st.bestText || '';
    var dailyMeta = st.dailyMeta || (st.dailyDone && st.bestText ? ('完賽時間 ' + st.bestText) : (st.dailySub || ''));
    var h = '<div class="stitch-stage" style="width:100%">';
    h += '<div class="stitch-frame p-4 md:p-8" style="max-width:940px" data-phome-card="1">';
    // Top Header Row (_23-_30)
    h += '<div class="shrink-0 flex items-center justify-between gap-3 flex-wrap pb-3 md:pb-4 border-b-2 border-slate-200">';
    h += '<div class="flex items-center gap-3 md:gap-4 min-w-0">';
    h += '<div class="flex items-center gap-1.5 shrink-0">' + bricks + '</div>';
    h += '<div class="min-w-0"><div class="font-black text-lg md:text-2xl text-[#1e293b] tracking-wider uppercase leading-tight truncate">' + pbEsc(cfg.enName || '') + '</div>';
    if (cfg.subtitle) h += '<div class="text-xs md:text-sm font-bold text-slate-500 mt-0.5 truncate">' + pbEsc(cfg.subtitle) + '</div>';
    h += '</div></div>';
    h += '<div class="flex items-center gap-2 shrink-0">';
    h += phDockHtml(ac);
    h += '<button type="button" data-ph="tutorial" class="hidden md:inline-flex stitch-pill-btn px-4 py-2 text-sm bg-white whitespace-nowrap">' + platIcon('help') + ' 玩法教學</button>';
    if (st.inPlatform !== false) h += '<button type="button" data-ph="lobby" class="stitch-pill-btn px-3.5 md:px-4 py-2 text-xs md:text-sm whitespace-nowrap" style="background:#1e293b;color:#fff">' + platIcon('home') + ' 回大廳</button>';
    h += '</div></div>';
    // 2-Column Body Grid (_23-_30)
    h += '<div class="stitch-frame-scroll">';
    h += '<div class="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6 mt-4 md:mt-5 items-stretch">';
    // Left Card: Solo Challenge (accent fill)
    h += '<div class="border-4 border-[#1e293b] rounded-2xl shadow-[4px_4px_0_#1e293b] p-4 md:p-5 flex flex-col justify-between" style="background:' + ac + '">';
    h += '<div>';
    h += '<div class="flex items-start justify-between gap-2 mb-4">';
    h += '<div class="flex items-center gap-2.5 min-w-0"><span class="stitch-icon-box w-10 h-10 text-lg">' + platIcon('user') + '</span><div class="min-w-0"><h2 class="font-black text-xl md:text-2xl text-[#1e293b] leading-tight">單機挑戰</h2><div class="text-xs font-bold text-[#1e293b]/75 leading-tight mt-0.5">' + pbEsc(cfg.soloSub || '自訂盤面大小與難度自由練習') + '</div></div></div>';
    h += '<span class="shrink-0 bg-white border-2 border-[#1e293b] rounded-lg px-2.5 py-1 font-black text-xs text-[#1e293b] shadow-[2px_2px_0_#1e293b]" style="font-family:var(--plat-font-mono);white-space:nowrap">' + pbEsc(soloBest ? ('最佳 ' + soloBest) : '尚無紀錄') + '</span>';
    h += '</div>';
    h += phRenderSolo(st.solo);
    h += '</div>';
    h += '<button type="button" data-ph="solo"' + (st.solo && st.solo.custom && st.solo.custom.open ? ' data-pse="cust-start"' : '') + ' class="stitch-btn-lg w-full py-3 md:py-3.5 bg-white text-[#1e293b] text-base md:text-lg flex items-center justify-center gap-2 mt-2">' + platIcon('play') + ' ' + pbEsc(soloCta) + '</button>';
    h += '</div>';
    // Right Card: Daily Challenge (white fill)
    h += '<div class="bg-white border-4 border-[#1e293b] rounded-2xl shadow-[4px_4px_0_#1e293b] p-4 md:p-5 flex flex-col justify-between">';
    h += '<div>';
    h += '<div class="flex items-start justify-between gap-2 mb-4">';
    h += '<div class="flex items-center gap-2.5 min-w-0"><span class="stitch-icon-box w-10 h-10 text-lg" style="background:' + ac + '">' + platIcon('calendar') + '</span><div class="min-w-0"><h2 class="font-black text-xl md:text-2xl text-[#1e293b] leading-tight">每日一題</h2><div class="text-xs font-bold text-slate-500 leading-tight mt-0.5">全球同步種子・每日更新專屬題庫</div></div></div>';
    h += '<span class="shrink-0 bg-white border-2 border-[#1e293b] rounded-full px-2.5 py-1 font-black text-xs text-[#1e293b] shadow-[2px_2px_0_#1e293b] inline-flex items-center gap-1 whitespace-nowrap">' + platIcon('flame') + ' 連續 ' + (st.streak || 0) + ' 天</span>';
    h += '</div>';
    h += '<div class="flex items-center justify-between gap-2 border-[3px] border-[#1e293b] rounded-xl p-1.5 bg-white mb-3">';
    h += '<button type="button" data-ph="prev" ' + (st.canPrev ? '' : 'disabled ') + 'class="stitch-opt-btn w-9 h-9 flex items-center justify-center text-sm disabled:opacity-30">◀</button>';
    h += '<button type="button" data-ph="cal" class="flex-1 py-1.5 px-2 font-black text-sm md:text-base text-[#1e293b] inline-flex items-center justify-center gap-2 bg-transparent border-none cursor-pointer" style="font-family:var(--plat-font-mono)">' + platIcon('calendar') + ' ' + pbEsc(st.dailyDate || '') + '</button>';
    h += '<button type="button" data-ph="next" ' + (st.canNext ? '' : 'disabled ') + 'class="stitch-opt-btn w-9 h-9 flex items-center justify-center text-sm disabled:opacity-30">▶</button>';
    h += '</div>';
    h += '<div class="bg-[#f1f5f9] border-2 border-slate-300 rounded-xl px-3 py-2.5 flex items-center justify-between gap-2 mb-4">';
    h += '<span class="home-pill' + (st.dailyDone ? ' home-pill-done' : '') + '">' + (st.dailyDone ? '今日已完成 ✓' : '今日待挑戰') + '</span>';
    if (dailyMeta) h += '<span class="text-xs font-black text-slate-600 text-right">' + pbEsc(dailyMeta) + '</span>';
    h += '</div></div>';
    h += '<button type="button" data-ph="daily" class="stitch-btn-lg w-full py-3 md:py-3.5 text-[#1e293b] text-base md:text-lg flex items-center justify-center gap-2" style="background:' + ac + '">' + platIcon('calendar') + ' ' + (st.dailyDone ? '重玩今日題目' : '挑戰每日一題') + (!st.dailyIsToday && st.dailyDate ? '（' + pbEsc(String(st.dailyDate).slice(5)) + '）' : '') + '</button>';
    h += '</div></div>';
    // Mobile-only bottom Tutorial button (_24/_26/_28/_30)
    h += '<button type="button" data-ph="tutorial" class="md:hidden stitch-btn-lg w-full py-3 bg-white text-[#1e293b] text-base flex items-center justify-center gap-2 mt-4">' + platIcon('help') + ' 玩法教學</button>';
    h += '</div></div>';
    h += '<div class="stitch-footer">Copyright © 2026 葉大帥. All rights reserved. (三磚益智 v' + pbEsc(window.PLAT_VERSION || '') + ')</div>';
    h += '</div>';
    PH.el.innerHTML = h;
  }
  function phClick(e) {
    var opt = e.target && e.target.closest ? e.target.closest('[data-ph-opt]') : null;
    if (opt && PH.el.contains(opt) && !opt.disabled) {
      var parts = String(opt.getAttribute('data-ph-opt')).split(':');
      phAct('solo-opt', { key: parts[0], id: parts.slice(1).join(':') });
      return;
    }
    var t = e.target && e.target.closest ? e.target.closest('[data-ph]') : null;
    if (!t || !PH.el.contains(t) || t.disabled) return;
    var k = t.getAttribute('data-ph');
    if (k === 'dock-chat' && window.PlatDock) window.PlatDock.toggleChat();
    else if (k === 'dock-video' && window.PlatDock) window.PlatDock.toggleVideo();
    else if (k === 'dock-mic' && window.PlatDock) window.PlatDock.toggleMic();
    else if (k === 'dock-speaker' && window.PlatDock) window.PlatDock.toggleSpeaker();
    else phAct(k);
  }
  function phInput(e) {
    var inp = e.target && e.target.closest ? e.target.closest('[data-ph-cust]') : null;
    if (!inp || !PH.el || !PH.el.contains(inp)) return;
    var key = inp.getAttribute('data-ph-cust');
    var val = inp.value;
    phAct('solo-cust', { key: key, value: val });
  }
  var PHREG = {}; // 每款遊戲的 PlatHome 註冊表（el/cfg/state）：PlatHome 是單例、四款共用——後 boot 的遊戲 attach 會 detach 先前遊戲的家並清空；註冊表讓 PLAT_show 切回該款時以存下的 cfg/state 立即重掛，不必等該款自己 re-render
  function phGameKey(el) { var r = el && el.closest ? el.closest('[id$="-root"]') : null; return r ? r.id.replace(/-root$/, '') : null; }
  window.PlatHome = {
    attach: function (el, cfg) {
      if (!el) return;
      var key = phGameKey(el);
      if (key) { var prev = PHREG[key]; PHREG[key] = { el: el, cfg: cfg || {}, state: prev && prev.state ? prev.state : null }; }
      var shown = document.body.getAttribute('data-view');
      var curGame = PH.el ? phGameKey(PH.el) : null;
      if (PH.el && PH.el !== el && shown && curGame === shown && key !== shown) return;
      if (PH.el === el && PH.el.isConnected) return;
      if (PH.el && PH.el !== el) window.PlatHome.detach(PH.el);
      PH.el = el; PH.cfg = cfg || {}; PH.lastJson = null;
      PH.state = key ? PHREG[key].state : null;
      el.setAttribute('data-phome', '1');
      el.removeEventListener('click', phClick);
      el.addEventListener('click', phClick);
      el.removeEventListener('input', phInput);
      el.addEventListener('input', phInput);
      if (!PH.unsub && window.PlatDock) PH.unsub = window.PlatDock.subscribe(function () { phRender(); });
      phRender();
    },
    update: function (state) {
      if (!state || !PH.el || !PH.el.isConnected) return;
      var j = null;
      try { j = JSON.stringify(state); } catch (e) {}
      var k2 = phGameKey(PH.el); if (k2 && PHREG[k2]) PHREG[k2].state = state;
      if (j && j === PH.lastJson && PH.state) { PH.state = state; return; }
      var activeEl = document.activeElement;
      if (PH.el && activeEl && PH.el.contains(activeEl) && activeEl.hasAttribute('data-ph-cust')) {
        PH.lastJson = j; PH.state = state;
        var noteEl = PH.el.querySelector('[data-ph-cust-note]');
        if (noteEl && state.solo && state.solo.custom) noteEl.textContent = state.solo.custom.note || '';
        var ctaEl = PH.el.querySelector('[data-ph="solo"]');
        if (ctaEl && state.solo && state.solo.cta) ctaEl.innerHTML = platIcon('play') + ' ' + pbEsc(state.solo.cta);
        return;
      }
      PH.lastJson = j; PH.state = state;
      phRender();
    },
    _showGame: function (game) {
      var r = PHREG[game]; if (!r || !r.el || !r.el.isConnected) return;
      if (PH.el === r.el) return;
      window.PlatHome.attach(r.el, r.cfg);
    },
    detach: function (el) {
      if (!PH.el || (el && el !== PH.el)) return;
      PH.el.removeEventListener('click', phClick);
      PH.el.removeEventListener('input', phInput);
      PH.el.innerHTML = '';
      PH.el = null; PH.cfg = null; PH.state = null; PH.lastJson = null;
      if (PH.unsub) { PH.unsub(); PH.unsub = null; }
    },
    isAttached: function () { return !!PH.el; },
    _el: function () { return PH.el; },
    _elConnected: function () { return !!(PH.el && PH.el.isConnected); },
    _debug: function () { var reg = {}; Object.keys(PHREG).forEach(function (k) { var r = PHREG[k]; reg[k] = { connected: !!(r.el && r.el.isConnected), htmlLen: r.el ? r.el.innerHTML.length : -1, isCurrent: r.el === PH.el }; }); return { attached: !!PH.el, inDoc: !!(PH.el && PH.el.isConnected), hasState: !!PH.state, htmlLen: PH.el ? PH.el.innerHTML.length : -1, reg: reg }; }
  };

  // ===== PlatTopCard：對局頂欄控制卡（卡框＋第一列＋規則 Collapse＋玩家晶片列＋遊戲槽） =====
  // cfg: { accent, logo, name, rulesHtml, frame(bool:獨立卡框), onAction(name) }
  // state: { leaveLabel, modeChip, dailyChip, specLabel, specClickable, statText, timerText, muted, players:[{key,name,color,isMe,text}], leaveMenu:{mode,canForceEnd} }
  // 骨架在 attach 建一次（槽位節點恆存，update 只重繪 row1/chips 區，遊戲以 createPortal 塞槽）
  var PTC = { el: null, cfg: null, state: null, lastJson: null, rulesOpen: false, slot: null };
  function ptcAct(name) { if (PTC.cfg && PTC.cfg.onAction) { try { PTC.cfg.onAction(name); } catch (e) {} } }
  function ptcSkeleton() {
    if (!PTC.el || !PTC.cfg) return;
    var cfg = PTC.cfg, ac = cfg.accent || '#ffcc00';
    var frameCls = cfg.frame ? ' border-[3px] rounded-xl shadow-[3px_3px_0px_rgba(30,41,59,1)] mb-3' : '';
    PTC.el.innerHTML = '<div class="border-b-[3px] border-slate-800 px-2 md:px-4 py-1.5 flex flex-col relative z-50' + frameCls + '" style="background:' + ac + '" data-ptc-band="1">'
      + '<div data-ptc-region="row1"></div>'
      + '<div class="plat-collapse-y w-full" data-ptc-region="ruleswrap">' + (cfg.rulesRaw ? '<div class="min-h-0 overflow-hidden"><div data-ptc-rulesbody="1" class="mt-1.5 max-h-[26vh] overflow-y-auto"></div></div>' : '<div class="min-h-0 overflow-hidden"><div class="mt-1.5 bg-[#fffaf0] border-[3px] border-slate-800 rounded-xl p-2 md:p-3 text-slate-800 shadow-[4px_4px_0px_rgba(30,41,59,1)]"><h3 class="text-sm md:text-base font-black mb-1 inline-block pb-0.5" style="border-bottom:3px solid ' + ac + '">'+platIcon('book')+' 遊戲規則</h3><div data-ptc-rulesbody="1" class="text-xs md:text-sm leading-relaxed font-bold max-h-[26vh] overflow-y-auto"></div></div></div>') + '</div>'
      + '<div data-ptc-region="chips" class="mt-1" style="display:none"></div>'
      + '<div data-ptc-slot="1"></div></div>';
    PTC.slot = PTC.el.querySelector('[data-ptc-slot]');
    ptcRenderRegions();
  }
  function ptcGameKey() { var r = PTC.el && PTC.el.closest ? PTC.el.closest('[id$="-root"]') : null; return r ? r.id.replace(/-root$/, '') : 'game'; }
  function ptcCountifyHtml(text, keyBase) {
    // 把文字裡的整數段包成 PlatCount 滾輪 span（data-pc＋data-pc-key 跨重渲染續滾；首次/值未變不滾，platCountify 內建）；單位與符號留純文字。計時器不走這裡（每秒滾是噪音，比照各款現行）
    var s = String(text == null ? '' : text), out = '', n = 0, last = 0, m, re = /\d+/g;
    while ((m = re.exec(s))) {
      out += pbEsc(s.slice(last, m.index));
      out += '<span data-pc="' + m[0] + '" data-pc-key="' + pbEsc(keyBase + '-' + n) + '">' + m[0] + '</span>';
      n++; last = m.index + m[0].length;
    }
    out += pbEsc(s.slice(last));
    return out;
  }
  function ptcRenderRegions() {
    if (!PTC.el || !PTC.cfg) return;
    var rb = PTC.el.querySelector('[data-ptc-rulesbody]'); // 規則內容可由 update 動態覆寫（數橋提示欄隨難度變）；cfg.rulesRaw 時遊戲自帶盒/標題
    var rh = (PTC.state && PTC.state.rulesHtml) || PTC.cfg.rulesHtml || '';
    if (rb && rb._rh !== rh) { rb.innerHTML = rh; rb._rh = rh; }
    var st = PTC.state || {}, cfg = PTC.cfg;
    var row1 = PTC.el.querySelector('[data-ptc-region="row1"]');
    if (row1) {
      var hbtn = 'plat-btn-hard plat-btn-hard-2 px-2 py-1 md:px-3 md:py-1.5 bg-white border-2 border-slate-800 rounded-md font-bold text-xs md:text-sm shadow-[2px_2px_0px_rgba(30,41,59,1)] flex items-center gap-1 text-slate-800 shrink-0';
      var h = '<div class="flex items-center justify-between gap-1.5 flex-wrap w-full pb-0.5">';
      h += '<div class="flex items-center gap-1.5 flex-nowrap shrink-0">';
      h += '<button data-ptc="leave" class="' + hbtn + '" title="離開對局">' + platIconify(st.leaveIcon || '🔌') + '<span class="hidden sm:inline ml-1">' + pbEsc(st.leaveLabel || '退出') + '</span></button>';
      h += '<h1 class="font-black tracking-tight uppercase text-base md:text-2xl text-slate-900 flex items-center gap-1 shrink-0">' + platIconify(cfg.logo || '') + '<span class="hidden sm:inline">' + pbEsc(cfg.name || '') + '</span></h1>';
      if (st.dailyChip) h += '<div style="background:' + (cfg.accent || '#ffcc00') + '" class="flex items-center gap-1 text-slate-900 px-1.5 py-0.5 rounded border-2 border-slate-800 font-black shadow-[2px_2px_0px_rgba(30,41,59,1)] text-[10px] md:text-sm whitespace-nowrap shrink-0">'+platIcon('calendar')+' ' + pbEsc(st.dailyChip) + '</div>';
      if (st.modeChip) h += '<span class="bg-[#fffaf0] text-slate-900 px-1.5 py-0.5 rounded border-2 border-slate-800 font-black text-[10px] md:text-sm shadow-[1px_1px_0px_rgba(30,41,59,1)] whitespace-nowrap shrink-0">' + platIconify(st.modeChip) + '</span>';
      if (st.specLabel) {
        var specCls = 'px-1.5 py-0.5 rounded border-2 border-slate-800 font-black text-[10px] md:text-sm shadow-[1px_1px_0px_rgba(30,41,59,1)] whitespace-nowrap shrink-0 bg-white text-slate-800';
        h += st.specClickable ? '<button data-ptc="spec" class="plat-btn-hard plat-btn-hard-1 ' + specCls + '">' + platIconify(st.specLabel) + '</button>' : '<span class="' + specCls + '">' + platIconify(st.specLabel) + '</span>';
      }
      if (st.statText) h += '<span class="font-black text-slate-900 text-sm md:text-base whitespace-nowrap shrink-0">' + ptcCountifyHtml(st.statText, ptcGameKey() + '-stat') + '</span>';
      h += '</div>';
      h += '<div class="flex items-center gap-1.5 flex-nowrap shrink-0">';
      h += '<div class="flex items-center gap-1 bg-[#1e293b] text-white px-1.5 py-0.5 rounded font-mono font-bold shadow-[2px_2px_0px_rgba(0,0,0,0.4)] text-[10px] md:text-sm whitespace-nowrap shrink-0">'+platIcon('clock')+' ' + pbEsc(st.timerText || '00:00') + '</div>';
      h += '<button data-ptc="mute" class="' + hbtn + '" title="靜音切換">' + platIcon(st.muted ? 'micOff' : 'speaker') + '</button>';
      h += '<button data-ptc="rules" class="plat-btn-hard plat-btn-hard-1 shrink-0 flex px-1.5 py-0.5 bg-[#1e293b] text-white border-2 border-[#1e293b] rounded font-bold text-[10px] md:text-sm shadow-[1px_1px_0px_rgba(0,0,0,0.3)] items-center gap-1 whitespace-nowrap">' + platIcon(PTC.rulesOpen ? 'chevUp' : 'chevDown') + (PTC.rulesOpen ? ' 縮小面板' : ' 展開規則') + '</button>';
      h += '</div></div>';
      row1.innerHTML = h;
      platCountify(row1); // statText 數字滾輪接線（v1.72.0 追補：美術燈計數器等 statText 數字比照 PlatCount 規格）
    }
    var rw = PTC.el.querySelector('[data-ptc-region="ruleswrap"]');
    if (rw) rw.classList.toggle('open', !!PTC.rulesOpen);
    var chips = PTC.el.querySelector('[data-ptc-region="chips"]');
    if (chips) {
      if (st.players && st.players.length) {
        chips.innerHTML = '<div class="flex items-center gap-1.5 flex-wrap">' + st.players.map(function (p) {
          return '<span class="flex items-center gap-1 bg-[#fffaf0] border-2 border-slate-800 rounded-full pl-1 pr-2 py-0.5 font-black text-[11px] text-slate-700"><span class="w-3 h-3 rounded-full border border-slate-800" style="background:' + pbEsc(p.color || '#ccc') + '"></span><span class="max-w-[5.5rem] truncate">' + pbEsc(p.name) + (p.isMe ? '（你）' : '') + '</span><span>' + ptcCountifyHtml(p.text || '', ptcGameKey() + '-chip-' + (p.key || p.name || '')) + '</span></span>';
        }).join('') + '</div>';
        platCountify(chips); // 玩家晶片 % 滾輪接線（v1.72.0 追補，比照數獨/數橋自有晶片列的 PlatPct）
        chips.style.display = '';
      } else { chips.innerHTML = ''; chips.style.display = 'none'; }
    }
  }
  function ptcOpenLeave() {
    var st = PTC.state || {}, lm = st.leaveMenu || { mode: 'mp' };
    var btns = [];
    if (lm.mode === 'solo') {
      btns.push({ id: 'home', label: '🏠 回主選單' });
    } else {
      if (lm.canForceEnd) btns.push({ id: 'forceend', label: '⏹️ 結束本局（錦標賽）', kind: 'danger' });
      btns.push({ id: 'lobby', label: '🏁 回等待室' });
      btns.push({ id: 'leave', label: '🚪 退出（回大廳）' });
    }
    if (window.PlatLeaveMenu) window.PlatLeaveMenu.show({ title: '要離開對局嗎？', buttons: btns, onAction: function (id) { ptcAct('leave-' + id); } });
  }
  function ptcClick(e) {
    var t = e.target && e.target.closest ? e.target.closest('[data-ptc]') : null;
    if (!t || !PTC.el.contains(t)) return;
    var k = t.getAttribute('data-ptc');
    if (k === 'rules') { PTC.rulesOpen = !PTC.rulesOpen; ptcRenderRegions(); }
    else if (k === 'leave') ptcOpenLeave();
    else ptcAct(k);
  }
  window.PlatTopCard = {
    attach: function (el, cfg) {
      if (!el) return;
      var keepRules = PTC.rulesOpen; // rulesOpen 跨 attach 保留：遊戲以 setRulesOpen 預設開合（單機展開/多人收合），detach 的重置不吞它
      if (PTC.el && PTC.el !== el) window.PlatTopCard.detach(PTC.el);
      PTC.el = el; PTC.cfg = cfg || {}; PTC.lastJson = null; PTC.rulesOpen = keepRules;
      el.setAttribute('data-ptc', '1');
      el.removeEventListener('click', ptcClick);
      el.addEventListener('click', ptcClick);
      ptcSkeleton();
    },
    update: function (state) {
      if (!state) return;
      var j = null;
      try { j = JSON.stringify(state); } catch (e) {}
      if (j && j === PTC.lastJson && PTC.state) { PTC.state = state; return; }
      PTC.lastJson = j; PTC.state = state;
      ptcRenderRegions();
    },
    detach: function (el) {
      if (!PTC.el || (el && el !== PTC.el)) return;
      PTC.el.removeEventListener('click', ptcClick);
      PTC.el.innerHTML = '';
      PTC.el = null; PTC.cfg = null; PTC.state = null; PTC.lastJson = null; PTC.slot = null; PTC.rulesOpen = false;
    },
    getSlot: function () { return PTC.slot; },
    setRulesOpen: function (open) { PTC.rulesOpen = !!open; if (PTC.el) ptcRenderRegions(); },
    isAttached: function () { return !!PTC.el; },
    _el: function () { return PTC.el; },
    _elConnected: function () { return !!(PTC.el && PTC.el.isConnected); },
    _debug: function () { return { attached: !!PTC.el, inDoc: !!(PTC.el && PTC.el.isConnected), hasState: !!PTC.state, hasSlot: !!PTC.slot, rulesOpen: PTC.rulesOpen }; }
  };

  // ===== PlatFrame：對局外框（殼持有；框架修正批 v1.70.0） =====
  // 定版形狀對照數獨/數橋對局框：w-full max-w-[1200px]、紙面、border-4、硬陰影、rounded-xl；
  // 內部兩區：[data-pframe-top]（PlatTopCard 以 frame:false 併入——band 只剩 border-b、不再是獨立浮卡）
  // ＋[data-pframe-body]（遊戲以 portal 放盤面與盤下元件）。cfg: { paper, bodyCls }（框紙色，各款色調：
  // 數獨 #fffaf0／數橋 #f6fdf6／美術燈 #f4f9ff／地雷 #fff7ed；bodyCls 可覆寫內容區 class——地雷的捲動欄＋底部列
  // 需要無 padding 的 flex 欄，v1.71.0）。框高 h-full（對照數獨原框；內容流根容器下自動退化為 auto）。
  // F1 的教訓同樣適用：遊戲端 attach 走無依賴自我修復 effect。
  var PF = { el: null, top: null, body: null };
  window.PlatFrame = {
    attach: function (el, cfg) {
      if (!el) return;
      if (PF.el && PF.el !== el) window.PlatFrame.detach(PF.el);
      PF.el = el;
      el.innerHTML = '<div data-pframe="1" class="plat-game-frame w-full h-full max-w-[1200px] mx-auto rounded-xl border-4 border-slate-800 shadow-[8px_8px_0px_rgba(30,41,59,1)] flex flex-col relative z-10 overflow-visible" style="background:' + ((cfg && cfg.paper) || '#fffaf0') + '">'
        + '<div data-pframe-top="1" class="shrink-0"></div>'
         + '<div data-pframe-body="1" class="plat-game-body ' + ((cfg && cfg.bodyCls) || 'flex-1 min-h-0 flex flex-col w-full px-2 py-2 md:px-4 md:py-3 overflow-visible') + '"></div></div>';
      PF.top = el.querySelector('[data-pframe-top]');
      PF.body = el.querySelector('[data-pframe-body]');
    },
    detach: function (el) {
      if (!PF.el || (el && el !== PF.el)) return;
      PF.el.innerHTML = '';
      PF.el = null; PF.top = null; PF.body = null;
    },
    getTop: function () { return PF.top; },
    getBody: function () { return PF.body; },
    isAttached: function () { return !!PF.el; },
    _el: function () { return PF.el; },
    _elConnected: function () { return !!(PF.el && PF.el.isConnected); },
    _debug: function () { return { attached: !!PF.el, inDoc: !!(PF.el && PF.el.isConnected), hasTop: !!PF.top, hasBody: !!PF.body }; }
  };

  // ---------- 共用等待室 PlatRoom（兩款遊戲的多人等待室由殼渲染同一張卡） ----------
  // 遊戲負責：留掛載點、attach(cfg)、update(state)、把自己的「對局設定」JSX 用
  // ReactDOM.createPortal 塞進 PlatRoom.getSlot() 的設定槽（殼不碰那個節點）。
  // state: { title, code, showRefresh,
  //   players:[{key,name,color,isMe,isHost,online,badge:{text,kind}|null,
  //             toggle:{on,labelOn,labelOff}|null, clickable}],
  //   myReady(bool|null), readyOn, readyOff, mySpectator(bool|null),
  //   start:{label,kind:'primary'|'danger',disabled,note}|null, waitingText }
  // actions: refresh / ready / spectator / start / leave /
  //          player-click(key) / player-toggle(key)
  var PR = { el: null, cfg: null, state: null, lastJson: null, unsub: null, slot: null };
  // F2 狀態字 Roll（v1.56.0）：字串渲染的按鈕標籤換字時包 .plat-lite-in 播滾換（新節點插入即播）；
  // 同字重渲染不加 class、不重播。用 key 區分不同標籤位（ready/start）。
  var prLiteMemo = {};
  function prLiteSpan(key, text, iconify) { // v1.79.0：iconify=true 才把框架 emoji 換 SVG（ready/start/badge/錦標賽狀態）；含暱稱的文案不傳、維持跳脫純文字
    var t = String(text == null ? '' : text);
    var prev = prLiteMemo[key], now = Date.now();
    var changed = prev !== undefined && prev.text !== t;
    if (!prev || prev.text !== t) prLiteMemo[key] = { text: t, at: now };
    // 換字後 400ms 內的重渲染繼續帶滾換 class（名單每秒 waitLeft 推進＋ready 廣播回音都會重渲染；
    // 只在換字當次渲染帶 class，測試與真機都可能被緊接的回音渲染洗掉、滾換被腰斬）。首次掛載不滾。
    var m2 = prLiteMemo[key];
    var rolling = changed || (prev && prev.text === t && (now - m2.at) < 400);
    return '<span' + (rolling ? ' class="plat-lite-in" style="display:inline-block"' : '') + '>' + (iconify ? platIconify(t) : pbEsc(t)) + '</span>';
  }

  function prRegion(name) { return PR.el ? PR.el.querySelector('[data-pr-region="' + name + '"]') : null; }
  function prAct(name, payload) { if (PR.cfg && PR.cfg.onAction) { try { PR.cfg.onAction(name, payload); } catch (e) {} } }
  function prDockHtml(ac) {
    var dock = window.PlatDock;
    if (!dock || !dock.isActive()) return '';
    var ds = dock.getState();
    var dbtn = 'position:relative;display:flex;align-items:center;justify-content:center;padding:6px 10px;border-radius:12px;font-size:17px;line-height:1;background:transparent;border:none;cursor:pointer;color:#ffffff'; // v1.79.0：深色膠囊上 SVG 用白、啟用態底 accent 字 ink
    var h = '<div class="pr-dock flex items-center gap-0.5 md:gap-1 p-1">';
    h += '<button data-pr="dock-chat" title="聊天室" style="' + dbtn + (ds.chatOpen ? ';background:' + ac + ';color:#0f172a' : '') + '">' + platIcon('chat') + (ds.unread > 0 && !ds.chatOpen ? '<span style="position:absolute;top:1px;right:1px;min-width:15px;height:15px;padding:0 3px;border-radius:9999px;background:#ef4444;color:#fff;font-size:9px;font-weight:900;display:flex;align-items:center;justify-content:center;border:1.5px solid #1e293b">' + (ds.unread > 99 ? '99+' : ds.unread) + '</span>' : '') + '</button>';
    h += '<button data-pr="dock-video" title="視訊" style="' + dbtn + (ds.videoOn ? ';background:' + ac + ';color:#0f172a' : '') + '">' + platIcon('video') + '</button>';
    if (ds.videoOn) h += '<button data-pr="dock-mic" title="麥克風" style="' + dbtn + (!ds.micMuted ? ';background:' + ac + ';color:#0f172a' : '') + '">' + platIcon(ds.micMuted ? 'micOff' : 'mic') + '</button>';
    if (ds.videoOn || ds.remoteCount > 0) h += '<button data-pr="dock-speaker" title="喇叭" style="' + dbtn + (ds.speakerOn ? ';background:' + ac + ';color:#0f172a' : '') + '">' + platIcon(ds.speakerOn ? 'speaker' : 'speakerOff') + '</button>';
    return h + '</div>';
  }
  function syncRoomChatDock(inRoom) {
    var cp = $('plat-chat-panel'), home = $('plat-chat');
    if (!cp) return;
    var rm = $('lob-step-room');
    var inVisibleRoom = inRoom && document.body.getAttribute('data-view') === 'lobby' && rm && rm.style.display !== 'none' && !Net.chatClosedInRoom;
    if (inVisibleRoom) {
      var host = PR.el ? PR.el.querySelector('[data-pr-region="chat-host"]') : null;
      if (host) {
        if (cp.parentNode !== host) host.appendChild(cp);
        cp.classList.add('stitch-inline-chat');
        cp.style.display = 'block';
        Net.chatOpen = true;
        return;
      }
    }
    var wasInline = cp.classList.contains('stitch-inline-chat');
    cp.classList.remove('stitch-inline-chat');
    if (home && cp.parentNode !== home) home.appendChild(cp);
    if (wasInline) { Net.chatOpen = false; syncChatVis(); }
    if (!Net.chatOpen) {
      cp.style.display = 'none';
      if (home) home.style.display = 'none';
    }
  }
  function rescueRoomNodes() {
    var step = $('lob-step-room');
    var inv = $('hub-invite');
    if (inv && step && inv.parentNode !== step) step.insertBefore(inv, step.firstChild);
    syncRoomChatDock(false);
  }
  window.__PLAT_RESCUE_ROOM = rescueRoomNodes;
  function prRenderRegions() {
    if (!PR.el || !PR.state) return;
    var st = PR.state, ac = (PR.cfg && PR.cfg.accent) || '#ffcc00';
    var cd = prRegion('code'); if (cd) cd.textContent = st.code || '';
    var rf = prRegion('refresh'); if (rf) rf.style.display = st.showRefresh ? '' : 'none';
    var rc = prRegion('roster-count'); if (rc) rc.textContent = ((st.players || []).length) + ' 人在線';
    // Move single #hub-invite into right-column host slot
    var invHost = prRegion('invite-host'), invNode = $('hub-invite');
    if (invHost && invNode && invNode.parentNode !== invHost) invHost.appendChild(invNode);
    var ro = prRegion('roster');
    if (ro) {
      var h = '';
      (st.players || []).forEach(function (pl) {
        var bg = pl.color === 'rainbow' ? 'linear-gradient(45deg, red, orange, yellow, green, blue, indigo, violet)' : platSafeColor(pl.color);
        h += '<div class="pr-row px-3 py-2 font-black text-slate-800"' + (pl.pending ? ' style="opacity:.55"' : '') + '>';
        h += '<div class="flex items-center gap-2"' + (pl.clickable ? ' data-pr="player-click" data-key="' + pbEsc(pl.key) + '" style="cursor:pointer"' : '') + '>';
        h += '<span class="relative shrink-0"><span class="w-4 h-4 rounded-full inline-block border-2 border-[#1e293b]' + (pl.color === 'rainbow' ? ' plat-rainbow-anim' : '') + '" style="' + (pl.color === 'rainbow' ? '' : 'background:' + bg + ';') + (pl.pending ? 'filter:grayscale(1)' : '') + '"></span>';
        if (pl.online !== undefined && pl.online !== null) h += '<span class="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border border-[#1e293b] ' + (pl.online ? 'bg-emerald-500' : 'bg-slate-400') + '"></span>';
        h += '</span>';
        if (pl.editable && !pl.editing) {
          h += '<button type="button" data-id-edit="' + pbEsc(pl.key) + '" class="truncate bg-transparent border-none cursor-pointer font-black text-[#1e293b] text-left p-0 text-sm" title="點名字改暱稱/代表色">' + pbEsc(pl.name || '玩家') + (pl.isMe ? '（你）' : '') + (pl.isHost ? ' · 房主' : '') + ' <span class="text-slate-500" style="font-size:11px">' + platIcon('pen') + '</span></button>';
        } else {
          h += '<span class="truncate text-sm">' + pbEsc(pl.name || '玩家') + (pl.isMe ? '（你）' : '') + (pl.isHost ? ' · 房主' : '') + (pl.pending ? '<span class="text-slate-400">（未到）</span>' : '') + '</span>';
        }
        h += '<span class="ml-auto flex gap-1 shrink-0 items-center">';
        if (pl.toggle) {
          var tg = pl.toggle;
          h += '<button type="button" data-pr="player-toggle" data-key="' + pbEsc(pl.key) + '" class="flex items-center gap-1 cursor-pointer select-none bg-transparent border-none">';
          h += '<span class="font-black text-[10px] ' + (tg.on ? 'text-slate-700' : 'text-slate-400') + '">' + pbEsc(tg.on ? tg.labelOn : tg.labelOff) + '</span>';
          h += '<span class="w-10 h-5 rounded-full border-2 border-[#1e293b] relative inline-block ' + (tg.on ? 'bg-emerald-400' : 'bg-slate-300') + '"><span class="w-3.5 h-3.5 bg-white rounded-full border-2 border-[#1e293b] absolute top-[1px]" style="left:' + (tg.on ? '18px' : '1px') + '"></span></span>';
          h += '</button>';
        }
        if (pl.badge) {
          var bk = pl.badge.kind === 'ready' ? 'bg-[#4ade80] border-[#1e293b] text-[#1e293b]' : pl.badge.kind === 'spec' ? 'bg-[#60a5fa] border-[#1e293b] text-[#1e293b]' : 'bg-slate-200 border-slate-400 text-slate-600';
          h += '<span class="text-[11px] border-2 px-2 py-0.5 rounded-md font-black whitespace-nowrap ' + bk + '">' + prLiteSpan('badge-' + pl.key, pl.badge.text, true) + '</span>';
        }
        h += '</span></div>';
        if (pl.editing) {
          h += '<div class="mt-2 flex flex-col gap-2">';
          h += '<input id="hub-id-name" type="text" maxlength="12" value="' + esc(pl.editName || '') + '" class="w-full border-2 border-[#1e293b] rounded-lg px-2 py-1 font-black text-sm text-[#1e293b] outline-none bg-white">';
          h += '<div class="flex items-center gap-2">';
          h += '<span class="w-7 h-7 rounded-full border-2 border-[#1e293b] shrink-0' + (pl.editColor === 'rainbow' ? ' plat-rainbow-anim' : '') + '"' + (pl.editColor === 'rainbow' ? '' : ' style="background:' + (pl.editColor || '#ccc') + '"') + '></span>';
          h += '<button type="button" data-id-wheel="1" class="flex-1 py-1 bg-[#60a5fa] border-2 border-[#1e293b] rounded-lg font-black text-xs text-[#1e293b] shadow-[1px_1px_0_#1e293b] cursor-pointer">' + platIconify('🎡 摩天輪選色') + '</button>';
          h += '</div>';
          h += '<div class="flex gap-2"><button type="button" data-id-save="' + pbEsc(pl.key) + '" class="flex-1 py-1 bg-[#4ade80] border-2 border-[#1e293b] rounded-lg font-black text-xs text-[#1e293b] cursor-pointer">✓ 儲存</button><button type="button" data-id-cancel="1" class="flex-1 py-1 bg-white border-2 border-slate-300 rounded-lg font-black text-xs text-slate-600 cursor-pointer">取消</button></div>';
          h += '</div>';
        }
        h += '</div>';
      });
      ro.innerHTML = h;
    }
    var ct = prRegion('controls');
    if (ct) {
      var leftBtns = '';
      if (st.mySpectator !== null && st.mySpectator !== undefined) {
        leftBtns += '<button type="button" data-pr="spectator" class="stitch-pill-btn px-4 py-2.5 text-sm whitespace-nowrap ' + (st.mySpectator ? 'text-[#1e293b]' : 'bg-white text-slate-700') + '"' + (st.mySpectator ? ' style="background:#60a5fa"' : '') + '>' + platIconify(st.mySpectator ? '👁️ 取消觀戰' : '👁️ 切換觀戰') + '</button>';
      }
      var statusNote = (st.start && st.start.note) ? st.start.note : (st.waitingText || '');
      var rightBtn = '';
      if (st.myReady !== null && st.myReady !== undefined) {
        rightBtn += '<button type="button" data-pr="ready"' + (st.myReady ? '' : ' data-pr-bob="1"') + ' class="stitch-btn-lg px-6 py-2.5 text-sm md:text-base whitespace-nowrap" style="background:' + (st.myReady ? '#4ade80' : '#ffffff') + ';color:#1e293b">' + prLiteSpan('ready', st.myReady ? (st.readyOn || '✅ 已準備') : (st.readyOff || '✋ 準備好了'), true) + '</button>';
      }
      if (st.start) {
        var sk = st.start.kind === 'danger' ? 'background:#f87171;color:#1e293b' : 'background:' + ac + ';color:#1e293b';
        rightBtn += '<button type="button" data-pr="start"' + (st.start.disabled ? ' disabled' : '') + ' class="stitch-btn-lg px-7 py-2.5 text-sm md:text-base whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed" style="' + sk + '">' + prLiteSpan('start', st.start.label || '開始', true) + '</button>';
      }
      ct.innerHTML = '<div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">'
        + '<div class="flex items-center gap-2.5 flex-wrap">' + leftBtns + (statusNote ? '<span class="text-xs font-black text-slate-600">' + pbEsc(statusNote) + '</span>' : '') + '</div>'
        + '<div class="flex items-center gap-2 flex-wrap justify-end">' + rightBtn + '</div></div>';
    }
    var dk = prRegion('dock'); if (dk) dk.innerHTML = prDockHtml(ac);
    if (Net.isHost && !Net.tourn && Net.armed.game && Net.inMatch && Net.armed.game !== Net.inMatch) {
      var sb2 = PR.el.querySelector('[data-pr="start"]');
      if (sb2) { sb2.disabled = false; sb2.innerHTML = platIconify('🚀 帶大家去' + (Net.armed.game === 'hashi' ? '數橋' : (Net.armed.game === 'mines' ? '踩地雷' : (Net.armed.game === 'akari' ? '美術燈' : '數獨')))); }
    }
    renderRoomTabs();
    syncRoomChatDock(hubVisible());
  }
  function prSkeleton() {
    rescueTournNodes();
    rescueRoomNodes();
    PR.el.innerHTML =
      '<div class="stitch-frame h-full p-4 md:p-5 w-full" style="max-width:1080px">' +
        // Header (_5/_6)
        '<div class="shrink-0 flex flex-col md:flex-row md:items-center md:justify-between gap-3 pb-3 border-b-2 border-slate-200">' +
          '<div class="flex items-center gap-2.5 flex-wrap">' +
            '<span class="stitch-icon-box w-9 h-9 stitch-icon-box-dark"><svg class="plat-ic" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg></span>' +
            '<h2 class="font-black text-xl md:text-2xl text-[#1e293b] leading-none">多人連線等待室</h2>' +
            '<div class="stitch-seg" role="tablist" aria-label="賽制切換">' +
              '<button type="button" data-rtab-single="1" class="stitch-seg-btn is-on">單局對戰</button>' +
              '<button type="button" data-rtab="tourn" class="stitch-seg-btn">錦標賽</button>' +
            '</div>' +
          '</div>' +
          '<div class="flex items-center gap-2 flex-wrap">' +
            '<span class="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border-2 border-[#1e293b] rounded-xl shadow-[2px_2px_0_#1e293b] text-xs font-black text-slate-500">房號 <span data-pr-region="code" class="text-sm text-[#1e293b] tracking-widest" style="font-family:var(--plat-font-mono)"></span></span>' +
            '<button type="button" data-pr="copy-invite" class="stitch-pill-btn px-3 py-1.5 text-xs bg-white whitespace-nowrap">複製邀請</button>' +
            '<button type="button" data-pr="refresh" data-pr-region="refresh" class="stitch-pill-btn px-3 py-1.5 text-xs bg-white whitespace-nowrap" style="display:none">' + platIconify('🔄 重整') + '</button>' +
            '<button type="button" data-pr="leave" class="stitch-pill-btn px-3 py-1.5 text-xs bg-white text-red-600 whitespace-nowrap">離開</button>' +
          '</div>' +
        '</div>' +
        // 2-Column Body Grid (_5)
        '<div class="stitch-frame-scroll">' +
        '<div class="grid grid-cols-1 lg:grid-cols-12 gap-4 mt-3 items-start">' +
          // Left Column: Game Tiles + Settings OR Tournament
          '<div class="lg:col-span-7 flex flex-col gap-3">' +
            '<div data-pr-region="game-card" class="bg-white border-[3px] border-[#1e293b] rounded-2xl p-3 shadow-[3px_3px_0_#1e293b]">' +
              '<div data-pr-region="tabs"></div>' +
            '</div>' +
            '<div data-pr-slot="settings"></div>' +
            '<div data-pr-region="tourn" style="display:none"></div>' +
          '</div>' +
          // Right Column: Host Invite + Roster + Voice/Chat
          '<div class="lg:col-span-5 flex flex-col gap-3">' +
            '<div data-pr-region="invite-host"></div>' +
            '<div class="bg-white border-[3px] border-[#1e293b] rounded-2xl p-3 shadow-[3px_3px_0_#1e293b] flex flex-col gap-2.5">' +
              '<div class="flex items-center justify-between gap-2"><h3 class="font-black text-base text-[#1e293b]">玩家名單</h3><span data-pr-region="roster-count" class="text-xs font-black text-slate-500"></span></div>' +
              '<div data-pr-region="roster" class="flex flex-col gap-2 max-h-[240px] overflow-y-auto pr-0.5"></div>' +
              '<div class="pt-2 border-t-2 border-slate-200 flex flex-col gap-2">' +
                '<div class="flex items-center justify-between gap-2 flex-wrap">' +
                  '<span class="text-xs font-black text-slate-600">語音與聊天</span>' +
                  '<div data-pr-region="dock"></div>' +
                '</div>' +
                '<div data-pr-region="chat-host"></div>' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '</div>' +
        // Bottom Action Bar
        '<div data-pr-region="controls" class="shrink-0 mt-3 pt-3 border-t-2 border-slate-200"></div>' +
      '</div>';
    PR.slot = PR.el.querySelector('[data-pr-slot="settings"]');
  }
  function prClick(e) {
    var singleBtn = e.target && e.target.closest ? e.target.closest('[data-rtab-single]') : null;
    if (singleBtn && PR.el.contains(singleBtn)) { if (Net.isHost && !singleBtn.disabled && window.__PLAT_ROOMTAB) window.__PLAT_ROOMTAB('tab', Net.armed.game || 'sudoku'); return; }
    var tb = e.target && e.target.closest ? e.target.closest('[data-rtab]') : null;
    if (tb && PR.el.contains(tb)) { if (Net.isHost && !tb.disabled && window.__PLAT_ROOMTAB) window.__PLAT_ROOMTAB('tab', tb.getAttribute('data-rtab')); return; }
    var t = e.target && e.target.closest ? e.target.closest('[data-pr]') : null;
    if (!t || !PR.el.contains(t)) return;
    var k = t.getAttribute('data-pr');
    if (k === 'copy-invite') { var ic = $('hub-invite-copy'); if (ic) ic.click(); else if (navigator.clipboard && inviteUrl) { try { navigator.clipboard.writeText(inviteUrl()); platToast('已複製邀請連結！'); } catch (err) {} } return; }
    if (k === 'dock-chat' && window.PlatDock) window.PlatDock.toggleChat();
    else if (k === 'dock-video' && window.PlatDock) window.PlatDock.toggleVideo();
    else if (k === 'dock-mic' && window.PlatDock) window.PlatDock.toggleMic();
    else if (k === 'dock-speaker' && window.PlatDock) window.PlatDock.toggleSpeaker();
    else if (k === 'player-click' || k === 'player-toggle') prAct(k, t.getAttribute('data-key'));
    else if (k === 'start' && tryTransportStart()) { /* 已改道：帶大家去選定的遊戲 */ }
    else prAct(k);
  }
  // ===== PlatCount：三款共用數字滾輪（v1.53.0 物理感規格）=====
  // 只滾變動位數、個位先滾（每位 stagger 40ms）、可中斷 retarget（CSS transition 自當前位置續行，不排隊不回跳）、
  // 禁止逐幀 lerp 數字本體；prefers-reduced-motion 直接換字。單位（% 等）由 suffix 獨立承載、不跟滾。
  window.PlatCount = (function () {
    var reduced = false;
    try { reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) {}
    function buildSlots(h) {
      h.el.innerHTML = '';
      h.digits = [];
      var str = String(h.value);
      for (var i = 0; i < str.length; i++) {
        var d = document.createElement('span'); d.className = 'pc-digit'; d.setAttribute('aria-hidden', 'true');
        var strip = document.createElement('span'); strip.className = 'pc-strip';
        for (var n = 0; n <= 9; n++) { var c = document.createElement('span'); c.textContent = String(n); strip.appendChild(c); }
        strip.style.transform = 'translateY(-' + str[i] + 'em)';
        d.appendChild(strip); h.el.appendChild(d); h.digits.push(strip);
      }
      if (h.suffix) { var u = document.createElement('span'); u.className = 'pc-unit'; u.setAttribute('aria-hidden', 'true'); u.textContent = h.suffix; h.el.appendChild(u); }
      h.el.setAttribute('aria-label', String(h.value) + (h.suffix || ''));
    }
    function set(h, v) {
      if (!h) return;
      v = Math.max(0, Math.round(v));
      h.el.setAttribute('aria-label', String(v) + (h.suffix || ''));
      if (reduced) { h.value = v; h.el.textContent = String(v) + (h.suffix || ''); h.digits = null; return; }
      var str = String(v), os = String(h.value);
      if (!h.digits || str.length !== os.length) { h.value = v; buildSlots(h); return; }
      h.value = v;
      for (var i = 0; i < str.length; i++) {
        if (str[i] === os[i]) continue;
        var strip = h.digits[i];
        strip.style.transitionDelay = ((str.length - 1 - i) * 40) + 'ms'; // 個位先滾、往高位依序錯開
        strip.style.transform = 'translateY(-' + str[i] + 'em)';
      }
    }
    return {
      mount: function (el, opts) {
        opts = opts || {};
        var h = { el: el, value: (typeof opts.value === 'number') ? opts.value : 0, suffix: opts.suffix || '', digits: null };
        el.classList.add('plat-count');
        if (reduced) { el.textContent = String(h.value) + h.suffix; return h; }
        buildSlots(h);
        return h;
      },
      set: set,
      _reduced: function () { return reduced; }
    };
  })();
  // PlatLite：小計數的 Roll-lite 換字（新字 spring 彈入、舊字直接讓位）；值沒變不重播
  window.PlatLite = function (el, v) {
    if (!el) return;
    var str = String(v);
    if (el.textContent === str) return;
    el.textContent = str;
    try { el.classList.remove('plat-lite-in'); void el.offsetWidth; el.classList.add('plat-lite-in'); } catch (e) {}
  };
  // platCountify：把容器內 [data-pc] 接上滾輪；data-pc-key 跨重渲染記住前值（standings 表格每局重畫也能續滾）
  var pcPrevByKey = {};
  function platCountify(root) {
    if (!root || !root.querySelectorAll || !window.PlatCount) return;
    var els = root.querySelectorAll('[data-pc]');
    for (var i = 0; i < els.length; i++) {
      var el = els[i], v = parseInt(el.getAttribute('data-pc'), 10) || 0, key = el.getAttribute('data-pc-key') || '';
      var prev = (key && typeof pcPrevByKey[key] === 'number') ? pcPrevByKey[key] : v;
      var h = window.PlatCount.mount(el, { value: prev });
      if (key) pcPrevByKey[key] = v;
      if (prev !== v) (function (hh, vv) { setTimeout(function () { window.PlatCount.set(hh, vv); }, 30); })(h, v);
    }
  }

  // ===== PlatCountdown：兩款共用倒數 overlay（同一套邏輯，不寫兩遍）=====
  window.PlatCountdown = (function () {
    var el = null, numEl = null, cdLast = null, cdArmed = false; // 倒數音（v1.65.5 孤兒裁示復原）：數字變化播 count、GO 播 go；數獨無 GO 畫面 → 曾顯示 1 後 hide 視為倒數完成補 go（中途 hide 不觸發）
    function ensure() {
      if (el) return;
      el = document.createElement('div');
      el.id = 'plat-countdown';
      el.style.cssText = 'position:fixed;inset:0;z-index:300;display:none;align-items:center;justify-content:center;background:rgba(15,23,42,.5)'; // v1.81.0：倒數 overlay 去 backdrop-blur（半透明保留，design_system 禁 glassmorphism）
      numEl = document.createElement('div');
      numEl.style.cssText = 'font-size:11rem;line-height:1;font-weight:900;color:#ef4444;text-shadow:6px 6px 0 #fff,-6px -6px 0 #fff,6px -6px 0 #fff,-6px 6px 0 #fff,10px 10px 0 #1e293b;font-family:inherit;font-variant-numeric:tabular-nums'; // v1.81.0：去柔光 drop-shadow、改硬影
      el.appendChild(numEl);
      document.body.appendChild(el);
    }
    return {
      show: function (v) { ensure(); el.style.display = 'flex'; numEl.textContent = v; numEl.style.animation = ''; numEl.classList.remove('plat-count-roll'); void numEl.offsetWidth; numEl.classList.add('plat-count-roll');
        try {
          if (v === 'GO!') { if (window.PlatAudio) window.PlatAudio.play('go'); cdArmed = false; cdLast = v; }
          else if (typeof v === 'number' || /^\d+$/.test(String(v))) { if (String(v) !== String(cdLast) && window.PlatAudio) window.PlatAudio.play('count'); if (Number(v) === 1) cdArmed = true; cdLast = v; }
        } catch (e) {} }, // v1.53.0：Roll 換位（下滾入＋spring 落定）後接呼吸脈衝；v1.65.5 補倒數音
      hide: function () { if (el) el.style.display = 'none'; if (cdArmed) { cdArmed = false; try { if (window.PlatAudio) window.PlatAudio.play('go'); } catch (e) {} } cdLast = null; },
      _visible: function () { return !!(el && el.style.display === 'flex'); }
    };
  })();

  // ---------- 共用出題等待提示 PlatGenerating（v1.66.0 乙・D2 裁決）：開局生成逾 300ms 未就緒才顯示的小晶片 ----------
  // 落點：畫面頂部中央（倒數/結算在其後、不與底部 Toast 佇列與置中聊天面板打架、不推移版面）；就緒即退場；滿 5 秒出「返回」可乾淨放棄本次開局（onAbort 由呼叫端定義：單機＝取消待套用、房主＝不發 INIT 並全員回房間頁）。
  window.PlatGenerating = (function () {
    var el = null, secEl = null, btnEl = null, cur = null;
    function ensure() {
      if (el) return;
      el = document.createElement('div');
      el.id = 'plat-generating';
      el.style.cssText = 'position:fixed;top:calc(env(safe-area-inset-top,0px) + 58px);left:50%;transform:translateX(-50%);z-index:340;display:none;align-items:center;gap:8px;background:rgba(15,23,42,.92);color:#fff;border:3px solid #1e293b;border-radius:999px;padding:7px 14px;font-weight:900;font-size:.85rem;box-shadow:4px 4px 0 #1e293b;white-space:nowrap'; // v1.81.0：出題晶片硬邊框硬陰影（半透明保留、無 backdrop-blur）
      var dot = document.createElement('span');
      dot.style.cssText = 'width:9px;height:9px;border-radius:99px;background:#fbbf24;display:inline-block;animation:platCountPulse .5s ease-in-out infinite alternate';
      var tx = document.createElement('span'); tx.textContent = '出題中…';
      secEl = document.createElement('span'); secEl.style.cssText = 'font-family:monospace;opacity:.85;min-width:2.2em;text-align:left'; secEl.textContent = '0s';
      btnEl = document.createElement('button');
      btnEl.textContent = '返回';
      btnEl.className = 'plat-btn-hard plat-btn-hard-2'; btnEl.style.cssText = 'display:none;background:#f87171;color:#0f172a;border:2px solid #1e293b;border-radius:999px;padding:2px 12px;font-weight:900;font-size:.8rem;cursor:pointer;box-shadow:2px 2px 0 #1e293b'; // v1.81.0：按壓 120ms
      btnEl.addEventListener('click', function () { var c = cur; end(); if (c && c.onAbort) { try { c.onAbort(); } catch (e) {} } });
      el.appendChild(dot); el.appendChild(tx); el.appendChild(secEl); el.appendChild(btnEl);
      document.body.appendChild(el);
    }
    function show() {
      if (!cur) return;
      ensure();
      el.style.display = 'flex';
      el.style.animation = ''; el.classList.remove('plat-gen-in'); void el.offsetWidth; el.classList.add('plat-gen-in');
      tick();
    }
    function tick() {
      if (!cur || !el || el.style.display === 'none') return; // !el：begin 起 interval(250ms) 搶在 show 的 ensure(300ms) 之前時 el 未建——secEl/btnEl 同為 ensure 產物、el 空即同空，一併覆蓋（2026-11-21 定性）
      var secs = Math.floor((Date.now() - cur.t0) / 1000);
      secEl.textContent = secs + 's';
      if (secs >= 5 && cur.onAbort) btnEl.style.display = 'inline-block';
    }
    function begin(key, onAbort) {
      if (cur && cur.key === key) return;
      end();
      cur = { key: key, onAbort: onAbort || null, t0: Date.now(), showTimer: null, tickTimer: null };
      cur.showTimer = setTimeout(show, 300);
      cur.tickTimer = setInterval(tick, 250);
    }
    function end() {
      if (!cur) { if (el) el.style.display = 'none'; return; }
      if (cur.showTimer) clearTimeout(cur.showTimer);
      if (cur.tickTimer) clearInterval(cur.tickTimer);
      cur = null;
      if (el) { el.style.display = 'none'; btnEl.style.display = 'none'; }
    }
    return {
      begin: begin,
      end: end,
      _visible: function () { return !!(el && el.style.display === 'flex'); },
      _abort: function () { if (btnEl && cur) btnEl.click(); } // 測試/稽核用：等同按下返回
    };
  })();

  // ---------- 共用結算畫面 PlatResults（數獨/數橋大亂鬥共用同一框架；遊戲只餵 spec：條目/判定/按鈕） ----------
  var PR2 = { spec: null, json: '', cdTimer: null };
  function pr2El() {
    var el = document.getElementById('plat-results');
    if (!el) {
      el = document.createElement('div');
      el.id = 'plat-results';
      el.style.cssText = 'position:fixed;inset:0;z-index:850;display:none;align-items:center;justify-content:center;background:rgba(15,23,42,.45);padding:16px'; // v1.81.0：結算 overlay 去 backdrop-blur（半透明保留）
      document.body.appendChild(el);
      el.addEventListener('click', function (e) {
        var cdBtn = e.target && e.target.closest ? e.target.closest('[data-pres-cd]') : null;
        if (cdBtn && !cdBtn.disabled && PR2.spec && PR2.spec.countdown) {
          var cdAct = cdBtn.getAttribute('data-pres-cd');
          if (cdAct === 'now' && PR2.spec.countdown.onNow) { try { PR2.spec.countdown.onNow(); } catch (err) {} }
          else if (cdAct === 'cancel' && PR2.spec.countdown.onCancel) { try { PR2.spec.countdown.onCancel(); } catch (err) {} }
          return;
        }
        var b = e.target && e.target.closest ? e.target.closest('[data-pres]') : null;
        if (b && !b.disabled && PR2.spec && PR2.spec.onAction) { try { PR2.spec.onAction(b.getAttribute('data-pres')); } catch (err) {} }
      });
    }
    return el;
  }
  // 殼元件退場（v1.54.0，E 批）：關閉先 150ms 淡出、動畫完才真正隱藏，治 pop-out；顯示前 platFadeInReset 取消進行中的退場。
  function platFadeOut(el, done) {
    if (!el) { if (done) done(); return; }
    if (el.style.display === 'none' || el.style.display === '') { if (done) done(); return; }
    el.style.transition = 'opacity 150ms var(--plat-ease-travel)';
    el.style.opacity = '0'; el.style.pointerEvents = 'none';
    if (el._fadeT) clearTimeout(el._fadeT);
    el._fadeT = setTimeout(function () { el._fadeT = null; el.style.display = 'none'; el.style.opacity = ''; el.style.transition = ''; el.style.pointerEvents = ''; if (done) done(); }, 160);
  }
  function platFadeInReset(el) {
    if (!el) return;
    if (el._fadeT) { clearTimeout(el._fadeT); el._fadeT = null; }
    el.style.opacity = ''; el.style.transition = ''; el.style.pointerEvents = '';
  }
  // 小框 Popover 通則（v1.55.0，P2）：開＝scale .96→1＋淡入、transform-origin 對齊觸發邊、尺寸第一幀即定版
  //（三處的內容都是開啟前就排好的靜態內容，不在動畫途中改尺寸）；關＝淡出＋微縮回（150ms）完成才 display:none。
  // x=true 給本體帶 translateX(-50%) 置中的元素（plat-speak／聊天面板本體），走合併置中位移的 -x keyframes、不跳位。
  function platPopOpen(el, origin, displayVal, x) {
    if (!el) return;
    if (el._popT) { clearTimeout(el._popT); el._popT = null; }
    el._popDisplay = displayVal || el._popDisplay || 'block';
    el.style.display = el._popDisplay;
    if (origin) el.style.transformOrigin = origin;
    var inCls = x ? 'plat-pop-in-x' : 'plat-pop-in', outCls = x ? 'plat-pop-out-x' : 'plat-pop-out';
    el.classList.remove(outCls); el.classList.remove(inCls); void el.offsetWidth; el.classList.add(inCls);
    if (el._popInT) clearTimeout(el._popInT);
    el._popInT = setTimeout(function () { el._popInT = null; el.classList.remove(inCls); }, 230); // 動畫結束卸下 class，不留 fill 的 transform 影響後續排版
  }
  function platPopClose(el, done, x) {
    if (!el) { if (done) done(); return; }
    if (el.style.display === 'none') { if (done) done(); return; }
    var inCls = x ? 'plat-pop-in-x' : 'plat-pop-in', outCls = x ? 'plat-pop-out-x' : 'plat-pop-out';
    if (el._popInT) { clearTimeout(el._popInT); el._popInT = null; }
    el.classList.remove(inCls); el.classList.add(outCls);
    if (el._popT) clearTimeout(el._popT);
    el._popT = setTimeout(function () { el._popT = null; el.style.display = 'none'; el.classList.remove(outCls); if (done) done(); }, 160);
  }
  function speakShow() { platPopOpen($('plat-speak'), '50% 0', 'flex', true); }
  function speakHide() { platPopClose($('plat-speak'), null, true); }
  function pr2Render() {
    var el = pr2El(); var s = PR2.spec;
    if (!s) { el.style.display = 'none'; el.innerHTML = ''; return; }
    platFadeInReset(el);
    var ac = s.accent || '#ffcc00';
    var medals = ['medalGold', 'medalSilver', 'medalBronze'];
    var h = '<div class="bg-[#fffaf0] rounded-2xl border-4 border-[#1e293b] shadow-[8px_8px_0px_#1e293b] overflow-hidden animate-popUpCenter" style="min-width:300px;max-width:720px;width:100%;max-height:92vh;display:flex;flex-direction:column">';
    // Header band (_17/_18)
    h += '<div class="px-4 md:px-6 py-3 border-b-4 border-[#1e293b] flex items-center justify-between gap-2 flex-wrap" style="background:' + ac + '">';
    h += '<div class="flex items-center gap-2.5"><span class="w-9 h-9 rounded-lg bg-[#1e293b] text-[#ffcc00] border-2 border-[#1e293b] inline-flex items-center justify-center text-lg">' + platIcon('trophyGold') + '</span><h2 class="text-xl md:text-2xl font-black text-[#1e293b] leading-none">' + platIconify(s.title || '本局結算') + '</h2></div>';
    if (s.countdown && s.countdown.nextAt > 0) {
      var cdSec0 = Math.max(0, Math.ceil((s.countdown.nextAt - Date.now()) / 1000));
      h += '<span class="px-3 py-1 bg-white text-[#1e293b] border-2 border-[#1e293b] rounded-lg font-black text-xs shadow-[2px_2px_0_#1e293b]" style="font-family:var(--plat-font-mono)">下一局倒數 <span id="pres-cd-sec">' + cdSec0 + '</span>s</span>';
    }
    h += '</div>';
    // Body
    h += '<div class="p-4 md:p-6 overflow-y-auto flex-1">';
    var hasRight = !!(s.myStats || s.stars != null);
    h += '<div class="' + (hasRight ? 'grid grid-cols-1 md:grid-cols-12 gap-4 items-start' : '') + '">';
    h += '<div class="' + (hasRight ? 'md:col-span-7' : '') + ' flex flex-col gap-2">';
    (s.entries || []).forEach(function (e, i) {
      var medal = medals[i] ? platIcon(medals[i]) : ('#' + (i + 1));
      var rowBg = i === 0 ? ac : '#ffffff';
      var stripe = e.color === 'rainbow' ? '' : 'background:' + platSafeColor(e.color);
      h += '<div class="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left border-[#1e293b]" style="border-width:' + (i === 0 ? '3px' : '2px') + ';border-style:solid;background:' + rowBg + ';box-shadow:2px 2px 0 #1e293b">'
        + '<span class="shrink-0 text-center font-black text-sm w-8 h-8 rounded-lg inline-flex items-center justify-center ' + (i === 0 ? 'bg-[#1e293b] text-[#ffcc00]' : 'bg-[#f1f5f9] text-[#1e293b] border border-[#1e293b]') + '">' + medal + '</span>'
        + '<span class="shrink-0 w-3.5 h-3.5 rounded-full border-2 border-[#1e293b]' + (e.color === 'rainbow' ? ' plat-rainbow-anim' : '') + '" style="' + stripe + '"></span>'
        + '<span class="font-black text-sm md:text-base text-[#1e293b] flex-1 truncate">' + pbEsc(e.name || '玩家') + (e.isMe ? '（你）' : '') + (e.isHost ? ' ' + platIcon('crown') : '') + '</span>'
        + '<span class="px-2 py-0.5 bg-white border-2 border-[#1e293b] rounded-md font-black text-[#1e293b] shrink-0 text-xs" style="font-family:var(--plat-font-mono)">' + pbEsc(e.right || '') + '</span></div>';
    });
    if (s.waitingText) h += '<p class="font-black text-slate-500 animate-pulse my-2 text-center text-sm">' + platIcon('clock') + ' ' + pbEsc(s.waitingText) + '</p>';
    if (s.verdict) { var vLead = platLeadIcon(s.verdict); h += '<p class="text-emerald-700 font-black text-base my-1 text-center">' + (vLead ? platIcon(vLead.icon) + ' ' + pbEsc(vLead.rest) : pbEsc(s.verdict)) + '</p>'; }
    h += '</div>';
    if (hasRight) {
      h += '<div class="md:col-span-5 flex flex-col gap-3">';
      if (s.stars != null) {
        h += '<div class="bg-white border-[3px] border-[#1e293b] rounded-xl p-3 shadow-[3px_3px_0_#1e293b] flex justify-center gap-2">';
        for (var si = 0; si < 3; si++) h += '<span style="font-size:2rem;line-height:1' + (si < s.stars ? ';animation:platStarPop .35s cubic-bezier(.22,1,.36,1) both;animation-delay:' + (200 + si * 320) + 'ms' : ';opacity:.2;filter:grayscale(1)') + '">' + platIcon('starGold') + '</span>';
        h += '</div>';
      }
      if (s.myStats) {
        h += '<div class="bg-white border-[3px] border-[#1e293b] rounded-xl p-3.5 shadow-[3px_3px_0_#1e293b] flex flex-col gap-2 text-left">';
        h += '<div class="font-black text-sm text-[#1e293b]">你的本局表現</div>';
        if (s.myStats.timeText) h += '<div class="rounded-lg border-2 border-[#1e293b] bg-[#f1f5f9] px-3 py-1.5 flex items-center justify-between"><span class="text-xs font-bold text-slate-600">完賽用時</span><span class="font-black text-sm text-[#1e293b]" style="font-family:var(--plat-font-mono)">' + pbEsc(s.myStats.timeText) + '</span></div>';
        h += '<div class="grid grid-cols-2 gap-2">';
        h += '<div class="rounded-lg border-2 border-[#1e293b] bg-[#f1f5f9] p-2.5"><div class="text-[11px] font-bold text-slate-500">錯誤次數</div><div class="font-black text-lg text-[#1e293b]" style="font-family:var(--plat-font-mono)">' + (Number(s.myStats.errors) || 0) + ' 次</div></div>';
        h += '<div class="rounded-lg border-2 border-[#1e293b] bg-[#f1f5f9] p-2.5"><div class="text-[11px] font-bold text-slate-500">道具命中</div><div class="font-black text-lg text-[#1e293b]" style="font-family:var(--plat-font-mono)">' + (Number(s.myStats.itemHits) || 0) + ' 次</div></div>';
        h += '</div></div>';
      }
      h += '</div>';
    }
    h += '</div>';
    if (s.countdown && s.countdown.nextAt > 0 && s.countdown.canControl) {
      h += '<div class="mt-3 flex gap-2 justify-end flex-wrap"><button type="button" data-pres-cd="now" class="stitch-pill-btn px-4 py-2 text-xs text-[#1e293b]" style="background:#4ade80">▶ 立即進入下一局</button><button type="button" data-pres-cd="cancel" class="stitch-pill-btn px-4 py-2 text-xs bg-white text-slate-700">取消倒數</button></div>';
    }
    if (s.note) { var nLead = platLeadIcon(s.note); h += '<p class="text-xs font-bold text-slate-500 mt-3 text-center">' + (nLead ? platIcon(nLead.icon) + ' ' + pbEsc(nLead.rest) : pbEsc(s.note)) + '</p>'; }
    h += '</div>';
    // Footer actions
    if (s.buttons && s.buttons.length) {
      h += '<div class="px-4 md:px-6 py-3 bg-white border-t-4 border-[#1e293b] flex justify-end gap-2 flex-wrap">';
      s.buttons.forEach(function (b) {
        var st = b.kind === 'primary' ? 'background:' + ac + ';color:#1e293b' : (b.kind === 'danger' ? 'background:#f87171;color:#1e293b' : 'background:#ffffff;color:#1e293b');
        h += '<button type="button" data-pres="' + pbEsc(b.id) + '"' + (b.disabled ? ' disabled' : '') + ' class="stitch-btn-lg px-5 py-2.5 text-sm disabled:opacity-40" style="' + st + '">' + platIconify(b.label) + '</button>';
      });
      h += '</div>';
    }
    h += '</div>';
    el.innerHTML = h;
    el.style.display = 'flex';
    if (PR2.cdTimer) { clearInterval(PR2.cdTimer); PR2.cdTimer = null; }
    if (s.countdown && s.countdown.nextAt > 0) {
      PR2.cdTimer = setInterval(function () {
        var cdEl = document.getElementById('pres-cd-sec');
        if (!cdEl || !PR2.spec || !PR2.spec.countdown || !PR2.spec.countdown.nextAt) { clearInterval(PR2.cdTimer); PR2.cdTimer = null; return; }
        cdEl.textContent = String(Math.max(0, Math.ceil((PR2.spec.countdown.nextAt - Date.now()) / 1000)));
      }, 300);
    }
    if (s.stars) { for (var sj = 0; sj < s.stars && sj < 3; sj++) (function (d) { setTimeout(function () { try { if (window.PlatAudio) window.PlatAudio.play('star'); } catch (e) {} }, d); })(200 + sj * 320); }
  }
  window.PlatResults = {
    show: function (spec) {
      var j = '';
      try { j = JSON.stringify(spec, function (k, v) { return (k === 'onAction' || k === 'onNow' || k === 'onCancel') ? undefined : v; }); } catch (e) {}
      if (j && j === PR2.json && PR2.spec) { PR2.spec.onAction = spec.onAction; if (PR2.spec.countdown && spec.countdown) { PR2.spec.countdown.onNow = spec.countdown.onNow; PR2.spec.countdown.onCancel = spec.countdown.onCancel; } return; }
      PR2.json = j; PR2.spec = spec; pr2Render();
    },
    hide: function () { if (PR2.cdTimer) { clearInterval(PR2.cdTimer); PR2.cdTimer = null; } if (!PR2.spec && !PR2.json) return; platFadeOut(pr2El(), function () { PR2.spec = null; PR2.json = ''; pr2Render(); }); },
    _visible: function () { return !!PR2.spec; }
  };

  // ---------- 每日一題月曆（PlatCalendar）：三款遊戲共用同一份實作（v1.16 統一） ----------
  // cfg: { accent:'#ffcc00', records:{ 'YYYY-MM-DD': … }, selected:'YYYY-MM-DD', onPick:function(ds) }
  // 規格（使用者定案）：固定 42 格、完成日以主題色亮起＋✓、今天外框、過去未玩可選、未來反灰停用、月份範圍 [2026-01, 本月]、點可玩日立即回呼 onPick
  var PCAL = { el: null, cfg: null, ym: '', pendingYm: '', navDir: 1, navT: null, inT: null };
  function pcalPad(n) { return (n < 10 ? '0' : '') + n; }
  function pcalToday() { var d = new Date(); return d.getFullYear() + '-' + pcalPad(d.getMonth() + 1) + '-' + pcalPad(d.getDate()); }
  function pcalEl() {
    if (!PCAL.el) {
      var el = document.createElement('div');
      el.id = 'plat-calendar';
      el.className = 'fixed inset-0 flex items-center justify-center bg-black/50 p-4';
      el.style.zIndex = '9990'; el.style.display = 'none';
      el.addEventListener('click', function (e) {
        if (e.target === el) { window.PlatCalendar.hide(); return; }
        var b = e.target && e.target.closest ? e.target.closest('[data-pcal]') : null;
        if (!b || b.disabled) return;
        var act = b.getAttribute('data-pcal');
        if (act === 'close') window.PlatCalendar.hide();
        else if (act === 'prev' || act === 'next') { pcalNav(act); }
        else if (act === 'day') {
          var ds = b.getAttribute('data-ds');
          var cfg = PCAL.cfg;
          window.PlatCalendar.hide();
          if (cfg && cfg.onPick) cfg.onPick(ds);
        }
      });
      document.body.appendChild(el);
      PCAL.el = el;
    }
    return PCAL.el;
  }
  // J1 切月兩段式：舊月淡出（100ms）→以最新 pendingYm 重建→新月入場（150ms）；連點只更新 pendingYm（retarget、以最後一次為準、不排隊）。
  // 淡出期間舊表仍在 DOM（無空白幀）；總時長 100+150=250ms 內。hide 時清計時，show 會重置 ym 不受殘留影響。
  function pcalShift(ym, delta) { var cy = parseInt(ym.slice(0, 4), 10), cm = parseInt(ym.slice(5, 7), 10) - 1 + delta; var d = new Date(cy, cm, 1); return d.getFullYear() + '-' + pcalPad(d.getMonth() + 1); }
  function pcalStripAnim() { var el = PCAL.el; if (!el) return; el.querySelectorAll('.pcal-out-next,.pcal-out-prev,.pcal-in-next,.pcal-in-prev').forEach(function (n) { n.classList.remove('pcal-out-next', 'pcal-out-prev', 'pcal-in-next', 'pcal-in-prev'); }); }
  function pcalNav(act) {
    var dir = act === 'next' ? 1 : -1;
    var target = pcalShift(PCAL.pendingYm || PCAL.ym, dir);
    var todayYM = pcalToday().slice(0, 7);
    if (target < '2026-01') target = '2026-01';
    if (target > todayYM) target = todayYM;
    if (target === PCAL.ym && !PCAL.pendingYm && !PCAL.navT) return; // 已在邊界且無進行中的切換
    PCAL.pendingYm = target; PCAL.navDir = dir;
    if (PCAL.navT) return; // 淡出中：只 retarget，重建時用最新 pendingYm
    if (PCAL.inT) { clearTimeout(PCAL.inT); PCAL.inT = null; }
    pcalStripAnim(); // 入場中被打斷：先清舊動畫 class 再掛淡出
    var el = PCAL.el; if (!el) return;
    var outCls = dir > 0 ? 'pcal-out-next' : 'pcal-out-prev';
    var cells = el.querySelector('.pcal-cells'), title = el.querySelector('.pcal-title');
    if (cells) cells.classList.add(outCls);
    if (title) title.classList.add(outCls);
    PCAL.navT = setTimeout(function () {
      PCAL.navT = null;
      PCAL.ym = PCAL.pendingYm || PCAL.ym; PCAL.pendingYm = '';
      pcalRender();
      var el2 = PCAL.el; if (!el2) return;
      var inCls = PCAL.navDir > 0 ? 'pcal-in-next' : 'pcal-in-prev';
      var c2 = el2.querySelector('.pcal-cells'), t2 = el2.querySelector('.pcal-title');
      if (c2) c2.classList.add(inCls);
      if (t2) t2.classList.add(inCls);
      PCAL.inT = setTimeout(function () { PCAL.inT = null; pcalStripAnim(); }, 170); // 播完清 class，樣式乾淨
    }, 105);
  }
  function pcalRender() {
    var cfg = PCAL.cfg; if (!cfg) return;
    var el = pcalEl();
    var today = pcalToday(), todayYM = today.slice(0, 7);
    var ym = PCAL.ym < '2026-01' ? '2026-01' : (PCAL.ym > todayYM ? todayYM : PCAL.ym);
    PCAL.ym = ym;
    var cy = parseInt(ym.slice(0, 4), 10), cm = parseInt(ym.slice(5, 7), 10) - 1;
    var firstDow = new Date(cy, cm, 1).getDay();
    var daysInMonth = new Date(cy, cm + 1, 0).getDate();
    var rec = cfg.records || {};
    var cells = '';
    var i;
    for (i = 0; i < firstDow; i++) cells += '<div class="h-11"></div>';
    for (var day = 1; day <= daysInMonth; day++) {
      var ds = ym + '-' + pcalPad(day);
      var future = ds > today, done = !!rec[ds], isToday = ds === today, picked = ds === cfg.selected;
      var cls = 'relative h-11 rounded-lg font-black text-sm flex items-center justify-center border-2 ';
      var cellStyle = '';
      if (future) cls += 'bg-slate-100 text-slate-300 border-slate-200 cursor-not-allowed';
      else if (done) { cls += 'plat-btn-hard plat-btn-hard-2 text-[#1e293b] border-[#1e293b] shadow-[2px_2px_0px_#1e293b]'; cellStyle = ' style="background:' + pbEsc(cfg.accent || '#ffcc00') + '"'; }
      else if (isToday) cls += 'bg-white text-[#1e293b] border-[#1e293b] ring-2 ring-inset ring-[#1e293b]';
      else if (picked) cls += 'bg-sky-100 text-[#1e293b] border-[#1e293b]';
      else cls += 'bg-white text-slate-700 border-slate-300';
      cells += '<button type="button" data-pcal="day" data-ds="' + ds + '"' + (future ? ' disabled' : '') + ' class="' + cls + '"' + cellStyle + '>' + day +
        (done ? '<span class="absolute top-0 right-1 text-[9px]">✓</span>' : '') +
        (isToday && !done ? '<span class="absolute bottom-0 right-1 text-[8px] text-slate-500">今天</span>' : '') + '</button>';
    }
    var total = firstDow + daysInMonth;
    for (i = total; i < 42; i++) cells += '<div class="h-11"></div>';
    var navBtn = 'plat-btn-hard plat-btn-hard-2 w-9 h-9 bg-white border-2 border-[#1e293b] rounded-lg font-black text-[#1e293b] shadow-[2px_2px_0px_#1e293b] disabled:opacity-30';
    el.innerHTML =
      '<div class="bg-[#fffaf0] border-4 border-[#1e293b] rounded-2xl shadow-[8px_8px_0px_#1e293b] w-full max-w-sm p-5">' +
        '<div class="flex items-center justify-between mb-3">' +
          '<button type="button" data-pcal="prev" ' + (ym <= '2026-01' ? 'disabled' : '') + ' class="' + navBtn + '">◀</button>' +
          '<div class="pcal-title font-black text-xl text-[#1e293b]">' + platIcon('calendar') + ' ' + prLiteSpan('pcal-title', cy + ' 年 ' + (cm + 1) + ' 月') + '</div>' +
          '<button type="button" data-pcal="next" ' + (ym >= todayYM ? 'disabled' : '') + ' class="' + navBtn + '">▶</button>' +
        '</div>' +
        '<div class="grid grid-cols-7 gap-1 mb-1">' + ['日', '一', '二', '三', '四', '五', '六'].map(function (w) { return '<div class="text-center font-black text-xs text-slate-500 py-1">' + w + '</div>'; }).join('') + '</div>' +
        '<div class="pcal-cells grid grid-cols-7 gap-1">' + cells + '</div>' +
        '<div class="flex items-center justify-between mt-4 pt-3 border-t-2 border-slate-200">' +
          '<span class="text-xs font-bold text-slate-500"><span class="inline-block w-3 h-3 rounded-sm border border-[#1e293b] align-middle mr-1" style="background:' + pbEsc(cfg.accent || '#ffcc00') + '"></span>亮燈＝已完成・灰色＝還沒到</span>' +
          '<button type="button" data-pcal="close" class="plat-btn-hard plat-btn-hard-2 px-4 py-1.5 bg-white border-2 border-[#1e293b] rounded-lg font-black text-sm text-[#1e293b] shadow-[2px_2px_0px_#1e293b]">關閉</button>' +
        '</div>' +
      '</div>';
  }
  window.PlatCalendar = {
    show: function (cfg) { PCAL.cfg = cfg || {}; PCAL.ym = pcalToday().slice(0, 7); pcalRender(); var el = pcalEl(); platFadeInReset(el); el.style.display = 'flex'; },
    hide: function () { if (PCAL.navT) { clearTimeout(PCAL.navT); PCAL.navT = null; } if (PCAL.inT) { clearTimeout(PCAL.inT); PCAL.inT = null; } PCAL.pendingYm = ''; platFadeOut(PCAL.el, function () { PCAL.cfg = null; }); },
    _visible: function () { return !!(PCAL.el && PCAL.el.style.display === 'flex'); }
  };

  // ---------- 五戰小局結算頒獎台（PlatPodium）：前三名上山字台、本局分數動畫加進總分、未得名滾下台 ----------
  var POD = { timer: null, tick: null };
  function podEl() {
    var el = document.getElementById('plat-podium');
    if (!el) {
      el = document.createElement('div'); el.id = 'plat-podium';
      el.style.cssText = 'position:fixed;inset:0;z-index:880;display:none;align-items:center;justify-content:center;background:rgba(15,23,42,.45);padding:16px;'; // v1.81.0：頒獎台 overlay 去 backdrop-blur（半透明保留）
      el.addEventListener('click', function () { podHide(); });
      document.body.appendChild(el);
    }
    return el;
  }
  function podHide() {
    var el = document.getElementById('plat-podium'); if (el) platFadeOut(el);
    if (POD.timer) { clearTimeout(POD.timer); POD.timer = null; }
    if (POD.tick) { clearInterval(POD.tick); POD.tick = null; }
  }
  function podColorOf(t, uid, name) {
    var en = (typeof tournEntrant === 'function') ? tournEntrant(uid) : null;
    if (en && en.color) return en.color;
    return '#94a3b8';
  }
  function podShow(entry, t) {
    if (!entry || !entry.placements || !entry.placements.length) return;
    POD.shownAt = Date.now();
    var el = podEl(); platFadeInReset(el);
    var pls = entry.placements.slice().sort(function (a, b) { return a.rank - b.rank; });
    var totals = t.totals || {}, wins = t.wins || {};
    var rows = pls.map(function (pl) {
      var after = totals[pl.uid] || 0;
      return { uid: pl.uid, name: pl.name, rank: pl.rank, pts: pl.pts, after: after, before: after - pl.pts, wins: wins[pl.uid] || 0, color: podColorOf(t, pl.uid, pl.name), finished: pl.finished, progress: pl.progress };
    });
    var byTotal = rows.slice().sort(function (a, b) { return (b.after - a.after) || (b.wins - a.wins); });
    var top3 = rows.filter(function (r) { return r.rank <= 3; });
    var rest = rows.filter(function (r) { return r.rank > 3; });
    var medal = { 1: 'medalGold', 2: 'medalSilver', 3: 'medalBronze' }; // v1.81.0：獎牌 SVG 金銀銅
    var blockH = { 1: 96, 2: 66, 3: 48 };
    var blockBg = { 1: '#fcd34d', 2: '#e2e8f0', 3: '#fed7aa' };
    var dropDelay = { 1: 14, 2: 8, 3: 3 }; // v1.53.0：以 --plat-stagger(60ms) 的倍數表達（≈0.84/0.48/0.18s，節奏同舊版）
    function chipHtml(r, big) {
      var bg = r.color === 'rainbow' ? '' : r.color;
      return '<div style="display:flex;flex-direction:column;align-items:center;gap:2px;max-width:96px">' +
        (r.rank === 1 ? '<div style="font-size:20px;line-height:1;color:#ca8a04">' + platIcon('crown') + '</div>' : '') +
        '<span' + (r.color === 'rainbow' ? ' class="plat-rainbow-anim"' : '') + ' style="width:' + (big ? 34 : 26) + 'px;height:' + (big ? 34 : 26) + 'px;border-radius:9999px;display:inline-block;border:3px solid #1e293b;background:' + bg + '"></span>' +
        '<span style="font-weight:900;color:#1e293b;font-size:13px;max-width:96px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + pbEsc(r.name) + '</span></div>';
    }
    function colHtml(r) {
      return '<div style="display:flex;flex-direction:column;align-items:center;justify-content:flex-end;animation:podDrop .55s cubic-bezier(.2,1.6,.4,1) calc(var(--plat-stagger) * ' + dropDelay[r.rank] + ') both">' +
        chipHtml(r, r.rank === 1) +
        '<div style="width:88px;height:' + blockH[r.rank] + 'px;background:' + blockBg[r.rank] + ';border:3px solid #1e293b;border-bottom:none;border-radius:10px 10px 0 0;display:flex;align-items:flex-start;justify-content:center;padding-top:6px;font-weight:900;font-size:26px;color:#1e293b;box-shadow:2px 0 0 #1e293b">' + platIcon(medal[r.rank]) + '</div></div>';
    }
    var stageOrder = [];
    var byRank = {}; top3.forEach(function (r) { byRank[r.rank] = r; });
    if (byRank[2]) stageOrder.push(byRank[2]);
    if (byRank[1]) stageOrder.push(byRank[1]);
    if (byRank[3]) stageOrder.push(byRank[3]);
    var leader = byTotal[0];
    var h = '<div style="background:#fffaf0;border:4px solid #1e293b;border-radius:16px;box-shadow:8px 8px 0 #1e293b;padding:0;width:100%;max-width:460px;text-align:center;animation:podIn .3s ease-out both;max-height:92vh;display:flex;flex-direction:column;overflow:hidden">';
    h += '<div style="background:#1e293b;color:#ffffff;border-bottom:4px solid #1e293b;padding:12px 16px;display:flex;align-items:center;justify-content:space-between;gap:10px;text-align:left;flex-shrink:0">';
    h += '<div style="display:flex;align-items:center;gap:10px;min-width:0">';
    h += '<span style="width:38px;height:38px;border-radius:8px;background:#ffcc00;color:#1e293b;border:2px solid #0f172a;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;font-size:20px">' + platIcon('trophyGold') + '</span>';
    h += '<div style="min-width:0"><div style="font-weight:900;font-size:19px;line-height:1.15;color:#ffffff">第 ' + entry.round + ' 局結果</div>';
    h += '<div style="font-weight:800;font-size:12px;color:#cbd5e1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + platIconify(tournGameLabel(entry.game)) + '</div></div></div>';
    if (leader) {
      h += '<span style="background:#ffcc00;color:#1e293b;border:2px solid #0f172a;border-radius:8px;padding:3px 9px;font-weight:900;font-size:12px;white-space:nowrap;flex-shrink:0;max-width:130px;overflow:hidden;text-overflow:ellipsis">領先：' + pbEsc(leader.name) + '</span>';
    }
    h += '</div>';
    h += '<div style="padding:16px 16px 14px;overflow-y:auto;flex:1">';
    h += '<div style="display:flex;align-items:flex-end;justify-content:center;gap:6px;border-bottom:4px solid #1e293b;padding:0 4px">' + stageOrder.map(colHtml).join('') + '</div>';
    if (rest.length) {
      h += '<div style="display:flex;justify-content:center;gap:8px;margin-top:10px;flex-wrap:wrap">' + rest.map(function (r, i) {
        return '<span style="animation:podRoll .9s ease-in ' + (1.15 + i * 0.14) + 's both;display:inline-flex">' + chipHtml(r, false) + '</span>';
      }).join('') + '</div>';
      h += '<div style="font-size:11px;font-weight:900;color:#94a3b8;margin-top:2px">未進前三 · 滾下台啦</div>';
    }
    h += '<div style="margin-top:14px;display:flex;flex-direction:column;gap:6px;text-align:left">';
    byTotal.forEach(function (r, idx) {
      var bg2 = r.color === 'rainbow' ? '' : r.color;
      var rowBg = idx === 0 ? '#fef9c3' : '#ffffff';
      h += '<div style="display:flex;align-items:center;gap:8px;background:' + rowBg + ';border:2px solid #1e293b;border-radius:10px;box-shadow:2px 2px 0 #1e293b;padding:6px 10px;font-weight:900;color:#1e293b;font-size:14px">' +
        '<span' + (r.color === 'rainbow' ? ' class="plat-rainbow-anim"' : '') + ' style="width:14px;height:14px;border-radius:9999px;display:inline-block;border:2px solid #1e293b;background:' + bg2 + ';flex-shrink:0"></span>' +
        '<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + pbEsc(r.name) + (r.wins ? ' <span style="color:#d97706;font-size:12px">' + platIcon('crown') + '×' + r.wins + '</span>' : '') + '</span>' +
        '<span style="margin-left:auto;font-size:12px;color:#64748b">第 ' + r.rank + ' 名</span>' +
        '<span class="pod-plus" style="color:#059669;font-size:13px;opacity:0">+' + r.pts + '</span>' +
        '<span class="pod-score" data-from="' + r.before + '" data-to="' + r.after + '" style="font-family:monospace;font-variant-numeric:tabular-nums;font-size:17px;min-width:34px;text-align:right">' + r.before + '</span></div>';
    });
    h += '</div></div>';
    h += '<div style="background:#f1f5f9;border-top:3px solid #1e293b;padding:9px 16px;font-size:12px;font-weight:900;color:#475569;text-align:center;flex-shrink:0">點任意處跳過</div>';
    h += '</div>';
    el.innerHTML = h;
    el.style.display = 'flex';
    // 分數動畫：+N 浮現 + 總分 0.5s 後開始滾動累加（1.15 秒）
    var plus = el.querySelectorAll('.pod-plus');
    setTimeout(function () { plus.forEach(function (s) { s.style.animation = 'podPlus 1.2s ease-out both'; }); }, 450);
    // v1.53.0：分數改走 PlatCount 位數滾輪（只滾變動位數、個位先滾），取代舊逐幀 lerp；+N 浮現後 0.5s 起滾
    var scores = el.querySelectorAll('.pod-score');
    if (POD.tick) { clearInterval(POD.tick); POD.tick = null; }
    if (POD._pcT) clearTimeout(POD._pcT);
    POD._pcT = setTimeout(function () {
      scores.forEach(function (sp2) {
        var f = parseInt(sp2.getAttribute('data-from'), 10) || 0, to = parseInt(sp2.getAttribute('data-to'), 10) || 0;
        var hh = window.PlatCount.mount(sp2, { value: f });
        window.PlatCount.set(hh, to);
      });
    }, 500);
    if (POD.timer) clearTimeout(POD.timer);
    POD.timer = setTimeout(podHide, 5600);
  }
  window.PlatPodium = { show: podShow, hide: podHide, _visible: function () { var el = document.getElementById('plat-podium'); return !!el && el.style.display === 'flex'; } };

  window.PlatRoom = {
    attach: function (el, cfg) {
      if (!el) return;
      if (PR.el && PR.el !== el) window.PlatRoom.detach(PR.el);
      PR.el = el; PR.cfg = cfg || {}; PR.lastJson = null;
      el.removeEventListener('click', prClick);
      el.addEventListener('click', prClick);
      prSkeleton();
      if (!PR.unsub && window.PlatDock) PR.unsub = window.PlatDock.subscribe(function () { var dk = prRegion('dock'); if (dk && PR.state) dk.innerHTML = prDockHtml((PR.cfg && PR.cfg.accent) || '#ffcc00'); });
      prRenderRegions();
      renderRoomTabs();
    },
    update: function (state) {
      if (!state) return;
      var j = null;
      try { j = JSON.stringify(state); } catch (e) {}
      if (j && j === PR.lastJson && PR.state) { PR.state = state; return; }
      PR.lastJson = j; PR.state = state;
      prRenderRegions();
    },
    detach: function (el) {
      if (!PR.el || (el && el !== PR.el)) return;
      rescueTournNodes();
      rescueRoomNodes();
      PR.el.removeEventListener('click', prClick);
      PR.el.innerHTML = '';
      PR.el = null; PR.cfg = null; PR.state = null; PR.lastJson = null; PR.slot = null;
      if (PR.unsub) { PR.unsub(); PR.unsub = null; }
    },
    getSlot: function () { return PR.slot; },
    isAttached: function () { return !!PR.el; },
    _elConnected: function () { return !!(PR.el && PR.el.isConnected); }
  };

  function nameOf(pid) {
    var p = Net.roster.find(function (x) { return x.pid === pid; });
    return p ? (p.name || '玩家') : '玩家';
  }
  function renderVideos() {
    var wrap = $('plat-videos'); if (!wrap) return;
    var hasRemote = Object.keys(Net.remoteStreams).length > 0;
    if (!Net.videoOn && !hasRemote) { wrap.style.display = 'none'; wrap.innerHTML = ''; updateDock(); return; }
    wrap.style.display = 'block'; wrap.innerHTML = '';
    var vidIdx = 0;
    if (Net.videoOn && Net.localStream) {
      wrap.appendChild(makeCircle('你', Net.localStream, true, Net.me.color, 'self', vidIdx++, Net.micMuted ? 'micOff' : 'mic')); // v1.79.0：麥克風狀態 SVG，名牌文字純文字
    }
    Object.keys(Net.remoteStreams).forEach(function (pid) {
      wrap.appendChild(makeCircle(nameOf(pid), Net.remoteStreams[pid], false, null, pid, vidIdx++, Net.remoteMic[pid] === false ? 'mic' : null));
    });
    updateDock();
  }
  // 視訊頭像位置：每位玩家在本機自己拖曳決定（不與其他玩家同步），存在 localStorage
  var vidPosCache = null;
  function vidPosMap() {
    if (vidPosCache) return vidPosCache;
    vidPosCache = window.PlatSave.read('plat_vpos', { fallback: {} });
    return vidPosCache;
  }
  function applyVidPos(d, key, idx) {
    var p = vidPosMap()[key];
    var W = window.innerWidth || 360, H = window.innerHeight || 640;
    if (p && typeof p.fx === 'number' && typeof p.fy === 'number') {
      d.style.left = Math.max(0, Math.min(Math.max(1, W - 60), p.fx * Math.max(1, W - 60))) + 'px';
      d.style.top = Math.max(0, Math.min(Math.max(1, H - 84), p.fy * Math.max(1, H - 84))) + 'px';
    } else {
      d.style.right = (8 + idx * 68) + 'px';
      d.style.bottom = 'calc(96px + env(safe-area-inset-bottom, 0px))';
    }
    attachVidDrag(d, key);
  }
  function attachVidDrag(d, key) {
    d.addEventListener('pointerdown', function (e) {
      var r = d.getBoundingClientRect();
      var sx = e.clientX, sy = e.clientY, ox = r.left, oy = r.top, moved = false;
      try { d.setPointerCapture(e.pointerId); } catch (err) {}
      d.style.right = ''; d.style.bottom = ''; d.style.left = ox + 'px'; d.style.top = oy + 'px';
      function mv(ev) {
        var dx = ev.clientX - sx, dy = ev.clientY - sy;
        if (Math.abs(dx) + Math.abs(dy) > 3) moved = true;
        var W = window.innerWidth || 360, H = window.innerHeight || 640;
        d.style.left = Math.max(0, Math.min(Math.max(1, W - 60), ox + dx)) + 'px';
        d.style.top = Math.max(0, Math.min(Math.max(1, H - 84), oy + dy)) + 'px';
      }
      function up() {
        d.removeEventListener('pointermove', mv);
        d.removeEventListener('pointerup', up);
        d.removeEventListener('pointercancel', up);
        if (moved) {
          var W = window.innerWidth || 360, H = window.innerHeight || 640;
          var m = vidPosMap();
          m[key] = { fx: (parseFloat(d.style.left) || 0) / Math.max(1, W - 60), fy: (parseFloat(d.style.top) || 0) / Math.max(1, H - 84) };
          window.PlatSave.write('plat_vpos', m);
        }
      }
      d.addEventListener('pointermove', mv);
      d.addEventListener('pointerup', up);
      d.addEventListener('pointercancel', up);
      e.preventDefault();
    });
  }
  function makeCircle(label, stream, mirror, color, key, idx, icon) { // v1.79.0：icon 為框架 SVG 名，label（暱稱）永遠文字節點
    var d = document.createElement('div'); d.className = 'plat-vid';
    var c = document.createElement('div'); c.className = 'circ';
    if (stream) {
      var v = document.createElement('video');
      v.autoplay = true; v.playsInline = true; v.srcObject = stream;
      if (mirror) { v.muted = true; v.style.transform = 'scaleX(-1)'; }
      else { v.className = 'plat-remote-video'; v.muted = !Net.speakerOn; }
      c.appendChild(v);
    } else {
      c.textContent = (label || '？').slice(0, 1);
      if (color) c.style.background = (color === 'rainbow') ? '#a855f7' : color;
    }
    var nm = document.createElement('div'); nm.className = 'nm'; nm.appendChild(document.createTextNode(label || '玩家'));
    if (icon) { var mic = document.createElement('span'); mic.innerHTML = ' ' + platIcon(icon); nm.appendChild(mic); }
    d.appendChild(c); d.appendChild(nm);
    applyVidPos(d, key || label, idx || 0);
    return d;
  }
  function broadcastMic() {
    platDistribute({ kind: 'mic', pid: Net.myPid, name: Net.me.name, muted: Net.micMuted }, Net.myPid);
  }
  function onRemoteMic(d) {
    if (d.muted) {
      Net.speakPrompted[d.pid] = false;
      if (Net.speakPid === d.pid) { speakHide(); Net.speakPid = null; }
    } else if (!Net.speakerOn && !Net.speakPrompted[d.pid]) {
      Net.speakPrompted[d.pid] = true; Net.speakPid = d.pid;
      $('plat-speak-name').textContent = d.name || nameOf(d.pid);
      speakShow();
    }
  }
  function wireCall(call, pid) {
    Net.calls[pid] = call;
    call.on('stream', function (rs) { Net.remoteStreams[pid] = rs; renderVideos(); });
    call.on('close', function () { delete Net.remoteStreams[pid]; delete Net.calls[pid]; renderVideos(); });
    call.on('error', function () {});
  }
  function handleCall(call) {
    // 來電白名單（B-05）：只接名單內成員的視訊來電——Peer ID 格式可預測，不擋的話知道 ID 的人可直接呼叫建立媒體連線
    var okCall = false; Net.roster.forEach(function (p) { if (p.pid === call.peer) okCall = true; });
    if (!okCall) { try { call.close(); } catch (e) {} status('📵 已拒絕名單外來電：' + call.peer); return; }
    try { call.answer(Net.localStream || undefined); } catch (e) { try { call.answer(); } catch (e2) {} }
    wireCall(call, call.peer);
  }
  function callPeer(pid) {
    if (!Net.peer || !Net.localStream) return;
    try { var call = Net.peer.call(pid, Net.localStream); wireCall(call, pid); } catch (e) {}
  }
  function closeCallOf(pid) {
    if (Net.calls[pid]) { try { Net.calls[pid].close(); } catch (e) {} delete Net.calls[pid]; }
    if (Net.remoteStreams[pid]) { delete Net.remoteStreams[pid]; renderVideos(); }
  }
  function toggleVideo() {
    if (Net.videoOn) { stopVideo(); broadcastMic(); return; }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      sysChat('⚠️ 此環境不支援視訊（需要相機權限），請用瀏覽器開啟線上版');
      if ($('view-lobby').classList.contains('active')) lobbyMsg('⚠️ 此環境不支援視訊，請用瀏覽器開啟線上版');
      return;
    }
    navigator.mediaDevices.getUserMedia({ video: true, audio: true }).then(function (stream) {
      Net.localStream = stream; Net.videoOn = true; Net.micMuted = true; Net.speakerOn = false;
      var at = stream.getAudioTracks()[0]; if (at) at.enabled = false; // 麥克風預設關閉
      document.querySelectorAll('.plat-remote-video').forEach(function (v) { v.muted = true; });
      renderVideos();
      Net.roster.forEach(function (p) { if (p.pid !== Net.myPid) callPeer(p.pid); });
      broadcastMic();
    }).catch(function (e) {
      var msg = (e && e.name === 'NotAllowedError') ? '⚠️ 相機/麥克風權限被拒絕' : '⚠️ 無法取得相機/麥克風';
      sysChat(msg); lobbyMsg(msg);
    });
  }
  function stopVideo() {
    if (Net.localStream) { try { Net.localStream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {} }
    Net.localStream = null; Net.videoOn = false; Net.micMuted = true;
    for (var pid in Net.calls) { try { Net.calls[pid].close(); } catch (e) {} }
    Net.calls = {}; Net.remoteStreams = {};
    renderVideos();
  }
  function toggleMic() {
    if (!Net.localStream) return;
    var at = Net.localStream.getAudioTracks()[0]; if (!at) return;
    at.enabled = !at.enabled; Net.micMuted = !at.enabled;
    updateDock(); renderVideos(); broadcastMic();
  }
  function toggleSpeaker() {
    Net.speakerOn = !Net.speakerOn;
    document.querySelectorAll('.plat-remote-video').forEach(function (el) { try { el.muted = !Net.speakerOn; } catch (e) {} });
    if (Net.speakerOn) { speakHide(); Net.speakPid = null; }
    updateDock();
  }

  // ---------- Peer shim ----------
  function VirtualConn(realConn, vp, peerLabel) {
    this._real = realConn; this._vp = vp; this.peer = peerLabel;
    this._cbs = {}; this._closed = false; this.uid = undefined; this._dq = [];
    this.connectionId = realConn.connectionId || ('vc-' + realConn.peer);
  }
  Object.defineProperty(VirtualConn.prototype, 'open', { get: function () { return !this._closed && !(this._vp && this._vp._destroyed) && !!this._real.open; } });
  VirtualConn.prototype.on = function (ev, cb) {
    (this._cbs[ev] = this._cbs[ev] || []).push(cb);
    if (ev === 'open') {
      var s = this;
      if (this.open) { setTimeout(function () { if (!s._closed) cb(); }, 0); }
      else if (this._real && this._real.on) {
        // 實體連線還在談判（真機 WebRTC 要 0.5–3 秒、連線在開局當下重建時更久）：註冊當下未 open 不代表永遠不 open，
        // 必須在實體連線真正 open 時補發，否則遊戲層的 open 回呼（數獨來賓靠它送 JOIN）永遠遺失、雙邊卡死（2026-10-31 大亂鬥開局卡死案）
        var fired = false;
        var fire = function () { if (fired || s._closed) return; fired = true; cb(); };
        this._real.on('open', fire);
        setTimeout(function () { if (s.open) fire(); }, 0); // 補註冊與 open 之間的競態
      }
    }
    if (ev === 'data' && this._dq.length) { var q = this._dq; this._dq = []; var s2 = this; setTimeout(function () { q.forEach(function (m) { s2._deliverData(m); }); }, 0); }
    return this;
  };
  VirtualConn.prototype._deliverData = function (d) {
    if (this._closed) return;
    var l = this._cbs['data'];
    if (l && l.length) this._fire('data', d);
    else { this._dq.push(d); if (this._dq.length > 100) this._dq.shift(); }
  };
  VirtualConn.prototype.send = function (d) { if (this._closed || (this._vp && this._vp._destroyed)) return; tournSniff(Net.myPid, d); var out = d; if (this._vp && this._vp.__game && d && typeof d === 'object') out = { __pg: this._vp.__game, __pd: d }; try { this._real.send(out); } catch (e) {} };
  VirtualConn.prototype.close = function () { this._closed = true; }; // 共用連線：不關實體連線
  VirtualConn.prototype._fire = function (ev, arg) {
    var l = this._cbs[ev] || [];
    for (var i = 0; i < l.length; i++) { try { l[i](arg); } catch (e) { console.warn('[plat] game conn handler error (' + ev + ')', e); } } // 不再全靜默：遊戲 handler 丟例外至少留 console 紀錄可查
  };
  function VirtualPeer(id) {
    this.id = id || Net.myPid;
    this.__game = window.__PLAT_CREATING_GAME || Net.inMatch || null; // 這個 peer 屬於哪款遊戲（寄件戳記用）
    this._cbs = {}; this._wrappers = {}; this._delivered = {};
    this._destroyed = false; this.disconnected = false; this.connections = {};
    Net.gamePeer = this;
    var self = this;
    setTimeout(function () {
      if (self._destroyed) return;
      self._fire('open', self.id);
      self._deliverAll();
    }, 0);
  }
  VirtualPeer.prototype.on = function (ev, cb) {
    (this._cbs[ev] = this._cbs[ev] || []).push(cb);
    if (ev === 'connection') { var s = this; setTimeout(function () { s._deliverAll(); }, 0); }
    return this;
  };
  VirtualPeer.prototype._fire = function (ev, arg) {
    var l = this._cbs[ev] || [];
    for (var i = 0; i < l.length; i++) { try { l[i](arg); } catch (e) { console.warn('[plat] game peer handler error (' + ev + ')', e); } }
  };
  VirtualPeer.prototype.wrapperFor = function (realConn, peerLabel) {
    var key = realConn.peer;
    var w = this._wrappers[key];
    if (!w) { w = this._wrappers[key] = new VirtualConn(realConn, this, peerLabel || realConn.peer); }
    else if (w._real !== realConn) { w._real = realConn; w._closed = false; } // 同 pid 重連換了新實體連線：重新綁定，否則遊戲層 send 會一直送進已死的舊連線（收得到、送不出）
    return w;
  };
  VirtualPeer.prototype._deliverAll = function () {
    if (this._destroyed) return;
    for (var pid in Net.conns) this._deliver(Net.conns[pid]);
    if (Net._dq) for (var pid2 in Net._dq) {
      var rc = Net.conns[pid2], qq = Net._dq[pid2];
      if (rc && qq && qq.length) { var w = this.wrapperFor(rc); Net._dq[pid2] = []; var vp2 = this; qq.forEach(function (m) { if (m && typeof m === 'object' && m.__pg) { if (vp2.__game && m.__pg !== vp2.__game) return; m = m.__pd; } w._deliverData(m); }); }
    }
  };
  VirtualPeer.prototype._deliver = function (realConn) {
    if (this._destroyed) return;
    var cbs = this._cbs['connection'] || [];
    if (!cbs.length) return;
    var key = realConn.peer;
    if (this._delivered[key]) return;
    this._delivered[key] = true;
    var w = this.wrapperFor(realConn, realConn.peer);
    cbs.forEach(function (cb) { try { cb(w); } catch (e) {} });
  };
  VirtualPeer.prototype._notifyClose = function (realConn) {
    var w = this._wrappers[realConn.peer];
    if (w && !w._closed) { w._closed = true; w._fire('close'); }
  };
  VirtualPeer.prototype.connect = function (remoteId) {
    var real = null, pid;
    for (pid in Net.conns) { real = Net.conns[pid]; break; }
    if (!real && Net.peer && Net.hostPid) {
      real = Net.peer.connect(Net.hostPid);
      Net.conns[Net.hostPid] = real; wireConn(real);
    }
    return this.wrapperFor(real, remoteId);
  };
  VirtualPeer.prototype.call = function () { // 平台模式視訊由殼接管
    return { on: function () {}, close: function () {}, answer: function () {} };
  };
  VirtualPeer.prototype.destroy = function () {
    this._destroyed = true;
    if (Net.gamePeer === this) Net.gamePeer = null;
    this._fire('close');
  };
  VirtualPeer.prototype.disconnect = function () {};
  VirtualPeer.prototype.reconnect = function () {};

  function PlatPeer(id) {
    if (Net.active) return new VirtualPeer(id);
    return new RealPeer(id);
  }
  window.Peer = PlatPeer;


  // ===== 改版第 1 批：首頁每日狀態（殼唯讀四款每日紀錄；形狀不符/讀不到一律中性顯示，絕不刪存檔、絕不造假）=====
  function homeDailyRead(key) {
    try {
      var raw = storeGet(key); if (!raw) return null;
      var p = JSON.parse(raw);
      if (p && typeof p === 'object' && p.__psv === 1 && 'data' in p) p = p.data; // PlatSave envelope 解包
      return (p && typeof p === 'object' && !Array.isArray(p)) ? p : null;
    } catch (e) { return null; }
  }
  function homeDateStr(d) { var m = d.getMonth() + 1, day = d.getDate(); return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (day < 10 ? '0' : '') + day; }
  function homeFmtSecs(sec) { sec = Math.round(sec); var m = Math.floor(sec / 60), s2 = sec % 60; return (m < 10 ? '0' : '') + m + ':' + (s2 < 10 ? '0' : '') + s2; }
  function renderHomeDaily() {
    try {
      var today = homeDateStr(new Date());
      var yest = homeDateStr(new Date(Date.now() - 86400000));
      // 四款紀錄形狀（2026-12-18 查原始碼定案）：數獨/地雷/美術燈 <game>_daily_records={日期:秒數}；
      // 數橋 hashi_daily_map={v:1,days:{日期:{time:秒數}}}。連勝：數獨/數橋 {count,lastDate}、地雷/美術燈 {count,last}。
      var defs = [
        { g: 'sudoku', rec: homeDailyRead('sudoku_daily_records'), streak: homeDailyRead('sudoku_daily_streak'), lastKey: 'lastDate' },
        { g: 'hashi', rec: (function () { var m = homeDailyRead('hashi_daily_map'); var out = {}; if (m && m.days && typeof m.days === 'object') { for (var k in m.days) { if (m.days[k] && typeof m.days[k].time === 'number') out[k] = m.days[k].time; } } return out; })(), streak: homeDailyRead('hashi_daily_streak'), lastKey: 'lastDate' },
        { g: 'mines', rec: homeDailyRead('mines_daily_records'), streak: homeDailyRead('mines_daily_streak'), lastKey: 'last' },
        { g: 'akari', rec: homeDailyRead('akari_daily_records'), streak: homeDailyRead('akari_daily_streak'), lastKey: 'last' }
      ];
      var doneCount = 0, bestStreak = 0;
      defs.forEach(function (d) {
        var rec = d.rec || {};
        var todaySec = (typeof rec[today] === 'number' && isFinite(rec[today]) && rec[today] > 0) ? rec[today] : null;
        var best = null;
        for (var k in rec) { var v = rec[k]; if (typeof v === 'number' && isFinite(v) && v > 0 && (best === null || v < best)) best = v; }
        if (todaySec !== null) doneCount++;
        var st = d.streak;
        if (st && typeof st.count === 'number' && (st[d.lastKey] === today || st[d.lastKey] === yest) && st.count > bestStreak) bestStreak = st.count;
        var stEl = $('home-daily-' + d.g + '-status');
        if (stEl) { stEl.textContent = todaySec !== null ? '今日已完成 ✓' : '今日待挑戰'; stEl.classList.toggle('home-pill-done', todaySec !== null); }
        var bestEl = $('home-daily-' + d.g + '-best');
        if (bestEl) { if (best !== null) { bestEl.textContent = '最佳 ' + homeFmtSecs(best); bestEl.style.display = ''; } else bestEl.style.display = 'none'; }
        var bestMob = $('home-daily-' + d.g + '-best-mob');
        if (bestMob) { if (best !== null) { bestMob.textContent = '最佳 ' + homeFmtSecs(best); bestMob.style.display = ''; } else bestMob.style.display = 'none'; }
      });
      var progEl = $('home-daily-progress'); if (progEl) progEl.innerHTML = platIcon('calendar') + ' 今日進度 ' + doneCount + '/4';
      var streakEl = $('home-daily-streak'); if (streakEl) streakEl.innerHTML = platIcon('flame') + ' 連續 ' + bestStreak + ' 天';
      renderHomeActiveRoom();
    } catch (e) {}
  }
  function renderHomeActiveRoom() {
    var box = $('home-active-room');
    if (!box) return;
    if (Net.active && Net.code) {
      var tx = $('home-active-room-text');
      if (tx) tx.textContent = '目前仍在房間 #' + Net.code;
      box.style.display = 'flex';
    } else {
      box.style.display = 'none';
    }
  }
  window.__PLAT_HOME_DAILY = renderHomeDaily;

  // ---------- 初始化 UI 綁定 ----------
  function init() {
    var nameInp = $('lob-name');
    if (nameInp) nameInp.value = '';
    slotName = ''; var sd0 = $('slot-display'); if (sd0) sd0.textContent = '尚未抽選';
    var savedColor = storeGet('plat_color');
    if (savedColor) Net.me.color = savedColor;
    var codeInp = $('lob-code');
    if (codeInp) codeInp.value = storeGet('plat_last_code') || '';
    renderColors();
    var pvEl = $('plat-ver'); if (pvEl) pvEl.textContent = 'v' + PLAT_VERSION;
    renderHomeDaily();
    if ($('lob-go-create')) $('lob-go-create').onclick = function () { setLobMode('create'); lobbyMsg(''); };
    if ($('lob-go-join')) $('lob-go-join').onclick = function () { setLobMode('join'); lobbyMsg(''); };
    var qrBtn = $('lob-qr-scan'); if (qrBtn) qrBtn.onclick = function () { startQrScan(); };
    var qrBtn2 = $('lob-qr-scan2'); if (qrBtn2) qrBtn2.onclick = function () { startQrScan(); };
    var qrCancel = $('plat-qr-cancel'); if (qrCancel) qrCancel.onclick = function () { stopQrScan(); };
    var homeJoinCode = $('home-join-code');
    var homeJoinBtn = $('home-join-btn');
    var homeQrBtn = $('home-qr-btn');
    var homeCreateBtn = $('home-create-btn');
    if (homeJoinCode) {
      homeJoinCode.addEventListener('input', function () { homeJoinCode.value = homeJoinCode.value.replace(/\D/g, '').slice(0, 4); });
      homeJoinCode.addEventListener('keydown', function (e) { if (e.key === 'Enter' && homeJoinBtn) homeJoinBtn.click(); });
    }
    if (homeJoinBtn) homeJoinBtn.onclick = function () {
      var code = homeJoinCode ? (homeJoinCode.value || '').replace(/\D/g, '').slice(0, 4) : '';
      setLobMode('join');
      lobbyMsg('');
      window.PLAT_show('lobby');
      showStep('nick');
      var lobCode = $('lob-code'); if (lobCode && code) lobCode.value = code;
    };
    if (homeQrBtn) homeQrBtn.onclick = function () { startQrScan(); };
    if (homeCreateBtn) homeCreateBtn.onclick = function () {
      setLobMode('create');
      lobbyMsg('');
      window.PLAT_show('lobby');
      showStep('nick');
    };
    var rjBtn = $('lob-rejoin');
    if (rjBtn) { refreshRejoin(); rjBtn.onclick = doRejoin; }
    var lobBack = $('lob-back'); if (lobBack) lobBack.onclick = function () { lobbyMsg(''); showStep('entry'); };
    var slotSpinBtn = $('slot-spin'); if (slotSpinBtn) slotSpinBtn.onclick = function () { spinSlot(); };
    var slotLeverBtn = $('slot-lever'); if (slotLeverBtn) slotLeverBtn.onclick = function () { spinSlot(); };
    var nameClearBtn = $('lob-name-clear'); if (nameClearBtn && nameInp) nameClearBtn.onclick = function () { nameInp.value = ''; slotName = ''; var sdC = $('slot-display'); if (sdC) sdC.textContent = '尚未抽選'; nameInp.focus(); updateLobPreviewName(); };
    var csb = $('lob-color-spin'); if (csb) csb.onclick = function () { onColorButton(); };
    if (nameInp) nameInp.addEventListener('input', function () { slotName = nameInp.value; var sd = $('slot-display'); if (sd) { if (nameInp.value) sd.textContent = nameInp.value; else sd.textContent = '尚未抽選'; } updateLobPreviewName(); });
    updateLobPreviewName();
    setLobMode(Net.lobMode || 'create');
    $('lob-confirm').onclick = function () {
      if (colorSpinning) return; // 拉霸進行中擋手動連點：否則會先建一次房、拉霸結束的回呼再補點一次，產生兩個 peer（完成回呼是在 colorSpinning 清除後才觸發，不受此守衛影響）
      var name = (nameInp.value || '').replace(/[<>&"']/g, '').trim().slice(0, 12);
      if (!name) {
        if (slotTimer) return;
        lobbyMsg('名字空白，幫你拉霸選一個…');
        spinSlot(function () { $('lob-confirm').click(); });
        return;
      }
      Net.me.name = name; storeSet('plat_name', name);
      var joinCode = null;
      if (Net.lobMode === 'join') {
        joinCode = ($('lob-code').value || '').trim();
        if (joinCode.length !== 4) { lobbyMsg('⚠️ 請輸入 4 位數房號'); return; }
      }
      if (!Net.colorPicked && !colorSpinning) { // 代表色跟暱稱一樣：進房前沒決定就自動拉霸（自己按過拉霸選色就用那個）
        lobbyMsg('代表色也幫你拉霸決定…');
        spinColor(function () { $('lob-confirm').click(); });
        return;
      }
      if (Net.lobMode === 'join') { storeSet('plat_last_code', joinCode); joinRoom(); }
      else createRoom();
    };
    var tStartBtn = $('t-start'); if (tStartBtn) tStartBtn.onclick = tournCreate;
    document.addEventListener('click', function (e) {
      var t = e.target; if (!t || !t.closest) return;
      var cb = t.closest('[data-tcount]');
      if (cb) { if (Net.isHost && !Net.tourn) tournPickSetCount(Number(cb.getAttribute('data-tcount'))); return; }
      var pk = t.closest('[data-tpick]');
      if (pk) { if (Net.isHost && !Net.tourn) { var pr = String(pk.getAttribute('data-tpick')).split(':'); tournPickSetRound(Number(pr[0]), pr[1]); } return; }
      var md = t.closest('[data-tmode]');
      if (md) { if (Net.isHost && !Net.tourn) tournPickSetMode(md.getAttribute('data-tmode')); return; }
      var ta = t.closest('[data-tadd]');
      if (ta) { if (Net.isHost && !Net.tourn) tournPickAdd(ta.getAttribute('data-tadd')); return; }
      var td = t.closest('[data-tdel]');
      if (td) { if (Net.isHost && !Net.tourn) tournPickDel(Number(td.getAttribute('data-tdel'))); return; }
      if (t.closest('#t-rotate')) { if (Net.isHost && !Net.tourn) tournPickRotate(); }
    });
    var actRoomBtn = $('home-active-room-btn');
    if (actRoomBtn) actRoomBtn.onclick = function () { window.PLAT_show('lobby'); };
    document.addEventListener('change', function (e) { // v1.83.0：站數下拉（1–20）＋逐站規格下拉；房主權威，來賓唯讀（select 本身 disabled，handler 再擋一層）
      var t = e.target; if (!t || !t.getAttribute || !Net.isHost || Net.tourn) return;
      if (t.getAttribute('data-tcount-sel')) { tournPickSetCount(Number(t.value)); return; }
      var sp = t.getAttribute('data-tspec');
      if (sp) { var parts = String(sp).split(':'); tournPickSetSpec(Number(parts[0]), parts[1], t.value); return; }
      var sc = t.getAttribute('data-tspec-cust');
      if (sc) { var cp = String(sc).split(':'); tournPickSetCustom(Number(cp[0]), cp[1], t.value); }
    });
    $('plat-chat-close').onclick = function (e) { e.stopPropagation(); closeChat(); };
    $('plat-chat-min').onclick = function (e) {
      e.stopPropagation();
      Net.chatMin = !Net.chatMin;
      if (!Net.chatMin) Net.unread = 0;
      renderUnread();
      $('plat-chat-body').style.display = Net.chatMin ? 'none' : 'flex';
      $('plat-chat-min').innerHTML = platIcon(Net.chatMin ? 'chevUp' : 'chevDown'); // v1.79.0：SVG 收合圖示
    };
    $('plat-chat-head').onclick = function () { $('plat-chat-min').click(); };
    $('plat-chat-send').onclick = sendChat;
    // 表情符號鍵盤（v1.49.0，聊天室朋友建議）：😊 開合面板，點表情插入輸入框游標處（可連點多個）
    var PLAT_EMOJIS = ['😀','😁','😂','🤣','😊','😍','😘','😎','🤩','😜','😝','🙂','😉','😌','😴','🤔','😱','😭','😡','🥳','👍','👎','👏','🙏','💪','🙌','👋','✌️','🤞','❤️','💔','🔥','✨','🎉','🏆','💯','🎮','💣','🚩','🌉','🧩','🍀','⭐','☀️','🌈','🍕','🍔','🍟','☕','🍺','⚽','🎵','💡','⏰','🚀','🐶','🐱','🐼','🦄','👻','🤖','👑'];
    var emojiPanel = $('plat-chat-emojis');
    if (emojiPanel && !$('plat-chat-emoji').dataset.bound) {
      $('plat-chat-emoji').dataset.bound = '1';
      PLAT_EMOJIS.forEach(function (em) { var b = document.createElement('button'); b.type = 'button'; b.className = 'plat-emoji-btn'; b.textContent = em; b.onclick = function () { var inp = $('plat-chat-input'); var st = (inp.selectionStart != null) ? inp.selectionStart : inp.value.length; var en = (inp.selectionEnd != null) ? inp.selectionEnd : inp.value.length; if (inp.value.length + em.length > 200) return; inp.value = inp.value.slice(0, st) + em + inp.value.slice(en); try { inp.setSelectionRange(st + em.length, st + em.length); } catch (e2) {} inp.focus(); }; emojiPanel.appendChild(b); });
      $('plat-chat-emoji').onclick = function (e) { e.stopPropagation(); if (emojiPanel.style.display === 'none' || !emojiPanel.style.display) platPopOpen(emojiPanel, '0% 100%', 'grid'); else platPopClose(emojiPanel); }; // v1.55.0：經 popover helper（origin 對齊左下 😊 觸發鈕）
    }
    var chatInp = $('plat-chat-input');
    if (chatInp && !chatInp.dataset.bound) {
      chatInp.dataset.bound = '1';
      chatInp.addEventListener('keydown', function (e) { if (e.key !== 'Enter') return; if (e.repeat || e.isComposing || e.keyCode === 229) return; sendChat(); }); // v1.61.2：長按 repeat 與中文組字中（isComposing/229）的 Enter 不送出——組字 Enter 是確認候選字、不是送訊息
    }
    $('plat-speak-yes').onclick = function () { if (!Net.speakerOn) toggleSpeaker(); speakHide(); Net.speakPid = null; };
    $('plat-speak-no').onclick = function () { speakHide(); Net.speakPid = null; };
    // 邀請連結複製鈕（v1.51.0）
    var invCopy = $('hub-invite-copy');
    if (invCopy) invCopy.onclick = function () {
      var inp = $('hub-invite-link'); if (!inp || !inp.value) return;
      function done() { if (window.__PLAT_TOAST) window.__PLAT_TOAST('🔗 邀請連結已複製，傳給朋友吧！'); }
      function fallback() { try { inp.select(); document.execCommand('copy'); } catch (e) {} done(); }
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(inp.value).then(done, fallback);
      else fallback();
    };
    // 邀請連結入口（v1.51.0）：開站帶 ?room=NNNN → 比照一鍵重連 doRejoin 的快速路徑；
    // 有存暱稱就直接進房（2 步），沒有存暱稱先到暱稱步並預填房號。用完即從網址清掉參數，避免重整重觸。
    (function consumeInvite() {
      var code = null;
      try {
        var m = /[?&]room=(\d{4})(?:&|$)/.exec(location.search || '');
        if (m) { code = m[1]; history.replaceState(null, '', location.pathname); }
      } catch (e) {}
      if (!code || Net.active) return;
      window.PLAT_show('lobby');
      var savedName = storeGet('plat_name');
      if (!savedName) {
        setLobMode('join'); lobbyMsg(''); showStep('nick');
        $('lob-code').value = code;
        return;
      }
      Net.me.name = savedName;
      var savedColor = storeGet('plat_color'); if (savedColor) Net.me.color = savedColor;
      $('lob-code').value = code;
      joinRoom();
    })();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
