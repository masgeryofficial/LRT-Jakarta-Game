import * as THREE from 'three';

let cachedAnisotropy = 4;

export function setTextureAnisotropy(maxAniso: number): void {
  cachedAnisotropy = Math.min(8, Math.max(1, maxAniso));
}

function finalizeColorTex(canvas: HTMLCanvasElement, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = cachedAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function finalizeDataTex(canvas: HTMLCanvasElement, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = cachedAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export interface ProceduralTexturePack {
  concreteMap: THREE.CanvasTexture;
  concreteBump: THREE.CanvasTexture;
  asphaltMap: THREE.CanvasTexture;
  asphaltRoughness: THREE.CanvasTexture;
  asphaltBump: THREE.CanvasTexture;
  platformMap: THREE.CanvasTexture;
  buildingGlassDay: THREE.CanvasTexture;
  buildingGlassNight: THREE.CanvasTexture;
  buildingApartmentDay: THREE.CanvasTexture;
  buildingApartmentNight: THREE.CanvasTexture;
  buildingCommercial: THREE.CanvasTexture;
  buildingCommercialNight: THREE.CanvasTexture;
  buildingResidential: THREE.CanvasTexture;
  groundCityMap: THREE.CanvasTexture;
  waterMap: THREE.CanvasTexture;
  jabodebekLivery: THREE.CanvasTexture;
  jakartaLivery: THREE.CanvasTexture;
  krlLivery: THREE.CanvasTexture;
  noiseBarrierMap: THREE.CanvasTexture;
  dispose: () => void;
}

function makeConcreteTextures() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#9aa1a8';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 4200; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 132 + Math.floor(Math.random() * 44);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 3})`;
    ctx.fillRect(x, y, 2 + Math.random() * 4, 2 + Math.random() * 4);
  }
  // Rain weathering streaks on Jakarta concrete viaducts
  for (let i = 0; i < 36; i++) {
    const sx = Math.random() * 512;
    const g = ctx.createLinearGradient(sx, 0, sx, 160 + Math.random() * 280);
    g.addColorStop(0, 'rgba(55,62,68,0.22)');
    g.addColorStop(1, 'rgba(55,62,68,0)');
    ctx.fillStyle = g;
    ctx.fillRect(sx, 0, 3 + Math.random() * 8, 360);
  }
  // Formwork panel seams
  ctx.strokeStyle = 'rgba(65,70,76,0.34)';
  ctx.lineWidth = 2;
  for (let y = 0; y < 512; y += 128) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }
  for (let x = 0; x < 512; x += 256) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }

  const b = document.createElement('canvas');
  b.width = 256;
  b.height = 256;
  const bctx = b.getContext('2d')!;
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2800; i++) {
    const g = 96 + Math.floor(Math.random() * 64);
    bctx.fillStyle = `rgb(${g},${g},${g})`;
    bctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
  }
  return {
    map: finalizeColorTex(c, 1, 2),
    bump: finalizeDataTex(b, 1, 2),
  };
}

