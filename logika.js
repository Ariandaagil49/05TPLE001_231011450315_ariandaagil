(function(){
  const exprLine = document.getElementById('exprLine');
  const currentLine = document.getElementById('currentLine');
  const tapeList = document.getElementById('tapeList');
  const tapeEmpty = document.getElementById('tapeEmpty');

  let current = '0';
  let previous = null;
  let operator = null;
  let overwrite = false;
  let exprDisplay = '';
  let history = [];
  let idCounter = 1;

  const STORAGE_KEY = 'kalkulator_histori_v1';

  function loadHistory(){
    try{
      const raw = localStorage.getItem(STORAGE_KEY);
      if(raw){
        const parsed = JSON.parse(raw);
        if(Array.isArray(parsed.items)){
          history = parsed.items;
          idCounter = parsed.nextId || (history.length ? Math.max(...history.map(h=>h.id)) + 1 : 1);
        }
      }
    }catch(e){
      console.warn('Gagal memuat histori tersimpan:', e);
    }
  }

  function saveHistory(){
    try{
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ items: history, nextId: idCounter }));
    }catch(e){
      console.warn('Gagal menyimpan histori:', e);
    }
  }

  const opSymbolMap = { '÷':'÷', '×':'×', '−':'−', '+':'+', '^':'^' };

  function fmt(n){
    if(!isFinite(n)) return 'Error';
    if(Math.abs(n) > 1e15 || (Math.abs(n) < 1e-10 && n !== 0)) return n.toExponential(6);
    let s = parseFloat(n.toPrecision(12)).toString();
    return s;
  }

  function updateDisplay(){
    currentLine.textContent = current;
    exprLine.textContent = exprDisplay || '\u00A0';
  }

  function inputNumber(d){
    if(overwrite){
      current = d === '.' ? '0.' : d;
      overwrite = false;
    } else {
      if(d === '.' ){
        if(current.includes('.')) return;
        current += '.';
      } else {
        current = current === '0' ? d : current + d;
      }
    }
    updateDisplay();
  }

  function backspace(){
    if(overwrite) return;
    if(current.length <= 1 || (current.length === 2 && current.startsWith('-'))){
      current = '0';
    } else {
      current = current.slice(0, -1);
    }
    updateDisplay();
  }

  function clearEntry(){
    current = '0';
    previous = null;
    operator = null;
    overwrite = false;
    exprDisplay = '';
    updateDisplay();
  }

  function clearAllWithHistory(){
    clearEntry();
    history = [];
    saveHistory();
    renderHistory();
  }

  function negate(){
    if(current === '0') return;
    current = current.startsWith('-') ? current.slice(1) : '-' + current;
    updateDisplay();
  }

  function applyUnary(kind){
    const val = parseFloat(current);
    let result, label;
    if(kind === 'sqrt'){
      if(val < 0){ current = 'Error'; overwrite = true; updateDisplay(); return; }
      result = Math.sqrt(val);
      label = `√(${fmt(val)})`;
    } else if(kind === 'square'){
      result = val * val;
      label = `(${fmt(val)})²`;
    } else if(kind === 'reciprocal'){
      if(val === 0){ current = 'Error'; overwrite = true; updateDisplay(); return; }
      result = 1 / val;
      label = `1/(${fmt(val)})`;
    }
    const resStr = fmt(result);
    pushHistory(label, resStr);
    current = resStr;
    overwrite = true;
    exprDisplay = '';
    updateDisplay();
  }

  function percent(){
    const val = parseFloat(current);
    let result;
    if(operator && previous !== null){
      result = previous * (val / 100);
    } else {
      result = val / 100;
    }
    current = fmt(result);
    updateDisplay();
  }

  function chooseOperator(op){
    if(operator !== null && !overwrite){
      compute(false);
    }
    previous = parseFloat(current);
    operator = op;
    overwrite = true;
    exprDisplay = `${fmt(previous)} ${opSymbolMap[op]}`;
    updateDisplay();
  }

  function compute(recordHistory){
    if(operator === null || previous === null) return;
    const a = previous;
    const b = parseFloat(current);
    let result;
    switch(operator){
      case '+': result = a + b; break;
      case '−': result = a - b; break;
      case '×': result = a * b; break;
      case '÷': result = b === 0 ? NaN : a / b; break;
      case '^': result = Math.pow(a, b); break;
      default: return;
    }
    const resStr = fmt(result);
    const exprStr = `${fmt(a)} ${opSymbolMap[operator]} ${fmt(b)}`;
    if(recordHistory){
      pushHistory(exprStr, resStr);
      exprDisplay = exprStr + ' =';
    } else {
      exprDisplay = '';
    }
    current = resStr;
    previous = null;
    operator = null;
    overwrite = true;
    updateDisplay();
  }

  function pushHistory(expr, result){
    history.push({ id: idCounter++, expr, result });
    saveHistory();
    renderHistory();
  }

  function renderHistory(){
    tapeList.querySelectorAll('.tape-entry').forEach(el => el.remove());
    tapeEmpty.style.display = history.length ? 'none' : 'block';
    history.forEach(item => {
      const row = document.createElement('div');
      row.className = 'tape-entry';
      row.innerHTML = `
        <div class="tape-entry-text">
          <div class="tape-expr">${item.expr} =</div>
          <div class="tape-result">${item.result}</div>
        </div>
        <button class="tape-del" data-del="${item.id}" aria-label="Hapus entri ini">✕</button>
      `;
      tapeList.appendChild(row);
    });
  }

  tapeList.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-del]');
    if(!btn) return;
    const id = parseInt(btn.getAttribute('data-del'), 10);
    history = history.filter(h => h.id !== id);
    saveHistory();
    renderHistory();
  });

  document.getElementById('clearHistoryAll').addEventListener('click', clearAllWithHistory);

  document.querySelectorAll('[data-num]').forEach(btn=>{
    btn.addEventListener('click', () => inputNumber(btn.getAttribute('data-num')));
  });

  document.querySelectorAll('[data-op]').forEach(btn=>{
    btn.addEventListener('click', () => chooseOperator(btn.getAttribute('data-op')));
  });

  document.querySelectorAll('[data-action]').forEach(btn=>{
    btn.addEventListener('click', () => {
      const action = btn.getAttribute('data-action');
      switch(action){
        case 'clear-entry': clearEntry(); break;
        case 'clear-all': clearAllWithHistory(); break;
        case 'backspace': backspace(); break;
        case 'decimal': inputNumber('.'); break;
        case 'negate': negate(); break;
        case 'sqrt': applyUnary('sqrt'); break;
        case 'square': applyUnary('square'); break;
        case 'reciprocal': applyUnary('reciprocal'); break;
        case 'percent': percent(); break;
        case 'equals': compute(true); break;
      }
    });
  });

  const moreToggle = document.getElementById('moreToggle');
  const keysFn = document.getElementById('keysFn');
  moreToggle.addEventListener('click', () => {
    const isOpen = keysFn.classList.toggle('open');
    moreToggle.classList.toggle('open', isOpen);
  });

  const tapeWrap = document.getElementById('tapeWrap');
  const scrim = document.getElementById('scrim');
  const historyToggle = document.getElementById('historyToggle');
  function openTape(){ tapeWrap.classList.add('open'); scrim.classList.add('show'); }
  function closeTape(){ tapeWrap.classList.remove('open'); scrim.classList.remove('show'); }
  historyToggle.addEventListener('click', openTape);
  scrim.addEventListener('click', closeTape);
  document.getElementById('tapeClose').addEventListener('click', closeTape);

  window.addEventListener('keydown', (e) => {
    if(e.key >= '0' && e.key <= '9'){ inputNumber(e.key); return; }
    if(e.key === '.'){ inputNumber('.'); return; }
    if(e.key === 'Backspace'){ backspace(); return; }
    if(e.key === 'Escape'){ clearEntry(); return; }
    if(e.key === '+'){ chooseOperator('+'); return; }
    if(e.key === '-'){ chooseOperator('−'); return; }
    if(e.key === '*'){ chooseOperator('×'); return; }
    if(e.key === '/'){ e.preventDefault(); chooseOperator('÷'); return; }
    if(e.key === '%'){ percent(); return; }
    if(e.key === 'Enter' || e.key === '='){ compute(true); return; }
  });

  loadHistory();
  renderHistory();
  updateDisplay();
})();
