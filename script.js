// ===== AUDIO SYSTEM =====
class AudioSystem {
    constructor() {
        this.ctx = null;
        this.enabled = true;
        this.musicEnabled = false;
        this.initialized = false;
    }

    init() {
        if (this.initialized) return;
        try {
            this.ctx = new (window.AudioContext || window.webkitAudioContext)();
            this.initialized = true;
        } catch (e) {
            console.warn('Web Audio not supported');
        }
    }

    play(type) {
        if (!this.enabled || !this.ctx) return;
        if (this.ctx.state === 'suspended') this.ctx.resume();

        switch (type) {
            case 'move': this._tone(300, 0.05, 0.1, 'square'); break;
            case 'wall': this._tone(150, 0.08, 0.15, 'sawtooth', 0.3); break;
            case 'coin': this._tone(880, 0.1, 0.15, 'sine'); setTimeout(() => this._tone(1200, 0.1, 0.15, 'sine'), 80); break;
            case 'hint': this._tone(600, 0.3, 0.4, 'sine', 0.4); break;
            case 'win': this._arpeggio([523, 659, 784, 1047], 0.15); break;
            case 'lose': this._tone(200, 0.4, 0.5, 'sawtooth', 0.4); setTimeout(() => this._tone(100, 0.4, 0.5, 'sawtooth', 0.4), 150); break;
            case 'deadend': this._tone(250, 0.15, 0.2, 'sawtooth', 0.3); break;
            case 'tick': this._tone(440, 0.05, 0.08, 'sine', 0.2); break;
            case 'countdown': this._tone(550, 0.15, 0.2, 'sine', 0.3); break;
            case 'powerup': this._arpeggio([440, 660, 880], 0.1); break;
            case 'shield_hit': this._tone(400, 0.15, 0.2, 'triangle', 0.3); break;
            case 'speed_boost': this._tone(660, 0.2, 0.3, 'sine', 0.25); break;
            case 'teleport': this._arpeggio([330, 440, 550, 660], 0.08); break;
            case 'achievement': this._arpeggio([523, 659, 784, 1047, 1318], 0.12); break;
        }
    }

    _tone(freq, duration, decay, waveform = 'sine', volume = 0.15) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.type = waveform;
        osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
        gain.gain.setValueAtTime(volume, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + decay);
        osc.start(this.ctx.currentTime);
        osc.stop(this.ctx.currentTime + decay);
    }

    _arpeggio(freqs, noteDuration) {
        freqs.forEach((f, i) => {
            setTimeout(() => this._tone(f, noteDuration, noteDuration + 0.05, 'sine', 0.2), i * 120);
        });
    }
}

// ===== MAZE GENERATOR =====
class MazeGenerator {
    static generate(size) {
        const rows = size % 2 === 0 ? size + 1 : size;
        const cols = rows;
        const grid = Array(rows).fill(null).map(() => Array(cols).fill(1));

        const stack = [{ r: 1, c: 1 }];
        grid[1][1] = 0;
        const visited = new Set(['1,1']);

        const dirs = [
            { dr: -2, dc: 0 }, { dr: 2, dc: 0 },
            { dr: 0, dc: -2 }, { dr: 0, dc: 2 }
        ];

        while (stack.length > 0) {
            const current = stack[stack.length - 1];
            const neighbors = [];

            for (const d of dirs) {
                const nr = current.r + d.dr;
                const nc = current.c + d.dc;
                if (nr > 0 && nr < rows - 1 && nc > 0 && nc < cols - 1 && !visited.has(`${nr},${nc}`)) {
                    neighbors.push({ r: nr, c: nc, dr: d.dr, dc: d.dc });
                }
            }

            if (neighbors.length === 0) {
                stack.pop();
            } else {
                const next = neighbors[Math.floor(Math.random() * neighbors.length)];
                grid[current.r + next.dr / 2][current.c + next.dc / 2] = 0;
                grid[next.r][next.c] = 0;
                visited.add(`${next.r},${next.c}`);
                stack.push(next);
            }
        }

        grid[1][1] = 0;
        grid[rows - 2][cols - 2] = 0;

        const removeCount = Math.floor(rows * cols * 0.02);
        for (let i = 0; i < removeCount; i++) {
            const r = 1 + Math.floor(Math.random() * (rows - 2));
            const c = 1 + Math.floor(Math.random() * (cols - 2));
            if (grid[r][c] === 1) {
                const pathNeighbors = [[-1,0],[1,0],[0,-1],[0,1]].filter(([dr,dc]) => {
                    const nr = r + dr, nc = c + dc;
                    return nr >= 0 && nr < rows && nc >= 0 && nc < cols && grid[nr][nc] === 0;
                });
                if (pathNeighbors.length >= 2) {
                    grid[r][c] = 0;
                }
            }
        }

        return { grid, rows, cols };
    }

    static findPath(grid, start, end) {
        const rows = grid.length;
        const cols = grid[0].length;
        const open = [{ ...start, f: 0, g: 0, parent: null }];
        const closed = new Set();
        const key = (r, c) => `${r},${c}`;

        while (open.length > 0) {
            open.sort((a, b) => a.f - b.f);
            const current = open.shift();
            const ck = key(current.r, current.c);

            if (closed.has(ck)) continue;
            closed.add(ck);

            if (current.r === end.r && current.c === end.c) {
                const path = [];
                let node = current;
                while (node) {
                    path.unshift({ r: node.r, c: node.c });
                    node = node.parent;
                }
                return path;
            }

            for (const [dr, dc] of [[-1,0],[1,0],[0,-1],[0,1]]) {
                const nr = current.r + dr;
                const nc = current.c + dc;
                if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
                if (grid[nr][nc] === 1) continue;
                if (closed.has(key(nr, nc))) continue;

                const g = current.g + 1;
                const h = Math.abs(nr - end.r) + Math.abs(nc - end.c);
                open.push({ r: nr, c: nc, g, f: g + h, parent: current });
            }
        }
        return [];
    }

    static findDeadEnds(grid) {
        const deadEnds = [];
        const rows = grid.length;
        const cols = grid[0].length;

        for (let r = 1; r < rows - 1; r++) {
            for (let c = 1; c < cols - 1; c++) {
                if (grid[r][c] !== 0) continue;
                let wallCount = 0;
                for (const [dr, dc] of [[-1,0],[1,0],[0,-1],[0,1]]) {
                    if (grid[r+dr][c+dc] === 1) wallCount++;
                }
                if (wallCount >= 3) deadEnds.push({ r, c });
            }
        }
        return deadEnds;
    }

    static placeCoins(grid, count) {
        const coins = [];
        const rows = grid.length;
        const cols = grid[0].length;
        let attempts = 0;

        while (coins.length < count && attempts < 1000) {
            const r = 1 + Math.floor(Math.random() * (rows - 2));
            const c = 1 + Math.floor(Math.random() * (cols - 2));
            if (grid[r][c] === 0 && !coins.find(coin => coin.r === r && coin.c === c)) {
                if (!(r === 1 && c === 1) && !(r === rows - 2 && c === cols - 2)) {
                    coins.push({ r, c, collected: false });
                }
            }
            attempts++;
        }
        return coins;
    }

    static placeTraps(grid, count, path) {
        const traps = [];
        const pathSet = new Set(path.map(p => `${p.r},${p.c}`));
        const rows = grid.length;
        const cols = grid[0].length;
        let attempts = 0;

        while (traps.length < count && attempts < 1000) {
            const r = 1 + Math.floor(Math.random() * (rows - 2));
            const c = 1 + Math.floor(Math.random() * (cols - 2));
            const key = `${r},${c}`;
            if (grid[r][c] === 0 && !pathSet.has(key) && !traps.find(t => t.r === r && t.c === c)) {
                traps.push({ r, c });
            }
            attempts++;
        }
        return traps;
    }

    static placePowerups(grid, count, path, existingItems) {
        const powerups = [];
        const types = ['speed', 'shield', 'magnet', 'reveal', 'freeze'];
        const pathSet = new Set(path.map(p => `${p.r},${p.c}`));
        const rows = grid.length;
        const cols = grid[0].length;
        let attempts = 0;

        while (powerups.length < count && attempts < 1000) {
            const r = 1 + Math.floor(Math.random() * (rows - 2));
            const c = 1 + Math.floor(Math.random() * (cols - 2));
            const key = `${r},${c}`;
            const occupied = existingItems.some(item => item.r === r && item.c === c);
            if (grid[r][c] === 0 && !pathSet.has(key) && !occupied && !powerups.find(p => p.r === r && p.c === c)) {
                if (!(r === 1 && c === 1) && !(r === rows - 2 && c === cols - 2)) {
                    powerups.push({ 
                        r, c, 
                        type: types[Math.floor(Math.random() * types.length)],
                        collected: false 
                    });
                }
            }
            attempts++;
        }
        return powerups;
    }

    static placeHiddenRooms(grid, count) {
        const rooms = [];
        const rows = grid.length;
        const cols = grid[0].length;
        let attempts = 0;

        while (rooms.length < count && attempts < 500) {
            const r = 2 + Math.floor(Math.random() * (rows - 4));
            const c = 2 + Math.floor(Math.random() * (cols - 4));
            
            // Check if we can fit a 3x3 room
            let canFit = true;
            const roomCells = [];
            for (let dr = 0; dr < 3; dr++) {
                for (let dc = 0; dc < 3; dc++) {
                    if (grid[r + dr][c + dc] !== 1) {
                        canFit = false;
                        break;
                    }
                    roomCells.push({ r: r + dr, c: c + dc });
                }
                if (!canFit) break;
            }

            if (canFit && !rooms.some(room => 
                Math.abs(room.r - r) < 5 && Math.abs(room.c - c) < 5
            )) {
                // Create entrance
                const entranceSide = Math.floor(Math.random() * 4);
                let entranceR = r + 1, entranceC = c;
                if (entranceSide === 1) entranceC = c + 2;
                else if (entranceSide === 2) entranceR = r + 2;
                else if (entranceSide === 3) entranceC = c - 1;

                if (entranceR > 0 && entranceR < rows - 1 && entranceC > 0 && entranceC < cols - 1) {
                    rooms.push({
                        r, c,
                        entranceR, entranceC,
                        discovered: false,
                        coins: Math.floor(Math.random() * 5) + 3
                    });
                    
                    // Carve out the room and entrance
                    for (const cell of roomCells) {
                        grid[cell.r][cell.c] = 0;
                    }
                    grid[entranceR][entranceC] = 0;
                }
            }
            attempts++;
        }
        return rooms;
    }
}

