/* ============================================================
   ШАХМАТЫ ОНЛАЙН — script.js (исправленная версия)
   ============================================================ */
(function () {
  'use strict';

  const PIECE_UNICODE = {
    'K':'♔','Q':'♕','R':'♖','B':'♗','N':'♘','P':'♙',
    'k':'♚','q':'♛','r':'♜','b':'♝','n':'♞','p':'♟'
  };
  const PIECE_VALUES = { p:100, n:320, b:330, r:500, q:900, k:20000 };
  const FILES = 'abcdefgh';
  const RANKS = '12345678';

  const DEFAULT_AVATAR = 'data:image/svg+xml;utf8,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">' +
    '<rect width="64" height="64" fill="#262c3a"/>' +
    '<text x="32" y="46" font-size="38" text-anchor="middle" fill="#9aa3b7">♟</text>' +
    '</svg>'
  );

  const PST = {
    p:[0,0,0,0,0,0,0,0, 50,50,50,50,50,50,50,50,
       10,10,20,30,30,20,10,10, 5,5,10,25,25,10,5,5,
       0,0,0,20,20,0,0,0, 5,-5,-10,0,0,-10,-5,5,
       5,10,10,-20,-20,10,10,5, 0,0,0,0,0,0,0,0],
    n:[-50,-40,-30,-30,-30,-30,-40,-50, -40,-20,0,0,0,0,-20,-40,
       -30,0,10,15,15,10,0,-30, -30,5,15,20,20,15,5,-30,
       -30,0,15,20,20,15,0,-30, -30,5,10,15,15,10,5,-30,
       -40,-20,0,5,5,0,-20,-40, -50,-40,-30,-30,-30,-30,-40,-50],
    b:[-20,-10,-10,-10,-10,-10,-10,-20, -10,0,0,0,0,0,0,-10,
       -10,0,5,10,10,5,0,-10, -10,5,5,10,10,5,5,-10,
       -10,0,10,10,10,10,0,-10, -10,10,10,10,10,10,10,-10,
       -10,5,0,0,0,0,5,-10, -20,-10,-10,-10,-10,-10,-10,-20],
    r:[0,0,0,0,0,0,0,0, 5,10,10,10,10,10,10,5,
       -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5,
       -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5,
       -5,0,0,0,0,0,0,-5, 0,0,0,5,5,0,0,0],
    q:[-20,-10,-10,-5,-5,-10,-10,-20, -10,0,0,0,0,0,0,-10,
       -10,0,5,5,5,5,0,-10, -5,0,5,5,5,5,0,-5,
       0,0,5,5,5,5,0,-5, -10,5,5,5,5,5,0,-10,
       -10,0,5,0,0,0,0,-10, -20,-10,-10,-5,-5,-10,-10,-20],
    k:[-30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30,
       -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30,
       -20,-30,-30,-40,-40,-30,-30,-20, -10,-20,-20,-20,-20,-20,-20,-10,
       20,20,0,0,0,0,20,20, 20,30,10,0,0,10,30,20]
  };

  const isWhite = p => !!p && p === p.toUpperCase();
  const colorOf = p => isWhite(p) ? 'w' : 'b';
  const idx = (f, r) => r * 8 + f;
  const fileOf = i => i % 8;
  const rankOf = i => (i / 8) | 0;
  const sqName = i => FILES[fileOf(i)] + RANKS[rankOf(i)];
  const other = c => c === 'w' ? 'b' : 'w';

  function initialBoard() {
    const b = new Array(64).fill(null);
    'RNBQKBNR'.split('').forEach((p, i) => b[i] = p);
    for (let i = 8; i < 16; i++) b[i] = 'P';
    for (let i = 48; i < 56; i++) b[i] = 'p';
    'rnbqkbnr'.split('').forEach((p, i) => b[56 + i] = p);
    return b;
  }
  function newState() {
    return {
      board: initialBoard(), turn: 'w',
      castling: { wK:true, wQ:true, bK:true, bQ:true },
      ep: null, halfmove: 0
    };
  }
  function cloneState(s) {
    return { board: s.board.slice(), turn: s.turn, castling: { ...s.castling }, ep: s.ep, halfmove: s.halfmove };
  }

  function isAttacked(state, square, byColor) {
    const { board } = state;
    const f = fileOf(square), r = rankOf(square);
    const pawnDir = byColor === 'w' ? 1 : -1;
    for (const df of [-1, 1]) {
      const pf = f + df, pr = r - pawnDir;
      if (pf>=0 && pf<8 && pr>=0 && pr<8) {
        const p = board[idx(pf, pr)];
        if (p && p.toLowerCase()==='p' && colorOf(p)===byColor) return true;
      }
    }
    for (const [df,dr] of [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]]) {
      const nf = f+df, nr = r+dr;
      if (nf>=0 && nf<8 && nr>=0 && nr<8) {
        const p = board[idx(nf, nr)];
        if (p && p.toLowerCase()==='n' && colorOf(p)===byColor) return true;
      }
    }
    for (const [df,dr] of [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]]) {
      const nf = f+df, nr = r+dr;
      if (nf>=0 && nf<8 && nr>=0 && nr<8) {
        const p = board[idx(nf, nr)];
        if (p && p.toLowerCase()==='k' && colorOf(p)===byColor) return true;
      }
    }
    const dirs = [[-1,-1,'bq'],[-1,1,'bq'],[1,-1,'bq'],[1,1,'bq'],
                  [-1,0,'rq'],[1,0,'rq'],[0,-1,'rq'],[0,1,'rq']];
    for (const [df, dr, types] of dirs) {
      let nf = f+df, nr = r+dr;
      while (nf>=0 && nf<8 && nr>=0 && nr<8) {
        const p = board[idx(nf, nr)];
        if (p) {
          if (colorOf(p)===byColor && types.includes(p.toLowerCase())) return true;
          break;
        }
        nf += df; nr += dr;
      }
    }
    return false;
  }

  function generateMoves(state, color) {
    const moves = [];
    const { board, castling, ep } = state;
    const c = color || state.turn;
    for (let i = 0; i < 64; i++) {
      const p = board[i];
      if (!p || colorOf(p) !== c) continue;
      const t = p.toLowerCase();
      const f = fileOf(i), r = rankOf(i);
      if (t === 'p') {
        const dir = c==='w' ? 1 : -1;
        const startR = c==='w' ? 1 : 6;
        const promoR = c==='w' ? 7 : 0;
        const f1 = i + dir*8;
        if (f1>=0 && f1<64 && !board[f1]) {
          if (rankOf(f1)===promoR)
            for (const pr of ['Q','R','B','N']) moves.push({from:i,to:f1,promo:pr.toLowerCase(),color:c});
          else moves.push({from:i,to:f1,color:c});
          if (r===startR) {
            const f2 = i + dir*16;
            if (!board[f2]) moves.push({from:i,to:f2,color:c});
          }
        }
        for (const df of [-1,1]) {
          const nf = f+df; if (nf<0||nf>7) continue;
          const c1 = i + dir*8 + df;
          if (c1<0||c1>63) continue;
          const tp = board[c1];
          if (tp && colorOf(tp)!==c) {
            if (rankOf(c1)===promoR)
              for (const pr of ['Q','R','B','N']) moves.push({from:i,to:c1,promo:pr.toLowerCase(),color:c});
            else moves.push({from:i,to:c1,color:c});
          } else if (c1===ep && !tp) {
            moves.push({from:i,to:c1,ep:true,color:c});
          }
        }
      } else if (t === 'n') {
        for (const [df,dr] of [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]]) {
          const nf = f+df, nr = r+dr;
          if (nf<0||nf>7||nr<0||nr>7) continue;
          const q = idx(nf,nr), tp = board[q];
          if (!tp || colorOf(tp)!==c) moves.push({from:i,to:q,color:c});
        }
      } else if (t==='b' || t==='r' || t==='q') {
        const dirs = [];
        if (t==='b'||t==='q') dirs.push([-1,-1],[-1,1],[1,-1],[1,1]);
        if (t==='r'||t==='q') dirs.push([-1,0],[1,0],[0,-1],[0,1]);
        for (const [df,dr] of dirs) {
          let nf=f+df, nr=r+dr;
          while (nf>=0&&nf<8&&nr>=0&&nr<8) {
            const q = idx(nf,nr), tp = board[q];
            if (!tp) moves.push({from:i,to:q,color:c});
            else { if (colorOf(tp)!==c) moves.push({from:i,to:q,color:c}); break; }
            nf+=df; nr+=dr;
          }
        }
      } else if (t === 'k') {
        for (const [df,dr] of [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]]) {
          const nf=f+df, nr=r+dr;
          if (nf<0||nf>7||nr<0||nr>7) continue;
          const q = idx(nf,nr), tp = board[q];
          if (!tp || colorOf(tp)!==c) moves.push({from:i,to:q,color:c});
        }
        const homeR = c==='w' ? 0 : 7;
        const kingSq = idx(4, homeR);
        if (i === kingSq) {
          if (castling[c+'K'] && !board[idx(5,homeR)] && !board[idx(6,homeR)]) {
            const rk = board[idx(7,homeR)];
            if (rk && rk.toLowerCase()==='r' && colorOf(rk)===c &&
                !isAttacked(state, idx(4,homeR), other(c)) &&
                !isAttacked(state, idx(5,homeR), other(c)) &&
                !isAttacked(state, idx(6,homeR), other(c)))
              moves.push({from:i,to:idx(6,homeR),castle:'K',color:c});
          }
          if (castling[c+'Q'] && !board[idx(3,homeR)] && !board[idx(2,homeR)] && !board[idx(1,homeR)]) {
            const rk = board[idx(0,homeR)];
            if (rk && rk.toLowerCase()==='r' && colorOf(rk)===c &&
                !isAttacked(state, idx(4,homeR), other(c)) &&
                !isAttacked(state, idx(3,homeR), other(c)) &&
                !isAttacked(state, idx(2,homeR), other(c)))
              moves.push({from:i,to:idx(2,homeR),castle:'Q',color:c});
          }
        }
      }
    }
    return moves;
  }

  function makeMove(state, move) {
    const b = state.board;
    const piece = b[move.from];
    const undo = {
      move, captured: b[move.to], ep: state.ep,
      castling: { ...state.castling }, halfmove: state.halfmove,
      turn: state.turn, rookMove: null, epCapture: null, epCaptureIdx: -1
    };
    b[move.to] = move.promo
      ? (isWhite(piece) ? move.promo.toUpperCase() : move.promo)
      : piece;
    b[move.from] = null;
    if (move.ep) {
      const capIdx = move.to + (isWhite(piece) ? -8 : 8);
      undo.epCapture = b[capIdx];
      undo.epCaptureIdx = capIdx;
      b[capIdx] = null;
    }
    if (move.castle) {
      const homeR = isWhite(piece) ? 0 : 7;
      if (move.castle === 'K') {
        b[idx(5,homeR)] = b[idx(7,homeR)]; b[idx(7,homeR)] = null;
        undo.rookMove = { from: idx(7,homeR), to: idx(5,homeR) };
      } else {
        b[idx(3,homeR)] = b[idx(0,homeR)]; b[idx(0,homeR)] = null;
        undo.rookMove = { from: idx(0,homeR), to: idx(3,homeR) };
      }
    }
    const c = state.turn;
    if (piece.toLowerCase() === 'k') { state.castling[c+'K'] = false; state.castling[c+'Q'] = false; }
    if (move.from === 0 || move.to === 0) state.castling.wQ = false;
    if (move.from === 7 || move.to === 7) state.castling.wK = false;
    if (move.from === 56 || move.to === 56) state.castling.bQ = false;
    if (move.from === 63 || move.to === 63) state.castling.bK = false;
    if (piece.toLowerCase() === 'p' && Math.abs(rankOf(move.to) - rankOf(move.from)) === 2)
      state.ep = (move.from + move.to) / 2;
    else state.ep = null;
    if (piece.toLowerCase() === 'p' || undo.captured || move.ep) state.halfmove = 0;
    else state.halfmove++;
    state.turn = other(state.turn);
    return undo;
  }

  function unmakeMove(state, undo) {
    const b = state.board;
    const { move } = undo;
    const piece = b[move.to];
    b[move.from] = move.promo ? (isWhite(piece) ? 'P' : 'p') : piece;
    b[move.to] = undo.captured;
    if (move.ep) {
      b[undo.epCaptureIdx] = undo.epCapture;
      b[move.to] = null;
    }
    if (undo.rookMove) {
      b[undo.rookMove.from] = b[undo.rookMove.to];
      b[undo.rookMove.to] = null;
    }
    state.ep = undo.ep;
    state.castling = undo.castling;
    state.halfmove = undo.halfmove;
    state.turn = undo.turn;
  }

  function findKing(board, color) {
    const target = color === 'w' ? 'K' : 'k';
    for (let i = 0; i < 64; i++) if (board[i] === target) return i;
    return -1;
  }
  function inCheck(state, color) {
    const k = findKing(state.board, color);
    if (k === -1) return false;
    return isAttacked(state, k, other(color));
  }
  function legalMoves(state, color) {
    const c = color || state.turn;
    const out = [];
    for (const m of generateMoves(state, c)) {
      const u = makeMove(state, m);
      if (!inCheck(state, c)) out.push(m);
      unmakeMove(state, u);
    }
    return out;
  }

  function evaluate(state) {
    let score = 0;
    for (let i = 0; i < 64; i++) {
      const p = state.board[i];
      if (!p) continue;
      const t = p.toLowerCase();
      const w = isWhite(p);
      const f = i % 8, r = (i / 8) | 0;
      const pstIdx = w ? ((7 - r) * 8 + f) : (r * 8 + f);
      score += (w ? 1 : -1) * (PIECE_VALUES[t] + PST[t][pstIdx]);
    }
    return score;
  }

  function negamax(state, depth, alpha, beta) {
    if (depth === 0) {
      const ev = evaluate(state);
      return state.turn === 'w' ? ev : -ev;
    }
    const moves = legalMoves(state);
    if (moves.length === 0) {
      if (inCheck(state, state.turn)) return -100000 + (10 - depth);
      return 0;
    }
    moves.sort((a, b) => {
      const ca = state.board[a.to] ? PIECE_VALUES[state.board[a.to].toLowerCase()] : 0;
      const cb = state.board[b.to] ? PIECE_VALUES[state.board[b.to].toLowerCase()] : 0;
      return cb - ca;
    });
    let best = -Infinity;
    for (const m of moves) {
      const u = makeMove(state, m);
      const ev = -negamax(state, depth - 1, -beta, -alpha);
      unmakeMove(state, u);
      if (ev > best) best = ev;
      if (ev > alpha) alpha = ev;
      if (beta <= alpha) break;
    }
    return best;
  }

  function findBestMove(state, depth, randomness) {
    const moves = legalMoves(state);
    if (!moves.length) return null;
    if (randomness >= 1) return moves[Math.floor(Math.random() * moves.length)];
    const scored = [];
    let alpha = -Infinity;
    for (const m of moves) {
      const u = makeMove(state, m);
      const ev = -negamax(state, depth - 1, -Infinity, -alpha);
      unmakeMove(state, u);
      scored.push({ move: m, score: ev });
      if (ev > alpha) alpha = ev;
    }
    scored.sort((a, b) => b.score - a.score);
    if (randomness > 0 && Math.random() < randomness) {
      const top = scored.slice(0, Math.min(3, scored.length));
      return top[Math.floor(Math.random() * top.length)].move;
    }
    return scored[0].move;
  }

  function moveToSAN(state, move) {
    const piece = state.board[move.from];
    const t = piece.toLowerCase();
    let san = '';
    if (move.castle === 'K') san = 'O-O';
    else if (move.castle === 'Q') san = 'O-O-O';
    else {
      if (t !== 'p') {
        san += piece.toUpperCase();
        const all = legalMoves(state);
        const rivals = [];
        for (const m of all) {
          if (m.to === move.to && m.from !== move.from) {
            const p = state.board[m.from];
            if (p && p.toLowerCase() === t) rivals.push(m);
          }
        }
        if (rivals.length) {
          const sameF = rivals.some(m => fileOf(m.from) === fileOf(move.from));
          const sameR = rivals.some(m => rankOf(m.from) === rankOf(move.from));
          if (!sameF) san += FILES[fileOf(move.from)];
          else if (!sameR) san += RANKS[rankOf(move.from)];
          else san += FILES[fileOf(move.from)] + RANKS[rankOf(move.from)];
        }
      }
      if (state.board[move.to] || move.ep) {
        if (t === 'p') san += FILES[fileOf(move.from)];
        san += 'x';
      }
      san += sqName(move.to);
      if (move.promo) san += '=' + move.promo.toUpperCase();
    }
    const u = makeMove(state, move);
    const chk = inCheck(state, state.turn);
    const nm = legalMoves(state);
    unmakeMove(state, u);
    if (chk && nm.length === 0) san += '#';
    else if (chk) san += '+';
    return san;
  }

  let state = null;
  let selectedSq = null;
  let legalMovesList = [];
  let lastMove = null;
  let myColor = 'w';
  let mode = null;
  let botLevel = null;
  let gameOver = false;
  let moveHistory = [];
  let roomCode = null;
  let mqttClient = null;
  let mqttMsgHandler = null;
  let myId = 'p' + Math.random().toString(36).slice(2, 10);
  let myInfo = { name: 'Вы', avatar: '' };
  let oppInfo = { name: 'Соперник', avatar: '' };
  let chatMessages = [];
  let boardFlipped = false;
  let drawOfferPending = false;
  let mmTimer = null;
  let mmHandler = null;

  const $ = id => document.getElementById(id);

  const DEFAULT_PIECE_SETS = [
    { id: 'classic', name: 'Классика', builtin: true,
      pieces: { K:'♔', Q:'♕', R:'♖', B:'♗', N:'♘', P:'♙',
                k:'♚', q:'♛', r:'♜', b:'♝', n:'♞', p:'♟' } },
    { id: 'inverted', name: 'Инверсия', builtin: true,
      pieces: { K:'♚', Q:'♛', R:'♜', B:'♝', N:'♞', P:'♟',
                k:'♔', q:'♕', r:'♖', b:'♗', n:'♘', p:'♙' } }
  ];

  function loadPieceSets() {
    try { return JSON.parse(localStorage.getItem('chess_piece_sets') || '[]'); }
    catch { return []; }
  }
  function savePieceSets(sets) {
    localStorage.setItem('chess_piece_sets', JSON.stringify(sets));
  }
  function allPieceSets() {
    return [...DEFAULT_PIECE_SETS, ...loadPieceSets()];
  }
  function getActiveSetId() {
    return localStorage.getItem('chess_piece_set') || 'classic';
  }
  function getActiveSet() {
    return allPieceSets().find(s => s.id === getActiveSetId()) || DEFAULT_PIECE_SETS[0];
  }
  function setActiveSet(id) {
    localStorage.setItem('chess_piece_set', id);
  }
  function initPieceSets() {
    if (localStorage.getItem('chess_piece_set')) return;
    const oldPieces = (() => {
      try { return JSON.parse(localStorage.getItem('chess_pieces') || '{}'); }
      catch { return {}; }
    })();
    if (Object.keys(oldPieces).length > 0) {
      const id = 'set_migrated_' + Date.now();
      const sets = loadPieceSets();
      sets.push({ id, name: 'Мои фигуры', pieces: oldPieces });
      savePieceSets(sets);
      setActiveSet(id);
    } else {
      setActiveSet('classic');
    }
  }
  function pieceValueInSet(set, code) {
    if (set && set.pieces && set.pieces[code]) return set.pieces[code];
    return PIECE_UNICODE[code];
  }
  function getPieceValue(code) {
    return pieceValueInSet(getActiveSet(), code);
  }
  function renderPieceContent(pc, code) {
    const v = getPieceValue(code);
    if (typeof v === 'string' && (v.startsWith('data:') || v.startsWith('http'))) {
      const img = document.createElement('img');
      img.className = 'piece-img';
      img.src = v;
      img.dataset.fallback = PIECE_UNICODE[code];
      img.onerror = () => { img.remove(); pc.textContent = PIECE_UNICODE[code]; };
      pc.appendChild(img);
    } else {
      pc.textContent = v;
    }
  }

  const DEFAULT_THEMES = [
    { id: 'green',  name: 'Зелёная',    light: '#eef0d5', dark: '#7b9d63' },
    { id: 'brown',  name: 'Коричневая', light: '#f0d9b5', dark: '#b58863' },
    { id: 'blue',   name: 'Синяя',      light: '#dee3e6', dark: '#8ca2ad' },
    { id: 'purple', name: 'Фиолетовая', light: '#e8e0f5', dark: '#8474a1' },
    { id: 'gray',   name: 'Серая',      light: '#eaeaea', dark: '#8b8b8b' },
    { id: 'night',  name: 'Ночная',     light: '#c5c8d1', dark: '#4a4e5c' },
    { id: 'coral',  name: 'Коралл',     light: '#ffe4d6', dark: '#d97757' }
  ];

  function loadCustomThemes() {
    try { return JSON.parse(localStorage.getItem('chess_themes') || '[]'); }
    catch { return []; }
  }
  function saveCustomThemes(themes) {
    localStorage.setItem('chess_themes', JSON.stringify(themes));
  }
  function allThemes() {
    return [...DEFAULT_THEMES, ...loadCustomThemes()];
  }
  function getSelectedThemeId() {
    return localStorage.getItem('chess_theme') || 'green';
  }
  function applyTheme(id) {
    const t = allThemes().find(x => x.id === id) || DEFAULT_THEMES[0];
    document.documentElement.style.setProperty('--light', t.light);
    document.documentElement.style.setProperty('--dark', t.dark);
    localStorage.setItem('chess_theme', t.id);
    localStorage.setItem('chess_light', t.light);
    localStorage.setItem('chess_dark', t.dark);
  }
  function initThemes() {
    const selected = localStorage.getItem('chess_theme');
    const oldL = localStorage.getItem('chess_light');
    const oldD = localStorage.getItem('chess_dark');
    if (selected) {
      applyTheme(selected);
    } else if (oldL && oldD && (oldL !== '#eef0d5' || oldD !== '#7b9d63')) {
      const id = 'theme_migrated_' + Date.now();
      const themes = loadCustomThemes();
      themes.push({ id, name: 'Моя тема', light: oldL, dark: oldD });
      saveCustomThemes(themes);
      applyTheme(id);
    } else {
      applyTheme('green');
    }
  }

  function renderBoard() {
    if (!state) return;
    const boardEl = $('board');
    boardEl.innerHTML = '';
    const ranks = boardFlipped ? [0,1,2,3,4,5,6,7] : [7,6,5,4,3,2,1,0];
    const files = boardFlipped ? [7,6,5,4,3,2,1,0] : [0,1,2,3,4,5,6,7];

    for (const r of ranks) {
      for (const f of files) {
        const i = idx(f, r);
        const sq = document.createElement('div');
        sq.className = 'sq ' + (((f + r) % 2 === 1) ? 'light' : 'dark');
        sq.dataset.idx = i;

        const p = state.board[i];
        if (p) {
          const pc = document.createElement('div');
          pc.className = 'pc ' + (isWhite(p) ? 'w' : 'b');
          renderPieceContent(pc, p);
          sq.appendChild(pc);
        }

        if (lastMove && (lastMove.from === i || lastMove.to === i))
          sq.classList.add('last');
        if (selectedSq === i) sq.classList.add('sel');
        if (p && p.toLowerCase() === 'k' && inCheck(state, colorOf(p)))
          sq.classList.add('check');

        if (selectedSq !== null) {
          const target = legalMovesList.find(m => m.from === selectedSq && m.to === i);
          if (target) {
            if (target.ep) {
              sq.classList.add('ep-target');
              const victimIdx = i + (isWhite(state.board[selectedSq]) ? -8 : 8);
              const victimSq = boardEl.querySelector(`[data-idx="${victimIdx}"]`);
              if (victimSq) victimSq.classList.add('ep-victim');
              const dot = document.createElement('div');
              dot.className = 'cap';
              sq.appendChild(dot);
            } else if (p && colorOf(p) !== colorOf(state.board[selectedSq])) {
              const cap = document.createElement('div');
              cap.className = 'cap';
              sq.appendChild(cap);
            } else {
              const dot = document.createElement('div');
              dot.className = 'move-dot';
              sq.appendChild(dot);
            }
          }
        }

        sq.addEventListener('click', () => onSquareClick(i));
        boardEl.appendChild(sq);
      }
    }
    updateLabels();
  }
