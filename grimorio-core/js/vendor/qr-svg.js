/* ==========================================================================
   GrimorioQR — Compact Offline QR Code SVG Encoder (Byte Mode, EC Level M)
   MIT-style clean-room implementation (Versions 1..10, 0 external deps)
   ========================================================================== */

(function () {
  // GF(256) with primitive polynomial 0x11D
  const EXP = new Uint8Array(512);
  const LOG = new Uint8Array(256);
  (function initGF() {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      EXP[i] = x;
      LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11D;
    }
    for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
  })();

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return EXP[LOG[a] + LOG[b]];
  }

  function rsGenerator(degree) {
    let poly = [1];
    for (let i = 0; i < degree; i++) {
      const next = new Array(poly.length + 1).fill(0);
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], EXP[i]);
      }
      poly = next;
    }
    return poly;
  }

  function rsEncode(data, ecCount) {
    const gen = rsGenerator(ecCount);
    const out = new Uint8Array(data.length + ecCount);
    out.set(data);
    for (let i = 0; i < data.length; i++) {
      const factor = out[i];
      if (factor !== 0) {
        for (let j = 0; j < gen.length; j++) {
          out[i + j] ^= gfMul(gen[j], factor);
        }
      }
    }
    return out.slice(data.length);
  }

  // Version table for EC Level M: [version, totalCodewords, ecPerBlock, numBlocksGroup1, dataPerBlock1, numBlocksGroup2, dataPerBlock2, alignCenters]
  const VERSIONS_M = [
    [1, 26, 10, 1, 16, 0, 0, []],
    [2, 44, 16, 1, 28, 0, 0, [6, 18]],
    [3, 70, 26, 1, 44, 0, 0, [6, 22]],
    [4, 100, 18, 2, 32, 0, 0, [6, 26]],
    [5, 134, 24, 2, 43, 0, 0, [6, 30]],
    [6, 172, 16, 4, 27, 0, 0, [6, 34]],
    [7, 196, 18, 4, 31, 0, 0, [6, 22, 38]],
    [8, 242, 22, 2, 38, 2, 39, [6, 24, 42]],
    [9, 292, 22, 3, 36, 2, 37, [6, 26, 46]],
    [10, 346, 26, 4, 43, 1, 44, [6, 28, 50]]
  ];

  // Format info for EC Level M (00), Mask 0 (000) -> 101010000010010
  const FORMAT_M_MASK0 = 0b101010000010010;
  const VERSION_BITS = {
    7: 0x07C94, 8: 0x085BC, 9: 0x09A99, 10: 0x0A4D3
  };

  function selectVersion(byteLen) {
    for (const v of VERSIONS_M) {
      const cap = v[3] * v[4] + v[5] * v[6];
      const headerBytes = v[0] <= 9 ? 2 : 3; // 4-bit mode + 8/16-bit len + 4-bit terminator
      if (byteLen + headerBytes <= cap) return v;
    }
    return null;
  }

  function encodeMatrix(text) {
    const bytes = new TextEncoder().encode(String(text || ''));
    const ver = selectVersion(bytes.length);
    if (!ver) return null;

    const [vNum, , ecPerBlock, g1Count, g1Data, g2Count, g2Data, align] = ver;
    const totalData = g1Count * g1Data + g2Count * g2Data;

    // Build bit stream: Byte mode (0100) + length + bytes + terminator
    const bits = [];
    const pushBits = (val, len) => {
      for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
    };
    pushBits(0b0100, 4);
    pushBits(bytes.length, vNum <= 9 ? 8 : 16);
    for (const b of bytes) pushBits(b, 8);
    pushBits(0, Math.min(4, totalData * 8 - bits.length));
    while (bits.length % 8 !== 0) bits.push(0);

    const dataBytes = [];
    for (let i = 0; i < bits.length; i += 8) {
      let b = 0;
      for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
      dataBytes.push(b);
    }
    const pads = [0xEC, 0x11];
    let pi = 0;
    while (dataBytes.length < totalData) dataBytes.push(pads[pi++ & 1]);

    // Split into blocks & compute RS ECC
    const dataBlocks = [];
    const ecBlocks = [];
    let offset = 0;
    for (let i = 0; i < g1Count; i++) {
      const blk = Uint8Array.from(dataBytes.slice(offset, offset + g1Data));
      offset += g1Data;
      dataBlocks.push(blk);
      ecBlocks.push(rsEncode(blk, ecPerBlock));
    }
    for (let i = 0; i < g2Count; i++) {
      const blk = Uint8Array.from(dataBytes.slice(offset, offset + g2Data));
      offset += g2Data;
      dataBlocks.push(blk);
      ecBlocks.push(rsEncode(blk, ecPerBlock));
    }

    // Interleave data then ECC
    const finalBytes = [];
    const maxD = Math.max(g1Data, g2Data);
    for (let i = 0; i < maxD; i++) {
      for (const blk of dataBlocks) if (i < blk.length) finalBytes.push(blk[i]);
    }
    for (let i = 0; i < ecPerBlock; i++) {
      for (const blk of ecBlocks) finalBytes.push(blk[i]);
    }

    const size = vNum * 4 + 17;
    const mat = Array.from({ length: size }, () => new Int8Array(size).fill(-1));
    const isFunc = Array.from({ length: size }, () => new Uint8Array(size));

    const setFunc = (r, c, val) => {
      if (r < 0 || c < 0 || r >= size || c >= size) return;
      mat[r][c] = val ? 1 : 0;
      isFunc[r][c] = 1;
    };

    const drawFinder = (r0, c0) => {
      for (let dr = -1; dr <= 7; dr++) {
        for (let dc = -1; dc <= 7; dc++) {
          const r = r0 + dr, c = c0 + dc;
          if (r < 0 || c < 0 || r >= size || c >= size) continue;
          const on = (dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6) &&
            (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
          setFunc(r, c, on);
        }
      }
    };
    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    // Alignment patterns
    for (const ar of align) {
      for (const ac of align) {
        if ((ar === 6 && ac === 6) || (ar === 6 && ac === size - 7) || (ar === size - 7 && ac === 6)) continue;
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            const on = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
            setFunc(ar + dr, ac + dc, on);
          }
        }
      }
    }

    // Timing patterns
    for (let i = 8; i < size - 8; i++) {
      setFunc(6, i, i % 2 === 0);
      setFunc(i, 6, i % 2 === 0);
    }

    // Dark module & reserve format info
    setFunc(size - 8, 8, 1);
    for (let i = 0; i < 9; i++) {
      if (!isFunc[8][i]) isFunc[8][i] = 1;
      if (!isFunc[i][8]) isFunc[i][8] = 1;
    }
    for (let i = size - 8; i < size; i++) {
      isFunc[8][i] = 1;
      isFunc[i][8] = 1;
    }

    // Version info for v >= 7
    if (VERSION_BITS[vNum]) {
      const vb = VERSION_BITS[vNum];
      for (let i = 0; i < 18; i++) {
        const bit = (vb >>> i) & 1;
        const a = Math.floor(i / 3), b = size - 11 + (i % 3);
        setFunc(a, b, bit);
        setFunc(b, a, bit);
      }
    }

    // Place data bits (zigzag) with Mask 0: (r + c) % 2 === 0
    let bitIdx = 0;
    const totalBits = finalBytes.length * 8;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      const upward = ((right + 1) & 2) === 0;
      for (let vert = 0; vert < size; vert++) {
        const r = upward ? (size - 1 - vert) : vert;
        for (let j = 0; j < 2; j++) {
          const c = right - j;
          if (isFunc[r][c]) continue;
          let bit = 0;
          if (bitIdx < totalBits) {
            bit = (finalBytes[bitIdx >> 3] >>> (7 - (bitIdx & 7))) & 1;
            bitIdx++;
          }
          if (((r + c) & 1) === 0) bit ^= 1;
          mat[r][c] = bit;
        }
      }
    }

    // Write format bits (EC M, Mask 0)
    for (let i = 0; i <= 5; i++) setFunc(8, i, (FORMAT_M_MASK0 >>> i) & 1);
    setFunc(8, 7, (FORMAT_M_MASK0 >>> 6) & 1);
    setFunc(8, 8, (FORMAT_M_MASK0 >>> 7) & 1);
    setFunc(7, 8, (FORMAT_M_MASK0 >>> 8) & 1);
    for (let i = 9; i < 15; i++) setFunc(14 - i, 8, (FORMAT_M_MASK0 >>> i) & 1);
    for (let i = 0; i < 8; i++) setFunc(size - 1 - i, 8, (FORMAT_M_MASK0 >>> i) & 1);
    for (let i = 8; i < 15; i++) setFunc(8, size - 15 + i, (FORMAT_M_MASK0 >>> i) & 1);

    return mat;
  }

  function toSvg(text, pxOrOpts = 216) {
    const px = (typeof pxOrOpts === 'object' && pxOrOpts !== null)
      ? (parseInt(pxOrOpts.size, 10) || 216)
      : (parseInt(pxOrOpts, 10) || 216);
    const mat = encodeMatrix(text);
    if (!mat) return null;
    const n = mat.length;
    const quiet = 3;
    const dim = n + quiet * 2;
    let d = '';
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (mat[r][c] === 1) {
          d += `M${c + quiet},${r + quiet}h1v1h-1z`;
        }
      }
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dim} ${dim}" width="${px}" height="${px}" shape-rendering="crispEdges" role="img" aria-label="Codice QR Grimorio"><rect width="${dim}" height="${dim}" fill="#FFFFFF"/><path d="${d}" fill="#14100C"/></svg>`;
  }

  window.GrimorioQR = {
    MAX_BYTES_PER_QR: 200,
    encodeMatrix,
    toSvg
  };
})();