// ===== PARTICLE SYSTEM =====
class ParticleSystem {
    constructor() {
        this.particles = [];
    }

    emit(x, y, color, count = 8, speed = 3) {
        for (let i = 0; i < count; i++) {
            const angle = (Math.PI * 2 / count) * i + Math.random() * 0.5;
            this.particles.push({
                x, y,
                vx: Math.cos(angle) * speed * (0.5 + Math.random()),
                vy: Math.sin(angle) * speed * (0.5 + Math.random()),
                life: 1,
                decay: 0.02 + Math.random() * 0.03,
                color,
                size: 2 + Math.random() * 3
            });
        }
    }

    emitBurst(x, y, color, count = 15, speed = 5, life = 1.5) {
        for (let i = 0; i < count; i++) {
            const angle = (Math.PI * 2 / count) * i;
            this.particles.push({
                x, y,
                vx: Math.cos(angle) * speed * (0.3 + Math.random() * 0.7),
                vy: Math.sin(angle) * speed * (0.3 + Math.random() * 0.7),
                life: life * (0.5 + Math.random() * 0.5),
                decay: 0.015 + Math.random() * 0.025,
                color,
                size: 1.5 + Math.random() * 4
            });
        }
    }

    emitTrail(x, y) {
        this.particles.push({
            x: x + (Math.random() - 0.5) * 4,
            y: y + (Math.random() - 0.5) * 4,
            vx: (Math.random() - 0.5) * 0.5,
            vy: (Math.random() - 0.5) * 0.5,
            life: 0.4 + Math.random() * 0.3,
            decay: 0.04,
            color: '#00FF88',
            size: 1 + Math.random() * 2
        });
    }

    update() {
        for (let i = this.particles.length - 1; i >= 0; i--) {
            const p = this.particles[i];
            p.x += p.vx;
            p.y += p.vy;
            p.vx *= 0.98;
            p.vy *= 0.98;
            p.life -= p.decay;
            if (p.life <= 0) this.particles.splice(i, 1);
        }
    }

    draw(ctx) {
        for (const p of this.particles) {
            ctx.globalAlpha = p.life;
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.globalAlpha = 1;
    }
}

// ===== SCREEN SHAKE =====
class ScreenShake {
    constructor() {
        this.intensity = 0;
        this.duration = 0;
        this.timer = 0;
    }

    trigger(intensity, duration) {
        this.intensity = intensity;
        this.duration = duration;
        this.timer = duration;
    }

    update() {
        if (this.timer > 0) {
            this.timer--;
        }
    }

    getOffset() {
        if (this.timer <= 0) return { x: 0, y: 0 };
        const progress = this.timer / this.duration;
        return {
            x: (Math.random() - 0.5) * this.intensity * progress * 2,
            y: (Math.random() - 0.5) * this.intensity * progress * 2
        };
    }
}

// ===== ACHIEVEMENT SYSTEM =====
class AchievementSystem {
    constructor() {
        this.achievements = {
            first_win: { name: 'First Victory', desc: 'Complete your first level', icon: '🏆', unlocked: false },
            speed_demon: { name: 'Speed Demon', desc: 'Complete a level in under 10 seconds', icon: '⚡', unlocked: false },
            coin_collector: { name: 'Coin Collector', desc: 'Collect 50 coins total', icon: '🪙', unlocked: false },
            survivor: { name: 'Survivor', desc: 'Complete a level without losing a life', icon: '🛡️', unlocked: false },
            explorer: { name: 'Explorer', desc: 'Find a hidden room', icon: '🔍', unlocked: false },
            combo_master: { name: 'Combo Master', desc: 'Get a 5x coin combo', icon: '🔥', unlocked: false },
            endless_warrior: { name: 'Endless Warrior', desc: 'Reach level 5 in Endless Mode', icon: '♾️', unlocked: false },
            speedrunner: { name: 'Speedrunner', desc: 'Complete all 12 levels', icon: '🎯', unlocked: false },
            power_user: { name: 'Power User', desc: 'Use 10 power-ups', icon: '💪', unlocked: false },
            perfect_run: { name: 'Perfect Run', desc: 'Get 3 stars on 5 levels', icon: '⭐', unlocked: false }
        };
        this.stats = {
            totalCoins: 0,
            totalPowerups: 0,
            totalLevelsCompleted: 0,
            perfectLevels: 0,
            maxCombo: 0,
            maxEndlessLevel: 0,
            gamesPlayed: 0
        };
        this.load();
    }

    load() {
        try {
            const saved = JSON.parse(localStorage.getItem('lp_achievements'));
            if (saved) {
                this.achievements = { ...this.achievements, ...saved.achievements };
                this.stats = { ...this.stats, ...saved.stats };
            }
        } catch (e) {}
    }

    save() {
        localStorage.setItem('lp_achievements', JSON.stringify({
            achievements: this.achievements,
            stats: this.stats
        }));
    }

    unlock(id) {
        if (this.achievements[id] && !this.achievements[id].unlocked) {
            this.achievements[id].unlocked = true;
            this.save();
            return true;
        }
        return false;
    }

    checkAchievements(game) {
        const newUnlocks = [];

        if (this.stats.totalLevelsCompleted >= 1 && this.unlock('first_win')) {
            newUnlocks.push(this.achievements.first_win);
        }
        if (game.elapsedTime < 10 && game.state === 'LEVEL_COMPLETE' && this.unlock('speed_demon')) {
            newUnlocks.push(this.achievements.speed_demon);
        }
        if (this.stats.totalCoins >= 50 && this.unlock('coin_collector')) {
            newUnlocks.push(this.achievements.coin_collector);
        }
        if (game.lives === 3 && game.state === 'LEVEL_COMPLETE' && this.unlock('survivor')) {
            newUnlocks.push(this.achievements.survivor);
        }
        if (this.stats.maxCombo >= 5 && this.unlock('combo_master')) {
            newUnlocks.push(this.achievements.combo_master);
        }
        if (this.stats.maxEndlessLevel >= 5 && this.unlock('endless_warrior')) {
            newUnlocks.push(this.achievements.endless_warrior);
        }
        if (this.stats.totalPowerups >= 10 && this.unlock('power_user')) {
            newUnlocks.push(this.achievements.power_user);
        }
        if (this.stats.perfectLevels >= 5 && this.unlock('perfect_run')) {
            newUnlocks.push(this.achievements.perfect_run);
        }

        return newUnlocks;
    }
}

// ===== GAME ENGINE =====
class GameEngine {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.audio = new AudioSystem();
        this.particles = new ParticleSystem();
        this.shake = new ScreenShake();
        this.achievements = new AchievementSystem();

        this.cellSize = 0;
        this.offsetX = 0;
        this.offsetY = 0;

        this.state = 'MENU';
        this.currentLevel = 1;
        this.grid = [];
        this.rows = 0;
        this.cols = 0;

        this.player = { r: 1, c: 1, x: 0, y: 0, targetR: 1, targetC: 1 };
        this.enemy = null;
        this.coins = [];
        this.traps = [];
        this.powerups = [];
        this.hiddenRooms = [];
        this.trail = [];
        this.hintPath = [];
        this.hintTimer = 0;
        this.solutionPath = [];

        this.timer = 60;
        this.maxTime = 60;
        this.score = 0;
        this.lives = 3;
        this.hints = 3;
        this.coinsCollected = 0;
        this.totalCoins = 0;
        this.showTrail = true;
        this.deadEndWarning = true;
        this.vibration = true;

        // Combo system
        this.combo = 0;
        this.comboTimer = 0;
        this.comboDisplay = '';

        // Power-up system
        this.activePowerups = {
            speed: 0,
            shield: 0,
            magnet: 0,
            reveal: 0,
            freeze: 0
        };
        this.moveCooldown = 0;
        this.baseEnemySpeed = 800;

        // Achievements popup
        this.achievementPopup = null;
        this.popupTimer = 0;

        this.fogMode = false;
        this.fogRadius = 3;
        this.memoryMode = false;
        this.memoryPhase = false;
        this.multiEntry = false;
        this.fakeStarts = [];

        this.enemyTick = 0;
        this.enemySpeed = 800;
        this.lastEnemyMove = 0;
        this.lastTime = 0;
        this.elapsedTime = 0;

        // Daily challenge
        this.isDaily = false;
        this.dailySeed = '';

        this.settings = this.loadSettings();
        this.progress = this.loadProgress();
        this.leaderboard = this.loadLeaderboard();

        this.swipeStart = null;
        this.tiltEnabled = false;
        this.tiltBeta = 0;
        this.tiltGamma = 0;
        this.endlessCount = 0;

        this.resize();
        this.bindEvents();
        this.loop(0);
        this.checkSavedGame();
        this.checkDailyChallenge();
    }

    resize() {
        this.canvas.width = window.innerWidth;
        this.canvas.height = window.innerHeight;
        this.calculateLayout();
    }

    calculateLayout() {
        if (this.rows === 0) return;
        const margin = 10;
        const hudHeight = 70;
        const mobileHeight = window.innerWidth <= 600 ? 120 : 0;
        const availW = this.canvas.width - margin * 2;
        const availH = this.canvas.height - hudHeight - mobileHeight - margin * 2;
        this.cellSize = Math.min(availW / this.cols, availH / this.rows);
        this.offsetX = (this.canvas.width - this.cols * this.cellSize) / 2;
        this.offsetY = hudHeight + (this.canvas.height - hudHeight - mobileHeight - this.rows * this.cellSize) / 2;
    }

