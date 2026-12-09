const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const shuffle = (list) => {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

// localStorage có thể bị chặn (chế độ riêng tư) hoặc chứa dữ liệu hỏng
const store = {
  get(key, fallback) { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } },
  set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* bỏ qua */ } },
};

/* ---------- Tô sáng mục menu đang xem ---------- */
const links = $$('.nav a');
if (links.length) {
  const spy = new IntersectionObserver((entries) => {
    entries.filter((entry) => entry.isIntersecting).forEach(({ target }) => {
      links.forEach((link) => link.classList.toggle('is-active', link.hash === `#${target.id}`));
    });
  }, { rootMargin: '-45% 0px -50%' });
  $$('main section[id]').forEach((section) => spy.observe(section));
}

/* ---------- Tab trò chơi ---------- */
const tabs = $$('[role="tab"]');
function selectTab(tab, focus = false) {
  tabs.forEach((other) => {
    const active = other === tab;
    other.setAttribute('aria-selected', String(active));
    other.tabIndex = active ? 0 : -1;
    $(`#${other.getAttribute('aria-controls')}`).hidden = !active;
  });
  if (focus) tab.focus();
}
tabs.forEach((tab, index) => {
  tab.addEventListener('click', () => selectTab(tab));
  tab.addEventListener('keydown', (event) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    selectTab(tabs[(index + step + tabs.length) % tabs.length], true);
  });
});

/* ---------- Vòng quay may mắn ---------- */
const wheel = $('#wheel');
if (wheel) {
  const OPTIONS = [
    { text: 'Xem một tập phim hoạt hình hoặc phim ngắn bạn thích. Nhớ chuẩn bị bỏng ngô 🍿' },
    { text: 'Làm một ván cờ caro với máy. Thử xem bạn có thắng được không!', tab: 'tab-ttt', href: '#game' },
    { text: 'Giải vài câu đố mẹo. Đoán trước khi lật thẻ nhé!', href: '#do-vui' },
    { text: 'Bật một bài hát yêu thích và nghe trọn từ đầu tới cuối 🎧' },
    { text: 'Đo phản xạ: bạn bấm nhanh được bao nhiêu mili giây?', tab: 'tab-reflex', href: '#game' },
    { text: 'Chơi lật hình, tìm đủ 8 cặp với ít lượt nhất.', tab: 'tab-memory', href: '#game' },
  ];
  const LABELS = ['Phim', 'Cờ caro', 'Đố vui', 'Âm nhạc', 'Phản xạ', 'Lật hình'];
  const spinButton = $('#spin');
  const result = $('#wheel-result');
  const go = $('#wheel-go');
  let rotation = 0;
  let pick = null;

  spinButton.addEventListener('click', () => {
    spinButton.disabled = true;
    go.hidden = true;
    result.textContent = 'Đang quay…';
    rotation += 1800 + Math.floor(Math.random() * 360);
    wheel.style.transform = `rotate(${rotation}deg)`;
    // Góc của bánh xe đang nằm dưới kim (kim ở trên cùng)
    const angle = (360 - (rotation % 360)) % 360;
    const index = Math.floor(angle / 60);
    setTimeout(() => {
      pick = OPTIONS[index];
      result.innerHTML = `<b>${LABELS[index]}!</b> ${pick.text}`;
      go.hidden = !pick.href;
      if (pick.href) go.href = pick.href;
      spinButton.disabled = false;
    }, reducedMotion ? 50 : 4300);
  });

  go.addEventListener('click', () => {
    const tab = pick?.tab && document.getElementById(pick.tab);
    if (tab) selectTab(tab);
  });
}

/* ---------- Đo phản xạ ---------- */
const reflex = $('#reflex');
if (reflex) {
  const title = $('#reflex-title');
  const sub = $('#reflex-sub');
  const lastOut = $('#reflex-last');
  const bestOut = $('#reflex-best');
  let best = store.get('hh-reflex-best', null);
  let timer;
  let shownAt = 0;
  const showBest = () => { bestOut.textContent = best ? `${best} ms` : '—'; };
  showBest();

  function set(state, heading, note) {
    reflex.dataset.state = state;
    title.textContent = heading;
    sub.textContent = note;
  }

  function press() {
    const state = reflex.dataset.state;
    if (state === 'wait') {
      clearTimeout(timer);
      set('idle', 'Sớm quá rồi! 😅', 'Bấm để thử lại');
    } else if (state === 'go') {
      const ms = Math.round(performance.now() - shownAt);
      lastOut.textContent = `${ms} ms`;
      if (!best || ms < best) { best = ms; store.set('hh-reflex-best', best); showBest(); }
      const verdict = ms < 250 ? 'Nhanh như chớp! ⚡' : ms < 350 ? 'Rất tốt! 👍' : 'Thử lần nữa nhé!';
      set('idle', `${ms} ms`, `${verdict} Bấm để chơi tiếp`);
    } else {
      set('wait', 'Chờ màu xanh…', 'Đừng bấm vội');
      timer = setTimeout(() => {
        shownAt = performance.now();
        set('go', 'BẤM NGAY!', 'Nhanh lên');
      }, 1500 + Math.random() * 2500);
    }
  }

  // pointerdown nhạy hơn click; phím Space/Enter đi qua click
  reflex.addEventListener('pointerdown', (event) => { event.preventDefault(); press(); });
  reflex.addEventListener('click', (event) => { if (event.detail === 0) press(); });
}

