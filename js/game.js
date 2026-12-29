(() => {
  "use strict";

  // Direction bitmasks: N=1, E=2, S=4, W=8
  const DIR = { N: 1, E: 2, S: 4, W: 8 };
  const OPPOSITE = {
    [DIR.N]: DIR.S,
    [DIR.E]: DIR.W,
    [DIR.S]: DIR.N,
    [DIR.W]: DIR.E,
  };
  const STEP = {
    [DIR.N]: { dr: -1, dc: 0 },
    [DIR.E]: { dr: 0, dc: 1 },
    [DIR.S]: { dr: 1, dc: 0 },
    [DIR.W]: { dr: 0, dc: -1 },
  };

  // Tile types:
  // 'S' = Heat Source (fixed), 'C' = Colony (rotatable), 'X' = Cryo Block (fixed)
  // 'I' = Straight, 'L' = Elbow, 'T' = Tee, 'P' = Cross
  const BASE_PORTS = {
    S: DIR.N | DIR.E | DIR.S | DIR.W,
    C: DIR.N,
    X: 0,
    E: 0,
    A: DIR.N | DIR.E | DIR.S | DIR.W,
    I: DIR.N | DIR.S,
    L: DIR.N | DIR.E,
    T: DIR.N | DIR.E | DIR.W,
    P: DIR.N | DIR.E | DIR.S | DIR.W,
  };

  const LEVELS = [
    {
      name: "Sector 01 — Cooling Ember Lab",
      grid: [
        ["S0", "I1", "T2", "C3"],
        ["E0", "X0", "T1", "E0"],
        ["E0", "E0", "L3", "C3"],
        ["E0", "E0", "E0", "E0"],
      ],
    },
    {
      name: "Sector 02 — Dual Output Laboratory",
      grid: [
        ["C2", "L2", "X0", "L1", "C2"],
        ["X0", "T1", "I1", "P0", "X0"],
        ["S0", "T2", "L0", "T3", "C3"],
        ["E0", "I0", "X0", "I0", "E0"],
        ["E0", "C0", "E0", "C0", "E0"],
      ],
    },
    {
      name: "Sector 03 — Thermal Bridge",
      grid: [
        ["C2", "L2", "X0", "C2", "X0"],
        ["X0", "T1", "I1", "T3", "C3"],
        ["S0", "P0", "L3", "A0", "X0"],
        ["X0", "I0", "X0", "L0", "C3"],
        ["X0", "C0", "X0", "X0", "X0"],
      ],
    },
    {
      name: "Sector 04 — Cryo Maze",
      grid: [
        ["S0", "I1", "T2", "L2", "X0"],
        ["X0", "X0", "I0", "I0", "C2"],
        ["C1", "L1", "P0", "T0", "L3"],
        ["X0", "I0", "L0", "X0", "X0"],
        ["X0", "C0", "X0", "C0", "X0"],
      ],
    },
    {
      name: "Sector 05 — Core Convergence",
      grid: [
        ["C2", "X0", "C2", "X0", "C2"],
        ["L1", "I1", "T2", "I1", "L2"],
        ["X0", "S0", "P0", "T3", "I0"],
        ["C1", "L0", "T0", "L3", "I0"],
        ["X0", "X0", "C0", "X0", "C0"],
      ],
    },
  ];

  function rotateMask(mask, rot) {
    let m = mask;
    for (let i = 0; i < (rot % 4); i += 1) {
      let next = 0;
      if (m & DIR.N) next |= DIR.E;
      if (m & DIR.E) next |= DIR.S;
      if (m & DIR.S) next |= DIR.W;
      if (m & DIR.W) next |= DIR.N;
      m = next;
    }
    return m;
  }

  class FilamentGame {
    constructor() {
      this.canvas = document.getElementById("game-canvas");
      this.ctx = this.canvas.getContext("2d");
      this.stage = document.getElementById("canvas-stage");

      this.levelDisplay = document.getElementById("level-display");
      this.movesDisplay = document.getElementById("moves-display");
      this.coloniesDisplay = document.getElementById("colonies-display");
      this.hudHeatSupply = document.getElementById("hud-heat-supply");
      this.hudChutes = document.getElementById("hud-chutes");
      this.hudDoors = document.getElementById("hud-doors");
      this.hudNodeTemp = document.getElementById("hud-node-temp");
      this.hudWarning = document.getElementById("hud-warning");
      this.btnMenu = document.getElementById("btn-menu");
      this.btnPause = document.getElementById("btn-pause");
      this.btnReset = document.getElementById("btn-reset");
      this.btnNext = document.getElementById("btn-next");
      this.loadingOverlay = document.getElementById("loading-overlay");
      this.loadingBar = document.getElementById("loading-bar");
      this.winOverlay = document.getElementById("win-overlay");
      this.winTitle = document.getElementById("win-title");
      this.winSubtitle = document.getElementById("win-subtitle");
      this.btnOverlayNext = document.getElementById("btn-overlay-next");

      this.mainMenu = document.getElementById("main-menu");
      this.tutorialScreen = document.getElementById("tutorial-screen");
      this.settingsScreen = document.getElementById("settings-screen");
      this.exitScreen = document.getElementById("exit-screen");
      this.menuPlay = document.getElementById("menu-play");
      this.menuTutorial = document.getElementById("menu-tutorial");
      this.menuSettings = document.getElementById("menu-settings");
      this.menuExit = document.getElementById("menu-exit");
      this.tutorialBack = document.getElementById("tutorial-back");
      this.settingsBack = document.getElementById("settings-back");
      this.exitReignite = document.getElementById("exit-reignite");
      this.pauseOverlay = document.getElementById("pause-overlay");
      this.pauseResume = document.getElementById("pause-resume");
      this.pauseRestart = document.getElementById("pause-restart");
      this.pauseMenu = document.getElementById("pause-menu");
      this.settingGlow = document.getElementById("setting-glow");
      this.settingEmbers = document.getElementById("setting-embers");

      this.settings = { glow: true, embers: true };

      this.levelIndex = 0;
      this.moves = 0;
      this.grid = [];
      this.rows = 0;
      this.cols = 0;
      this.boardRect = { x: 0, y: 0, size: 0, cell: 0 };
      this.hoverCell = null;
      this.cursor = { row: 0, col: 0, x: 0, y: 0 };
      this.heldNode = null;
      this.paused = false;
      this.levelCleared = false;
      this.time = 0;
      this.lastFrame = 0;
      this.particles = [];
      this.assets = {};

      this.bindEvents();
    }

    bindEvents() {
      window.addEventListener("resize", () => this.resizeCanvas());
      this.canvas.addEventListener("mousemove", (e) => this.onPointerMove(e));
      this.canvas.addEventListener("mouseleave", () => {
        this.hoverCell = null;
      });
      this.canvas.addEventListener("click", (e) => this.onCanvasClick(e));

      this.btnMenu.addEventListener("click", () => this.showScreen("menu"));
      this.btnPause.addEventListener("click", () => this.togglePause());
      this.btnReset.addEventListener("click", () => this.loadLevel(this.levelIndex));
      this.btnNext.addEventListener("click", () => this.nextLevel());
      this.btnOverlayNext.addEventListener("click", () => this.nextLevel());

      this.menuPlay.addEventListener("click", () => this.showScreen("game"));
      this.menuTutorial.addEventListener("click", () => {
        window.location.href = "tutorial.html";
      });
      this.menuSettings.addEventListener("click", () => this.showScreen("settings"));
      this.menuExit.addEventListener("click", () => {
        window.close();
        this.showScreen("exit");
      });
      this.tutorialBack.addEventListener("click", () => this.showScreen("menu"));
      this.settingsBack.addEventListener("click", () => this.showScreen("menu"));
      this.exitReignite.addEventListener("click", () => this.showScreen("menu"));
      this.pauseResume.addEventListener("click", () => this.setPaused(false));
      this.pauseRestart.addEventListener("click", () => {
        this.setPaused(false);
        this.loadLevel(this.levelIndex);
      });
      this.pauseMenu.addEventListener("click", () => {
        this.setPaused(false);
        this.showScreen("menu");
      });

      this.settingGlow.addEventListener("change", (e) => {
        this.settings.glow = e.target.checked;
      });
      this.settingEmbers.addEventListener("change", (e) => {
        this.settings.embers = e.target.checked;
      });

      window.addEventListener("keydown", (e) => {
        if (e.key === "Escape") {
          this.setPaused(false);
          this.showScreen("menu");
          return;
        }
        if (e.key === "p" || e.key === "P") {
          this.togglePause();
          return;
        }
        if (this.paused) return;

        if (e.key === "r" || e.key === "R") {
          this.loadLevel(this.levelIndex);
        } else if ((e.key === "n" || e.key === "N") && this.levelCleared) {
          this.nextLevel();
        } else if (e.key === "ArrowUp" || e.key === "w" || e.key === "W") {
          this.moveCursor(-1, 0);
        } else if (e.key === "ArrowDown" || e.key === "s" || e.key === "S") {
          this.moveCursor(1, 0);
        } else if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
          this.moveCursor(0, -1);
        } else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
          this.moveCursor(0, 1);
        } else if (e.key === " " || e.key === "Enter") {
          e.preventDefault();
          if (this.heldNode) {
            this.placeHeldNode(this.cursor.row, this.cursor.col);
          } else {
            this.rotateTileAt(this.cursor.row, this.cursor.col);
          }
        } else if (e.key === "m" || e.key === "M") {
          this.togglePickupAt(this.cursor.row, this.cursor.col);
        }
      });
    }

    setPaused(state) {
      this.paused = state;
      this.pauseOverlay.classList.toggle("hidden", !state);
      this.btnPause.textContent = state ? "Resume" : "Pause";
    }

    togglePause() {
      this.setPaused(!this.paused);
    }

    moveCursor(dr, dc) {
      if (!this.rows || !this.cols) return;
      this.cursor.row = Math.max(0, Math.min(this.rows - 1, this.cursor.row + dr));
      this.cursor.col = Math.max(0, Math.min(this.cols - 1, this.cursor.col + dc));
    }

    togglePickupAt(row, col) {
      if (this.paused || this.levelCleared) return;
      if (this.heldNode) {
        if (this.heldNode.row === row && this.heldNode.col === col) {
          this.heldNode = null;
          return;
        }
        this.placeHeldNode(row, col);
        return;
      }
      const tile = this.grid[row]?.[col];
      if (tile && tile.type === "C") {
        this.heldNode = { row, col };
      }
    }

    placeHeldNode(targetRow, targetCol) {
      if (!this.heldNode) return;
      const src = this.heldNode;
      if (src.row === targetRow && src.col === targetCol) {
        this.heldNode = null;
        return;
      }
      const targetTile = this.grid[targetRow]?.[targetCol];
      // Collision check: only empty floor tiles ('E') are valid placement areas
      if (!targetTile || targetTile.type !== "E") {
        this.spawnEmbers(targetRow, targetCol, 4);
        return;
      }
      const movingTile = this.grid[src.row][src.col];
      this.grid[targetRow][targetCol] = movingTile;
      this.grid[src.row][src.col] = {
        type: "E",
        rot: 0,
        visualAngle: 0,
        powered: false,
        heat: 24,
        doorPower: 0,
        doorRequired: 800,
        doorOpen: false,
        receivingHeat: false,
        overheated: false,
        cooldown: 0,
      };
      this.heldNode = null;
      this.moves += 1;
      this.spawnEmbers(targetRow, targetCol, 8);
      this.evaluateThermalFlow();
      this.updateHUD();
    }

    rotateTileAt(row, col) {
      if (this.paused || this.levelCleared) return;
      const tile = this.grid[row]?.[col];
      if (!tile || tile.type === "S" || tile.type === "X" || tile.type === "E") return;

      tile.rot = (tile.rot + 1) % 4;
      // Harvest residual heat gradient from cooling embers on interaction
      tile.heat = Math.min(1490, tile.heat + 180);
      this.moves += 1;
      this.spawnEmbers(row, col, 8);
      this.evaluateThermalFlow();
      this.updateHUD();
    }

    showScreen(name) {
      this.mainMenu.classList.toggle("hidden", name !== "menu");
      this.tutorialScreen.classList.toggle("hidden", name !== "tutorial");
      this.settingsScreen.classList.toggle("hidden", name !== "settings");
      this.exitScreen.classList.toggle("hidden", name !== "exit");
    }

    async init() {
      this.resizeCanvas();
      this.assets = await window.G1490Assets.loadAll((progress) => {
        this.loadingBar.style.width = `${Math.round(progress * 100)}%`;
      });
      this.loadingOverlay.classList.add("hidden");
      this.loadLevel(0);
      const params = new URLSearchParams(window.location.search);
      this.showScreen(params.get("play") === "1" ? "game" : "menu");
      this.lastFrame = performance.now();
      requestAnimationFrame((ts) => this.loop(ts));
    }

    resizeCanvas() {
      const rect = this.stage.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      this.canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.computeBoardLayout(rect.width, rect.height);
    }

    computeBoardLayout(width, height) {
      if (!this.rows || !this.cols) return;
      const padding = 28;
      const availW = Math.max(120, width - padding * 2);
      const availH = Math.max(120, height - padding * 2);
      const cell = Math.floor(Math.min(availW / this.cols, availH / this.rows));
      const boardW = cell * this.cols;
      const boardH = cell * this.rows;
      this.boardRect = {
        x: Math.floor((width - boardW) / 2),
        y: Math.floor((height - boardH) / 2),
        w: boardW,
        h: boardH,
        cell,
      };
    }

    loadLevel(index) {
      this.levelIndex = index % LEVELS.length;
      const spec = LEVELS[this.levelIndex];
      this.rows = spec.grid.length;
      this.cols = spec.grid[0].length;
      this.moves = 0;
      this.levelCleared = false;
      this.winOverlay.classList.add("hidden");
      this.btnNext.disabled = true;

      this.grid = spec.grid.map((row) =>
        row.map((token) => {
          const type = token[0];
          const rot = parseInt(token[1] || "0", 10);
          return {
            type,
            rot,
            visualAngle: (rot * Math.PI) / 2,
            powered: false,
            heat: type === "S" ? 1490 : type === "X" ? -18 : 24,
            doorPower: 0,
            doorRequired: 800,
            doorOpen: false,
            receivingHeat: false,
            overheated: false,
            cooldown: 0,
          };
        })
      );

      const rect = this.stage.getBoundingClientRect();
      this.computeBoardLayout(rect.width, rect.height);
      this.evaluateThermalFlow();
      this.updateHUD();
    }

    nextLevel() {
      const next = (this.levelIndex + 1) % LEVELS.length;
      this.loadLevel(next);
    }

    getCellFromPointer(e) {
      const rect = this.canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const { x: bx, y: by, cell } = this.boardRect;
      const col = Math.floor((x - bx) / cell);
      const row = Math.floor((y - by) / cell);
      if (row >= 0 && row < this.rows && col >= 0 && col < this.cols) {
        return { row, col };
      }
      return null;
    }

    onPointerMove(e) {
      if (this.paused) return;
      const hit = this.getCellFromPointer(e);
      this.hoverCell = hit;
      if (hit) {
        this.cursor.row = hit.row;
        this.cursor.col = hit.col;
      }
    }

    onCanvasClick(e) {
      if (this.paused || this.levelCleared) return;
      const hit = this.getCellFromPointer(e);
      if (!hit) return;
      this.cursor.row = hit.row;
      this.cursor.col = hit.col;
      if (e.shiftKey) {
        this.togglePickupAt(hit.row, hit.col);
      } else if (this.heldNode) {
        this.placeHeldNode(hit.row, hit.col);
      } else {
        this.rotateTileAt(hit.row, hit.col);
      }
    }

    evaluateThermalFlow() {
      const queue = [];
      const visited = new Set();

      for (let r = 0; r < this.rows; r += 1) {
        for (let c = 0; c < this.cols; c += 1) {
          const tile = this.grid[r][c];
          tile.powered = false;
          tile.receivingHeat = false;
          if (tile.type === "S") {
            tile.powered = true;
            visited.add(`${r},${c}`);
            queue.push({ r, c });
          }
        }
      }

      while (queue.length > 0) {
        const { r, c } = queue.shift();
        const current = this.grid[r][c];
        const ports = rotateMask(BASE_PORTS[current.type], current.rot);

        for (const dir of [DIR.N, DIR.E, DIR.S, DIR.W]) {
          if (!(ports & dir)) continue;
          const nr = r + STEP[dir].dr;
          const nc = c + STEP[dir].dc;
          if (nr < 0 || nr >= this.rows || nc < 0 || nc >= this.cols) continue;

          const neighbor = this.grid[nr][nc];
          if (neighbor.type === "E" || neighbor.overheated) continue;

          if (neighbor.type === "X") {
            neighbor.receivingHeat = true;
            continue;
          }

          const key = `${nr},${nc}`;
          if (visited.has(key)) continue;

          const neighborPorts = rotateMask(BASE_PORTS[neighbor.type], neighbor.rot);
          if (neighborPorts & OPPOSITE[dir]) {
            neighbor.powered = true;
            visited.add(key);
            queue.push({ r: nr, c: nc });
          }
        }
      }

      let totalColonies = 0;
      let poweredColonies = 0;
      for (let r = 0; r < this.rows; r += 1) {
        for (let c = 0; c < this.cols; c += 1) {
          if (this.grid[r][c].type === "C") {
            totalColonies += 1;
            if (this.grid[r][c].powered) poweredColonies += 1;
          }
        }
      }

      this.totalColonies = totalColonies;
      this.poweredColonies = poweredColonies;
      this.checkSectorCompletion();
    }

    checkSectorCompletion() {
      if (this.levelCleared) return;

      // Level 1 completes when its auxiliary door is powered open
      if (this.levelIndex === 0) {
        for (let r = 0; r < this.rows; r += 1) {
          for (let c = 0; c < this.cols; c += 1) {
            if (this.grid[r][c].type === "X" && this.grid[r][c].doorOpen) {
              this.completeLevel("Auxiliary door powered with cooling embers!");
              return;
            }
          }
        }
        return;
      }

      if (this.totalColonies === 0 || this.poweredColonies < this.totalColonies) return;

      // Require both output chutes to meet their targets & all receiving auxiliary doors to open
      for (let r = 0; r < this.rows; r += 1) {
        for (let c = 0; c < this.cols; c += 1) {
          const t = this.grid[r][c];
          if ((t.type === "T" || t.type === "P") && !t.powered) return;
          if (t.type === "X" && t.receivingHeat && !t.doorOpen) return;
        }
      }

      this.completeLevel(`All ${this.totalColonies} colonies, output chutes, and auxiliary doors stabilized!`);
    }

    completeLevel(reason) {
      if (this.levelCleared) return;
      this.levelCleared = true;
      this.btnNext.disabled = false;
      const isLast = this.levelIndex === LEVELS.length - 1;
      const efficiencyBonus = Math.max(0, 500 - this.moves * 40);
      const totalScore = 1000 + efficiencyBonus;

      this.winTitle.textContent = isLast ? "All Sectors Stabilized!" : `${LEVELS[this.levelIndex].name} Complete`;
      this.winSubtitle.textContent = `${reason} | Score: ${totalScore} pts (Moves: ${this.moves}, Efficiency: +${efficiencyBonus})`;
      this.btnOverlayNext.textContent = isLast ? "Play Again" : "Next Level";
      this.winOverlay.classList.remove("hidden");
    }

    updateHUD() {
      this.levelDisplay.textContent = `${this.levelIndex + 1} / ${LEVELS.length}`;
      this.movesDisplay.textContent = String(this.moves);
      const pct = this.totalColonies > 0 ? Math.round((this.poweredColonies / this.totalColonies) * 100) : 0;
      this.coloniesDisplay.textContent = `${this.poweredColonies} / ${this.totalColonies} (${pct}%)`;

      let poweredNodes = 0;
      let totalNodes = 0;
      let chuteAPowered = 0;
      let chuteATotal = 0;
      let chuteBPowered = 0;
      let chuteBTotal = 0;

      for (let r = 0; r < this.rows; r += 1) {
        for (let c = 0; c < this.cols; c += 1) {
          const t = this.grid[r][c];
          if (t.type !== "X" && t.type !== "E") {
            totalNodes += 1;
            if (t.powered) poweredNodes += 1;
          }
          if (t.type === "T") {
            chuteATotal += 1;
            if (t.powered) chuteAPowered += 1;
          }
          if (t.type === "P") {
            chuteBTotal += 1;
            if (t.powered) chuteBPowered += 1;
          }
        }
      }

      const chuteADemand = chuteATotal * 300;
      const chuteAThroughput = chuteAPowered * 300;
      const chuteBDemand = chuteBTotal * 300;
      const chuteBThroughput = chuteBPowered * 300;

      const heatSupply = Math.max(0, 1490 - Math.max(0, poweredNodes - 1) * 15);
      this.hudHeatSupply.textContent = `${heatSupply}°C`;
      this.hudChutes.textContent = `A:${chuteAThroughput}/${chuteADemand} · B:${chuteBThroughput}/${chuteBDemand}`;
      this.hudDoors.textContent = `${poweredNodes} / ${totalNodes}`;

      const cursorTile = this.grid[this.cursor.row]?.[this.cursor.col];
      let nodeTemp = 24;
      if (cursorTile) {
        if (cursorTile.type === "S") nodeTemp = 1490;
        else if (cursorTile.powered) nodeTemp = Math.round(1180 + 260 * Math.abs(Math.sin(this.time * 2 + this.cursor.row)));
        else if (cursorTile.type === "X") nodeTemp = -18;
      }
      this.hudNodeTemp.textContent = `${nodeTemp}°C`;

      const overheating = poweredNodes >= Math.ceil(totalNodes * 0.75) && !this.levelCleared;
      const unbalanced =
        chuteATotal > 0 &&
        chuteBTotal > 0 &&
        Math.abs(chuteAThroughput - chuteBThroughput) >= 300 &&
        !this.levelCleared;

      if (overheating) {
        this.hudWarning.textContent = "OVERHEAT";
      } else if (unbalanced) {
        this.hudWarning.textContent = "UNBALANCED";
      } else if (tile.type === "A") {
        ctx.strokeStyle = tile.overheated ? "#ff4d4d" : "#ffd28a";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(cx, cy, size * 0.22, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = tile.overheated ? "#ff6b6b" : "#ffe6b3";
        ctx.font = `700 ${Math.max(8, Math.floor(size * 0.11))}px sans-serif`;
        ctx.textAlign = "center";
        ctx.fillText(tile.overheated ? `COOL ${tile.cooldown.toFixed(1)}s` : "ANODE", cx, ty + size - 8);
      } else {
        this.hudWarning.textContent = "NOMINAL";
      }
      this.hudWarning.classList.toggle("status-warn", overheating || unbalanced);
      this.hudWarning.classList.toggle("status-ok", !overheating && !unbalanced);
    }

    spawnEmbers(row, col, count) {
      if (!this.settings.embers) return;
      const { x, y, cell } = this.boardRect;
      const cx = x + col * cell + cell / 2;
      const cy = y + row * cell + cell / 2;
      for (let i = 0; i < count; i += 1) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 24 + Math.random() * 48;
        this.particles.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 0.45 + Math.random() * 0.25,
          maxLife: 0.7,
        });
      }
    }

    update(dt) {
      if (this.paused) return;
      this.time += dt;

      const { x, y, cell } = this.boardRect;
      if (cell) {
        const targetX = x + this.cursor.col * cell + cell / 2;
        const targetY = y + this.cursor.row * cell + cell / 2;
        const ease = Math.min(1, dt * 18);
        this.cursor.x += (targetX - this.cursor.x) * ease;
        this.cursor.y += (targetY - this.cursor.y) * ease;
      }
      this.updateHUD();

      for (let r = 0; r < this.rows; r += 1) {
        for (let c = 0; c < this.cols; c += 1) {
          const tile = this.grid[r][c];
          const target = (tile.rot * Math.PI) / 2;
          let diff = target - tile.visualAngle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          tile.visualAngle += diff * Math.min(1, dt * 16);

          if (tile.type === "S") {
            tile.heat = 1490;
          } else if (tile.type === "X") {
            if (tile.receivingHeat && !tile.doorOpen) {
              tile.doorPower = Math.min(tile.doorRequired, tile.doorPower + dt * 320);
              if (tile.doorPower >= tile.doorRequired) {
                tile.doorOpen = true;
                this.spawnEmbers(r, c, 10);
                this.checkSectorCompletion();
              }
            }
            tile.heat = tile.doorOpen ? 620 : -18 + Math.round((tile.doorPower / tile.doorRequired) * 200);
          } else if (tile.type === "A") {
            if (tile.overheated) {
              tile.cooldown = Math.max(0, tile.cooldown - dt);
              tile.heat += (260 - tile.heat) * Math.min(1, dt * 1.4);
              if (tile.cooldown <= 0) {
                tile.overheated = false;
                this.evaluateThermalFlow();
              }
            } else {
              const targetHeat = tile.powered ? 1520 : 24;
              const rate = tile.powered ? 0.55 : 0.9;
              tile.heat += (targetHeat - tile.heat) * Math.min(1, dt * rate);
              if (tile.heat >= 1450) {
                tile.overheated = true;
                tile.cooldown = 4.0;
                this.spawnEmbers(r, c, 12);
                this.evaluateThermalFlow();
              }
            }
          } else if (tile.type !== "E") {
            const targetHeat = tile.powered ? 1320 : 24;
            const rate = tile.powered ? 3.2 : 0.85;
            tile.heat += (targetHeat - tile.heat) * Math.min(1, dt * rate);
          }
        }
      }

      for (let i = this.particles.length - 1; i >= 0; i -= 1) {
        const p = this.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0) {
          this.particles.splice(i, 1);
        }
      }
    }

    draw() {
      const rect = this.stage.getBoundingClientRect();
      const ctx = this.ctx;
      ctx.clearRect(0, 0, rect.width, rect.height);

      const { x, y, w, h, cell } = this.boardRect;
      if (!cell) return;

      // Subtle board backdrop
      ctx.fillStyle = "rgba(18, 24, 35, 0.9)";
      ctx.strokeStyle = "#2b3a54";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(x - 8, y - 8, w + 16, h + 16, 14);
      ctx.fill();
      ctx.stroke();

      for (let r = 0; r < this.rows; r += 1) {
        for (let c = 0; c < this.cols; c += 1) {
          this.drawTile(r, c, x + c * cell, y + r * cell, cell);
        }
      }

      // Draw operator cursor reticle
      if (this.cursor.x && this.cursor.y) {
        const pulse = 1 + 0.05 * Math.sin(this.time * 6);
        const r = (cell * 0.44) * pulse;
        ctx.save();
        ctx.strokeStyle = "#ffd28a";
        ctx.lineWidth = 2.5;
        ctx.shadowColor = "rgba(255, 130, 50, 0.85)";
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.roundRect(this.cursor.x - r, this.cursor.y - r, r * 2, r * 2, 10);
        ctx.stroke();
        ctx.restore();
      }

      // Draw ember particles
      for (const p of this.particles) {
        const alpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = `rgba(255, 160, 70, ${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    drawTile(row, col, tx, ty, size) {
      const ctx = this.ctx;
      const tile = this.grid[row][col];
      const isHovered = this.hoverCell && this.hoverCell.row === row && this.hoverCell.col === col;

      // Cell background
      ctx.fillStyle = isHovered && tile.type !== "X" && tile.type !== "S" ? "#1d2738" : "#141b27";
      ctx.strokeStyle = "#233046";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(tx + 2, ty + 2, size - 4, size - 4, 8);
      ctx.fill();
      ctx.stroke();

      if (tile.type === "X") {
        ctx.drawImage(this.assets.cryoBlock, tx + 4, ty + 4, size - 8, size - 8);
        if (tile.doorOpen) {
          ctx.strokeStyle = "#38e8b0";
          ctx.lineWidth = 3;
          ctx.strokeRect(tx + 6, ty + 6, size - 12, size - 12);
          ctx.fillStyle = "#38e8b0";
          ctx.font = `700 ${Math.max(9, Math.floor(size * 0.13))}px sans-serif`;
          ctx.textAlign = "center";
          ctx.fillText("DOOR OPEN", tx + size / 2, ty + size - 10);
        } else if (tile.type === "A") {
        ctx.strokeStyle = tile.overheated ? "#ff4d4d" : "#ffd28a";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(cx, cy, size * 0.22, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = tile.overheated ? "#ff6b6b" : "#ffe6b3";
        ctx.font = `700 ${Math.max(8, Math.floor(size * 0.11))}px sans-serif`;
        ctx.textAlign = "center";
        ctx.fillText(tile.overheated ? `COOL ${tile.cooldown.toFixed(1)}s` : "ANODE", cx, ty + size - 8);
      } else {
          const pct = Math.round((tile.doorPower / tile.doorRequired) * 100);
          ctx.fillStyle = "rgba(140, 215, 255, 0.85)";
          ctx.font = `600 ${Math.max(9, Math.floor(size * 0.12))}px sans-serif`;
          ctx.textAlign = "center";
          ctx.fillText(`AUX ${pct}%`, tx + size / 2, ty + size - 10);
        }
        return;
      }
      if (tile.type === "E") {
        if (this.heldNode) {
          ctx.save();
          ctx.setLineDash([4, 4]);
          ctx.strokeStyle = "rgba(56, 232, 176, 0.75)";
          ctx.lineWidth = 2;
          ctx.strokeRect(tx + 6, ty + 6, size - 12, size - 12);
          ctx.fillStyle = "rgba(56, 232, 176, 0.75)";
          ctx.font = `600 ${Math.max(8, Math.floor(size * 0.11))}px sans-serif`;
          ctx.textAlign = "center";
          ctx.fillText("VALID", tx + size / 2, ty + size / 2 + 4);
          ctx.restore();
        }
        return;
      }

      const cx = tx + size / 2;
      const cy = ty + size / 2;
      const arm = size * 0.48;
      const baseMask = BASE_PORTS[tile.type];

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(tile.visualAngle);

      // Draw filament arms
      ctx.lineCap = "round";
      ctx.strokeStyle = tile.powered ? "#ff7a33" : "#445774";
      ctx.lineWidth = Math.max(6, size * 0.14);
      this.strokePorts(ctx, baseMask, arm);

      if (tile.powered) {
        const pulse = 0.55 + 0.35 * Math.sin(this.time * 5 + row + col);
        ctx.strokeStyle = `rgba(255, 220, 140, ${pulse.toFixed(2)})`;
        ctx.lineWidth = Math.max(2.5, size * 0.055);
        this.strokePorts(ctx, baseMask, arm);

        // Animated heat-transfer pulse dot along active routes
        const travel = (this.time * 1.4 + (row + col) * 0.25) % 1;
        const dist = travel * arm;
        ctx.fillStyle = "#fff5d6";
        for (const dir of [DIR.N, DIR.E, DIR.S, DIR.W]) {
          if (!(baseMask & dir)) continue;
          const dx = dir === DIR.E ? dist : dir === DIR.W ? -dist : 0;
          const dy = dir === DIR.S ? dist : dir === DIR.N ? -dist : 0;
          ctx.beginPath();
          ctx.arc(dx, dy, Math.max(2, size * 0.045), 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (tile.type === "A") {
        ctx.strokeStyle = tile.overheated ? "#ff4d4d" : "#ffd28a";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(cx, cy, size * 0.22, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = tile.overheated ? "#ff6b6b" : "#ffe6b3";
        ctx.font = `700 ${Math.max(8, Math.floor(size * 0.11))}px sans-serif`;
        ctx.textAlign = "center";
        ctx.fillText(tile.overheated ? `COOL ${tile.cooldown.toFixed(1)}s` : "ANODE", cx, ty + size - 8);
      } else {
        // Subtle dashed indicator for inactive routes
        ctx.save();
        ctx.setLineDash([4, 5]);
        ctx.strokeStyle = "rgba(120, 148, 185, 0.45)";
        ctx.lineWidth = Math.max(2, size * 0.04);
        this.strokePorts(ctx, baseMask, arm * 0.88);
        ctx.restore();
      }

      ctx.restore();

      // Draw node caps
      if (tile.type === "S") {
        const glowSize = size * 0.95;
        ctx.drawImage(this.assets.coreGlow, cx - glowSize / 2, cy - glowSize / 2, glowSize, glowSize);
        ctx.fillStyle = "#fff1c7";
        ctx.beginPath();
        ctx.arc(cx, cy, size * 0.18, 0, Math.PI * 2);
        ctx.fill();
      } else if (tile.type === "C") {
        const sprite = tile.powered ? this.assets.colonyActive : this.assets.colonyDormant;
        const s = size * 0.72;
        ctx.drawImage(sprite, cx - s / 2, cy - s / 2, s, s);
      } else if (tile.type === "A") {
        ctx.strokeStyle = tile.overheated ? "#ff4d4d" : "#ffd28a";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(cx, cy, size * 0.22, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = tile.overheated ? "#ff6b6b" : "#ffe6b3";
        ctx.font = `700 ${Math.max(8, Math.floor(size * 0.11))}px sans-serif`;
        ctx.textAlign = "center";
        ctx.fillText(tile.overheated ? `COOL ${tile.cooldown.toFixed(1)}s` : "ANODE", cx, ty + size - 8);
      } else {
        ctx.fillStyle = tile.powered ? "#ffb347" : "#647a9c";
        ctx.beginPath();
        ctx.arc(cx, cy, size * 0.08, 0, Math.PI * 2);
        ctx.fill();
        if (tile.type === "T" || tile.type === "P") {
          ctx.fillStyle = tile.powered ? "#ffe0a3" : "#7e95b8";
          ctx.font = `600 ${Math.max(9, Math.floor(size * 0.12))}px sans-serif`;
          ctx.textAlign = "center";
          ctx.fillText(tile.type === "T" ? "CHUTE A" : "CHUTE B", cx, ty + size - 8);
        }
      }

      // Show each node's current heat level clearly
      const heatVal = Math.round(tile.heat);
      ctx.fillStyle = heatVal >= 900 ? "#ffd28a" : heatVal >= 150 ? "#ff9b54" : "#8ea0bd";
      ctx.font = `700 ${Math.max(9, Math.floor(size * 0.13))}px sans-serif`;
      ctx.textAlign = "left";
      ctx.fillText(`${heatVal}°C`, tx + 7, ty + 15);
    }

    strokePorts(ctx, mask, arm) {
      ctx.beginPath();
      if (mask & DIR.N) {
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -arm);
      }
      if (mask & DIR.E) {
        ctx.moveTo(0, 0);
        ctx.lineTo(arm, 0);
      }
      if (mask & DIR.S) {
        ctx.moveTo(0, 0);
        ctx.lineTo(0, arm);
      }
      if (mask & DIR.W) {
        ctx.moveTo(0, 0);
        ctx.lineTo(-arm, 0);
      }
      ctx.stroke();
    }

    loop(timestamp) {
      const dt = Math.min(0.05, (timestamp - this.lastFrame) / 1000);
      this.lastFrame = timestamp;
      this.update(dt);
      this.draw();
      requestAnimationFrame((ts) => this.loop(ts));
    }
  }

  window.addEventListener("DOMContentLoaded", () => {
    const game = new FilamentGame();
    game.init().catch((err) => {
      console.error("Failed to initialize G1490 : Filament Thermophile:", err);
    });
  });
})();