    bindEvents() {
        window.addEventListener('resize', () => this.resize());

        document.addEventListener('keydown', (e) => {
            if (this.state !== 'PLAYING') return;
            const key = e.key.toLowerCase();
            if (['arrowup','w'].includes(key)) this.movePlayer(-1, 0);
            else if (['arrowdown','s'].includes(key)) this.movePlayer(1, 0);
            else if (['arrowleft','a'].includes(key)) this.movePlayer(0, -1);
            else if (['arrowright','d'].includes(key)) this.movePlayer(0, 1);
            else if (key === 'escape' || key === 'p') this.togglePause();
            else if (key === 'h') this.useHint();
            else if (key === 't') this.toggleTrail();
            else if (key === '1') this.activatePowerup('speed');
            else if (key === '2') this.activatePowerup('shield');
            else if (key === '3') this.activatePowerup('magnet');
            else if (key === '4') this.activatePowerup('reveal');
        });

        this.canvas.addEventListener('touchstart', (e) => {
            if (this.state !== 'PLAYING') return;
            const t = e.touches[0];
            this.swipeStart = { x: t.clientX, y: t.clientY };
        }, { passive: true });

        this.canvas.addEventListener('touchend', (e) => {
            if (!this.swipeStart || this.state !== 'PLAYING') return;
            const t = e.changedTouches[0];
            const dx = t.clientX - this.swipeStart.x;
            const dy = t.clientY - this.swipeStart.y;
            const absDx = Math.abs(dx);
            const absDy = Math.abs(dy);
            if (Math.max(absDx, absDy) > 20) {
                if (absDx > absDy) this.movePlayer(0, dx > 0 ? 1 : -1);
                else this.movePlayer(dy > 0 ? 1 : -1, 0);
            }
            this.swipeStart = null;
        }, { passive: true });

        window.addEventListener('deviceorientation', (e) => {
            if (!this.tiltEnabled) return;
            this.tiltBeta = e.beta || 0;
            this.tiltGamma = e.gamma || 0;
        });

        document.getElementById('btnPlay').addEventListener('click', () => this.showScreen('LEVEL_SELECT'));
        document.getElementById('btnLeaderboard').addEventListener('click', () => this.showLeaderboard());
        document.getElementById('btnSettings').addEventListener('click', () => this.showScreen('SETTINGS'));
        document.getElementById('btnHowToPlay').addEventListener('click', () => this.showScreen('HOW_TO_PLAY'));
        document.getElementById('btnBackFromLevels').addEventListener('click', () => this.showScreen('MENU'));
        document.getElementById('btnBackFromLB').addEventListener('click', () => this.showScreen('MENU'));
        document.getElementById('btnBackFromSettings').addEventListener('click', () => this.goBackFromSettings());
        document.getElementById('btnBackFromHTP').addEventListener('click', () => this.showScreen('MENU'));

        document.getElementById('btnPause').addEventListener('click', () => this.togglePause());
        document.getElementById('btnResume').addEventListener('click', () => this.togglePause());
        document.getElementById('btnRestart').addEventListener('click', () => this.restartLevel());
        document.getElementById('btnSettingsPause').addEventListener('click', () => this.showScreen('SETTINGS'));
        document.getElementById('btnQuit').addEventListener('click', () => this.quitToMenu());
        document.getElementById('btnRetry').addEventListener('click', () => this.restartLevel());
        document.getElementById('btnMenuFromGO').addEventListener('click', () => this.quitToMenu());
        document.getElementById('btnNextLevel').addEventListener('click', () => this.nextLevel());
        document.getElementById('btnRetryLC').addEventListener('click', () => this.restartLevel());
        document.getElementById('btnMenuFromLC').addEventListener('click', () => this.quitToMenu());
        document.getElementById('btnHint').addEventListener('click', () => this.useHint());
        document.getElementById('btnTrail').addEventListener('click', () => this.toggleTrail());
        document.getElementById('btnTutorialNext').addEventListener('click', () => this.dismissTutorial());

        // Add daily challenge button listener
        const dailyBtn = document.getElementById('btnDailyChallenge');
        if (dailyBtn) {
            dailyBtn.addEventListener('click', () => this.startDailyChallenge());
        }

        const dpadMap = {
            'btnUp': [-1, 0], 'btnDown': [1, 0],
            'btnLeft': [0, -1], 'btnRight': [0, 1]
        };
        for (const [id, [dr, dc]] of Object.entries(dpadMap)) {
            const btn = document.getElementById(id);
            if (btn) {
                btn.addEventListener('touchstart', (e) => {
                    e.preventDefault();
                    if (this.state === 'PLAYING') this.movePlayer(dr, dc);
                });
                btn.addEventListener('mousedown', (e) => {
                    e.preventDefault();
                    if (this.state === 'PLAYING') this.movePlayer(dr, dc);
                });
            }
        }

        this.bindToggle('toggleSFX', (val) => { this.audio.enabled = val; this.settings.sfx = val; this.saveSettings(); });
        this.bindToggle('toggleMusic', (val) => { this.audio.musicEnabled = val; this.settings.music = val; this.saveSettings(); });
        this.bindToggle('toggleVibration', (val) => { this.vibration = val; this.settings.vibration = val; this.saveSettings(); });
        this.bindToggle('toggleTrail', (val) => { this.showTrail = val; this.settings.trail = val; this.saveSettings(); });
        this.bindToggle('toggleDeadEnd', (val) => { this.deadEndWarning = val; this.settings.deadEnd = val; this.saveSettings(); });

        document.getElementById('difficultySelect').addEventListener('change', (e) => {
            this.settings.difficulty = e.target.value;
            this.saveSettings();
        });

        document.getElementById('btnResetProgress').addEventListener('click', () => {
            if (confirm('Reset all progress? This cannot be undone.')) {
                this.progress = { levels: {}, highestLevel: 1, endlessUnlocked: false };
                this.leaderboard = [];
                this.clearGameState();
                this.saveProgress();
                this.saveLeaderboard();
                this.buildLevelSelect();
            }
        });

        document.querySelectorAll('.lb-tab').forEach(tab => {
            tab.addEventListener('click', () => {
                document.querySelectorAll('.lb-tab').forEach(t => t.classList.remove('active'));
                tab.classList.add('active');
                this.renderLeaderboard(tab.dataset.tab);
            });
        });

        document.addEventListener('click', () => this.audio.init(), { once: true });
        document.addEventListener('touchstart', () => this.audio.init(), { once: true });

        window.addEventListener('beforeunload', () => {
            this.saveGameState();
        });
    }

    bindToggle(id, callback) {
        const btn = document.getElementById(id);
        if (!btn) return;
        btn.addEventListener('click', () => {
            const isActive = btn.classList.contains('active');
            btn.classList.toggle('active');
            btn.textContent = isActive ? 'OFF' : 'ON';
            callback(!isActive);
        });
    }

    loadSettings() {
        const defaults = { sfx: true, music: false, vibration: true, trail: true, deadEnd: true, difficulty: 'medium' };
        try {
            const saved = JSON.parse(localStorage.getItem('lp_settings'));
            return { ...defaults, ...saved };
        } catch { return defaults; }
    }

    saveSettings() {
        localStorage.setItem('lp_settings', JSON.stringify(this.settings));
    }

    loadProgress() {
        const defaults = { levels: {}, highestLevel: 1, endlessUnlocked: false, dailyLastPlayed: '', dailyCompleted: false };
        try {
            const saved = JSON.parse(localStorage.getItem('lp_progress'));
            return { ...defaults, ...saved };
        } catch { return defaults; }
    }

    saveGameState() {
        if (this.state !== 'PLAYING' && this.state !== 'PAUSED') return;
        
        const state = {
            level: this.currentLevel,
            grid: this.grid,
            rows: this.rows,
            cols: this.cols,
            player: { r: this.player.targetR, c: this.player.targetC },
            enemy: this.enemy ? { r: this.enemy.r, c: this.enemy.c } : null,
            coins: this.coins.map(c => ({ ...c })),
            traps: this.traps.map(t => ({ ...t })),
            powerups: this.powerups.map(p => ({ ...p })),
            hiddenRooms: this.hiddenRooms.map(h => ({ ...h })),
            trail: this.trail.map(t => ({ ...t })),
            timer: this.timer,
            maxTime: this.maxTime,
            score: this.score,
            lives: this.lives,
            hints: this.hints,
            coinsCollected: this.coinsCollected,
            totalCoins: this.totalCoins,
            elapsedTime: this.elapsedTime,
            fogMode: this.fogMode,
            fogRadius: this.fogRadius,
            memoryMode: this.memoryMode,
            memoryPhase: this.memoryPhase,
            multiEntry: this.multiEntry,
            fakeStarts: this.fakeStarts.map(f => ({ ...f })),
            enemySpeed: this.enemySpeed,
            baseEnemySpeed: this.baseEnemySpeed,
            solutionPath: this.solutionPath.map(p => ({ ...p })),
            showTrail: this.showTrail,
            combo: this.combo,
            comboDisplay: this.comboDisplay,
            activePowerups: { ...this.activePowerups },
            isDaily: this.isDaily,
            dailySeed: this.dailySeed,
            savedAt: Date.now()
        };
        
        localStorage.setItem('lp_gameState', JSON.stringify(state));
    }

    loadGameState() {
        try {
            const saved = JSON.parse(localStorage.getItem('lp_gameState'));
            if (!saved) return false;
            return saved;
        } catch { return false; }
    }

    clearGameState() {
        localStorage.removeItem('lp_gameState');
    }

    checkSavedGame() {
        const savedState = this.loadGameState();
        if (!savedState) return;
        
        const hoursSinceSave = (Date.now() - savedState.savedAt) / (1000 * 60 * 60);
        if (hoursSinceSave > 24) { this.clearGameState(); return; }
        
        const resume = confirm(
            'You have a saved game on Level ' + savedState.level + '.\n' +
            'Score: ' + savedState.score + ' | Time left: ' + Math.ceil(savedState.timer) + 's\n\n' +
            'Do you want to resume?'
        );
        
        if (resume) {
            this.restoreGameState(savedState);
        } else {
            this.clearGameState();
        }
    }

