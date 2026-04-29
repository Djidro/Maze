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

// ===== GAME ENGINE =====
class GameEngine {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.audio = new AudioSystem();
        this.particles = new ParticleSystem();
        this.shake = new ScreenShake();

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
        const defaults = { levels: {}, highestLevel: 1, endlessUnlocked: false };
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
            solutionPath: this.solutionPath.map(p => ({ ...p })),
            showTrail: this.showTrail,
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
            this.currentLevel = savedState.level;
            this.grid = savedState.grid;
            this.rows = savedState.rows;
            this.cols = savedState.cols;
            this.player = { r: savedState.player.r, c: savedState.player.c, x: savedState.player.c, y: savedState.player.r, targetR: savedState.player.r, targetC: savedState.player.c };
            this.enemy = savedState.enemy ? { r: savedState.enemy.r, c: savedState.enemy.c, x: savedState.enemy.c, y: savedState.enemy.r } : null;
            this.coins = savedState.coins;
            this.traps = savedState.traps;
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
            this.solutionPath = savedState.solutionPath;
            this.showTrail = savedState.showTrail;
            this.hintPath = [];
            this.hintTimer = 0;
            this.calculateLayout();
            this.updateHUD();
            this.showScreen('PLAYING');
        } else {
            this.clearGameState();
        }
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
            endlessEl.innerHTML = '<button id="btnEndless" class="btn-primary" style="min-width:200px;">▶ ENDLESS MODE</button>';
            endlessEl.classList.add('unlocked');
            document.getElementById('btnEndless').addEventListener('click', () => this.startEndless());
        }
    }

    
