/*
  Cover artwork for the works globe.
  Each function paints one 1280 x 960 cover. An article picks one with data-art="leaf".
  To use your own screenshot instead, put data-cover="assets/my-image.jpg" on the article.
*/
(() => {
  const W = 1280;
  const H = 960;
  const TAU = Math.PI * 2;

  function fill(c, color) {
    c.fillStyle = color;
    c.fillRect(0, 0, W, H);
  }

  function gradient(c, x0, y0, x1, y1, ...colors) {
    const g = c.createLinearGradient(x0, y0, x1, y1);
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
    return g;
  }

  function dot(c, x, y, r, color) {
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    c.fillStyle = color;
    c.fill();
  }

  function box(c, x, y, w, h, r, color) {
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fillStyle = color;
    c.fill();
  }

  function shadow(c, blur, y, color) {
    c.shadowBlur = blur;
    c.shadowOffsetY = y;
    c.shadowColor = color;
  }

  // Corner brackets, as a detector would draw them
  function brackets(c, x, y, w, h, color, width = 9) {
    const s = Math.min(w, h) * 0.28;
    c.strokeStyle = color;
    c.lineWidth = width;
    c.lineCap = "round";
    c.lineJoin = "round";
    [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]].forEach(([px, py, dx, dy]) => {
      c.beginPath();
      c.moveTo(px + dx * s, py);
      c.lineTo(px, py);
      c.lineTo(px, py + dy * s);
      c.stroke();
    });
  }

  function leafPath(c, w, l) {
    c.beginPath();
    c.moveTo(0, -l / 2);
    c.bezierCurveTo(w * 0.72, -l * 0.3, w * 0.78, l * 0.2, 0, l / 2);
    c.bezierCurveTo(-w * 0.78, l * 0.2, -w * 0.72, -l * 0.3, 0, -l / 2);
    c.closePath();
  }

  function drawLeaf(c, w, l, light, dark, vein) {
    c.strokeStyle = dark;
    c.lineCap = "round";
    c.lineWidth = l * 0.022;
    c.beginPath();
    c.moveTo(0, l / 2 - 4);
    c.quadraticCurveTo(-l * 0.01, l * 0.58, -l * 0.05, l * 0.66);
    c.stroke();

    leafPath(c, w, l);
    c.fillStyle = gradient(c, -w / 2, 0, w / 2, 0, light, light, dark);
    c.fill();

    c.save();
    leafPath(c, w, l);
    c.clip();
    c.fillStyle = "rgba(0, 40, 20, 0.14)";
    c.fillRect(0, -l / 2, w, l);
    c.strokeStyle = vein;
    for (let i = 0; i < 8; i += 1) {
      const y = -l * 0.34 + i * l * 0.105;
      c.lineWidth = l * 0.007;
      [-1, 1].forEach((side) => {
        c.beginPath();
        c.moveTo(0, y);
        c.quadraticCurveTo(side * w * 0.25, y - l * 0.04, side * w * 0.6, y - l * 0.17);
        c.stroke();
      });
    }
    c.lineWidth = l * 0.014;
    c.beginPath();
    c.moveTo(0, -l / 2);
    c.lineTo(0, l / 2);
    c.stroke();
    c.restore();
  }

  function lesion(c, x, y, r) {
    const halo = c.createRadialGradient(x, y, r * 0.3, x, y, r * 1.5);
    halo.addColorStop(0, "rgba(255, 214, 74, 0.95)");
    halo.addColorStop(1, "rgba(255, 214, 74, 0)");
    dot(c, x, y, r * 1.5, halo);
    dot(c, x, y, r * 0.72, "#8a4b1f");
    dot(c, x - r * 0.42, y + r * 0.34, r * 0.4, "#8a4b1f");
    dot(c, x + r * 0.12, y - r * 0.08, r * 0.36, "#4f2710");
  }

  function wrapText(c, text, x, y, maxWidth, lineHeight) {
    let line = "";
    let top = y;
    text.split(" ").forEach((word) => {
      const next = line ? `${line} ${word}` : word;
      if (line && c.measureText(next).width > maxWidth) {
        c.fillText(line, x, top);
        line = word;
        top += lineHeight;
      } else {
        line = next;
      }
    });
    c.fillText(line, x, top);
    return top;
  }

  // A tilted paper sheet with the real title and a figure
  function paper(c, title, accent, figure) {
    c.save();
    c.translate(W / 2, H / 2 + 90);
    c.rotate(0.09);
    shadow(c, 50, 22, "rgba(0, 0, 0, 0.22)");
    box(c, -330, -430, 700, 1000, 14, "rgba(255, 255, 255, 0.55)");
    c.rotate(-0.15);
    shadow(c, 70, 30, "rgba(0, 0, 0, 0.3)");
    box(c, -350, -440, 700, 1000, 14, "#ffffff");
    shadow(c, 0, 0, "transparent");
    c.fillStyle = accent;
    c.fillRect(-290, -385, 90, 12);
    c.fillStyle = "#10142b";
    c.font = "800 47px Montserrat, sans-serif";
    c.textBaseline = "top";
    const last = wrapText(c, title, -290, -350, 590, 56);
    const y = last + 84;
    c.save();
    c.beginPath();
    c.roundRect(-290, y, 580, 330, 12);
    c.clip();
    c.translate(-290, y);
    figure(c, 580, 330);
    c.restore();
    for (let i = 0; i < 9; i += 1) {
      box(c, -290 + (i % 2) * 300, y + 362 + Math.floor(i / 2) * 26, 280, 11, 5, "#d5d9e6");
    }
    c.restore();
  }

  function chip(c, x, y, s, body, core, pin) {
    for (let i = 0; i < 6; i += 1) {
      const p = -s * 0.38 + i * s * 0.152;
      const t = s * 0.055;
      box(c, x + p - t / 2, y - s * 0.62, t, s * 1.24, t / 2, pin);
      box(c, x - s * 0.62, y + p - t / 2, s * 1.24, t, t / 2, pin);
    }
    box(c, x - s / 2, y - s / 2, s, s, s * 0.09, body);
    box(c, x - s * 0.27, y - s * 0.27, s * 0.54, s * 0.54, s * 0.05, core);
  }

  const covers = {
    leaf(c) {
      fill(c, gradient(c, 0, 0, W, H, "#e4f7c9", "#b9e6a0"));
      dot(c, 1090, 170, 330, "rgba(255, 255, 255, 0.35)");
      c.save();
      c.translate(610, 500);
      c.rotate(0.72);
      shadow(c, 60, 34, "rgba(20, 70, 30, 0.35)");
      leafPath(c, 640, 1060);
      c.fillStyle = "#1f8a4c";
      c.fill();
      shadow(c, 0, 0, "transparent");
      drawLeaf(c, 640, 1060, "#2fae62", "#14713d", "rgba(214, 255, 205, 0.55)");
      c.restore();
      lesion(c, 470, 640, 62);
      lesion(c, 770, 370, 50);
      lesion(c, 720, 640, 34);
      brackets(c, 365, 535, 215, 215, "#10142b");
      brackets(c, 682, 285, 178, 178, "#10142b");
      brackets(c, 655, 577, 132, 132, "#10142b", 8);
    },

    landscape(c) {
      fill(c, gradient(c, 0, 0, 0, 760, "#12517a", "#3aa6a8", "#ffd99a"));
      dot(c, 900, 440, 210, "rgba(255, 240, 200, 0.35)");
      dot(c, 900, 440, 135, "#fff3cf");
      const hill = (base, amp, phase, color) => {
        c.beginPath();
        c.moveTo(0, H);
        for (let x = 0; x <= W; x += 16) {
          c.lineTo(x, base + Math.sin(x / 210 + phase) * amp + Math.sin(x / 97 + phase * 2) * amp * 0.3);
        }
        c.lineTo(W, H);
        c.fillStyle = color;
        c.fill();
      };
      const mast = (x, y, s) => {
        c.strokeStyle = "#ffffff";
        c.lineCap = "round";
        c.lineWidth = 9 * s;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x, y - 190 * s);
        c.stroke();
        box(c, x - 34 * s, y - 120 * s, 68 * s, 46 * s, 8 * s, "#ffffff");
        box(c, x - 24 * s, y - 110 * s, 48 * s, 26 * s, 4 * s, "#12517a");
        dot(c, x, y - 200 * s, 15 * s, "#ff5d3b");
        [46, 76, 106].forEach((r, i) => {
          c.lineWidth = 7 * s;
          c.strokeStyle = `rgba(255, 255, 255, ${0.95 - i * 0.27})`;
          [[-0.75, 0.05], [Math.PI - 0.05, Math.PI + 0.75]].forEach(([a, b]) => {
            c.beginPath();
            c.arc(x, y - 200 * s, r * s, a, b);
            c.stroke();
          });
        });
      };
      hill(620, 60, 0.6, "#2f8d8c");
      mast(1040, 640, 0.6);
      hill(710, 54, 2.4, "#1c6b73");
      mast(640, 735, 0.95);
      hill(810, 46, 4.3, "#0f4a59");
      mast(270, 815, 1.5);
    },

    street(c) {
      fill(c, "#3a2f8f");
      c.fillStyle = "#241c5e";
      c.fillRect(0, 300, W, 360);
      c.fillRect(480, 0, 330, H);
      c.fillStyle = "rgba(255, 255, 255, 0.85)";
      for (let x = 20; x < W; x += 92) {
        if (x < 400 || x > 850) {
          c.fillRect(x, 476, 50, 8);
        }
      }
      for (let y = 10; y < H; y += 92) {
        if (y < 220 || y > 700) {
          c.fillRect(641, y, 8, 50);
        }
      }
      for (let i = 0; i < 8; i += 1) {
        c.fillRect(498 + i * 38, 680, 22, 84);
        c.fillRect(830, 316 + i * 42, 84, 22);
      }
      [[120, 120], [300, 180], [1010, 110], [1180, 200], [130, 800], [330, 860], [1040, 830]].forEach(([x, y], i) => {
        dot(c, x, y, 62 - (i % 3) * 10, "#5ad1a0");
        dot(c, x - 14, y - 14, 40 - (i % 3) * 8, "#86e8bf");
      });
      const car = (x, y, rot, color) => {
        c.save();
        c.translate(x, y);
        c.rotate(rot);
        shadow(c, 24, 10, "rgba(0, 0, 0, 0.45)");
        box(c, -92, -44, 184, 88, 26, color);
        shadow(c, 0, 0, "transparent");
        box(c, 14, -34, 32, 68, 9, "#171242");
        box(c, -66, -32, 22, 64, 8, "#171242");
        c.restore();
      };
      const trail = (x0, y0, x1, y1, color) => {
        c.setLineDash([4, 24]);
        c.lineCap = "round";
        c.lineWidth = 11;
        c.strokeStyle = color;
        c.beginPath();
        c.moveTo(x0, y0);
        c.lineTo(x1, y1);
        c.stroke();
        c.setLineDash([]);
      };
      trail(20, 572, 200, 572, "#39ffd4");
      trail(1260, 388, 1120, 388, "#ffd84d");
      trail(724, 950, 724, 890, "#ff8ab8");
      car(320, 572, 0, "#ffffff");
      car(1000, 388, Math.PI, "#ffb52e");
      car(724, 790, -Math.PI / 2, "#ff5d8f");
      car(566, 150, Math.PI / 2, "#6fc3ff");
      brackets(c, 206, 506, 228, 132, "#39ffd4");
      brackets(c, 886, 322, 228, 132, "#ffd84d");
      brackets(c, 658, 676, 132, 228, "#ff8ab8");
      brackets(c, 500, 36, 132, 228, "#ffffff");
    },

    network(c) {
      fill(c, gradient(c, 0, 0, W, H, "#2f6bff", "#1c3fe0"));
      const layers = [4, 6, 7, 6, 3].map((count, col) =>
        Array.from({ length: count }, (_, i) => [150 + col * 245, H / 2 + (i - (count - 1) / 2) * 122]));
      const path = [1, 3, 2, 4, 1];
      c.lineCap = "round";
      layers.slice(0, -1).forEach((layer, col) => {
        layer.forEach(([x, y], i) => layers[col + 1].forEach(([x2, y2], j) => {
          const hot = path[col] === i && path[col + 1] === j;
          c.strokeStyle = hot ? "#ffe14d" : "rgba(255, 255, 255, 0.2)";
          c.lineWidth = hot ? 13 : 3;
          c.beginPath();
          c.moveTo(x, y);
          c.bezierCurveTo(x + 110, y, x2 - 110, y2, x2, y2);
          c.stroke();
        }));
      });
      layers.forEach((layer, col) => layer.forEach(([x, y], i) => {
        const hot = path[col] === i;
        dot(c, x, y, hot ? 44 : 27, hot ? "#ffe14d" : "#ffffff");
        if (hot) {
          dot(c, x, y, 19, "#1c3fe0");
        }
      }));
    },

    contours(c) {
      const ramp = ["#fff0d2", "#ffdca3", "#ffc06d", "#ff9d47", "#fb7434", "#e84d2c", "#c22d2e"];
      fill(c, ramp[0]);
      const blob = (cx, cy, base, seed) => {
        ramp.slice(1).forEach((color, i) => {
          const r = base * (1 - i * 0.155);
          c.beginPath();
          for (let a = 0; a <= TAU + 0.02; a += 0.04) {
            const k = r * (1 + 0.14 * Math.sin(a * 2 + seed) + 0.08 * Math.sin(a * 3 + seed * 2) + 0.03 * Math.sin(a * 5 + i));
            c.lineTo(cx + Math.cos(a) * k * 1.25, cy + Math.sin(a) * k);
          }
          c.closePath();
          c.fillStyle = color;
          c.fill();
          c.lineWidth = 3;
          c.strokeStyle = "rgba(130, 30, 20, 0.28)";
          c.stroke();
        });
      };
      blob(1120, 180, 300, 2.2);
      blob(480, 540, 440, 0.7);
      const pins = [[300, 420], [560, 560], [400, 770], [780, 350], [930, 690], [1130, 200]];
      c.setLineDash([14, 14]);
      c.lineWidth = 5;
      c.strokeStyle = "#3b1020";
      c.beginPath();
      [0, 1, 3, 5].forEach((i) => c.lineTo(...pins[i]));
      c.moveTo(...pins[2]);
      c.lineTo(...pins[1]);
      c.lineTo(...pins[4]);
      c.stroke();
      c.setLineDash([]);
      pins.forEach(([x, y]) => {
        dot(c, x, y, 34, "#3b1020");
        dot(c, x, y, 21, "#ffffff");
      });
    },

    chip(c) {
      fill(c, gradient(c, 0, 0, W, H, "#ff8f7a", "#ff5f7e"));
      c.lineWidth = 11;
      c.lineCap = "round";
      c.lineJoin = "round";
      const trace = (points, end) => {
        c.strokeStyle = "rgba(255, 255, 255, 0.78)";
        c.beginPath();
        points.forEach(([x, y]) => c.lineTo(x, y));
        c.stroke();
        if (end) {
          const [x, y] = points[points.length - 1];
          dot(c, x, y, 21, "#ffffff");
          dot(c, x, y, 9, "#ff6a7c");
        }
      };
      for (let i = 0; i < 6; i += 1) {
        const o = -160 + i * 64;
        const spread = o * 1.9;
        const reach = 90 + Math.abs(i - 2.5) * 26;
        const end = i % 2 === 0;
        [-1, 1].forEach((s) => {
          trace([[640 + s * 200, 480 + o], [640 + s * 290, 480 + o], [640 + s * (290 + reach), 480 + spread], [640 + s * (end ? 545 : 700), 480 + spread]], end);
          trace([[640 + o, 480 + s * 200], [640 + o, 480 + s * 290], [640 + o * 1.5, 480 + s * 350], [640 + o * 1.5, 480 + s * (end ? 415 : 520)]], end);
        });
      }
      shadow(c, 70, 34, "rgba(120, 10, 50, 0.45)");
      box(c, 420, 260, 440, 440, 40, "#221a3f");
      shadow(c, 0, 0, "transparent");
      chip(c, 640, 480, 440, "#221a3f", gradient(c, 520, 360, 760, 600, "#4da3ff", "#9f5cff", "#39ffd4"), "#ffe3dc");
    },

    thesis(c, title) {
      fill(c, gradient(c, 0, 0, W, H, "#ffd84d", "#ffb92e"));
      paper(c, title, "#1f8a4c", (f, w, h) => {
        f.fillStyle = "#e4f7c9";
        f.fillRect(0, 0, w, h);
        f.save();
        f.translate(155, h / 2 - 10);
        f.rotate(0.5);
        drawLeaf(f, 170, 260, "#2fae62", "#14713d", "rgba(214, 255, 205, 0.6)");
        f.restore();
        lesion(f, 150, 190, 17);
        lesion(f, 185, 110, 13);
        f.strokeStyle = "#10142b";
        f.lineWidth = 6;
        f.setLineDash([3, 15]);
        f.lineCap = "round";
        f.beginPath();
        f.moveTo(262, h / 2);
        f.lineTo(330, h / 2);
        f.stroke();
        f.setLineDash([]);
        chip(f, 440, h / 2, 140, "#10142b", "#39d98a", "#10142b");
      });
    },

    streams(c, title) {
      fill(c, gradient(c, 0, 0, W, H, "#7fd4ff", "#3d9bf0"));
      paper(c, title, "#3d6bff", (f, w, h) => {
        f.fillStyle = "#10142b";
        f.fillRect(0, 0, w, h);
        ["#39ffd4", "#ffd84d", "#ff8ab8", "#7fb5ff"].forEach((color, k) => {
          const base = 58 + k * 72;
          f.lineWidth = 6;
          f.lineCap = "round";
          f.strokeStyle = color;
          const y = (x) => base + Math.sin(x / (24 + k * 9) + k) * 15 + Math.sin(x / (61 - k * 8)) * 12;
          f.beginPath();
          for (let x = -4; x <= 390; x += 5) {
            f.lineTo(x, y(x));
          }
          f.stroke();
          f.setLineDash([2, 15]);
          f.beginPath();
          for (let x = 400; x <= w; x += 5) {
            f.lineTo(x, y(x));
          }
          f.stroke();
          f.setLineDash([]);
          dot(f, 390, y(390), 11, "#ffffff");
        });
      });
    },

    talk(c, title) {
      fill(c, gradient(c, 0, 0, 0, H, "#5b2a86", "#2b124f"));
      c.beginPath();
      c.moveTo(640, -60);
      c.lineTo(1330, 760);
      c.lineTo(-50, 760);
      c.fillStyle = "rgba(255, 255, 255, 0.07)";
      c.fill();
      shadow(c, 90, 0, "rgba(255, 200, 240, 0.5)");
      box(c, 190, 90, 900, 520, 18, "#fff6fb");
      shadow(c, 0, 0, "transparent");
      c.fillStyle = "#ff4f9a";
      c.fillRect(250, 150, 110, 14);
      c.fillStyle = "#2b124f";
      c.font = "800 48px Montserrat, sans-serif";
      c.textBaseline = "top";
      wrapText(c, title, 250, 196, 490, 60);
      chip(c, 915, 350, 190, "#2b124f", "#ff4f9a", "#2b124f");
      const row = (y, r, offset, color) => {
        for (let x = offset; x < W + r; x += r * 2.5) {
          dot(c, x, y, r * 0.62, color);
          box(c, x - r, y + r * 0.6, r * 2, 400, r * 0.8, color);
        }
      };
      row(745, 62, 40, "#451f70");
      row(845, 84, -10, "#1b0a36");
    }
  };

  function coverImage(c, img) {
    const scale = Math.max(W / img.naturalWidth, H / img.naturalHeight);
    const w = img.naturalWidth * scale;
    const h = img.naturalHeight * scale;
    c.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
  }

  // Returns a canvas straight away; a photo cover replaces the artwork once it has loaded.
  window.paintWorkCover = (work, width, onUpdate) => {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = Math.round(width * 0.75);
    const c = canvas.getContext("2d");
    c.scale(width / W, width / W);
    c.save();
    (covers[work.art] || covers.network)(c, work.shortTitle);
    c.restore();
    if (work.cover) {
      const img = new Image();
      img.onload = () => {
        coverImage(c, img);
        onUpdate(canvas);
      };
      img.src = work.cover;
    }
    return canvas;
  };
})();