    restoreGameState(savedState) {
        this.currentLevel = savedState.level;
        this.grid = savedState.grid;
        this.rows = savedState.rows;
        this.cols = savedState.cols;
        this.player = { r: savedState.player.r, c: savedState.player.c, x: savedState.player.c, y: savedState.player.r, targetR: savedState.player.r, targetC: savedState.player.c };
        this.enemy = savedState.enemy ? { r: savedState.enemy.r, c: savedState.enemy.c, x: savedState.enemy.c, y: savedState.enemy.r } : null;
        this.coins = savedState.coins;
        this.traps = savedState.traps;
        this.powerups = savedState.powerups || [];
        this.hiddenRooms = savedState.hiddenRooms || [];
        this.trail = savedState.trail;
        this.timer = savedState.timer;
        this.maxTime = savedState.maxTime;
        this.score = savedState.score;
        this.lives = savedState.lives;
        this.hints = savedState.hints;
        this.coinsCollected = savedState.coinsCollected;
        this.totalCoins = savedState.totalCoins;
        this.elapsedTime = savedState.elapsedTime;
        this.fogMode = savedState.fogMode;
        this.fogRadius = savedState.fogRadius;
        this.memoryMode = savedState.memoryMode;
        this.memoryPhase = savedState.memoryPhase;
        this.multiEntry = savedState.multiEntry;
        this.fakeStarts = savedState.fakeStarts;
        this.enemySpeed = savedState.enemySpeed;
        this.baseEnemySpeed = savedState.baseEnemySpeed || this.enemySpeed;
        this.solutionPath = savedState.solutionPath;
        this.showTrail = savedState.showTrail;
        this.combo = savedState.combo || 0;
        this.comboDisplay = savedState.comboDisplay || '';
        this.activePowerups = savedState.activePowerups || { speed: 0, shield: 0, magnet: 0, reveal: 0, freeze: 0 };
        this.isDaily = savedState.isDaily || false;
        this.dailySeed = savedState.dailySeed || '';
        this.hintPath = [];
        this.hintTimer = 0;
        this.calculateLayout();
        this.updateHUD();
        this.showScreen('PLAYING');
    }

    saveProgress() {
        localStorage.setItem('lp_progress', JSON.stringify(this.progress));
    }

    loadLeaderboard() {
        try {
            return JSON.parse(localStorage.getItem('lp_leaderboard')) || [];
        } catch { return []; }
    }

    saveLeaderboard() {
        localStorage.setItem('lp_leaderboard', JSON.stringify(this.leaderboard));
    }

    checkDailyChallenge() {
        const today = new Date().toISOString().split('T')[0];
        if (this.progress.dailyLastPlayed !== today) {
            this.progress.dailyLastPlayed = today;
            this.progress.dailyCompleted = false;
            this.saveProgress();
        }
    }

    seedRandom(seed) {
        let hash = 0;
        for (let i = 0; i < seed.length; i++) {
            hash = ((hash << 5) - hash) + seed.charCodeAt(i);
            hash |= 0;
        }
        return function() {
            hash = (hash * 1103515245 + 12345) & 0x7fffffff;
            return hash / 0x7fffffff;
        };
    }

    startDailyChallenge() {
        const today = new Date().toISOString().split('T')[0];
        this.isDaily = true;
        this.dailySeed = today;
        this.currentLevel = -1;

        const rand = this.seedRandom(today);
        const size = 19;
        const time = 120;
        
        // Override Math.random temporarily for deterministic generation
        const origRandom = Math.random;
        Math.random = rand;
        
        this.initGame({
            size, enemy: true, enemySpeed: 700, traps: 3,
            time, mode: 'standard', coins: 8
        });
        
        Math.random = origRandom;
        this.showScreen('PLAYING');
        this.showTutorial('Daily Challenge', 'Complete today\'s maze! Everyone gets the same maze. Only one attempt allowed!');
    }

    showScreen(screenName) {
        const prevState = this.state;
        document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
        this.state = screenName;

        switch (screenName) {
            case 'MENU':
                document.getElementById('mainMenu').classList.add('active');
                break;
            case 'LEVEL_SELECT':
                document.getElementById('levelSelect').classList.add('active');
                this.buildLevelSelect();
                break;
            case 'LEADERBOARD':
                document.getElementById('leaderboard').classList.add('active');
                this.renderLeaderboard('global');
                break;
            case 'SETTINGS':
                document.getElementById('settings').classList.add('active');
                if (prevState === 'PAUSED') {
                    document.getElementById('pauseMenu').classList.add('active');
                    document.getElementById('gameHUD').classList.add('active');
                }
                break;
            case 'HOW_TO_PLAY':
                document.getElementById('howToPlay').classList.add('active');
                break;
            case 'PLAYING':
                document.getElementById('gameHUD').classList.add('active');
                if (window.innerWidth <= 600) {
                    document.getElementById('mobileControls').classList.add('visible');
                }
                break;
            case 'PAUSED':
                document.getElementById('gameHUD').classList.add('active');
                document.getElementById('pauseMenu').classList.add('active');
                break;
            case 'GAME_OVER':
                document.getElementById('gameHUD').classList.add('active');
                document.getElementById('gameOver').classList.add('active');
                break;
            case 'LEVEL_COMPLETE':
                document.getElementById('gameHUD').classList.add('active');
                document.getElementById('levelComplete').classList.add('active');
                break;
            case 'TUTORIAL':
                document.getElementById('gameHUD').classList.add('active');
                document.getElementById('tutorial').classList.add('active');
                break;
        }

        if (screenName !== 'PLAYING' && screenName !== 'PAUSED' && screenName !== 'TUTORIAL') {
            document.getElementById('mobileControls').classList.remove('visible');
        }
    }

    goBackFromSettings() {
        if (this.state === 'SETTINGS') {
            const pauseOverlay = document.getElementById('pauseMenu');
            if (pauseOverlay && pauseOverlay.classList.contains('active')) {
                this.state = 'PAUSED';
                document.querySelectorAll('.screen').forEach(s => {
                    if (s.id !== 'pauseMenu' && s.id !== 'gameHUD') s.classList.remove('active');
                });
                document.getElementById('settings').classList.remove('active');
                document.getElementById('pauseMenu').classList.add('active');
                document.getElementById('gameHUD').classList.add('active');
            } else {
                this.showScreen('MENU');
            }
        }
    }

    buildLevelSelect() {
        const grid = document.getElementById('levelsGrid');
        grid.innerHTML = '';

        const levelData = this.getLevelData();

        for (let i = 1; i <= 12; i++) {
            const data = levelData[i];
            const btn = document.createElement('button');
            btn.className = 'level-btn';

            const prog = this.progress.levels[i];
            const unlocked = i <= this.progress.highestLevel;

            if (!unlocked) btn.classList.add('locked');
            if (prog) btn.classList.add('completed');

            const stars = prog ? prog.stars : 0;
            let starStr = '';
            for (let s = 1; s <= 3; s++) starStr += s <= stars ? '★' : '☆';

            btn.innerHTML = `
                <span>${unlocked ? i : '🔒'}</span>
                ${prog ? `<span class="stars">${starStr}</span>` : ''}
                <span class="level-mode">${data.mode !== 'standard' ? data.mode : ''}</span>
            `;

            if (unlocked) {
                btn.addEventListener('click', () => this.startLevel(i));
            }
            grid.appendChild(btn);
        }

        const endlessEl = document.getElementById('endlessUnlock');
        if (this.progress.endlessUnlocked) {
            endlessEl.innerHTML = `
                <button id="btnEndless" class="btn-primary" style="min-width:200px;">▶ ENDLESS MODE</button>
                <button id="btnDailyChallenge" class="btn-secondary" style="min-width:200px; margin-top:10px;">📅 DAILY CHALLENGE</button>
            `;
            endlessEl.classList.add('unlocked');
            document.getElementById('btnEndless').addEventListener('click', () => this.startEndless());
            document.getElementById('btnDailyChallenge').addEventListener('click', () => this.startDailyChallenge());
        }
    }

    getLevelData() {
        return {
            1:  { size: 11, enemy: false, traps: 0, time: 90,  mode: 'standard', coins: 3, powerups: 1, hiddenRooms: 0 },
            2:  { size: 13, enemy: true,  enemySpeed: 1200, traps: 0, time: 90,  mode: 'standard', coins: 4, powerups: 1, hiddenRooms: 0 },
            3:  { size: 15, enemy: true,  enemySpeed: 1000, traps: 1, time: 90,  mode: 'standard', coins: 4, powerups: 2, hiddenRooms: 0 },
            4:  { size: 13, enemy: false, traps: 0, time: 90,  mode: 'fog',      fogRadius: 4, coins: 3, powerups: 2, hiddenRooms: 0 },
            5:  { size: 15, enemy: false, traps: 0, time: 90,  mode: 'multi',     coins: 5, powerups: 2, hiddenRooms: 0 },
            6:  { size: 17, enemy: false, traps: 2, time: 90,  mode: 'standard', coins: 5, powerups: 2, hiddenRooms: 1 },
            7:  { size: 19, enemy: true,  enemySpeed: 700,  traps: 2, time: 100, mode: 'standard', coins: 6, powerups: 3, hiddenRooms: 1 },
            8:  { size: 17, enemy: false, traps: 2, time: 80,  mode: 'standard', coins: 4, powerups: 2, hiddenRooms: 1 },
            9:  { size: 21, enemy: true,  enemySpeed: 800,  traps: 2, time: 120, mode: 'fog',      fogRadius: 5, coins: 6, powerups: 3, hiddenRooms: 1 },
            10: { size: 25, enemy: false, traps: 3, time: 130, mode: 'standard', coins: 8, powerups: 3, hiddenRooms: 2 },
            11: { size: 25, enemy: true,  enemySpeed: 600,  traps: 3, time: 130, mode: 'standard', coins: 8, powerups: 4, hiddenRooms: 2 },
            12: { size: 31, enemy: true,  enemySpeed: 700,  traps: 3, time: 180, mode: 'fog',      fogRadius: 6, coins: 10, powerups: 4, hiddenRooms: 2 }
        };
    }

    startLevel(levelNum) {
        this.currentLevel = levelNum;
        this.isDaily = false;
        const data = this.getLevelData()[levelNum];
        this.initGame(data);

        if (levelNum === 1) {
            this.showTutorial('Welcome', 'Use Arrow Keys or WASD to move. Reach the red portal to complete the level! Collect power-ups for special abilities.');
        } else if (data.mode === 'fog') {
            this.showTutorial('Fog Mode', 'Visibility is limited! Only nearby cells are visible. Navigate carefully!');
        } else if (data.mode === 'memory') {
            this.showTutorial('Memory Mode', 'The maze will be visible for 3 seconds, then hidden. Remember the path!');
        } else if (data.mode === 'multi') {
            this.showTutorial('Multi-Entry', 'Multiple start points! Only one leads to the exit. Choose wisely!');
        } else if (data.enemy && !this.getLevelData()[levelNum - 1]?.enemy) {
            this.showTutorial('Warning!', 'A sentinel patrols the maze! Avoid it or use freeze power-ups!');
        } else {
            this.showScreen('PLAYING');
        }
    }