function makeAsphaltTextures() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#282d34';
  ctx.fillRect(0, 0, 1024, 1024);

  // Aggregate mineral speckle
  for (let i = 0; i < 14000; i++) {
    const g = 30 + Math.floor(Math.random() * 34);
    ctx.fillStyle = `rgb(${g},${g + 2},${g + 5})`;
    ctx.fillRect(Math.random() * 1024, Math.random() * 1024, 2 + Math.random() * 2, 2 + Math.random() * 2);
  }

  // Dark tire wear polish strips per lane
  [165, 390, 634, 859].forEach((lx) => {
    const grad = ctx.createLinearGradient(lx - 45, 0, lx + 45, 0);
    grad.addColorStop(0, 'rgba(10,12,16,0)');
    grad.addColorStop(0.5, 'rgba(10,12,16,0.28)');
    grad.addColorStop(1, 'rgba(10,12,16,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(lx - 45, 0, 90, 1024);
  });

  // Subtle asphalt cracks
  ctx.strokeStyle = 'rgba(12,14,18,0.65)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 14; i++) {
    let cx = Math.random() * 1024;
    let cy = Math.random() * 1024;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    for (let s = 0; s < 7; s++) {
      cx += (Math.random() - 0.5) * 44;
      cy += 18 + Math.random() * 28;
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }

  // Curbside concrete drainage strip & grate hints
  ctx.fillStyle = '#475569';
  ctx.fillRect(0, 0, 26, 1024);
  ctx.fillRect(998, 0, 26, 1024);
  ctx.fillStyle = '#1e293b';
  for (let y = 24; y < 1024; y += 160) {
    ctx.fillRect(4, y, 16, 44);
    ctx.fillRect(1004, y, 16, 44);
  }

  // Edge solid white markings
  ctx.fillStyle = 'rgba(226, 232, 240, 0.88)';
  ctx.fillRect(40, 0, 14, 1024);
  ctx.fillRect(970, 0, 14, 1024);

  // Dashed white lane dividers (3 lanes each way)
  ctx.fillStyle = 'rgba(241, 245, 249, 0.78)';
  for (let y = 24; y < 1024; y += 160) {
    ctx.fillRect(274, y, 10, 82);
    ctx.fillRect(740, y, 10, 82);
  }

  // Double yellow median lines
  ctx.fillStyle = '#eab308';
  ctx.fillRect(500, 0, 9, 1024);
  ctx.fillRect(516, 0, 9, 1024);

  const r = document.createElement('canvas');
  r.width = 512;
  r.height = 512;
  const rctx = r.getContext('2d')!;
  rctx.fillStyle = '#cfcfcf';
  rctx.fillRect(0, 0, 512, 512);
  // Glossy worn tire tracks
  [82, 195, 317, 429].forEach((lx) => {
    rctx.fillStyle = '#828282';
    rctx.fillRect(lx - 18, 0, 36, 512);
  });

  const b = document.createElement('canvas');
  b.width = 512;
  b.height = 512;
  const bctx = b.getContext('2d')!;
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 6500; i++) {
    const v = 90 + Math.floor(Math.random() * 75);
    bctx.fillStyle = `rgb(${v},${v},${v})`;
    bctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }

  return {
    map: finalizeColorTex(c, 1, 1),
    rough: finalizeDataTex(r, 1, 1),
    bump: finalizeDataTex(b, 1, 1),
  };
}

function makePlatformTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#d3d9e0';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 2000; i++) {
    const v = 195 + Math.floor(Math.random() * 28);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 3, 3);
  }
  ctx.strokeStyle = 'rgba(71,85,105,0.28)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 512; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }
  // Tactile yellow dots strip
  ctx.fillStyle = '#eab308';
  ctx.fillRect(24, 0, 34, 512);
  ctx.fillStyle = '#a16207';
  for (let y = 6; y < 512; y += 16) {
    for (let x = 30; x < 54; x += 10) {
      ctx.beginPath();
      ctx.arc(x, y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(64, 0, 8, 512);

  return finalizeColorTex(c, 1, 4);
}

function makeBuildingFacade(
  style: 'glass' | 'apartment' | 'commercial' | 'residential',
): { day: THREE.CanvasTexture; night: THREE.CanvasTexture } {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 1024;
  const ctx = c.getContext('2d')!;

  const n = document.createElement('canvas');
  n.width = 512;
  n.height = 1024;
  const nctx = n.getContext('2d')!;
  nctx.fillStyle = '#000000';
  nctx.fillRect(0, 0, 512, 1024);

  if (style === 'glass') {
    const grad = ctx.createLinearGradient(0, 0, 0, 1024);
    grad.addColorStop(0, '#2a455f');
    grad.addColorStop(0.5, '#1e3247');
    grad.addColorStop(1, '#182433');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 1024);

    const cols = 10;
    const rows = 26;
    const cw = 512 / cols;
    const rh = 1024 / rows;
    for (let r = 0; r < rows; r++) {
      const litFloor = Math.random() > 0.3;
      for (let col = 0; col < cols; col++) {
        const bright = 0.25 + Math.random() * 0.5;
        ctx.fillStyle = `rgba(${Math.floor(110 + bright * 95)}, ${Math.floor(158 + bright * 72)}, ${Math.floor(205 + bright * 45)}, 0.88)`;
        ctx.fillRect(col * cw + 4, r * rh + 4, cw - 8, rh - 8);
        // Subtle interior ceiling blind reflection
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        ctx.fillRect(col * cw + 4, r * rh + 4, cw - 8, (rh - 8) * 0.35);

        if (litFloor && Math.random() > 0.38) {
          const warm = Math.random() > 0.32;
          nctx.fillStyle = warm
            ? `rgba(255, ${202 + Math.floor(Math.random() * 46)}, 132, 0.96)`
            : `rgba(190, 228, 255, 0.92)`;
          nctx.fillRect(col * cw + 4, r * rh + 4, cw - 8, rh - 8);
        }
      }
      // Aluminum spandrel beam & vertical mullion accents
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, r * rh, 512, 4);
    }
    ctx.fillStyle = 'rgba(148,163,184,0.22)';
    for (let col = 0; col < cols; col++) {
      ctx.fillRect(col * cw, 0, 3, 1024);
    }
  } else if (style === 'apartment') {
    ctx.fillStyle = '#d4d0c8';
    ctx.fillRect(0, 0, 512, 1024);
    const cols = 6;
    const rows = 20;
    const cw = 512 / cols;
    const rh = 1024 / rows;
    for (let r = 0; r < rows; r++) {
      // Balcony slab horizontal projection stripe
      ctx.fillStyle = '#9ca3af';
      ctx.fillRect(0, r * rh + rh - 8, 512, 8);
      for (let col = 0; col < cols; col++) {
        // Recessed balcony opening + sliding door
        ctx.fillStyle = '#334155';
        ctx.fillRect(col * cw + 10, r * rh + 8, cw - 20, rh - 18);
        // Glass railing hint
        ctx.fillStyle = 'rgba(148, 197, 233, 0.45)';
        ctx.fillRect(col * cw + 8, r * rh + rh - 20, cw - 16, 12);
        // AC outdoor unit
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(col * cw + cw - 22, r * rh + 14, 10, 8);
        if (Math.random() > 0.52) {
          nctx.fillStyle = Math.random() > 0.2 ? '#fde68a' : '#dbeafe';
          nctx.fillRect(col * cw + 12, r * rh + 10, cw - 24, rh - 22);
        }
      }
    }
  } else if (style === 'commercial') {
    // Ruko / shopping mall cladding with awning & shop signage bands
    ctx.fillStyle = '#c2c5ca';
    ctx.fillRect(0, 0, 512, 1024);
    const cols = 6;
    const rows = 14;
    const cw = 512 / cols;
    const rh = 1024 / rows;
    for (let r = 0; r < rows; r++) {
      if (r === rows - 2) {
        // Ground-floor awning band
        ctx.fillStyle = '#b91c1c';
        ctx.fillRect(0, r * rh - 6, 512, 14);
      }
      for (let col = 0; col < cols; col++) {
        ctx.fillStyle = r >= rows - 2 ? '#1e293b' : '#334155';
        ctx.fillRect(col * cw + 8, r * rh + 10, cw - 16, rh - 20);
        if (Math.random() > 0.48) {
          nctx.fillStyle = r >= rows - 2 ? '#fef08a' : '#fed7aa';
          nctx.fillRect(col * cw + 8, r * rh + 10, cw - 16, rh - 20);
        }
      }
    }
  } else {
    // Indonesian tropical residential house facade with cream/terracotta/sage tones
    ctx.fillStyle = '#dfd4c3';
    ctx.fillRect(0, 0, 512, 1024);
    const cols = 4;
    const rows = 8;
    const cw = 512 / cols;
    const rh = 1024 / rows;
    for (let r = 0; r < rows; r++) {
      ctx.fillStyle = '#b5a795';
      ctx.fillRect(0, r * rh, 512, 6);
      for (let col = 0; col < cols; col++) {
        ctx.fillStyle = '#29323d';
        ctx.fillRect(col * cw + 20, r * rh + 24, cw - 40, rh - 48);
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 3;
        ctx.strokeRect(col * cw + 20, r * rh + 24, cw - 40, rh - 48);
        if (Math.random() > 0.56) {
          nctx.fillStyle = '#fcd34d';
          nctx.fillRect(col * cw + 22, r * rh + 26, cw - 44, rh - 52);
        }
      }
    }
  }

  return {
    day: finalizeColorTex(c, 1, 1),
    night: finalizeColorTex(n, 1, 1),
  };
}

function makeCityGroundTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#384639';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 64; i++) {
    const x = (i % 8) * 64;
    const y = Math.floor(i / 8) * 64;
    const isPark = (i * 7 + 3) % 5 === 0;
    ctx.fillStyle = isPark ? '#314e35' : '#4a4e54';
    ctx.fillRect(x + 3, y + 3, 58, 58);
    ctx.strokeStyle = '#2f343a';
    ctx.lineWidth = 4;
    ctx.strokeRect(x, y, 64, 64);
  }
  return finalizeColorTex(c, 110, 110);
}

function makeWaterTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  // Authentic murky greenish-teal Jakarta canal / Ciliwung water tone
  ctx.fillStyle = '#264f4b';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 120; i++) {
    const y = Math.random() * 256;
    const x = Math.random() * 256;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(130, 185, 180, 0.22)' : 'rgba(18, 42, 40, 0.3)';
    ctx.fillRect(x, y, 22 + Math.random() * 38, 2 + Math.random() * 3);
  }
  return finalizeColorTex(c, 2, 10);
}

/**
 * High-res 2048x512 authentic LRT Jabodebek PT INKA livery:
 * Metallic pearl white body, bold sweeping red-maroon ribbon, deep obsidian window mask,
 * accurate door placement (3 double sliding doors per side), rubber seals, KAI/LRT branding.
 */
