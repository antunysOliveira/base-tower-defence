(function(root, factory){
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.GrowCastleCore = factory();
})(typeof self !== 'undefined' ? self : this, function(){
  'use strict';

  const SAVE_PREFIX = 'growcastle_td_v6_';
  const ATTR_CAPS = {
    atkSpeed: 5,
    range: 2000,
    critChance: 0.5,
    critDamage: 2,
    armorPen: 0.5,
    healCritChance: 0.5,
    healCritPower: 2,
  };

  const TOWER_ORDER = ['tank', 'archer', 'healer'];

  const BASE_TOWERS = {
    tank: {
      type: 'tank', label: 'Tank',
      x: 170, y: 520,
      maxHp: 460, hp: 460,
      damage: 30, atkSpeed: 1.0, range: 96,
      armor: 14, armorPen: 0,
      critChance: 0, critDamage: 1,
      regen: 5,
      size: 28,
      targetsAir: false,
    },
    archer: {
      type: 'archer', label: 'Arqueiro',
      x: 285, y: 522,
      maxHp: 210, hp: 210,
      damage: 36, atkSpeed: 1.05, range: 430,
      armor: 3, armorPen: 0,
      critChance: 0, critDamage: 1,
      regen: 2,
      size: 26,
      targetsAir: true,
    },
    healer: {
      type: 'healer', label: 'Healer',
      x: 400, y: 524,
      maxHp: 220, hp: 220,
      heal: 40,
      healCritChance: 0,
      healCritPower: 1,
      healRate: 1.35,
      healRange: 560,
      armor: 3,
      size: 26,
      regen: 2,
    }
  };

  const UPGRADE_DEFS = {
    tank: [
      { key: 'damage', label: 'Dano', step: 5, baseCost: 34, mult: 1.18 },
      { key: 'maxHp', label: 'HP', step: 48, baseCost: 38, mult: 1.18 },
      { key: 'armor', label: 'Armadura', step: 2, baseCost: 62, mult: 1.24 },
      { key: 'regen', label: 'Regeneração', step: 1.2, baseCost: 68, mult: 1.24 },
    ],
    archer: [
      { key: 'damage', label: 'Dano', step: 5, baseCost: 36, mult: 1.2 },
      { key: 'atkSpeed', label: 'Velocidade de Ataque', step: 0.12, baseCost: 90, mult: 1.34 },
      { key: 'range', label: 'Alcance', step: 55, baseCost: 60, mult: 1.24 },
      { key: 'armorPen', label: 'Penetração', step: 0.03, baseCost: 96, mult: 1.36 },
      { key: 'critChance', label: 'Chance Crítica', step: 0.025, baseCost: 102, mult: 1.38 },
      { key: 'critDamage', label: 'Dano Crítico', step: 0.06, baseCost: 118, mult: 1.42 },
    ],
    healer: [
      { key: 'heal', label: 'Cura', step: 5, baseCost: 40, mult: 1.22 },
      { key: 'healCritChance', label: 'Chance de Cura Crítica', step: 0.025, baseCost: 106, mult: 1.38 },
      { key: 'healCritPower', label: 'Poder da Cura Crítica', step: 0.06, baseCost: 120, mult: 1.42 },
    ]
  };

  const DISPLAY_STATS = {
    tank: ['damage','maxHp','armor','regen'],
    archer: ['damage','atkSpeed','range','armorPen','critChance','critDamage'],
    healer: ['heal','healCritChance','healCritPower'],
  };

  const STAT_LABELS = {
    damage: 'Dano',
    maxHp: 'HP',
    armor: 'Armadura',
    regen: 'Regeneração',
    atkSpeed: 'Velocidade de Ataque',
    range: 'Alcance',
    armorPen: 'Penetração',
    critChance: 'Chance Crítica',
    critDamage: 'Dano Crítico',
    heal: 'Cura',
    healCritChance: 'Chance de Cura Crítica',
    healCritPower: 'Poder da Cura Crítica'
  };

  function clamp(v, min, max){ return Math.max(min, Math.min(max, v)); }
  function round(v){ return Math.round(v * 100) / 100; }
  function deepClone(obj){ return JSON.parse(JSON.stringify(obj)); }

  function formatStat(key, value){
    if (key === 'critChance' || key === 'armorPen' || key === 'healCritChance') return Math.round(value * 100) + '%';
    if (key === 'critDamage' || key === 'healCritPower') return round(value) + 'x';
    return String(Math.round(value * 100) / 100).replace('.00','');
  }
  function formatStatWithCap(key, value){
    const caps = {
      atkSpeed: ATTR_CAPS.atkSpeed,
      range: ATTR_CAPS.range,
      armorPen: ATTR_CAPS.armorPen,
      critChance: ATTR_CAPS.critChance,
      critDamage: ATTR_CAPS.critDamage,
      healCritChance: ATTR_CAPS.healCritChance,
      healCritPower: ATTR_CAPS.healCritPower,
    };
    if (!(key in caps)) return formatStat(key, value);
    return formatStat(key, value) + ' / ' + formatStat(key, caps[key]);
  }

  function freshSave(profile){
    return {
      profile,
      gold: 0,
      wave: 1,
      upgrades: { tank: {}, archer: {}, healer: {} },
      talentLevels: { tank: {}, archer: {}, healer: {} },
      purchasedTalents: { tank: [], archer: [], healer: [] },
      chosenBranch: { tank: null, archer: null, healer: null },
    };
  }

  function saveKey(profile){ return SAVE_PREFIX + String(profile || '').trim().toLowerCase(); }

  function normalizeSaveData(data){
    const safe = data || freshSave('');
    safe.upgrades = safe.upgrades || { tank: {}, archer: {}, healer: {} };
    safe.talentLevels = safe.talentLevels || { tank: {}, archer: {}, healer: {} };
    safe.purchasedTalents = safe.purchasedTalents || { tank: [], archer: [], healer: [] };
    safe.chosenBranch = safe.chosenBranch || { tank: null, archer: null, healer: null };
    TOWER_ORDER.forEach(type => {
      const tree = TALENT_TREES[type];
      const validIds = new Set((tree && tree.nodes || []).map(node => node.id));
      safe.upgrades[type] = safe.upgrades[type] || {};
      safe.talentLevels[type] = safe.talentLevels[type] || {};
      safe.purchasedTalents[type] = safe.purchasedTalents[type] || [];
      (safe.purchasedTalents[type] || []).forEach(id => {
        if (validIds.has(id) && safe.talentLevels[type][id] == null) safe.talentLevels[type][id] = 1;
      });
      Object.keys(safe.talentLevels[type]).forEach(id => {
        if (!validIds.has(id)) delete safe.talentLevels[type][id];
      });
    });
    return safe;
  }

  const TALENT_LAYOUT_TEMPLATE = [
    { id: 'root', tier: 0, lane: 0, parents: [], requiredPoints: 0, maxPoints: 1, key: true },
    { id: 'l1_a', tier: 1, lane: -4.4, parents: ['root'], requiredPoints: 1, maxPoints: 2 },
    { id: 'l1_b', tier: 1, lane: -1.5, parents: ['root'], requiredPoints: 1, maxPoints: 3 },
    { id: 'l1_c', tier: 1, lane: 1.5, parents: ['root'], requiredPoints: 1, maxPoints: 2, key: true },
    { id: 'l1_d', tier: 1, lane: 4.4, parents: ['root'], requiredPoints: 1, maxPoints: 1 },
    { id: 'l2_a1', tier: 2, lane: -4.4, parents: ['l1_a'], requiredPoints: 2, maxPoints: 2 },
    { id: 'l2_b1', tier: 2, lane: -2.3, parents: ['l1_b'], requiredPoints: 2, maxPoints: 5 },
    { id: 'l2_b2', tier: 2, lane: -0.7, parents: ['l1_b'], requiredPoints: 2, maxPoints: 5 },
    { id: 'l2_c1', tier: 2, lane: 1.5, parents: ['l1_c'], requiredPoints: 2, maxPoints: 5 },
    { id: 'l2_d1', tier: 2, lane: 3.2, parents: ['l1_d'], requiredPoints: 2, maxPoints: 5 },
    { id: 'l2_d2', tier: 2, lane: 4.8, parents: ['l1_d'], requiredPoints: 2, maxPoints: 1 },
    { id: 'l3_a1', tier: 3, lane: -5.0, parents: ['l2_a1'], requiredPoints: 4, maxPoints: 2 },
    { id: 'l3_a2', tier: 3, lane: -3.9, parents: ['l2_a1'], requiredPoints: 4, maxPoints: 2 },
    { id: 'l3_b1', tier: 3, lane: -2.3, parents: ['l2_b1'], requiredPoints: 4, maxPoints: 5 },
    { id: 'l3_b2', tier: 3, lane: -1.0, parents: ['l2_b2'], requiredPoints: 4, maxPoints: 5 },
    { id: 'l3_c1', tier: 3, lane: 0.5, parents: ['l2_c1'], requiredPoints: 4, maxPoints: 5 },
    { id: 'l3_c2', tier: 3, lane: 1.9, parents: ['l2_c1'], requiredPoints: 4, maxPoints: 5 },
    { id: 'l3_d1', tier: 3, lane: 3.2, parents: ['l2_d1'], requiredPoints: 4, maxPoints: 5 },
    { id: 'l3_d2', tier: 3, lane: 4.8, parents: ['l2_d2'], requiredPoints: 4, maxPoints: 2 },
    { id: 'l4_a1', tier: 4, lane: -5.0, parents: ['l3_a1'], requiredPoints: 7, maxPoints: 5 },
    { id: 'l4_a2', tier: 4, lane: -3.9, parents: ['l3_a2'], requiredPoints: 7, maxPoints: 5 },
    { id: 'l4_b1', tier: 4, lane: -2.3, parents: ['l3_b1'], requiredPoints: 7, maxPoints: 5 },
    { id: 'l4_b2', tier: 4, lane: -1.0, parents: ['l3_b2'], requiredPoints: 7, maxPoints: 3 },
    { id: 'l4_c1', tier: 4, lane: 0.5, parents: ['l3_c1'], requiredPoints: 7, maxPoints: 5 },
    { id: 'l4_c2', tier: 4, lane: 1.9, parents: ['l3_c2'], requiredPoints: 7, maxPoints: 3 },
    { id: 'l4_d1', tier: 4, lane: 3.2, parents: ['l3_d1'], requiredPoints: 7, maxPoints: 5 },
    { id: 'l4_d2', tier: 4, lane: 4.8, parents: ['l3_d2'], requiredPoints: 7, maxPoints: 2 },
    { id: 'l5_a1', tier: 5, lane: -5.0, parents: ['l4_a1'], requiredPoints: 10, maxPoints: 5 },
    { id: 'l5_a2', tier: 5, lane: -3.9, parents: ['l4_a2'], requiredPoints: 10, maxPoints: 5 },
    { id: 'l5_b2', tier: 5, lane: -1.0, parents: ['l4_b2'], requiredPoints: 10, maxPoints: 5 },
    { id: 'l5_c1', tier: 5, lane: 0.5, parents: ['l4_c1'], requiredPoints: 10, maxPoints: 5 },
    { id: 'l5_c2', tier: 5, lane: 1.9, parents: ['l4_c2'], requiredPoints: 10, maxPoints: 3 },
    { id: 'l5_d2', tier: 5, lane: 4.8, parents: ['l4_d2'], requiredPoints: 10, maxPoints: 5 },
  ];

  const TALENT_SKILL_POOLS = {
    tank: [
      { skill: 'damage', bonus: 4, costBase: 90, costScale: 1.24, icon: 'DMG' },
      { skill: 'maxHp', bonus: 28, costBase: 84, costScale: 1.22, icon: 'HP' },
      { skill: 'armor', bonus: 1, costBase: 102, costScale: 1.26, icon: 'ARM' },
      { skill: 'regen', bonus: 0.45, costBase: 88, costScale: 1.24, icon: 'REG' },
      { skill: 'thorns', bonus: 3, costBase: 110, costScale: 1.27, icon: 'THN' },
      { skill: 'slowPower', bonus: 0.015, costBase: 118, costScale: 1.28, icon: 'SLW' },
      { skill: 'critDamage', bonus: 0.03, costBase: 96, costScale: 1.25, icon: 'CD' },
      { skill: 'armorPen', bonus: 0.012, costBase: 106, costScale: 1.27, icon: 'PEN' },
    ],
    archer: [
      { skill: 'damage', bonus: 4, costBase: 92, costScale: 1.24, icon: 'DMG' },
      { skill: 'atkSpeed', bonus: 0.05, costBase: 105, costScale: 1.28, icon: 'AS' },
      { skill: 'range', bonus: 28, costBase: 90, costScale: 1.24, icon: 'RNG' },
      { skill: 'armorPen', bonus: 0.014, costBase: 102, costScale: 1.26, icon: 'PEN' },
      { skill: 'critChance', bonus: 0.012, costBase: 110, costScale: 1.28, icon: 'CRT' },
      { skill: 'critDamage', bonus: 0.03, costBase: 108, costScale: 1.28, icon: 'CD' },
      { skill: 'doubleShot', bonus: 0.018, costBase: 122, costScale: 1.3, icon: 'DBL' },
      { skill: 'pierce', bonus: 0.02, costBase: 120, costScale: 1.3, icon: 'PRC' },
    ],
    healer: [
      { skill: 'heal', bonus: 4, costBase: 90, costScale: 1.24, icon: 'HEAL' },
      { skill: 'healCritChance', bonus: 0.012, costBase: 110, costScale: 1.28, icon: 'HCC' },
      { skill: 'healCritPower', bonus: 0.03, costBase: 108, costScale: 1.28, icon: 'HCP' },
      { skill: 'healRate', bonus: 0.05, costBase: 118, costScale: 1.29, icon: 'RATE' },
      { skill: 'healSplash', bonus: 0.02, costBase: 122, costScale: 1.3, icon: 'SPL' },
      { skill: 'purity', bonus: 0.015, costBase: 118, costScale: 1.29, icon: 'PUR' },
      { skill: 'ward', bonus: 0.02, costBase: 122, costScale: 1.3, icon: 'WRD' },
      { skill: 'healEcho', bonus: 0.016, costBase: 124, costScale: 1.3, icon: 'ECH' },
    ]
  };

  function buildTalentTree(towerType, label){
    const layout = TALENT_LAYOUT_TEMPLATE;
    const pool = TALENT_SKILL_POOLS[towerType];
    const lanes = layout.map(n => n.lane);
    const tiers = layout.map(n => n.tier);
    const minLane = Math.min.apply(null, lanes);
    const maxLane = Math.max.apply(null, lanes);
    const maxTier = Math.max.apply(null, tiers);
    const width = 2000;
    const height = 1280;
    const xPad = 180;
    const yPad = 120;
    const laneSpan = Math.max(1, maxLane - minLane);
    const tierSpan = Math.max(1, maxTier);
    const links = [];
    const nodes = layout.map((tpl, idx) => {
      const skillDef = pool[idx % pool.length];
      const nodeId = towerType + '_' + tpl.id;
      const xNorm = (tpl.lane - minLane) / laneSpan;
      const yNorm = tpl.tier / tierSpan;
      const x = Math.round(xPad + xNorm * (width - xPad * 2));
      const y = Math.round(yPad + yNorm * (height - yPad * 2));
      const parents = tpl.parents.map(pid => towerType + '_' + pid);
      parents.forEach(parentId => links.push([parentId, nodeId]));
      return {
        id: nodeId,
        towerType: towerType,
        tier: tpl.tier,
        lane: tpl.lane,
        x: x,
        y: y,
        type: tpl.key ? 'key' : 'node',
        skill: skillDef.skill,
        effect: skillDef.skill,
        value: skillDef.bonus,
        icon: skillDef.icon,
        requiredPoints: tpl.requiredPoints || 0,
        maxPoints: tpl.maxPoints || 5,
        parents: parents,
        costBase: skillDef.costBase,
        costScale: skillDef.costScale,
      };
    });
    const totalMaxPoints = nodes.reduce((acc, node) => acc + node.maxPoints, 0);
    return { towerType, label, nodes, links, width, height, totalMaxPoints };
  }

  const TALENT_TREES = {
    tank: buildTalentTree('tank','Tank'),
    archer: buildTalentTree('archer','Arqueiro'),
    healer: buildTalentTree('healer','Healer')
  };

  function GameCore(){
    this.profile = null;
    this.save = null;
    this.gold = 0;
    this.wave = 1;
    this.waveActive = false;
    this.waveTransition = 0;
    this.enemies = [];
    this.projectiles = [];
    this.floating = [];
    this.towers = [];
    this.totalToSpawn = 7;
    this.toSpawn = 0;
    this.spawnTimer = 0;
    this.enemyId = 1;
    this.paused = false;
  }

  GameCore.prototype.newOrLoad = function(profile){
    const key = saveKey(profile);
    let data = null;
    try { data = JSON.parse(localStorage.getItem(key)); } catch (e) { data = null; }
    if (!data) {
      data = freshSave(profile);
      localStorage.setItem(key, JSON.stringify(data));
    }
    data = normalizeSaveData(data);
    data.profile = profile;
    this.profile = data.profile;
    this.save = data;
    this.gold = data.gold || 0;
    this.wave = data.wave || 1;
    this.enemies = [];
    this.projectiles = [];
    this.floating = [];
    this.waveActive = false;
    this.waveTransition = 0;
    this._buildTowers();
    this.startWave();
    return this.getState();
  };

  GameCore.prototype.resetRun = function(){
    if (!this.profile) return;
    this.save = freshSave(this.profile);
    this.gold = 0;
    this.wave = 1;
    this.enemies = [];
    this.projectiles = [];
    this.floating = [];
    this.waveActive = false;
    this.waveTransition = 0;
    this._buildTowers();
    this.persist();
    this.startWave();
  };

  GameCore.prototype.persist = function(){
    if (!this.profile || !this.save) return;
    this.save.profile = this.profile;
    this.save.gold = Math.floor(this.gold);
    this.save.wave = this.wave;
    localStorage.setItem(saveKey(this.profile), JSON.stringify(this.save));
  };

  GameCore.prototype._buildTowers = function(){
    const upgrades = (this.save && this.save.upgrades) || { tank:{}, archer:{}, healer:{} };
    const talentLevels = (this.save && this.save.talentLevels) || { tank:{}, archer:{}, healer:{} };
    this.towers = TOWER_ORDER.map(type => {
      const t = deepClone(BASE_TOWERS[type]);
      t.type = type;
      t.cooldown = 0;
      t.regenTick = 0;
      t.healTick = 0;
      t.alive = true;
      t.temp = { thorns:0, slowPower:0, doubleShot:0, pierce:0, healSplash:0, purity:0, ward:0, healEcho:0 };
      const defs = UPGRADE_DEFS[type];
      const ups = upgrades[type] || {};
      defs.forEach(def => {
        const count = ups[def.key] || 0;
        if (!count) return;
        t[def.key] = (t[def.key] || 0) + def.step * count;
        if (def.key === 'maxHp') t.hp = t.maxHp;
      });
      const levelMap = talentLevels[type] || {};
      TALENT_TREES[type].nodes.forEach(node => {
        const level = levelMap[node.id] || 0;
        if (!level) return;
        applyEffectToTower(t, node.effect, node.value * level);
      });
      this._clampTower(t);
      t.hp = t.maxHp;
      return t;
    });
  };

  function applyEffectToTower(t, effect, value){
    if (effect === 'doubleShot' || effect === 'pierce' || effect === 'healSplash' || effect === 'purity' || effect === 'ward' || effect === 'healEcho') {
      t.temp[effect] = (t.temp[effect] || 0) + value; return;
    }
    if (effect === 'thorns' || effect === 'slowPower') {
      t.temp[effect] = (t.temp[effect] || 0) + value; return;
    }
    t[effect] = (t[effect] || 0) + value;
  }

  GameCore.prototype._clampTower = function(t){
    if ('atkSpeed' in t) t.atkSpeed = clamp(t.atkSpeed, 0.2, ATTR_CAPS.atkSpeed);
    if ('range' in t) t.range = clamp(t.range, 60, ATTR_CAPS.range);
    if ('armorPen' in t) t.armorPen = clamp(t.armorPen, 0, ATTR_CAPS.armorPen);
    if ('critChance' in t) t.critChance = clamp(t.critChance, 0, ATTR_CAPS.critChance);
    if ('critDamage' in t) t.critDamage = clamp(t.critDamage, 1, ATTR_CAPS.critDamage);
    if ('healCritChance' in t) t.healCritChance = clamp(t.healCritChance, 0, ATTR_CAPS.healCritChance);
    if ('healCritPower' in t) t.healCritPower = clamp(t.healCritPower, 1, ATTR_CAPS.healCritPower);
    t.hp = clamp(t.hp, 0, t.maxHp);
  };

  GameCore.prototype.getTower = function(type){
    return this.towers.find(t => t.type === type);
  };

  GameCore.prototype.startWave = function(){
    if (!this.profile) return;
    this.enemies = [];
    this.projectiles = [];
    this.waveActive = true;
    this.waveTransition = 0;
    this.toSpawn = 7;
    this.spawnTimer = 0.3;
    this.towers.forEach(t => { t.alive = true; t.hp = t.maxHp; t.cooldown = 0; t.healTick = 0; });
  };

  GameCore.prototype.getWavePack = function(){
    const list = [];
    const bossWave = this.wave % 5 === 0;
    for (let i = 0; i < 7; i++) {
      if (bossWave && i === 6) list.push('boss');
      else list.push((i % 3 === 1) ? 'air' : 'ground');
    }
    return list;
  };

  GameCore.prototype.spawnEnemy = function(kind){
    const w = this.wave;
    const extra = w > 50 ? (w - 50) * 0.12 : 0;
    const hpScale = 1 + w * 0.18 + extra;
    const dmgScale = 1 + w * 0.10 + extra * 0.7;
    const spdScale = 1 + w * 0.012;
    const base = {
      ground: { maxHp: 58, damage: 9, speed: 50, armor: 2, y: 530, size: 24, gold: 16, air: false },
      air: { maxHp: 50, damage: 8, speed: 60, armor: 1, y: 420, size: 22, gold: 18, air: true },
      boss: { maxHp: 250, damage: 20, speed: 40, armor: 6, y: 514, size: 38, gold: 86, air: false },
    }[kind];
    const e = {
      id: this.enemyId++, kind,
      x: 1400 + this.toSpawn * 55,
      y: base.y,
      maxHp: Math.round(base.maxHp * hpScale),
      hp: Math.round(base.maxHp * hpScale),
      damage: Math.round(base.damage * dmgScale),
      speed: base.speed * spdScale,
      armor: Math.round(base.armor + w * 0.15),
      size: base.size,
      gold: Math.round(base.gold * (1 + w * 0.08)),
      air: base.air,
      attackCooldown: 0,
      slow: 0,
    };
    this.enemies.push(e);
  };

  GameCore.prototype.getState = function(){
    return {
      profile: this.profile,
      gold: Math.floor(this.gold),
      wave: this.wave,
      mobsAlive: this.enemies.length,
      mobsRemaining: this.toSpawn,
      paused: this.paused,
      towers: this.towers,
      enemies: this.enemies,
      projectiles: this.projectiles,
      floating: this.floating,
    };
  };

  GameCore.prototype.togglePause = function(){ this.paused = !this.paused; return this.paused; };

  GameCore.prototype.step = function(dt){
    if (this.paused || !this.profile) return this.getState();
    const pack = this.getWavePack();
    if (this.waveActive) {
      this.spawnTimer -= dt;
      while (this.toSpawn > 0 && this.spawnTimer <= 0) {
        const kind = pack[7 - this.toSpawn];
        this.spawnEnemy(kind);
        this.toSpawn -= 1;
        this.spawnTimer += 0.75;
      }
      this._stepTowers(dt);
      this._stepEnemies(dt);
      this._stepProjectiles(dt);
      this._stepFloating(dt);
      if (this.toSpawn === 0 && this.enemies.length === 0) {
        this.waveActive = false;
        this.waveTransition = 1.4;
        this.gold += Math.round(42 + this.wave * 10);
        this.towers.forEach(t => { t.alive = true; t.hp = t.maxHp; });
        this.wave += 1;
        this.persist();
      }
    } else {
      this._stepFloating(dt);
      this.waveTransition -= dt;
      if (this.waveTransition <= 0) this.startWave();
    }
    return this.getState();
  };

  GameCore.prototype._stepFloating = function(dt){
    this.floating = this.floating.filter(f => {
      f.y -= f.speed * dt;
      f.life -= dt;
      return f.life > 0;
    });
  };

  GameCore.prototype._towerAttackTarget = function(t){
    const candidates = this.enemies.filter(e => e.hp > 0 && (t.targetsAir || !e.air) && Math.abs(e.x - t.x) <= t.range + e.size);
    if (!candidates.length) return null;
    candidates.sort((a,b) => a.x - b.x);
    return candidates[0];
  };

  GameCore.prototype._towerHealTarget = function(t){
    const allies = this.towers.filter(a => a.alive && a.hp > 0 && Math.abs(a.x - t.x) <= t.healRange);
    if (!allies.length) return null;
    allies.sort((a,b) => (a.hp / a.maxHp) - (b.hp / b.maxHp));
    return allies[0];
  };

  GameCore.prototype._stepTowers = function(dt){
    for (const t of this.towers) {
      if (!t.alive || t.hp <= 0) continue;
      if (t.regen) {
        t.regenTick = (t.regenTick || 0) - dt;
        if (t.regenTick <= 0) {
          t.regenTick += 1;
          const amount = Math.max(1, Math.round(t.regen));
          const prev = t.hp;
          t.hp = clamp(t.hp + amount, 0, t.maxHp);
          if (t.hp > prev) this._float(t.x, t.y - 60, '+' + (t.hp - prev), '#7CFF7C', false, 'regen');
        }
      }
      if (t.type === 'healer') {
        t.healTick -= dt;
        if (t.healTick <= 0) {
          const target = this._towerHealTarget(t);
          if (target && target.hp < target.maxHp) {
            let amount = t.heal;
            let crit = false;
            if (Math.random() < t.healCritChance) { amount *= t.healCritPower; crit = true; }
            amount = Math.round(amount);
            const prev = target.hp;
            target.hp = clamp(target.hp + amount, 0, target.maxHp);
            const actual = target.hp - prev;
            if (actual > 0) {
              this._float(target.x, target.y - 78, '+' + actual, crit ? '#4DFAFF' : '#76FF96', crit, 'heal');
              if (t.temp.healSplash) {
                this.towers.filter(a => a !== target && a.alive).forEach(a => {
                  const splash = Math.round(actual * Math.min(0.45, t.temp.healSplash));
                  const before = a.hp;
                  a.hp = clamp(a.hp + splash, 0, a.maxHp);
                  if (a.hp > before) this._float(a.x, a.y - 70, '+' + (a.hp - before), '#6BFFBC', false, 'heal');
                });
              }
              if (t.temp.healEcho && Math.random() < t.temp.healEcho) {
                const echo = Math.round(actual * 0.35);
                const before2 = target.hp;
                target.hp = clamp(target.hp + echo, 0, target.maxHp);
                if (target.hp > before2) this._float(target.x + 18, target.y - 92, '+' + (target.hp - before2), '#9FFFFF', true, 'heal');
              }
            }
          }
          t.healTick += 1 / t.healRate;
        }
        continue;
      }
      t.cooldown -= dt;
      if (t.cooldown > 0) continue;
      const target = this._towerAttackTarget(t);
      if (!target) continue;
      const shots = 1 + ((t.temp.doubleShot && Math.random() < t.temp.doubleShot) ? 1 : 0);
      for (let s = 0; s < shots; s++) {
        const damage = this._rollTowerDamage(t, target);
        this.projectiles.push({
          kind: 'shot', from: t.type, x: t.x, y: t.y - 20, tx: target.x, ty: target.y - 10, targetId: target.id,
          damage: damage.amount, crit: damage.crit, speed: 820, color: t.type === 'archer' ? '#ffe07a' : '#ffb36f', pierce: t.temp.pierce || 0
        });
      }
      t.cooldown += 1 / t.atkSpeed;
    }
  };

  GameCore.prototype._rollTowerDamage = function(t, e){
    let amount = t.damage;
    let crit = false;
    if (Math.random() < t.critChance) { amount *= t.critDamage; crit = true; }
    const effectiveArmor = Math.max(0, e.armor * (1 - t.armorPen));
    amount = Math.max(1, Math.round(amount - effectiveArmor * 0.7));
    return { amount, crit };
  };

  GameCore.prototype._stepProjectiles = function(dt){
    const aliveMap = new Map(this.enemies.map(e => [e.id, e]));
    this.projectiles = this.projectiles.filter(p => {
      const target = aliveMap.get(p.targetId);
      if (!target || target.hp <= 0) return false;
      const dx = target.x - p.x;
      const dy = (target.y - 10) - p.y;
      const dist = Math.sqrt(dx*dx + dy*dy) || 1;
      const step = p.speed * dt;
      p.x += dx / dist * step;
      p.y += dy / dist * step;
      if (dist <= 20) {
        this._damageEnemy(target, p.damage, p.crit, p.color);
        if (p.pierce && Math.random() < p.pierce) {
          const next = this.enemies.find(e => e.id !== target.id && e.hp > 0 && Math.abs(e.x - target.x) < 80);
          if (next) {
            p.targetId = next.id;
            return true;
          }
        }
        return false;
      }
      return true;
    });
  };

  GameCore.prototype._damageEnemy = function(enemy, amount, crit){
    enemy.hp -= amount;
    this._float(enemy.x, enemy.y - 55, '-' + amount, crit ? '#FFD54A' : '#FF6F6F', crit, 'damage');
    if (enemy.hp <= 0) {
      this.gold += enemy.gold;
      this.enemies = this.enemies.filter(e => e.id !== enemy.id);
    }
  };

  GameCore.prototype._enemyTarget = function(){
    for (const type of TOWER_ORDER) {
      const t = this.getTower(type);
      if (t && t.alive && t.hp > 0) return t;
    }
    return null;
  };

  GameCore.prototype._stepEnemies = function(dt){
    const slowFactor = this.getTower('tank') && this.getTower('tank').temp.slowPower ? this.getTower('tank').temp.slowPower : 0;
    for (const e of this.enemies) {
      const target = this._enemyTarget();
      if (!target) {
        this.resetRun();
        return;
      }
      const attackRange = e.air ? 90 : 64;
      const dist = e.x - target.x;
      if (dist > attackRange) {
        e.x -= e.speed * (1 - Math.min(0.45, slowFactor)) * dt;
      } else {
        e.attackCooldown -= dt;
        if (e.attackCooldown <= 0) {
          const dmg = Math.max(1, Math.round(e.damage - (target.armor || 0) * 0.55));
          target.hp -= dmg;
          this._float(target.x, target.y - 65, '-' + dmg, '#ff7a7a', false, 'damage');
          if (target.type === 'tank' && target.temp.thorns) {
            const th = Math.round(target.temp.thorns);
            e.hp -= th;
            this._float(e.x + 10, e.y - 70, '-' + th, '#ffb088', false, 'damage');
          }
          if (target.hp <= 0) {
            target.hp = 0;
            target.alive = false;
          }
          if (e.hp <= 0) {
            this.gold += e.gold;
            continue;
          }
          e.attackCooldown += e.kind === 'boss' ? 1.2 : 1.0;
        }
      }
    }
    this.enemies = this.enemies.filter(e => e.hp > 0);
    if (!this._enemyTarget()) this.resetRun();
  };

  GameCore.prototype._float = function(x, y, text, color, crit, kind){
    this.floating.push({ x, y, text, color, crit, life: crit ? 1.1 : 0.95, speed: crit ? 42 : 30, kind });
  };

  GameCore.prototype.getDisplayStats = function(type){
    const t = this.getTower(type);
    return DISPLAY_STATS[type].map(key => ({ key, label: STAT_LABELS[key], value: formatStatWithCap(key, t[key]) }));
  };

  GameCore.prototype.getUpgradeCards = function(type){
    const tower = this.getTower(type);
    return UPGRADE_DEFS[type].map(def => {
      const level = (this.save.upgrades[type][def.key] || 0);
      const cost = Math.round(def.baseCost * Math.pow(def.mult, level));
      return {
        key: def.key,
        label: def.label,
        step: def.step,
        cost,
        affordable: this.gold >= cost,
        preview: '+' + formatStat(def.key, def.step),
      };
    });
  };

  GameCore.prototype.buyUpgrade = function(type, key){
    const def = UPGRADE_DEFS[type].find(d => d.key === key);
    if (!def) return false;
    const tower = this.getTower(type);
    const level = this.save.upgrades[type][key] || 0;
    const cost = Math.round(def.baseCost * Math.pow(def.mult, level));
    if (this.gold < cost) return false;
    this.gold -= cost;
    this.save.upgrades[type][key] = level + 1;
    tower[key] = (tower[key] || 0) + def.step;
    if (key === 'maxHp') tower.hp += def.step;
    this._clampTower(tower);
    this.persist();
    return true;
  };

  GameCore.prototype.getTalentLevel = function(type, nodeId){
    const levels = (this.save.talentLevels && this.save.talentLevels[type]) || {};
    return levels[nodeId] || 0;
  };

  GameCore.prototype.getTalentPointsSpent = function(type){
    const levels = (this.save.talentLevels && this.save.talentLevels[type]) || {};
    const tree = TALENT_TREES[type];
    return tree.nodes.reduce((sum, node) => sum + (levels[node.id] || 0), 0);
  };

  GameCore.prototype.getTalentPointCost = function(node, currentLevel){
    return Math.round(node.costBase * Math.pow(node.costScale, currentLevel));
  };

  GameCore.prototype.getTalentTree = function(type){
    const tree = TALENT_TREES[type];
    const spentPoints = this.getTalentPointsSpent(type);
    return {
      width: tree.width,
      height: tree.height,
      label: tree.label,
      links: tree.links,
      spentPoints: spentPoints,
      maxPoints: tree.totalMaxPoints,
      nodes: tree.nodes.map(node => {
        const currentLevel = this.getTalentLevel(type, node.id);
        const available = this.isTalentAvailable(type, node.id);
        const nextCost = currentLevel >= node.maxPoints ? null : this.getTalentPointCost(node, currentLevel);
        return Object.assign({}, node, {
          currentLevel: currentLevel,
          bought: currentLevel > 0,
          available: available,
          locked: !available,
          nextCost: nextCost,
        });
      })
    };
  };

  GameCore.prototype.isTalentAvailable = function(type, nodeId){
    const tree = TALENT_TREES[type];
    const node = tree.nodes.find(n => n.id === nodeId);
    if (!node) return false;
    const currentLevel = this.getTalentLevel(type, nodeId);
    if (currentLevel >= node.maxPoints) return false;
    const spentPoints = this.getTalentPointsSpent(type);
    if (spentPoints < node.requiredPoints) return false;
    if (!node.parents || !node.parents.length) return true;
    return node.parents.every(parentId => this.getTalentLevel(type, parentId) > 0);
  };

  GameCore.prototype.buyTalent = function(type, nodeId){
    const tree = TALENT_TREES[type];
    const node = tree.nodes.find(n => n.id === nodeId);
    if (!node) return false;
    if (!this.isTalentAvailable(type, nodeId)) return false;
    const currentLevel = this.getTalentLevel(type, nodeId);
    if (currentLevel >= node.maxPoints) return false;
    const cost = this.getTalentPointCost(node, currentLevel);
    if (this.gold < cost) return false;
    this.gold -= cost;
    this.save.talentLevels[type][nodeId] = currentLevel + 1;
    const tower = this.getTower(type);
    applyEffectToTower(tower, node.effect, node.value);
    this._clampTower(tower);
    this.persist();
    return true;
  };

  return {
    GameCore,
    ATTR_CAPS,
    DISPLAY_STATS,
    STAT_LABELS,
    TALENT_TREES,
    formatStat,
    formatStatWithCap,
    saveKey,
  };
});