    startEndless() {
        this.currentLevel = 0;
        this.isDaily = false;
        this.endlessCount = this.endlessCount || 0;
        const size = 21 + Math.floor(Math.random() * 10) * 2 + 1;
        const enemySpeed = Math.max(300, 800 - this.endlessCount * 50);
        const traps = Math.min(15, 3 + this.endlessCount);
        this.initGame({
            size, enemy: true, enemySpeed, traps,
            time: 60 + Math.floor(size / 5), mode: Math.random() > 0.7 ? 'fog' : 'standard',
            fogRadius: 3, coins: 5 + Math.floor(size / 5),
            powerups: 3 + this.endlessCount,
            hiddenRooms: 1 + Math.floor(this.endlessCount / 3)
        });
        this.showScreen('PLAYING');
    }

    initGame(data) {
        this.saveGameState();
        
        const diff = this.settings.difficulty;
        let time = data.time;
        let enemySpeed = data.enemySpeed || 600;
        let fogRadius = data.fogRadius || 3;
        let trapsCount = data.traps || 0;

        if (diff === 'easy') {
            time = Math.floor(time * 1.5);
            enemySpeed = Math.floor(enemySpeed * 1.5);
            fogRadius += 2;
            trapsCount = Math.max(0, trapsCount - 2);
        } else if (diff === 'hard') {
            time = Math.floor(time * 0.85);
            enemySpeed = Math.floor(enemySpeed * 0.7);
            fogRadius = Math.max(1, fogRadius - 1);
            trapsCount += 2;
        }

        const size = data.size;
        const maze = MazeGenerator.generate(size);
        this.grid = maze.grid;
        this.rows = maze.rows;
        this.cols = maze.cols;

        this.player = { r: 1, c: 1, x: 1, y: 1, targetR: 1, targetC: 1 };
        this.enemy = null;
        this.coins = [];
        this.traps = [];
        this.powerups = [];
        this.hiddenRooms = [];
        this.trail = [{ r: 1, c: 1 }];
        this.hintPath = [];
        this.hintTimer = 0;

        this.timer = time;
        this.maxTime = time;
        this.score = Math.floor(1000 + time * 2);
        this.lives = 3;
        this.hints = 3;
        this.coinsCollected = 0;
        this.elapsedTime = 0;

        this.combo = 0;
        this.comboTimer = 0;
        this.comboDisplay = '';

        this.activePowerups = { speed: 0, shield: 0, magnet: 0, reveal: 0, freeze: 0 };
        this.moveCooldown = 0;

        this.fogMode = data.mode === 'fog';
        this.fogRadius = fogRadius;
        this.memoryMode = data.mode === 'memory';
        this.memoryPhase = false;
        this.multiEntry = data.mode === 'multi';
        this.fakeStarts = [];

        this.enemySpeed = enemySpeed;
        this.baseEnemySpeed = enemySpeed;
        this.lastEnemyMove = 0;

        this.solutionPath = MazeGenerator.findPath(
            this.grid, { r: 1, c: 1 },
            { r: this.rows - 2, c: this.cols - 2 }
        );

        this.coins = MazeGenerator.placeCoins(this.grid, data.coins || 3);
        this.totalCoins = this.coins.length;

        if (trapsCount > 0) {
            this.traps = MazeGenerator.placeTraps(this.grid, trapsCount, this.solutionPath);
        }

        if (data.powerups > 0) {
            const allItems = [...this.coins, ...this.traps];
            this.powerups = MazeGenerator.placePowerups(this.grid, data.powerups, this.solutionPath, allItems);
        }

        if (data.hiddenRooms > 0) {
            this.hiddenRooms = MazeGenerator.placeHiddenRooms(this.grid, data.hiddenRooms);
            // Add coins in hidden rooms
            for (const room of this.hiddenRooms) {
                for (let i = 0; i < room.coins; i++) {
                    const cr = room.r + 1 + Math.floor(Math.random() * 2);
                    const cc = room.c + 1 + Math.floor(Math.random() * 2);
                    if (this.grid[cr][cc] === 0) {
                        this.coins.push({ r: cr, c: cc, collected: false });
                        this.totalCoins++;
                    }
                }
            }
        }

        if (data.enemy) {
            const er = this.rows - 3;
            const ec = this.cols - 3;
            this.enemy = { r: er, c: ec, x: ec, y: er, frozen: false };
        }

        if (this.multiEntry) {
            const edges = [];
            for (let r = 1; r < this.rows - 1; r++) {
                if (this.grid[r][1] === 0) edges.push({ r, c: 1 });
                if (this.grid[r][this.cols - 2] === 0) edges.push({ r, c: this.cols - 2 });
            }
            for (let c = 1; c < this.cols - 1; c++) {
                if (this.grid[1][c] === 0) edges.push({ r: 1, c });
                if (this.grid[this.rows - 2][c] === 0) edges.push({ r: this.rows - 2, c });
            }
            const valid = edges.filter(e =>
                !(e.r === 1 && e.c === 1) && !(e.r === this.rows - 2 && e.c === this.cols - 2)
            );
            for (let i = 0; i < 3 && valid.length > 0; i++) {
                const idx = Math.floor(Math.random() * valid.length);
                this.fakeStarts.push(valid.splice(idx, 1)[0]);
            }
        }

        this.calculateLayout();
        this.updateHUD();
        setTimeout(() => this.saveGameState(), 500);
    }

    activatePowerup(type) {
        if (this.state !== 'PLAYING') return;
        
        const durations = { speed: 5, shield: 10, magnet: 6, reveal: 3, freeze: 4 };
        this.activePowerups[type] = durations[type];
        
        switch (type) {
            case 'speed':
                this.audio.play('speed_boost');
                this.particles.emitBurst(
                    this.offsetX + this.player.targetC * this.cellSize + this.cellSize / 2,
                    this.offsetY + this.player.targetR * this.cellSize + this.cellSize / 2,
                    '#00FFFF', 15, 4
                );
                break;
            case 'shield':
                this.audio.play('powerup');
                break;
            case 'magnet':
                this.audio.play('powerup');
                break;
            case 'reveal':
                this.audio.play('powerup');
                this.hintPath = [...this.solutionPath];
                this.hintTimer = 180;
                break;
            case 'freeze':
                this.audio.play('teleport');
                if (this.enemy) this.enemy.frozen = true;
                break;
        }
        
        this.achievements.stats.totalPowerups++;
        this.updateHUD();
    }

    startMemoryPhase() {
        let count = 3;
        const overlay = document.getElementById('memoryCountdown');
        const numEl = document.getElementById('memoryNumber');
        overlay.classList.add('active');
        numEl.textContent = count;
        this.audio.play('countdown');

        const interval = setInterval(() => {
            count--;
            if (count > 0) {
                numEl.textContent = count;
                this.audio.play('countdown');
            } else {
                clearInterval(interval);
                overlay.classList.remove('active');
                this.memoryPhase = true;
                this.showScreen('PLAYING');
            }
        }, 1000);
    }

    showTutorial(title, text) {
        document.getElementById('tutorialTitle').textContent = title;
        document.getElementById('tutorialText').textContent = text;
        this.showScreen('TUTORIAL');
    }

    dismissTutorial() {
        if (this.memoryMode) {
            this.startMemoryPhase();
        } else {
            this.showScreen('PLAYING');
        }
    }

    movePlayer(dr, dc) {
        if (this.state !== 'PLAYING') return;
        if (this.memoryPhase) return;
        if (this.moveCooldown > 0) return;

        const nr = this.player.targetR + dr;
        const nc = this.player.targetC + dc;

        if (nr < 0 || nr >= this.rows || nc < 0 || nc >= this.cols) return;

        if (this.grid[nr][nc] === 1) {
            this.audio.play('wall');
            this.shake.trigger(2, 10);
            if (this.vibration && navigator.vibrate) navigator.vibrate(50);
            return;
        }

        // Speed boost reduces cooldown
        if (this.activePowerups.speed > 0) {
            this.moveCooldown = 0.03;
        }

        this.player.targetR = nr;
        this.player.targetC = nc;
        this.audio.play('move');

        const trailPx = this.offsetX + nc * this.cellSize + this.cellSize / 2;
        const trailPy = this.offsetY + nr * this.cellSize + this.cellSize / 2;
        this.particles.emitTrail(trailPx, trailPy);

        if (!this.trail.find(t => t.r === nr && t.c === nc)) {
            this.trail.push({ r: nr, c: nc });
            this.saveGameState();
        }

        // Check hidden room discovery
        for (const room of this.hiddenRooms) {
            if (!room.discovered && nr === room.entranceR && nc === room.entranceC) {
                room.discovered = true;
                this.achievements.unlock('explorer');
                this.showAchievementPopup(this.achievements.achievements.explorer);
                this.particles.emitBurst(trailPx, trailPy, '#FFD700', 20, 5);
                this.audio.play('powerup');
            }
        }

        // Coin collection with combo (includes magnet effect)
        let collectedCoin = false;
        for (const coin of this.coins) {
            if (coin.collected) continue;
            
            const dist = this.activePowerups.magnet > 0 ? 3 : 0;
            const coinDist = Math.abs(coin.r - nr) + Math.abs(coin.c - nc);
            
            if (coinDist <= dist + 0.5) {
                coin.collected = true;
                this.coinsCollected++;
                this.combo++;
                this.comboTimer = 2;
                this.achievements.stats.totalCoins++;
                
                if (this.combo > this.achievements.stats.maxCombo) {
                    this.achievements.stats.maxCombo = this.combo;
                }
                
                const comboMultiplier = Math.min(this.combo, 10);
                const points = 50 * comboMultiplier;
                this.score += points;
                
                const px = this.offsetX + coin.c * this.cellSize + this.cellSize / 2;
                const py = this.offsetY + coin.r * this.cellSize + this.cellSize / 2;
                
                this.particles.emitBurst(px, py, '#FFD700', 8 + this.combo * 2, 3 + this.combo * 0.5);
                
                if (this.combo > 1) {
                    this.comboDisplay = `${this.combo}x COMBO! +${points}`;
                }
                
                this.audio.play('coin');
                collectedCoin = true;
            }
        }

        // Power-up collection
        const powerup = this.powerups.find(p => !p.collected && p.r === nr && p.c === nc);
        if (powerup) {
            powerup.collected = true;
            this.activatePowerup(powerup.type);
            this.particles.emitBurst(trailPx, trailPy, '#00FFFF', 12, 4);
            this.saveGameState();
        }

        const trap = this.traps.find(t => t.r === nr && t.c === nc);
        if (trap) {
            if (this.activePowerups.shield > 0) {
                this.activePowerups.shield = 0;
                this.particles.emitBurst(trailPx, trailPy, '#4488FF', 15, 5);
                this.audio.play('shield_hit');
            } else {
                this.hitTrap();
                return;
            }
        }

        if (this.enemy && this.enemy.r === nr && this.enemy.c === nc && !this.enemy.frozen) {
            if (this.activePowerups.shield > 0) {
                this.activePowerups.shield = 0;
                this.particles.emitBurst(trailPx, trailPy, '#4488FF', 15, 5);
                this.audio.play('shield_hit');
            } else {
                this.caughtByEnemy();
                return;
            }
        }

        if (this.deadEndWarning) {
            let wallCount = 0;
            for (const [ddr, ddc] of [[-1,0],[1,0],[0,-1],[0,1]]) {
                const wr = nr + ddr, wc = nc + ddc;
                if (wr < 0 || wr >= this.rows || wc < 0 || wc >= this.cols || this.grid[wr][wc] === 1) {
                    wallCount++;
                }
            }
            if (wallCount >= 3) {
                this.audio.play('deadend');
                this.shake.trigger(3, 15);
                if (this.vibration && navigator.vibrate) navigator.vibrate(100);
            }
        }

        if (nr === this.rows - 2 && nc === this.cols - 2) {
            this.winLevel();
        }
    }

