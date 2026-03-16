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
  el.talentsBtn.addEventListener('click', () => { if (!game.profile) return; openTalents(view.talentType); });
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
    view.talentType = type;
    renderTalentTabs();
    renderTalentTree();
    el.talentsOverlay.classList.add('visible');
  }
  function closeTalents(){ el.talentsOverlay.classList.remove('visible'); }

  function renderTalentTabs(){
    el.talentTabs.innerHTML = '';
    ['tank','archer','healer'].forEach(type => {
      const btn = document.createElement('button');
      btn.className = 'pixel-btn small ' + (view.talentType === type ? 'active' : '');
      btn.textContent = type === 'tank' ? 'Tank' : type === 'archer' ? 'Arqueiro' : 'Healer';
      btn.addEventListener('click', () => { view.talentType = type; renderTalentTabs(); renderTalentTree(); });
      el.talentTabs.appendChild(btn);
    });
  }

  function renderTalentTree(){
    const tree = game.getTalentTree(view.talentType);
    el.treeLabel.textContent = tree.label + ' · ' + tree.nodes.length + ' talentos';
    const svg = el.treeSvg;
    svg.setAttribute('viewBox', `0 0 ${tree.width} ${tree.height}`);
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    const nodeMap = new Map(tree.nodes.map(n => [n.id, n]));
    tree.links.forEach(([a,b]) => {
      const na = nodeMap.get(a), nb = nodeMap.get(b);
      if (!na || !nb) return;
      const line = document.createElementNS('http://www.w3.org/2000/svg','line');
      line.setAttribute('x1', na.x); line.setAttribute('y1', na.y);
      line.setAttribute('x2', nb.x); line.setAttribute('y2', nb.y);
      line.setAttribute('stroke', '#33496d'); line.setAttribute('stroke-width', '8');
      svg.appendChild(line);
    });
    view.treeNodeRects = [];
    tree.nodes.forEach(node => {
      const g = document.createElementNS('http://www.w3.org/2000/svg','g');
      const size = node.type === 'key' ? 52 : 40;
      const shape = document.createElementNS('http://www.w3.org/2000/svg', node.type === 'key' ? 'rect' : 'circle');
      if (node.type === 'key') {
        shape.setAttribute('x', node.x - size/2); shape.setAttribute('y', node.y - size/2);
        shape.setAttribute('width', size); shape.setAttribute('height', size);
        shape.setAttribute('rx', '8');
      } else {
        shape.setAttribute('cx', node.x); shape.setAttribute('cy', node.y); shape.setAttribute('r', size/2);
      }
      shape.setAttribute('fill', node.bought ? node.color : node.available ? '#14243e' : '#0b1220');
      shape.setAttribute('stroke', node.available ? node.color : '#2a3a58');
      shape.setAttribute('stroke-width', node.bought ? '8' : '5');
      g.appendChild(shape);
      const txt1 = document.createElementNS('http://www.w3.org/2000/svg','text');
      txt1.setAttribute('x', node.x); txt1.setAttribute('y', node.y - 8);
      txt1.setAttribute('text-anchor','middle'); txt1.setAttribute('class','svg-title');
      txt1.textContent = node.type === 'key' ? 'KEY' : '+' + Core.formatStat(node.effect, node.value);
      g.appendChild(txt1);
      const txt2 = document.createElementNS('http://www.w3.org/2000/svg','text');
      txt2.setAttribute('x', node.x); txt2.setAttribute('y', node.y + 16);
      txt2.setAttribute('text-anchor','middle'); txt2.setAttribute('class','svg-cost');
      txt2.textContent = node.cost + 'g';
      g.appendChild(txt2);
      g.style.cursor = node.available && !node.bought ? 'pointer' : 'default';
      if (node.available && !node.bought) {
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
  window.addEventListener('resize', fitCanvas);
  requestAnimationFrame(loop);
})();