/* ---------- Cờ caro 3×3 ---------- */
const tttBoard = $('#ttt');
if (tttBoard) {
  const LINES = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  const status = $('#ttt-status');
  const tally = store.get('hh-ttt', { you: 0, draw: 0, cpu: 0 });
  let cells;
  let over;

  const cellsEls = Array.from({ length: 9 }, (_, i) => {
    const cell = document.createElement('button');
    cell.setAttribute('role', 'gridcell');
    cell.addEventListener('click', () => playerMove(i));
    tttBoard.append(cell);
    return cell;
  });

  const winner = (board) => {
    for (const line of LINES) {
      const [a, b, c] = line;
      if (board[a] && board[a] === board[b] && board[a] === board[c]) return { mark: board[a], line };
    }
    return board.every(Boolean) ? { mark: 'draw' } : null;
  };

  function showTally() {
    $('#ttt-you').textContent = tally.you;
    $('#ttt-draw').textContent = tally.draw;
    $('#ttt-cpu').textContent = tally.cpu;
  }

  function render() {
    cellsEls.forEach((cell, i) => {
      cell.textContent = cells[i] === 'X' ? '✕' : cells[i] === 'O' ? '○' : '';
      cell.dataset.mark = cells[i] || '';
      cell.disabled = over || Boolean(cells[i]);
      cell.setAttribute('aria-label', `Ô ${i + 1}: ${cells[i] === 'X' ? 'của bạn' : cells[i] === 'O' ? 'của máy' : 'trống'}`);
    });
  }

  function finish(result) {
    over = true;
    if (result.line) result.line.forEach((i) => cellsEls[i].classList.add('is-win'));
    if (result.mark === 'X') { tally.you++; status.textContent = 'Bạn thắng! 🎉'; }
    else if (result.mark === 'O') { tally.cpu++; status.textContent = 'Máy thắng. Gỡ lại nhé!'; }
    else { tally.draw++; status.textContent = 'Hòa rồi. Một ván nữa?'; }
    store.set('hh-ttt', tally);
    showTally();
  }

  // Máy: thắng nếu được, chặn nếu cần, rồi ưu tiên giữa, góc, cạnh (có chút ngẫu nhiên)
  function cpuMove() {
    const empty = cells.map((v, i) => (v ? null : i)).filter((i) => i !== null);
    const tryMark = (mark) => empty.find((i) => { const test = [...cells]; test[i] = mark; return winner(test)?.mark === mark; });
    let move = tryMark('O') ?? tryMark('X');
    if (move === undefined && Math.random() < 0.2) move = shuffle(empty)[0];
    if (move === undefined) move = [4, ...shuffle([0, 2, 6, 8]), ...shuffle([1, 3, 5, 7])].find((i) => !cells[i]);
    cells[move] = 'O';
  }

  function playerMove(i) {
    if (over || cells[i]) return;
    cells[i] = 'X';
    let result = winner(cells);
    if (!result) {
      cpuMove();
      result = winner(cells);
    }
    render();
    if (result) finish(result);
    else status.textContent = 'Tới lượt bạn.';
  }

  function reset() {
    cells = Array(9).fill(null);
    over = false;
    cellsEls.forEach((cell) => cell.classList.remove('is-win'));
    status.textContent = 'Tới lượt bạn.';
    render();
  }

  $('#ttt-reset').addEventListener('click', reset);
  showTally();
  reset();
}