    hitTrap() {
        this.lives--;
        this.audio.play('lose');
        this.shake.trigger(8, 30);
        if (this.vibration && navigator.vibrate) navigator.vibrate(200);

        this.combo = 0;
        this.comboTimer = 0;
        this.comboDisplay = '';

        if (this.lives <= 0) {
            this.gameOver('Killed by trap');
        } else {
            this.player.targetR = 1;
            this.player.targetC = 1;
            this.trail = [{ r: 1, c: 1 }];
        }
        this.updateHUD();
        this.saveGameState();
    }

    caughtByEnemy() {
        this.lives--;
        this.audio.play('lose');
        this.shake.trigger(10, 40);
        if (this.vibration && navigator.vibrate) navigator.vibrate(300);

        this.combo = 0;
        this.comboTimer = 0;
        this.comboDisplay = '';

        if (this.lives <= 0) {
            this.gameOver('Caught by sentinel');
        } else {
            this.player.targetR = 1;
            this.player.targetC = 1;
            this.trail = [{ r: 1, c: 1 }];
            this.enemy.r = this.rows - 3;
            this.enemy.c = this.cols - 3;
            this.enemy.x = this.enemy.c;
            this.enemy.y = this.enemy.r;
            this.enemy.frozen = false;
        }
        this.updateHUD();
        this.saveGameState();
    }

    updateEnemy() {
        if (!this.enemy || this.state !== 'PLAYING') return;
        if (this.enemy.frozen) return;

        const now = Date.now();
        if (now - this.lastEnemyMove < this.enemySpeed) return;
        this.lastEnemyMove = now;

        const path = MazeGenerator.findPath(this.grid, this.enemy, this.player);
        if (path.length > 1) {
            const next = path[1];
            this.enemy.r = next.r;
            this.enemy.c = next.c;

            if (this.enemy.r === this.player.targetR && this.enemy.c === this.player.targetC) {
                if (this.activePowerups.shield > 0) {
                    this.activePowerups.shield = 0;
                    this.audio.play('shield_hit');
                } else {
                    this.caughtByEnemy();
                }
            }
        }
    }

    useHint() {
        if (this.hints <= 0 || this.state !== 'PLAYING') return;
        this.hints--;
        this.score = Math.max(0, this.score - 100);
        this.audio.play('hint');

        this.hintPath = MazeGenerator.findPath(this.grid, { r: this.player.targetR, c: this.player.targetC }, { r: this.rows - 2, c: this.cols - 2 });
        this.hintTimer = 180;
        this.updateHUD();
        this.saveGameState();
    }

    toggleTrail() {
        this.showTrail = !this.showTrail;
        document.getElementById('btnTrail').classList.toggle('active', this.showTrail);
    }

    togglePause() {
        if (this.state === 'PLAYING') {
            this.saveGameState();
            this.showScreen('PAUSED');
        } else if (this.state === 'PAUSED') {
            this.showScreen('PLAYING');
        }
    }

    showAchievementPopup(achievement) {
        this.achievementPopup = achievement;
        this.popupTimer = 3;
    }

    winLevel() {
        this.state = 'LEVEL_COMPLETE';
        this.clearGameState();
        this.audio.play('win');
        
        if (this.isDaily) {
            this.progress.dailyCompleted = true;
            this.saveProgress();
        }
        
        if (this.currentLevel === 0) {
            this.endlessCount++;
            if (this.endlessCount > this.achievements.stats.maxEndlessLevel) {
                this.achievements.stats.maxEndlessLevel = this.endlessCount;
            }
        }

        const timeBonus = Math.max(0, Math.floor((this.maxTime - this.elapsedTime) * 10));
        this.score += timeBonus;
        const parTime = this.maxTime * 0.5;
        let stars = 1;
        if (this.elapsedTime <= parTime) stars = 2;
        if (this.elapsedTime <= parTime && this.hints === 3 && this.coinsCollected === this.totalCoins) stars = 3;

        if (this.currentLevel > 0) {
            const existing = this.progress.levels[this.currentLevel];
            if (!existing || this.score > existing.score) {
                this.progress.levels[this.currentLevel] = {
                    score: this.score,
                    stars,
                    time: this.elapsedTime
                };
            }
            if (this.currentLevel >= this.progress.highestLevel && this.currentLevel < 12) {
                this.progress.highestLevel = this.currentLevel + 1;
            }
            if (this.currentLevel === 12 && !this.progress.endlessUnlocked) {
                this.progress.endlessUnlocked = true;
            }
        }
        
        this.achievements.stats.totalLevelsCompleted++;
        if (stars === 3) this.achievements.stats.perfectLevels++;
        this.achievements.stats.gamesPlayed++;
        
        // Check achievements
        const newAchievements = this.achievements.checkAchievements(this);
        if (newAchievements.length > 0) {
            this.showAchievementPopup(newAchievements[0]);
            this.audio.play('achievement');
        }
        
        this.saveProgress();

        this.addToLeaderboard(this.score, this.currentLevel);

        document.getElementById('lcScore').textContent = this.score;
        document.getElementById('lcTime').textContent = this.elapsedTime.toFixed(1) + 's';
        document.getElementById('lcCoins').textContent = `${this.coinsCollected}/${this.totalCoins}`;

        document.querySelectorAll('.star').forEach((s, i) => {
            s.classList.toggle('earned', i < stars);
        });

        const nextBtn = document.getElementById('btnNextLevel');
        if (this.isDaily) {
            nextBtn.textContent = 'BACK TO MENU';
            nextBtn.onclick = () => this.quitToMenu();
        } else if (this.currentLevel >= 12) {
            nextBtn.textContent = 'ENDLESS MODE';
        } else {
            nextBtn.textContent = 'NEXT LEVEL';
        }

        this.showScreen('LEVEL_COMPLETE');
    }

    gameOver(reason) {
        this.state = 'GAME_OVER';
        this.clearGameState();
        this.audio.play('lose');

        this.achievements.stats.gamesPlayed++;

        document.getElementById('goTitle').textContent = this.isDaily ? 'DAILY CHALLENGE FAILED' : 'PROTOCOL FAILED';
        document.getElementById('goReason').textContent = reason;
        document.getElementById('goScore').textContent = this.score;
        document.getElementById('goTime').textContent = this.elapsedTime.toFixed(1) + 's';
        document.getElementById('goCoins').textContent = `${this.coinsCollected}/${this.totalCoins}`;

        this.showScreen('GAME_OVER');
    }

    restartLevel() {
        if (this.isDaily) {
            this.startDailyChallenge();
        } else if (this.currentLevel === 0) {
            this.startEndless();
        } else {
            this.startLevel(this.currentLevel);
        }
    }

    nextLevel() {
        if (this.currentLevel >= 12) {
            this.startEndless();
        } else {
            this.startLevel(this.currentLevel + 1);
        }
    }

    quitToMenu() {
        this.clearGameState();
        this.isDaily = false;
        this.showScreen('MENU');
    }

    addToLeaderboard(score, level) {
        const entry = {
            name: 'Player',
            score,
            level: this.isDaily ? 'Daily' : level,
            date: Date.now()
        };
        this.leaderboard.push(entry);
        this.leaderboard.sort((a, b) => b.score - a.score);
        this.leaderboard = this.leaderboard.slice(0, 50);
        this.saveLeaderboard();
    }

    showLeaderboard() {
        this.showScreen('LEADERBOARD');
    }

    renderLeaderboard(tab) {
        const tbody = document.getElementById('lbBody');
        tbody.innerHTML = '';

        let data = [];
        if (tab === 'global') {
            const names = ['Neon', 'Cipher', 'Vortex', 'Pulse', 'Glitch', 'Zero', 'Byte', 'Pixel', 'Flux', 'Nova'];
            data = [...this.leaderboard];
            for (let i = 0; i < 10; i++) {
                data.push({
                    name: names[i] + '_' + Math.floor(Math.random() * 99),
                    score: 5000 + Math.floor(Math.random() * 15000),
                    level: 1 + Math.floor(Math.random() * 12)
                });
            }
            data.sort((a, b) => b.score - a.score);
            data = data.slice(0, 20);
        } else {
            data = this.leaderboard.slice(0, 20);
        }

        data.forEach((entry, i) => {
            const row = document.createElement('tr');
            row.innerHTML = `
                <td>${i + 1}</td>
                <td>${entry.name}</td>
                <td>${entry.level}</td>
                <td>${entry.score.toLocaleString()}</td>
            `;
            tbody.appendChild(row);
        });

        const playerScore = this.leaderboard.length > 0 ? Math.max(...this.leaderboard.map(e => e.score)) : 0;
        document.getElementById('lbPlayerScore').textContent = playerScore.toLocaleString();
    }

