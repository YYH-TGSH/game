"use strict";

function _slicedToArray(arr, i) { return _arrayWithHoles(arr) || _iterableToArrayLimit(arr, i) || _unsupportedIterableToArray(arr, i) || _nonIterableRest(); }
function _nonIterableRest() { throw new TypeError("Invalid attempt to destructure non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method."); }
function _unsupportedIterableToArray(o, minLen) { if (!o) return; if (typeof o === "string") return _arrayLikeToArray(o, minLen); var n = Object.prototype.toString.call(o).slice(8, -1); if (n === "Object" && o.constructor) n = o.constructor.name; if (n === "Map" || n === "Set") return Array.from(o); if (n === "Arguments" || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(n)) return _arrayLikeToArray(o, minLen); }
function _arrayLikeToArray(arr, len) { if (len == null || len > arr.length) len = arr.length; for (var i = 0, arr2 = new Array(len); i < len; i++) arr2[i] = arr[i]; return arr2; }
function _iterableToArrayLimit(r, l) { var t = null == r ? null : "undefined" != typeof Symbol && r[Symbol.iterator] || r["@@iterator"]; if (null != t) { var e, n, i, u, a = [], f = !0, o = !1; try { if (i = (t = t.call(r)).next, 0 === l) { if (Object(t) !== t) return; f = !1; } else for (; !(f = (e = i.call(t)).done) && (a.push(e.value), a.length !== l); f = !0); } catch (r) { o = !0, n = r; } finally { try { if (!f && null != t["return"] && (u = t["return"](), Object(u) !== u)) return; } finally { if (o) throw n; } } return a; } }
function _arrayWithHoles(arr) { if (Array.isArray(arr)) return arr; }
function _typeof(o) { "@babel/helpers - typeof"; return _typeof = "function" == typeof Symbol && "symbol" == typeof Symbol.iterator ? function (o) { return typeof o; } : function (o) { return o && "function" == typeof Symbol && o.constructor === Symbol && o !== Symbol.prototype ? "symbol" : typeof o; }, _typeof(o); }
// 美術燈 Akari（平台第四款）：React 單一 app。P1 範圍＝引擎＋單機＋每日；多人（大亂鬥/道具/錦標賽/回座）為 P2。
// 框架比照既有三款：PlatSave/PlatAudio/PlatTap/PlatBar/PlatCalendar/PlatGenerating 全走殼接點；
// 輸入管線比照地雷 v1.54.2＋v1.66.1：pointerup 在按下格結算（22px 漂移內）、尾隨 click 全域抑制窗（不帶 tag）。
var _React = React,
  useState = _React.useState,
  useEffect = _React.useEffect,
  useRef = _React.useRef;
// PlatPct：進度 % 滾字（v1.53.0 物理感規格）——殼層 PlatCount 的 React 包裝；獨立版（無 PlatCount）退回純文字（比照數獨/數橋/地雷同款元件，v1.72.0 追補接入）
function PlatPct(props) {
  var ref = useRef(null);
  var hRef = useRef(null);
  var v = Math.max(0, Math.min(100, Math.round(props.value) || 0));
  useEffect(function () {
    if (window.PlatCount && ref.current) {
      if (!hRef.current) hRef.current = window.PlatCount.mount(ref.current, {
        value: v,
        suffix: '%'
      });else window.PlatCount.set(hRef.current, v);
    }
  }, [v]);
  if (!window.PlatCount) return /*#__PURE__*/React.createElement("span", null, v, "%");
  return /*#__PURE__*/React.createElement("span", {
    ref: ref
  });
}

// PlatIc：框架/操作圖示 SVG（v1.80.0 對局換裝）——殼 window.PlatIcon 渲染；無殼/混版舊殼退 emoji 文字。棋盤內 💡🚩💣 不走這裡、保留原樣。
function PlatIc(props) {
  var ref = useRef(null);
  useEffect(function () {
    if (ref.current && typeof window !== 'undefined' && typeof window.PlatIcon === 'function') ref.current.innerHTML = window.PlatIcon(props.name);
  }, [props.name]);
  if (typeof window === 'undefined' || typeof window.PlatIcon !== 'function') return /*#__PURE__*/React.createElement("span", null, props.fallback || '');
  return /*#__PURE__*/React.createElement("span", {
    ref: ref,
    className: "plat-ic-wrap",
    "aria-hidden": "true"
  });
}

// ---------- 小工具 ----------
function sGet(k) {
  try {
    return window.localStorage.getItem(k);
  } catch (e) {
    return null;
  }
}
function sSet(k, v) {
  try {
    window.localStorage.setItem(k, v);
  } catch (e) {}
}
// PlatSave facade（同地雷形：平台模式委派 window.PlatSave、獨立開啟用同語意本地後備）
var __psFacade = null;
function platSave() {
  if (__psFacade) return __psFacade;
  var regs = [];
  function findV(key) {
    var best = null;
    for (var i = 0; i < regs.length; i++) {
      if (key.indexOf(regs[i].p) === 0 && (!best || regs[i].p.length > best.p.length)) best = regs[i];
    }
    return best ? best.fn : null;
  }
  function g(k) {
    try {
      return window.localStorage.getItem(k);
    } catch (e) {
      return null;
    }
  }
  function rm(k) {
    try {
      window.localStorage.removeItem(k);
    } catch (e) {}
  }
  var local = {
    getStr: function getStr(k, fb) {
      var v = g(k);
      return v === null || v === undefined ? fb || '' : v;
    },
    setStr: function setStr(k, v) {
      try {
        window.localStorage.setItem(k, String(v));
      } catch (e) {}
    },
    remove: rm,
    write: function write(k, data) {
      try {
        window.localStorage.setItem(k, JSON.stringify({
          __psv: 1,
          t: Date.now(),
          data: data
        }));
      } catch (e) {}
    },
    read: function read(k, opts) {
      opts = opts || {};
      var fb = 'fallback' in opts ? opts.fallback : null;
      var raw = g(k);
      if (raw === null || raw === undefined) return fb;
      var parsed;
      try {
        parsed = JSON.parse(raw);
      } catch (e) {
        rm(k);
        return fb;
      }
      var data = parsed;
      if (parsed && _typeof(parsed) === 'object' && parsed.__psv === 1 && 'data' in parsed) data = parsed.data;
      var fn = opts.validate;
      if (fn) {
        var ok = false;
        try {
          ok = !!fn(data, k);
        } catch (e) {
          ok = false;
        }
        if (!ok) {
          rm(k);
          return fb;
        }
      }
      return data;
    }
  };
  function impl() {
    return window.PlatSave || local;
  }
  __psFacade = {
    register: function register(p, fn) {
      regs.push({
        p: p,
        fn: fn
      });
      if (window.PlatSave) window.PlatSave.register(p, fn);
    },
    getStr: function getStr(k, fb) {
      return impl().getStr(k, fb);
    },
    setStr: function setStr(k, v) {
      impl().setStr(k, v);
    },
    remove: function remove(k) {
      impl().remove(k);
    },
    write: function write(k, data) {
      impl().write(k, data);
    },
    read: function read(k, opts) {
      opts = opts || {};
      var fn = opts.validate || findV(k);
      var o = {
        fallback: 'fallback' in opts ? opts.fallback : null
      };
      if (fn) o.validate = fn;
      return impl().read(k, o);
    }
  };
  return __psFacade;
}
platSave().register('akari_daily_records', function (p) {
  return !!p && _typeof(p) === 'object' && !Array.isArray(p);
});
platSave().register('akari_daily_streak', function (p) {
  return !!p && _typeof(p) === 'object' && typeof p.count === 'number';
});
platSave().register('akari_resume', function (p) {
  return !!p && _typeof(p) === 'object' && typeof p.cells === 'string' && typeof p.ts === 'number' && Date.now() - p.ts <= 3 * 3600 * 1000;
});

// ---------- 多人（比照地雷競速架構：殼 Peer 連線 shim＋遊戲層 uid） ----------
var MP_COLORS = ['#ef4444', '#3b82f6', '#22c55e', '#eab308', '#a855f7', '#ec4899', '#06b6d4', '#f97316'];
function akariUid() {
  var u = sGet('plat_uid_akari');
  if (!u) {
    u = 'a' + Math.random().toString(36).slice(2, 10);
    sSet('plat_uid_akari', u);
  }
  return u;
}
function normName(n) {
  return String(n || '').replace(/\s+/g, ' ').trim().toLowerCase();
}
function fmtMS(ms) {
  var s = Math.max(0, Math.floor(ms / 1000));
  return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
}
// PlatAudio：平台模式用殼的 window.PlatAudio；獨立開啟退化為靜音 no-op（配方由殼統一持有、不另抄一份避免漂移）
function platAudio() {
  if (typeof window !== 'undefined' && window.PlatAudio) return window.PlatAudio;
  return {
    play: function play() {},
    isMuted: function isMuted() {
      return false;
    },
    toggleMuted: function toggleMuted() {
      return false;
    },
    setMuted: function setMuted() {}
  };
}
function platTapNew(opts) {
  if (typeof window !== 'undefined' && window.PlatTap) return window.PlatTap(opts);
  // 後備（獨立開啟）：最小語意——tap 判定＋suppress 窗
  var downPt = null,
    supT = 0;
  return {
    down: function down(x, y, t) {
      downPt = {
        x: x,
        y: y,
        t: t
      };
    },
    move: function move() {
      return {
        dragging: false
      };
    },
    up: function up(x, y) {
      var d = downPt ? Math.hypot(x - downPt.x, y - downPt.y) : 0;
      downPt = null;
      return {
        type: d <= (opts && opts.slop || 22) ? 'tap' : 'cancel'
      };
    },
    poll: function poll() {
      return 'none';
    },
    active: function active() {
      return !!downPt;
    },
    cancel: function cancel() {
      downPt = null;
    },
    markSuppress: function markSuppress(t) {
      supT = t;
    },
    shouldSuppressClick: function shouldSuppressClick(t) {
      return t - supT <= (opts && opts.suppressMs || 500);
    },
    clearSuppress: function clearSuppress() {
      supT = 0;
    }
  };
}