function setupBoardDragAndDrop() {
    const boardEl = $('board');
    let dragFrom = null;
    let ghostEl = null;
    let srcPcEl = null;
    let hoverSq = null;

    boardEl.addEventListener('pointerdown', e => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      if (gameOver || !state) return;
      if (mode === 'bot' && state.turn !== myColor) return;
      if (mode === 'multiplayer' && state.turn !== myColor) return;

      const sq = e.target.closest('.sq');
      if (!sq) return;
      const i = Number(sq.dataset.idx);
      const p = state.board[i];
      if (!p || colorOf(p) !== state.turn) return;

      dragFrom = i;
      selectedSq = i;
      legalMovesList = legalMoves(state).filter(m => m.from === i);
      renderBoard();

      const freshSq = boardEl.querySelector(`[data-idx="${i}"]`);
      srcPcEl = freshSq?.querySelector('.pc');
      if (!srcPcEl) return;

      const rect = freshSq.getBoundingClientRect();
      ghostEl = srcPcEl.cloneNode(true);
      ghostEl.className = srcPcEl.className + ' dragging-ghost';
      ghostEl.style.width = rect.width + 'px';
      ghostEl.style.height = rect.height + 'px';
      ghostEl.style.fontSize = getComputedStyle(freshSq).fontSize;
      ghostEl.style.left = e.clientX + 'px';
      ghostEl.style.top = e.clientY + 'px';
      document.body.appendChild(ghostEl);
      srcPcEl.classList.add('dragging-src');
    });

    window.addEventListener('pointermove', e => {
      if (dragFrom === null || !ghostEl) return;
      ghostEl.style.left = e.clientX + 'px';
      ghostEl.style.top = e.clientY + 'px';

      const el = document.elementFromPoint(e.clientX, e.clientY);
      const sq = el ? el.closest('#board .sq') : null;
      if (hoverSq && hoverSq !== sq) hoverSq.classList.remove('drag-over');
      hoverSq = sq;
      if (hoverSq) hoverSq.classList.add('drag-over');
    });

    window.addEventListener('pointerup', e => {
      if (dragFrom === null) return;
      if (ghostEl) { ghostEl.remove(); ghostEl = null; }
      if (srcPcEl) { srcPcEl.classList.remove('dragging-src'); srcPcEl = null; }
      if (hoverSq) { hoverSq.classList.remove('drag-over'); hoverSq = null; }

      const el = document.elementFromPoint(e.clientX, e.clientY);
      const sq = el ? el.closest('#board .sq') : null;
      const from = dragFrom;
      dragFrom = null;

      if (sq) {
        const to = Number(sq.dataset.idx);
        if (to !== from) {
          const move = legalMovesList.find(m => m.from === from && m.to === to);
          if (move) {
            tryMakeMove({ ...move, _wasDragged: true });
          }
        }
      }
    });
  }

  function onSquareClick(i) {
    if (gameOver || !state) return;
    if (mode === 'bot' && state.turn !== myColor) return;
    if (mode === 'multiplayer' && state.turn !== myColor) return;

    const p = state.board[i];
    if (p && colorOf(p) === state.turn) {
      selectedSq = i;
      legalMovesList = legalMoves(state).filter(m => m.from === i);
      renderBoard();
      return;
    }
    if (selectedSq !== null) {
      const move = legalMovesList.find(m => m.to === i);
      if (move) { tryMakeMove(move); return; }
    }
    selectedSq = null;
    legalMovesList = [];
    renderBoard();
  }

  function tryMakeMove(move) {
    const piece = state.board[move.from];
    const isPromo = piece && piece.toLowerCase() === 'p' &&
      ((isWhite(piece) && rankOf(move.to) === 7) ||
       (!isWhite(piece) && rankOf(move.to) === 0));
    if (isPromo && !move.promo) {
      showPromotion(colorOf(piece), (promo) => {
        performMove({ ...move, promo }, true);
      });
      return;
    }
    performMove(move, true);
  }

  function performMove(move, isLocal) {
    const boardEl = $('board');
    const fromSq = boardEl?.querySelector(`[data-idx="${move.from}"]`);
    const toSq = boardEl?.querySelector(`[data-idx="${move.to}"]`);
    const fromRect = fromSq ? fromSq.getBoundingClientRect() : null;
    const toRect = toSq ? toSq.getBoundingClientRect() : null;

    const san = moveToSAN(state, move);
    const beforeState = cloneState(state);
    makeMove(state, move);
    selectedSq = null;
    legalMovesList = [];
    lastMove = move;
    moveHistory.push({ san, move, state: beforeState });
    window.__chessMoveHistory = moveHistory;
    renderBoard();
    updateLabels();

    // Плавная анимация перелёта фигуры
    if (fromRect && toRect && !move._wasDragged) {
      const movedPc = boardEl.querySelector(`[data-idx="${move.to}"] .pc`);
      if (movedPc) {
        const dx = fromRect.left - toRect.left;
        const dy = fromRect.top - toRect.top;
        movedPc.style.transition = 'none';
        movedPc.style.transform = `translate(${dx}px, ${dy}px)`;
        movedPc.style.zIndex = '15';
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            movedPc.style.transition = 'transform 0.22s cubic-bezier(0.2, 0.8, 0.2, 1)';
            movedPc.style.transform = '';
            setTimeout(() => { if (movedPc) movedPc.style.zIndex = ''; }, 230);
          });
        });
      }
    }

    if (isLocal && mode === 'multiplayer') publishMove(move);
    if (checkGameEnd()) return;
    if (mode === 'bot' && state.turn !== myColor && !gameOver) {
      setTimeout(botMove, 300);
    }
  }


  function showPromotion(color, cb) {
    const promo = $('promo');
    promo.innerHTML = '';
    for (const p of ['Q','R','B','N']) {
      const code = color === 'w' ? p : p.toLowerCase();
      const btn = document.createElement('div');
      btn.className = 'pb';
      renderPieceContent(btn, code);
      btn.addEventListener('click', () => {
        promo.hidden = true;
        cb(p.toLowerCase());
      });
      promo.appendChild(btn);
    }
    promo.hidden = false;
  }

  function botMove() {
    if (gameOver || state.turn === myColor) return;
    const lvl = botLevel;
    let move;
    if (lvl.randomOnly) move = findBestMove(state, 1, 1);
    else move = findBestMove(state, lvl.depth, lvl.randomness);
    if (!move) return;
    performMove(move, false);
    updateLabels();
  }

  function checkGameEnd() {
    const moves = legalMoves(state);
    if (moves.length === 0) {
      if (inCheck(state, state.turn)) {
        const winner = other(state.turn);
        endGame(winner === myColor ? 'win' : 'loss', 'Мат');
        return true;
      } else {
        endGame('draw', 'Пат');
        return true;
      }
    }
    if (state.halfmove >= 100) { endGame('draw', 'Правило 50 ходов'); return true; }
    if (insufficientMaterial()) { endGame('draw', 'Недостаточно материала'); return true; }
    return false;
  }

  function insufficientMaterial() {
    const pieces = state.board.filter(Boolean);
    if (pieces.length <= 2) return true;
    if (pieces.length === 3) {
      const hasMinor = pieces.some(p => p.toLowerCase() === 'b' || p.toLowerCase() === 'n');
      if (hasMinor) return true;
    }
    return false;
  }

  function endGame(result, reason) {
    gameOver = true;
    let title, sub, icon = '🏆';
    if (result === 'win') {
      title = 'ПОБЕДА!'; sub = reason || 'Вы обыграли соперника';
      spawnConfetti();
    } else if (result === 'loss') {
      title = 'ПОРАЖЕНИЕ'; sub = reason || 'Соперник оказался сильнее'; icon = '😔';
    } else {
      title = 'НИЧЬЯ'; sub = reason || 'Боевая ничья'; icon = '🤝';
    }
    $('winTitle').textContent = title;
    $('winSub').textContent = sub;
    if (reason === 'Мат' && result === 'win') {
      $('winIcon').innerHTML =
        `<img src="GR/checkmate_32.png" alt="🏆" data-fallback="🏆" style="width:64px;height:64px;object-fit:contain">`;
    } else {
      $('winIcon').textContent = icon;
    }
    $('winOverlay').hidden = false;
  }

  function spawnConfetti() {
    const c = $('confetti');
    c.innerHTML = '';
    const colors = ['#ffd23f','#ff8a3d','#ff5b8c','#5b8cff','#67e08b','#b8941a'];
    for (let i = 0; i < 80; i++) {
      const p = document.createElement('div');
      p.className = 'cfp';
      p.style.left = Math.random() * 100 + '%';
      p.style.background = colors[Math.floor(Math.random() * colors.length)];
      p.style.animationDuration = (2 + Math.random() * 3) + 's';
      p.style.animationDelay = Math.random() * 0.5 + 's';
      p.style.transform = `rotate(${Math.random()*360}deg)`;
      c.appendChild(p);
    }
    setTimeout(() => c.innerHTML = '', 6000);
  }

  function updateLabels() {
    if (!state) return;
    const turnTxt = state.turn === myColor ? 'Ваш ход' : 'Ход соперника';
    $('turnLabel').textContent = gameOver ? '— Партия окончена —' : turnTxt;
    $('turnLabel').style.color = state.turn === myColor ? '#67e08b' : '#e8c95c';

    const cLbl = mode === 'bot' ? 'Ваш цвет: ' + (myColor==='w' ? 'белые' : 'чёрные')
               : mode === 'multiplayer' ? 'Вы играете: ' + (myColor==='w' ? 'белые' : 'чёрные')
               : 'Локальная игра';
    $('colorLabel').textContent = cLbl;

    $('myPlayerCard').classList.toggle('active', state.turn === myColor);
    $('oppPlayerCard').classList.toggle('active', state.turn !== myColor);
    $('myPlayerName').textContent = myInfo.name || 'Вы';
    $('oppPlayerName').textContent = oppInfo.name || 'Соперник';
    $('myPlayerColor').textContent = myColor === 'w' ? 'белые' : 'чёрные';
    $('oppPlayerColor').textContent = myColor === 'w' ? 'чёрные' : 'белые';

    const myAv = $('myPlayerAvatar');
    const mySrc = myInfo.avatar || DEFAULT_AVATAR;
    if (myAv && myAv.src !== mySrc) myAv.src = mySrc;
    const oppAv = $('oppPlayerAvatar');
    const oppSrc = oppInfo.avatar || DEFAULT_AVATAR;
    if (oppAv && oppAv.src !== oppSrc) oppAv.src = oppSrc;

    if (roomCode) {
      $('roomCodeBig').textContent = roomCode;
      $('roomLabel').textContent = roomCode;
      $('roomBadge').style.display = '';
    } else {
      $('roomBadge').style.display = 'none';
    }

    if (inCheck(state, state.turn) && !gameOver) {
      $('statusLabel').textContent = 'ШАХ!';
      $('statusLabel').style.color = '#ff5b5b';
    } else {
      $('statusLabel').textContent = '';
    }
  }

  function showLobbyMain() {
    $('lobbyMain').hidden = false;
    $('lobbyPlay').hidden = true;
    $('lobby').style.display = '';
    $('game').style.display = 'none';
    $('game').hidden = true;
  }
  function showLobbyPlay() {
    $('lobbyMain').hidden = true;
    $('lobbyPlay').hidden = false;
  }
  function showGame() {
    $('lobby').style.display = 'none';
    $('game').hidden = false;
    $('game').style.display = 'flex';
  }

  const BOTS = {
    fish:       { name:'Рыбка',        depth:1, randomness:0.7,  avatar:'https://api.dicebear.com/7.x/bottts/svg?seed=Fish' },
    kitten:     { name:'Котёнок',      depth:2, randomness:0.4,  avatar:'https://api.dicebear.com/7.x/bottts/svg?seed=Kitten' },
    dog:        { name:'Собачка',      depth:2, randomness:0.2,  avatar:'https://api.dicebear.com/7.x/bottts/svg?seed=Dog' },
    fox:        { name:'Лисёнок',      depth:2, randomness:0.1,  avatar:'https://api.dicebear.com/7.x/bottts/svg?seed=Fox' },
    owl:        { name:'Сова',         depth:3, randomness:0.05, avatar:'https://api.dicebear.com/7.x/bottts/svg?seed=Owl' },
    grandmaster:{ name:'Гроссмейстер', depth:3, randomness:0.02, avatar:'https://api.dicebear.com/7.x/bottts/svg?seed=Grandmaster' },
    robot:      { name:'Робот',        depth:4, randomness:0,    avatar:'https://api.dicebear.com/7.x/bottts/svg?seed=Robot' },
    alien:      { name:'Пришелец',     depth:4, randomness:0,    avatar:'https://api.dicebear.com/7.x/bottts/svg?seed=Alien' },
    king:       { name:'Король',       depth:4, randomness:0,    avatar:'https://api.dicebear.com/7.x/bottts/svg?seed=King' },
    scaredycat: { name:'Scaredy Cat',  depth:2, randomness:0.4,  avatar:'Bots/scaredycat.png' },
    angrycat:   { name:'Angry Cat',    depth:2, randomness:0.2,  avatar:'Bots/angrycat.png' },
    grumpers:   { name:'Mr. Grumpers', depth:3, randomness:0.1,  avatar:'Bots/grumpers.png' },
    catspurrov: { name:'Catspurrov',   depth:3, randomness:0.05, avatar:'Bots/catspurrov.png' },
    mittens:    { name:'Mittens',      depth:1, randomness:1, randomOnly:true, avatar:'Bots/mittens.png' }
  };

  function startBotGame(botId) {
    const b = BOTS[botId];
    if (!b) return;
    mode = 'bot';
    botLevel = b;
    myColor = 'w';
    boardFlipped = false;
    state = newState();
    selectedSq = null; legalMovesList = []; lastMove = null;
    gameOver = false; moveHistory = []; roomCode = null;
    window.__chessMoveHistory = moveHistory;
    oppInfo = { name: b.name, avatar: b.avatar || '' };
    showGame();
    renderBoard();
    $('connStatus').textContent = 'Бот';
    $('connStatus').className = 'pill ok';
    $('chatLog').innerHTML = '';
    chatMessages = [];
    addChatMsg('Система', 'Партия с ' + b.name + ' началась. Удачи!', false);
  }

    let rtcPeer = null;
  let rtcChannel = null;

  function sendNet(obj) {
    if (rtcChannel && rtcChannel.readyState === 'open') {
      rtcChannel.send(JSON.stringify(obj));
    }
  }

  function setupDataChannel(ch) {
    rtcChannel = ch;
    ch.onopen = () => {
      $('connStatus').textContent = 'Подключено';
      $('connStatus').className = 'pill ok';
      sendNet({ type: 'meta', id: myId, name: myInfo.name, avatar: myInfo.avatar, color: myColor });
      addChatMsg('Система', 'Прямое соединение установлено!', false);
    };
    ch.onmessage = e => {
      try {
        const d = JSON.parse(e.data);
        if (d.type === 'move') onRemoteMove(d);
        else if (d.type === 'meta') onRemoteMeta(d);
        else if (d.type === 'chat') onRemoteChat(d);
        else if (d.type === 'draw') onRemoteDraw(d);
        else if (d.type === 'leave') onRemoteLeave(d);
        else if (d.type === 'sync') onRemoteSync(d);
        else if (d.type === 'state') onRemoteState(d);
      } catch {}
    };
    ch.onclose = () => {
      $('connStatus').textContent = 'Отключено';
      $('connStatus').className = 'pill err';
      addChatMsg('Система', 'Соперник отключился', false);
    };
  }

  function publishMove(move) {
    sendNet({
      type: 'move', from: move.from, to: move.to,
      promo: move.promo || null, castle: move.castle || null,
      ep: move.ep || null, fromId: myId
    });
  }

  function publishMeta() {
    sendNet({ type: 'meta', id: myId, name: myInfo.name, avatar: myInfo.avatar, color: myColor });
  }

  function publishChat(text) {
    sendNet({ type: 'chat', id: myId, name: myInfo.name, text });
  }

  function onRemoteMove(data) {
    if (data.fromId === myId || !state || gameOver || mode !== 'multiplayer') return;
    const legal = legalMoves(state);
    const move = legal.find(m =>
      m.from === data.from && m.to === data.to &&
      (m.promo || null) === (data.promo || null)
    );
    if (move) performMove(move, false);
  }

  function onRemoteMeta(data) {
    if (data.id === myId) return;
    oppInfo = { name: data.name || 'Соперник', avatar: data.avatar || '' };
    updateLabels();
  }

  function onRemoteChat(data) {
    if (data.id === myId) return;
    addChatMsg(data.name || 'Соперник', data.text, false);
  }

  function onRemoteDraw(data) {
    if (data.id === myId) return;
    if (data.accept) endGame('draw', 'Ничья по договорённости');
    else $('drawModal').hidden = false;
  }

  function onRemoteLeave(data) {
    if (data.id === myId) return;
    addChatMsg('Система', 'Соперник покинул игру', false);
    endGame('win', 'Соперник вышел');
  }

  function onRemoteSync(data) {
    if (data.id === myId || !state) return;
    sendNet({
      type: 'state', board: state.board, turn: state.turn,
      castling: state.castling, ep: state.ep, halfmove: state.halfmove, id: myId
    });
  }

  function onRemoteState(data) {
    if (data.id === myId || !state || !Array.isArray(data.board)) return;
    state.board = data.board.slice();
    state.turn = data.turn === 'b' ? 'b' : 'w';
    state.castling = data.castling || state.castling;
    state.ep = data.ep;
    state.halfmove = data.halfmove || 0;
    selectedSq = null; legalMovesList = [];
    renderBoard();
  }

  function waitIce(pc) {
    return new Promise(res => {
      if (pc.iceGatheringState === 'complete') return res();
      const check = () => {
        if (pc.iceGatheringState === 'complete') {
          pc.removeEventListener('icegatheringstatechange', check);
          res();
        }
      };
      pc.addEventListener('icegatheringstatechange', check);
      setTimeout(res, 2000);
    });
  }

  async function createRoom() {
    $('lobbyStatus').textContent = 'Генерация кода...';
    if (rtcPeer) { try { rtcPeer.close(); } catch {} }
    myColor = 'w';
    roomCode = 'P2P';

    const stunHost = 'stun.l.google' + '.com:19302';
    rtcPeer = new RTCPeerConnection({
      iceServers: [{ urls: 'stun:' + stunHost }]
    });
    setupDataChannel(rtcPeer.createDataChannel('chess'));

    const offer = await rtcPeer.createOffer();
    await rtcPeer.setLocalDescription(offer);
    await waitIce(rtcPeer);

    const code = btoa(JSON.stringify(rtcPeer.localDescription));
    const box = $('p2pOfferOut');
    box.hidden = false;
    box.value = code;
    navigator.clipboard?.writeText(code);
    $('lobbyStatus').textContent = 'Код скопирован! Отправьте его другу, а его ответ вставьте ниже и нажмите «Подключиться».';
  }

  async function joinRoom() {
    const raw = $('codeInput').value.trim();
    if (!raw) { $('lobbyStatus').textContent = 'Вставьте код от друга!'; return; }

    let desc;
    try { desc = JSON.parse(atob(raw)); }
    catch { $('lobbyStatus').textContent = 'Неверный формат кода'; return; }

    // Если это ответ от друга (мы создавали игру)
    if (desc.type === 'answer' && rtcPeer) {
      await rtcPeer.setRemoteDescription(desc);
      $('lobbyStatus').textContent = 'Подключаемся...';
      startMultiplayerGame();
      return;
    }

    // Если это приглашение от друга (мы заходим за чёрных)
    if (desc.type === 'offer') {
      $('lobbyStatus').textContent = 'Создание ответа...';
      if (rtcPeer) { try { rtcPeer.close(); } catch {} }
      myColor = 'b';
      roomCode = 'P2P';

      const stunHost = 'stun.l.google' + '.com:19302';
      rtcPeer = new RTCPeerConnection({
        iceServers: [{ urls: 'stun:' + stunHost }]
      });
      rtcPeer.ondatachannel = e => setupDataChannel(e.channel);

      await rtcPeer.setRemoteDescription(desc);
      const answer = await rtcPeer.createAnswer();
      await rtcPeer.setLocalDescription(answer);
      await waitIce(rtcPeer);

      const ansCode = btoa(JSON.stringify(rtcPeer.localDescription));
      const box = $('p2pOfferOut');
      box.hidden = false;
      box.value = ansCode;
      navigator.clipboard?.writeText(ansCode);
      $('lobbyStatus').textContent = 'Код-ответ скопирован! Отправьте его другу и ждите запуска.';
      startMultiplayerGame();
    }
  }


  const DB_URL = 'https://chess-ru-awesomedavid-default-rtdb.europe-west1.firebasedatabase.app';
  let mmPollTimer = null;

  async function quickPlay() {
    $('mmModal').hidden = false;
    $('mmStatus').textContent = 'Поиск соперника в очереди...';
    if (rtcPeer) { try { rtcPeer.close(); } catch {} }

    const stunHost = 'stun.l.google' + '.com:19302';
    const iceCfg = { iceServers: [{ urls: 'stun:' + stunHost }] };

    try {
      // 1. Проверяем, ждёт ли уже кто-то в очереди
      const res = await fetch(`${DB_URL}/queue.json`);
      const waiting = await res.json();

      if (waiting && waiting.offer && waiting.id !== myId && (Date.now() - waiting.ts < 30000)) {
        // Нашли 1-го игрока! Заходим к нему за чёрных
        $('mmStatus').textContent = 'Соперник найден! Подключаемся...';
        await fetch(`${DB_URL}/queue.json`, { method: 'DELETE' });

        myColor = 'b';
        roomCode = 'AUTO';
        rtcPeer = new RTCPeerConnection(iceCfg);
        rtcPeer.ondatachannel = e => setupDataChannel(e.channel);

        await rtcPeer.setRemoteDescription(JSON.parse(waiting.offer));
        const answer = await rtcPeer.createAnswer();
        await rtcPeer.setLocalDescription(answer);
        await waitIce(rtcPeer);

        // Отправляем ответ 1-му игроку через базу
        await fetch(`${DB_URL}/answers/${waiting.id}.json`, {
          method: 'PUT',
          body: JSON.stringify({ answer: JSON.stringify(rtcPeer.localDescription) })
        });

        $('mmModal').hidden = true;
        startMultiplayerGame();
        if ($('p2pAnswerBox')) $('p2pAnswerBox').hidden = true;
      } else {
        // Никого нет — встаём в очередь 1-м игроком (за белых)
        myColor = 'w';
        roomCode = 'AUTO';
        rtcPeer = new RTCPeerConnection(iceCfg);
        setupDataChannel(rtcPeer.createDataChannel('chess'));

        const offer = await rtcPeer.createOffer();
        await rtcPeer.setLocalDescription(offer);
        await waitIce(rtcPeer);

        await fetch(`${DB_URL}/queue.json`, {
          method: 'PUT',
          body: JSON.stringify({
            id: myId,
            offer: JSON.stringify(rtcPeer.localDescription),
            ts: Date.now()
          })
        });

        // Ждём, пока 2-й игрок пришлёт ответ
        mmPollTimer = setInterval(async () => {
          if ($('mmModal').hidden) { clearInterval(mmPollTimer); return; }
          const ansRes = await fetch(`${DB_URL}/answers/${myId}.json`);
          const ansData = await ansRes.json();
          if (ansData && ansData.answer) {
            clearInterval(mmPollTimer);
            await fetch(`${DB_URL}/answers/${myId}.json`, { method: 'DELETE' });
            await rtcPeer.setRemoteDescription(JSON.parse(ansData.answer));
            $('mmModal').hidden = true;
            startMultiplayerGame();
            if ($('p2pAnswerBox')) $('p2pAnswerBox').hidden = true;
          }
        }, 1500);
      }
    } catch (e) {
      $('mmStatus').textContent = 'Ошибка поиска: ' + e.message;
    }
  }

  function startMultiplayerGame() {
    mode = 'multiplayer';
    boardFlipped = (myColor === 'b');
    state = newState();
    selectedSq = null; legalMovesList = []; lastMove = null;
    gameOver = false; moveHistory = [];
    window.__chessMoveHistory = moveHistory;
    showGame();
    renderBoard();
    $('connStatus').textContent = (rtcChannel && rtcChannel.readyState === 'open') ? 'Подключено' : 'Ожидание...';
    $('connStatus').className = (rtcChannel && rtcChannel.readyState === 'open') ? 'pill ok' : 'pill wait';
    $('chatLog').innerHTML = '';
    chatMessages = [];
  }

  function addChatMsg(author, text, mine) {
    const log = $('chatLog');
    const el = document.createElement('div');
    el.className = 'msg' + (mine ? ' mine' : '');
    el.textContent = `${author}: ${text}`;
    log.appendChild(el);
    log.scrollTop = log.scrollHeight;
    chatMessages.push({ author, text, mine });
  }

  function resign() {
    if (gameOver || !state) return;
    endGame('loss', 'Вы сдались');
  }

  function offerDraw() {
    if (gameOver || !state) return;
    if (mode === 'bot') {
      const ev = evaluate(state);
      const accept = Math.abs(ev) < 50 || (myColor === 'w' ? ev < 0 : ev > 0);
      if (accept) endGame('draw', 'Ничья по договорённости');
      else addChatMsg('Система', 'Бот отклонил ничью', false);
      return;
    }
    if (mode === 'multiplayer') {
      drawOfferPending = true;
      sendNet({ type: 'draw', id: myId });
      addChatMsg('Система', 'Предложение ничьей отправлено', false);
    }
  }


  function leaveGame() {
    sendNet({ type: 'leave', id: myId });
    if (rtcChannel) {
      try { rtcChannel.close(); } catch {}
      rtcChannel = null;
    }
    if (rtcPeer) {
      try { rtcPeer.close(); } catch {}
      rtcPeer = null;
    }
    roomCode = null;
    state = null;
    mode = null;
    moveHistory = [];
    window.__chessMoveHistory = moveHistory;
    $('winOverlay').hidden = true;
    showLobbyMain();
  }


  const REVIEW_ICONS = {
    book:       { file: 'GR/book_32x.png',       emoji: '📖' },
    brilliant:  { file: 'GR/brilliant_32x.png',  emoji: '!!' },
    best:       { file: 'GR/best_32x.png',       emoji: '👍' },
    good:       { file: 'GR/good_32.png',        emoji: '✓' },
    inaccuracy: { file: 'GR/inaccuracy_32x.png', emoji: '?!' },
    mistake:    { file: 'GR/mistake_32x.png',    emoji: '?' },
    blunder:    { file: 'GR/blunder_32x.png',    emoji: '??' },
    checkmate:  { file: 'GR/checkmate_32x.png',  emoji: '#' }
  };

  function reviewIconHtml(cls) {
    const d = REVIEW_ICONS[cls];
    if (!d) return '';
    if (!d.file) return d.emoji;
    return `<img src="${d.file}" alt="${d.emoji}" data-fallback="${d.emoji}">`;
  }

  function openReview() {
    if (!moveHistory.length) {
      $('reviewSummary').innerHTML = '<b>Нет ходов для разбора</b>';
      $('reviewList').innerHTML = '';
      $('reviewModal').hidden = false;
      return;
    }
    const summary = { book:0, brilliant:0, best:0, good:0, inaccuracy:0, mistake:0, blunder:0 };
    const rows = [];
    for (let i = 0; i < moveHistory.length; i++) {
      const h = moveHistory[i];
      const cls = classifyMove(h);
      summary[cls]++;
      rows.push({ num: Math.floor(i/2)+1, isWhite: i % 2 === 0, san: h.san, cls });
    }
    $('reviewSummary').innerHTML = `
      <span><b>Ходов:</b> ${moveHistory.length}</span>
      <span><b>Ошибок:</b> ${summary.mistake + summary.blunder}</span>
      <span><b>Блестящих:</b> ${summary.brilliant}</span>
      <span><b>Неточностей:</b> ${summary.inaccuracy}</span>`;
    const listEl = $('reviewList');
    listEl.innerHTML = '';
    for (let i = 0; i < rows.length; i += 2) {
      const w = rows[i], b = rows[i + 1];
      const row = document.createElement('div');
      row.className = 'rvRow';
      const num = document.createElement('div');
      num.className = 'rvNum';
      num.textContent = w.num + '.';
      row.appendChild(num);
      const wEl = document.createElement('div');
      wEl.className = 'rvMove ' + w.cls;
      wEl.innerHTML = `<span class="rvIcon">${reviewIconHtml(w.cls)}</span><span class="rvSan">${w.san}</span>`;
      row.appendChild(wEl);
      const bEl = document.createElement('div');
      if (b) {
        bEl.className = 'rvMove ' + b.cls;
        bEl.innerHTML = `<span class="rvIcon">${reviewIconHtml(b.cls)}</span><span class="rvSan">${b.san}</span>`;
      }
      row.appendChild(bEl);
      listEl.appendChild(row);
    }
    $('reviewModal').hidden = false;
  }

  function classifyMove(h) {
    const before = evaluate(h.state);
    const after = cloneState(h.state);
    makeMove(after, h.move);
    const afterEval = evaluate(after);
    const delta = afterEval - before;
    const isWhiteTurn = h.state.turn === 'w';
    const loss = isWhiteTurn ? -delta : delta;
    if (loss >= 300) return 'blunder';
    if (loss >= 150) return 'mistake';
    if (loss >= 50)  return 'inaccuracy';
    if (loss <= -200) return 'brilliant';
    if (loss <= 0)   return 'best';
    return 'good';
  }

  function replaceBrokenImage(img) {
    if (!img || img.dataset.fallbackApplied === '1') return;
    if (img.classList.contains('piece-img')) return;
    img.dataset.fallbackApplied = '1';

    if (img.id === 'myPlayerAvatar' || img.id === 'oppPlayerAvatar' ||
        img.id === 'myAvatarPreview') {
      img.onerror = null;
      img.src = DEFAULT_AVATAR;
      return;
    }
    const fb = img.dataset.fallback || img.getAttribute('alt') || '♟';
    if (fb && fb.length <= 4) {
      const span = document.createElement('span');
      span.textContent = fb;
      const inBot   = !!img.closest('.botOpt');
      const inRv    = !!img.closest('.rvIcon');
      const inPromo = !!img.closest('.pb');
      const inWin   = !!img.closest('#winIcon');
      const inBtn   = !!img.closest('.btnRow');
      const size = inBot ? '32px' : inRv ? '14px' : inPromo ? '28px' : inWin ? '64px' : inBtn ? '16px' : '24px';
      span.style.cssText =
        'display:flex;align-items:center;justify-content:center;' +
        'width:100%;height:100%;font-size:' + size + ';line-height:1;color:#e9eaf2';
      img.replaceWith(span);
    } else {
      img.style.display = 'none';
    }
  }

  function setBotImageFallbacks() {
    const mapByAlt = {
      'Рыбка':'🐟','Котёнок':'🐱','Собачка':'🐶','Лисёнок':'🦊','Сова':'🦉',
      'Гроссмейстер':'🎩','Робот':'🤖','Пришелец':'👽','Король':'👑',
      'Scaredy Cat':'😿','Angry Cat':'😾','Mr. Grumpers':'😼',
      'Catspurrov':'🐈','Mittens':'😼'
    };
    document.querySelectorAll('.botOpt img').forEach(img => {
      const alt = img.alt || '';
      if (!img.dataset.fallback) img.dataset.fallback = mapByAlt[alt] || '🤖';
    });
  }

  function installImageFallback() {
    if (window.__chessImgFallbackInstalled) return;
    window.__chessImgFallbackInstalled = true;
    document.addEventListener('error', e => {
      if (e.target && e.target.tagName === 'IMG') replaceBrokenImage(e.target);
    }, true);
    document.querySelectorAll('img').forEach(img => {
      if (img.complete && img.naturalWidth === 0) replaceBrokenImage(img);
    });
  }

  function buildCustomPanel() {
    const panel = $('customPanel');
    const customThemes = loadCustomThemes();
    const themes = allThemes();
    const selectedThemeId = getSelectedThemeId();
    const pieceSets = allPieceSets();
    const activeSetId = getActiveSetId();
    const customSets = loadPieceSets();

    let html = '';
    html += '<h4>🎨 Темы доски</h4><div class="themesGrid">';
    for (const t of themes) {
      const isCustom = customThemes.some(ct => ct.id === t.id);
      const active = t.id === selectedThemeId ? ' active' : '';
      html += `<div class="themeCard${active}" data-theme-id="${t.id}">
        <div class="themePreview">
          <div style="background:${t.light}"></div>
          <div style="background:${t.dark}"></div>
          <div style="background:${t.dark}"></div>
          <div style="background:${t.light}"></div>
        </div>
        <div class="themeName" title="${t.name}">${t.name}</div>
        ${isCustom ? `<button class="themeDel" data-del-theme="${t.id}" title="Удалить">✕</button>` : ''}
      </div>`;
    }
    html += '</div>';
    html += `<div class="addThemeForm">
      <input type="text" id="newThemeName" placeholder="Название темы (до 20 симв.)" maxlength="20" autocomplete="off">
      <div class="colorRow">
        <label>Светлые: <input type="color" id="newThemeLight" value="#eef0d5"></label>
        <label>Тёмные: <input type="color" id="newThemeDark" value="#7b9d63"></label>
      </div>
      <div class="rowBtns"><button class="accent" id="addThemeBtn" type="button">➕ Добавить тему</button></div>
    </div>`;

    html += '<h4>🎨 Наборы фигур</h4><div class="themesGrid">';
    for (const set of pieceSets) {
      const isCustom = customSets.some(cs => cs.id === set.id);
      const active = set.id === activeSetId ? ' active' : '';
      const previewHtml = ['K','Q','k','q'].map(code => {
        const v = pieceValueInSet(set, code);
        if (typeof v === 'string' && (v.startsWith('data:') || v.startsWith('http')))
          return `<div><img src="${v}" alt=""></div>`;
        return `<div><span class="ps-sym">${v}</span></div>`;
      }).join('');
      html += `<div class="pieceSetCard${active}" data-set-id="${set.id}">
        <div class="pieceSetPreview">${previewHtml}</div>
        <div class="pieceSetName" title="${set.name}">${set.name}</div>
        ${isCustom ? `<button class="pieceSetDel" data-del-set="${set.id}" title="Удалить">✕</button>` : ''}
      </div>`;
    }
    html += '</div>';
    html += `<div class="addThemeForm">
      <input type="text" id="newSetName" placeholder="Название набора (до 20 симв.)" maxlength="20" autocomplete="off">
      <div class="rowBtns"><button class="accent" id="addSetBtn" type="button">➕ Создать набор</button></div>
    </div>`;

    const activeSet = getActiveSet();
    if (activeSet.builtin) {
      html += `<div class="custom-piece-row" style="justify-content:space-between">
        <div class="label">Набор «${activeSet.name}» — встроенный. Создайте копию для редактирования.</div>
        <button class="file-upload-btn" id="cloneSetBtn" type="button">📋 Копировать</button>
      </div>`;
    } else {
      html += `<h4>🎨 Редактировать набор «${activeSet.name}»</h4>`;
      const codes = ['K','Q','R','B','N','P','k','q','r','b','n','p'];
      for (const code of codes) {
        const name = { K:'Король', Q:'Ферзь', R:'Ладья', B:'Слон', N:'Конь', P:'Пешка' }[code.toUpperCase()];
        const prefix = isWhite(code) ? 'Белый' : 'Чёрный';
        const v = pieceValueInSet(activeSet, code);
        const isImg = typeof v === 'string' && (v.startsWith('data:') || v.startsWith('http'));
        const preview = isImg ? `<img src="${v}">` : v;
        html += `<div class="custom-piece-row" data-code="${code}">
          <div class="label">${prefix} ${name}</div>
          <div class="preview">${preview}</div>
          <label class="file-upload-btn">📷 Загрузить
            <input type="file" accept="image/*" data-upload="${code}">
          </label>
          <button class="reset-piece-btn" data-reset="${code}">✕</button>
        </div>`;
      }
    }
    html += `<div class="rowBtns" style="margin-top:10px">
      <button class="reset" id="customResetAll" type="button">Сбросить всё</button>
    </div>`;

    panel.innerHTML = html;

    panel.querySelectorAll('.themeCard').forEach(card => {
      card.addEventListener('click', e => {
        if (e.target.closest('.themeDel')) return;
        applyTheme(card.dataset.themeId);
        buildCustomPanel();
        if (state) renderBoard();
      });
    });
    panel.querySelectorAll('.themeDel').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        const id = btn.dataset.delTheme;
        saveCustomThemes(loadCustomThemes().filter(t => t.id !== id));
        if (getSelectedThemeId() === id) applyTheme('green');
        buildCustomPanel();
        if (state) renderBoard();
      });
    });
    $('addThemeBtn').addEventListener('click', () => {
      const name = ($('newThemeName').value || '').trim() || 'Моя тема';
      const light = $('newThemeLight').value;
      const dark = $('newThemeDark').value;
      const id = 'theme_' + Date.now();
      const arr = loadCustomThemes();
      arr.push({ id, name, light, dark });
      saveCustomThemes(arr);
      applyTheme(id);
      buildCustomPanel();
      if (state) renderBoard();
    });
    panel.querySelectorAll('.pieceSetCard').forEach(card => {
      card.addEventListener('click', e => {
        if (e.target.closest('.pieceSetDel')) return;
        setActiveSet(card.dataset.setId);
        buildCustomPanel();
        if (state) renderBoard();
      });
    });
    panel.querySelectorAll('.pieceSetDel').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        const id = btn.dataset.delSet;
        savePieceSets(loadPieceSets().filter(s => s.id !== id));
        if (getActiveSetId() === id) setActiveSet('classic');
        buildCustomPanel();
        if (state) renderBoard();
      });
    });
    $('addSetBtn').addEventListener('click', () => {
      const name = ($('newSetName').value || '').trim() || 'Мой набор';
      const id = 'set_' + Date.now();
      const sets = loadPieceSets();
      sets.push({ id, name, pieces: {} });
      savePieceSets(sets);
      setActiveSet(id);
      buildCustomPanel();
      if (state) renderBoard();
    });
    const cloneBtn = $('cloneSetBtn');
    if (cloneBtn) {
      cloneBtn.addEventListener('click', () => {
        const cur = getActiveSet();
        const id = 'set_' + Date.now();
        const pieces = {};
        for (const code of ['K','Q','R','B','N','P','k','q','r','b','n','p'])
          pieces[code] = pieceValueInSet(cur, code);
        const sets = loadPieceSets();
        sets.push({ id, name: cur.name + ' (копия)', pieces });
        savePieceSets(sets);
        setActiveSet(id);
        buildCustomPanel();
        if (state) renderBoard();
      });
    }
    panel.querySelectorAll('[data-upload]').forEach(inp => {
      inp.addEventListener('change', e => {
        const code = inp.dataset.upload;
        const f = e.target.files[0]; if (!f) return;
        const r = new FileReader();
        r.onload = ev => {
          const sets = loadPieceSets();
          const activeId = getActiveSetId();
          const target = sets.find(s => s.id === activeId);
          if (target) {
            target.pieces[code] = ev.target.result;
            savePieceSets(sets);
            buildCustomPanel();
            if (state) renderBoard();
          }
        };
        r.readAsDataURL(f);
      });
    });
    panel.querySelectorAll('[data-reset]').forEach(btn => {
      btn.addEventListener('click', () => {
        const code = btn.dataset.reset;
        const sets = loadPieceSets();
        const activeId = getActiveSetId();
        const target = sets.find(s => s.id === activeId);
        if (target) {
          delete target.pieces[code];
          savePieceSets(sets);
          buildCustomPanel();
          if (state) renderBoard();
        }
      });
    });
    $('customResetAll').addEventListener('click', () => {
      if (!confirm('Сбросить всё: кастомные темы и наборы фигур?')) return;
      saveCustomThemes([]);
      savePieceSets([]);
      applyTheme('green');
      setActiveSet('classic');
      buildCustomPanel();
      if (state) renderBoard();
    });
  }

  function loadProfile() {
    const nick = localStorage.getItem('chess_nick') || '';
    const av = localStorage.getItem('chess_avatar') || '';
    $('nicknameInput').value = nick;
    $('myAvatarPreview').src = av || DEFAULT_AVATAR;
    myInfo = { name: nick || 'Вы', avatar: av };
  }

  function bindEvents() {
      setupBoardDragAndDrop();
      $('nicknameInput').addEventListener('input', e => {
      myInfo.name = e.target.value || 'Вы';
      localStorage.setItem('chess_nick', e.target.value);
      if (state) updateLabels();
    });
    $('avatarInput').addEventListener('change', e => {
      const f = e.target.files[0]; if (!f) return;
      const r = new FileReader();
      r.onload = ev => {
        $('myAvatarPreview').src = ev.target.result;
        myInfo.avatar = ev.target.result;
        localStorage.setItem('chess_avatar', ev.target.result);
        if (state) updateLabels();
      };
      r.readAsDataURL(f);
    });
    $('avatarResetBtn').addEventListener('click', () => {
      $('myAvatarPreview').src = DEFAULT_AVATAR;
      $('avatarInput').value = '';
      myInfo.avatar = '';
      localStorage.removeItem('chess_avatar');
      if (state) updateLabels();
    });

    $('mainPlayBtn').addEventListener('click', showLobbyPlay);
    $('backToMainBtn').addEventListener('click', showLobbyMain);
    document.querySelectorAll('.botOpt').forEach(btn => {
      btn.addEventListener('click', () => startBotGame(btn.dataset.bot));
    });

    $('createBtn').addEventListener('click', createRoom);
    $('joinBtn').addEventListener('click', joinRoom);
    $('quickPlayBtn').addEventListener('click', quickPlay);
    $('cancelMMBtn').addEventListener('click', () => {
      $('mmModal').hidden = true;
      if (mmTimer) { clearTimeout(mmTimer); mmTimer = null; }
      if (mmHandler && mqttClient) {
        try { mqttClient.removeListener('message', mmHandler); } catch {}
        mmHandler = null;
      }
      if (mqttClient) { try { mqttClient.end(); } catch {} mqttClient = null; }
    });

    $('newGameBtn').addEventListener('click', () => {
      if (mode === 'bot' && botLevel) {
        const id = Object.keys(BOTS).find(k => BOTS[k] === botLevel);
        startBotGame(id);
      } else if (mode === 'multiplayer') {
        state = newState(); gameOver = false; moveHistory = []; lastMove = null;
        selectedSq = null; legalMovesList = [];
        window.__chessMoveHistory = moveHistory;
        renderBoard();
        sendNet({
          type: 'state', board: state.board, turn: state.turn,
          castling: state.castling, ep: state.ep, halfmove: state.halfmove, id: myId
        });
      }
    });

    $('syncBtn').addEventListener('click', () => {
      if (mode === 'multiplayer') {
        sendNet({ type: 'sync', id: myId });
        addChatMsg('Система', 'Sync запрошен', false);
      } else {
        renderBoard();
      }
    });

    $('drawBtn').addEventListener('click', offerDraw);
    $('resignBtn').addEventListener('click', resign);
    $('leaveBtn').addEventListener('click', leaveGame);
    $('reviewBtn').addEventListener('click', openReview);

    $('chatForm').addEventListener('submit', e => {
      e.preventDefault();
      const text = $('chatInput').value.trim();
      if (!text) return;
      addChatMsg(myInfo.name || 'Вы', text, true);
      if (mode === 'multiplayer') publishChat(text);
      $('chatInput').value = '';
    });

    $('winClose').addEventListener('click', () => { $('winOverlay').hidden = true; });
    $('winExitBtn').addEventListener('click', () => { $('winOverlay').hidden = true; leaveGame(); });

    $('acceptDrawBtn').addEventListener('click', () => {
      $('drawModal').hidden = true;
      if (mode === 'multiplayer') {
        sendNet({ type: 'draw', id: myId, accept: true });
      }
      endGame('draw', 'Ничья по договорённости');
    });

    $('declineDrawBtn').addEventListener('click', () => { $('drawModal').hidden = true; });

    $('customToggleLobbyBtn').addEventListener('click', () => {
      buildCustomPanel(); $('customModal').hidden = false;
    });
    $('customToggleBtn').addEventListener('click', () => {
      buildCustomPanel(); $('customModal').hidden = false;
    });
    $('customCloseBtn').addEventListener('click', () => { $('customModal').hidden = true; });
    $('reviewCloseBtn').addEventListener('click', () => { $('reviewModal').hidden = true; });

    $('copyCode').addEventListener('click', () => {
      if (!roomCode) return;
      navigator.clipboard?.writeText(roomCode).then(() => {
        $('copyCode').textContent = '✓ скопировано';
        setTimeout(() => $('copyCode').textContent = '📋 скопировать', 1500);
      });
    });

    $('analysisInGameBtn')?.addEventListener('click', () => {
      window.dispatchEvent(new CustomEvent('chess:open-analysis'));
    });
  }

  window.__chessGetState = () => state;
  window.__chessGetMoveHistory = () => moveHistory;
  window.__chessGetPieceValue = getPieceValue;
  window.__chessApplyPosition = function (fen) {
    if (!state) return;
    const parts = fen.trim().split(/\s+/);
    const rows = parts[0].split('/');
    if (rows.length !== 8) return;
    const board = new Array(64).fill(null);
    for (let r = 0; r < 8; r++) {
      let f = 0;
      for (const ch of rows[7 - r]) {
        if (/\d/.test(ch)) { f += parseInt(ch, 10); continue; }
        if (f > 7) return;
        board[idx(f, r)] = ch;
        f++;
      }
      if (f !== 8) return;
    }
    state.board = board;
    state.turn = parts[1] === 'b' ? 'b' : 'w';
    const cast = parts[2] || '-';
    state.castling = {
      wK: cast.includes('K'), wQ: cast.includes('Q'),
      bK: cast.includes('k'), bQ: cast.includes('q')
    };
    const ep = parts[3] || '-';
    state.ep = (ep !== '-' && ep.length === 2 && FILES.includes(ep[0]) && RANKS.includes(ep[1]))
      ? idx(FILES.indexOf(ep[0]), RANKS.indexOf(ep[1])) : null;
    state.halfmove = parseInt(parts[4] || '0', 10) || 0;
    selectedSq = null; legalMovesList = []; lastMove = null;
    gameOver = false;
    renderBoard();
    updateLabels();
  };

  function init() {
    loadProfile();
    setBotImageFallbacks();
    installImageFallback();
    bindEvents();
    initThemes();
    initPieceSets();
    window.__chessMoveHistory = moveHistory;
    console.log('✅ script.js загружен');
  }

  if (document.readyState === 'loading')
    document.addEventListener('DOMContentLoaded', init);
  else init();
})();