    updateHUD() {
        document.getElementById('timerDisplay').textContent = Math.ceil(this.timer);
        document.getElementById('timerDisplay').classList.toggle('danger', this.timer <= 10);
        document.getElementById('levelDisplay').textContent = 
            this.isDaily ? 'Daily Challenge' : 
            this.currentLevel === 0 ? 'Endless' : 
            `Level ${this.currentLevel}`;
        document.getElementById('scoreDisplay').textContent = this.score.toString().padStart(4, '0');
        document.getElementById('hintCount').textContent = this.hints;

        let hearts = '';
        for (let i = 0; i < 3; i++) hearts += i < this.lives ? '❤' : '<span class="lost">❤</span>';
        document.getElementById('livesDisplay').innerHTML = hearts;
    }

    update(dt) {
        if (this.state !== 'PLAYING') return;

        this.elapsedTime += dt;
        this.timer -= dt;
        if (this.timer <= 0) {
            this.timer = 0;
            this.gameOver('Time expired');
            return;
        }

        // Score decay (slower with more time left)
        if (this.score > 0 && Math.floor(this.elapsedTime * 10) % 10 === 0) {
            this.score = Math.max(0, this.score - 1);
        }

        // Movement cooldown
        if (this.moveCooldown > 0) {
            this.moveCooldown -= dt;
        }

        const lerpSpeed = 12 * dt;
        this.player.x += (this.player.targetC - this.player.x) * lerpSpeed;
        this.player.y += (this.player.targetR - this.player.y) * lerpSpeed;

        // Update power-up timers
        for (const type in this.activePowerups) {
            if (this.activePowerups[type] > 0) {
                this.activePowerups[type] -= dt;
                if (this.activePowerups[type] <= 0) {
                    this.activePowerups[type] = 0;
                    if (type === 'freeze' && this.enemy) {
                        this.enemy.frozen = false;
                    }
                    if (type === 'speed') {
                        this.enemySpeed = this.baseEnemySpeed;
                    }
                }
            }
        }

        // Apply speed boost to enemy speed
        if (this.activePowerups.speed > 0) {
            this.enemySpeed = this.baseEnemySpeed * 0.5;
        } else {
            this.enemySpeed = this.baseEnemySpeed;
        }

        this.updateEnemy();

        if (this.hintTimer > 0) {
            this.hintTimer--;
            if (this.hintTimer <= 0) this.hintPath = [];
        }

        // Combo timer
        if (this.comboTimer > 0) {
            this.comboTimer -= dt;
            if (this.comboTimer <= 0) {
                this.combo = 0;
                this.comboDisplay = '';
            }
        }

        // Achievement popup timer
        if (this.popupTimer > 0) {
            this.popupTimer -= dt;
            if (this.popupTimer <= 0) {
                this.achievementPopup = null;
            }
        }

        this.particles.update();
        this.shake.update();
        this.updateHUD();
    }

