  // ---------- 框架層 F1（v1.69.0）：主畫面/頂欄/離開選單/教學/單機設定 由殼單一實作、四款改掛載（使用者裁示：框架層讀取四款，不要四款模擬同款長相） ----------
  // 模式比照 PlatBar：attach(el,cfg) / update(state) / detach / _elConnected 自我修復；overlay 型（教學/設定/離開選單）比照 PlatCalendar：殼持有單一 overlay 節點、show(cfg)/hide()。
  // cfg.onAction(name, payload)：遊戲只收動作、不碰 DOM。主題色/標題字/選項/規則內容由遊戲給（被允許的差異）。

  // ===== PlatLeaveMenu：離開選單（結束本局/回等待室/回大廳，文案由 buttons 決定） =====
  var PLM = { cfg: null, el: null };
  function plmRender() {
    if (!PLM.el) return;
    var cfg = PLM.cfg;
    if (!cfg) { PLM.el.style.display = 'none'; PLM.el.innerHTML = ''; return; }
    var h = '<div class="bg-white border-4 border-slate-800 rounded-2xl shadow-[10px_10px_0px_rgba(30,41,59,1)] p-6 w-full max-w-xs text-center animate-popIn" data-plm-card="1">';
    h += '<div class="font-black text-xl text-slate-800 mb-4">' + pbEsc(cfg.title || '要離開對局嗎？') + '</div>';
    (cfg.buttons || []).forEach(function (b) {
      var cls = b.kind === 'danger' ? 'bg-rose-500 text-white' : 'bg-white text-slate-800';
      h += '<button data-plm="' + pbEsc(b.id) + '" class="plat-btn-hard plat-btn-hard-3 w-full py-3 mb-2 ' + cls + ' border-[3px] border-slate-800 rounded-xl font-black shadow-[3px_3px_0px_rgba(30,41,59,1)]">' + pbEsc(b.label) + '</button>';
    });
    h += '<button data-plm="cancel" class="w-full py-2 text-slate-400 font-bold hover:text-slate-700">取消</button></div>';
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
        PLM.el.className = 'fixed inset-0 flex items-center justify-center bg-slate-900/60 backdrop-blur-[2px] p-4';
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
  var PTU = { cfg: null, el: null, step: 0 };
  function ptuRender() {
    if (!PTU.el) return;
    var cfg = PTU.cfg;
    if (!cfg) { PTU.el.style.display = 'none'; PTU.el.innerHTML = ''; return; }
    var steps = cfg.steps || [], i = Math.min(PTU.step, steps.length - 1), st = steps[i] || { html: '', caption: '' };
    var ac = cfg.accent || '#ffcc00';
    var h = '<div class="bg-[#fffaf0] border-4 border-slate-800 rounded-2xl shadow-[10px_10px_0px_rgba(30,41,59,1)] max-w-lg w-full max-h-[92vh] overflow-y-auto p-6 relative" data-ptu-card="1">';
    h += '<button data-ptu="close" class="plat-btn-hard plat-btn-hard-2 absolute top-3 right-3 w-9 h-9 bg-white border-[3px] border-slate-800 rounded-full font-black shadow-[2px_2px_0px_rgba(30,41,59,1)] z-10">✕</button>';
    h += '<h3 class="text-2xl font-black text-slate-800 inline-block pb-1 mb-5" style="border-bottom:4px solid ' + ac + '">' + pbEsc(cfg.title || '❓ 玩法教學') + '</h3>';
    h += '<div class="h-[400px] flex flex-col justify-center bg-white border-[3px] border-slate-800 rounded-xl p-4 mb-4 shadow-[4px_4px_0px_rgba(30,41,59,1)]" data-ptu-step="' + i + '"><div class="flex flex-col items-center justify-center mb-3">' + (st.html || '') + '</div><p class="text-center font-bold text-slate-700">' + pbEsc(st.caption || '') + '</p></div>';
    h += '<div class="flex justify-center gap-2 mb-5">' + steps.map(function (_, di) { return '<div class="w-2.5 h-2.5 rounded-full border-2 border-slate-800" style="background:' + (di === i ? ac : '#ffffff') + '"></div>'; }).join('') + '</div>';
    h += '<div class="flex gap-3">';
    h += i > 0 ? '<button data-ptu="prev" class="plat-btn-hard flex-1 py-2.5 border-4 border-slate-800 rounded-xl font-black shadow-[4px_4px_0px_rgba(30,41,59,1)] bg-white text-slate-800">上一步</button>' : '<div class="flex-1"></div>';
    h += '<button data-ptu="close" class="plat-btn-hard flex-1 py-2.5 border-4 border-slate-800 rounded-xl font-black shadow-[4px_4px_0px_rgba(30,41,59,1)] bg-white text-slate-400">跳過</button>';
    h += i < steps.length - 1 ? '<button data-ptu="next" class="plat-btn-hard flex-1 py-2.5 border-4 border-slate-800 rounded-xl font-black shadow-[4px_4px_0px_rgba(30,41,59,1)] text-slate-900" style="background:' + ac + '">下一步</button>' : '<button data-ptu="done" class="plat-btn-hard flex-1 py-2.5 border-4 border-slate-800 rounded-xl font-black shadow-[4px_4px_0px_rgba(30,41,59,1)] bg-emerald-400 text-slate-900">開始遊戲 🎮</button>';
    h += '</div></div>';
    PTU.el.innerHTML = h;
    PTU.el.style.display = 'flex';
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
        PTU.el.className = 'fixed inset-0 flex items-center justify-center bg-slate-900/70 backdrop-blur-sm p-4';
        PTU.el.style.zIndex = '120'; PTU.el.style.display = 'none';
        PTU.el.setAttribute('data-ptu-root', '1');
        PTU.el.addEventListener('click', ptuClick);
        document.body.appendChild(PTU.el);
      }
      PTU.cfg = cfg || {}; PTU.step = 0;
      ptuRender();
    },
    hide: function () { PTU.cfg = null; ptuRender(); },
    isShown: function () { return !!PTU.cfg; },
    _debug: function () { return { shown: !!PTU.cfg, step: PTU.step, steps: PTU.cfg ? (PTU.cfg.steps || []).length : 0 }; }
  };

  // ===== PlatSetup：單機設定殼（modal＋選項組 list/seg＋開始/取消；instant=true 時點選項即開始） =====
  var PSE = { cfg: null, el: null, sel: null };
  function pseRender() {
    if (!PSE.el) return;
    var cfg = PSE.cfg;
    if (!cfg) { PSE.el.style.display = 'none'; PSE.el.innerHTML = ''; return; }
    var ac = cfg.accent || '#ffcc00', opts = cfg.options || [];
    var h = '<div class="bg-[#fffaf0] border-4 border-slate-800 rounded-2xl p-6 shadow-[10px_10px_0px_rgba(30,41,59,1)] w-full max-w-md animate-popIn" data-pse-card="1">';
    h += '<h2 class="text-2xl font-black text-slate-800 mb-2 inline-block pb-1" style="border-bottom:4px solid ' + ac + '">' + pbEsc(cfg.title || '⚙️ 設定') + '</h2>';
    if (cfg.subtitle) h += '<p class="text-sm font-bold text-slate-600 mb-4">' + pbEsc(cfg.subtitle) + '</p>';
    if (cfg.mode === 'seg') {
      h += '<div class="flex bg-white border-[3px] border-slate-800 rounded-xl overflow-hidden font-black mb-4" data-pse-seg="1">';
      opts.forEach(function (o) {
        var on = String(o.id) === String(PSE.sel);
        h += '<button data-pse-opt="' + pbEsc(o.id) + '" class="flex-1 px-2 py-3 text-base" style="' + (on ? 'background:' + ac + ';color:#0f172a' : 'color:#64748b') + '">' + pbEsc(o.label) + '</button>';
      });
      h += '</div>';
    } else {
      h += '<div class="flex flex-col gap-2 mb-4">';
      opts.forEach(function (o) {
        var on = String(o.id) === String(PSE.sel);
        h += '<button data-pse-opt="' + pbEsc(o.id) + '" class="plat-btn-hard plat-btn-hard-3 w-full text-left px-4 py-3 border-[3px] border-slate-800 rounded-xl font-black shadow-[3px_3px_0px_rgba(30,41,59,1)]" style="' + (on ? 'background:' + ac + ';color:#0f172a' : 'background:#ffffff;color:#1e293b') + '">' + pbEsc(o.label) + (o.sub ? '<span class="block text-xs font-bold opacity-70 mt-0.5">' + pbEsc(o.sub) + '</span>' : '') + '</button>';
      });
      h += '</div>';
    }
    if (!cfg.instant) h += '<button data-pse="start" class="plat-btn-hard w-full py-3 mb-2 border-4 border-slate-800 rounded-xl font-black text-lg text-slate-900 shadow-[4px_4px_0px_rgba(30,41,59,1)]" style="background:' + ac + '">' + pbEsc(cfg.confirmText || '▶ 開始') + '</button>';
    h += '<button data-pse="cancel" class="plat-btn-hard w-full py-3 bg-white border-4 border-slate-800 rounded-xl font-black text-slate-800 shadow-[4px_4px_0px_rgba(30,41,59,1)]">取消</button>';
    h += '</div>';
    PSE.el.innerHTML = h;
    PSE.el.style.display = 'flex';
  }
  function pseDone(start) {
    var cfg = PSE.cfg, sel = PSE.sel;
    PSE.cfg = null; pseRender();
    if (!cfg) return;
    if (start && cfg.onStart) { try { cfg.onStart(sel); } catch (e) {} }
    else if (!start && cfg.onCancel) { try { cfg.onCancel(); } catch (e) {} }
  }
  function pseClick(e) {
    if (!PSE.el || !PSE.cfg) return;
    if (e.target === PSE.el) { pseDone(false); return; }
    var t = e.target && e.target.closest ? e.target.closest('[data-pse-opt],[data-pse]') : null;
    if (!t || !PSE.el.contains(t)) return;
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
  }
  window.PlatSetup = {
    show: function (cfg) {
      if (!PSE.el) {
        PSE.el = document.createElement('div');
        PSE.el.id = 'plat-setup';
        PSE.el.className = 'fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4';
        PSE.el.style.zIndex = '70'; PSE.el.style.display = 'none';
        PSE.el.setAttribute('data-pse-root', '1');
        PSE.el.addEventListener('click', pseClick);
        document.body.appendChild(PSE.el);
      }
      PSE.cfg = cfg || {}; PSE.sel = PSE.cfg.selectedId;
      pseRender();
    },
    hide: function () { PSE.cfg = null; pseRender(); },
    isShown: function () { return !!PSE.cfg; },
    _debug: function () { return { shown: !!PSE.cfg, sel: PSE.sel }; }
  };

  // ===== PlatHome：主畫面（紙卡＋字磚標題＋虛線英文徽章＋按鈕組＋◀日期▶列＋連勝/最佳＋Copyright 頁尾） =====
  // state: { dailyDate, dailyIsToday, dailyDone, canPrev, canNext, streak, bestText, inPlatform }
  var PH = { el: null, cfg: null, state: null, lastJson: null, unsub: null };
  function phAct(name) { if (PH.cfg && PH.cfg.onAction) { try { PH.cfg.onAction(name); } catch (e) {} } }
  function phDockHtml(ac) {
    var dock = window.PlatDock;
    if (!dock || !dock.isActive()) return '';
    var ds = dock.getState();
    var dbtn = 'position:relative;display:flex;align-items:center;justify-content:center;padding:6px 10px;border-radius:12px;font-size:17px;line-height:1;background:transparent;border:none;cursor:pointer';
    var h = '<div class="flex items-center gap-0.5 md:gap-1 bg-slate-800 p-1 rounded-2xl border-2 border-slate-800 shadow-inner">';
    h += '<button data-ph="dock-chat" title="聊天室" style="' + dbtn + (ds.chatOpen ? ';background:' + ac : '') + '">💬' + (ds.unread > 0 && !ds.chatOpen ? '<span style="position:absolute;top:1px;right:1px;min-width:15px;height:15px;padding:0 3px;border-radius:9999px;background:#ef4444;color:#fff;font-size:9px;font-weight:900;display:flex;align-items:center;justify-content:center;border:1.5px solid #1e293b">' + ds.unread + '</span>' : '') + '</button>';
    h += '<button data-ph="dock-video" title="視訊" style="' + dbtn + (ds.videoOn ? ';background:' + ac : '') + '">' + (ds.videoOn ? '📹' : '🎥') + '</button>';
    if (ds.videoOn) h += '<button data-ph="dock-mic" title="麥克風" style="' + dbtn + (!ds.micMuted ? ';background:' + ac : '') + '">' + (ds.micMuted ? '🔇' : '🎤') + '</button>';
    if (ds.videoOn || ds.remoteCount > 0) h += '<button data-ph="dock-speaker" title="喇叭" style="' + dbtn + (ds.speakerOn ? ';background:' + ac : '') + '">' + (ds.speakerOn ? '🔊' : '🔈') + '</button>';
    return h + '</div>';
  }
  function phRender() {
    if (!PH.el || !PH.cfg) return;
    var cfg = PH.cfg, st = PH.state || {}, ac = cfg.accent || '#ffcc00';
    var rots = ['rotate-3', '-rotate-2', 'rotate-2', '-rotate-3'];
    var bricks = (cfg.titleChars || []).map(function (ch, i) {
      return '<span class="inline-block px-4 py-2 border-4 border-slate-800 rounded-xl transform ' + rots[i % rots.length] + ' shadow-[4px_4px_0px_rgba(30,41,59,1)]" style="background:' + ac + '">' + pbEsc(ch) + '</span>';
    }).join('');
    var h = '<div class="flex-1 flex flex-col justify-center w-full max-w-md items-center">';
    h += '<div class="bg-[#fffaf0] border-4 border-slate-800 p-10 rounded-xl shadow-[10px_10px_0px_rgba(30,41,59,1)] w-full text-center relative transform -rotate-1 z-10" data-phome-card="1">';
    h += '<h1 class="text-6xl font-black text-slate-800 mb-6 tracking-widest flex justify-center gap-3">' + bricks + '</h1>';
    h += '<div class="inline-block border-[3px] border-dashed border-slate-800 rounded-xl px-6 py-2 mb-8 bg-white shadow-[4px_4px_0px_rgba(30,41,59,1)] transform rotate-2"><p class="text-slate-800 font-black text-xl tracking-widest uppercase italic">' + pbEsc(cfg.enName || '') + '</p></div>';
    h += '<div class="flex flex-col gap-5">';
    h += '<button data-ph="solo" class="plat-btn-hard w-full py-4 bg-white border-4 border-slate-800 rounded-xl font-black text-xl text-slate-800 shadow-[4px_4px_0px_rgba(30,41,59,1)] transform rotate-1">👤 單機挑戰</button>';
    h += '<button data-ph="daily" class="plat-btn-hard w-full py-4 border-4 border-slate-800 rounded-xl font-black text-xl text-slate-900 shadow-[4px_4px_0px_rgba(30,41,59,1)] transform rotate-1" style="background:' + ac + '">📅 每日一題' + (!st.dailyIsToday && st.dailyDate ? '（' + pbEsc(String(st.dailyDate).slice(5)) + '）' : '') + (st.dailyDone ? ' ✓' : '') + '</button>';
    h += '<div class="flex items-center justify-center gap-2 flex-wrap">';
    h += '<button data-ph="prev" ' + (st.canPrev ? '' : 'disabled ') + 'class="plat-btn-hard plat-btn-hard-2 w-9 h-9 bg-white border-[3px] border-slate-800 rounded-lg font-black shadow-[2px_2px_0px_rgba(30,41,59,1)] disabled:opacity-30">◀</button>';
    h += '<button data-ph="cal" class="plat-btn-hard plat-btn-hard-2 border-[3px] border-slate-800 rounded-lg px-2 py-1.5 font-black bg-white text-sm text-slate-800 shadow-[2px_2px_0px_rgba(30,41,59,1)]">📅 ' + pbEsc(st.dailyDate || '') + '</button>';
    h += '<button data-ph="next" ' + (st.canNext ? '' : 'disabled ') + 'class="plat-btn-hard plat-btn-hard-2 w-9 h-9 bg-white border-[3px] border-slate-800 rounded-lg font-black shadow-[2px_2px_0px_rgba(30,41,59,1)] disabled:opacity-30">▶</button>';
    h += '<span class="font-black text-sm text-orange-600">🔥 連續 ' + (st.streak || 0) + ' 天</span>';
    if (st.bestText) h += '<span class="font-black text-sm text-emerald-600">最佳 ' + pbEsc(st.bestText) + '</span>';
    h += '</div>';
    h += '<button data-ph="tutorial" class="plat-btn-hard w-full py-4 bg-white border-4 border-slate-800 rounded-xl font-black text-xl text-slate-800 shadow-[4px_4px_0px_rgba(30,41,59,1)] transform -rotate-1">❓ 玩法教學</button>';
    if (st.inPlatform) h += '<div class="flex items-center gap-2"><button data-ph="lobby" class="plat-btn-hard flex-1 py-3 bg-sky-400 border-4 border-slate-800 rounded-xl font-black text-lg text-slate-900 shadow-[4px_4px_0px_rgba(30,41,59,1)]">🏠 回大廳</button>' + phDockHtml(ac) + '</div>';
    h += '</div></div></div>';
    h += '<div class="shrink-0 pb-4 text-slate-800 font-black text-sm opacity-60 tracking-wider z-10">Copyright © 2026 葉大帥. All rights reserved. (v' + pbEsc(window.PLAT_VERSION || '') + ')</div>';
    PH.el.innerHTML = h;
  }
  function phClick(e) {
    var t = e.target && e.target.closest ? e.target.closest('[data-ph]') : null;
    if (!t || !PH.el.contains(t) || t.disabled) return;
    var k = t.getAttribute('data-ph');
    if (k === 'dock-chat' && window.PlatDock) window.PlatDock.toggleChat();
    else if (k === 'dock-video' && window.PlatDock) window.PlatDock.toggleVideo();
    else if (k === 'dock-mic' && window.PlatDock) window.PlatDock.toggleMic();
    else if (k === 'dock-speaker' && window.PlatDock) window.PlatDock.toggleSpeaker();
    else phAct(k);
  }
  window.PlatHome = {
    attach: function (el, cfg) {
      if (!el) return;
      if (PH.el && PH.el !== el) window.PlatHome.detach(PH.el);
      PH.el = el; PH.cfg = cfg || {}; PH.lastJson = null;
      el.setAttribute('data-phome', '1');
      el.removeEventListener('click', phClick);
      el.addEventListener('click', phClick);
      if (!PH.unsub && window.PlatDock) PH.unsub = window.PlatDock.subscribe(function () { phRender(); });
      phRender();
    },
    update: function (state) {
      if (!state) return;
      var j = null;
      try { j = JSON.stringify(state); } catch (e) {}
      if (j && j === PH.lastJson && PH.state) { PH.state = state; return; }
      PH.lastJson = j; PH.state = state;
      phRender();
    },
    detach: function (el) {
      if (!PH.el || (el && el !== PH.el)) return;
      PH.el.removeEventListener('click', phClick);
      PH.el.innerHTML = '';
      PH.el = null; PH.cfg = null; PH.state = null; PH.lastJson = null;
      if (PH.unsub) { PH.unsub(); PH.unsub = null; }
    },
    isAttached: function () { return !!PH.el; },
    _el: function () { return PH.el; },
    _elConnected: function () { return !!(PH.el && PH.el.isConnected); },
    _debug: function () { return { attached: !!PH.el, inDoc: !!(PH.el && PH.el.isConnected), hasState: !!PH.state, htmlLen: PH.el ? PH.el.innerHTML.length : -1 }; }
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
    PTC.el.innerHTML = '<div class="border-b-[3px] border-slate-800 px-2 md:px-4 py-1.5 flex flex-col gap-1.5 relative z-50' + frameCls + '" style="background:' + ac + '" data-ptc-band="1">'
      + '<div data-ptc-region="row1"></div>'
      + '<div class="plat-collapse-y w-full" data-ptc-region="ruleswrap"><div class="bg-white border-[3px] border-slate-800 rounded-xl p-2 md:p-3 text-slate-800 shadow-[4px_4px_0px_rgba(30,41,59,1)]"><h3 class="text-sm md:text-base font-black mb-1 inline-block pb-0.5" style="border-bottom:3px solid ' + ac + '">📜 遊戲規則</h3><div class="text-xs md:text-sm leading-relaxed font-bold">' + (cfg.rulesHtml || '') + '</div></div></div>'
      + '<div data-ptc-region="chips"></div>'
      + '<div data-ptc-slot="1"></div></div>';
    PTC.slot = PTC.el.querySelector('[data-ptc-slot]');
    ptcRenderRegions();
  }
  function ptcRenderRegions() {
    if (!PTC.el || !PTC.cfg) return;
    var st = PTC.state || {}, cfg = PTC.cfg;
    var row1 = PTC.el.querySelector('[data-ptc-region="row1"]');
    if (row1) {
      var hbtn = 'plat-btn-hard plat-btn-hard-2 px-2 py-1 md:px-3 md:py-1.5 bg-white border-2 border-slate-800 rounded-md font-bold text-xs md:text-sm shadow-[2px_2px_0px_rgba(30,41,59,1)] flex items-center gap-1 text-slate-800 shrink-0';
      var h = '<div class="flex items-center justify-between gap-2 w-full overflow-x-auto hide-scrollbar pb-0.5">';
      h += '<div class="flex items-center gap-1.5 flex-nowrap shrink-0">';
      h += '<button data-ptc="leave" class="' + hbtn + '" title="離開對局">' + pbEsc(st.leaveIcon || '🔌') + '<span class="hidden sm:inline ml-1">' + pbEsc(st.leaveLabel || '退出') + '</span></button>';
      h += '<h1 class="font-black tracking-tight uppercase text-base md:text-2xl text-slate-900 flex items-center gap-1 shrink-0">' + pbEsc(cfg.logo || '') + '<span class="hidden sm:inline">' + pbEsc(cfg.name || '') + '</span></h1>';
      if (st.dailyChip) h += '<div class="flex items-center gap-1 bg-emerald-500 text-white px-1.5 py-0.5 rounded font-black shadow-[2px_2px_0px_rgba(0,0,0,0.4)] text-[10px] md:text-sm whitespace-nowrap shrink-0">📅 ' + pbEsc(st.dailyChip) + '</div>';
      if (st.modeChip) h += '<span class="bg-emerald-400 text-slate-900 px-1.5 py-0.5 rounded border-2 border-slate-800 font-black text-[10px] md:text-sm shadow-[1px_1px_0px_rgba(30,41,59,1)] whitespace-nowrap shrink-0">' + pbEsc(st.modeChip) + '</span>';
      if (st.specLabel) {
        var specCls = 'px-1.5 py-0.5 rounded border-2 border-slate-800 font-black text-[10px] md:text-sm shadow-[1px_1px_0px_rgba(30,41,59,1)] whitespace-nowrap shrink-0 bg-white text-slate-800';
        h += st.specClickable ? '<button data-ptc="spec" class="plat-btn-hard plat-btn-hard-1 ' + specCls + '">' + pbEsc(st.specLabel) + '</button>' : '<span class="' + specCls + '">' + pbEsc(st.specLabel) + '</span>';
      }
      if (st.statText) h += '<span class="font-black text-slate-900 text-sm md:text-base whitespace-nowrap shrink-0">' + pbEsc(st.statText) + '</span>';
      h += '</div>';
      h += '<div class="flex items-center gap-1.5 flex-nowrap shrink-0">';
      h += '<div class="flex items-center gap-1 bg-[#1e293b] text-white px-1.5 py-0.5 rounded font-mono font-bold shadow-[2px_2px_0px_rgba(0,0,0,0.4)] text-[10px] md:text-sm whitespace-nowrap shrink-0">⏱ ' + pbEsc(st.timerText || '00:00') + '</div>';
      h += '<button data-ptc="mute" class="' + hbtn + '" title="靜音切換">' + (st.muted ? '🔇' : '🔊') + '</button>';
      h += '<button data-ptc="rules" class="shrink-0 flex px-1.5 py-0.5 bg-[#1e293b] text-white border-2 border-[#1e293b] rounded font-bold text-[10px] md:text-sm shadow-[1px_1px_0px_rgba(0,0,0,0.3)] items-center gap-1 whitespace-nowrap">' + (PTC.rulesOpen ? '🔼 縮小面板' : '🔽 展開規則') + '</button>';
      h += '</div></div>';
      row1.innerHTML = h;
    }
    var rw = PTC.el.querySelector('[data-ptc-region="ruleswrap"]');
    if (rw) rw.classList.toggle('open', !!PTC.rulesOpen);
    var chips = PTC.el.querySelector('[data-ptc-region="chips"]');
    if (chips) {
      if (st.players && st.players.length) {
        chips.innerHTML = '<div class="flex items-center gap-1.5 flex-wrap">' + st.players.map(function (p) {
          return '<span class="flex items-center gap-1 bg-slate-50 border-2 border-slate-800 rounded-full pl-1 pr-2 py-0.5 font-black text-[11px] text-slate-700"><span class="w-3 h-3 rounded-full border border-slate-800" style="background:' + pbEsc(p.color || '#ccc') + '"></span><span class="max-w-[5.5rem] truncate">' + pbEsc(p.name) + (p.isMe ? '（你）' : '') + '</span><span>' + pbEsc(p.text || '') + '</span></span>';
        }).join('') + '</div>';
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
      if (PTC.el && PTC.el !== el) window.PlatTopCard.detach(PTC.el);
      PTC.el = el; PTC.cfg = cfg || {}; PTC.lastJson = null; PTC.rulesOpen = false;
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
    isAttached: function () { return !!PTC.el; },
    _el: function () { return PTC.el; },
    _elConnected: function () { return !!(PTC.el && PTC.el.isConnected); },
    _debug: function () { return { attached: !!PTC.el, inDoc: !!(PTC.el && PTC.el.isConnected), hasState: !!PTC.state, hasSlot: !!PTC.slot, rulesOpen: PTC.rulesOpen }; }
  };
