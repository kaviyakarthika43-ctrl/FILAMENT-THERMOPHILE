(() => {
  "use strict";

  /**
   * Generates crisp procedural offscreen-canvas sprites so the game
   * loads reliably with zero network or CORS issues.
   */
  function createSpriteCanvas(size, drawFn) {
    const offscreen = document.createElement("canvas");
    offscreen.width = size;
    offscreen.height = size;
    const ctx = offscreen.getContext("2d");
    drawFn(ctx, size);
    return offscreen;
  }

  const AssetLoader = {
    assets: {},

    async loadAll(onProgress) {
      const tasks = [
        {
          key: "coreGlow",
          build: () =>
            createSpriteCanvas(128, (ctx, s) => {
              const g = ctx.createRadialGradient(s / 2, s / 2, 4, s / 2, s / 2, s / 2);
              g.addColorStop(0, "rgba(255, 235, 170, 1)");
              g.addColorStop(0.35, "rgba(255, 115, 45, 0.9)");
              g.addColorStop(0.75, "rgba(255, 70, 20, 0.25)");
              g.addColorStop(1, "rgba(255, 70, 20, 0)");
              ctx.fillStyle = g;
              ctx.fillRect(0, 0, s, s);
            }),
        },
        {
          key: "colonyDormant",
          build: () =>
            createSpriteCanvas(96, (ctx, s) => {
              const c = s / 2;
              ctx.strokeStyle = "#3c546e";
              ctx.lineWidth = 4;
              ctx.beginPath();
              ctx.arc(c, c, s * 0.28, 0, Math.PI * 2);
              ctx.stroke();

              ctx.fillStyle = "#1d2a3a";
              ctx.beginPath();
              ctx.arc(c, c, s * 0.18, 0, Math.PI * 2);
              ctx.fill();
            }),
        },
        {
          key: "colonyActive",
          build: () =>
            createSpriteCanvas(96, (ctx, s) => {
              const c = s / 2;
              const g = ctx.createRadialGradient(c, c, 4, c, c, s * 0.45);
              g.addColorStop(0, "rgba(120, 255, 214, 0.95)");
              g.addColorStop(0.5, "rgba(56, 232, 176, 0.4)");
              g.addColorStop(1, "rgba(56, 232, 176, 0)");
              ctx.fillStyle = g;
              ctx.fillRect(0, 0, s, s);

              ctx.strokeStyle = "#38e8b0";
              ctx.lineWidth = 4;
              ctx.beginPath();
              ctx.arc(c, c, s * 0.28, 0, Math.PI * 2);
              ctx.stroke();

              ctx.fillStyle = "#a8ffdf";
              ctx.beginPath();
              ctx.arc(c, c, s * 0.16, 0, Math.PI * 2);
              ctx.fill();
            }),
        },
        {
          key: "cryoBlock",
          build: () =>
            createSpriteCanvas(96, (ctx, s) => {
              const pad = 14;
              ctx.fillStyle = "#122436";
              ctx.strokeStyle = "#4dc3ff";
              ctx.lineWidth = 3;
              ctx.beginPath();
              ctx.roundRect(pad, pad, s - pad * 2, s - pad * 2, 12);
              ctx.fill();
              ctx.stroke();

              ctx.strokeStyle = "rgba(77, 195, 255, 0.55)";
              ctx.lineWidth = 2.5;
              ctx.beginPath();
              ctx.moveTo(s * 0.3, s * 0.3);
              ctx.lineTo(s * 0.7, s * 0.7);
              ctx.moveTo(s * 0.7, s * 0.3);
              ctx.lineTo(s * 0.3, s * 0.7);
              ctx.stroke();
            }),
        },
      ];

      for (let i = 0; i < tasks.length; i += 1) {
        const task = tasks[i];
        this.assets[task.key] = task.build();
        if (typeof onProgress === "function") {
          onProgress((i + 1) / tasks.length);
        }
        await new Promise((resolve) => requestAnimationFrame(resolve));
      }

      return this.assets;
    },
  };

  window.G1490Assets = AssetLoader;
})();