    draw() {
        const ctx = this.ctx;
        const W = this.canvas.width;
        const H = this.canvas.height;

        ctx.fillStyle = '#0F0F1A';
        ctx.fillRect(0, 0, W, H);

        if (this.state === 'MENU') return;

        const shake = this.shake.getOffset();
        ctx.save();
        ctx.translate(shake.x, shake.y);

        const cs = this.cellSize;
        const ox = this.offsetX;
        const oy = this.offsetY;

        for (let r = 0; r < this.rows; r++) {
            for (let c = 0; c < this.cols; c++) {
                const x = ox + c * cs;
                const y = oy + r * cs;

                // Show revealed areas with reveal power-up
                const showCell = !this.fogMode || 
                    Math.abs(r - this.player.targetR) + Math.abs(c - this.player.targetC) <= (this.activePowerups.reveal > 0 ? this.fogRadius * 2 : this.fogRadius);
                
                if (!showCell && this.state === 'PLAYING') continue;

                if (this.memoryPhase && this.state === 'PLAYING') {
                    const visited = this.trail.find(t => t.r === r && t.c === c);
                    if (!visited) continue;
                }

                if (this.grid[r][c] === 1) {
                    ctx.fillStyle = '#1E1E30';
                    ctx.fillRect(x, y, cs + 0.5, cs + 0.5);
                    
                    ctx.fillStyle = 'rgba(255, 255, 255, 0.015)';
                    if ((r + c) % 2 === 0) {
                        ctx.fillRect(x, y, cs / 2, cs / 2);
                        ctx.fillRect(x + cs / 2, y + cs / 2, cs / 2, cs / 2);
                    }
                    
                    const bevelGradTop = ctx.createLinearGradient(x, y, x, y + cs * 0.3);
                    bevelGradTop.addColorStop(0, 'rgba(255, 255, 255, 0.06)');
                    bevelGradTop.addColorStop(1, 'rgba(255, 255, 255, 0)');
                    ctx.fillStyle = bevelGradTop;
                    ctx.fillRect(x, y, cs, cs * 0.3);
                    
                    const bevelGradLeft = ctx.createLinearGradient(x, y, x + cs * 0.3, y);
                    bevelGradLeft.addColorStop(0, 'rgba(255, 255, 255, 0.04)');
                    bevelGradLeft.addColorStop(1, 'rgba(255, 255, 255, 0)');
                    ctx.fillStyle = bevelGradLeft;
                    ctx.fillRect(x, y, cs * 0.3, cs);
                    
                    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
                    ctx.fillRect(x, y + cs - 2, cs, 2);
                    ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
                    ctx.fillRect(x + cs - 2, y, 2, cs);
                    
                    ctx.strokeStyle = 'rgba(0, 255, 136, 0.03)';
                    ctx.lineWidth = 1;
                    ctx.strokeRect(x + 0.5, y + 0.5, cs - 1, cs - 1);
                } else {
                    // Hidden rooms get a subtle gold tint
                    let isHiddenRoom = false;
                    for (const room of this.hiddenRooms) {
                        if (r >= room.r && r < room.r + 3 && c >= room.c && c < room.c + 3) {
                            isHiddenRoom = true;
                            break;
                        }
                    }
                    
                    ctx.fillStyle = isHiddenRoom ? 'rgba(255, 215, 0, 0.08)' : '#0F0F1A';
                    ctx.fillRect(x, y, cs + 0.5, cs + 0.5);

                    if (this.showTrail && this.trail.find(t => t.r === r && t.c === c)) {
                        ctx.fillStyle = 'rgba(0, 255, 136, 0.15)';
                        ctx.fillRect(x, y, cs + 0.5, cs + 0.5);
                    }

                    if (this.hintPath.find(p => p.r === r && p.c === c)) {
                        const alpha = 0.3 + 0.4 * (this.hintTimer / 180);
                        ctx.fillStyle = `rgba(0, 255, 136, ${alpha})`;
                        ctx.fillRect(x, y, cs + 0.5, cs + 0.5);
                    }
                }
            }
        }

        // Start position
        if (!this.memoryPhase || this.trail.find(t => t.r === 1 && t.c === 1)) {
            const sx = ox + cs * 0.1;
            const sy = oy + cs * 0.1;
            const grad = ctx.createRadialGradient(
                ox + cs * 0.5, oy + cs * 0.5, cs * 0.05,
                ox + cs * 0.5, oy + cs * 0.5, cs * 0.5
            );
            grad.addColorStop(0, 'rgba(0, 255, 136, 0.4)');
            grad.addColorStop(1, 'rgba(0, 255, 136, 0)');
            ctx.fillStyle = grad;
            ctx.fillRect(ox - cs * 0.1, oy - cs * 0.1, cs * 1.2, cs * 1.2);
            
            ctx.fillStyle = '#00FF88';
            ctx.shadowColor = '#00FF88';
            ctx.shadowBlur = 15;
            ctx.fillRect(sx, sy, cs * 0.8, cs * 0.8);
            ctx.shadowBlur = 0;
        }

        // Goal with portal effect
        const goalR = this.rows - 2;
        const goalC = this.cols - 2;
        if (!this.memoryPhase || this.trail.find(t => t.r === goalR && t.c === goalC)) {
            const gx = ox + goalC * cs + cs / 2;
            const gy = oy + goalR * cs + cs / 2;
            const pulse = 0.7 + 0.3 * Math.sin(Date.now() / 300);
            
            for (let i = 3; i >= 0; i--) {
                const radius = cs * (0.2 + i * 0.12) * pulse;
                ctx.fillStyle = `rgba(255, 0, 85, ${0.15 - i * 0.03})`;
                ctx.beginPath();
                ctx.arc(gx, gy, radius, 0, Math.PI * 2);
                ctx.fill();
            }
            
            const gradient = ctx.createRadialGradient(gx, gy, 0, gx, gy, cs * 0.4 * pulse);
            gradient.addColorStop(0, '#FFFFFF');
            gradient.addColorStop(0.3, '#FF4488');
            gradient.addColorStop(1, '#FF0055');
            ctx.fillStyle = gradient;
            ctx.shadowColor = '#FF0055';
            ctx.shadowBlur = 30 * pulse;
            ctx.beginPath();
            ctx.arc(gx, gy, cs * 0.3 * pulse, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;
            
            const time = Date.now() / 1000;
            for (let i = 0; i < 4; i++) {
                const angle = time * 2 + (Math.PI * 2 / 4) * i;
                const px = gx + Math.cos(angle) * cs * 0.45 * pulse;
                const py = gy + Math.sin(angle) * cs * 0.45 * pulse;
                ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
                ctx.beginPath();
                ctx.arc(px, py, 2.5, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        for (const fs of this.fakeStarts) {
            if (!this.memoryPhase || this.trail.find(t => t.r === fs.r && t.c === fs.c)) {
                ctx.fillStyle = '#00FF88';
                ctx.globalAlpha = 0.5;
                ctx.fillRect(ox + fs.c * cs + cs * 0.15, oy + fs.r * cs + cs * 0.15, cs * 0.7, cs * 0.7);
                ctx.globalAlpha = 1;
            }
        }

        // Power-ups (before coins for layering)
        for (const powerup of this.powerups) {
            if (powerup.collected) continue;
            const visible = !this.fogMode || Math.abs(powerup.r - this.player.targetR) + Math.abs(powerup.c - this.player.targetC) <= this.fogRadius;
            const memVisible = !this.memoryPhase || this.trail.find(t => t.r === powerup.r && t.c === powerup.c);
            if (!visible || !memVisible) continue;

            const bob = Math.sin(Date.now() / 350 + powerup.r + powerup.c) * cs * 0.06;
            const cx = ox + powerup.c * cs + cs / 2;
            const cy = oy + powerup.r * cs + cs / 2 + bob;
            
            let color, icon;
            switch (powerup.type) {
                case 'speed': color = '#00FFFF'; icon = '⚡'; break;
                case 'shield': color = '#4488FF'; icon = '🛡️'; break;
                case 'magnet': color = '#FF44FF'; icon = '🧲'; break;
                case 'reveal': color = '#FFFF00'; icon = '👁️'; break;
                case 'freeze': color = '#88CCFF'; icon = '❄️'; break;
            }
            
            ctx.fillStyle = color;
            ctx.shadowColor = color;
            ctx.shadowBlur = 12;
            ctx.beginPath();
            ctx.arc(cx, cy, cs * 0.22, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;
            
            ctx.fillStyle = '#FFFFFF';
            ctx.font = `${cs * 0.4}px Arial`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(icon, cx, cy);
            ctx.textAlign = 'start';
            ctx.textBaseline = 'alphabetic';
        }

        // Coins
        for (const coin of this.coins) {
            if (coin.collected) continue;
            const visible = !this.fogMode || Math.abs(coin.r - this.player.targetR) + Math.abs(coin.c - this.player.targetC) <= this.fogRadius;
            const memVisible = !this.memoryPhase || this.trail.find(t => t.r === coin.r && t.c === coin.c);
            if (!visible || !memVisible) continue;

            const bob = Math.sin(Date.now() / 300 + coin.r + coin.c) * cs * 0.08;
            const cx = ox + coin.c * cs + cs / 2;
            const cy = oy + coin.r * cs + cs / 2 + bob;

            ctx.fillStyle = '#FFD700';
            ctx.shadowColor = '#FFD700';
            ctx.shadowBlur = 10;
            ctx.beginPath();
            ctx.arc(cx, cy, cs * 0.18, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;
        }

        // Traps
        for (const trap of this.traps) {
            const visible = !this.fogMode || Math.abs(trap.r - this.player.targetR) + Math.abs(trap.c - this.player.targetC) <= this.fogRadius;
            const memVisible = !this.memoryPhase || this.trail.find(t => t.r === trap.r && t.c === trap.c);
            if (!visible || !memVisible) continue;

            const tx = ox + trap.c * cs + cs / 2;
            const ty = oy + trap.r * cs + cs / 2;

            ctx.fillStyle = '#FFFFFF';
            ctx.strokeStyle = '#FF0055';
            ctx.lineWidth = 2;
            this.drawStar(ctx, tx, ty, 5, cs * 0.22, cs * 0.12);
            ctx.fill();
            ctx.stroke();
        }

        // Enemy
        if (this.enemy) {
            const visible = !this.fogMode || Math.abs(this.enemy.r - this.player.targetR) + Math.abs(this.enemy.c - this.player.targetC) <= this.fogRadius;
            const memVisible = !this.memoryPhase || this.trail.find(t => t.r === this.enemy.r && t.c === this.enemy.c);
            if (visible && memVisible) {
                const ex = ox + this.enemy.c * cs + cs / 2;
                const ey = oy + this.enemy.r * cs + cs / 2;
                const rot = this.enemy.frozen ? 0 : Date.now() / 500;

                ctx.save();
                ctx.translate(ex, ey);
                ctx.rotate(rot);
                ctx.fillStyle = this.enemy.frozen ? '#88CCFF' : '#FF0055';
                ctx.shadowColor = this.enemy.frozen ? '#88CCFF' : '#FF0055';
                ctx.shadowBlur = 20;
                ctx.beginPath();
                const size = cs * 0.3;
                ctx.moveTo(0, -size);
                ctx.lineTo(size, 0);
                ctx.lineTo(0, size);
                ctx.lineTo(-size, 0);
                ctx.closePath();
                ctx.fill();
                ctx.restore();
                ctx.shadowBlur = 0;

                if (this.enemy.frozen) {
                    ctx.fillStyle = 'rgba(136, 204, 255, 0.3)';
                    ctx.beginPath();
                    ctx.arc(ex, ey, cs * 0.4, 0, Math.PI * 2);
                    ctx.fill();
                }
            }
        }

        // Player
        const px = ox + this.player.x * cs + cs / 2;
        const py = oy + this.player.y * cs + cs / 2;
        const playerPulse = 1 + 0.05 * Math.sin(Date.now() / 200);

        // Shield effect
        if (this.activePowerups.shield > 0) {
            const shieldPulse = 0.8 + 0.2 * Math.sin(Date.now() / 150);
            ctx.strokeStyle = `rgba(68, 136, 255, ${0.6 * shieldPulse})`;
            ctx.lineWidth = 3;
            ctx.shadowColor = '#4488FF';
            ctx.shadowBlur = 15;
            ctx.beginPath();
            ctx.arc(px, py, cs * 0.5, 0, Math.PI * 2);
            ctx.stroke();
            ctx.shadowBlur = 0;
        }

        // Speed trail
        if (this.activePowerups.speed > 0) {
            ctx.fillStyle = 'rgba(0, 255, 255, 0.15)';
            ctx.beginPath();
            ctx.arc(px, py, cs * 0.4, 0, Math.PI * 2);
            ctx.fill();
        }

        const playerGlow = ctx.createRadialGradient(px, py, cs * 0.1, px, py, cs * 0.5);
        playerGlow.addColorStop(0, 'rgba(0, 255, 136, 0.3)');
        playerGlow.addColorStop(1, 'rgba(0, 255, 136, 0)');
        ctx.fillStyle = playerGlow;
        ctx.beginPath();
        ctx.arc(px, py, cs * 0.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#00FF88';
        ctx.shadowColor = '#00FF88';
        ctx.shadowBlur = 15;
        ctx.beginPath();
        ctx.arc(px, py, cs * 0.28 * playerPulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.shadowBlur = 0;

        // Combo display
        if (this.comboDisplay && this.combo > 1) {
            const comboAlpha = Math.min(1, this.comboTimer);
            ctx.fillStyle = `rgba(255, 215, 0, ${comboAlpha})`;
            ctx.font = `bold ${cs * 0.5}px 'Orbitron', sans-serif`;
            ctx.textAlign = 'center';
            ctx.shadowColor = 'rgba(255, 215, 0, 0.5)';
            ctx.shadowBlur = 10;
            ctx.fillText(this.comboDisplay, px, py - cs * 0.6);
            ctx.shadowBlur = 0;
            ctx.textAlign = 'start';
        }

        // Achievement popup
        if (this.achievementPopup && this.popupTimer > 0) {
            const popupAlpha = Math.min(1, this.popupTimer);
            const popupY = 80 + (1 - popupAlpha) * 50;
            
            ctx.fillStyle = `rgba(26, 26, 46, ${popupAlpha * 0.95})`;
            ctx.strokeStyle = `rgba(255, 215, 0, ${popupAlpha})`;
            ctx.lineWidth = 2;
            
            const pw = 280;
            const ph = 70;
            const px2 = W / 2 - pw / 2;
            const py2 = popupY;
            
            ctx.beginPath();
            ctx.roundRect(px2, py2, pw, ph, 10);
            ctx.fill();
            ctx.stroke();
            
            ctx.fillStyle = `rgba(255, 255, 255, ${popupAlpha})`;
            ctx.font = "bold 0.9rem 'Orbitron', sans-serif";
            ctx.textAlign = 'center';
            ctx.fillText('🏆 ACHIEVEMENT UNLOCKED!', W / 2, py2 + 25);
            
            ctx.fillStyle = `rgba(255, 215, 0, ${popupAlpha})`;
            ctx.font = "0.85rem 'Inter', sans-serif";
            ctx.fillText(`${this.achievementPopup.icon} ${this.achievementPopup.name}`, W / 2, py2 + 50);
            ctx.textAlign = 'start';
        }

        this.particles.draw(ctx);
        ctx.restore();
    }

    drawStar(ctx, cx, cy, spikes, outerRadius, innerRadius) {
        let rot = Math.PI / 2 * 3;
        const step = Math.PI / spikes;
        ctx.beginPath();
        ctx.moveTo(cx, cy - outerRadius);
        for (let i = 0; i < spikes; i++) {
            ctx.lineTo(cx + Math.cos(rot) * outerRadius, cy + Math.sin(rot) * outerRadius);
            rot += step;
            ctx.lineTo(cx + Math.cos(rot) * innerRadius, cy + Math.sin(rot) * innerRadius);
            rot += step;
        }
        ctx.lineTo(cx, cy - outerRadius);
        ctx.closePath();
    }

    loop(timestamp) {
        const dt = Math.min((timestamp - this.lastTime) / 1000, 0.05);
        this.lastTime = timestamp;

        this.update(dt);
        this.draw();

        requestAnimationFrame((t) => this.loop(t));
    }
}

// ===== POLYFILL roundRect =====
if (!CanvasRenderingContext2D.prototype.roundRect) {
    CanvasRenderingContext2D.prototype.roundRect = function(x, y, w, h, r) {
        if (typeof r === 'number') r = { tl: r, tr: r, br: r, bl: r };
        this.beginPath();
        this.moveTo(x + r.tl, y);
        this.lineTo(x + w - r.tr, y);
        this.quadraticCurveTo(x + w, y, x + w, y + r.tr);
        this.lineTo(x + w, y + h - r.br);
        this.quadraticCurveTo(x + w, y + h, x + w - r.br, y + h);
        this.lineTo(x + r.bl, y + h);
        this.quadraticCurveTo(x, y + h, x, y + h - r.bl);
        this.lineTo(x, y + r.tl);
        this.quadraticCurveTo(x, y, x + r.tl, y);
        this.closePath();
        return this;
    };
}

// ===== INITIALIZE =====
window.addEventListener('DOMContentLoaded', () => {
    window.game = new GameEngine();
});