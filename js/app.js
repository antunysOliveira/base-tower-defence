(function(){
  'use strict';

  const Core = window.GrowCastleCore;
  const game = new Core.GameCore();

  const el = {
    canvas: document.getElementById('gameCanvas'),
    wrap: document.getElementById('canvasWrap'),
    wave: document.getElementById('waveLabel'),
    gold: document.getElementById('goldLabel'),
    mobs: document.getElementById('mobLabel'),
    profile: document.getElementById('profileLabel'),
    pauseBtn: document.getElementById('pauseBtn'),
    talentsBtn: document.getElementById('talentsBtn'),
    loginOverlay: document.getElementById('loginOverlay'),
    loginInput: document.getElementById('loginInput'),
    loginBtn: document.getElementById('loginBtn'),
    loginMsg: document.getElementById('loginMsg'),
    towerOverlay: document.getElementById('towerOverlay'),
    towerTitle: document.getElementById('towerTitle'),
    towerLeft: document.getElementById('towerStats'),
    towerRight: document.getElementById('towerUpgrades'),
    towerClose: document.getElementById('towerCloseBtn'),
    talentsOverlay: document.getElementById('talentOverlay'),
    talentsClose: document.getElementById('talentCloseBtn'),
    talentTabs: document.getElementById('talentTabs'),
    treeWrap: document.querySelector('.tree-wrap'),
    treeSvg: document.getElementById('treeSvg'),
    treeLabel: document.getElementById('treeLabel')
  };

  const ctx = el.canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  const view = {
    w: 1600,
    h: 900,
    towerRects: [],
    towerModalType: null,
    talentType: 'tank',
    treeNodeRects: [],
    hoverNode: null,
    mouse: { x: 0, y: 0 },
    treeBaseSize: { w: 2000, h: 1200 }
  };

  let last = performance.now();

  function fitCanvas(){
    const top = document.querySelector('.topbar').offsetHeight;
    const h = window.innerHeight - top;
    el.wrap.style.height = h + 'px';
  }

  function ui(){
    const s = game.getState();
    el.wave.textContent = 'Wave ' + s.wave;
    el.gold.textContent = 'Gold ' + s.gold;
    el.mobs.textContent = 'Mobs ' + s.mobsAlive + '/' + (s.mobsAlive + s.mobsRemaining);
    el.profile.textContent = 'Perfil ' + (s.profile || '-');
    el.pauseBtn.textContent = s.paused ? 'Retomar' : 'Pause';
  }

  function openLogin(){ el.loginOverlay.classList.add('visible'); }
  function closeLogin(){ el.loginOverlay.classList.remove('visible'); }

  function doLogin(){
    const name = el.loginInput.value.trim();
    if (!name) { el.loginMsg.textContent = 'Digite um perfil.'; return; }
    game.newOrLoad(name);
    closeLogin();
    ui();
  }

  el.loginBtn.addEventListener('click', doLogin);
  el.loginInput.addEventListener('keydown', e => { if (e.key === 'Enter') doLogin(); });
  el.pauseBtn.addEventListener('click', () => { game.togglePause(); ui(); });
  el.talentsBtn.addEventListener('click', () => { if (!game.profile) return; openTalents('tank'); });
  el.towerClose.addEventListener('click', closeTowerModal);
  el.talentsClose.addEventListener('click', closeTalents);
  el.towerOverlay.addEventListener('click', e => { if (e.target === el.towerOverlay) closeTowerModal(); });
  el.talentsOverlay.addEventListener('click', e => { if (e.target === el.talentsOverlay) closeTalents(); });

  function openTowerModal(type){
    view.towerModalType = type;
    const tower = game.getTower(type);
    const titles = { tank: 'Tank', archer: 'Arqueiro', healer: 'Healer' };
    el.towerTitle.textContent = 'Torre ' + titles[type];
    el.towerLeft.innerHTML = '';
    game.getDisplayStats(type).forEach(stat => {
      const card = document.createElement('div');
      card.className = 'pixel-card stat-card';
      card.innerHTML = `<div class="stat-name">${stat.label}</div><div class="stat-value">${stat.value}</div>`;
      el.towerLeft.appendChild(card);
    });
    el.towerRight.innerHTML = '';
    game.getUpgradeCards(type).forEach(cardData => {
      const card = document.createElement('div');
      card.className = 'pixel-card buy-card';
      card.innerHTML = `<div><div class="stat-name">${cardData.label}</div><div class="stat-sub">${cardData.preview} · ${cardData.cost} gold</div></div>`;
      const btn = document.createElement('button');
      btn.className = 'pixel-btn buy';
      btn.textContent = 'Comprar';
      btn.disabled = !cardData.affordable;
      btn.addEventListener('click', () => {
        if (game.buyUpgrade(type, cardData.key)) {
          ui();
          openTowerModal(type);
        }
      });
      card.appendChild(btn);
      el.towerRight.appendChild(card);
    });
    el.towerOverlay.classList.add('visible');
  }

  function closeTowerModal(){
    view.towerModalType = null;
    el.towerOverlay.classList.remove('visible');
  }

  function openTalents(type){
    view.talentType = type || 'tank';
    el.talentsOverlay.classList.add('visible');
    renderTalentTabs();
    renderTalentTree();
  }
  function closeTalents(){ el.talentsOverlay.classList.remove('visible'); }

  function renderTalentTabs(){
    el.talentTabs.innerHTML = '';
    ['tank','archer','healer'].forEach(type => {
      const btn = document.createElement('button');
      btn.className = 'pixel-btn small talent-tab talent-tab--' + type + ' ' + (view.talentType === type ? 'active' : '');
      btn.textContent = type === 'tank' ? 'Tank' : type === 'archer' ? 'Arqueiro' : 'Healer';
      btn.addEventListener('click', () => { view.talentType = type; renderTalentTabs(); renderTalentTree(); });
      el.talentTabs.appendChild(btn);
    });
  }

  function talentGlyph(node){
    if (node.type === 'key') return 'KEY';
    return node.icon || 'ATK';
  }

  function renderTalentTree(){
    const tree = game.getTalentTree(view.talentType);
    el.treeLabel.textContent = tree.label + ' · ' + tree.spentPoints + '/' + tree.maxPoints + ' pontos';
    const svg = el.treeSvg;
    view.treeBaseSize = { w: tree.width, h: tree.height };
    svg.setAttribute('viewBox', `0 0 ${tree.width} ${tree.height}`);
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    const nodeMap = new Map(tree.nodes.map(n => [n.id, n]));
    const wrapW = Math.max(1, el.treeWrap.clientWidth - 8);
    const widthScale = Math.min(1, wrapW / tree.width);
    const nodeScale = 0.72 + (widthScale * 0.28);
    const lineWidthBack = Math.max(3, Math.round(11 * nodeScale));
    const lineWidthMain = Math.max(2, Math.round(6 * nodeScale));
    const frameStroke = Math.max(2, Math.round(4 * nodeScale));
    const glyphSize = Math.max(9, Math.round(13 * nodeScale));
    const costSize = Math.max(9, Math.round(11 * nodeScale));
    const svgHeight = Math.round(tree.height * widthScale);
    svg.style.height = svgHeight + 'px';
    svg.style.maxHeight = 'none';
    svg.style.minHeight = svgHeight + 'px';
    el.treeWrap.scrollLeft = 0;

    const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
    const bgGrad = document.createElementNS('http://www.w3.org/2000/svg', 'linearGradient');
    bgGrad.setAttribute('id', 'treeBgGrad');
    bgGrad.setAttribute('x1', '0%');
    bgGrad.setAttribute('y1', '0%');
    bgGrad.setAttribute('x2', '0%');
    bgGrad.setAttribute('y2', '100%');
    const bgStop1 = document.createElementNS('http://www.w3.org/2000/svg', 'stop');
    bgStop1.setAttribute('offset', '0%');
    bgStop1.setAttribute('stop-color', '#12335f');
    const bgStop2 = document.createElementNS('http://www.w3.org/2000/svg', 'stop');
    bgStop2.setAttribute('offset', '100%');
    bgStop2.setAttribute('stop-color', '#091d3a');
    bgGrad.appendChild(bgStop1);
    bgGrad.appendChild(bgStop2);
    defs.appendChild(bgGrad);
    svg.appendChild(defs);

    const board = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    board.setAttribute('x', '20');
    board.setAttribute('y', '20');
    board.setAttribute('width', String(tree.width - 40));
    board.setAttribute('height', String(tree.height - 40));
    board.setAttribute('rx', '24');
    board.setAttribute('fill', 'url(#treeBgGrad)');
    board.setAttribute('stroke', '#9f8340');
    board.setAttribute('stroke-width', '6');
    svg.appendChild(board);

    const boardInner = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    boardInner.setAttribute('x', '36');
    boardInner.setAttribute('y', '36');
    boardInner.setAttribute('width', String(tree.width - 72));
    boardInner.setAttribute('height', String(tree.height - 72));
    boardInner.setAttribute('rx', '18');
    boardInner.setAttribute('fill', 'none');
    boardInner.setAttribute('stroke', '#2a4e84');
    boardInner.setAttribute('stroke-width', '3');
    svg.appendChild(boardInner);

    tree.links.forEach(([a,b]) => {
      const na = nodeMap.get(a), nb = nodeMap.get(b);
      if (!na || !nb) return;
      const midY = Math.round((na.y + nb.y) / 2);
      const pathD = `M ${na.x} ${na.y} V ${midY} H ${nb.x} V ${nb.y}`;
      const back = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      back.setAttribute('d', pathD);
      back.setAttribute('fill', 'none');
      back.setAttribute('stroke', '#4a3a1c');
      back.setAttribute('stroke-width', String(lineWidthBack));
      back.setAttribute('stroke-linecap', 'round');
      back.setAttribute('stroke-linejoin', 'round');
      svg.appendChild(back);
      const front = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      front.setAttribute('d', pathD);
      front.setAttribute('fill', 'none');
      front.setAttribute('stroke', '#cfb06a');
      front.setAttribute('stroke-width', String(lineWidthMain));
      front.setAttribute('stroke-linecap', 'round');
      front.setAttribute('stroke-linejoin', 'round');
      svg.appendChild(front);
    });

    view.treeNodeRects = [];
    tree.nodes.forEach(node => {
      const g = document.createElementNS('http://www.w3.org/2000/svg','g');
      const w = Math.round((node.type === 'key' ? 72 : 58) * nodeScale);
      const h = Math.round((node.type === 'key' ? 62 : 52) * nodeScale);
      const x = Math.round(node.x - w / 2);
      const y = Math.round(node.y - h / 2);
      const outer = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      outer.setAttribute('x', String(x));
      outer.setAttribute('y', String(y));
      outer.setAttribute('width', String(w));
      outer.setAttribute('height', String(h));
      outer.setAttribute('rx', '7');
      outer.setAttribute('fill', node.currentLevel > 0 ? '#4b3a1b' : '#1a2235');
      outer.setAttribute('stroke', node.currentLevel > 0 ? '#f0cd7a' : node.available ? '#8db7ff' : '#3a4b6a');
      outer.setAttribute('stroke-width', String(frameStroke));
      g.appendChild(outer);

      const inner = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      inner.setAttribute('x', String(x + 4));
      inner.setAttribute('y', String(y + 4));
      inner.setAttribute('width', String(Math.max(8, w - 8)));
      inner.setAttribute('height', String(Math.max(8, h - 8)));
      inner.setAttribute('rx', '5');
      inner.setAttribute('fill', node.currentLevel > 0 ? '#5d4520' : node.available ? '#17365f' : '#101a2b');
      inner.setAttribute('stroke', node.currentLevel > 0 ? '#f4d890' : '#274f87');
      inner.setAttribute('stroke-width', '2');
      g.appendChild(inner);

      const glyph = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      glyph.setAttribute('x', String(node.x));
      glyph.setAttribute('y', String(node.y + 4));
      glyph.setAttribute('text-anchor', 'middle');
      glyph.setAttribute('class', 'svg-glyph');
      glyph.setAttribute('font-size', String(glyphSize));
      glyph.textContent = talentGlyph(node);
      g.appendChild(glyph);

      const costW = Math.round(50 * nodeScale);
      const costH = Math.round(20 * nodeScale);
      const costBox = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      costBox.setAttribute('x', String(Math.round(node.x - costW / 2)));
      costBox.setAttribute('y', String(Math.round(y + h + 5)));
      costBox.setAttribute('width', String(costW));
      costBox.setAttribute('height', String(costH));
      costBox.setAttribute('rx', '4');
      costBox.setAttribute('fill', '#0f1630');
      costBox.setAttribute('stroke', '#6b87c7');
      costBox.setAttribute('stroke-width', '2');
      g.appendChild(costBox);

      const costTxt = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      costTxt.setAttribute('x', String(node.x));
      costTxt.setAttribute('y', String(Math.round(y + h + 5 + (costH * 0.7))));
      costTxt.setAttribute('text-anchor', 'middle');
      costTxt.setAttribute('class', 'svg-cost');
      costTxt.setAttribute('font-size', String(costSize));
      costTxt.textContent = node.currentLevel + '/' + node.maxPoints;
      g.appendChild(costTxt);

      g.style.cursor = node.available ? 'pointer' : 'default';
      if (node.available) {
        g.addEventListener('click', () => {
          if (game.buyTalent(view.talentType, node.id)) {
            ui();
            renderTalentTree();
            if (view.towerModalType) openTowerModal(view.towerModalType);
          }
        });
      }
      svg.appendChild(g);
    });
  }

  function eventToCanvas(e){
    const rect = el.canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (view.w / rect.width);
    const y = (e.clientY - rect.top) * (view.h / rect.height);
    return { x, y };
  }

  el.canvas.addEventListener('click', e => {
    if (!game.profile) return;
    const p = eventToCanvas(e);
    const hit = view.towerRects.find(r => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h);
    if (hit) openTowerModal(hit.type);
  });

  function loop(now){
    const dt = Math.min(0.033, (now - last) / 1000);
    last = now;
    game.step(dt);
    ui();
    render();
    requestAnimationFrame(loop);
  }

  function render(){
    ctx.clearRect(0,0,view.w,view.h);
    drawBackground();
    drawRoad();
    drawTowers();
    drawEnemies();
    drawProjectiles();
    drawFloating();
    drawPauseFeedback();
  }

  function drawPauseFeedback(){
    const s = game.getState();
    if (!s.paused) return;
    ctx.save();
    ctx.fillStyle = 'rgba(5, 12, 22, 0.55)';
    ctx.fillRect(0, 0, view.w, view.h);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f4d47e';
    ctx.font = 'bold 76px monospace';
    ctx.fillText('PAUSADO', view.w / 2, view.h / 2 - 20);
    ctx.fillStyle = '#d7e8ff';
    ctx.font = 'bold 24px monospace';
    ctx.fillText('Clique em Retomar para continuar', view.w / 2, view.h / 2 + 42);
    ctx.restore();
  }

  function drawBackground(){
    ctx.fillStyle = '#7cb0df'; ctx.fillRect(0,0,view.w,view.h);
    pixelCloud(250,120,1.5); pixelCloud(860,82,1.2); pixelCloud(1210,165,1.3);
    drawSun(1340,115,50);
    ctx.fillStyle = '#79a65c'; ctx.fillRect(0,460,view.w,140);
    ctx.fillStyle = '#6a9550'; ctx.fillRect(0,510,view.w,90);
    for (let i=0;i<view.w;i+=32){
      ctx.fillStyle = i%64===0 ? '#8cb967' : '#7aa95d';
      ctx.fillRect(i, 455 + ((i/32)%2?4:0), 32, 12);
    }
  }

  function drawSun(x,y,r){
    ctx.fillStyle = '#f0d264';
    pixelCircle(x,y,r);
  }
  function pixelCloud(x,y,s){
    const p = 12 * s;
    ctx.fillStyle = '#d5dfeb';
    [[0,0],[p,0],[2*p,0],[p,p]].forEach(([dx,dy]) => ctx.fillRect(x+dx, y+dy, p, p));
  }
  function pixelCircle(x,y,r){
    for (let i=-r;i<r;i+=6){
      for (let j=-r;j<r;j+=6){
        if (i*i+j*j < r*r) ctx.fillRect(x+i, y+j, 6, 6);
      }
    }
  }

  function drawRoad(){
    ctx.fillStyle = '#5e8a44'; ctx.fillRect(0,600,view.w,300);
    ctx.fillStyle = '#9e8258'; ctx.fillRect(0,610,view.w,130);
    ctx.fillStyle = '#8c7149';
    for(let i=0;i<view.w;i+=46){ ctx.fillRect(i, 672 + (i%92?0:2), 26, 6); }
    ctx.fillStyle = '#6d5638';
    for(let i=0;i<view.w;i+=18){ ctx.fillRect(i, 610, 18, 4); }
  }

  function drawTowers(){
    view.towerRects = [];
    const towers = game.getState().towers;
    towers.forEach(t => {
      const x = t.x, y = t.y;
      ctx.fillStyle = '#31414d'; ctx.fillRect(x-20, y+28, 40, 8);
      if (t.type === 'tank') drawTank(x,y,t.alive);
      if (t.type === 'archer') drawArcher(x,y,t.alive);
      if (t.type === 'healer') drawHealer(x,y,t.alive);
      drawHpBar(x-26, y-56, 52, 6, t.hp / t.maxHp, '#6cff7f');
      ctx.fillStyle = '#ffffff'; ctx.font = '14px monospace'; ctx.textAlign='center';
      ctx.fillText(t.label, x, y+58);
      view.towerRects.push({ type: t.type, x: x-30, y: y-70, w: 60, h: 125 });
    });
  }

  function drawTank(x,y,alive){
    const c1 = alive ? '#6988ff' : '#55607c';
    const c2 = alive ? '#d8e8ff' : '#8e97a7';
    block(x-18,y-18,36,44,c1); block(x-10,y-10,20,38,c2); block(x+12,y-6,14,28,'#4e5f8e');
    block(x-22,y+26,12,10,'#3b465e'); block(x+10,y+26,12,10,'#3b465e');
  }
  function drawArcher(x,y,alive){
    const c1 = alive ? '#76d173' : '#697a69';
    const c2 = alive ? '#eaf3ef' : '#9aa39d';
    block(x-16,y-16,32,42,c1); block(x-8,y-8,16,34,c2); block(x+18,y-10,6,40,'#6d4f2c');
    block(x+22,y-12,6,8,'#6d4f2c'); block(x+22,y+16,6,8,'#6d4f2c');
    block(x-18,y+26,12,10,'#3b465e'); block(x+6,y+26,12,10,'#3b465e');
  }
  function drawHealer(x,y,alive){
    const c1 = alive ? '#7a8cff' : '#65708d';
    const c2 = alive ? '#e4e8ff' : '#9da4b8';
    block(x-16,y-16,32,42,c1); block(x-8,y-8,16,34,c2); block(x-4,y+2,8,8,'#6bc8ff'); block(x-12,y+6,24,4,'#6bc8ff');
    block(x-18,y+26,12,10,'#3b465e'); block(x+6,y+26,12,10,'#3b465e');
  }

  function drawEnemies(){
    game.getState().enemies.forEach(e => {
      if (e.kind === 'ground') drawGroundMob(e);
      else if (e.kind === 'air') drawAirMob(e);
      else drawBoss(e);
      drawHpBar(e.x-24, e.y-56, 48, 5, e.hp/e.maxHp, '#ff7a7a');
    });
  }

  function drawGroundMob(e){
    block(e.x-18,e.y-18,36,34,'#8e5036'); block(e.x-10,e.y-8,20,18,'#d8a46c');
    block(e.x-18,e.y+16,8,12,'#58351e'); block(e.x+10,e.y+16,8,12,'#58351e');
    block(e.x-14,e.y-24,8,8,'#6f3b28'); block(e.x+6,e.y-24,8,8,'#6f3b28');
    block(e.x-6,e.y-2,4,4,'#20140f'); block(e.x+2,e.y-2,4,4,'#20140f');
  }
  function drawAirMob(e){
    block(e.x-20,e.y-10,40,18,'#5e7cff'); block(e.x-8,e.y-18,16,10,'#cfdcff');
    block(e.x-32,e.y-2,12,6,'#a9bfff'); block(e.x+20,e.y-2,12,6,'#a9bfff');
    block(e.x-10,e.y+8,4,10,'#36458e'); block(e.x+6,e.y+8,4,10,'#36458e');
  }
  function drawBoss(e){
    block(e.x-30,e.y-28,60,54,'#6f2b23'); block(e.x-18,e.y-14,36,24,'#df9b62');
    block(e.x-32,e.y+24,12,16,'#3d1e1a'); block(e.x+20,e.y+24,12,16,'#3d1e1a');
    block(e.x-24,e.y-38,12,10,'#49211b'); block(e.x+12,e.y-38,12,10,'#49211b');
    block(e.x-10,e.y-6,4,4,'#000'); block(e.x+6,e.y-6,4,4,'#000');
  }

  function drawProjectiles(){
    game.getState().projectiles.forEach(p => {
      block(p.x-3,p.y-3,6,6,p.color);
      if (p.from === 'archer') block(p.x-9,p.y-1,6,2,'#7b4f2a');
    });
  }

  function drawFloating(){
    game.getState().floating.forEach(f => {
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
      ctx.fillStyle = f.color;
      ctx.textAlign = 'center';
      ctx.font = (f.crit ? 'bold 24px monospace' : 'bold 18px monospace');
      ctx.fillText(f.text, f.x, f.y);
      ctx.restore();
    });
  }

  function drawHpBar(x,y,w,h,pct,color){
    block(x,y,w,h,'#1d2433');
    block(x+1,y+1,Math.max(0,(w-2)*pct),h-2,color);
  }
  function block(x,y,w,h,c){ ctx.fillStyle=c; ctx.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h)); }

  openLogin();
  fitCanvas();
  ui();
  window.addEventListener('resize', () => {
    fitCanvas();
    if (el.talentsOverlay.classList.contains('visible')) renderTalentTree();
  });
  requestAnimationFrame(loop);
})();
