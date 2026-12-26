let cachedLogoUrl: string | null = null;

export function getKemenagLogoDataUrl(): string {
  if (cachedLogoUrl !== null) return cachedLogoUrl;
  if (typeof document === 'undefined') return '';

  try {
    const size = 400;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';

    ctx.clearRect(0, 0, size, size);

    const outerPts: [number, number][] = [
      [200, 12],
      [384, 146],
      [314, 366],
      [86, 366],
      [16, 146],
    ];
    const innerPts: [number, number][] = [
      [200, 32],
      [364, 152],
      [301, 348],
      [99, 348],
      [36, 152],
    ];

    const drawPolygon = (pts: [number, number][]) => {
      ctx.beginPath();
      pts.forEach(([x, y], idx) => {
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.closePath();
    };

    drawPolygon(outerPts);
    ctx.fillStyle = '#ffe600';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#111111';
    ctx.stroke();

    drawPolygon(innerPts);
    ctx.fillStyle = '#006a29';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#111111';
    ctx.stroke();

    // Bintang emas
    const drawStar = (cx: number, cy: number, spikes: number, outerR: number, innerR: number) => {
      let rot = (Math.PI / 2) * 3;
      const step = Math.PI / spikes;
      ctx.beginPath();
      ctx.moveTo(cx, cy - outerR);
      for (let i = 0; i < spikes; i++) {
        ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
        rot += step;
        ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
        rot += step;
      }
      ctx.closePath();
      ctx.fillStyle = '#f2b705';
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = '#8b5e00';
      ctx.stroke();
    };
    drawStar(200, 94, 5, 24, 9.5);

    // Tangkai kapas sisi kiri
    ctx.strokeStyle = '#73a942';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(156, 294);
    ctx.bezierCurveTo(92, 250, 88, 138, 172, 108);
    ctx.stroke();

    for (let i = 0; i < 11; i++) {
      const t = i / 10;
      const bx = (1 - t) ** 3 * 156 + 3 * (1 - t) ** 2 * t * 92 + 3 * (1 - t) * t ** 2 * 88 + t ** 3 * 172;
      const by = (1 - t) ** 3 * 294 + 3 * (1 - t) ** 2 * t * 250 + 3 * (1 - t) * t ** 2 * 138 + t ** 3 * 108;
      const offset = (i % 2 === 0 ? -1 : 1) * 14;
      const cx = bx + offset * 0.7;
      const cy = by + offset * 0.3;

      ctx.fillStyle = '#5c9134';
      ctx.beginPath();
      ctx.arc(cx, cy + 2, 7.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#2f5d1e';
      ctx.lineWidth = 1;
      (
        [
          [0, -3],
          [-4.2, 2],
          [4.2, 2],
        ] as [number, number][]
      ).forEach(([dx, dy]) => {
        ctx.beginPath();
        ctx.arc(cx + dx, cy + dy, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });
    }

    // Tangkai padi sisi kanan
    ctx.strokeStyle = '#e5a400';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(244, 294);
    ctx.bezierCurveTo(308, 250, 312, 138, 228, 108);
    ctx.stroke();

    for (let i = 0; i < 20; i++) {
      const t = i / 19;
      const px = (1 - t) ** 3 * 244 + 3 * (1 - t) ** 2 * t * 308 + 3 * (1 - t) * t ** 2 * 312 + t ** 3 * 228;
      const py = (1 - t) ** 3 * 294 + 3 * (1 - t) ** 2 * t * 250 + 3 * (1 - t) * t ** 2 * 138 + t ** 3 * 108;
      [-1, 1].forEach((dir) => {
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(-0.6 + t * 1.4 + dir * 0.65);
        ctx.fillStyle = '#f5b800';
        ctx.strokeStyle = '#7a5200';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.ellipse(dir * 7.5, -2, 7.5, 3.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      });
    }

    // Rehal
    ctx.fillStyle = '#111111';
    ctx.beginPath();
    ctx.moveTo(152, 272);
    ctx.lineTo(175, 272);
    ctx.lineTo(244, 214);
    ctx.lineTo(226, 214);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(248, 272);
    ctx.lineTo(225, 272);
    ctx.lineTo(156, 214);
    ctx.lineTo(174, 214);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(152, 217);
    ctx.lineTo(242, 268);
    ctx.moveTo(248, 217);
    ctx.lineTo(158, 268);
    ctx.stroke();

    // Kitab suci
    ctx.fillStyle = '#f5b800';
    ctx.strokeStyle = '#2b1b00';
    ctx.lineWidth = 1.8;

    ctx.beginPath();
    ctx.moveTo(200, 174);
    ctx.quadraticCurveTo(178, 162, 156, 168);
    ctx.lineTo(146, 212);
    ctx.quadraticCurveTo(175, 206, 200, 222);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(200, 174);
    ctx.quadraticCurveTo(222, 162, 244, 168);
    ctx.lineTo(254, 212);
    ctx.quadraticCurveTo(225, 206, 200, 222);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#5c3c00';
    ctx.lineWidth = 1.2;
    for (let row = 0; row < 4; row++) {
      const yOff = row * 9;
      ctx.beginPath();
      ctx.moveTo(162, 178 + yOff);
      ctx.lineTo(191, 181 + yOff);
      ctx.moveTo(209, 181 + yOff);
      ctx.lineTo(238, 178 + yOff);
      ctx.stroke();
    }

    // Pita IKHLAS BERAMAL
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 2.2;

    ctx.beginPath();
    ctx.moveTo(106, 286);
    ctx.lineTo(74, 286);
    ctx.lineTo(86, 304);
    ctx.lineTo(72, 322);
    ctx.lineTo(116, 314);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(294, 286);
    ctx.lineTo(326, 286);
    ctx.lineTo(314, 304);
    ctx.lineTo(328, 322);
    ctx.lineTo(284, 314);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(102, 294);
    ctx.quadraticCurveTo(200, 344, 298, 294);
    ctx.lineTo(286, 266);
    ctx.quadraticCurveTo(200, 310, 114, 266);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    const text = 'IKHLAS BERAMAL';
    ctx.save();
    ctx.fillStyle = '#111111';
    ctx.font = 'bold 18px "Arial Narrow", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const p0 = { x: 112, y: 282 };
    const p1 = { x: 200, y: 326 };
    const p2 = { x: 288, y: 282 };
    const tStart = 0.08;
    const tEnd = 0.92;

    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      const t = tStart + ((tEnd - tStart) * i) / (text.length - 1);
      const mt = 1 - t;
      const x = mt * mt * p0.x + 2 * mt * t * p1.x + t * t * p2.x;
      const y = mt * mt * p0.y + 2 * mt * t * p1.y + t * t * p2.y;
      const dx = 2 * mt * (p1.x - p0.x) + 2 * t * (p2.x - p1.x);
      const dy = 2 * mt * (p1.y - p0.y) + 2 * t * (p2.y - p1.y);
      const angle = Math.atan2(dy, dx);

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.fillText(ch, 0, 0);
      ctx.restore();
    }
    ctx.restore();

    cachedLogoUrl = canvas.toDataURL('image/png');
    return cachedLogoUrl;
  } catch {
    return '';
  }
}