function makeJabodebekLiveryTexture() {
  const c = document.createElement('canvas');
  c.width = 2048;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  // Brushed silver-white metallic side body matching PT INKA TS 02 photo reference
  const bodyGrad = ctx.createLinearGradient(0, 0, 0, 512);
  bodyGrad.addColorStop(0, '#cfd6dd');
  bodyGrad.addColorStop(0.14, '#e9edf2');
  bodyGrad.addColorStop(0.66, '#dfe5ec');
  bodyGrad.addColorStop(1, '#c3ccd6');
  ctx.fillStyle = bodyGrad;
  ctx.fillRect(0, 0, 2048, 512);

  // Subtle horizontal brushed-metal streaks
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  for (let y = 0; y < 512; y += 6) {
    ctx.fillRect(0, y, 2048, 2);
  }

  // Bright red roof-edge cantrail stripe (prominent in Photo 1!)
  ctx.fillStyle = '#d3202a';
  ctx.fillRect(0, 0, 2048, 62);
  ctx.fillStyle = '#991b1b';
  ctx.fillRect(0, 62, 2048, 8);

  // White reveal band above windows
  ctx.fillStyle = '#eef2f6';
  ctx.fillRect(0, 70, 2048, 42);

  // Dark tinted panoramic window band
  ctx.fillStyle = '#121822';
  ctx.fillRect(0, 112, 2048, 178);

  // Crisp narrow white separator line below windows
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(0, 290, 2048, 18);

  // Continuous wide signature bright red waist stripe (wraps full length!)
  ctx.fillStyle = '#d3202a';
  ctx.fillRect(0, 308, 2048, 112);
  // Crisp thin white lower pinstripe
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 420, 2048, 20);

  // Dark charcoal-slate lower skirt & equipment shadow
  ctx.fillStyle = '#1c222d';
  ctx.fillRect(0, 440, 2048, 72);

  // Operator stencil
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = '800 32px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('LRT JABODEBEK', 560, 378);
  ctx.font = '700 18px "JetBrains Mono", monospace';
  ctx.fillStyle = '#e2e8f0';
  ctx.fillText('PT INKA · KAI', 1420, 480);

  // 3 flush brushed-metal double sliding plug doors matching Photo 1
  const doorPositions = [322, 950, 1578];
  doorPositions.forEach((dx) => {
    // Black outer rubber gasket
    ctx.fillStyle = '#141821';
    ctx.fillRect(dx - 8, 78, 158, 362);
    // Silver brushed door leaves
    ctx.fillStyle = '#dfe5ec';
    ctx.fillRect(dx, 86, 142, 346);
    // Center gasket seam
    ctx.fillStyle = '#0f141c';
    ctx.fillRect(dx + 68, 86, 6, 346);
    // Red lower waist stripe continues across doors
    ctx.fillStyle = '#d3202a';
    ctx.fillRect(dx, 308, 142, 112);
    // Thin white lower stripe
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(dx, 420, 142, 12);
    // Dual tall vertical door glass panels
    [dx + 12, dx + 82].forEach((wx) => {
      const g = ctx.createLinearGradient(wx, 118, wx + 48, 282);
      g.addColorStop(0, '#364d63');
      g.addColorStop(0.5, '#111827');
      g.addColorStop(1, '#1e293b');
      ctx.fillStyle = g;
      ctx.fillRect(wx, 118, 48, 164);
    });
    // Blue wheelchair accessibility decal near lower corner of door
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(dx + 16, 326, 26, 26);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(dx + 29, 339, 7, 0, Math.PI * 2);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.2;
    ctx.stroke();
  });

  // Wide tinted passenger side windows
  [90, 525, 725, 1150, 1350, 1775].forEach((wx) => {
    const wg = ctx.createLinearGradient(wx, 136, wx, 286);
    wg.addColorStop(0, '#334f6e');
    wg.addColorStop(0.5, '#0f172a');
    wg.addColorStop(1, '#1a2636');
    ctx.fillStyle = wg;
    ctx.fillRect(wx, 136, 155, 148);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 4;
    ctx.strokeRect(wx, 136, 155, 148);
    // Diagonal reflection highlight
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.beginPath();
    ctx.moveTo(wx + 20, 136);
    ctx.lineTo(wx + 55, 136);
    ctx.lineTo(wx + 15, 284);
    ctx.lineTo(wx, 284);
    ctx.closePath();
    ctx.fill();
  });

  return finalizeColorTex(c, 1, 1);
}

/**
 * High-res 2048x512 authentic LRT Jakarta Hyundai Rotem livery:
 * Crisp Sang Saka Merah Putih palette with diagonal stylized Garuda wing stripes,
 * boxy high-ceiling urban LRV proportion, distinctive red door accents & branding.
 */