getLevelData() {
    return {
        1:  { size: 11, enemy: false, traps: 0, time: 90,  mode: 'standard', coins: 3 },
        2:  { size: 13, enemy: true,  enemySpeed: 1200, traps: 0, time: 90,  mode: 'standard', coins: 4 },
        3:  { size: 15, enemy: true,  enemySpeed: 1000, traps: 1, time: 90,  mode: 'standard', coins: 4 },
        4:  { size: 13, enemy: false, traps: 0, time: 90,  mode: 'fog',      fogRadius: 4, coins: 3 },
        5:  { size: 15, enemy: false, traps: 0, time: 90,  mode: 'multi',     coins: 5 },
        6:  { size: 17, enemy: false, traps: 2, time: 90,  mode: 'standard', coins: 5 },
        7:  { size: 19, enemy: true,  enemySpeed: 700,  traps: 2, time: 100, mode: 'standard', coins: 6 },
        8:  { size: 17, enemy: false, traps: 2, time: 80,  mode: 'standard', coins: 4 },
        9:  { size: 21, enemy: true,  enemySpeed: 800,  traps: 2, time: 120, mode: 'fog',      fogRadius: 5, coins: 6 },
        10: { size: 25, enemy: false, traps: 3, time: 130, mode: 'standard', coins: 8 },
        11: { size: 25, enemy: true,  enemySpeed: 600,  traps: 3, time: 130, mode: 'standard', coins: 8 },
        12: { size: 31, enemy: true,  enemySpeed: 700,  traps: 3, time: 180, mode: 'fog',      fogRadius: 6, coins: 10 }
    };
}
    startLevel(levelNum) {
        this.currentLevel = levelNum;
        const data = this.getLevelData()[levelNum];
        this.initGame(data);

        if (levelNum === 1) {
            this.showTutorial('Welcome', 'Use Arrow Keys or WASD to move. Reach the red goal to complete the level!');
        } else if (data.mode === 'fog') {
            this.showTutorial('Fog Mode', 'Visibility is limited! Only nearby cells are visible. Navigate carefully!');
        } else if (data.mode === 'memory') {
            this.showTutorial('Memory Mode', 'The maze will be visible for 3 seconds, then hidden. Remember the path!');
        } else if (data.mode === 'multi') {
            this.showTutorial('Multi-Entry', 'Multiple start points! Only one leads to the exit. Choose wisely!');
        } else if (data.enemy && !this.getLevelData()[levelNum - 1]?.enemy) {
            this.showTutorial('Warning!', 'A sentinel patrols the maze! Avoid it at all costs!');
        } else {
            this.showScreen('PLAYING');
        }
    }

    startEndless() {
        this.currentLevel = 0;
        this.endlessCount = this.endlessCount || 0;
        const size = 21 + Math.floor(Math.random() * 10) * 2 + 1;
        const enemySpeed = Math.max(300, 800 - this.endlessCount * 50);
        const traps = Math.min(15, 3 + this.endlessCount);
        this.initGame({
            size, enemy: true, enemySpeed, traps,
            time: 60 + Math.floor(size / 5), mode: Math.random() > 0.7 ? 'fog' : 'standard',
            fogRadius: 3, coins: 5 + Math.floor(size / 5)
        });
        this.showScreen('PLAYING');
    }

    initGame(data) {
    this.saveGameState();
    
    const diff = this.settings.difficulty;
    // Maze size stays identical across all difficulties
    let time = data.time;
    let enemySpeed = data.enemySpeed || 600;
    let fogRadius = data.fogRadius || 3;
    let trapsCount = data.traps || 0;

    // ---- Difficulty scaling (no size change) ----
    if (diff === 'easy') {
        time = Math.floor(time * 1.5);          // 50% more time
        enemySpeed = Math.floor(enemySpeed * 1.5); // slower enemy
        fogRadius += 2;                         // wider visibility
        trapsCount = Math.max(0, trapsCount - 2);
    } else if (diff === 'hard') {
        time = Math.floor(time * 0.85);         // 15% less time (instead of 25%)
        enemySpeed = Math.floor(enemySpeed * 0.7); // faster enemy
        fogRadius = Math.max(1, fogRadius - 1);    // narrower visibility
        trapsCount += 2;                        // more traps
    }

    const size = data.size;                     // always use the level's original size
    const maze = MazeGenerator.generate(size);
    this.grid = maze.grid;
    this.rows = maze.rows;
    this.cols = maze.cols;

    this.player = { r: 1, c: 1, x: 1, y: 1, targetR: 1, targetC: 1 };
    this.enemy = null;
    this.coins = [];
    this.traps = [];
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

    this.fogMode = data.mode === 'fog';
    this.fogRadius = fogRadius;
    this.memoryMode = data.mode === 'memory';
    this.memoryPhase = false;
    this.multiEntry = data.mode === 'multi';
    this.fakeStarts = [];

    this.enemySpeed = enemySpeed;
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

    if (data.enemy) {
        const er = this.rows - 3;
        const ec = this.cols - 3;
        this.enemy = { r: er, c: ec, x: ec, y: er };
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

        const nr = this.player.targetR + dr;
        const nc = this.player.targetC + dc;

        if (nr < 0 || nr >= this.rows || nc < 0 || nc >= this.cols) return;

        if (this.grid[nr][nc] === 1) {
            this.audio.play('wall');
            this.shake.trigger(2, 10);
            if (this.vibration && navigator.vibrate) navigator.vibrate(50);
            return;
        }

        this.player.targetR = nr;
        this.player.targetC = nc;
        this.audio.play('move');

        if (!this.trail.find(t => t.r === nr && t.c === nc)) {
            this.trail.push({ r: nr, c: nc });
            this.saveGameState();
        }

        const coin = this.coins.find(c => !c.collected && c.r === nr && c.c === nc);
        if (coin) {
            coin.collected = true;
            this.coinsCollected++;
            this.score += 50;
            this.audio.play('coin');
            const px = this.offsetX + nc * this.cellSize + this.cellSize / 2;
            const py = this.offsetY + nr * this.cellSize + this.cellSize / 2;
            this.particles.emit(px, py, '#FFD700', 10, 4);
            this.saveGameState();
        }

        const trap = this.traps.find(t => t.r === nr && t.c === nc);
        if (trap) {
            this.hitTrap();
            return;
        }

        if (this.enemy && this.enemy.r === nr && this.enemy.c === nc) {
            this.caughtByEnemy();
            return;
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
        }
        this.updateHUD();
        this.saveGameState();
    }

    updateEnemy() {
        if (!this.enemy || this.state !== 'PLAYING') return;

        const now = Date.now();
        if (now - this.lastEnemyMove < this.enemySpeed) return;
        this.lastEnemyMove = now;

        const path = MazeGenerator.findPath(this.grid, this.enemy, this.player);
        if (path.length > 1) {
            const next = path[1];
            this.enemy.r = next.r;
            this.enemy.c = next.c;

            if (this.enemy.r === this.player.targetR && this.enemy.c === this.player.targetC) {
                this.caughtByEnemy();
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

    winLevel() {
        this.state = 'LEVEL_COMPLETE';
        this.clearGameState();
        this.audio.play('win');
        if (this.currentLevel === 0) this.endlessCount++;

        const timeBonus = Math.max(0, Math.floor((this.maxTime - this.elapsedTime) * 10));
        this.score += timeBonus;
        const parTime = this.maxTime * 0.5;
        let stars = 1;
        if (this.elapsedTime <= parTime) stars = 2;
        if (this.elapsedTime <= parTime && this.hints === 3 && this.coinsCollected === this.totalCoins) stars = 3;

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
        this.saveProgress();

        this.addToLeaderboard(this.score, this.currentLevel);

        document.getElementById('lcScore').textContent = this.score;
        document.getElementById('lcTime').textContent = this.elapsedTime.toFixed(1) + 's';
        document.getElementById('lcCoins').textContent = `${this.coinsCollected}/${this.totalCoins}`;

        document.querySelectorAll('.star').forEach((s, i) => {
            s.classList.toggle('earned', i < stars);
        });

        const nextBtn = document.getElementById('btnNextLevel');
        if (this.currentLevel >= 12) {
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

        document.getElementById('goTitle').textContent = 'PROTOCOL FAILED';
        document.getElementById('goReason').textContent = reason;
        document.getElementById('goScore').textContent = this.score;
        document.getElementById('goTime').textContent = this.elapsedTime.toFixed(1) + 's';
        document.getElementById('goCoins').textContent = `${this.coinsCollected}/${this.totalCoins}`;

        this.showScreen('GAME_OVER');
    }

    restartLevel() {
        if (this.currentLevel === 0) {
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
        this.showScreen('MENU');
    }

    addToLeaderboard(score, level) {
        const entry = {
            name: 'Player',
            score,
            level,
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
        document.getElementById('levelDisplay').textContent = this.currentLevel === 0 ? 'Endless' : `Level ${this.currentLevel}`;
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

        if (this.score > 0 && Math.floor(this.elapsedTime * 10) % 10 === 0) {
            this.score = Math.max(0, this.score - 1);
        }

        const lerpSpeed = 12 * dt;
        this.player.x += (this.player.targetC - this.player.x) * lerpSpeed;
        this.player.y += (this.player.targetR - this.player.y) * lerpSpeed;

        this.updateEnemy();

        if (this.hintTimer > 0) {
            this.hintTimer--;
            if (this.hintTimer <= 0) this.hintPath = [];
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

                if (this.fogMode && this.state === 'PLAYING') {
                    const dist = Math.abs(r - this.player.targetR) + Math.abs(c - this.player.targetC);
                    if (dist > this.fogRadius) continue;
                }

                if (this.memoryPhase && this.state === 'PLAYING') {
                    const visited = this.trail.find(t => t.r === r && t.c === c);
                    if (!visited) continue;
                }

                if (this.grid[r][c] === 1) {
                    ctx.fillStyle = '#2A2A40';
                    ctx.fillRect(x, y, cs + 0.5, cs + 0.5);
                    ctx.fillStyle = '#3A3A50';
                    ctx.fillRect(x, y, cs + 0.5, 2);
                    ctx.fillRect(x, y, 2, cs + 0.5);
                } else {
                    ctx.fillStyle = '#0F0F1A';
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

        if (!this.memoryPhase || this.trail.find(t => t.r === 1 && t.c === 1)) {
            ctx.fillStyle = '#00FF88';
            ctx.shadowColor = '#00FF88';
            ctx.shadowBlur = 15;
            ctx.fillRect(ox + cs * 0.1, oy + cs * 0.1, cs * 0.8, cs * 0.8);
            ctx.shadowBlur = 0;
        }

        const goalR = this.rows - 2;
        const goalC = this.cols - 2;
        if (!this.memoryPhase || this.trail.find(t => t.r === goalR && t.c === goalC)) {
            const pulse = 0.8 + 0.2 * Math.sin(Date.now() / 200);
            ctx.fillStyle = '#FF0055';
            ctx.shadowColor = '#FF0055';
            ctx.shadowBlur = 20 * pulse;
            ctx.fillRect(ox + goalC * cs + cs * 0.1, oy + goalR * cs + cs * 0.1, cs * 0.8, cs * 0.8);
            ctx.shadowBlur = 0;
        }

        for (const fs of this.fakeStarts) {
            if (!this.memoryPhase || this.trail.find(t => t.r === fs.r && t.c === fs.c)) {
                ctx.fillStyle = '#00FF88';
                ctx.globalAlpha = 0.5;
                ctx.fillRect(ox + fs.c * cs + cs * 0.15, oy + fs.r * cs + cs * 0.15, cs * 0.7, cs * 0.7);
                ctx.globalAlpha = 1;
            }
        }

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

        if (this.enemy) {
            const visible = !this.fogMode || Math.abs(this.enemy.r - this.player.targetR) + Math.abs(this.enemy.c - this.player.targetC) <= this.fogRadius;
            const memVisible = !this.memoryPhase || this.trail.find(t => t.r === this.enemy.r && t.c === this.enemy.c);
            if (visible && memVisible) {
                const ex = ox + this.enemy.c * cs + cs / 2;
                const ey = oy + this.enemy.r * cs + cs / 2;
                const rot = Date.now() / 500;

                ctx.save();
                ctx.translate(ex, ey);
                ctx.rotate(rot);
                ctx.fillStyle = '#FF0055';
                ctx.shadowColor = '#FF0055';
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
            }
        }

        const px = ox + this.player.x * cs + cs / 2;
        const py = oy + this.player.y * cs + cs / 2;
        const pulse = 1 + 0.05 * Math.sin(Date.now() / 200);

        ctx.fillStyle = '#00FF88';
        ctx.shadowColor = '#00FF88';
        ctx.shadowBlur = 15;
        ctx.beginPath();
        ctx.arc(px, py, cs * 0.28 * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.shadowBlur = 0;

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

// ===== INITIALIZE =====
window.addEventListener('DOMContentLoaded', () => {
    window.game = new GameEngine();
});