// ---------- 常數 ----------
var ACCENT = '#60a5fa'; // 主題藍 --plat-akari（2026-11-21 改藍裁示；v1.80.0 對齊 token，原 #3b82f6）
var SIZES = {
  7: {
    id: 7,
    w: 7,
    h: 7,
    wallTarget: 0.20,
    stripRatio: 0.5,
    name: '7×7・小',
    "short": '7×7'
  },
  10: {
    id: 10,
    w: 10,
    h: 10,
    wallTarget: 0.22,
    stripRatio: 0.5,
    name: '10×10・中',
    "short": '10×10'
  },
  12: {
    id: 12,
    w: 12,
    h: 12,
    wallTarget: 0.24,
    stripRatio: 0.5,
    name: '12×12・大',
    "short": '12×12'
  }
};
var SIZE_IDS = [7, 10, 12];
var DAILY_SIZE = 10;
function todayStr() {
  var t = new Date(),
    p = function p(n) {
      return String(n).padStart(2, '0');
    };
  return t.getFullYear() + '-' + p(t.getMonth() + 1) + '-' + p(t.getDate());
}
function shiftDate(ds, delta) {
  var d = new Date(ds + 'T12:00:00');
  d.setDate(d.getDate() + delta);
  var p = function p(n) {
    return String(n).padStart(2, '0');
  };
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
}
function readDailyRecords() {
  return platSave().read('akari_daily_records', {
    fallback: {}
  });
}
function readDailyStreak() {
  return platSave().read('akari_daily_streak', {
    fallback: {
      last: '',
      count: 0
    }
  });
}
function puzzleArrays(p) {
  return {
    w: p.w,
    h: p.h,
    walls: Array.from(p.walls).sort(function (a, b) {
      return a - b;
    }),
    numbers: Array.from(p.numbers.entries()).map(function (_ref) {
      var _ref2 = _slicedToArray(_ref, 2),
        k = _ref2[0],
        v = _ref2[1];
      return [k, v];
    }),
    solution: Array.from(p.solution).sort(function (a, b) {
      return a - b;
    })
  };
}
function arraysToSets(a) {
  return {
    w: a.w,
    h: a.h,
    walls: new Set(a.walls),
    numbers: new Map(a.numbers),
    solution: new Set(a.solution)
  };
}
function AkariGame() {
  var _useState = useState('home'),
    _useState2 = _slicedToArray(_useState, 2),
    screen = _useState2[0],
    setScreen = _useState2[1]; // home | game
  var _useState3 = useState(function () {
      var v = parseInt(platSave().getStr('akari_last_size', '10'), 10);
      return SIZES[v] ? v : 10;
    }),
    _useState4 = _slicedToArray(_useState3, 2),
    sizeId = _useState4[0],
    setSizeId = _useState4[1];
  var _useState5 = useState(null),
    _useState6 = _slicedToArray(_useState5, 2),
    puzzle = _useState6[0],
    setPuzzle = _useState6[1]; // arrays 形
  var _useState7 = useState([]),
    _useState8 = _slicedToArray(_useState7, 2),
    cells = _useState8[0],
    setCells = _useState8[1]; // 0 空 1 燈 2 叉 3 禮物鎖定燈 4 草稿燈（純假設層：不發光/不擋光/不計進度里程碑額度完賽/牆數字不計）
  var _useState9 = useState('ready'),
    _useState10 = _slicedToArray(_useState9, 2),
    status = _useState10[0],
    setStatus = _useState10[1]; // ready | playing | won
  var _useState11 = useState(false),
    _useState12 = _slicedToArray(_useState11, 2),
    isDaily = _useState12[0],
    setIsDaily = _useState12[1];
  var _useState13 = useState(null),
    _useState14 = _slicedToArray(_useState13, 2),
    dailyDate = _useState14[0],
    setDailyDate = _useState14[1];
  // v1.85.0 提示政策：次數/冷卻由殼 PlatHint 持有（每局每人 5 次、冷卻 20 秒）；高亮只在本機、不同步
  var _useState15 = useState(0),
    _useState16 = _slicedToArray(_useState15, 2),
    hintVer = _useState16[0],
    setHintVer = _useState16[1];
  var hintRef = useRef(null);
  var _useState17 = useState(true),
    _useState18 = _slicedToArray(_useState17, 2),
    hintPolicyOn = _useState18[0],
    setHintPolicyOn = _useState18[1];
  var hintPolicyRef = useRef(true);
  hintPolicyRef.current = hintPolicyOn;
  var _useState19 = useState(todayStr()),
    _useState20 = _slicedToArray(_useState19, 2),
    dailySel = _useState20[0],
    setDailySel = _useState20[1];
  var _useState21 = useState(0),
    _useState22 = _slicedToArray(_useState21, 2),
    elapsed = _useState22[0],
    setElapsed = _useState22[1];
  var _useState23 = useState(false),
    _useState24 = _slicedToArray(_useState23, 2),
    showSaveModal = _useState24[0],
    setShowSaveModal = _useState24[1];
  var _useState25 = useState(''),
    _useState26 = _slicedToArray(_useState25, 2),
    saveCode = _useState26[0],
    setSaveCode = _useState26[1];
  var _useState27 = useState('tap'),
    _useState28 = _slicedToArray(_useState27, 2),
    mode = _useState28[0],
    setMode = _useState28[1]; // tap 鉛筆 | draft 草稿 | cross 塗叉（PlatBar 模式循環，比照數橋三模式）
  var _useState29 = useState(1),
    _useState30 = _slicedToArray(_useState29, 2),
    zoom = _useState30[0],
    setZoom = _useState30[1];
  // 適應模式循環（2026-11-21 項2：比照數獨/數橋補齊；0=手動 1=適應寬度 2=適應高度 3=自動）。預設手動、zoom=1 基線不變
  var _useState31 = useState(0),
    _useState32 = _slicedToArray(_useState31, 2),
    zoomModeIdx = _useState32[0],
    setZoomModeIdx = _useState32[1];
  var zoomModeIdxRef = useRef(0);
  var boardScrollRef = useRef(null);
  var ZOOM_GLYPHS = ['1X', '↔️', '↕️', '🔲'];
  var recalcRef = useRef(null);
  recalcRef.current = function (modeIdx) {
    // 只碰 ref/DOM/setState（PlatBar cfg 只建一次，閉包必須 ref 安全）
    var cont = boardScrollRef.current;
    if (!cont) return;
    var grid = cont.querySelector('.inline-grid');
    if (!grid) return;
    var z0 = zoomRef.current || 1;
    var natW = grid.offsetWidth / z0,
      natH = grid.offsetHeight / z0;
    if (!natW || !natH) return;
    var availW = cont.clientWidth;
    var cr = cont.getBoundingClientRect();
    var visB = window.innerHeight;
    var barEl = platBarRef.current && platBarRef.current.firstElementChild;
    if (barEl) {
      var br = barEl.getBoundingClientRect();
      if (br.height > 0 && br.top > cr.top) visB = Math.min(visB, br.top);
    }
    var availH = visB - cr.top - 4; // 可視下緣（PlatBar 頂）到盤面頂，扣 4px 守衛——同數獨項1修正後算式
    var z = null;
    if (modeIdx === 1) z = availW / natW;else if (modeIdx === 2) z = availH / natH;else if (modeIdx === 3) z = Math.min(availW / natW, availH / natH) * 0.95;
    if (z === null || !isFinite(z)) return;
    // 格長是整數 px：直接除法會被 Math.round(cellPx) 放大溢出（實測適應寬度 363 > 容器 350）→ 量化到整格邊界（只縮不漲）
    var gm = /repeat\((\d+),\s*([\d.]+)px\)/.exec(grid.style.gridTemplateColumns || '');
    if (gm) {
      var cols = parseInt(gm[1], 10),
        cellNow = parseFloat(gm[2]),
        cellBase = cellNow / z0;
      var rows = Math.round(grid.children.length / cols);
      var zCell = null;
      if (modeIdx === 1) zCell = Math.floor((availW - (cols - 1) * 3 - 18) / cols) / cellBase;else if (modeIdx === 2) zCell = Math.floor((availH - (rows - 1) * 3 - 18) / rows) / cellBase;else if (modeIdx === 3) zCell = Math.floor(z * cellBase) / cellBase;
      if (zCell && isFinite(zCell) && zCell > 0) z = Math.min(z, zCell);
    }
    z = Math.max(0.3, Math.round(z * 100) / 100);
    zoomRef.current = z;
    setZoom(z);
  };
  var cycleRef = useRef(null);
  cycleRef.current = function () {
    var next = (zoomModeIdxRef.current + 1) % 4;
    zoomModeIdxRef.current = next;
    setZoomModeIdx(next);
    if (next !== 0) {
      setTimeout(function () {
        if (recalcRef.current) recalcRef.current(next);
      }, 300);
      setTimeout(function () {
        if (recalcRef.current && zoomModeIdxRef.current === next) recalcRef.current(next);
      }, 900);
    } // 版面未定時先量會失真（實測 cont top 暫態差 54px）→ 300ms 主算＋900ms 定版重算
  };
  useEffect(function () {
    // 進對局/換題時適應模式重算（手動不動）
    if (screen === 'game' && zoomModeIdxRef.current !== 0) {
      var t = setTimeout(function () {
        if (recalcRef.current) recalcRef.current(zoomModeIdxRef.current);
      }, 300);
      return function () {
        return clearTimeout(t);
      };
    }
  }, [screen, puzzle]);
  useEffect(function () {
    if (typeof window === 'undefined') return;
    var onR = function onR() {
      if (zoomModeIdxRef.current !== 0 && recalcRef.current) recalcRef.current(zoomModeIdxRef.current);
    };
    window.addEventListener('resize', onR);
    window.addEventListener('orientationchange', onR);
    return function () {
      window.removeEventListener('resize', onR);
      window.removeEventListener('orientationchange', onR);
    };
  }, []);
  var _useState33 = useState(null),
    _useState34 = _slicedToArray(_useState33, 2),
    winInfo = _useState34[0],
    setWinInfo = _useState34[1]; // {secs, isDaily, dateStr}
  var _useState35 = useState(function () {
      try {
        return platAudio().isMuted();
      } catch (e) {
        return false;
      }
    }),
    _useState36 = _slicedToArray(_useState35, 2),
    muted = _useState36[0],
    setMuted = _useState36[1];
  var _useState37 = useState(function () {
      return readDailyStreak();
    }),
    _useState38 = _slicedToArray(_useState37, 2),
    streakInfo = _useState38[0],
    setStreakInfo = _useState38[1];
  var screenRef = useRef(screen);
  screenRef.current = screen;
  var sizeIdRef = useRef(sizeId);
  sizeIdRef.current = sizeId;
  var puzzleRef = useRef(null);
  var cellsRef = useRef(cells);
  cellsRef.current = cells;
  var statusRef = useRef(status);
  statusRef.current = status;
  var modeRef = useRef(mode);
  modeRef.current = mode;
  var startedAtRef = useRef(null);
  var isDailyRef = useRef(false);
  isDailyRef.current = isDaily;
  var dailySelRef = useRef(dailySel);
  dailySelRef.current = dailySel;
  var dailyDateRef = useRef(null);
  dailyDateRef.current = dailyDate;
  var zoomRef = useRef(1);
  zoomRef.current = zoom;
  var genTokenRef = useRef(0);
  var preGenRef = useRef(null); // {sizeId, job, puzzle}
  var preGenStatsRef = useRef({
    jobs: 0,
    hits: 0
  });
  var supTrkRef = useRef(null);
  var supTrk = function supTrk() {
    if (!supTrkRef.current) supTrkRef.current = platTapNew({
      suppressMs: 500
    });
    return supTrkRef.current;
  };
  var downRef = useRef(null); // {idx, trk, painting:bool}
  // ---------- 上一步/下一步歷史（v1.73.0 項1：比照數獨/數橋；單位＝點按一步、拖曳一程一步；只存 cells 快照，里程碑/額度計數器單調不回退＝防 undo 農場） ----------
  var histRef = useRef({
    past: [],
    future: []
  });
  var _useState39 = useState(0),
    _useState40 = _slicedToArray(_useState39, 2),
    histVer = _useState40[0],
    setHistVer = _useState40[1];
  // ---------- 合作模式（v1.74.0 項5，比照地雷 ACT/DO 房主權威）：共用盤面、owners 標記者、本地草稿不外同步 ----------
  var ownersRef = useRef([]);
  var _useState41 = useState([]),
    _useState42 = _slicedToArray(_useState41, 2),
    owners = _useState42[0],
    setOwners = _useState42[1];
  var coopDraftRef = useRef(new Set());
  var _useState43 = useState(0),
    _useState44 = _slicedToArray(_useState43, 2),
    coopDraftVer = _useState44[0],
    setCoopDraftVer = _useState44[1];
  var coopHistRef = useRef({
    past: [],
    future: []
  }); // 條目 {gid, idx, prev, v} 或 {gid, draft:true, idx, prev}；同 gid＝一手勢一步
  var actGidRef = useRef(0);
  var coopWonRef = useRef(0);
  var _useState45 = useState(0),
    _useState46 = _slicedToArray(_useState45, 2),
    coopWonMs = _useState46[0],
    setCoopWonMs = _useState46[1];
  function isCoop() {
    return mpRef.current.on && mpRef.current.mode === 'coop';
  }
  function bumpCoop() {
    setCoopDraftVer(function (v) {
      return v + 1;
    });
    setHistVer(function (v) {
      return v + 1;
    });
  }
  function histPush(prevCells) {
    var H = histRef.current;
    H.past.push(prevCells.slice());
    if (H.past.length > 200) H.past.shift();
    H.future = [];
    setHistVer(function (v) {
      return v + 1;
    });
  }
  function histReset() {
    histRef.current = {
      past: [],
      future: []
    };
    setHistVer(function (v) {
      return v + 1;
    });
  }
  function histRestore(target) {
    var cur = cellsRef.current,
      next = target.slice();
    for (var i = 0; i < next.length; i++) if (cur[i] === 3) next[i] = 3; // 禮物鎖定燈不可被歷史覆寫（鎖定語意優先於 undo/redo）
    applyCells(next);
  }
  function canPlayNow() {
    if (statusRef.current === 'won') return false;
    if (mpRef.current.on && (mpRef.current.phase !== 'playing' || iAmSpecRef.current || outcomeRef.current)) return false;
    return true;
  }
  function doUndo() {
    if (isCoop()) {
      coopUndo();
      return;
    }
    if (!canPlayNow()) return;
    var H = histRef.current;
    if (!H.past.length) return;
    var prev = H.past.pop();
    H.future.push(cellsRef.current.slice());
    setHistVer(function (v) {
      return v + 1;
    });
    histRestore(prev);
  }
  function doRedo() {
    if (isCoop()) {
      coopRedo();
      return;
    }
    if (!canPlayNow()) return;
    var H = histRef.current;
    if (!H.future.length) return;
    var nxt = H.future.pop();
    H.past.push(cellsRef.current.slice());
    setHistVer(function (v) {
      return v + 1;
    });
    histRestore(nxt);
  }
  function doReset() {
    if (isCoop() || !canPlayNow()) return;
    var cur = cellsRef.current;
    var changed = false;
    var next = cur.slice();
    for (var i = 0; i < next.length; i++) {
      if (next[i] !== 0 && next[i] !== 3) {
        next[i] = 0;
        changed = true;
      } // 保留禮物鎖定燈 (3)
    }
    if (!changed) return;
    histPush(cur);
    applyCells(next);
  }
  function handleSaveCode() {
    if (!puzzle) return;
    var data = {
      g: 'akari',
      v: 1,
      sz: puzzle.w,
      d: isDaily ? dailyDate : null,
      p: puzzle,
      c: cellsRef.current.slice(),
      t: elapsed
    };
    try {
      var code = btoa(unescape(encodeURIComponent(JSON.stringify(data))));
      setSaveCode(code);
      var ta = document.createElement('textarea');
      ta.value = code;
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        itemSay('✅ 已產生並複製代碼！');
      } catch (e) {}
      document.body.removeChild(ta);
    } catch (e) {
      itemSay('❌ 產生代碼失敗');
    }
  }
  function handleQuickPaste() {
    try {
      if (navigator.clipboard && navigator.clipboard.readText) {
        navigator.clipboard.readText().then(function (text) {
          if (text) {
            setSaveCode(text);
            itemSay('✅ 貼上成功！');
          }
        })["catch"](function () {
          var t2 = document.getElementById('akariSaveCodeTextarea');
          if (t2) t2.focus();
          itemSay('⚠️ 瀏覽器阻擋自動貼上，請手動貼上');
        });
      } else throw new Error();
    } catch (e) {
      var t3 = document.getElementById('akariSaveCodeTextarea');
      if (t3) t3.focus();
      itemSay('⚠️ 瀏覽器阻擋自動貼上，請手動貼上');
    }
  }
  function handleLoadCode() {
    if (!saveCode.trim()) return itemSay('⚠️ 請先貼上代碼');
    try {
      var data = JSON.parse(decodeURIComponent(escape(atob(saveCode.trim()))));
      if (!data || data.g !== 'akari' || !data.p || !Array.isArray(data.c)) throw new Error('bad');
      var p = data.p;
      if (!p.w || !p.h || data.c.length !== p.w * p.h) throw new Error('bad');
      var arr = puzzleArrays(p);
      puzzleRef.current = arraysToSets(arr);
      histReset();
      setSizeId(SIZES[p.w] ? p.w : 10);
      setPuzzle(arr);
      var loaded = data.c.map(function (v) {
        return Number(v) || 0;
      });
      setCells(loaded);
      cellsRef.current = loaded;
      setIsDaily(!!data.d);
      setDailyDate(data.d || null);
      setElapsed(Math.max(0, Math.floor(data.t || 0)));
      startedAtRef.current = Date.now() - Math.max(0, Math.floor(data.t || 0)) * 1000;
      setStatus('playing');
      setWinInfo(null);
      setShowSaveModal(false);
      setScreen('game');
      itemSay('✅ 讀檔成功！');
    } catch (e) {
      itemSay('❌ 代碼無效或已損壞');
    }
  }
  var platBarRef = useRef(null);
  var platHomeRef = useRef(null); // PlatHome 掛載點（框架層 F1）
  var platFrameRef = useRef(null); // PlatFrame 掛載點（框架修正批 v1.70.0：對局外框改殼持有）
  var _useState47 = useState(null),
    _useState48 = _slicedToArray(_useState47, 2),
    frameBody = _useState48[0],
    setFrameBody = _useState48[1]; // PlatFrame 內容區節點（盤面 portal 用）
  var _useState49 = useState(null),
    _useState50 = _slicedToArray(_useState49, 2),
    ptcEl = _useState50[0],
    setPtcEl = _useState50[1]; // PlatTopCard 掛載點＝外框頂區節點
  var _useState51 = useState(null),
    _useState52 = _slicedToArray(_useState51, 2),
    ptcSlot = _useState52[0],
    setPtcSlot = _useState52[1]; // PlatTopCard 遊戲槽節點（portal 用）
  var newBulbRef = useRef(-1);
  // ---------- 多人狀態 ----------
  var myId = akariUid();
  var _useState53 = useState(false),
    _useState54 = _slicedToArray(_useState53, 2),
    mpOn = _useState54[0],
    setMpOn = _useState54[1];
  var _useState55 = useState('waiting'),
    _useState56 = _slicedToArray(_useState55, 2),
    mpPhase = _useState56[0],
    setMpPhase = _useState56[1]; // waiting | countdown | playing | done
  var _useState57 = useState([]),
    _useState58 = _slicedToArray(_useState57, 2),
    players = _useState58[0],
    setPlayers = _useState58[1];
  var _useState59 = useState({}),
    _useState60 = _slicedToArray(_useState59, 2),
    godBoards = _useState60[0],
    setGodBoards = _useState60[1];
  var _useState61 = useState(null),
    _useState62 = _slicedToArray(_useState61, 2),
    raceFinal = _useState62[0],
    setRaceFinal = _useState62[1];
  var _useState63 = useState(null),
    _useState64 = _slicedToArray(_useState63, 2),
    myOutcome = _useState64[0],
    setMyOutcome = _useState64[1]; // 'finished'
  var _useState65 = useState(null),
    _useState66 = _slicedToArray(_useState65, 2),
    cdNum = _useState66[0],
    setCdNum = _useState66[1];
  var _useState67 = useState(null),
    _useState68 = _slicedToArray(_useState67, 2),
    itemToast = _useState68[0],
    setItemToast = _useState68[1];
  var _useState69 = useState({
      trap: 0
    }),
    _useState70 = _slicedToArray(_useState69, 2),
    myItems = _useState70[0],
    setMyItems = _useState70[1];
  var _useState71 = useState(0),
    _useState72 = _slicedToArray(_useState71, 2),
    outageUntil = _useState72[0],
    setOutageUntil = _useState72[1];
  var _useState73 = useState(null),
    _useState74 = _slicedToArray(_useState73, 2),
    specUid = _useState74[0],
    setSpecUid = _useState74[1];
  var _useState75 = useState(false),
    _useState76 = _slicedToArray(_useState75, 2),
    viewMyBoard = _useState76[0],
    setViewMyBoard = _useState76[1];
  var _useState77 = useState(false),
    _useState78 = _slicedToArray(_useState77, 2),
    myReadySt = _useState78[0],
    setMyReadySt = _useState78[1];
  var _useState79 = useState(false),
    _useState80 = _slicedToArray(_useState79, 2),
    leaveArm = _useState80[0],
    setLeaveArm = _useState80[1];
  var _useState81 = useState(0),
    _useState82 = _slicedToArray(_useState81, 2),
    waitTick = _useState82[0],
    setWaitTick = _useState82[1];
  var mpRef = useRef({
    on: false,
    isHost: false,
    mode: 'race',
    tourn: null,
    tournInfo: null,
    hub: false,
    code: '',
    sizeId: 10,
    seed: 0,
    startAt: 0,
    phase: 'waiting',
    itemsAllow: true,
    itemDelay: 60
  });
  var playersRef = useRef([]);
  playersRef.current = players;
  var godRef = useRef({});
  var finalRef = useRef(null);
  var outcomeRef = useRef(null);
  var sessRef = useRef(null);
  var hubColorRef = useRef(null);
  var peerRef = useRef(null),
    connsRef = useRef([]),
    hostConnRef = useRef(null);
  var itemsRef = useRef({
    trap: 0
  });
  var giftCreditRef = useRef(0);
  var milestoneRef = useRef(0);
  var countedWallsRef = useRef({});
  var errorCountRef = useRef(0);
  var itemHitsRef = useRef(0);
  var lastProgRef = useRef(-1);
  var lastStateRef = useRef(0);
  var dismissRef = useRef(null);
  var cdIvRef = useRef(null);
  var autoIvRef = useRef(null);
  var autoFireIvRef = useRef(null);
  var lastOneDoneRef = useRef(false);
  var iAmSpecRef = useRef(false);
  var myReadyRef = useRef(false);
  var waitSinceRef = useRef(0);
  var itemToastTimerRef = useRef(null);
  var outageRef = useRef(0);
  function setPlayersBoth(list) {
    playersRef.current = list;
    setPlayers(list);
  }
  function godSet(uid, patch) {
    var g = Object.assign({}, godRef.current);
    g[uid] = Object.assign({}, g[uid] || {
      progress: 0,
      state: 'playing'
    }, patch);
    godRef.current = g;
    setGodBoards(g);
  }
  function itemSay(msg) {
    setItemToast(msg);
    if (itemToastTimerRef.current) clearTimeout(itemToastTimerRef.current);
    itemToastTimerRef.current = setTimeout(function () {
      return setItemToast(null);
    }, 4200);
  }
  function checkBulbError(pz, nextCells, idx) {
    var bulbs = placedBulbs(nextCells);
    var conf = window.Akari.conflicts(pz.w, pz.h, pz.walls, pz.numbers, bulbs);
    var isErr = conf.badBulbs.has(idx);
    if (!isErr) {
      var x = idx % pz.w,
        y = Math.floor(idx / pz.w);
      var nbs = [];
      if (x > 0) nbs.push(idx - 1);
      if (x < pz.w - 1) nbs.push(idx + 1);
      if (y > 0) nbs.push(idx - pz.w);
      if (y < pz.h - 1) nbs.push(idx + pz.w);
      for (var k = 0; k < nbs.length; k++) {
        if (conf.numState.get(nbs[k]) === 'over') {
          isErr = true;
          break;
        }
      }
    }
    if (isErr) errorCountRef.current += 1;
    return conf;
  }
  var P = puzzle ? arraysToSets(puzzle) : null;

  // ---------- 計時 ----------
  useEffect(function () {
    if (status === 'won' || mpRef.current.on && mpPhase === 'done') return;
    if (status !== 'playing' && !(mpRef.current.on && mpPhase === 'playing')) return;
    var tick = function tick() {
      if (startedAtRef.current) setElapsed(Math.max(0, Math.floor((Date.now() - startedAtRef.current) / 1000)));
    };
    tick();
    var iv = setInterval(tick, 500);
    return function () {
      return clearInterval(iv);
    };
  }, [status, mpPhase, mpOn]);

  // ---------- 產生（job 分片＋PlatGenerating） ----------
  function runJob(job, key, onDone, onAbort) {
    var token = ++genTokenRef.current;
    var shown = false;
    if (window.PlatGenerating) {
      window.PlatGenerating.begin(key, function () {
        if (genTokenRef.current === token) {
          genTokenRef.current++;
          if (onAbort) onAbort();
        }
      });
      shown = true;
    }
    var slice = function slice() {
      if (genTokenRef.current !== token) {
        if (shown) window.PlatGenerating.end();
        return;
      }
      var t0 = Date.now();
      var done = false;
      while (Date.now() - t0 < 40) {
        if (job.step()) {
          done = true;
          break;
        }
      }
      if (done) {
        if (shown) window.PlatGenerating.end();
        if (job.result) onDone(job.result);else if (onAbort) onAbort();
        return;
      }
      setTimeout(slice, 0);
    };
    setTimeout(slice, 0);
  }
  function applyPuzzle(p, daily, dateStr) {
    histReset();
    var arr = puzzleArrays(p);
    puzzleRef.current = arraysToSets(arr);
    setPuzzle(arr);
    setCells(new Array(p.w * p.h).fill(0));
    setIsDaily(!!daily);
    setDailyDate(dateStr || null);
    setStatus('ready');
    setElapsed(0);
    startedAtRef.current = null;
    setWinInfo(null);
    setZoom(1);
    zoomRef.current = 1;
    zoomModeIdxRef.current = 0;
    setZoomModeIdx(0);
    setScreen('game');
  }
  function startSolo(szId) {
    var spec = SIZES[szId] || SIZES[10];
    var slot = preGenRef.current;
    if (slot && slot.sizeId === spec.id && slot.puzzle) {
      preGenRef.current = null;
      preGenStatsRef.current.hits++;
      applyPuzzle(slot.puzzle, false, null);
      return;
    }
    if (slot && slot.sizeId === spec.id && slot.job) {
      // 認領在飛的預生成 job 續跑
      preGenRef.current = null;
      preGenStatsRef.current.hits++;
      runJob(slot.job, 'akari-gen', function (p) {
        return applyPuzzle(p, false, null);
      }, function () {
        return setScreen('home');
      });
      return;
    }
    if (slot) preGenRef.current = null;
    var seed = (Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0;
    var job = window.Akari.createGenerateJob(spec.w, spec.h, {
      wallTarget: spec.wallTarget,
      stripRatio: spec.stripRatio
    }, seed, 40);
    runJob(job, 'akari-gen', function (p) {
      return applyPuzzle(p, false, null);
    }, function () {
      return setScreen('home');
    });
  }
  function startDaily(ds) {
    var spec = SIZES[DAILY_SIZE];
    var seed = window.Akari.hashSeed('akari-daily-' + ds);
    var job = window.Akari.createGenerateJob(spec.w, spec.h, {
      wallTarget: spec.wallTarget,
      stripRatio: spec.stripRatio
    }, seed, 40);
    runJob(job, 'akari-daily', function (p) {
      return applyPuzzle(p, true, ds);
    }, function () {
      return setScreen('home');
    });
  }
  // 閒置預生成：主畫面停留 ≥1.5s 為「上次選的尺寸」預生一題（記憶體一格、命中即用、換尺寸作廢；對局中不跑）
  useEffect(function () {
    if (screen !== 'home') return;
    var t = setTimeout(function () {
      if (screenRef.current !== 'home') return;
      var spec = SIZES[sizeIdRef.current] || SIZES[10];
      var slot = preGenRef.current;
      if (slot && slot.sizeId === spec.id && (slot.puzzle || slot.job)) return;
      var seed = (Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0;
      var job = window.Akari.createGenerateJob(spec.w, spec.h, {
        wallTarget: spec.wallTarget,
        stripRatio: spec.stripRatio
      }, seed, 40);
      preGenRef.current = {
        sizeId: spec.id,
        job: job,
        puzzle: null
      };
      preGenStatsRef.current.jobs++;
      var drive = function drive() {
        var s2 = preGenRef.current;
        if (!s2 || s2.job !== job) return;
        if (screenRef.current !== 'home') {
          setTimeout(drive, 500);
          return;
        } // 對局中暫停（不 step）
        var t0 = Date.now();
        var done = false;
        while (Date.now() - t0 < 40) {
          if (job.step()) {
            done = true;
            break;
          }
        }
        if (done) {
          if (job.result && preGenRef.current && preGenRef.current.job === job) preGenRef.current = {
            sizeId: spec.id,
            job: null,
            puzzle: job.result
          };
          return;
        }
        setTimeout(drive, 0);
      };
      setTimeout(drive, 0);
    }, 1500);
    return function () {
      return clearTimeout(t);
    };
  }, [screen, sizeId]);

  // ---------- 遊玩 ----------
  function placedBulbs(cs) {
    var s = new Set();
    for (var i = 0; i < cs.length; i++) if (cs[i] === 1 || cs[i] === 3) s.add(i);
    return s;
  } // 3＝禮物鎖定燈（計入放燈）
  function doWin(secs) {
    try {
      platAudio().play('complete');
    } catch (e) {}
    setTimeout(function () {
      try {
        platAudio().play('win');
      } catch (e) {}
    }, 350);
    if (isDaily && dailyDate) {
      var rec = readDailyRecords();
      if (rec[dailyDate] == null || secs < rec[dailyDate]) {
        rec[dailyDate] = secs;
        platSave().write('akari_daily_records', rec);
      }
      if (dailyDate === todayStr()) {
        var st = readDailyStreak();
        if (st.last !== dailyDate) {
          var next = st.last === shiftDate(dailyDate, -1) ? {
            last: dailyDate,
            count: (st.count || 0) + 1
          } : {
            last: dailyDate,
            count: 1
          };
          platSave().write('akari_daily_streak', next);
          setStreakInfo(next);
        }
      }
    }
    setWinInfo({
      secs: secs,
      isDaily: isDaily,
      dateStr: dailyDate
    });
  }
  // ---------- 合作模式核心：ACT（來賓→房主）/ DO（房主→全場）逐動作同步 ----------
  function coopAct(idx, v, noHist) {
    if (mpRef.current.isHost) coopApply(idx, v, myId, false, noHist);else mpSend({
      type: 'AKARI_ACT',
      idx: idx,
      v: v,
      uid: myId,
      noHist: noHist ? 1 : 0
    });
  }
  function coopApply(idx, v, uid, remote, noHist) {
    var pz = puzzleRef.current;
    if (!pz || pz.walls.has(idx)) return;
    if (v !== 0 && v !== 1 && v !== 2) return;
    if (mpRef.current.phase !== 'playing' || coopWonRef.current) return;
    var prev = cellsRef.current[idx];
    if (prev === v) return;
    var next = cellsRef.current.slice();
    next[idx] = v;
    cellsRef.current = next;
    setCells(next);
    if (v === 1 && uid === myId) checkBulbError(pz, next, idx);
    var no = ownersRef.current.slice();
    while (no.length < next.length) no.push('');
    no[idx] = v === 0 ? '' : uid;
    ownersRef.current = no;
    setOwners(no);
    if (uid === myId && !noHist) {
      coopHistRef.current.past.push({
        gid: actGidRef.current,
        idx: idx,
        prev: prev,
        v: v
      });
      if (coopHistRef.current.past.length > 400) coopHistRef.current.past.splice(0, 100);
      coopHistRef.current.future = [];
    }
    if (mpRef.current.isHost && !remote) hostBroadcast({
      type: 'AKARI_DO',
      idx: idx,
      v: v,
      uid: uid,
      noHist: noHist ? 1 : 0
    });
    setHistVer(function (x) {
      return x + 1;
    });
    if (window.Akari.isSolved(pz.w, pz.h, pz.walls, pz.numbers, placedBulbs(next))) coopWin();else if (mpRef.current.isHost) saveResume();
  }
  function coopWin() {
    if (coopWonRef.current) return;
    var ms = Math.max(0, Date.now() - mpRef.current.startAt);
    coopWonRef.current = ms;
    setCoopWonMs(ms);
    if (!iAmSpecRef.current) {
      setStatus('won');
      statusRef.current = 'won';
    }
    if (mpRef.current.isHost) {
      hostBroadcast({
        type: 'AKARI_COOP_WIN',
        ms: ms
      });
      saveResume();
    }
    try {
      platAudio().play('win');
    } catch (e) {}
    ;
  }
  function coopTap(idx) {
    if (mpRef.current.phase !== 'playing' || coopWonRef.current || iAmSpecRef.current) return;
    var cur = cellsRef.current[idx];
    var md = modeRef.current;
    actGidRef.current++;
    if (md === 'draft') {
      if (cur !== 0) return;
      var has = coopDraftRef.current.has(idx);
      if (has) coopDraftRef.current["delete"](idx);else coopDraftRef.current.add(idx);
      coopHistRef.current.past.push({
        gid: actGidRef.current,
        draft: true,
        idx: idx,
        prev: has
      });
      coopHistRef.current.future = [];
      bumpCoop();
      return;
    }
    var v;
    if (md === 'cross') {
      if (cur === 0) v = 2;else if (cur === 2) v = 0;else return;
    } else if (coopDraftRef.current.has(idx) && cur === 0) {
      coopDraftRef.current["delete"](idx);
      bumpCoop();
      v = 1;
    } else v = (cur + 1) % 3;
    coopAct(idx, v);
  }
  function coopUndo() {
    var H = coopHistRef.current;
    if (!H.past.length) return;
    var gid = H.past[H.past.length - 1].gid;
    var group = [];
    while (H.past.length && H.past[H.past.length - 1].gid === gid) group.push(H.past.pop());
    var applied = [];
    group.forEach(function (en) {
      if (en.draft) {
        if (en.prev) coopDraftRef.current.add(en.idx);else coopDraftRef.current["delete"](en.idx);
        applied.push(en);
        return;
      }
      if (cellsRef.current[en.idx] === en.v) {
        coopAct(en.idx, en.prev, true);
        applied.push(en);
      } // 被夥伴改過的動作跳過（只撤自己的、且現值仍是自己放的）
    });
    if (applied.length) H.future.push({
      gid: gid,
      entries: applied
    });
    bumpCoop();
  }
  function coopRedo() {
    var H = coopHistRef.current;
    if (!H.future.length) return;
    var g = H.future.pop();
    actGidRef.current++;
    g.entries.forEach(function (en) {
      if (en.draft) {
        if (en.prev) coopDraftRef.current["delete"](en.idx);else coopDraftRef.current.add(en.idx);
        H.past.push({
          gid: actGidRef.current,
          draft: true,
          idx: en.idx,
          prev: en.prev
        });
        return;
      }
      if (cellsRef.current[en.idx] === en.prev) {
        coopAct(en.idx, en.v, true);
        H.past.push({
          gid: actGidRef.current,
          idx: en.idx,
          prev: en.prev,
          v: en.v
        });
      }
    });
    bumpCoop();
  }
  function applyCells(next) {
    var pz = puzzleRef.current;
    if (!pz) return;
    setCells(next);
    cellsRef.current = next;
    if (mpRef.current.on) {
      mpAfterCells(next);
      return;
    } // 多人：同步/里程碑/禮物/完賽走 MP 路徑
    if (statusRef.current === 'ready') {
      setStatus('playing');
      statusRef.current = 'playing';
      startedAtRef.current = Date.now();
    }
    if (statusRef.current === 'playing') {
      var bulbs = placedBulbs(next);
      if (window.Akari.isSolved(pz.w, pz.h, pz.walls, pz.numbers, bulbs)) {
        setStatus('won');
        statusRef.current = 'won';
        var secs = startedAtRef.current ? Math.floor((Date.now() - startedAtRef.current) / 1000) : 0;
        setElapsed(secs);
        doWin(secs);
      }
    }
  }
  function cycleCell(idx) {
    if (statusRef.current === 'won') return;
    if (mpRef.current.on && (mpRef.current.phase !== 'playing' || iAmSpecRef.current || outcomeRef.current)) return;
    var pz = puzzleRef.current;
    if (!pz || pz.walls.has(idx)) return;
    var cur = cellsRef.current[idx];
    if (isCoop()) {
      coopTap(idx);
      return;
    }
    if (cur === 3) return; // 鎖定燈不可點掉
    var nv;
    if (modeRef.current === 'draft') {
      // 草稿模式只動草稿層：空格→草稿燈、草稿燈→移除；真燈/叉不動（叉經塗叉模式或鉛筆循環處理）
      if (cur === 0) nv = 4;else if (cur === 4) nv = 0;else return;
    } else if (modeRef.current === 'cross') nv = cur === 2 ? 0 : cur === 0 ? 2 : cur;else if (cur === 4) nv = 1; // 鉛筆模式點草稿燈→一擊直接轉真燈（數橋「切回鉛筆點虛線變實線」刻意設計，比照保留）
    else nv = (cur + 1) % 3;
    if (nv === cur) return;
    histPush(cellsRef.current);
    var next = cellsRef.current.slice();
    next[idx] = nv;
    if (nv === 1) {
      newBulbRef.current = idx;
      var conf = checkBulbError(pz, next, idx);
      try {
        platAudio().play(conf.badBulbs.has(idx) ? 'error' : 'place');
      } catch (e) {}
    }
    applyCells(next);
  }
  function paintCross(idx) {
    // 拖曳塗記：草稿模式塗草稿燈（4）、其餘模式塗叉（2）；只塗空格
    if (statusRef.current === 'won') return;
    if (mpRef.current.on && (mpRef.current.phase !== 'playing' || iAmSpecRef.current || outcomeRef.current)) return;
    var pz = puzzleRef.current;
    if (!pz || pz.walls.has(idx)) return;
    if (cellsRef.current[idx] !== 0) return; // 燈/叉/鎖定燈/草稿都不覆寫
    if (isCoop()) {
      // 合作拖曳：草稿塗本地層、叉走 ACT 同步（同手勢同 gid，undo 一程一步）
      if (modeRef.current === 'draft') {
        if (!coopDraftRef.current.has(idx)) {
          coopDraftRef.current.add(idx);
          coopHistRef.current.past.push({
            gid: actGidRef.current,
            draft: true,
            idx: idx,
            prev: false
          });
          coopHistRef.current.future = [];
          bumpCoop();
        }
      } else coopAct(idx, 2);
      return;
    }
    var next = cellsRef.current.slice();
    next[idx] = modeRef.current === 'draft' ? 4 : 2;
    applyCells(next);
  }
  // 輸入管線（比照地雷）：down 記格＋tracker；move 超 slop 且起手為空格 → 轉塗叉拖曳（elementFromPoint 命中格）；
  // up 在按下格結算 tap（漂移 ≤22px）；click 為鍵盤/程式備援（先過全域抑制窗）
  function onCellDown(idx, e) {
    var trk = platTapNew({
      slop: 22,
      suppressMs: 500
    });
    if (e && typeof e.clientX === 'number') trk.down(e.clientX, e.clientY, Date.now());
    downRef.current = {
      idx: idx,
      trk: trk,
      painting: false,
      scrollIntent: false,
      downT: Date.now(),
      downX: e && typeof e.clientX === 'number' ? e.clientX : 0,
      downY: e && typeof e.clientY === 'number' ? e.clientY : 0,
      lastX: e && typeof e.clientX === 'number' ? e.clientX : 0,
      lastY: e && typeof e.clientY === 'number' ? e.clientY : 0,
      lastT: Date.now(),
      isMouse: !!(e && e.pointerType === 'mouse')
    };
  }
  // 塗叉 vs 捲動分流（2026-11-21 項3，比照數橋「拖曳絕不能和捲動衝突」站規）：
  // 觸控手勢在越過 slop 的那一刻用「按下時長＋瞬時速度」判定意圖——快滑（<90ms 已越 slop、或速度 ≥0.55px/ms）
  // 視為捲動意圖，本次手勢整程不塗、放行容器原生捲動；慢速刻意拖曳才開始塗。滑鼠不分流（無拖曳捲動語意）。
  // 瀏覽器接管捲動會發 pointercancel → 清 downRef，防殘留手勢在下一次觸碰前誤塗（onBoardMove 另有 buttons 守衛）。
  function onBoardCancel() {
    downRef.current = null;
  }
  function onBoardMove(e) {
    var d = downRef.current;
    if (!d || !e || typeof e.clientX !== 'number') return;
    if (e.buttons === 0) {
      downRef.current = null;
      return;
    }
    var now = Date.now();
    var vel = 0;
    if (d.lastT && now > d.lastT) vel = Math.hypot(e.clientX - d.lastX, e.clientY - d.lastY) / (now - d.lastT);
    var dx = e.clientX - d.lastX,
      dy = e.clientY - d.lastY;
    d.lastX = e.clientX;
    d.lastY = e.clientY;
    d.lastT = now;
    if (d.scrollIntent) {
      // 格子是 touch-none、瀏覽器不代勞捲動 → 比照數橋手動 pan：以指標位移直接捲容器
      var cont = e.currentTarget;
      if (cont) {
        cont.scrollLeft -= dx;
        cont.scrollTop -= dy;
      }
      return;
    }
    if (!d.painting) {
      var r = d.trk.move ? d.trk.move(e.clientX, e.clientY) : {
        dragging: false
      };
      if (!r.dragging) return;
      if (!d.isMouse && (now - d.downT < 90 || vel >= 0.55)) {
        // 判定捲動意圖：先把累積位移一次捲掉（手感不跳），之後逐幀跟隨
        d.scrollIntent = true;
        var _cont = e.currentTarget;
        if (_cont) {
          _cont.scrollLeft -= e.clientX - d.downX;
          _cont.scrollTop -= e.clientY - d.downY;
        }
        return;
      }
      var pz = puzzleRef.current;
      if (pz && cellsRef.current[d.idx] === 0 && !pz.walls.has(d.idx)) {
        d.painting = true;
        if (isCoop()) actGidRef.current++;else histPush(cellsRef.current);
        paintCross(d.idx);
      } // 一整程拖曳＝一個歷史單位：起手推一次（coop 改開新 gid 分組）
      else return;
    }
    if (d.painting) {
      var el = document.elementFromPoint(e.clientX, e.clientY);
      if (el && el.dataset && el.dataset.cell != null) paintCross(Number(el.dataset.cell));
    }
  }
  function onCellUp(idx, e) {
    var d = downRef.current;
    downRef.current = null;
    if (!d) return;
    if (d.painting) {
      supTrk().markSuppress(Date.now());
      return;
    }
    var isTap = true;
    if (d.trk && d.trk.active() && e && typeof e.clientX === 'number') {
      var r = d.trk.up(e.clientX, e.clientY, Date.now());
      isTap = r.type === 'tap';
    }
    if (!isTap) return;
    supTrk().markSuppress(Date.now());
    cycleCell(d.idx);
  }
  function onCellClick(idx) {
    if (supTrk().shouldSuppressClick(Date.now(), idx)) {
      supTrk().clearSuppress();
      return;
    }
    cycleCell(idx);
  }

  // ---------- 多人競速（比照地雷：房主權威名單/里程碑仲裁、來賓中繼） ----------
  function platTimeOffset() {
    try {
      return window.__PLAT_NET && window.__PLAT_NET.timeOffset || 0;
    } catch (e) {
      return 0;
    }
  }
  function myPlayer() {
    return playersRef.current.find(function (p) {
      return p.id === myId;
    }) || null;
  }
  function iAmSpec() {
    var mp = myPlayer();
    return !!mp && !!mp.spectator;
  }
  function itemsLive() {
    return mpRef.current.on && mpRef.current.mode !== 'coop' && mpRef.current.itemsAllow;
  } // v1.85.0 合作無道具（模式守衛＋launch 政策雙層）
  function progOf(uid) {
    var g = godRef.current[uid];
    return g ? g.progress || 0 : 0;
  }
  function unfinishedRacers() {
    return playersRef.current.filter(function (p) {
      if (p.spectator || p.pending) return false;
      if (p.id === myId) return !outcomeRef.current;
      var g = godRef.current[p.id];
      return !g || g.state === 'playing';
    });
  }
  function amLastOne() {
    var u = unfinishedRacers();
    return u.length === 1 && u[0].id === myId && playersRef.current.filter(function (p) {
      return !p.spectator && !p.pending;
    }).length > 1;
  }
  function pickWeighted(list, wfn) {
    var tot = 0;
    var ws = list.map(function (p) {
      var w = Math.max(0.0001, wfn(p));
      tot += w;
      return w;
    });
    var r = Math.random() * tot;
    for (var i = 0; i < list.length; i++) {
      r -= ws[i];
      if (r <= 0) return list[i];
    }
    return list[list.length - 1];
  }
  function hostBroadcast(msg, exceptConn) {
    connsRef.current.forEach(function (c) {
      if (c !== exceptConn && c.open) {
        try {
          c.send(msg);
        } catch (e) {}
      }
    });
  }
  function mpSend(msg) {
    if (mpRef.current.isHost) hostBroadcast(msg);else if (hostConnRef.current && hostConnRef.current.open) {
      try {
        hostConnRef.current.send(msg);
      } catch (e) {}
    }
  }
  function sendItemMsg(m) {
    if (mpRef.current.isHost) {
      hostBroadcast(m);
      processItemMsg(m);
    } else mpSend(m);
  }
  function cleanupMp() {
    histReset();
    ownersRef.current = [];
    setOwners([]);
    coopDraftRef.current = new Set();
    coopHistRef.current = {
      past: [],
      future: []
    };
    coopWonRef.current = 0;
    setCoopWonMs(0);
    if (cdIvRef.current) {
      clearInterval(cdIvRef.current);
      cdIvRef.current = null;
    }
    if (autoIvRef.current) {
      clearInterval(autoIvRef.current);
      autoIvRef.current = null;
    }
    if (autoFireIvRef.current) {
      clearInterval(autoFireIvRef.current);
      autoFireIvRef.current = null;
    }
    if (peerRef.current) {
      try {
        peerRef.current.destroy();
      } catch (e) {}
      peerRef.current = null;
    }
    connsRef.current = [];
    hostConnRef.current = null;
    mpRef.current.on = false;
    mpRef.current.phase = 'waiting';
    setMpOn(false);
    setMpPhase('waiting');
    setPlayersBoth([]);
    godRef.current = {};
    setGodBoards({});
    setRaceFinal(null);
    finalRef.current = null;
    setMyOutcome(null);
    outcomeRef.current = null;
    setViewMyBoard(false);
    setCdNum(null);
    iAmSpecRef.current = false;
    itemsRef.current = {
      trap: 0
    };
    setMyItems({
      trap: 0
    });
    giftCreditRef.current = 0;
    milestoneRef.current = 0;
    countedWallsRef.current = {};
    lastOneDoneRef.current = false;
    errorCountRef.current = 0;
    itemHitsRef.current = 0;
    setOutageUntil(0);
    outageRef.current = 0;
    dismissRef.current = null;
    setSpecUid(null);
  }
  // 數字牆「正確滿足」：相鄰燈數＝數字，且相鄰燈全是解答燈（規格第 5 節禮物額度來源）
  function correctWallsNow(cs) {
    var pz = puzzleRef.current;
    if (!pz) return [];
    var bulbs = placedBulbs(cs),
      out = [];
    pz.numbers.forEach(function (num, wi) {
      if (num === 0) return;
      var x = wi % pz.w,
        y = Math.floor(wi / pz.w);
      var nb = [];
      if (x > 0) nb.push(wi - 1);
      if (x < pz.w - 1) nb.push(wi + 1);
      if (y > 0) nb.push(wi - pz.w);
      if (y < pz.h - 1) nb.push(wi + pz.w);
      var cnt = 0,
        allSol = true;
      nb.forEach(function (j) {
        if (bulbs.has(j)) {
          cnt++;
          if (!pz.solution.has(j)) allSol = false;
        }
      });
      if (cnt === num && allSol) out.push(wi);
    });
    return out;
  }
  function akariResumeKey() {
    return 'akari_resume_' + (mpRef.current.code || '') + '_' + myId;
  }
  function saveResume() {
    if (!mpRef.current.on || iAmSpecRef.current || outcomeRef.current || mpRef.current.phase !== 'playing') return;
    if (!puzzleRef.current || !mpRef.current.seed) return;
    platSave().write(akariResumeKey(), {
      seed: mpRef.current.seed,
      sizeId: mpRef.current.sizeId,
      startAt: mpRef.current.startAt,
      cells: cellsRef.current.join(''),
      items: {
        trap: itemsRef.current.trap || 0
      },
      giftCredit: giftCreditRef.current,
      milestone: milestoneRef.current,
      countedWalls: Object.keys(countedWallsRef.current).map(Number),
      ts: Date.now(),
      mode: isCoop() ? 'coop' : 'race',
      owners: isCoop() ? ownersRef.current : undefined,
      drafts: isCoop() ? Array.from(coopDraftRef.current) : undefined
    });
  }
  function loadResumeAny() {
    try {
      return platSave().read(akariResumeKey(), {
        fallback: null,
        validate: function validate(p) {
          return !!p && typeof p.seed === 'number' && typeof p.cells === 'string';
        }
      });
    } catch (e) {
      return null;
    }
  }
  // ----- 競速同步：進度小訊息＋god 快照節流＋里程碑逐格補報＋禮物額度 -----
  function raceSync(next) {
    var pz = puzzleRef.current;
    if (!pz) return;
    var bulbs = placedBulbs(next);
    var prog = window.Akari.progressOf(pz.solution, bulbs);
    godSet(myId, {
      progress: prog
    });
    var pi = Math.floor(prog * 100);
    if (pi !== lastProgRef.current) {
      lastProgRef.current = pi;
      var tmsP = mpRef.current.startAt ? Math.max(0, Date.now() - mpRef.current.startAt) : 0;
      mpSend({
        type: 'AKARI_PROGRESS',
        uid: myId,
        progress: prog,
        timeMs: tmsP,
        errorCount: errorCountRef.current,
        itemHits: itemHitsRef.current
      });
    }
    // 里程碑只認「自己放的」正確燈（不含禮物鎖定燈）：一盞燈≈10% 進度（7×7），禮物燈若也鑄里程碑會自我連鎖（禮物→里程碑→禮物…數秒完賽雙邊，實測抓到）；官方進度/完賽仍計全部正確燈
    var selfCorrect = 0;
    for (var si = 0; si < next.length; si++) if (next[si] === 1 && pz.solution.has(si)) selfCorrect++;
    var selfProg = pz.solution.size ? selfCorrect / pz.solution.size : 0;
    var band = Math.floor(selfProg * 20); // 每 5% 一格
    while (milestoneRef.current < band) {
      milestoneRef.current++;
      if (mpRef.current.isHost) hostHandleMilestone(myId);else mpSend({
        type: 'AKARI_MILESTONE',
        uid: myId
      });
    }
    if (itemsLive()) {
      var gained = false;
      correctWallsNow(next).forEach(function (wi) {
        if (!countedWallsRef.current[wi]) {
          countedWallsRef.current[wi] = 1;
          giftCreditRef.current += 0.5;
          gained = true;
        }
      });
      if (gained) trySendGift();
    }
    var now = Date.now();
    if (now - lastStateRef.current > 800) {
      lastStateRef.current = now;
      var cs = next.map(function (v) {
        return v === 4 ? 0 : v;
      }).join('');
      godSet(myId, {
        cells: cs
      });
      mpSend({
        type: 'AKARI_STATE',
        uid: myId,
        cells: cs,
        progress: prog
      });
    } // 草稿不同步給對手：同步字串剝 4→0（本地 saveResume 保留原值）
    saveResume();
  }
  function mpAfterCells(next) {
    if (mpRef.current.phase !== 'playing' || iAmSpecRef.current || outcomeRef.current) return;
    var pz = puzzleRef.current;
    if (!pz) return;
    var bulbs = placedBulbs(next);
    if (window.Akari.isSolved(pz.w, pz.h, pz.walls, pz.numbers, bulbs)) {
      mpFinish(next);
      return;
    }
    raceSync(next);
  }
  function mpFinish(next) {
    outcomeRef.current = 'finished';
    setMyOutcome('finished');
    setStatus('won');
    statusRef.current = 'won';
    var tms = Math.max(0, Date.now() - mpRef.current.startAt);
    setElapsed(Math.floor(tms / 1000));
    try {
      platAudio().play('complete');
    } catch (e) {}
    setTimeout(function () {
      try {
        platAudio().play('win');
      } catch (e) {}
    }, 350);
    var cs = next.map(function (v) {
      return v === 4 ? 0 : v;
    }).join('');
    var errsF = errorCountRef.current,
      hitsF = itemHitsRef.current;
    godSet(myId, {
      state: 'finished',
      timeMs: tms,
      progress: 1,
      cells: cs,
      errorCount: errsF,
      itemHits: hitsF
    });
    mpSend({
      type: 'AKARI_STATE',
      uid: myId,
      cells: cs,
      progress: 1
    });
    mpSend({
      type: 'AKARI_FINISH',
      uid: myId,
      timeMs: tms,
      errorCount: errsF,
      itemHits: hitsF
    });
    if (typeof window !== 'undefined' && window.__PLAT_REPORT_STATS) window.__PLAT_REPORT_STATS({
      game: 'akari',
      timeMs: tms,
      errors: errsF,
      itemHits: hitsF,
      outcome: 'finished'
    });
    itemSay('🏁 你完賽了！自動轉觀戰，看大家的盤面');
    checkRaceEnd();
  }
  // ----- 道具（房主仲裁里程碑；禮物即時生效；斷電純視覺） -----
  function hostHandleMilestone(fromUid) {
    if (!mpRef.current.isHost || !itemsLive()) return;
    if (Date.now() - (mpRef.current.startAt || 0) < (mpRef.current.itemDelay || 0) * 1000) return; // 延遲內跨的里程碑不發（比照地雷/數獨）
    var pool = unfinishedRacers();
    if (!pool.length) return;
    if (pool.length === 1) {
      sendItemMsg({
        type: 'AKARI_GIFT',
        uid: myId,
        fromUid: fromUid,
        fromName: '里程碑',
        toUid: pool[0].id
      });
      return;
    } // 只剩一人：里程碑直接發禮物
    // 種類以「里程碑達成者」自己的進度 p 擲骰（定版公式：禮物 (1−p)²+0.1／陷阱 p²+0.1）——落後者多拿禮物線、領先者多拿陷阱（與數獨武器/禮物同語意；若以收禮者 p 擲，收禮者恆為弱者、陷阱永遠擲不出）
    var pe = progOf(fromUid);
    var giftW = Math.pow(1 - pe, 2) + 0.1,
      trapW = Math.pow(pe, 2) + 0.1;
    if (Math.random() < giftW / (giftW + trapW)) {
      var tgt = pickWeighted(pool, function (p) {
        return Math.pow(1 - progOf(p.id), 2) + 0.1;
      }); // 禮物送給較弱者（扶弱加權；可為達成者自己）
      sendItemMsg({
        type: 'AKARI_GIFT',
        uid: myId,
        fromUid: fromUid,
        fromName: '里程碑',
        toUid: tgt.id
      });
    } else {
      sendItemMsg({
        type: 'AKARI_GRANT',
        uid: myId,
        toUid: fromUid,
        item: 'trap'
      }); // 陷阱進達成者的庫存，由他發動
    }
  }
  function processItemMsg(m) {
    if (m.type === 'AKARI_GRANT' && m.toUid === myId) applyItemGrant(m.item);else if (m.type === 'AKARI_GIFT' && m.toUid === myId) {
      applyGiftEffect(m.fromName || '');
      try {
        if (window.PlatFly) window.PlatFly.fly(window.PlatFly.byUid('akari', m.fromUid), window.PlatFly.me('akari'), '🎁');
      } catch (e) {}
    } else if (m.type === 'AKARI_HIT' && m.toUid === myId) applyOutage(m.fromName || '');
    saveResume();
  }
  function applyItemGrant(item) {
    if (!itemsLive() || outcomeRef.current || iAmSpecRef.current) return;
    if (item === 'gift') {
      applyGiftEffect('里程碑');
      return;
    }
    if (amLastOne()) {
      applyGiftEffect('');
      itemSay('🏁 只剩你一人，里程碑陷阱自動轉成禮物！');
      return;
    }
    var ni = {
      trap: (itemsRef.current.trap || 0) + 1
    };
    itemsRef.current = ni;
    setMyItems(ni);
    try {
      platAudio().play('star');
    } catch (e) {}
    itemSay('🎁 里程碑道具：⚡ 斷電陷阱 ×' + ni.trap + (ni.trap >= 3 ? '（集滿 3 自動發動！）' : ''));
    maybeAutoFire();
  }
  function giftCandidates() {
    var pz = puzzleRef.current;
    if (!pz) return [];
    var out = [];
    pz.solution.forEach(function (i) {
      var c = cellsRef.current[i];
      if (c === 0 || c === 2) out.push(i);
    });
    return out;
  }
  function applyGiftEffect(fromName) {
    if (!itemsLive() || outcomeRef.current || iAmSpecRef.current || mpRef.current.phase !== 'playing') return;
    var cand = giftCandidates();
    if (!cand.length) {
      itemSay('🎁 禮物落空：正確位置都已經放好燈了');
      return;
    }
    var idx = cand[Math.floor(Math.random() * cand.length)];
    var next = cellsRef.current.slice();
    next[idx] = 3; // 鎖定燈（不可移除）
    try {
      platAudio().play('gift');
    } catch (e) {}
    itemSay(fromName === '里程碑' ? '🎁 里程碑禮物：一盞燈已幫你放好並鎖定！' : '🎁 ' + (fromName ? fromName + ' 送的禮物' : '禮物') + '：一盞燈已幫你放好並鎖定！');
    applyCells(next);
  }
  function trySendGift() {
    if (!itemsLive() || outcomeRef.current || iAmSpecRef.current || mpRef.current.phase !== 'playing') return;
    if (Date.now() - (mpRef.current.startAt || 0) < (mpRef.current.itemDelay || 0) * 1000) return; // 延遲內先存額度
    var _loop = function _loop() {
        var myP = progOf(myId);
        var weaker = unfinishedRacers().filter(function (p) {
          return p.id !== myId && progOf(p.id) < myP;
        });
        if (!weaker.length) return {
          v: void 0
        }; // 沒有較弱的對象就存著
        var tgt = pickWeighted(weaker, function (p) {
          return Math.sqrt((myP - progOf(p.id)) * 100 + 1);
        });
        giftCreditRef.current -= 1;
        sendItemMsg({
          type: 'AKARI_GIFT',
          uid: myId,
          fromUid: myId,
          fromName: (myPlayer() || {}).name || '',
          toUid: tgt.id
        });
        try {
          if (window.PlatFly) window.PlatFly.fly(window.PlatFly.me('akari'), window.PlatFly.byUid('akari', tgt.id), '🎁');
        } catch (e) {}
        // 送出不提示（比照地雷：避免間接洩漏自己剛滿足了數字牆）
      },
      _ret;
    while (giftCreditRef.current >= 1) {
      _ret = _loop();
      if (_ret) return _ret.v;
    }
  }
  function fireTrap() {
    if (!itemsLive() || outcomeRef.current || iAmSpecRef.current) return;
    if ((itemsRef.current.trap || 0) <= 0) return;
    var tgts = unfinishedRacers().filter(function (p) {
      return p.id !== myId;
    });
    if (!tgts.length) {
      itemSay('目前沒有可斷電的對手');
      return;
    }
    var tgt = pickWeighted(tgts, function (p) {
      return Math.pow(progOf(p.id), 2) + 0.1;
    }); // 攻擊權重（打強者）定版公式
    var ni = {
      trap: itemsRef.current.trap - 1
    };
    itemsRef.current = ni;
    setMyItems(ni);
    itemHitsRef.current += 1;
    sendItemMsg({
      type: 'AKARI_HIT',
      uid: myId,
      fromUid: myId,
      fromName: (myPlayer() || {}).name || '',
      toUid: tgt.id,
      kind: 'outage'
    });
    itemSay('⚡ 已讓 ' + tgt.name + ' 斷電 5 秒！');
  }
  function maybeAutoFire() {
    if (autoFireIvRef.current) return;
    if ((itemsRef.current.trap || 0) < 3) return;
    try {
      platAudio().play('star');
    } catch (e) {}
    autoFireIvRef.current = setInterval(function () {
      var hasTgt = unfinishedRacers().some(function (p) {
        return p.id !== myId;
      });
      if ((itemsRef.current.trap || 0) <= 0 || !hasTgt || outcomeRef.current || !itemsLive()) {
        clearInterval(autoFireIvRef.current);
        autoFireIvRef.current = null;
        return;
      }
      fireTrap();
    }, 550);
  }
  function tryConvertLastOne() {
    if (lastOneDoneRef.current || !itemsLive()) return;
    if (!amLastOne()) return;
    lastOneDoneRef.current = true;
    var held = itemsRef.current.trap || 0;
    if (held > 0) {
      itemsRef.current = {
        trap: 0
      };
      setMyItems({
        trap: 0
      });
      itemSay('🏁 只剩你一人，未用的斷電陷阱全部轉成禮物！');
      for (var i = 0; i < held; i++) setTimeout(function () {
        return applyGiftEffect('');
      }, 550 * (i + 1));
    }
  }
  function applyOutage(fromName) {
    if (!itemsLive() || outcomeRef.current || iAmSpecRef.current) return;
    if (amLastOne()) {
      applyGiftEffect('');
      itemSay('🏁 只剩你一人，' + (fromName || '對手') + ' 的斷電自動轉成禮物！');
      return;
    }
    var until = Date.now() + 5000;
    outageRef.current = until;
    setOutageUntil(until);
    try {
      platAudio().play('error');
    } catch (e) {}
    itemSay('⚡ ' + (fromName || '對手') + ' 讓你斷電 5 秒！燈都還在，只是光暈暫時消失');
  }
  function checkRaceEnd() {
    if (finalRef.current || !mpRef.current.on) return;
    var racers = playersRef.current.filter(function (p) {
      return !p.spectator && !p.pending;
    });
    if (!racers.length) return;
    var allDone = racers.every(function (p) {
      if (p.offline) return true;
      var g = godRef.current[p.id];
      return g && g.state === 'finished';
    });
    if (!allDone) return;
    var fins = [],
      rest = [];
    racers.forEach(function (p) {
      var g = godRef.current[p.id] || {
        progress: 0,
        state: 'playing'
      };
      var e = {
        key: p.id,
        name: p.name,
        color: p.color,
        isMe: p.id === myId,
        uid: p.id,
        g: g,
        offline: !!p.offline
      };
      if (g.state === 'finished') fins.push(e);else rest.push(e);
    });
    fins.sort(function (a, b) {
      return (a.g.timeMs || 0) - (b.g.timeMs || 0);
    });
    rest.sort(function (a, b) {
      return (b.g.progress || 0) - (a.g.progress || 0);
    });
    var entries = fins.concat(rest).map(function (e) {
      return {
        key: e.key,
        name: e.name,
        color: e.color,
        isMe: e.isMe,
        right: e.g.state === 'finished' ? '⏱ ' + fmtMS(e.g.timeMs || 0) : '未完成・' + Math.floor((e.g.progress || 0) * 100) + '%'
      };
    });
    var fin = {
      entries: entries,
      winnerUid: fins.length ? fins[0].key : null
    };
    finalRef.current = fin;
    setRaceFinal(fin);
    mpRef.current.phase = 'done';
    setMpPhase('done');
  }

  // ----- 開局／連線（房主種子開局；同 seed 全端同題——引擎確定性） -----
  function derivePuzzle(seed, szId) {
    var spec = SIZES[szId] || SIZES[10];
    var sd = seed >>> 0;
    for (var t = 0; t < 6; t++) {
      var p = window.Akari.generate(spec.w, spec.h, {
        wallTarget: spec.wallTarget,
        stripRatio: spec.stripRatio
      }, sd);
      if (p) return {
        puzzle: p,
        seed: sd
      };
      sd = sd + 1 >>> 0;
    }
    return null;
  }
  function applyMpPuzzle(p, startAt) {
    histReset();
    var arr = puzzleArrays(p);
    puzzleRef.current = arraysToSets(arr);
    setPuzzle(arr);
    setCells(new Array(p.w * p.h).fill(0));
    cellsRef.current = new Array(p.w * p.h).fill(0);
    setIsDaily(false);
    setDailyDate(null);
    setStatus('ready');
    statusRef.current = 'ready';
    startedAtRef.current = startAt;
    setElapsed(0);
    setWinInfo(null);
    setZoom(1);
    zoomRef.current = 1;
    zoomModeIdxRef.current = 0;
    setZoomModeIdx(0);
    setScreen('game');
  }
  function startMatchLocal(seed, szId, startAt) {
    startAt = startAt - platTimeOffset();
    var d = derivePuzzle(seed, szId);
    if (!d) return;
    mpRef.current.seed = d.seed;
    mpRef.current.sizeId = szId;
    mpRef.current.startAt = startAt;
    mpRef.current.phase = 'countdown';
    setRaceFinal(null);
    finalRef.current = null;
    setMyOutcome(null);
    outcomeRef.current = null;
    setViewMyBoard(false);
    godRef.current = {};
    setGodBoards({});
    dismissRef.current = null;
    setSpecUid(null);
    itemsRef.current = {
      trap: 0
    };
    setMyItems({
      trap: 0
    });
    giftCreditRef.current = 0;
    milestoneRef.current = 0;
    countedWallsRef.current = {};
    lastOneDoneRef.current = false;
    lastProgRef.current = -1;
    lastStateRef.current = 0;
    errorCountRef.current = 0;
    itemHitsRef.current = 0;
    ownersRef.current = [];
    setOwners([]);
    coopDraftRef.current = new Set();
    coopHistRef.current = {
      past: [],
      future: []
    };
    coopWonRef.current = 0;
    setCoopWonMs(0);
    setOutageUntil(0);
    outageRef.current = 0;
    setMyReadySt(false);
    myReadyRef.current = false;
    var spec2 = iAmSpec();
    iAmSpecRef.current = spec2;
    if (!spec2) applyMpPuzzle(d.puzzle, startAt);else {
      var arrS = puzzleArrays(d.puzzle);
      puzzleRef.current = arraysToSets(arrS);
      setPuzzle(arrS);
      setCells([]);
      cellsRef.current = [];
      startedAtRef.current = startAt;
      setElapsed(0);
      setScreen('game');
    } // 觀戰者留題目給觀戰盤面渲染（自己不下場）
    setMpPhase('countdown');
    if (cdIvRef.current) clearInterval(cdIvRef.current);
    cdIvRef.current = setInterval(function () {
      var rem = startAt - Date.now();
      if (rem <= 0) {
        clearInterval(cdIvRef.current);
        cdIvRef.current = null;
        setCdNum('GO!');
        setTimeout(function () {
          return setCdNum(null);
        }, 650);
        mpRef.current.phase = 'playing';
        setMpPhase('playing');
        if (!iAmSpecRef.current) {
          setStatus('playing');
          statusRef.current = 'playing';
        }
      } else setCdNum(Math.ceil(rem / 1000));
    }, 100);
  }
  function startMatch() {
    if (!mpRef.current.isHost) return;
    if (mpRef.current.phase !== 'waiting' && mpRef.current.phase !== 'done') return;
    if (autoIvRef.current) {
      clearInterval(autoIvRef.current);
      autoIvRef.current = null;
    }
    var seed = Math.random() * 4294967296 >>> 0,
      startAt = Date.now() + 3500;
    var szId = mpRef.current.sizeId;
    if (!derivePuzzle(seed, szId)) return;
    setPlayersBoth(playersRef.current.filter(function (p) {
      return !p.pending;
    }).map(function (p) {
      return Object.assign({}, p, {
        ready: false
      });
    }));
    hostBroadcast({
      type: 'PLAYERS_UPDATE',
      players: playersRef.current
    });
    hostBroadcast({
      type: 'AKARI_START',
      seed: seed,
      sizeId: szId,
      startAt: startAt
    });
    startMatchLocal(seed, szId, startAt);
  }
  function hostOnJoin(m, conn) {
    conn.__uid = m.uid;
    var phase = mpRef.current.phase;
    var lateSpec = phase === 'countdown' || phase === 'playing';
    var wantSpec = lateSpec || !!m.spectator;
    var list = playersRef.current.slice();
    var ex = list.find(function (p) {
      return p.id === m.uid;
    });
    if (ex) list = list.map(function (p) {
      return p.id === m.uid ? Object.assign({}, p, {
        name: m.pName,
        offline: false,
        spectator: phase === 'waiting' && m.spectator != null ? !!m.spectator : p.spectator
      }) : p;
    });else {
      var pend = list.findIndex(function (p) {
        return p.pending && normName(p.name) === normName(m.pName || '');
      });
      var color = typeof m.color === 'string' && m.color ? m.color : MP_COLORS[list.filter(function (p) {
        return !p.pending;
      }).length % MP_COLORS.length];
      var entry = {
        id: m.uid,
        name: m.pName || '玩家',
        color: pend >= 0 ? list[pend].color : color,
        isHost: false,
        spectator: wantSpec,
        ready: false,
        offline: false
      };
      if (pend >= 0) list[pend] = entry;else list.push(entry);
    }
    setPlayersBoth(list);
    hostBroadcast({
      type: 'PLAYERS_UPDATE',
      players: list
    }, conn);
    var myEntry = list.find(function (p) {
      return p.id === m.uid;
    });
    try {
      conn.send({
        type: 'INIT',
        players: list,
        sizeId: mpRef.current.sizeId,
        phase: phase,
        seed: myEntry && myEntry.spectator ? undefined : mpRef.current.seed,
        startAt: mpRef.current.startAt,
        god: godRef.current,
        youSpec: !!(myEntry && myEntry.spectator),
        puzzle: myEntry && myEntry.spectator && puzzleRef.current ? {
          w: puzzleRef.current.w,
          h: puzzleRef.current.h,
          walls: Array.from(puzzleRef.current.walls),
          numbers: Array.from(puzzleRef.current.numbers.entries()),
          solution: Array.from(puzzleRef.current.solution)
        } : undefined,
        coopSnap: isCoop() && (phase === 'countdown' || phase === 'playing') ? {
          cells: cellsRef.current.join(''),
          owners: ownersRef.current
        } : undefined
      });
    } catch (e) {}
  }
  function guestOnInit(m) {
    setPlayersBoth(m.players || []);
    mpRef.current.sizeId = m.sizeId || mpRef.current.sizeId;
    setSizeId(m.sizeId || 10);
    iAmSpecRef.current = !!m.youSpec;
    if (m.god) {
      godRef.current = m.god;
      setGodBoards(m.god);
    }
    if (m.phase === 'countdown' || m.phase === 'playing') {
      var localStartAt = m.startAt ? m.startAt - platTimeOffset() : Date.now();
      mpRef.current.seed = m.seed;
      mpRef.current.startAt = localStartAt;
      if (m.youSpec) {
        if (m.puzzle) {
          puzzleRef.current = arraysToSets(m.puzzle);
          setPuzzle(m.puzzle);
        }
        setCells([]);
        cellsRef.current = [];
        startedAtRef.current = localStartAt;
        setElapsed(m.phase === 'playing' ? Math.max(0, Math.floor((Date.now() - localStartAt) / 1000)) : 0);
        if (isCoop() && m.coopSnap && typeof m.coopSnap.cells === 'string') {
          var arrSp = m.coopSnap.cells.split('').map(Number);
          if (!arrSp.some(function (v) {
            return !(v >= 0 && v <= 2);
          })) {
            setCells(arrSp);
            cellsRef.current = arrSp;
            if (m.coopSnap.owners) {
              ownersRef.current = m.coopSnap.owners;
              setOwners(m.coopSnap.owners);
            }
          }
        }
        mpRef.current.phase = m.phase;
        setMpPhase(m.phase);
        setScreen('game');
        if (m.phase === 'countdown' && m.startAt) {
          var specDelay = Math.max(0, localStartAt - Date.now()) + 60;
          setTimeout(function () {
            if (mpRef.current.phase === 'countdown' && iAmSpecRef.current) {
              mpRef.current.phase = 'playing';
              setMpPhase('playing');
            }
          }, specDelay);
        }
      } else {
        startMatchLocal(m.seed, m.sizeId, m.startAt);
        resumeRestore(m);
      }
    }
  }
  function resumeRestore(m) {
    var sp = SIZES[m.sizeId] || SIZES[10],
      total = sp.w * sp.h;
    var save = null;
    try {
      save = platSave().read(akariResumeKey(), {
        fallback: null,
        validate: function validate(p) {
          return !!p && p.seed === m.seed && p.sizeId === m.sizeId && !!p.cells && p.cells.length === total;
        }
      });
    } catch (e) {}
    if (isCoop()) {
      // 合作回座：房主 INIT 的 coopSnap 優先、本地存檔備援；不走競速 raceSync
      var arrC = null,
        ownC = null,
        drC = null;
      if (m.coopSnap && typeof m.coopSnap.cells === 'string' && m.coopSnap.cells.length === total) {
        arrC = m.coopSnap.cells.split('').map(Number);
        ownC = m.coopSnap.owners || null;
      } else if (save && save.mode === 'coop') {
        arrC = save.cells.split('').map(Number);
        ownC = save.owners || null;
        drC = save.drafts || null;
      }
      if (!arrC || arrC.some(function (v) {
        return !(v >= 0 && v <= 2);
      })) return;
      setCells(arrC);
      cellsRef.current = arrC;
      if (ownC) {
        ownersRef.current = ownC;
        setOwners(ownC);
      }
      if (drC) {
        coopDraftRef.current = new Set(drC);
        bumpCoop();
      }
      itemSay('↩ 已接續合作盤面');
      return;
    }
    var cellsArr = null;
    if (save) cellsArr = save.cells.split('').map(Number);else if (m.god && m.god[myId] && typeof m.god[myId].cells === 'string' && m.god[myId].cells.length === total) cellsArr = m.god[myId].cells.split('').map(Number);
    if (!cellsArr || cellsArr.some(function (v) {
      return !(v >= 0 && v <= 4);
    })) return;
    if (save) {
      itemsRef.current = {
        trap: save.items && save.items.trap || 0
      };
      setMyItems(itemsRef.current);
      giftCreditRef.current = save.giftCredit || 0;
      milestoneRef.current = save.milestone || 0;
      countedWallsRef.current = {};
      (save.countedWalls || []).forEach(function (wi) {
        countedWallsRef.current[wi] = 1;
      });
    }
    setCells(cellsArr);
    cellsRef.current = cellsArr;
    var myGod = m.god && m.god[myId];
    if (myGod && myGod.state === 'finished') {
      outcomeRef.current = 'finished';
      setMyOutcome('finished');
      setStatus('won');
      statusRef.current = 'won';
      godSet(myId, {
        state: 'finished',
        timeMs: myGod.timeMs,
        progress: 1
      });
      return;
    }
    lastStateRef.current = 0;
    raceSync(cellsArr);
    itemSay('↩ 已接續中斷前的對局進度');
  }
  function onMpData(m, conn) {
    if (!m || !m.type) return;
    var H = mpRef.current.isHost;
    if (H && conn && conn.__uid && m.uid && m.uid !== conn.__uid && ['AKARI_FINISH', 'AKARI_STATE', 'AKARI_PROGRESS', 'AKARI_MILESTONE', 'AKARI_GIFT', 'AKARI_HIT', 'AKARI_ACT', 'READY', 'REQ_REMATCH'].indexOf(m.type) >= 0) return; // 房主驗寄件者（比照地雷）
    switch (m.type) {
      case 'JOIN':
        if (H) hostOnJoin(m, conn);
        break;
      case 'INIT':
        if (!H) guestOnInit(m);
        break;
      case 'PLAYERS_UPDATE':
        if (!H) {
          setPlayersBoth(m.players || []);
          var mp2 = myPlayer();
          if (mp2) iAmSpecRef.current = !!mp2.spectator;
        }
        break;
      case 'READY':
        if (H) {
          setPlayersBoth(playersRef.current.map(function (p) {
            return p.id === m.uid ? Object.assign({}, p, {
              ready: !!m.ready
            }) : p;
          }));
          hostBroadcast({
            type: 'PLAYERS_UPDATE',
            players: playersRef.current
          });
        }
        break;
      case 'AKARI_START':
        if (!H) startMatchLocal(m.seed, m.sizeId, m.startAt);
        break;
      case 'AKARI_ACT':
        if (H && isCoop()) {
          var plA = playersRef.current.find(function (p) {
            return p.id === m.uid;
          });
          if (plA && !plA.spectator && mpRef.current.phase === 'playing') coopApply(m.idx, m.v, m.uid, false, !!m.noHist);
        }
        break;
      // 房主權威：觀戰者/非進行中的 ACT 不受理（比照地雷）
      case 'AKARI_DO':
        if (!H && isCoop()) coopApply(m.idx, m.v, m.uid, true, !!m.noHist);
        break;
      case 'AKARI_COOP_WIN':
        if (isCoop() && !coopWonRef.current) {
          coopWonRef.current = m.ms || 1;
          setCoopWonMs(m.ms || 1);
          if (!iAmSpecRef.current) {
            setStatus('won');
            statusRef.current = 'won';
          }
          try {
            platAudio().play('win');
          } catch (e) {}
          ;
        }
        break;
      case 'AKARI_PROGRESS':
        {
          var pp = {
            progress: m.progress || 0
          };
          if (typeof m.errorCount === 'number') pp.errorCount = m.errorCount;
          if (typeof m.itemHits === 'number') pp.itemHits = m.itemHits;
          godSet(m.uid, pp);
          if (H) hostBroadcast(m, conn);
          break;
        }
      case 'AKARI_STATE':
        godSet(m.uid, {
          cells: m.cells,
          progress: m.progress || 0
        });
        if (H) hostBroadcast(m, conn);
        break;
      case 'AKARI_FINISH':
        {
          var ppF = {
            state: 'finished',
            timeMs: m.timeMs,
            progress: 1
          };
          if (typeof m.errorCount === 'number') ppF.errorCount = m.errorCount;
          if (typeof m.itemHits === 'number') ppF.itemHits = m.itemHits;
          godSet(m.uid, ppF);
          if (H) hostBroadcast(m, conn);
          checkRaceEnd();
          tryConvertLastOne();
          break;
        }
      case 'AKARI_MILESTONE':
        if (H) hostHandleMilestone(m.uid);
        break;
      case 'AKARI_GRANT':
        if (!H) processItemMsg(m);
        break;
      // 房主發出時已在 sendItemMsg 本地處理；來賓鍛造的 GRANT 房主不受理
      case 'AKARI_GIFT':
        if (H) hostBroadcast(m, conn);
        processItemMsg(m);
        break;
      case 'AKARI_HIT':
        if (H) hostBroadcast(m, conn);
        processItemMsg(m);
        break;
      case 'REQ_LOBBY':
        if (H) {
          if (window.__PLAT_NOTIFY) window.__PLAT_NOTIFY('game-exit');
        }
        break;
      case 'REQ_REMATCH':
        if (H) startMatch();
        break;
      case 'HOST_LEFT':
        if (!H) onHostLeft(m);
        break;
    }
  }
  function onHostLeft(m) {
    var racers = playersRef.current.filter(function (p) {
      return !p.isHost && !p.offline && !p.spectator && !p.pending;
    });
    var pool = racers.length ? racers : playersRef.current.filter(function (p) {
      return !p.isHost && !p.offline && !p.pending;
    });
    if (pool.length && pool[0].id === myId) becomeHost(true);
  }
  function onConnClose(conn) {
    if (!mpRef.current.isHost) return;
    var uid = conn.__uid;
    if (!uid) return;
    setPlayersBoth(playersRef.current.map(function (p) {
      return p.id === uid ? Object.assign({}, p, {
        offline: true
      }) : p;
    }));
    hostBroadcast({
      type: 'PLAYERS_UPDATE',
      players: playersRef.current
    });
    godSet(uid, {});
    checkRaceEnd();
  }
  function onHostConnClose() {
    if (!mpRef.current.on || mpRef.current.isHost) return;
    setTimeout(function () {
      if (mpRef.current.on && !mpRef.current.isHost && sessRef.current) guestSetup(sessRef.current);
    }, 1500);
  }
  function becomeHost(promoting) {
    mpRef.current.isHost = true;
    if (peerRef.current) {
      try {
        peerRef.current.destroy();
      } catch (e) {}
      peerRef.current = null;
    }
    connsRef.current = [];
    var p = new Peer(mpRef.current.code + '-host');
    peerRef.current = p;
    p.on('connection', function (c) {
      connsRef.current.push(c);
      c.on('data', function (m) {
        return onMpData(m, c);
      });
      c.on('close', function () {
        return onConnClose(c);
      });
    });
    p.on('error', function () {});
    if (promoting) setPlayersBoth(playersRef.current.map(function (pl) {
      return Object.assign({}, pl, {
        isHost: pl.id === myId
      });
    }));
  }
  function guestSetup(sess) {
    if (peerRef.current) {
      try {
        peerRef.current.destroy();
      } catch (e) {}
      peerRef.current = null;
    }
    var p = new Peer();
    peerRef.current = p;
    p.on('open', function () {
      var c = p.connect(sess.code + '-host');
      hostConnRef.current = c;
      c.on('open', function () {
        try {
          var jm = {
            type: 'JOIN',
            uid: myId,
            pName: sess.name,
            spectator: !!(sess && sess.spectator)
          };
          if (hubColorRef.current) jm.color = hubColorRef.current;
          c.send(jm);
        } catch (e) {}
      });
      c.on('data', function (m) {
        return onMpData(m, c);
      });
      c.on('close', function () {
        return onHostConnClose();
      });
    });
    p.on('error', function () {});
  }
  function setupMp(sess) {
    var st = sess.settings || {};
    var itemDelayS = Number(st.itemStartTime);
    if (isNaN(itemDelayS)) itemDelayS = 60;
    itemDelayS = Math.max(0, Math.min(600, itemDelayS));
    var szId = [7, 10, 12].indexOf(Number(st.sizeId)) >= 0 ? Number(st.sizeId) : 10;
    mpRef.current = {
      on: true,
      isHost: !!sess.isHost,
      mode: sess.mode === 'coop' || st.mode === 'coop' ? 'coop' : 'race',
      tourn: !!sess.tourn,
      tournInfo: sess.tourn || null,
      hub: !!sess.hub,
      code: sess.code,
      sizeId: szId,
      seed: 0,
      startAt: 0,
      phase: 'waiting',
      itemsAllow: st.allowItems !== false,
      itemDelay: itemDelayS,
      hintOn: typeof st.hintOn === 'boolean' ? st.hintOn : sess.mode === 'coop' || st.mode === 'coop'
    }; // v1.85.0 提示政策（附加欄位、舊房主依模式預設）
    iAmSpecRef.current = !!(sess && sess.spectator);
    setHintPolicyOn(mpRef.current.hintOn);
    hintPolicyRef.current = mpRef.current.hintOn;
    hintRef.current = null;
    setHintVer(function (v) {
      return v + 1;
    });
    setMpOn(true);
    setMpPhase('waiting');
    waitSinceRef.current = Date.now();
    setScreen('mp');
    if (sess.isHost) {
      var list = [{
        id: myId,
        name: sess.name,
        color: sess.hub && hubColorRef.current ? hubColorRef.current : MP_COLORS[0],
        isHost: true,
        spectator: !!(sess && sess.spectator),
        ready: false,
        offline: false
      }];
      if (sess.tourn && sess.tourn.roster) sess.tourn.roster.forEach(function (e) {
        if (e && e.name && normName(e.name) !== normName(sess.name)) list.push({
          id: 'pending:' + e.name,
          name: e.name,
          color: e.color || MP_COLORS[list.length % MP_COLORS.length],
          isHost: false,
          spectator: false,
          ready: false,
          offline: false,
          pending: true
        });
      });
      setPlayersBoth(list);
      becomeHost(false);
      if (sess.resume) {
        // 房主回座：本地存檔有同場種子就接續（來賓重 JOIN 後 INIT 帶 phase/seed/god）
        var save = loadResumeAny();
        if (save && save.seed && save.sizeId === szId) {
          startMatchLocal(save.seed, szId, save.startAt || Date.now());
          if (typeof save.cells === 'string' && save.cells.length === SIZES[szId].w * SIZES[szId].h) {
            var arr = save.cells.split('').map(Number);
            if (!arr.some(function (v) {
              return !(v >= 0 && v <= 4);
            })) {
              setCells(arr);
              cellsRef.current = arr;
              itemsRef.current = {
                trap: save.items && save.items.trap || 0
              };
              setMyItems(itemsRef.current);
              giftCreditRef.current = save.giftCredit || 0;
              milestoneRef.current = save.milestone || 0;
              countedWallsRef.current = {};
              (save.countedWalls || []).forEach(function (wi) {
                countedWallsRef.current[wi] = 1;
              });
              lastStateRef.current = 0;
            }
          }
          return;
        }
      }
      if (sess.hub && !sess.tourn) {
        if (autoIvRef.current) clearInterval(autoIvRef.current);
        autoIvRef.current = setInterval(function () {
          if (!mpRef.current.on || !mpRef.current.isHost || mpRef.current.phase !== 'waiting') return;
          var N = window.__PLAT_NET;
          if (!N || !N.roster || N.roster.length < 2) return;
          var joined = playersRef.current.filter(function (p) {
            return !p.pending;
          });
          var okAll = N.roster.every(function (r) {
            return joined.some(function (p) {
              return normName(p.name) === normName(r.name);
            });
          });
          if (okAll) startMatch();
        }, 800);
      }
    } else {
      setPlayersBoth([]);
      guestSetup(sess);
    }
  }
  function requestLobby() {
    if (typeof window !== 'undefined' && window.__PLAT_PLATFORM) {
      if (window.__PLAT_NOTIFY) window.__PLAT_NOTIFY('game-exit');
      return;
    }
    if (mpRef.current.isHost) {
      if (window.__PLAT_NOTIFY) window.__PLAT_NOTIFY('game-exit');
    } else mpSend({
      type: 'REQ_LOBBY',
      uid: myId
    });
  }
  function leaveMatch() {
    if (typeof window !== 'undefined' && window.__PLAT_NOTIFY) window.__PLAT_NOTIFY('player-leave');
    if (mpRef.current.isHost) mpSend({
      type: 'HOST_LEFT',
      uid: myId
    });
    cleanupMp();
    setScreen('home');
  }
  function toggleMyReady() {
    var v = !myReadyRef.current;
    myReadyRef.current = v;
    setMyReadySt(v);
    if (mpRef.current.isHost) {
      setPlayersBoth(playersRef.current.map(function (p) {
        return p.id === myId ? Object.assign({}, p, {
          ready: v
        }) : p;
      }));
      hostBroadcast({
        type: 'PLAYERS_UPDATE',
        players: playersRef.current
      });
    } else mpSend({
      type: 'READY',
      uid: myId,
      ready: v
    });
  }

  // ---------- PlatBar（只掛對局畫面；自我修復 attach 比照 v1.55.1） ----------
  // v1.85.0 確定步推理（只讀當前盤面、不讀 puzzle.solution 解答鍵；草稿燈不算燈、叉不假設正確）：
  // 數字牆還差 need、候選格=cand：need==cand 數 → 候選全是燈；need==0 → 候選確定標記（不能放燈）；
  // 未照亮格在十字射線內只剩一個可放燈位 → 那裡是燈。燈互照/牆超額 → 矛盾回 null。不自動放燈/標記。
  function findAkariHint(pzIn, cellsIn) {
    var pz = pzIn || puzzleRef.current;
    var cs = cellsIn || cellsRef.current;
    if (!pz || !cs || cs.length !== pz.w * pz.h) return null;
    var w = pz.w,
      h = pz.h;
    var walls = pz.walls instanceof Set ? pz.walls : new Set(pz.walls || []);
    var numbers = pz.numbers instanceof Map ? pz.numbers : new Map(pz.numbers || []);
    var isBulb = function isBulb(i) {
      return cs[i] === 1 || cs[i] === 3;
    };
    var ray = function ray(i) {
      var x = i % w,
        y = i / w | 0,
        out = [i];
      var dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      dirs.forEach(function (d) {
        var nx = x,
          ny = y;
        for (;;) {
          nx += d[0];
          ny += d[1];
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) break;
          var j = ny * w + nx;
          if (walls.has(j)) break;
          out.push(j);
        }
      });
      return out;
    };
    var lit = {};
    for (var i = 0; i < w * h; i++) if (isBulb(i)) {
      var r = ray(i);
      for (var k = 1; k < r.length; k++) if (isBulb(r[k])) return null; // 燈互照＝矛盾
      r.forEach(function (j) {
        lit[j] = 1;
      });
    }
    var markCand = null;
    var bad = false;
    numbers.forEach(function (n, wi) {
      if (bad) return;
      var x = wi % w,
        y = wi / w | 0,
        bulbs = 0,
        cand = [];
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) {
        var nx = x + d[0],
          ny = y + d[1];
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) return;
        var j = ny * w + nx;
        if (walls.has(j)) return;
        if (isBulb(j)) bulbs++;else cand.push(j);
      });
      var need = n - bulbs;
      if (need < 0 || need > cand.length) {
        bad = true;
        return;
      }
      if (need > 0 && need === cand.length && !markCand) markCand = {
        idx: cand[0],
        kind: 'bulb',
        text: '高亮格確定要放燈'
      };else if (need === 0 && cand.length && !markCand) {
        var empty = cand.filter(function (j) {
          return cs[j] === 0 || cs[j] === 4;
        });
        if (empty.length) markCand = {
          idx: empty[0],
          kind: 'mark',
          text: '高亮格確定不能放燈，可以標記'
        };
      }
    });
    if (bad) return null;
    if (markCand && markCand.kind === 'bulb') return markCand;
    // 未照亮格的唯一燈位（候選＝射線內未被照亮的格；被照亮的格放燈會與既有燈互照）
    for (var u = 0; u < w * h; u++) {
      if (walls.has(u) || lit[u]) continue;
      var spots = ray(u).filter(function (j) {
        return !lit[j] && !isBulb(j);
      });
      if (!spots.length) return null;
      if (spots.length === 1) return {
        idx: spots[0],
        kind: 'bulb',
        text: '高亮格確定要放燈'
      };
    }
    return markCand;
  }
  function hintKeyNow() {
    return 'akari-' + (mpRef.current.on && mpRef.current.code || 'solo') + '-' + (mpRef.current.on && mpRef.current.startAt || startedAtRef.current || 'pre');
  }
  function hintEnsure() {
    if (typeof window !== 'undefined' && window.PlatHint) hintRef.current = window.PlatHint.ensure(hintRef.current, hintKeyNow());
    return hintRef.current;
  }
  function hintEnabledNow() {
    if (screen !== 'game' || isDaily) return false;
    if (mpRef.current.on) return mpPhase === 'playing' && !myOutcome && !iAmSpecRef.current && hintPolicyOn;
    return status !== 'won';
  }
  function onHintPress() {
    if (typeof window === 'undefined' || !window.PlatHint || !hintEnabledNow()) return;
    hintEnsure();
    window.PlatHint.use(hintRef.current, function () {
      return findAkariHint();
    });
    setHintVer(function (v) {
      return v + 1;
    });
  }
  // cfg 走 ref 轉發（同他款）：stable 物件首 render 閉包會凍結 screen/mode，hint 的 hintEnabledNow 因此永遠 false
  var platBarCfgRef = useRef(null);
  platBarCfgRef.current = {
    accent: ACCENT,
    onAction: function onAction(name) {
      if (name === 'hint') onHintPress();
      if (name === 'mode-press') setMode(function (m) {
        return m === 'tap' ? 'draft' : m === 'draft' ? 'cross' : 'tap';
      });else if (name === 'zoom-in') {
        zoomModeIdxRef.current = 0;
        setZoomModeIdx(0);
        setZoom(function (z) {
          return Math.min(2, Math.round((z + 0.25) * 100) / 100);
        });
      } else if (name === 'zoom-out') {
        zoomModeIdxRef.current = 0;
        setZoomModeIdx(0);
        setZoom(function (z) {
          return Math.max(z < 1 ? 0.5 : 1, Math.round((z - 0.25) * 100) / 100);
        });
      } else if (name === 'zoom-cycle') {
        if (cycleRef.current) cycleRef.current();
      }
    }
  };
  var platBarCfgStable = useRef(null);
  if (!platBarCfgStable.current) platBarCfgStable.current = {
    accent: ACCENT,
    onAction: function onAction(n, p) {
      if (platBarCfgRef.current) platBarCfgRef.current.onAction(n, p);
    }
  };
  useEffect(function () {
    if (typeof window === 'undefined' || typeof window.PlatBar === 'undefined') return;
    if (window.__PLAT_NET && window.__PLAT_NET.inMatch && window.__PLAT_NET.inMatch !== 'akari') return; // 底部列主人是另一款時不搶
    var el = platBarRef.current;
    if (el) {
      if (window.PlatBar._el() !== el || !window.PlatBar._elConnected()) window.PlatBar.attach(el, platBarCfgStable.current);
    } else if (window.PlatBar.isAttached() && !window.PlatBar._elConnected()) {
      window.PlatBar.detach(window.PlatBar._el());
    }
  });
  useEffect(function () {
    if (typeof window === 'undefined' || typeof window.PlatBar === 'undefined' || !window.PlatBar.isAttached()) return;
    if (window.__PLAT_NET && window.__PLAT_NET.inMatch && window.__PLAT_NET.inMatch !== 'akari') return;
    if (screen !== 'game') return;
    window.PlatBar.update({
      mode: mode === 'draft' ? 1 : mode === 'cross' ? 2 : 0,
      modes: [{
        icon: '💡',
        label: '點按'
      }, {
        icon: '✏️',
        label: '草稿'
      }, {
        icon: '✖️',
        label: '塗叉'
      }],
      modeTitle: '切換模式（點按／草稿／塗叉）',
      zoomLabel: zoomModeIdx === 0 ? zoom > 1 ? Math.round(zoom * 100) + '%' : '🔍' : ZOOM_GLYPHS[zoomModeIdx],
      zoomGlyph: ZOOM_GLYPHS[zoomModeIdx],
      showInput: false,
      inputMode: 'num',
      showDraw: false,
      hint: hintEnabledNow() && typeof window !== 'undefined' && window.PlatHint ? window.PlatHint.barState(hintEnsure(), true) : null
    });
  });

  // ---------- 框架層 F1：PlatHome / PlatTopCard / PlatSetup / PlatTutorial（殼單一實作、本款只給 config 與內容） ----------
  function openAkariSetup() {
    if (!window.PlatSetup) return;
    window.PlatSetup.show({
      accent: ACCENT,
      title: '🎮 選盤面大小',
      subtitle: '選好就直接開局',
      instant: true,
      mode: 'list',
      options: SIZE_IDS.map(function (id) {
        return {
          id: id,
          label: SIZES[id].name + (id === sizeIdRef.current ? '（上次選的）' : '')
        };
      }),
      selectedId: sizeIdRef.current,
      onStart: function onStart(id) {
        var nid = Number(id);
        setSizeId(nid);
        platSave().setStr('akari_last_size', String(nid));
        startSolo(nid);
      }
    });
  }
  function openAkariTutorial() {
    if (!window.PlatTutorial) return;
    var cell = 'w-8 h-8 flex items-center justify-center rounded-[4px] border border-blue-200 bg-[#f1f5f9] text-base';
    var steps = [{
      html: '<div class="font-black text-slate-700 mb-2">1️⃣ 燈照直線，撞牆就停</div><div class="flex gap-[3px] justify-center"><div class="' + cell + ' akari-teach-cell" style="animation-delay:0.5s"></div><div class="' + cell + ' akari-teach-cell" style="animation-delay:0.35s"></div><div class="' + cell + '" style="background:#60a5fa">💡</div><div class="' + cell + ' akari-teach-cell" style="animation-delay:0.35s"></div><div class="' + cell + ' akari-teach-cell" style="animation-delay:0.5s"></div><div class="w-8 h-8 flex items-center justify-center rounded-[4px] bg-slate-800"></div><div class="' + cell + '"></div></div>',
      caption: '在空格放燈泡，整行整列都會亮起來，直到被黑牆擋住。目標是讓每一格都被照亮。'
    }, {
      html: '<div class="font-black text-slate-700 mb-2">2️⃣ 兩盞燈不能互相照到</div><div class="flex gap-[3px] justify-center"><div class="' + cell + ' akari-teach-clash" style="background:#60a5fa">💡</div><div class="' + cell + '" style="background:#fee2e2"></div><div class="' + cell + '" style="background:#fee2e2"></div><div class="' + cell + ' akari-teach-clash" style="background:#60a5fa">💡</div></div>',
      caption: '同一行／列、中間沒有牆隔開的兩盞燈會互相照到——不行。要用牆把燈隔開。'
    }, {
      html: '<div class="font-black text-slate-700 mb-2">3️⃣ 數字牆：旁邊的燈要剛剛好</div><div class="flex gap-[3px] justify-center items-center"><div class="' + cell + '" style="background:#dbeafe"></div><div class="' + cell + '" style="background:#60a5fa">💡</div><div class="' + cell + '" style="background:#dbeafe"></div></div><div class="flex gap-[3px] justify-center items-center mt-[3px]"><div class="' + cell + '" style="background:#60a5fa">💡</div><div class="' + cell + ' akari-teach-ok font-black" style="background:#1e293b;color:#60a5fa">2</div><div class="' + cell + '"></div></div>',
      caption: '牆上的數字是它上下左右緊鄰的燈數。剛好等於時數字會變綠。點按格子循環：燈 → 叉（先做記號）→ 空白。'
    }];
    window.PlatTutorial.show({
      accent: ACCENT,
      title: '💡 怎麼玩美術燈',
      steps: steps
    });
  }
  var platHomeCfgStable = useRef(null);
  if (!platHomeCfgStable.current) platHomeCfgStable.current = {
    accent: ACCENT,
    titleChars: ['美', '術', '燈'],
    enName: 'Akari Light Up',
    subtitle: '燈泡照明 · 點亮全場且光線互不照射',
    soloSub: '選擇畫廊盤面尺寸',
    onAction: function onAction(name, payload) {
      if (name === 'solo') startSolo(sizeIdRef.current);else if (name === 'solo-opt' && payload && payload.key === 'size') {
        var nid = Number(payload.id);
        if (SIZES[nid]) {
          setSizeId(nid);
          sizeIdRef.current = nid;
          platSave().setStr('akari_last_size', String(nid));
        }
      } else if (name === 'daily') startDaily(dailySelRef.current);else if (name === 'prev') setDailySel(shiftDate(dailySelRef.current, -1));else if (name === 'next') setDailySel(shiftDate(dailySelRef.current, 1));else if (name === 'cal') openDailyCal();else if (name === 'tutorial') openAkariTutorial();else if (name === 'lobby') {
        if (window.PLAT_show) window.PLAT_show('home');
      }
    }
  };
  useEffect(function () {
    // PlatHome 自我修復 attach（比照 PlatBar v1.55.1：無依賴、每次 render 檢查）
    if (typeof window === 'undefined' || typeof window.PlatHome === 'undefined') return;
    if (window.__PLAT_NET && window.__PLAT_NET.inMatch && window.__PLAT_NET.inMatch !== 'akari') return;
    if (screen !== 'home') {
      if (window.PlatHome.isAttached() && window.PlatHome._el() === platHomeRef.current) window.PlatHome.detach(platHomeRef.current);
      return;
    }
    var activeView = document.body.getAttribute('data-view');
    if (activeView && activeView !== 'akari') return;
    var el = platHomeRef.current;
    if (el) {
      if (window.PlatHome._el() !== el || !window.PlatHome._elConnected()) window.PlatHome.attach(el, platHomeCfgStable.current);
    }
  });
  useEffect(function () {
    if (typeof window === 'undefined' || typeof window.PlatHome === 'undefined' || !window.PlatHome.isAttached()) return;
    if (screen !== 'home' || !platHomeRef.current || window.PlatHome._el() !== platHomeRef.current) return;
    var recs = readDailyRecords();
    var secs = recs[dailySel];
    var fmtSecs = secs ? String(Math.floor(secs / 60)).padStart(2, '0') + ':' + String(secs % 60).padStart(2, '0') : null;
    window.PlatHome.update({
      dailyDate: dailySel,
      dailyIsToday: dailySel === todayStr(),
      dailyDone: !!secs,
      canPrev: dailySel > '2026-01-01',
      canNext: dailySel < todayStr(),
      streak: streakInfo.count || 0,
      bestText: fmtSecs,
      soloBest: fmtSecs ? '今日 ' + fmtSecs : '',
      dailyMeta: fmtSecs ? '完賽時間 ' + fmtSecs : '10×10 標準畫廊盤面',
      solo: {
        cta: '開始單機挑戰',
        groups: [{
          key: 'size',
          label: '盤面尺寸',
          cols: 3,
          value: sizeId,
          options: SIZE_IDS.map(function (id) {
            return {
              id: id,
              label: SIZES[id]["short"] + ' ' + (id === 7 ? '小' : id === 10 ? '中' : '大')
            };
          })
        }]
      },
      inPlatform: !!window.__PLAT_PLATFORM
    });
  });
  var platTopCfgStable = useRef(null);
  if (!platTopCfgStable.current) platTopCfgStable.current = {
    accent: ACCENT,
    logo: '💡',
    name: '美術燈',
    frame: false,
    // v1.70.0：band 併入 PlatFrame 外框（只剩 border-b），不再是獨立浮卡
    rulesHtml: '① 在空格放燈，燈會照亮同行同列、直到撞牆。② 所有空格都要被照亮。③ 任何兩盞燈不能互相照到。④ 數字牆上下左右的燈數要剛好等於數字。點按循環：燈 → 叉（記號）→ 空白；按住拖曳可連續塗叉。',
    onAction: function onAction(name) {
      if (name === 'mute') {
        var m = platAudio().toggleMuted();
        setMuted(!!m);
      } else if (name === 'leave-home') {
        genTokenRef.current++;
        if (window.PlatGenerating) window.PlatGenerating.end();
        setScreen('home');
        setPuzzle(null);
        puzzleRef.current = null;
      } else if (name === 'leave-lobby') requestLobby();else if (name === 'leave-leave') leaveMatch();else if (name === 'leave-forceend') {
        if (window.__PLAT_TOURN_FORCEEND) window.__PLAT_TOURN_FORCEEND();
      }
    }
  };
  var platFrameCfgStable = useRef(null);
  if (!platFrameCfgStable.current) platFrameCfgStable.current = {
    paper: '#FFFAF0',
    bodyCls: 'flex-1 w-full flex flex-col min-h-0 overflow-visible'
  }; // 外框紙色＋overflow-visible 讓 PlatBar 向上彈層不裁切
  useEffect(function () {
    // PlatFrame 自我修復 attach（先於 PlatTopCard effect 宣告：同輪先建框、再掛頂欄）
    if (typeof window === 'undefined' || typeof window.PlatFrame === 'undefined') return;
    if (window.__PLAT_NET && window.__PLAT_NET.inMatch && window.__PLAT_NET.inMatch !== 'akari') return;
    if (screen !== 'game') {
      if (window.PlatFrame.isAttached() && (window.PlatFrame._el() === platFrameRef.current || !window.PlatFrame._elConnected())) window.PlatFrame.detach(window.PlatFrame._el());
      if (frameBody) setFrameBody(null);
      if (ptcEl) setPtcEl(null);
      return;
    } // detach 只清自己的或已斷線的：無條件 detach() 會誤殺他款對局中的外框（同 PlatHome 誤殺案，v1.72.0 一併修）
    var el = platFrameRef.current;
    if (el) {
      if (window.PlatFrame._el() !== el || !window.PlatFrame._elConnected()) window.PlatFrame.attach(el, platFrameCfgStable.current);
      var b = window.PlatFrame.getBody();
      if (b !== frameBody) setFrameBody(b);
      var t = window.PlatFrame.getTop();
      if (t !== ptcEl) setPtcEl(t);
    }
  });
  useEffect(function () {
    // PlatTopCard 自我修復 attach＋槽位同步（掛載點＝外框頂區）
    if (typeof window === 'undefined' || typeof window.PlatTopCard === 'undefined') return;
    if (window.__PLAT_NET && window.__PLAT_NET.inMatch && window.__PLAT_NET.inMatch !== 'akari') return;
    if (screen !== 'game') {
      if (window.PlatTopCard.isAttached() && window.PlatTopCard._el() === ptcEl) window.PlatTopCard.detach(ptcEl);
      if (ptcSlot) setPtcSlot(null);
      return;
    }
    var el = ptcEl;
    if (el) {
      if (window.PlatTopCard._el() !== el || !window.PlatTopCard._elConnected()) window.PlatTopCard.attach(el, platTopCfgStable.current);
      var slot = window.PlatTopCard.getSlot();
      if (slot !== ptcSlot) setPtcSlot(slot);
    }
  });
  useEffect(function () {
    if (typeof window === 'undefined' || typeof window.PlatTopCard === 'undefined' || !window.PlatTopCard.isAttached()) return;
    if (screen !== 'game') return;
    var P2 = puzzleRef.current ? arraysToSets(puzzleRef.current) : null;
    var total = P2 ? P2.solution.size : 0;
    var placed = 0; // 放燈制（v1.71.1）：自己看得到的計數只計盤面燈數（1 自放＋3 鎖定）、不分對錯——correct 制會洩漏正解（放對才跳＝可逐格試探）
    if (P2) {
      cellsRef.current.forEach(function (cv) {
        if (cv === 1 || cv === 3) placed++;
      });
    }
    window.PlatTopCard.update({
      leaveIcon: mpOn ? '🔌' : '🏠',
      leaveLabel: mpOn ? '退出' : '主選單',
      modeChip: mpOn ? mpRef.current.mode === 'coop' ? '🤝 合作模式' : '⚔️ 競速對戰' : null,
      dailyChip: !mpOn && isDaily && dailyDate ? '每日 ' + dailyDate.slice(5) + (dailyDate !== todayStr() ? ' 補玩' : '') : null,
      specLabel: '⚙️ ' + (isDaily ? '每日一題 ' + (puzzle ? SIZES[puzzle.w]["short"] : '') : puzzle ? SIZES[puzzle.w].name : ''),
      specClickable: false,
      statText: '💡 ' + placed + '/' + total,
      timerText: function () {
        var safeEl = Math.max(0, Math.floor(elapsed || 0));
        return String(Math.floor(safeEl / 60)).padStart(2, '0') + ':' + String(safeEl % 60).padStart(2, '0');
      }(),
      muted: muted,
      players: mpOn ? players.filter(function (p) {
        return !p.pending;
      }).map(function (p) {
        var g = godBoards[p.id] || {
          progress: p.id === myId ? 0 : 0,
          state: 'playing'
        };
        var pct = Math.floor((p.id === myId || mpRef.current.mode === 'coop' ? total ? placed / total : 0 : g.progress || 0) * 100);
        return {
          key: p.id,
          name: p.name,
          color: p.color,
          isMe: p.id === myId,
          text: p.spectator ? '👁️' : mpRef.current.mode === 'coop' ? pct + '%' : g.state === 'finished' ? '🏁' : pct + '%'
        };
      }) : null,
      leaveMenu: {
        mode: mpOn ? 'mp' : 'solo',
        canForceEnd: !!(mpOn && typeof window.__PLAT_TOURN_CAN_FORCEEND === 'function' && window.__PLAT_TOURN_CAN_FORCEEND())
      }
    });
  });

  // ---------- 斷電到期（復電提示＋重繪） ----------
  useEffect(function () {
    if (!outageUntil) return;
    var left = outageUntil - Date.now();
    if (left <= 0) return;
    var t = setTimeout(function () {
      outageRef.current = 0;
      setOutageUntil(0);
      itemSay('💡 復電了！光暈回來了');
    }, left + 30);
    return function () {
      return clearTimeout(t);
    };
  }, [outageUntil]);
  // ---------- 等待室秒針 ----------
  useEffect(function () {
    if (screen !== 'mp') return;
    var iv = setInterval(function () {
      return setWaitTick(function (t) {
        return t + 1;
      });
    }, 1000);
    return function () {
      return clearInterval(iv);
    };
  }, [screen]);
  // ---------- 平台倒數（PlatCountdown） ----------
  useEffect(function () {
    if (typeof window === 'undefined' || !window.PlatCountdown) return;
    if (window.__PLAT_NET && window.__PLAT_NET.inMatch && window.__PLAT_NET.inMatch !== 'akari') return;
    if (cdNum != null) window.PlatCountdown.show(cdNum);else window.PlatCountdown.hide();
  }, [cdNum]);
  // ---------- 平台結算（PlatResults，比照地雷：等待卡可關、關後觀戰面板常駐） ----------
  useEffect(function () {
    if (typeof window === 'undefined' || !window.PlatResults) return;
    if (window.__PLAT_NET && window.__PLAT_NET.inMatch && window.__PLAT_NET.inMatch !== 'akari') return;
    var stage = null;
    if (mpOn && raceFinal) stage = 'fin';else if (mpOn && myOutcome && mpPhase === 'playing') stage = 'wait';
    if (!stage) {
      window.PlatResults.hide();
      if (dismissRef.current) dismissRef.current = null;
      if (leaveArm) setLeaveArm(false);
      return;
    }
    if (dismissRef.current === stage) {
      window.PlatResults.hide();
      return;
    }
    var acts = function acts(id) {
      if (id === 'watch') {
        dismissRef.current = stage;
        setLeaveArm(false);
        try {
          window.PlatResults.hide();
        } catch (e) {}
      } else if (id === 'rematch') {
        dismissRef.current = null;
        try {
          window.PlatResults.hide();
        } catch (e) {}
        if (mpRef.current.isHost) startMatch();else mpSend({
          type: 'REQ_REMATCH',
          uid: myId
        });
      } else if (id === 'lobby') {
        try {
          window.PlatResults.hide();
        } catch (e) {}
        requestLobby();
      } else if (id === 'home') {
        if (!leaveArm) {
          setLeaveArm(true);
          return;
        }
        setLeaveArm(false);
        dismissRef.current = null;
        try {
          window.PlatResults.hide();
        } catch (e) {}
        leaveMatch();
      }
    };
    var homeBtn = leaveArm ? {
      id: 'home',
      label: '⚠️ 確定離開？',
      kind: 'danger'
    } : {
      id: 'home',
      label: '離開'
    };
    var inTourn = !!mpRef.current.tourn;
    var stdBtns = [{
      id: 'watch',
      label: '👁️ 看盤面'
    }].concat(inTourn ? [{
      id: 'lobby',
      label: '🏁 回等待室',
      kind: 'primary'
    }] : [{
      id: 'rematch',
      label: '🔁 再來一局',
      kind: 'primary'
    }, {
      id: 'lobby',
      label: '🏁 回等待室'
    }]).concat([homeBtn]);
    var specR = null;
    var myTms = godRef.current[myId] && godRef.current[myId].timeMs || (startedAtRef.current ? Math.max(0, Date.now() - startedAtRef.current) : elapsed * 1000);
    var myStatsObj = iAmSpec() ? undefined : {
      errors: errorCountRef.current,
      itemHits: itemHitsRef.current,
      timeText: fmtMS(myTms)
    };
    if (stage === 'fin') {
      specR = {
        accent: ACCENT,
        title: '競速結果',
        entries: raceFinal.entries,
        myStats: myStatsObj,
        verdict: raceFinal.winnerUid === myId ? '🎉 你贏了！' : myOutcome === 'finished' ? '完賽了，本場名次如上！' : '本場比賽結束，名次如上。',
        buttons: stdBtns,
        onAction: acts
      };
    } else {
      var res2 = playersRef.current.filter(function (p) {
        return !p.spectator && !p.pending;
      }).map(function (p) {
        return {
          p: p,
          g: godRef.current[p.id] || {
            progress: 0,
            state: 'playing'
          }
        };
      }).filter(function (e) {
        return e.g.state === 'finished';
      });
      res2.sort(function (a, b) {
        return (a.g.timeMs || 0) - (b.g.timeMs || 0);
      });
      specR = {
        accent: ACCENT,
        title: '本場成績',
        waitingText: '等待其他玩家完成…',
        myStats: myStatsObj,
        entries: res2.map(function (e) {
          return {
            key: e.p.id,
            name: e.p.name,
            color: e.p.color,
            isMe: e.p.id === myId,
            right: '⏱ ' + fmtMS(e.g.timeMs || 0)
          };
        }),
        verdict: '🏁 你已完賽，先看看大家的盤面吧',
        buttons: [{
          id: 'watch',
          label: '👁️ 轉變為上帝模式（觀戰）',
          kind: 'primary'
        }, homeBtn],
        onAction: acts
      };
    }
    window.PlatResults.show(specR);
  });

  // ---------- 平台 hooks ----------
  useEffect(function () {
    window.__PLAT_HOOKS_akari = {
      enter: function enter(sess) {
        sessRef.current = sess || null;
        hubColorRef.current = sess && typeof sess.color === 'string' && sess.color ? sess.color : null;
        cleanupMp(); // 開新局先清掉上一局的結算暫存（站規）
        setRaceFinal(null);
        finalRef.current = null;
        setMyOutcome(null);
        outcomeRef.current = null;
        godRef.current = {};
        setGodBoards({});
        setStatus('ready');
        statusRef.current = 'ready';
        setPuzzle(null);
        puzzleRef.current = null;
        setCells([]);
        cellsRef.current = [];
        setIsDaily(false);
        setDailyDate(null);
        if (sess) setupMp(sess);
      },
      exit: function exit() {
        cleanupMp();
        sessRef.current = null;
        hubColorRef.current = null;
        setScreen('home');
      },
      identity: function identity(d) {
        if (!d || typeof d.color !== 'string' || !d.color) return;
        if (d.self) setPlayersBoth(playersRef.current.map(function (p) {
          return p.id === myId ? Object.assign({}, p, {
            color: d.color
          }) : p;
        }));else setPlayersBoth(playersRef.current.map(function (p) {
          return normName(p.name) === normName(d.name || '') ? Object.assign({}, p, {
            color: d.color
          }) : p;
        }));
        if (mpRef.current.isHost) hostBroadcast({
          type: 'PLAYERS_UPDATE',
          players: playersRef.current
        });
      },
      migrate: function migrate() {
        if (mpRef.current.on && !mpRef.current.isHost && typeof window !== 'undefined' && window.__PLAT_NET && window.__PLAT_NET.isHost) becomeHost(true);
      },
      debug: function debug() {
        return {
          screen: screenRef.current,
          sizeId: sizeIdRef.current,
          status: statusRef.current,
          isDaily: isDailyRef.current,
          dailyDate: dailyDateRef.current,
          puzzle: puzzleRef.current ? {
            w: puzzleRef.current.w,
            h: puzzleRef.current.h,
            walls: Array.from(puzzleRef.current.walls),
            numbers: Array.from(puzzleRef.current.numbers.entries()),
            solution: Array.from(puzzleRef.current.solution)
          } : null,
          cells: cellsRef.current.slice(),
          mode: modeRef.current,
          zoom: zoomRef.current,
          mp: {
            on: mpRef.current.on,
            isHost: mpRef.current.isHost,
            mode: mpRef.current.mode,
            phase: mpRef.current.phase,
            tourn: mpRef.current.tourn,
            seed: mpRef.current.seed,
            sizeId: mpRef.current.sizeId
          },
          players: playersRef.current,
          god: godRef.current,
          "final": finalRef.current,
          items: Object.assign({}, itemsRef.current),
          giftCredit: giftCreditRef.current,
          milestone: milestoneRef.current,
          owners: ownersRef.current.slice(),
          coopWonMs: coopWonRef.current,
          coopDrafts: Array.from(coopDraftRef.current),
          outageUntil: outageRef.current,
          myOutcome: outcomeRef.current,
          errorCount: errorCountRef.current,
          itemHits: itemHitsRef.current,
          hint: typeof window !== 'undefined' && window.PlatHint ? window.PlatHint.debug(hintRef.current) : null,
          hintPolicyOn: hintPolicyRef.current,
          hintFind: findAkariHint
        };
      }
    };
    window.__AKARI_PREGEN_STATS = preGenStatsRef.current;
    window.__AKARI_PREGEN_SLOT = function () {
      var s = preGenRef.current;
      return s ? {
        sizeId: s.sizeId,
        hasPuzzle: !!s.puzzle,
        hasJob: !!s.job
      } : null;
    };
  }, []);

  // ---------- 衍生狀態 ----------
  var litSet = new Set(),
    confBad = new Set(),
    numState = new Map(),
    progress = 0,
    correct = 0,
    litPct = 0,
    dispProgress = 0;
  if (P && cells.length) {
    var bulbs = placedBulbs(cells);
    litSet = window.Akari.litCells(P.w, P.h, P.walls, bulbs);
    var conf = window.Akari.conflicts(P.w, P.h, P.walls, P.numbers, bulbs);
    confBad = conf.badBulbs;
    numState = conf.numState;
    progress = window.Akari.progressOf(P.solution, bulbs);
    dispProgress = P.solution.size ? bulbs.size / P.solution.size : 0; // 顯示用放燈制（v1.71.1 使用者實機抓洩漏：correct 制計數＝逐格試探正解的作弊通道）；progress/correct 僅供系統邏輯（同步/里程碑/完賽），顯示一律用 dispProgress/放燈數
    P.solution.forEach(function (b) {
      if (bulbs.has(b)) correct++;
    });
    var nonWall = 0;
    for (var i = 0; i < P.w * P.h; i++) if (!P.walls.has(i)) nonWall++;
    litPct = nonWall ? Math.round(100 * litSet.size / nonWall) : 0;
  }
  var outaged = mpOn && outageUntil > Date.now();
  var litVis = outaged ? new Set() : litSet; // 斷電：光暈視覺消失（狀態不變）
  var mm = String(Math.floor(elapsed / 60)).padStart(2, '0'),
    ss = String(elapsed % 60).padStart(2, '0');
  var spec = puzzle ? SIZES[puzzle.w] : SIZES[sizeId];
  var openDailyCal = function openDailyCal() {
    if (window.PlatCalendar) window.PlatCalendar.show({
      accent: ACCENT,
      records: readDailyRecords(),
      selected: dailySel,
      onPick: function onPick(ds) {
        setDailySel(ds);
        startDaily(ds);
      }
    });
  };

  // ---------- 畫面 ----------
  if (screen === 'home') {
    // 主畫面由殼 PlatHome 單一實作渲染（Stitch _29/_30，嚴守 7×7 / 10×10 / 12×12）
    return /*#__PURE__*/React.createElement("div", {
      key: "akari-home",
      className: "h-full w-full flex flex-col items-center justify-center overflow-hidden"
    }, /*#__PURE__*/React.createElement("div", {
      ref: platHomeRef,
      className: "contents"
    }), typeof window !== 'undefined' && !window.PlatHome && /*#__PURE__*/React.createElement("div", {
      className: "fixed inset-0 flex flex-col items-center justify-center p-4"
    }, /*#__PURE__*/React.createElement("div", {
      className: "bg-[#FFFAF0] border-4 border-[#1E293B] rounded-[20px] shadow-[8px_8px_0px_#1E293B] p-8 max-w-md w-full text-center flex flex-col items-center gap-4"
    }, /*#__PURE__*/React.createElement("div", {
      className: "flex items-center gap-2"
    }, /*#__PURE__*/React.createElement("span", {
      className: "px-3 py-1 bg-[#60A5FA] text-[#1E293B] border-4 border-[#1E293B] rounded-md font-black text-3xl shadow-[4px_4px_0px_#1E293B] -rotate-2"
    }, "\u7F8E"), /*#__PURE__*/React.createElement("span", {
      className: "px-3 py-1 bg-[#60A5FA] text-[#1E293B] border-4 border-[#1E293B] rounded-md font-black text-3xl shadow-[4px_4px_0px_#1E293B] rotate-2"
    }, "\u8853"), /*#__PURE__*/React.createElement("span", {
      className: "px-3 py-1 bg-[#60A5FA] text-[#1E293B] border-4 border-[#1E293B] rounded-md font-black text-3xl shadow-[4px_4px_0px_#1E293B] -rotate-1"
    }, "\u71C8")), /*#__PURE__*/React.createElement("div", {
      className: "font-black text-sm text-[#475569]"
    }, "\u71C8\u6CE1\u7167\u660E \xB7 \u9EDE\u4EAE\u5168\u5834\u4E14\u5149\u7DDA\u4E92\u4E0D\u7167\u5C04"), /*#__PURE__*/React.createElement("button", {
      onClick: function onClick() {
        return startSolo(sizeId);
      },
      className: "plat-btn-hard w-full py-3 bg-[#60A5FA] text-[#1E293B] border-4 border-[#1E293B] rounded-xl font-black text-xl shadow-[4px_4px_0px_#1E293B]"
    }, "\uD83C\uDFAE \u55AE\u6A5F\u6311\u6230"), /*#__PURE__*/React.createElement("button", {
      onClick: function onClick() {
        return startDaily(todayStr());
      },
      className: "plat-btn-hard w-full py-3 bg-white text-[#1E293B] border-4 border-[#1E293B] rounded-xl font-black text-xl shadow-[4px_4px_0px_#1E293B]"
    }, "\uD83D\uDCC5 \u6BCF\u65E5\u4E00\u984C"))));
  }
  if (screen === 'mp') {
    var M = mpRef.current;
    var szName = (SIZES[M.sizeId] || SIZES[10]).name;
    if (!M.tourn) {
      return /*#__PURE__*/React.createElement("div", {
        key: "akari-mp",
        className: "h-full w-full flex flex-col items-center p-3 overflow-y-auto relative"
      }, /*#__PURE__*/React.createElement("div", {
        className: "flex-1 flex items-center justify-center w-full"
      }, /*#__PURE__*/React.createElement("div", {
        className: "bg-[#fffaf0] border-4 border-slate-800 rounded-[20px] shadow-[8px_8px_0px_#1e293b] p-8 text-center max-w-sm w-full animate-fadeIn"
      }, /*#__PURE__*/React.createElement("div", {
        className: "text-5xl mb-3"
      }, /*#__PURE__*/React.createElement(PlatIc, {
        name: "clock",
        fallback: "\u23F3"
      })), /*#__PURE__*/React.createElement("div", {
        className: "font-black text-2xl text-slate-800 animate-pulse"
      }, "\u7B49\u623F\u4E3B\u958B\u59CB\u5C0D\u5C40\u2026"), /*#__PURE__*/React.createElement("div", {
        className: "font-semibold text-slate-400 text-sm mt-2"
      }, "\u6E96\u5099\u548C\u8A2D\u5B9A\u90FD\u5728\u623F\u9593\u9801\u5B8C\u6210\u4E86\uFF0C\u99AC\u4E0A\u958B\u59CB"), /*#__PURE__*/React.createElement("button", {
        onClick: leaveMatch,
        className: "plat-btn-hard mt-5 px-4 py-2 bg-slate-100 border-[3px] border-slate-800 rounded-xl font-black text-slate-600 shadow-[2px_2px_0px_rgba(30,41,59,1)]"
      }, "\u96E2\u958B"))));
    }
    var racersW = players.filter(function (p) {
      return !p.spectator && !p.pending;
    });
    var pendW = players.filter(function (p) {
      return p.pending;
    });
    var allReadyW = racersW.length > 0 && racersW.every(function (p) {
      return p.ready;
    });
    var waitedW = waitSinceRef.current ? Date.now() - waitSinceRef.current : 0;
    var canStartW = M.isHost && racersW.length >= 2 && (pendW.length === 0 && allReadyW || waitedW >= 60000);
    var startNoteW = !M.isHost ? '' : racersW.length < 2 ? '等待選手加入（至少 2 位）…' : canStartW ? pendW.length ? '未到的選手將以觀戰身分加入' : '' : pendW.length ? '等待全員到齊…' : '等待全員準備（或 ' + Math.max(0, 60 - Math.floor(waitedW / 1000)) + ' 秒後開放開始）';
    var myEntryW = players.find(function (p) {
      return p.id === myId;
    });
    var tInfo = M.tournInfo || {};
    return /*#__PURE__*/React.createElement("div", {
      key: "akari-mp",
      className: "h-full w-full flex flex-col items-center p-3 overflow-y-auto relative"
    }, /*#__PURE__*/React.createElement("div", {
      className: "flex-1 flex items-center justify-center w-full"
    }, /*#__PURE__*/React.createElement("div", {
      className: "w-full max-w-md bg-[#fffaf0] border-4 border-slate-800 rounded-[20px] shadow-[8px_8px_0px_#1e293b] p-6 z-10 animate-fadeIn"
    }, /*#__PURE__*/React.createElement("div", {
      className: "text-center text-4xl mb-1"
    }, /*#__PURE__*/React.createElement(PlatIc, {
      name: "trophyGold",
      fallback: "\uD83C\uDFC6"
    })), /*#__PURE__*/React.createElement("div", {
      className: "font-black text-2xl text-slate-800 text-center"
    }, "\u9326\u6A19\u8CFD\u30FB\u7B2C ", tInfo.round || '?', " \u5C40"), /*#__PURE__*/React.createElement("div", {
      className: "font-semibold text-slate-400 text-sm text-center mt-1 mb-4"
    }, "\u672C\u5C40\uFF1A\u7F8E\u8853\u71C8\u7AF6\u901F\u30FB", szName, "\u30FB\u5168\u54E1\u6E96\u5099\u597D\u623F\u4E3B\u624D\u80FD\u958B\u59CB\uFF0C\u6216\u7B49\u6EFF 1 \u5206\u9418\u5F37\u5236\u958B\u59CB"), /*#__PURE__*/React.createElement("div", {
      className: "flex flex-col gap-2 mb-4"
    }, players.map(function (p) {
      return /*#__PURE__*/React.createElement("div", {
        key: p.id,
        className: "flex items-center gap-2 bg-slate-50 border-2 border-slate-800 rounded-xl px-3 py-2 font-black text-slate-800"
      }, /*#__PURE__*/React.createElement("span", {
        className: "w-4 h-4 rounded-full border-2 border-slate-800 shrink-0",
        style: {
          background: p.color
        }
      }), /*#__PURE__*/React.createElement("span", {
        className: "truncate"
      }, p.name, p.isHost ? /*#__PURE__*/React.createElement(React.Fragment, null, " ", /*#__PURE__*/React.createElement(PlatIc, {
        name: "crown",
        fallback: "\uD83D\uDC51"
      })) : '', p.id === myId ? '（你）' : ''), /*#__PURE__*/React.createElement("span", {
        className: "ml-auto shrink-0"
      }, p.pending ? /*#__PURE__*/React.createElement("span", {
        className: "text-[10px] bg-slate-100 border border-slate-300 text-slate-400 px-1.5 py-0.5 rounded-md"
      }, "\u672A\u5230") : p.offline ? /*#__PURE__*/React.createElement("span", {
        className: "text-[10px] bg-rose-100 border border-rose-400 text-rose-600 px-1.5 py-0.5 rounded-md"
      }, "\u96E2\u7DDA") : p.spectator ? /*#__PURE__*/React.createElement("span", {
        className: "text-[10px] bg-sky-100 border border-sky-400 text-sky-700 px-1.5 py-0.5 rounded-md"
      }, /*#__PURE__*/React.createElement(PlatIc, {
        name: "eye",
        fallback: "\uD83D\uDC41\uFE0F"
      }), " \u89C0\u6230") : p.ready ? /*#__PURE__*/React.createElement("span", {
        className: "text-[10px] bg-emerald-100 border border-emerald-500 text-emerald-700 px-1.5 py-0.5 rounded-md"
      }, /*#__PURE__*/React.createElement(PlatIc, {
        name: "check",
        fallback: "\u2705"
      }), " \u6E96\u5099\u597D\u4E86") : /*#__PURE__*/React.createElement("span", {
        className: "text-[10px] bg-slate-100 border border-slate-300 text-slate-400 px-1.5 py-0.5 rounded-md"
      }, "\u672A\u6E96\u5099")));
    }), !players.length && /*#__PURE__*/React.createElement("p", {
      className: "font-bold text-slate-400 text-center py-2"
    }, "\u9023\u7DDA\u4E2D\u2026")), myEntryW && !myEntryW.pending && !myEntryW.spectator && /*#__PURE__*/React.createElement("button", {
      onClick: toggleMyReady,
      className: "plat-btn-hard plat-btn-hard-3 w-full py-3 mb-2 rounded-xl border-[3px] border-slate-800 font-black text-lg shadow-[3px_3px_0px_rgba(30,41,59,1)]" + (myReadySt ? ' bg-blue-400 text-slate-900' : ' bg-white text-slate-500')
    }, myReadySt ? /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement(PlatIc, {
      name: "check",
      fallback: "\u2705"
    }), " \u5DF2\u6E96\u5099\uFF08\u9EDE\u64CA\u53D6\u6D88\uFF09") : /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement(PlatIc, {
      name: "hand",
      fallback: "\u270B"
    }), " \u6E96\u5099\u597D\u4E86")), M.isHost ? /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("button", {
      disabled: !canStartW,
      onClick: startMatch,
      className: "plat-btn-hard plat-btn-hard-3 w-full py-3 bg-red-500 text-white border-[3px] border-slate-800 rounded-xl font-black text-lg shadow-[3px_3px_0px_rgba(30,41,59,1)] disabled:opacity-40 disabled:shadow-none"
    }, /*#__PURE__*/React.createElement(PlatIc, {
      name: "flag",
      fallback: "\uD83C\uDFC1"
    }), " \u958B\u59CB\u672C\u5C40"), startNoteW && /*#__PURE__*/React.createElement("p", {
      className: "text-xs text-slate-500 font-semibold text-center mt-2"
    }, startNoteW)) : /*#__PURE__*/React.createElement("p", {
      className: "font-black text-slate-700 animate-pulse text-center"
    }, "\u7B49\u5F85\u623F\u4E3B\u958B\u59CB..."))));
  }

  // game 畫面
  var akW = typeof window !== 'undefined' && window.innerWidth || 400;
  var akH = typeof window !== 'undefined' && window.innerHeight || 700;
  var isPortraitLayout = akW < 1024 || akH > akW;
  var akAvailW = !isPortraitLayout ? Math.max(280, Math.min(620, akW - 440)) : Math.max(260, akW - 48);
  var akAvailH = !isPortraitLayout ? Math.max(240, akH - 205) : Math.max(210, Math.floor((akH - 190) * 0.56));
  var cellPxBase = puzzle ? Math.max(22, Math.min(48, Math.floor(Math.min((akAvailW - 20 - (puzzle.w - 1) * 3) / puzzle.w, (akAvailH - 20 - (puzzle.h - 1) * 3) / puzzle.h)))) : 36;
  var cellPx = Math.round(cellPxBase * zoom);
  var openGodLeaveMenu = function openGodLeaveMenu() {
    if (typeof window !== 'undefined' && window.PlatLeaveMenu) {
      var canFE = !!(mpOn && typeof window.__PLAT_TOURN_CAN_FORCEEND === 'function' && window.__PLAT_TOURN_CAN_FORCEEND());
      var btns = [{
        id: 'lobby',
        label: '🏁 回等待室',
        kind: 'primary'
      }, {
        id: 'leave',
        label: '🚪 離開房間',
        kind: 'danger'
      }];
      if (canFE) btns.push({
        id: 'forceend',
        label: '🛑 強制結束錦標賽',
        kind: 'danger'
      });
      window.PlatLeaveMenu.show({
        title: '要離開對局嗎？',
        buttons: btns,
        onAction: function onAction(id) {
          if (id === 'lobby') requestLobby();else if (id === 'leave') leaveMatch();else if (id === 'forceend' && window.__PLAT_TOURN_FORCEEND) window.__PLAT_TOURN_FORCEEND();
        }
      });
    } else {
      requestLobby();
    }
  };
  var giftPct = Math.min(100, Math.round(Math.min(1, Math.max(0, giftCreditRef.current)) * 100));
  var oppsList = players.filter(function (p) {
    return !p.spectator && !p.pending && p.id !== myId;
  });
  var selSpecUid = specUid && oppsList.some(function (p) {
    return p.id === specUid;
  }) ? specUid : oppsList[0] ? oppsList[0].id : null;
  var selSpecP = oppsList.find(function (p) {
    return p.id === selSpecUid;
  });
  var myGodEntry = godBoards[myId] || {};
  var myFinTms = myGodEntry.timeMs || 0;
  var finsBeforeMe = players.filter(function (p) {
    return p.id !== myId && godBoards[p.id] && godBoards[p.id].state === 'finished' && (godBoards[p.id].timeMs || 0) < myFinTms;
  });
  var isFirstAkari = myOutcome === 'finished' && finsBeforeMe.length === 0;
  var showGodView = !!(mpOn && mpRef.current.mode !== 'coop' && (myOutcome || iAmSpecRef.current) && puzzle);
  return /*#__PURE__*/React.createElement("div", {
    key: "akari-game",
    className: "plat-game-viewport relative font-sans"
  }, /*#__PURE__*/React.createElement("div", {
    ref: platFrameRef,
    className: "w-full max-w-[1200px] flex-1 min-h-0 overflow-visible"
  }), ptcSlot && ReactDOM.createPortal( /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    className: "flex items-center gap-2"
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex-1 h-3.5 bg-white border-2 border-[#1E293B] rounded-full overflow-hidden"
  }, /*#__PURE__*/React.createElement("div", {
    className: "h-full bg-[#1E293B] transition-all duration-300 plat-pbar",
    style: {
      width: Math.round(dispProgress * 100) + '%'
    }
  })), /*#__PURE__*/React.createElement("span", {
    className: "font-black text-xs text-[#1E293B] whitespace-nowrap"
  }, "\u9032\u5EA6 ", /*#__PURE__*/React.createElement(PlatPct, {
    value: Math.round(dispProgress * 100)
  }), "\u30FB\u7167\u4EAE ", /*#__PURE__*/React.createElement(PlatPct, {
    value: litPct
  }))), outaged && /*#__PURE__*/React.createElement("div", {
    className: "mt-2 bg-[#1E293B] text-[#60A5FA] border-2 border-[#1E293B] font-black text-sm rounded-lg px-3 py-1.5 text-center animate-pulse"
  }, "\u26A1 \u65B7\u96FB\u4E2D\u2026\u5149\u6688\u66AB\u6642\u6D88\u5931\uFF085s\uFF09"), itemToast && /*#__PURE__*/React.createElement("div", {
    className: "mt-2 bg-white border-2 border-[#1E293B] text-[#1E293B] font-black text-sm rounded-lg px-3 py-1.5 text-center shadow-[2px_2px_0px_#1E293B]"
  }, itemToast)), ptcSlot), frameBody && ReactDOM.createPortal( /*#__PURE__*/React.createElement("div", {
    className: "flex-1 min-h-0 w-full flex flex-col overflow-visible"
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex-1 min-h-0 w-full overflow-y-auto p-2 md:p-3 flex flex-col"
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex-1 min-h-0 w-full flex gap-2 md:gap-4 items-stretch " + (isPortraitLayout ? "flex-col" : "flex-row") + (showGodView && !viewMyBoard ? " hidden" : "")
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex-1 min-h-0 min-w-0 flex flex-col overflow-auto custom-scrollbar" + (mpOn && iAmSpecRef.current ? " hidden" : "")
  }, /*#__PURE__*/React.createElement("div", {
    ref: boardScrollRef,
    className: "akari-board-scroll overflow-auto m-auto max-w-full max-h-full",
    onPointerMove: onBoardMove,
    onPointerCancel: onBoardCancel
  }, /*#__PURE__*/React.createElement("div", {
    className: "inline-grid gap-[3px] p-[6px] bg-white border-4 border-[#1E293B] rounded-2xl shadow-[4px_4px_0px_#1E293B]",
    style: {
      gridTemplateColumns: 'repeat(' + (puzzle ? puzzle.w : 10) + ', ' + cellPx + 'px)'
    }
  }, puzzle && cells.map(function (cv, i) {
    var isWall = P.walls.has(i);
    if (isWall) {
      var n = P.numbers.has(i) ? P.numbers.get(i) : null;
      var nst = n != null ? numState.get(i) : null;
      return /*#__PURE__*/React.createElement("div", {
        key: i,
        className: "flex items-center justify-center bg-[#1E293B] rounded-[4px] font-black select-none",
        style: {
          width: cellPx,
          height: cellPx,
          fontSize: Math.round(cellPx * 0.5)
        }
      }, n != null ? /*#__PURE__*/React.createElement("span", {
        style: {
          color: nst === 'ok' ? '#4ADE80' : nst === 'over' ? '#F87171' : '#60A5FA'
        }
      }, n) : null);
    }
    var isBulb = cv === 1,
      isLocked = cv === 3,
      isCross = cv === 2,
      isDraft = cv === 4,
      lit = litVis.has(i),
      bad = confBad.has(i);
    var ownUid = mpRef.current.mode === 'coop' ? owners[i] || '' : '';
    var partner = ownUid && ownUid !== myId ? players.find(function (p) {
      return p.id === ownUid;
    }) : null;
    var coopDraft = mpRef.current.mode === 'coop' && cv === 0 && coopDraftRef.current.has(i);
    var isHintCell = !!(hintRef.current && hintRef.current.hl && hintRef.current.hl.idx === i && cv !== 1 && cv !== 3 && !(hintRef.current.hl.kind === 'mark' && cv === 2)); // v1.85.0 提示高亮（只在本機）
    var cellCls = "relative flex items-center justify-center rounded-[4px] select-none touch-none" + (bad ? " border-2 border-[#DC2626]" : isLocked ? " border-2 border-[#4ADE80] ring-2 ring-[#16A34A]" : " border border-[#CBD5E1]") + (!isBulb && !isLocked && lit ? " lit-cell" : "") + (isBulb && newBulbRef.current === i ? " akari-bulb-new" : "");
    return /*#__PURE__*/React.createElement("button", {
      key: i,
      "data-cell": i,
      "data-hint": isHintCell ? '1' : undefined,
      onPointerDown: function onPointerDown(e) {
        return onCellDown(i, e);
      },
      onPointerUp: function onPointerUp(e) {
        return onCellUp(i, e);
      },
      onClick: function onClick() {
        return onCellClick(i);
      },
      className: cellCls,
      style: {
        width: cellPx,
        height: cellPx,
        fontSize: Math.round(cellPx * 0.52),
        background: isBulb || isLocked ? '#60A5FA' : lit ? '#FEF9C3' : '#FFFFFF',
        boxShadow: isHintCell ? 'inset 0 0 0 3px #F59E0B' : bad ? 'inset 0 0 0 2px #DC2626' : partner && isBulb ? 'inset 0 0 0 3px ' + partner.color : isBulb && !outaged ? '0 0 10px 2px rgba(96,165,250,0.45)' : 'none'
      }
    }, isBulb || isLocked ? '💡' : isHintCell ? /*#__PURE__*/React.createElement("span", {
      "data-hint-ghost": "1",
      style: {
        opacity: 0.55,
        filter: 'grayscale(0.2)'
      }
    }, hintRef.current.hl.kind === 'mark' ? /*#__PURE__*/React.createElement("span", {
      className: "font-black",
      style: {
        color: '#B45309'
      }
    }, "\u2715") : '💡') : isCross ? /*#__PURE__*/React.createElement("span", {
      className: "font-black",
      style: {
        color: partner ? partner.color : '#64748B'
      }
    }, "\u2715") : isDraft || coopDraft ? /*#__PURE__*/React.createElement("span", {
      "data-draft": "1",
      className: "flex items-center justify-center rounded-full",
      style: {
        width: '82%',
        height: '82%',
        border: '2px dashed #1E293B',
        opacity: 0.8
      }
    }, /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: Math.round(cellPx * 0.34),
        opacity: 0.55,
        filter: 'grayscale(0.3)'
      }
    }, "\uD83D\uDCA1")) : '', isLocked && /*#__PURE__*/React.createElement("span", {
      className: "absolute -bottom-0.5 -right-0.5 leading-none bg-[#16A34A] text-white rounded-full px-0.5 border border-[#1E293B]",
      style: {
        fontSize: Math.max(8, Math.round(cellPx * 0.25))
      }
    }, "\uD83D\uDD12"), partner && isBulb && /*#__PURE__*/React.createElement("span", {
      "data-partner-dot": "1",
      className: "absolute top-0 right-0 rounded-full border border-white",
      style: {
        width: Math.max(8, Math.round(cellPx * 0.26)),
        height: Math.max(8, Math.round(cellPx * 0.26)),
        background: partner.color
      }
    }));
  })))), !(mpOn && iAmSpecRef.current) && /*#__PURE__*/React.createElement("aside", {
    className: isPortraitLayout ? "w-full shrink-0 max-h-[44%] overflow-y-auto custom-scrollbar flex flex-col gap-2" : "w-[330px] xl:w-[360px] shrink-0 overflow-y-auto custom-scrollbar flex flex-col gap-2.5"
  }, mpOn && itemsLive() && !iAmSpecRef.current && !myOutcome && mpPhase === 'playing' && /*#__PURE__*/React.createElement("div", {
    className: "plat-item-rail bg-white border-[3px] border-[#1E293B] rounded-xl p-2 md:p-3 shadow-[3px_3px_0px_#1E293B] flex flex-col gap-1.5 md:gap-2 shrink-0"
  }, !isPortraitLayout && /*#__PURE__*/React.createElement("div", {
    className: "flex items-center justify-between"
  }, /*#__PURE__*/React.createElement("span", {
    className: "font-black text-xs text-[#1E293B]"
  }, "\u5927\u4E82\u9B25\u9053\u5177"), /*#__PURE__*/React.createElement("span", {
    className: "font-bold text-[10px] text-[#475569]"
  }, "\u6EFF 3 \u500B\u81EA\u52D5\u767C\u52D5")), /*#__PURE__*/React.createElement("div", {
    className: isPortraitLayout ? "grid grid-cols-2 gap-1.5 items-stretch" : "flex flex-col gap-2"
  }, /*#__PURE__*/React.createElement("div", {
    className: "p-1.5 md:p-2.5 bg-[#F1F5F9] border-2 border-[#1E293B] rounded-lg flex flex-col justify-center gap-1",
    title: "\u5B8C\u6210\u6578\u5B57\u7246\uFF081~4\uFF09\u5404 +0.5\uFF0C\u6EFF 1.0 \u81EA\u52D5\u9001\u4E00\u76DE\u9396\u5B9A\u71C8\u7D66\u843D\u5F8C\u5C0D\u624B\uFF08\u82E5\u7121\u843D\u5F8C\u5C0D\u624B\u6216\u5EF6\u9072\u5167\u5247\u66AB\u5B58\uFF09"
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex items-center justify-between text-[11px] font-black text-[#1E293B] gap-1"
  }, /*#__PURE__*/React.createElement("span", {
    className: "whitespace-nowrap"
  }, /*#__PURE__*/React.createElement(PlatIc, {
    name: "gift",
    fallback: "\uD83C\uDF81"
  }), " \u79AE\u7269\u984D\u5EA6 ", giftCreditRef.current.toFixed(1), "/1.0"), !isPortraitLayout && /*#__PURE__*/React.createElement("span", {
    className: "text-[#475569] text-[10px]"
  }, "\u81EA\u52D5\u7D2F\u7A4D")), /*#__PURE__*/React.createElement("div", {
    className: "w-full h-2 bg-[#E2E8F0] border border-[#1E293B] rounded-full overflow-hidden"
  }, /*#__PURE__*/React.createElement("div", {
    className: "h-full bg-[#4ADE80] transition-all duration-300",
    style: {
      width: giftPct + '%'
    }
  }))), /*#__PURE__*/React.createElement("button", {
    onClick: fireTrap,
    disabled: (myItems.trap || 0) <= 0,
    className: "plat-btn-hard w-full py-1.5 md:py-2 px-2 md:px-3 bg-[#FB923C] text-[#1E293B] border-2 border-[#1E293B] rounded-lg font-black text-xs md:text-sm shadow-[2px_2px_0px_#1E293B] disabled:opacity-40 disabled:shadow-none flex items-center justify-between gap-1",
    title: "\u65B7\u96FB\u9677\u9631\uFF1A\u8B93\u4E00\u4F4D\u5C0D\u624B\u7684\u71C8\u5149\u6688\u6D88\u5931 5 \u79D2"
  }, /*#__PURE__*/React.createElement("span", {
    className: "whitespace-nowrap"
  }, /*#__PURE__*/React.createElement(PlatIc, {
    name: "bolt",
    fallback: "\u26A1"
  }), " \u65B7\u96FB\u9677\u9631"), /*#__PURE__*/React.createElement("span", {
    className: "font-mono text-[10px] md:text-xs px-1.5 py-0.5 bg-white border border-[#1E293B] rounded"
  }, myItems.trap || 0, "/3")))), /*#__PURE__*/React.createElement("div", {
    className: "bg-white border-4 border-[#1E293B] rounded-xl p-3 shadow-[4px_4px_0px_#1E293B] flex flex-col gap-2.5"
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex items-center justify-between"
  }, /*#__PURE__*/React.createElement("span", {
    className: "font-black text-sm text-[#1E293B]"
  }, "\u7167\u660E\u8207\u6A19\u8A18"), /*#__PURE__*/React.createElement("span", {
    className: "font-bold text-xs text-[#475569]"
  }, "\u7167\u4EAE ", /*#__PURE__*/React.createElement(PlatPct, {
    value: litPct
  }))), /*#__PURE__*/React.createElement("div", {
    className: "grid grid-cols-3 gap-1.5",
    role: "group",
    "aria-label": "\u7F8E\u8853\u71C8\u64CD\u4F5C\u6A21\u5F0F"
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: function onClick() {
      return setMode('tap');
    },
    className: "plat-btn-hard py-1.5 px-2 border-2 border-[#1E293B] rounded-lg font-black text-xs shadow-[2px_2px_0px_#1E293B] " + (mode === 'tap' ? "bg-[#60A5FA] text-[#1E293B]" : "bg-[#F1F5F9] text-[#475569]")
  }, "\uD83D\uDCA1 \u653E\u71C8"), /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: function onClick() {
      return setMode('draft');
    },
    className: "plat-btn-hard py-1.5 px-2 border-2 border-[#1E293B] rounded-lg font-black text-xs shadow-[2px_2px_0px_#1E293B] " + (mode === 'draft' ? "bg-[#60A5FA] text-[#1E293B]" : "bg-[#F1F5F9] text-[#475569]")
  }, "\u270F\uFE0F \u8349\u7A3F\u71C8"), /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: function onClick() {
      return setMode('cross');
    },
    className: "plat-btn-hard py-1.5 px-2 border-2 border-[#1E293B] rounded-lg font-black text-xs shadow-[2px_2px_0px_#1E293B] " + (mode === 'cross' ? "bg-[#60A5FA] text-[#1E293B]" : "bg-[#F1F5F9] text-[#475569]")
  }, "\u2716\uFE0F \u5857\u53C9")), !(mpOn && (iAmSpecRef.current || myOutcome)) && /*#__PURE__*/React.createElement("div", {
    className: "grid grid-cols-5 gap-1 pt-2 border-t-2 border-[#CBD5E1]"
  }, /*#__PURE__*/React.createElement("button", {
    "data-akari-undo": true,
    onClick: doUndo,
    disabled: !(mpRef.current.mode === 'coop' ? coopHistRef.current.past.length : histRef.current.past.length) || !canPlayNow(),
    className: "plat-btn-hard py-1.5 px-1 bg-[#F1F5F9] border-2 border-[#1E293B] rounded-lg font-black text-[11px] shadow-[2px_2px_0px_#1E293B] disabled:opacity-40 disabled:shadow-none text-[#1E293B]",
    title: "\u4E0A\u4E00\u6B65\uFF08\u5FA9\u539F\uFF09"
  }, /*#__PURE__*/React.createElement(PlatIc, {
    name: "back",
    fallback: "\u21A9\uFE0F"
  }), " \u5FA9\u539F"), /*#__PURE__*/React.createElement("button", {
    "data-akari-redo": true,
    onClick: doRedo,
    disabled: !(mpRef.current.mode === 'coop' ? coopHistRef.current.future.length : histRef.current.future.length) || !canPlayNow(),
    className: "plat-btn-hard py-1.5 px-1 bg-[#F1F5F9] border-2 border-[#1E293B] rounded-lg font-black text-[11px] shadow-[2px_2px_0px_#1E293B] disabled:opacity-40 disabled:shadow-none text-[#1E293B]",
    title: "\u4E0B\u4E00\u6B65\uFF08\u91CD\u505A\uFF09"
  }, /*#__PURE__*/React.createElement(PlatIc, {
    name: "redo",
    fallback: "\u21AA"
  }), " \u91CD\u505A"), /*#__PURE__*/React.createElement("button", {
    "data-akari-reset": true,
    onClick: doReset,
    disabled: isCoop() || !canPlayNow(),
    className: "plat-btn-hard py-1.5 px-1 bg-[#F1F5F9] border-2 border-[#1E293B] rounded-lg font-black text-[11px] shadow-[2px_2px_0px_#1E293B] disabled:opacity-40 disabled:shadow-none text-[#1E293B]",
    title: "\u91CD\u7F6E\u76E4\u9762"
  }, "\u21BA \u91CD\u7F6E"), /*#__PURE__*/React.createElement("button", {
    "data-akari-new": true,
    onClick: function onClick() {
      if (!mpOn) {
        if (isDaily) startDaily(dailyDate);else startSolo(sizeId);
      }
    },
    disabled: mpOn,
    className: "plat-btn-hard py-1.5 px-1 bg-[#F1F5F9] border-2 border-[#1E293B] rounded-lg font-black text-[11px] shadow-[2px_2px_0px_#1E293B] disabled:opacity-40 disabled:shadow-none text-[#1E293B]",
    title: "\u65B0\u984C"
  }, /*#__PURE__*/React.createElement(PlatIc, {
    name: "refresh",
    fallback: "\uD83D\uDD04"
  }), " \u65B0\u984C"), /*#__PURE__*/React.createElement("button", {
    "data-akari-save": true,
    onClick: function onClick() {
      if (!mpOn) {
        setSaveCode('');
        setShowSaveModal(true);
      }
    },
    disabled: mpOn,
    className: "plat-btn-hard py-1.5 px-1 bg-[#F1F5F9] border-2 border-[#1E293B] rounded-lg font-black text-[11px] shadow-[2px_2px_0px_#1E293B] disabled:opacity-40 disabled:shadow-none text-[#1E293B]",
    title: "\u5B58\u6A94/\u8B80\u6A94"
  }, /*#__PURE__*/React.createElement(PlatIc, {
    name: "save",
    fallback: "\uD83D\uDCBE"
  }), " \u5B58\u6A94"), /*#__PURE__*/React.createElement("span", {
    className: "hidden"
  }, histVer))))), mpOn && mpRef.current.mode !== 'coop' && (myOutcome || iAmSpecRef.current) && puzzle && /*#__PURE__*/React.createElement("div", {
    className: "mt-4 w-full max-w-xl bg-[#FFFAF0] border-4 border-[#1E293B] rounded-[20px] shadow-[8px_8px_0px_#1E293B] p-4 animate-fadeIn"
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex items-center justify-between gap-2 flex-wrap mb-3 pb-2 border-b-2 border-[#CBD5E1]"
  }, /*#__PURE__*/React.createElement("span", {
    className: "inline-flex items-center gap-1.5 px-3 py-1 border-2 border-[#1E293B] rounded-md font-black text-sm shadow-[2px_2px_0px_#1E293B] " + (iAmSpecRef.current ? "bg-[#60A5FA] text-[#1E293B]" : isFirstAkari ? "bg-[#1E293B] text-[#FFCC00]" : "bg-[#4ADE80] text-[#1E293B]")
  }, iAmSpecRef.current ? '👁️ 觀戰者模式' : isFirstAkari ? '#1 率先完賽（' + fmtMS(myFinTms) + '）' : '🏁 已完賽・觀戰中'), /*#__PURE__*/React.createElement("div", {
    className: "flex items-center gap-2"
  }, !iAmSpecRef.current && myOutcome === 'finished' && /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: function onClick() {
      var nx = !viewMyBoard;
      setViewMyBoard(nx);
      if (nx && boardScrollRef.current && boardScrollRef.current.scrollIntoView) {
        try {
          boardScrollRef.current.scrollIntoView({
            behavior: 'smooth',
            block: 'center'
          });
        } catch (e) {}
      }
    },
    className: "plat-btn-hard px-3 py-1 bg-white text-[#1E293B] border-2 border-[#1E293B] rounded-md font-black text-xs shadow-[2px_2px_0px_#1E293B]"
  }, viewMyBoard ? '返回上帝視角' : '看我的盤面'), /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: openGodLeaveMenu,
    className: "plat-btn-hard px-3 py-1 bg-white text-[#475569] border-2 border-[#1E293B] rounded-md font-black text-xs shadow-[2px_2px_0px_#1E293B]"
  }, "\uD83D\uDEAA \u9000\u51FA"))), !viewMyBoard ? /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("div", {
    className: "flex gap-1.5 flex-wrap mb-3"
  }, oppsList.map(function (p) {
    var g = godBoards[p.id] || {
      progress: 0,
      state: 'playing'
    };
    return /*#__PURE__*/React.createElement("button", {
      key: p.id,
      onClick: function onClick() {
        return setSpecUid(p.id);
      },
      className: "plat-btn-hard px-2.5 py-1 rounded-full border-2 border-[#1E293B] font-black text-xs shadow-[2px_2px_0px_#1E293B] " + (selSpecUid === p.id ? "bg-[#1E293B] text-white" : "bg-white text-[#1E293B]")
    }, /*#__PURE__*/React.createElement("span", {
      className: "inline-block w-2.5 h-2.5 rounded-full border border-[#1E293B] mr-1",
      style: {
        background: p.color
      }
    }), p.name, "\u30FB", g.state === 'finished' ? /*#__PURE__*/React.createElement(PlatIc, {
      name: "flag",
      fallback: "\uD83C\uDFC1"
    }) : /*#__PURE__*/React.createElement(PlatPct, {
      value: Math.floor((g.progress || 0) * 100)
    }));
  })), selSpecUid && godBoards[selSpecUid] && typeof godBoards[selSpecUid].cells === 'string' && P && /*#__PURE__*/React.createElement("div", {
    className: "flex justify-center bg-white border-2 border-[#1E293B] rounded-xl p-2"
  }, /*#__PURE__*/React.createElement("div", {
    className: "inline-grid gap-[2px] p-[4px] bg-[#DBEAFE] border-2 border-[#1E293B] rounded-xl",
    style: {
      gridTemplateColumns: 'repeat(' + puzzle.w + ', 18px)'
    }
  }, godBoards[selSpecUid].cells.split('').map(function (ch, i) {
    if (P.walls.has(i)) {
      var n = P.numbers.has(i) ? P.numbers.get(i) : null;
      return /*#__PURE__*/React.createElement("div", {
        key: i,
        className: "flex items-center justify-center bg-[#1E293B] rounded-[3px] font-black text-[#60A5FA]",
        style: {
          width: 18,
          height: 18,
          fontSize: 10
        }
      }, n != null ? n : '');
    }
    var v = Number(ch);
    return /*#__PURE__*/React.createElement("div", {
      key: i,
      className: "flex items-center justify-center rounded-[3px] border border-[#CBD5E1]",
      style: {
        width: 18,
        height: 18,
        fontSize: 11,
        background: v === 1 || v === 3 ? '#60A5FA' : '#FFFFFF',
        boxShadow: v === 3 ? 'inset 0 0 0 2px #16A34A' : 'none'
      }
    }, v === 1 || v === 3 ? '💡' : v === 2 ? /*#__PURE__*/React.createElement("span", {
      className: "text-slate-400 font-black"
    }, "\u2715") : '');
  }))), selSpecUid && !(godBoards[selSpecUid] && typeof godBoards[selSpecUid].cells === 'string') && /*#__PURE__*/React.createElement("p", {
    className: "text-center font-bold text-slate-500 text-sm py-3"
  }, "\u7B49\u5F85 ", selSpecP ? selSpecP.name : '對手', " \u7684\u76E4\u9762\u540C\u6B65\u2026")) : /*#__PURE__*/React.createElement("p", {
    className: "font-black text-slate-600 text-center py-3 text-sm"
  }, "\u6B63\u5728\u6AA2\u8996\u81EA\u5DF1\u7684\u76E4\u9762\uFF08\u4E0A\u65B9\u53EF\u6ED1\u52D5\u67E5\u770B\uFF0C\u9EDE\u300C\u8FD4\u56DE\u4E0A\u5E1D\u8996\u89D2\u300D\u5207\u56DE\u5C0D\u624B\uFF09"), /*#__PURE__*/React.createElement("div", {
    className: "mt-3 pt-3 border-t-2 border-[#CBD5E1] flex items-center justify-between gap-2 flex-wrap"
  }, /*#__PURE__*/React.createElement("span", {
    className: "font-black text-xs text-[#475569]"
  }, "\u89C0\u6230\u4E92\u52D5\uFF1A"), /*#__PURE__*/React.createElement("div", {
    className: "flex items-center gap-1.5 flex-wrap"
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: function onClick() {
      if (typeof window !== 'undefined' && window.PlatCheer) window.PlatCheer.send('cheer');
    },
    className: "plat-btn-hard px-3 py-1 bg-[#FFCC00] text-[#1E293B] border-2 border-[#1E293B] rounded-md font-black text-xs shadow-[2px_2px_0px_#1E293B]"
  }, "\uD83D\uDCE3 \u9001\u51FA\u52A0\u6CB9"), /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: function onClick() {
      if (typeof window !== 'undefined' && window.PlatCheer) window.PlatCheer.send('clap');
    },
    className: "plat-btn-hard px-3 py-1 bg-[#4ADE80] text-[#1E293B] border-2 border-[#1E293B] rounded-md font-black text-xs shadow-[2px_2px_0px_#1E293B]"
  }, "\uD83D\uDC4F \u5168\u5834\u62CD\u624B"), /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: function onClick() {
      if (typeof window !== 'undefined' && window.PlatCheer) window.PlatCheer.send('wow');
    },
    className: "plat-btn-hard px-3 py-1 bg-white text-[#1E293B] border-2 border-[#1E293B] rounded-md font-black text-xs shadow-[2px_2px_0px_#1E293B]"
  }, "\uD83D\uDE2E \u9A5A\u547C\u9023\u9023")))), mpOn && mpRef.current.mode === 'coop' && coopWonMs > 0 && /*#__PURE__*/React.createElement("div", {
    "data-coop-won": "1",
    className: "mt-4 w-full max-w-[560px] bg-[#FFFAF0] border-4 border-[#1E293B] rounded-[20px] shadow-[8px_8px_0px_#1E293B] p-5 text-center flex flex-col items-center gap-2"
  }, /*#__PURE__*/React.createElement("div", {
    className: "w-12 h-12 rounded-full bg-[#4ADE80] border-4 border-[#1E293B] flex items-center justify-center text-2xl shadow-[2px_2px_0px_#1E293B]"
  }, /*#__PURE__*/React.createElement(PlatIc, {
    name: "users",
    fallback: "\uD83E\uDD1D"
  })), /*#__PURE__*/React.createElement("div", {
    className: "font-black text-[#1E293B] text-xl"
  }, "\u5171\u540C\u5B8C\u8CFD\uFF01"), /*#__PURE__*/React.createElement("div", {
    className: "font-bold text-[#475569] text-sm"
  }, "\u5168\u968A\u4E00\u8D77\u9EDE\u4EAE\u4E86\u6574\u76E4\u30FB\u7528\u6642 ", String(Math.floor(coopWonMs / 60000)).padStart(2, '0'), ":", String(Math.floor(coopWonMs / 1000) % 60).padStart(2, '0'))), status === 'won' && winInfo && !mpOn && /*#__PURE__*/React.createElement("div", {
    className: "mt-4 w-full max-w-[560px] bg-[#FFFAF0] border-4 border-[#1E293B] rounded-[20px] shadow-[8px_8px_0px_#1E293B] p-5 text-center flex flex-col items-center gap-3"
  }, /*#__PURE__*/React.createElement("div", {
    className: "w-14 h-14 rounded-full bg-[#FFCC00] border-4 border-[#1E293B] flex items-center justify-center text-3xl shadow-[2px_2px_0px_#1E293B]"
  }, /*#__PURE__*/React.createElement(PlatIc, {
    name: "trophyGold",
    fallback: "\uD83C\uDFC6"
  })), /*#__PURE__*/React.createElement("div", {
    className: "text-2xl font-black text-[#1E293B]"
  }, "\uD83C\uDF89 \u606D\u559C\u904E\u95DC\uFF01"), /*#__PURE__*/React.createElement("div", {
    className: "flex items-center gap-2",
    "aria-label": "\u7372\u5F97 3 \u9846\u91D1\u661F"
  }, /*#__PURE__*/React.createElement("svg", {
    width: "26",
    height: "26",
    viewBox: "0 0 24 24",
    fill: "#FFCC00",
    stroke: "#1E293B",
    strokeWidth: "2",
    strokeLinejoin: "round"
  }, /*#__PURE__*/React.createElement("polygon", {
    points: "12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"
  })), /*#__PURE__*/React.createElement("svg", {
    width: "30",
    height: "30",
    viewBox: "0 0 24 24",
    fill: "#FFCC00",
    stroke: "#1E293B",
    strokeWidth: "2",
    strokeLinejoin: "round"
  }, /*#__PURE__*/React.createElement("polygon", {
    points: "12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"
  })), /*#__PURE__*/React.createElement("svg", {
    width: "26",
    height: "26",
    viewBox: "0 0 24 24",
    fill: "#FFCC00",
    stroke: "#1E293B",
    strokeWidth: "2",
    strokeLinejoin: "round"
  }, /*#__PURE__*/React.createElement("polygon", {
    points: "12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"
  }))), /*#__PURE__*/React.createElement("div", {
    className: "w-full p-3 bg-white border-2 border-[#1E293B] rounded-xl flex items-center justify-between gap-2"
  }, /*#__PURE__*/React.createElement("div", {
    className: "text-left"
  }, /*#__PURE__*/React.createElement("div", {
    className: "text-xs font-bold text-[#475569]"
  }, "\u5B8C\u8CFD\u7528\u6642"), /*#__PURE__*/React.createElement("div", {
    className: "font-mono font-black text-xl text-[#1E293B]"
  }, String(Math.floor(winInfo.secs / 60)).padStart(2, '0'), ":", String(winInfo.secs % 60).padStart(2, '0'))), winInfo.isDaily && winInfo.dateStr === todayStr() && streakInfo.count > 0 && /*#__PURE__*/React.createElement("span", {
    className: "px-2.5 py-1 bg-[#FFCC00] text-[#1E293B] border-2 border-[#1E293B] rounded-full text-xs font-black shadow-[2px_2px_0px_#1E293B]"
  }, /*#__PURE__*/React.createElement(PlatIc, {
    name: "flame",
    fallback: "\uD83D\uDD25"
  }), " \u9023\u52DD ", streakInfo.count, " \u5929")), /*#__PURE__*/React.createElement("div", {
    className: "w-full flex gap-2 justify-center"
  }, !winInfo.isDaily && /*#__PURE__*/React.createElement("button", {
    onClick: function onClick() {
      return startSolo(sizeId);
    },
    className: "plat-btn-hard flex-1 py-2.5 bg-[#60A5FA] border-4 border-[#1E293B] rounded-xl font-black text-[#1E293B] shadow-[4px_4px_0px_#1E293B]"
  }, /*#__PURE__*/React.createElement(PlatIc, {
    name: "refresh",
    fallback: "\uD83D\uDD01"
  }), " \u518D\u4F86\u4E00\u5C40"), /*#__PURE__*/React.createElement("button", {
    onClick: function onClick() {
      setScreen('home');
      setPuzzle(null);
      puzzleRef.current = null;
    },
    className: "plat-btn-hard flex-1 py-2.5 bg-white border-4 border-[#1E293B] rounded-xl font-black text-[#1E293B] shadow-[4px_4px_0px_#1E293B]"
  }, /*#__PURE__*/React.createElement(PlatIc, {
    name: "home",
    fallback: "\uD83C\uDFE0"
  }), " \u56DE\u9996\u9801")))), /*#__PURE__*/React.createElement("div", {
    ref: platBarRef,
    className: "shrink-0 w-full relative z-30 overflow-visible"
  })), frameBody), showSaveModal && !mpOn && /*#__PURE__*/React.createElement("div", {
    className: "fixed inset-0 bg-[#1E293B]/60 z-[70] flex items-center justify-center p-4"
  }, /*#__PURE__*/React.createElement("div", {
    className: "bg-[#FFFAF0] border-4 border-[#1E293B] rounded-[20px] p-6 shadow-[8px_8px_0px_#1E293B] w-full max-w-md animate-popIn"
  }, /*#__PURE__*/React.createElement("h2", {
    className: "text-2xl font-black text-[#1E293B] mb-2 border-b-4 border-[#60A5FA] inline-block pb-1"
  }, "\uD83D\uDCBE \u5B58\u6A94\u8207\u8B80\u6A94"), /*#__PURE__*/React.createElement("p", {
    className: "text-sm font-bold text-[#475569] mb-4"
  }, "\u5C07\u9032\u5EA6\u8F49\u63DB\u70BA\u4EE3\u78BC\uFF0C\u4E0B\u6B21\u8CBC\u4E0A\u4EE3\u78BC\u5373\u53EF\u6062\u5FA9\uFF01"), /*#__PURE__*/React.createElement("div", {
    className: "mb-6"
  }, /*#__PURE__*/React.createElement("button", {
    onClick: handleSaveCode,
    className: "plat-btn-hard w-full py-3 bg-[#60A5FA] text-[#1E293B] border-4 border-[#1E293B] rounded-xl font-black shadow-[4px_4px_0px_#1E293B] mb-3 text-base md:text-lg"
  }, "\u7522\u751F\u9032\u5EA6\u4EE3\u78BC (\u81EA\u52D5\u8907\u88FD)"), /*#__PURE__*/React.createElement("div", {
    className: "relative"
  }, /*#__PURE__*/React.createElement("textarea", {
    id: "akariSaveCodeTextarea",
    value: saveCode,
    onChange: function onChange(e) {
      return setSaveCode(e.target.value);
    },
    placeholder: "\u9EDE\u64CA\u4E0A\u65B9\u6309\u9215\u751F\u6210\uFF0C\u6216\u662F\u624B\u52D5\u8CBC\u4E0A\u820A\u4EE3\u78BC\u81F3\u6B64\u8655",
    rows: "4",
    className: "w-full border-2 border-[#1E293B] rounded-xl p-3 pb-12 font-mono text-sm outline-none focus:bg-white break-all bg-white"
  }), /*#__PURE__*/React.createElement("button", {
    onClick: handleQuickPaste,
    className: "plat-btn-hard plat-btn-hard-2 absolute bottom-3 right-3 bg-[#FFCC00] text-[#1E293B] px-3 py-1.5 rounded-lg text-sm font-black border-2 border-[#1E293B] shadow-[2px_2px_0px_#1E293B]"
  }, "\uD83D\uDCCB \u5FEB\u901F\u8CBC\u4E0A"))), /*#__PURE__*/React.createElement("div", {
    className: "flex gap-4"
  }, /*#__PURE__*/React.createElement("button", {
    onClick: function onClick() {
      return setShowSaveModal(false);
    },
    className: "plat-btn-hard flex-1 py-3 bg-white border-4 border-[#1E293B] rounded-xl font-black text-[#1E293B] shadow-[4px_4px_0px_#1E293B]"
  }, "\u95DC\u9589"), /*#__PURE__*/React.createElement("button", {
    onClick: handleLoadCode,
    className: "plat-btn-hard flex-1 py-3 bg-[#4ADE80] text-[#1E293B] border-4 border-[#1E293B] rounded-xl font-black shadow-[4px_4px_0px_#1E293B]"
  }, "\u8F09\u5165\u4EE3\u78BC")))));
}
ReactDOM.createRoot(document.getElementById('akari-root')).render( /*#__PURE__*/React.createElement(window.PlatBoundary, null, React.createElement(AkariGame, null)));