function makeJakartaLiveryTexture() {
  const c = document.createElement('canvas');
  c.width = 2048;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  // Warm silver-champagne pearl body matching Hyundai Rotem LRT Jakarta Photo 2
  const bodyGrad = ctx.createLinearGradient(0, 0, 0, 512);
  bodyGrad.addColorStop(0, '#f3efe9');
  bodyGrad.addColorStop(0.28, '#e8dfd5');
  bodyGrad.addColorStop(0.76, '#d9c6b3');
  bodyGrad.addColorStop(1, '#b6987a');
  ctx.fillStyle = bodyGrad;
  ctx.fillRect(0, 0, 2048, 512);

  // Dark upper cantrail trim
  ctx.fillStyle = '#202632';
  ctx.fillRect(0, 0, 2048, 38);

  // Bright red roof accent ribbon
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(0, 38, 2048, 12);

  // Clean dark smoked glass window strip
  ctx.fillStyle = '#181e28';
  ctx.fillRect(0, 126, 2048, 174);

  // Red horizontal trim line beneath windows
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(0, 300, 2048, 14);

  // Signature curved/angled red door-end accent slashes matching Photo 2
  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.moveTo(0, 74);
  ctx.lineTo(140, 74);
  ctx.lineTo(295, 434);
  ctx.lineTo(210, 434);
  ctx.lineTo(70, 118);
  ctx.lineTo(0, 118);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(2048, 74);
  ctx.lineTo(1908, 74);
  ctx.lineTo(1753, 434);
  ctx.lineTo(1838, 434);
  ctx.lineTo(1978, 118);
  ctx.lineTo(2048, 118);
  ctx.closePath();
  ctx.fill();

  // Warm bronze-champagne lower skirt panel
  ctx.fillStyle = '#ad8e70';
  ctx.fillRect(0, 434, 2048, 78);

  ctx.fillStyle = '#1f2937';
  ctx.font = '800 30px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('LRT JAKARTA', 580, 384);
  ctx.font = '700 18px "JetBrains Mono", monospace';
  ctx.fillStyle = '#f8fafc';
  ctx.fillText('HYUNDAI ROTEM', 92, 480);

  // 3 flush sliding doors with warm red framing & bronze lower skirt (matching Photo 2!)
  [335, 954, 1572].forEach((dx) => {
    ctx.fillStyle = '#e5dbd0';
    ctx.fillRect(dx, 92, 144, 342);
    // Red outer accent vertical framing
    ctx.fillStyle = '#c81e2b';
    ctx.fillRect(dx - 8, 92, 10, 342);
    ctx.fillRect(dx + 142, 92, 10, 342);
    // Dark rubber gasket center seam
    ctx.fillStyle = '#141923';
    ctx.fillRect(dx + 69, 92, 6, 342);
    // Warm grey-bronze recessed doors glass
    [dx + 14, dx + 82].forEach((wx) => {
      const g = ctx.createLinearGradient(wx, 128, wx, 294);
      g.addColorStop(0, '#3a4a5e');
      g.addColorStop(1, '#111827');
      ctx.fillStyle = g;
      ctx.fillRect(wx, 128, 48, 166);
    });
  });

  // Wide tinted passenger side windows with thin metallic mullions
  [105, 535, 735, 1152, 1352, 1765].forEach((wx) => {
    const wg = ctx.createLinearGradient(wx, 142, wx, 286);
    wg.addColorStop(0, '#3b5169');
    wg.addColorStop(0.5, '#111827');
    wg.addColorStop(1, '#1f2937');
    ctx.fillStyle = wg;
    ctx.fillRect(wx, 142, 152, 144);
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 3;
    ctx.strokeRect(wx, 142, 152, 144);
  });

  return finalizeColorTex(c, 1, 1);
}

/** Authentic KRL Commuterline red-yellow-stainless livery for conventional trains at Manggarai */
function makeKrlLiveryTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(0, 88, 512, 22);
  ctx.fillStyle = '#eab308';
  ctx.fillRect(0, 76, 512, 12);
  ctx.fillStyle = '#0f172a';
  [36, 120, 204, 288, 372, 444].forEach((wx) => {
    ctx.fillRect(wx, 34, 52, 34);
  });
  return finalizeColorTex(c, 1, 1);
}

export function createStationSignTexture(
  stationName: string,
  code: string,
  accentHex: string,
  isExpansion = false,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = isExpansion ? '#1e293b' : '#0f172a';
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = isExpansion ? '#f59e0b' : accentHex;
  ctx.fillRect(0, 0, 18, 128);
  ctx.fillRect(0, 114, 512, 14);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 42px "Plus Jakarta Sans", sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText(stationName, 36, isExpansion ? 48 : 60, 380);

  ctx.fillStyle = isExpansion ? '#fbbf24' : '#94a3b8';
  ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(isExpansion ? 'SKENARIO EKSPANSI MASA DEPAN' : `STASIUN · ${code}`, 36, 92);

  ctx.fillStyle = isExpansion ? '#f59e0b' : accentHex;
  ctx.fillRect(428, 30, 64, 54);
  ctx.fillStyle = isExpansion ? '#0f172a' : '#ffffff';
  ctx.font = 'bold 24px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(code, 460, 58);
  ctx.textAlign = 'left';

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = cachedAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function makeNoiseBarrierTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#b4b9be';
  ctx.fillRect(0, 0, 512, 128);
  // Concrete base parapet lower band
  ctx.fillStyle = '#9aa1a8';
  ctx.fillRect(0, 74, 512, 54);
  // Horizontal rail beam
  ctx.fillStyle = '#64748b';
  ctx.fillRect(0, 68, 512, 8);
  ctx.fillRect(0, 6, 512, 7);
  // Vertical acoustic louver slats matching Photo 1 viaduct railing
  ctx.fillStyle = '#475569';
  for (let x = 0; x < 512; x += 14) {
    ctx.fillRect(x, 12, 5, 56);
  }
  ctx.fillStyle = '#d1d5db';
  for (let x = 5; x < 512; x += 14) {
    ctx.fillRect(x, 12, 6, 56);
  }
  return finalizeColorTex(c, 2, 1);
}

