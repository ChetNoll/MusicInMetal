/* ==========================================================================
   Self-Contained QR Code Model 2 SVG Generator (Byte mode, EC Level M, V1-V10)
   Zero dependencies, zero external API calls.
   Exposes window.QRCodeSVG = { createMatrix(text), renderSVG(text, opts) }
   ========================================================================== */
(function (root) {
  "use strict";

  // ISO/IEC 18004 Table 9 - Level M block specs for Versions 1..10
  // [version, dataCodewords, ecPerBlock, group1Blocks, group1Data, group2Blocks, group2Data, alignCenters]
  const VERSION_SPECS = [
    null,
    [1,  16, 10, 1, 16, 0,  0, []],
    [2,  28, 16, 1, 28, 0,  0, [6, 18]],
    [3,  44, 26, 1, 44, 0,  0, [6, 22]],
    [4,  64, 18, 2, 32, 0,  0, [6, 26]],
    [5,  86, 24, 2, 43, 0,  0, [6, 30]],
    [6, 108, 16, 4, 27, 0,  0, [6, 34]],
    [7, 124, 18, 4, 31, 0,  0, [6, 22, 38]],
    [8, 154, 22, 2, 38, 2, 39, [6, 24, 42]],
    [9, 182, 22, 3, 36, 2, 37, [6, 26, 46]],
    [10, 216, 26, 4, 43, 1, 44, [6, 28, 50]],
  ];

  // Galois Field GF(256) with primitive polynomial 0x11D
  const GF_EXP = new Uint8Array(512);
  const GF_LOG = new Uint8Array(256);
  (function initGF() {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      GF_EXP[i] = x;
      GF_LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) {
      GF_EXP[i] = GF_EXP[i - 255];
    }
  })();

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return GF_EXP[GF_LOG[a] + GF_LOG[b]];
  }

  function rsGeneratorPoly(degree) {
    let poly = [1];
    for (let i = 0; i < degree; i++) {
      const next = new Array(poly.length + 1).fill(0);
      const factor = GF_EXP[i];
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], factor);
      }
      poly = next;
    }
    return poly;
  }

  function rsComputeRemainder(data, ecLen) {
    const gen = rsGeneratorPoly(ecLen);
    const rem = new Uint8Array(ecLen);
    for (let i = 0; i < data.length; i++) {
      const factor = data[i] ^ rem[0];
      rem.copyWithin(0, 1);
      rem[ecLen - 1] = 0;
      for (let j = 0; j < ecLen; j++) {
        rem[j] ^= gfMul(gen[j + 1], factor);
      }
    }
    return rem;
  }

  function utf8Bytes(str) {
    if (typeof TextEncoder !== "undefined") {
      return Array.from(new TextEncoder().encode(str));
    }
    const bytes = [];
    for (let i = 0; i < str.length; i++) {
      let c = str.charCodeAt(i);
      if (c < 0x80) bytes.push(c);
      else if (c < 0x800) bytes.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
      else bytes.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
    }
    return bytes;
  }

  function chooseVersion(byteLen) {
    for (let v = 1; v <= 10; v++) {
      const countBits = v <= 9 ? 8 : 16;
      const capBits = VERSION_SPECS[v][1] * 8;
      if (4 + countBits + byteLen * 8 <= capBits) {
        return v;
      }
    }
    throw new Error("QR payload too long for Versions 1–10 (Level M): " + byteLen + " bytes");
  }

  function encodeData(bytes, spec) {
    const version = spec[0];
    const totalData = spec[1];
    const bits = [];

    function pushBits(val, len) {
      for (let i = len - 1; i >= 0; i--) {
        bits.push((val >>> i) & 1);
      }
    }

    // Mode indicator: Byte (0100)
    pushBits(0b0100, 4);
    // Character count indicator
    pushBits(bytes.length, version <= 9 ? 8 : 16);
    // Payload bytes
    for (let i = 0; i < bytes.length; i++) {
      pushBits(bytes[i], 8);
    }
    // Terminator (up to 4 zero bits)
    const maxBits = totalData * 8;
    const termLen = Math.min(4, maxBits - bits.length);
    pushBits(0, termLen);
    // Pad to byte boundary
    while (bits.length % 8 !== 0) bits.push(0);

    const codewords = [];
    for (let i = 0; i < bits.length; i += 8) {
      let b = 0;
      for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
      codewords.push(b);
    }
    // Alternating pad bytes 0xEC, 0x11
    let padIdx = 0;
    while (codewords.length < totalData) {
      codewords.push(padIdx % 2 === 0 ? 0xec : 0x11);
      padIdx++;
    }
    return codewords;
  }

  function interleaveBlocks(dataCodewords, spec) {
    const ecPerBlock = spec[2];
    const g1Count = spec[3];
    const g1Len = spec[4];
    const g2Count = spec[5];
    const g2Len = spec[6];

    const blocks = [];
    const ecBlocks = [];
    let offset = 0;
    for (let i = 0; i < g1Count; i++) {
      const b = dataCodewords.slice(offset, offset + g1Len);
      offset += g1Len;
      blocks.push(b);
      ecBlocks.push(rsComputeRemainder(b, ecPerBlock));
    }
    for (let i = 0; i < g2Count; i++) {
      const b = dataCodewords.slice(offset, offset + g2Len);
      offset += g2Len;
      blocks.push(b);
      ecBlocks.push(rsComputeRemainder(b, ecPerBlock));
    }

    const result = [];
    const maxDataLen = Math.max(g1Len, g2Len);
    for (let i = 0; i < maxDataLen; i++) {
      for (let b = 0; b < blocks.length; b++) {
        if (i < blocks[b].length) result.push(blocks[b][i]);
      }
    }
    for (let i = 0; i < ecPerBlock; i++) {
      for (let b = 0; b < ecBlocks.length; b++) {
        result.push(ecBlocks[b][i]);
      }
    }
    return result;
  }

  function bchRemainder(val, gen, deg) {
    let r = val << deg;
    for (let i = 31; i >= deg; i--) {
      if ((r >>> i) & 1) r ^= gen << (i - deg);
    }
    return r;
  }

  function computeFormatBits(mask) {
    // EC Level M = 00
    const data = (0b00 << 3) | mask;
    return ((data << 10) | bchRemainder(data, 0x537, 10)) ^ 0x5412;
  }

  function computeVersionBits(version) {
    return (version << 12) | bchRemainder(version, 0x1f25, 12);
  }

  function buildBaseMatrix(version, alignCenters) {
    const size = version * 4 + 17;
    const modules = Array.from({ length: size }, () => new Uint8Array(size));
    const isFunc = Array.from({ length: size }, () => new Uint8Array(size));

    function setFunc(r, c, dark) {
      if (r < 0 || c < 0 || r >= size || c >= size) return;
      modules[r][c] = dark ? 1 : 0;
      isFunc[r][c] = 1;
    }

    function placeFinder(top, left) {
      for (let r = -1; r <= 7; r++) {
        for (let c = -1; c <= 7; c++) {
          const inOuter = r >= 0 && r <= 6 && c >= 0 && c <= 6;
          const onBorder = r === 0 || r === 6 || c === 0 || c === 6;
          const inCore = r >= 2 && r <= 4 && c >= 2 && c <= 4;
          setFunc(top + r, left + c, inOuter && (onBorder || inCore));
        }
      }
    }

    placeFinder(0, 0);
    placeFinder(0, size - 7);
    placeFinder(size - 7, 0);

    // Timing patterns
    for (let i = 8; i < size - 8; i++) {
      setFunc(6, i, i % 2 === 0);
      setFunc(i, 6, i % 2 === 0);
    }

    // Alignment patterns
    for (let i = 0; i < alignCenters.length; i++) {
      for (let j = 0; j < alignCenters.length; j++) {
        const cr = alignCenters[i];
        const cc = alignCenters[j];
        // Skip corners occupied by finder patterns
        if (
          (i === 0 && j === 0) ||
          (i === 0 && j === alignCenters.length - 1) ||
          (i === alignCenters.length - 1 && j === 0)
        ) {
          continue;
        }
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            const dist = Math.max(Math.abs(dr), Math.abs(dc));
            setFunc(cr + dr, cc + dc, dist !== 1);
          }
        }
      }
    }

    // Dark module
    setFunc(4 * version + 9, 8, true);

    // Reserve format information areas
    for (let i = 0; i < 9; i++) {
      if (i !== 6) {
        setFunc(8, i, false);
        setFunc(i, 8, false);
      }
    }
    for (let i = 0; i < 8; i++) {
      setFunc(8, size - 1 - i, false);
      if (i < 7) setFunc(size - 1 - i, 8, false);
    }

    // Version information for V7+
    if (version >= 7) {
      const vBits = computeVersionBits(version);
      for (let i = 0; i < 18; i++) {
        const dark = ((vBits >>> i) & 1) === 1;
        const a = size - 11 + (i % 3);
        const b = Math.floor(i / 3);
        setFunc(b, a, dark);
        setFunc(a, b, dark);
      }
    }

    return { size, modules, isFunc };
  }

  function placeData(base, codewords) {
    const size = base.size;
    const totalBits = codewords.length * 8;
    let bitIdx = 0;
    let upward = true;

    for (let col = size - 1; col >= 1; col -= 2) {
      if (col === 6) col = 5;
      for (let step = 0; step < size; step++) {
        const r = upward ? size - 1 - step : step;
        for (let offset = 0; offset < 2; offset++) {
          const c = col - offset;
          if (!base.isFunc[r][c]) {
            let dark = 0;
            if (bitIdx < totalBits) {
              dark = (codewords[bitIdx >>> 3] >>> (7 - (bitIdx & 7))) & 1;
              bitIdx++;
            }
            base.modules[r][c] = dark;
          }
        }
      }
      upward = !upward;
    }
  }

  function maskBit(mask, r, c) {
    switch (mask) {
      case 0: return (r + c) % 2 === 0;
      case 1: return r % 2 === 0;
      case 2: return c % 3 === 0;
      case 3: return (r + c) % 3 === 0;
      case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
      case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
      case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
      case 7: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
      default: return false;
    }
  }

  function applyFormat(modules, size, mask) {
    const fmt = computeFormatBits(mask);
    // Copy 1: top-left around finder
    for (let i = 0; i <= 5; i++) modules[8][i] = (fmt >>> (14 - i)) & 1;
    modules[8][7] = (fmt >>> 8) & 1;
    modules[8][8] = (fmt >>> 7) & 1;
    modules[7][8] = (fmt >>> 6) & 1;
    for (let i = 0; i <= 5; i++) modules[5 - i][8] = (fmt >>> (5 - i)) & 1;

    // Copy 2: bottom-left vertical + top-right horizontal
    for (let i = 0; i <= 6; i++) modules[size - 1 - i][8] = (fmt >>> (14 - i)) & 1;
    for (let i = 0; i <= 7; i++) modules[8][size - 8 + i] = (fmt >>> (7 - i)) & 1;
  }

  function computePenalty(modules, size) {
    let penalty = 0;

    // Rule 1: 5+ consecutive same-colored modules in row or column
    for (let r = 0; r < size; r++) {
      let run = 1;
      for (let c = 1; c < size; c++) {
        if (modules[r][c] === modules[r][c - 1]) {
          run++;
        } else {
          if (run >= 5) penalty += run - 2;
          run = 1;
        }
      }
      if (run >= 5) penalty += run - 2;
    }
    for (let c = 0; c < size; c++) {
      let run = 1;
      for (let r = 1; r < size; r++) {
        if (modules[r][c] === modules[r - 1][c]) {
          run++;
        } else {
          if (run >= 5) penalty += run - 2;
          run = 1;
        }
      }
      if (run >= 5) penalty += run - 2;
    }

    // Rule 2: 2x2 blocks of same color
    for (let r = 0; r < size - 1; r++) {
      for (let c = 0; c < size - 1; c++) {
        const v = modules[r][c];
        if (
          v === modules[r][c + 1] &&
          v === modules[r + 1][c] &&
          v === modules[r + 1][c + 1]
        ) {
          penalty += 3;
        }
      }
    }

    // Rule 3: Finder-like 1:1:3:1:1 pattern with 4 light modules on either side
    const patA = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0];
    const patB = [0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1];
    for (let r = 0; r < size; r++) {
      for (let c = 0; c <= size - 11; c++) {
        let matchA = true;
        let matchB = true;
        for (let k = 0; k < 11; k++) {
          if (modules[r][c + k] !== patA[k]) matchA = false;
          if (modules[r][c + k] !== patB[k]) matchB = false;
        }
        if (matchA || matchB) penalty += 40;
      }
    }
    for (let c = 0; c < size; c++) {
      for (let r = 0; r <= size - 11; r++) {
        let matchA = true;
        let matchB = true;
        for (let k = 0; k < 11; k++) {
          if (modules[r + k][c] !== patA[k]) matchA = false;
          if (modules[r + k][c] !== patB[k]) matchB = false;
        }
        if (matchA || matchB) penalty += 40;
      }
    }

    // Rule 4: Dark/light balance
    let darkCount = 0;
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) darkCount += modules[r][c];
    }
    const percent = (darkCount * 100) / (size * size);
    const k = Math.floor(Math.abs(percent - 50) / 5);
    penalty += k * 10;

    return penalty;
  }

  function createMatrix(text) {
    const bytes = utf8Bytes(String(text));
    const version = chooseVersion(bytes.length);
    const spec = VERSION_SPECS[version];
    const dataCw = encodeData(bytes, spec);
    const interleaved = interleaveBlocks(dataCw, spec);
    const base = buildBaseMatrix(version, spec[7]);
    placeData(base, interleaved);

    let bestMask = 0;
    let bestScore = Infinity;
    let bestModules = null;

    for (let m = 0; m < 8; m++) {
      const candidate = base.modules.map((row) => Uint8Array.from(row));
      for (let r = 0; r < base.size; r++) {
        for (let c = 0; c < base.size; c++) {
          if (!base.isFunc[r][c] && maskBit(m, r, c)) {
            candidate[r][c] ^= 1;
          }
        }
      }
      applyFormat(candidate, base.size, m);
      const score = computePenalty(candidate, base.size);
      if (score < bestScore) {
        bestScore = score;
        bestMask = m;
        bestModules = candidate;
      }
    }

    return {
      version: version,
      size: base.size,
      mask: bestMask,
      modules: bestModules,
    };
  }

  function escapeAttr(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/"/g, "&quot;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  function renderSVG(text, opts) {
    const options = opts || {};
    const quietZone = typeof options.quietZone === "number" ? options.quietZone : 4;
    const sizePx = typeof options.size === "number" ? options.size : 180;
    const label = options.label || ("QR code for " + text);
    const matrix = createMatrix(text);
    const dim = matrix.size + quietZone * 2;
    const paths = [];

    for (let r = 0; r < matrix.size; r++) {
      for (let c = 0; c < matrix.size; c++) {
        if (matrix.modules[r][c]) {
          paths.push("M" + (c + quietZone) + "," + (r + quietZone) + "h1v1h-1z");
        }
      }
    }

    return (
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' +
      dim +
      " " +
      dim +
      '" width="' +
      sizePx +
      '" height="' +
      sizePx +
      '" shape-rendering="crispEdges" role="img" aria-label="' +
      escapeAttr(label) +
      '">' +
      '<rect width="' +
      dim +
      '" height="' +
      dim +
      '" fill="#ffffff"/>' +
      '<path d="' +
      paths.join("") +
      '" fill="#000000"/>' +
      "</svg>"
    );
  }

  root.QRCodeSVG = {
    createMatrix: createMatrix,
    renderSVG: renderSVG,
  };
})(typeof window !== "undefined" ? window : globalThis);
