"use client";

import { useEffect, useRef } from "react";
import styles from "./LoginRain.module.scss";

const GLYPHS = "abcdefghijklmnopqrstuvwxyz0123456789{}[]<>=+*/#$%&|~";
const CELL = 18;
const FRAME_MS = 70;

interface Drop {
  column: number;
  row: number;
  length: number;
  speed: number;
}

function randomGlyph() {
  return GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
}

export function LoginRain() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let columns = 0;
    let rows = 0;
    let grid: string[][] = [];
    let drops: Drop[] = [];
    let frame = 0;
    let last = 0;

    function createDrop(column: number, scattered: boolean): Drop {
      const length = 6 + Math.floor(Math.random() * 14);
      return {
        column,
        row: scattered ? Math.random() * rows : -length - Math.random() * rows,
        length,
        speed: 0.25 + Math.random() * 0.35,
      };
    }

    function resize() {
      if (!canvas || !context) return;
      const ratio = window.devicePixelRatio || 1;
      const { width, height } = canvas.getBoundingClientRect();
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.font = `14px ui-monospace, Consolas, monospace`;
      context.textAlign = "center";
      context.textBaseline = "middle";
      columns = Math.ceil(width / CELL);
      rows = Math.ceil(height / CELL);
      grid = Array.from({ length: columns }, () => Array.from({ length: rows }, randomGlyph));
      drops = Array.from({ length: columns }, (_, column) => column)
        .filter(() => Math.random() < 0.45)
        .map((column) => createDrop(column, true));
    }

    function draw() {
      if (!canvas || !context) return;
      const { width, height } = canvas.getBoundingClientRect();
      context.clearRect(0, 0, width, height);

      context.fillStyle = "rgb(143 220 255 / 6%)";
      for (let column = 0; column < columns; column += 1) {
        for (let row = 0; row < rows; row += 1) {
          context.fillText(grid[column][row], column * CELL + CELL / 2, row * CELL + CELL / 2);
        }
      }

      for (const drop of drops) {
        const head = Math.floor(drop.row);
        for (let offset = 0; offset < drop.length; offset += 1) {
          const row = head - offset;
          if (row < 0 || row >= rows) continue;
          const x = drop.column * CELL + CELL / 2;
          const y = row * CELL + CELL / 2;
          if (offset === 0) {
            context.fillStyle = "rgb(230 247 255 / 85%)";
          } else {
            const alpha = 0.5 * (1 - offset / drop.length);
            context.fillStyle = `rgb(47 216 207 / ${alpha})`;
          }
          context.fillText(grid[drop.column][row], x, y);
        }
      }
    }

    function step() {
      for (let index = 0; index < drops.length; index += 1) {
        const drop = drops[index];
        drop.row += drop.speed;
        if (Math.random() < 0.08) {
          const row = Math.floor(drop.row);
          if (row >= 0 && row < rows) grid[drop.column][row] = randomGlyph();
        }
        if (drop.row - drop.length > rows) drops[index] = createDrop(drop.column, false);
      }
    }

    function loop(time: number) {
      frame = requestAnimationFrame(loop);
      if (time - last < FRAME_MS) return;
      last = time;
      step();
      draw();
    }

    resize();
    draw();
    const observer = new ResizeObserver(() => {
      resize();
      draw();
    });
    observer.observe(canvas);
    if (!reducedMotion) frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, []);

  return <canvas ref={canvasRef} className={styles.rain} aria-hidden="true" />;
}