export function createKaiInfinityLogoTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 128);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'italic 900 76px "Plus Jakarta Sans", sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('KAI', 82, 66);
  // Stylized infinity loop next to KAI matching Photo 1
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.ellipse(320, 64, 34, 20, -0.15, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(376, 64, 34, 20, 0.15, 0, Math.PI * 2);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = cachedAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createHyundaiRotemLogoTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 128);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HYUNDAI', 214, 46);
  ctx.font = 'italic 800 54px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Rotem', 274, 88);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = cachedAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createTrainNumberDecalTexture(label: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = 'rgba(241,245,249,0.9)';
  ctx.fillRect(10, 8, 236, 48);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 34px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 128, 34);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = cachedAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createLedBoardTexture(destination: string, accentHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 96;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#04060a';
  ctx.fillRect(0, 0, 512, 96);
  // Subtle LED matrix grid
  ctx.fillStyle = 'rgba(255,60,30,0.08)';
  for (let y = 6; y < 92; y += 8) {
    for (let x = 8; x < 504; x += 8) {
      ctx.fillRect(x, y, 4, 4);
    }
  }
  const isRed = accentHex.toLowerCase().includes('c8') || accentHex.toLowerCase().includes('dc');
  ctx.fillStyle = isRed ? '#ff453a' : '#fbbf24';
  ctx.font = 'bold 42px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(destination.toUpperCase().slice(0, 12), 256, 50, 472);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = cachedAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTexturePack(): ProceduralTexturePack {
  const concrete = makeConcreteTextures();
  const asphalt = makeAsphaltTextures();
  const platformMap = makePlatformTexture();
  const glass = makeBuildingFacade('glass');
  const apt = makeBuildingFacade('apartment');
  const commercial = makeBuildingFacade('commercial');
  const residential = makeBuildingFacade('residential');
  const groundCityMap = makeCityGroundTexture();
  const waterMap = makeWaterTexture();
  const jabodebekLivery = makeJabodebekLiveryTexture();
  const jakartaLivery = makeJakartaLiveryTexture();
  const krlLivery = makeKrlLiveryTexture();
  const noiseBarrierMap = makeNoiseBarrierTexture();

  const all: THREE.CanvasTexture[] = [
    concrete.map,
    concrete.bump,
    asphalt.map,
    asphalt.rough,
    asphalt.bump,
    platformMap,
    glass.day,
    glass.night,
    apt.day,
    apt.night,
    commercial.day,
    commercial.night,
    residential.day,
    groundCityMap,
    waterMap,
    jabodebekLivery,
    jakartaLivery,
    krlLivery,
    noiseBarrierMap,
  ];

  return {
    concreteMap: concrete.map,
    concreteBump: concrete.bump,
    asphaltMap: asphalt.map,
    asphaltRoughness: asphalt.rough,
    asphaltBump: asphalt.bump,
    platformMap,
    buildingGlassDay: glass.day,
    buildingGlassNight: glass.night,
    buildingApartmentDay: apt.day,
    buildingApartmentNight: apt.night,
    buildingCommercial: commercial.day,
    buildingCommercialNight: commercial.night,
    buildingResidential: residential.day,
    groundCityMap,
    waterMap,
    jabodebekLivery,
    jakartaLivery,
    krlLivery,
    noiseBarrierMap,
    dispose: () => {
      all.forEach((t) => t.dispose());
    },
  };
}