/* ---------- Lật hình ---------- */
const memory = $('#memory');
if (memory) {
  const ICONS = ['🎮', '🎧', '🎬', '🎲', '🍿', '🎸', '🧩', '🚀'];
  const movesOut = $('#mem-moves');
  const pairsOut = $('#mem-pairs');
  const bestOut = $('#mem-best');
  const status = $('#mem-status');
  let best = store.get('hh-memory-best', null);
  let open = [];
  let moves = 0;
  let pairs = 0;
  let locked = false;

  const showBest = () => { bestOut.textContent = best ? `${best} lượt` : '—'; };

  function update() {
    movesOut.textContent = moves;
    pairsOut.textContent = `${pairs}/8`;
  }

  function flip(card) {
    if (locked || card.classList.contains('is-open')) return;
    card.classList.add('is-open');
    card.setAttribute('aria-label', `Thẻ ${card.dataset.icon}`);
    open.push(card);
    if (open.length < 2) return;

    moves++;
    const [a, b] = open;
    if (a.dataset.icon === b.dataset.icon) {
      a.classList.add('is-done');
      b.classList.add('is-done');
      a.disabled = b.disabled = true;
      open = [];
      pairs++;
      status.textContent = pairs === 8 ? `Hoàn thành sau ${moves} lượt! 🎉` : 'Trúng một cặp!';
      if (pairs === 8 && (!best || moves < best)) { best = moves; store.set('hh-memory-best', best); showBest(); }
    } else {
      locked = true;
      status.textContent = 'Chưa khớp, thử lại nhé.';
      setTimeout(() => {
        [a, b].forEach((c) => { c.classList.remove('is-open'); c.setAttribute('aria-label', 'Thẻ úp'); });
        open = [];
        locked = false;
      }, 800);
    }
    update();
  }

  function deal() {
    memory.replaceChildren();
    open = [];
    moves = 0;
    pairs = 0;
    locked = false;
    status.textContent = 'Lật thẻ bất kỳ để bắt đầu.';
    shuffle([...ICONS, ...ICONS]).forEach((icon) => {
      const card = document.createElement('button');
      card.dataset.icon = icon;
      card.setAttribute('aria-label', 'Thẻ úp');
      card.innerHTML = `<span class="face front" aria-hidden="true">?</span><span class="face back" aria-hidden="true">${icon}</span>`;
      card.addEventListener('click', () => flip(card));
      memory.append(card);
    });
    update();
  }

  $('#mem-reset').addEventListener('click', deal);
  showBest();
  deal();
}

/* ---------- Đố vui ---------- */
const riddle = $('#riddle');
if (riddle) {
  const RIDDLES = [
    ['Con gì đầu dê mình ốc?', 'Con dốc (dê + ốc = dốc) 😄'],
    ['Bệnh gì bác sĩ cũng phải bó tay?', 'Bệnh gãy tay.'],
    ['Cái gì luôn đi tới nhưng không bao giờ tới nơi?', 'Ngày mai.'],
    ['Trên cành có 10 con chim, thợ săn bắn rơi 1 con. Hỏi trên cành còn mấy con?', 'Không còn con nào, vì tiếng súng làm cả đàn bay hết.'],
    ['Cái gì là của bạn nhưng người khác dùng nhiều hơn bạn?', 'Tên của bạn.'],
    ['Tháng nào trong năm có 28 ngày?', 'Tháng nào cũng có 28 ngày.'],
    ['Cái gì có cổ nhưng không có đầu?', 'Cái áo.'],
    ['Cái gì màu đen khi mua, màu đỏ khi dùng và màu xám khi bỏ đi?', 'Cục than.'],
    ['Cái gì dùng để rửa sạch mọi thứ nhưng càng rửa càng bẩn?', 'Nước.'],
    ['Cái gì có răng nhưng không bao giờ cắn?', 'Cái lược.'],
    ['Sở thú bị cháy, con gì chạy ra đầu tiên?', 'Con người.'],
    ['Thứ gì bạn vẫn giữ được ngay cả sau khi đã trao nó cho người khác?', 'Lời hứa.'],
  ];
  const q = $('#riddle-q');
  const a = $('#riddle-a');
  const count = $('#riddle-count');
  const tip = $('#riddle-tip');
  let index = 0;

  function show(next) {
    index = (next + RIDDLES.length) % RIDDLES.length;
    riddle.classList.remove('is-flipped');
    // Đổi đáp án sau khi thẻ úp lại để không lộ đáp án mới
    setTimeout(() => { a.textContent = RIDDLES[index][1]; }, reducedMotion ? 0 : 300);
    q.textContent = RIDDLES[index][0];
    count.textContent = `Câu ${index + 1} / ${RIDDLES.length}`;
    tip.textContent = 'Bấm vào thẻ để lật';
  }

  riddle.addEventListener('click', () => {
    const flipped = riddle.classList.toggle('is-flipped');
    tip.textContent = flipped ? 'Bấm lần nữa để úp lại' : 'Bấm vào thẻ để lật';
  });
  $('#riddle-next').addEventListener('click', () => show(index + 1));
  $('#riddle-prev').addEventListener('click', () => show(index - 1));
  $('#riddle-rand').addEventListener('click', () => {
    let next = index;
    while (next === index) next = Math.floor(Math.random() * RIDDLES.length);
    show(next);
  });
  a.textContent = RIDDLES[0][1];
  show(0);
}

/* ---------- Sao chép email ---------- */
$$('.copy').forEach((button) => {
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(button.dataset.copy);
      button.textContent = 'Đã chép ✓';
    } catch {
      button.textContent = 'Không chép được';
    }
    setTimeout(() => { button.textContent = 'Sao chép'; }, 1800);
  });
});

/* ---------- Form liên hệ: mở ứng dụng email ---------- */
const contactForm = $('#contact-form');
if (contactForm) {
  contactForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const data = new FormData(contactForm);
    const subject = encodeURIComponent(data.get('subject'));
    const body = encodeURIComponent(`${data.get('message')}\n\n— ${data.get('name')}`);
    window.location.href = `mailto:${contactForm.dataset.mail}?subject=${subject}&body=${body}`;
  });
}

const year = $('#year');
if (year) year.textContent = new Date().getFullYear();
