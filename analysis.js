/* ============================================================
   analysis.js — Анализ и редактор позиций + Stockfish WASM
   ============================================================ */
(function () {
  'use strict';

  const FILES = 'abcdefgh';
  const RANKS = '12345678';
  const PIECE_UNICODE = {
    K:'♔',Q:'♕',R:'♖',B:'♗',N:'♘',P:'♙',
    k:'♚',q:'♛',r:'♜',b:'♝',n:'♞',p:'♟'
  };
  const isWhite = p => !!p && p === p.toUpperCase();
  const colorOf = p => isWhite(p) ? 'w' : 'b';
  const idx = (f, r) => r * 8 + f;
  const fileOf = i => i % 8;
  const rankOf = i => (i / 8) | 0;
  const other = c => c === 'w' ? 'b' : 'w';
  const $ = id => document.getElementById(id);

  const STOCKFISH_URL = 'stockfish-19-lite-single.js';

  let editBoard = new Array(64).fill(null);
  let editTurn = 'w';
  let editCastling = { wK:true, wQ:true, bK:true, bQ:true };
  let editEp = null;
  let editHalfmove = 0;
  let editFullmove = 1;
  let selectedPiece = 'P';
  let engine = null;
  let engineReady = false;
  let engineLines = [];
  let bestMoveUci = null;
  let engineThinking = false;

  // ============================================================
  // ФИГУРЫ: ВСЕГДА ВОЗВРАЩАЕМ ЮНИКОД, ЕСЛИ КАРТИНКИ НЕТ/БИТАЯ
  // ============================================================
  function getAnalysisPieceValue(code) {
    const isValid = v => {
      if (typeof v !== 'string') return false;
      const t = v.trim();
      if (!t) return false;
      if (t.startsWith('data:') && t.length < 50) return false;
      return true;
    };

    if (typeof window.__chessGetPieceValue === 'function') {
      try {
        const v = window.__chessGetPieceValue(code);
        if (isValid(v)) return v;
      } catch {}
    }
    try {
      const setId = localStorage.getItem('chess_piece_set') || 'classic';
      const custom = JSON.parse(localStorage.getItem('chess_piece_sets') || '[]');
      const all = [
        { id: 'classic', pieces: {
            K:'♔',Q:'♕',R:'♖',B:'♗',N:'♘',P:'♙',
            k:'♚',q:'♛',r:'♜',b:'♝',n:'♞',p:'♟' } },
        { id: 'inverted', pieces: {
            K:'♚',Q:'♛',R:'♜',B:'♝',N:'♞',P:'♟',
            k:'♔',q:'♕',r:'♖',b:'♗',n:'♘',p:'♙' } },
        ...custom
      ];
      const set = all.find(s => s.id === setId) || all[0];
      const v = set && set.pieces && set.pieces[code];
      if (isValid(v)) return v;
    } catch {}
    return PIECE_UNICODE[code];
  }

  function renderAnalysisPiece(el, code) {
    el.innerHTML = '';
    const v = getAnalysisPieceValue(code);
    if (typeof v === 'string' && (v.startsWith('data:') || v.startsWith('http'))) {
      const img = document.createElement('img');
      img.className = 'piece-img';
      img.style.width = '100%';
      img.style.height = '100%';
      img.style.objectFit = 'contain';
      img.style.display = 'block';
      img.alt = code;
      img.dataset.fallback = PIECE_UNICODE[code];

      let done = false;
      const fallback = () => {
        if (done) return;
        done = true;
        img.remove();
        el.textContent = PIECE_UNICODE[code];
      };
      img.onerror = fallback;
      img.onload = () => { if (img.naturalWidth === 0) fallback(); };
      img.src = v;
      el.appendChild(img);

      setTimeout(() => {
        if (!done && img.isConnected && img.naturalWidth === 0) fallback();
      }, 300);
    } else {
      el.textContent = PIECE_UNICODE[code];
    }
  }

  // ============================================================
  // FEN
  // ============================================================
  function boardToFen(board) {
    let fen = '';
    for (let r = 7; r >= 0; r--) {
      let empty = 0;
      for (let f = 0; f < 8; f++) {
        const p = board[idx(f, r)];
        if (!p) { empty++; continue; }
        if (empty) { fen += empty; empty = 0; }
        fen += p;
      }
      if (empty) fen += empty;
      if (r > 0) fen += '/';
    }
    return fen;
  }

  function fenToBoard(fen) {
    const parts = fen.trim().split(/\s+/);
    const board = new Array(64).fill(null);
    const rows = parts[0].split('/');
    if (rows.length !== 8) throw new Error('FEN: нужно 8 рядов');
    for (let r = 0; r < 8; r++) {
      let f = 0;
      for (const ch of rows[7 - r]) {
        if (/\d/.test(ch)) { f += parseInt(ch, 10); continue; }
        if (!'KQRBNPkqrbnp'.includes(ch)) throw new Error('FEN: неизвестная фигура ' + ch);
        if (f > 7) throw new Error('FEN: переполнение ряда');
        board[idx(f, r)] = ch;
        f++;
      }
      if (f !== 8) throw new Error('FEN: ряд не равен 8');
    }
    return board;
  }

  function fullFen() {
    const cast = ((editCastling.wK?'K':'') + (editCastling.wQ?'Q':'') +
                  (editCastling.bK?'k':'') + (editCastling.bQ?'q':'')) || '-';
    return [
      boardToFen(editBoard),
      editTurn,
      cast,
      editEp !== null ? (FILES[fileOf(editEp)] + RANKS[rankOf(editEp)]) : '-',
      editHalfmove,
      editFullmove
    ].join(' ');
  }

  function loadFen(fen) {
    const parts = fen.trim().split(/\s+/);
    editBoard = fenToBoard(parts[0]);
    editTurn = parts[1] === 'b' ? 'b' : 'w';
    const cast = parts[2] || '-';
    editCastling = {
      wK: cast.includes('K'), wQ: cast.includes('Q'),
      bK: cast.includes('k'), bQ: cast.includes('q')
    };
    const ep = parts[3] || '-';
    editEp = (ep !== '-' && ep.length === 2 && FILES.includes(ep[0]) && RANKS.includes(ep[1]))
      ? idx(FILES.indexOf(ep[0]), RANKS.indexOf(ep[1])) : null;
    editHalfmove = parseInt(parts[4] || '0', 10) || 0;
    editFullmove = parseInt(parts[5] || '1', 10) || 1;
    syncEditorControls();
    renderEditorBoard();
  }

  // ============================================================
  // ГЕНЕРАЦИЯ ХОДОВ
  // ============================================================
  function pseudoMoves(board, color) {
    const moves = [];
    for (let i = 0; i < 64; i++) {
      const p = board[i];
      if (!p || colorOf(p) !== color) continue;
      const t = p.toLowerCase(), f = fileOf(i), r = rankOf(i);
      if (t === 'p') {
        const dir = color === 'w' ? 1 : -1;
        const startR = color === 'w' ? 1 : 6;
        const promoR = color === 'w' ? 7 : 0;
        const f1 = i + dir * 8;
        if (f1 >= 0 && f1 < 64 && !board[f1]) {
          if (rankOf(f1) === promoR) for (const pr of ['q','r','b','n']) moves.push({from:i,to:f1,promo:pr});
          else moves.push({from:i,to:f1});
          if (r === startR) {
            const f2 = i + dir * 16;
            if (!board[f2]) moves.push({from:i,to:f2});
          }
        }
        for (const df of [-1, 1]) {
          const nf = f + df; if (nf < 0 || nf > 7) continue;
          const c1 = i + dir * 8 + df; if (c1 < 0 || c1 > 63) continue;
          const tp = board[c1];
          if (tp && colorOf(tp) !== color) {
            if (rankOf(c1) === promoR) for (const pr of ['q','r','b','n']) moves.push({from:i,to:c1,promo:pr});
            else moves.push({from:i,to:c1});
          }
        }
      } else if (t === 'n') {
        for (const [df,dr] of [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]]) {
          const nf=f+df,nr=r+dr; if (nf<0||nf>7||nr<0||nr>7) continue;
          const q = idx(nf,nr), tp = board[q];
          if (!tp || colorOf(tp) !== color) moves.push({from:i,to:q});
        }
      } else if (t === 'b' || t === 'r' || t === 'q') {
        const dirs = [];
        if (t === 'b' || t === 'q') dirs.push([-1,-1],[-1,1],[1,-1],[1,1]);
        if (t === 'r' || t === 'q') dirs.push([-1,0],[1,0],[0,-1],[0,1]);
        for (const [df,dr] of dirs) {
          let nf=f+df,nr=r+dr;
          while (nf>=0&&nf<8&&nr>=0&&nr<8) {
            const q = idx(nf,nr), tp = board[q];
            if (!tp) moves.push({from:i,to:q});
            else { if (colorOf(tp)!==color) moves.push({from:i,to:q}); break; }
            nf+=df; nr+=dr;
          }
        }
      } else if (t === 'k') {
        for (const [df,dr] of [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]]) {
          const nf=f+df,nr=r+dr; if (nf<0||nf>7||nr<0||nr>7) continue;
          const q = idx(nf,nr), tp = board[q];
          if (!tp || colorOf(tp) !== color) moves.push({from:i,to:q});
        }
      }
    }
    return moves;
  }

  function applyMove(board, move) {
    const p = board[move.from];
    board[move.to] = move.promo
      ? (isWhite(p) ? move.promo.toUpperCase() : move.promo)
      : p;
    board[move.from] = null;
  }

  // ============================================================
  // SAN-ПАРСЕР
  // ============================================================
  function parseSan(board, color, san) {
    san = san.replace(/[+#!?]+$/g, '');
    if (san === 'O-O' || san === '0-0') {
      const hr = color === 'w' ? 0 : 7;
      const moves = pseudoMoves(board, color);
      return moves.find(m => m.from === idx(4,hr) && m.to === idx(6,hr));
    }
    if (san === 'O-O-O' || san === '0-0-0') {
      const hr = color === 'w' ? 0 : 7;
      const moves = pseudoMoves(board, color);
      return moves.find(m => m.from === idx(4,hr) && m.to === idx(2,hr));
    }
    let promo = null;
    const pm = san.match(/=([QRBN])$/i);
    if (pm) { promo = pm[1].toLowerCase(); san = san.slice(0, -2); }
    const mm = san.match(/^([KQRBN])?([a-h])?([1-8])?x?([a-h][1-8])$/);
    if (!mm) return null;
    const piece = (mm[1] || 'P').toLowerCase();
    const fromFile = mm[2] ? FILES.indexOf(mm[2]) : null;
    const fromRank = mm[3] ? RANKS.indexOf(mm[3]) : null;
    const to = idx(FILES.indexOf(mm[4][0]), RANKS.indexOf(mm[4][1]));
    const moves = pseudoMoves(board, color);
    const cand = moves.filter(m => {
      const p = board[m.from];
      if (!p || p.toLowerCase() !== piece) return false;
      if (m.to !== to) return false;
      if (fromFile !== null && fileOf(m.from) !== fromFile) return false;
      if (fromRank !== null && rankOf(m.from) !== fromRank) return false;
      if (promo && (m.promo || 'q') !== promo) return false;
      return true;
    });
    return cand[0] || null;
  }

  // ============================================================
  // PGN
  // ============================================================
  function exportPgn() {
    const hist = (window.__chessGetMoveHistory && window.__chessGetMoveHistory()) ||
                 window.__chessMoveHistory || [];
    if (!hist.length) return '[Event "Chess.us"]\n[Result "*"]\n\n*';
    let pgn = '[Event "Chess.us"]\n[Site "Chess.us"]\n[Date "' +
      new Date().toISOString().slice(0,10).replace(/-/g,'.') + '"]\n[Result "*"]\n\n';
    let line = '';
    for (let i = 0; i < hist.length; i++) {
      if (i % 2 === 0) line += (Math.floor(i/2)+1) + '. ';
      line += (hist[i].san || '?') + ' ';
      if (line.length > 80) { pgn += line + '\n'; line = ''; }
    }
    pgn += line + '*';
    return pgn;
  }

  function importPgn(text) {
    let body = text.replace(/\[[^\]]*\]/g, '').replace(/\{[^}]*\}/g, '').trim();
    body = body.replace(/\s*(1-0|0-1|1\/2-1\/2|\*)\s*$/, '');
    const tokens = body.split(/\s+/).filter(t => t && !/^\d+\.+$/.test(t));
    const board = new Array(64).fill(null);
    'RNBQKBNR'.split('').forEach((p,i) => board[i] = p);
    for (let i = 8; i < 16; i++) board[i] = 'P';
    for (let i = 48; i < 56; i++) board[i] = 'p';
    'rnbqkbnr'.split('').forEach((p,i) => board[56+i] = p);
    let color = 'w';
    let applied = 0;
    for (const tok of tokens) {
      const clean = tok.replace(/^\d+\.+/, '');
      if (!clean) continue;
      const move = parseSan(board, color, clean);
      if (!move) continue;
      applyMove(board, move);
      color = other(color);
      applied++;
    }
    editBoard = board;
    editTurn = color;
    editCastling = { wK:true, wQ:true, bK:true, bQ:true };
    editEp = null;
    editHalfmove = 0;
    editFullmove = 1;
    syncEditorControls();
    renderEditorBoard();
    return applied;
  }

  // ============================================================
  // РЕНДЕР РЕДАКТОРА
  // ============================================================
  function renderEditorBoard() {
    const el = $('anBoard');
    if (!el) return;
    el.innerHTML = '';
    for (let r = 7; r >= 0; r--) {
      for (let f = 0; f < 8; f++) {
        const i = idx(f, r);
        const sq = document.createElement('div');
        sq.className = 'sq ' + (((f + r) % 2 === 1) ? 'light' : 'dark');
        sq.dataset.idx = i;
        const p = editBoard[i];
        if (p) {
          const pc = document.createElement('div');
          pc.className = 'pc anPieceSym';
          renderAnalysisPiece(pc, p);
          sq.appendChild(pc);
        }
        sq.addEventListener('click', () => onEditorSquareClick(i));
        el.appendChild(sq);
      }
    }
  }

  function onEditorSquareClick(i) {
    if (selectedPiece === '') editBoard[i] = null;
    else editBoard[i] = selectedPiece;
    renderEditorBoard();
  }

  function syncEditorControls() {
    const set = (id, v) => { const e = $(id); if (e) e.value = v; };
    const chk = (id, v) => { const e = $(id); if (e) e.checked = !!v; };
    set('anTurn', editTurn);
    chk('anCastleWK', editCastling.wK);
    chk('anCastleWQ', editCastling.wQ);
    chk('anCastleBK', editCastling.bK);
    chk('anCastleBQ', editCastling.bQ);
    set('anEp', editEp !== null ? FILES[fileOf(editEp)] + RANKS[rankOf(editEp)] : '-');
    set('anHalfmove', editHalfmove);
    set('anFullmove', editFullmove);
  }

  function readEditorControls() {
    editTurn = $('anTurn').value;
    editCastling = {
      wK: $('anCastleWK').checked, wQ: $('anCastleWQ').checked,
      bK: $('anCastleBK').checked, bQ: $('anCastleBQ').checked
    };
    const ep = $('anEp').value.trim();
    editEp = (ep !== '-' && ep.length === 2 && FILES.includes(ep[0]) && RANKS.includes(ep[1]))
      ? idx(FILES.indexOf(ep[0]), RANKS.indexOf(ep[1])) : null;
    editHalfmove = Math.max(0, parseInt($('anHalfmove').value, 10) || 0);
    editFullmove = Math.max(1, parseInt($('anFullmove').value, 10) || 1);
  }

  // ============================================================
  // STOCKFISH
  // ============================================================
  function ensureEngine() {
    if (engine && engineReady) return Promise.resolve(engine);
    return new Promise((resolve, reject) => {
      try {
        if (engine) { try { engine.terminate(); } catch {} engine = null; }
        engine = new Worker(STOCKFISH_URL);
        engineReady = false;
        engineLines = [];
        engine.onmessage = e => {
          const line = typeof e.data === 'string' ? e.data : (e.data && e.data.line) || '';
          handleEngineLine(line);
        };
        engine.onerror = err => reject(new Error('Не удалось загрузить Stockfish: ' + (err.message || err)));
        engine.postMessage('uci');
        const start = Date.now();
        const check = setInterval(() => {
          if (engineReady) { clearInterval(check); resolve(engine); }
          else if (Date.now() - start > 10000) {
            clearInterval(check);
            reject(new Error('Stockfish не ответил за 10 секунд'));
          }
        }, 50);
      } catch (e) { reject(e); }
    });
  }

  function handleEngineLine(line) {
    if (!line) return;
    engineLines.push(line);
    if (line.startsWith('uciok')) engineReady = true;
    if (line.startsWith('info') && line.includes('score')) {
      updateEvalFromInfo(line);
      const out = $('anEngineOut');
      if (out) {
        const tail = engineLines.filter(l => l.startsWith('info') && l.includes('score')).slice(-3);
        out.textContent = tail.join('\n');
      }
    }
    if (line.startsWith('bestmove')) {
      engineThinking = false;
      bestMoveUci = line.split(/\s+/)[1] || null;
      const out = $('anEngineOut');
      if (out) {
        const bestSan = bestMoveUci ? uciToSan(bestMoveUci) : '—';
        out.textContent += '\n\n✅ Лучший ход: ' + (bestSan || bestMoveUci || '—');
      }
    }
  }

  function updateEvalFromInfo(line) {
    const cp = line.match(/score cp (-?\d+)/);
    const mate = line.match(/score mate (-?\d+)/);
    let val = 0;
    if (cp) val = parseInt(cp[1], 10) / 100;
    else if (mate) val = parseInt(mate[1], 10) > 0 ? 99 : -99;
    if (editTurn === 'b') val = -val;
    const pct = Math.max(0, Math.min(100, 50 + val * 5));
    const fill = $('anEvalFill');
    const text = $('anEvalText');
    if (fill) fill.style.width = pct + '%';
    if (text) {
      if (mate) text.textContent = 'Мат через ' + Math.abs(parseInt(mate[1], 10));
      else text.textContent = (val > 0 ? '+' : '') + val.toFixed(2);
    }
  }

  function uciToSan(uci) {
    if (!uci || uci.length < 4) return null;
    const from = idx(FILES.indexOf(uci[0]), RANKS.indexOf(uci[1]));
    const to = idx(FILES.indexOf(uci[2]), RANKS.indexOf(uci[3]));
    const promo = uci[4] ? uci[4].toLowerCase() : null;
    if (from < 0 || to < 0) return null;
    const p = editBoard[from];
    if (!p) return null;
    const piece = p.toUpperCase();
    const target = editBoard[to];
    const isCapture = !!target;
    return piece + (isCapture ? 'x' : '') + FILES[fileOf(to)] + RANKS[rankOf(to)] +
           (promo ? '=' + promo.toUpperCase() : '');
  }

  async function runEngine() {
    readEditorControls();
    const out = $('anEngineOut');
    try {
      out.textContent = 'Загрузка Stockfish...';
      await ensureEngine();
      engineLines = [];
      bestMoveUci = null;
      engineThinking = true;
      const depth = Math.max(1, Math.min(30, parseInt($('anDepth').value, 10) || 12));
      engine.postMessage('ucinewgame');
      engine.postMessage('position fen ' + fullFen());
      engine.postMessage('go depth ' + depth);
      out.textContent = 'Анализ запущен (глубина ' + depth + ')...';
    } catch (e) {
      out.textContent = 'Ошибка движка: ' + e.message +
        '\nПроверьте доступ к CDN или положите stockfish.js рядом с проектом и поменяйте STOCKFISH_URL.';
    }
  }

  function stopEngine() {
    if (engine && engineReady) engine.postMessage('stop');
    engineThinking = false;
  }

  function applyBestMove() {
    if (!bestMoveUci || bestMoveUci.length < 4) return;
    const from = idx(FILES.indexOf(bestMoveUci[0]), RANKS.indexOf(bestMoveUci[1]));
    const to = idx(FILES.indexOf(bestMoveUci[2]), RANKS.indexOf(bestMoveUci[3]));
    const promo = bestMoveUci[4] ? bestMoveUci[4].toLowerCase() : null;
    if (from < 0 || to < 0) return;
    const p = editBoard[from];
    if (!p) return;
    editBoard[to] = promo ? (isWhite(p) ? promo.toUpperCase() : promo) : p;
    editBoard[from] = null;
    editTurn = other(editTurn);
    editEp = null;
    renderEditorBoard();
    syncEditorControls();
  }

  function takePositionFromGame() {
    if (typeof window.__chessGetState !== 'function') {
      $('anEngineOut').textContent = 'Партия не активна.';
      return;
    }
    const st = window.__chessGetState();
    if (!st) { $('anEngineOut').textContent = 'Партия не активна.'; return; }
    const cast = ((st.castling.wK?'K':'') + (st.castling.wQ?'Q':'') +
                  (st.castling.bK?'k':'') + (st.castling.bQ?'q':'')) || '-';
    const fen = [
      boardToFen(st.board), st.turn, cast,
      st.ep !== null ? (FILES[fileOf(st.ep)] + RANKS[rankOf(st.ep)]) : '-',
      st.halfmove || 0, 1
    ].join(' ');
    try {
      loadFen(fen);
      $('anEngineOut').textContent = 'Позиция взята из партии: ' + fen;
    } catch (e) {
      $('anEngineOut').textContent = 'Ошибка: ' + e.message;
    }
  }

  function applyToGame() {
    readEditorControls();
    if (typeof window.__chessApplyPosition === 'function') {
      window.__chessApplyPosition(fullFen());
      $('analysisModal').hidden = true;
    } else {
      $('anFenOut').textContent = 'FEN готов: ' + fullFen() +
        '\n(хук __chessApplyPosition не найден — скопируйте FEN вручную)';
    }
  }

  // ============================================================
  // ВКЛАДКИ И ПАЛИТРА
  // ============================================================
  function bindTabs() {
    document.querySelectorAll('.anTab').forEach(tab => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('.anTab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        document.querySelectorAll('.anPane').forEach(p => p.hidden = true);
        const pane = $('anPane' + tab.dataset.tab.charAt(0).toUpperCase() + tab.dataset.tab.slice(1));
        if (pane) pane.hidden = false;
      });
    });
  }

  function renderPalette() {
    document.querySelectorAll('#anPalette .anPiece').forEach(btn => {
      const code = btn.dataset.piece;
      if (code === '') return;
      renderAnalysisPiece(btn, code);
    });
  }

  function openAnalysis() {
    $('analysisModal').hidden = false;
    renderPalette();
    renderEditorBoard();
    syncEditorControls();
  }

  // ============================================================
  // СОБЫТИЯ
  // ============================================================
  function bindEvents() {
    $('analysisOpenBtn')?.addEventListener('click', openAnalysis);
    $('analysisInGameBtn')?.addEventListener('click', openAnalysis);
    window.addEventListener('chess:open-analysis', openAnalysis);
    $('analysisCloseBtn')?.addEventListener('click', () => {
      $('analysisModal').hidden = true;
      if (engine) {
        try { engine.postMessage('quit'); engine.terminate(); } catch {}
        engine = null; engineReady = false; engineThinking = false;
      }
    });

    document.querySelectorAll('#anPalette .anPiece').forEach(btn => {
      btn.addEventListener('click', () => {
        selectedPiece = btn.dataset.piece;
        document.querySelectorAll('#anPalette .anPiece').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
      });
    });
    document.querySelector('#anPalette .anPiece[data-piece="P"]')?.classList.add('active');

    $('anClearBtn')?.addEventListener('click', () => {
      editBoard = new Array(64).fill(null);
      renderEditorBoard();
    });
    $('anStartBtn')?.addEventListener('click', () => {
      loadFen('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
    });
    $('anApplyBtn')?.addEventListener('click', applyToGame);

    $('anFenLoadBtn')?.addEventListener('click', () => {
      const val = $('anFenInput').value.trim();
      if (!val) return;
      try {
        loadFen(val);
        $('anFenOut').textContent = 'FEN загружен: ' + fullFen();
      } catch (e) {
        $('anFenOut').textContent = 'Ошибка FEN: ' + e.message;
      }
    });
    $('anFenCopyBtn')?.addEventListener('click', () => {
      readEditorControls();
      const fen = fullFen();
      $('anFenOut').textContent = fen;
      navigator.clipboard?.writeText(fen);
    });

    $('anPgnLoadBtn')?.addEventListener('click', () => {
      const val = $('anPgnInput').value.trim();
      if (!val) return;
      const n = importPgn(val);
      $('anPgnOut').textContent = 'Применено ходов: ' + n + '\nFEN: ' + fullFen();
    });
    $('anPgnExportBtn')?.addEventListener('click', () => {
      const pgn = exportPgn();
      $('anPgnOut').textContent = pgn;
      $('anPgnInput').value = pgn;
      navigator.clipboard?.writeText(pgn);
    });

    $('anEngineStartBtn')?.addEventListener('click', runEngine);
    $('anEngineStopBtn')?.addEventListener('click', stopEngine);
    $('anBestMoveBtn')?.addEventListener('click', applyBestMove);
    $('anEngineFromGameBtn')?.addEventListener('click', takePositionFromGame);

    bindTabs();
  }

  function init() {
    loadFen('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
    bindEvents();
    setTimeout(renderPalette, 0);
    setTimeout(renderPalette, 500);
    console.log('✅ analysis.js загружен: FEN/PGN, редактор, Stockfish WASM');
  }

  if (document.readyState === 'loading')
    document.addEventListener('DOMContentLoaded', init);
  else init();
})();
