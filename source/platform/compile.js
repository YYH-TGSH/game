// build 用：以兩款遊戲各自的 Babel 版本預編譯 app 程式碼
// 路徑一律相對本檔位置解析（稽核 H-02：原寫死 /home/hatch 絕對路徑＋/tmp 中間檔，換機器/CI 即無法建置、平行建置會互覆）
// Babel 本體已 vendored 在 ./tools/：babel6.min.js = babel-standalone 6（數橋）、babel7.min.js = @babel/standalone 7（數獨/踩地雷）
const fs = require('fs');
const path = require('path');
const HERE = __dirname;
const WS = path.join(HERE, '..');

const ALL_GAMES = ['sudoku', 'hashi', 'mines', 'akari'];
const GAMES = {
  sudoku: {
    src: path.join(WS, 'sudoku-site', 'js', 'app.js'),
    out: 'plat-sudoku-compiled.js',
    babel: 'b7',
    presets: ['env', 'react'],
    rootId: 'sudoku-root',
    createPattern: 'React.createElement(SudokuGame)'
  },
  hashi: {
    src: path.join(WS, 'hashi-site', 'js', 'app.js'),
    out: 'plat-hashi-compiled.js',
    babel: 'b6',
    presets: ['es2015', 'react', 'stage-2'],
    rootId: 'hashi-root',
    createPattern: 'React.createElement(HashiGame, null)'
  },
  mines: {
    src: path.join(WS, 'mines-site', 'js', 'app.js'),
    out: 'plat-mines-compiled.js',
    babel: 'b7',
    presets: ['env', 'react'],
    rootId: 'mines-root',
    createPattern: 'React.createElement(MinesGame)'
  },
  akari: {
    src: path.join(WS, 'akari-site', 'js', 'app.js'),
    out: 'plat-akari-compiled.js',
    babel: 'b7',
    presets: ['env', 'react'],
    rootId: 'akari-root',
    createPattern: 'React.createElement(AkariGame, null)'
  }
};

let selected = ALL_GAMES.slice();
let OUTDIR = path.join(HERE, '.build');

const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i++) {
  const arg = argv[i];
  if (arg === '--only' || arg.startsWith('--only=')) {
    let val;
    if (arg.startsWith('--only=')) {
      val = arg.slice('--only='.length);
    } else {
      if (i + 1 >= argv.length || argv[i + 1].startsWith('--')) {
        console.error('Error: --only requires a comma-separated list of games. Valid games: ' + ALL_GAMES.join(', '));
        process.exit(1);
      }
      val = argv[++i];
    }
    const raw = val.split(',').map(s => s.trim()).filter(Boolean);
    if (!raw.length) {
      console.error('Error: --only list cannot be empty. Valid games: ' + ALL_GAMES.join(', '));
      process.exit(1);
    }
    const seen = new Set();
    const next = [];
    for (const g of raw) {
      if (!Object.prototype.hasOwnProperty.call(GAMES, g)) {
        console.error('Error: unknown game "' + g + '" in --only. Valid games: ' + ALL_GAMES.join(', '));
        process.exit(1);
      }
      if (!seen.has(g)) {
        seen.add(g);
        next.push(g);
      }
    }
    selected = next;
  } else if (arg === '--outdir' || arg.startsWith('--outdir=')) {
    let val;
    if (arg.startsWith('--outdir=')) {
      val = arg.slice('--outdir='.length);
    } else {
      if (i + 1 >= argv.length || argv[i + 1].startsWith('--')) {
        console.error('Error: --outdir requires a directory path.');
        process.exit(1);
      }
      val = argv[++i];
    }
    if (!val.trim()) {
      console.error('Error: --outdir path cannot be empty.');
      process.exit(1);
    }
    OUTDIR = path.resolve(val);
  } else {
    console.error('Error: unknown argument "' + arg + '". Usage: node compile.js [--only sudoku,hashi,mines,akari] [--outdir <path>]');
    process.exit(1);
  }
}

fs.mkdirSync(OUTDIR, { recursive: true });
const B6 = selected.includes('hashi') ? require(path.join(HERE, 'tools', 'babel6.min.js')) : null;
const B7 = selected.some(g => g !== 'hashi') ? require(path.join(HERE, 'tools', 'babel7.min.js')) : null;

function compile(srcPath, outPath, babel, presets, rootId, gameName, createPattern) {
  let code = fs.readFileSync(srcPath, 'utf8');
  code = code.replace("document.getElementById('root')", "document.getElementById('" + rootId + "')");
  if (!code.includes(rootId)) throw new Error('root replace failed: ' + srcPath);
  let out = babel.transform(code, { presets, filename: 'app.jsx' }).code;
  if (!out.includes(createPattern)) throw new Error('create pattern not found for ' + gameName + ': ' + createPattern);
  out = out.replace(createPattern, 'React.createElement(window.PlatBoundary, null, ' + createPattern + ')');
  fs.writeFileSync(outPath, out);
  console.log('compiled', srcPath, '->', outPath, Math.floor(out.length / 1024), 'KB');
}

for (const name of selected) {
  const cfg = GAMES[name];
  const babel = cfg.babel === 'b6' ? B6 : B7;
  compile(cfg.src, path.join(OUTDIR, cfg.out), babel, cfg.presets, cfg.rootId, name, cfg.createPattern);
}
