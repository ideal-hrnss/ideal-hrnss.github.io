import { memo, useEffect, useRef } from 'react'
import type { ThemeAccent, ThemeMode, ThemeTone, WallpaperId } from '../types/theme'
import { masterFrameScheduler } from '../utils/frameScheduler'
import {
  getLiveWallpaperCanvas,
  getWallpaperCssSize,
  getWallpaperFrameSeq,
  readHoleMorphSnapshot,
  subscribeHoleMorphWake
} from '../utils/surfaceMorphBus'
import { getWallpaperPalette } from '../utils/wallpapers'

export interface SiteGlassAndHoleCanvasProps {
  readonly themeMode: ThemeMode
  readonly themeAccent: ThemeAccent
  readonly themeTone: ThemeTone
  readonly wallpaperId: WallpaperId
  readonly holeMode: boolean
}

type SiteSurfaceKind = 'header' | 'window' | 'widget' | 'card' | 'bubble' | 'bar'

interface TrackedSurface {
  readonly el: HTMLElement
  readonly kind: SiteSurfaceKind
  readonly seed: number
  readonly holeOnly: boolean
  readonly featured: boolean
  x: number
  y: number
  w: number
  h: number
  radius: number
  alpha: number
  hidden: boolean
  styleDirty: boolean
  visible: boolean
}

interface BlurTarget {
  readonly fbo: WebGLFramebuffer
  readonly tex: WebGLTexture
  readonly width: number
  readonly height: number
}

const HOLE_CARD_SPAN_PX = 12
const HOLE_COMPACT_SPAN_PX = 7.5
const GLASS_PAD_PX = 14
const HOLE_NOISE_SIZE = 256
const MAX_CAPTURE_WIDTH = 960

const VERT_SRC = `#version 300 es
precision highp float;

layout(location = 0) in vec2 aQuad;

uniform vec2 uResolution;
uniform vec4 uRect;
uniform float uPad;

void main() {
  vec2 minPos = uRect.xy - vec2(uPad);
  vec2 size = uRect.zw + vec2(uPad * 2.0);
  vec2 posCss = minPos + aQuad * size;
  vec2 ndc = vec2(
    (posCss.x / uResolution.x) * 2.0 - 1.0,
    1.0 - (posCss.y / uResolution.y) * 2.0
  );
  gl_Position = vec4(ndc, 0.0, 1.0);
}
`

const KAWASE_VERT_SRC = `#version 300 es
precision highp float;

layout(location = 0) in vec2 aQuad;
out vec2 vUv;

void main() {
  vUv = aQuad;
  gl_Position = vec4(aQuad * 2.0 - 1.0, 0.0, 1.0);
}
`

const KAWASE_FRAG_SRC = `#version 300 es
precision highp float;

in vec2 vUv;
uniform sampler2D uSource;
uniform vec2 uHalfPixel;
uniform float uOffset;
out vec4 outColor;

void main() {
  vec2 uv = clamp(vUv, vec2(0.001), vec2(0.999));
  vec2 off = uHalfPixel * uOffset;
  vec4 sum = texture(uSource, uv) * 4.0;
  sum += texture(uSource, clamp(uv - off, vec2(0.001), vec2(0.999)));
  sum += texture(uSource, clamp(uv + off, vec2(0.001), vec2(0.999)));
  sum += texture(uSource, clamp(uv + vec2(off.x, -off.y), vec2(0.001), vec2(0.999)));
  sum += texture(uSource, clamp(uv + vec2(-off.x, off.y), vec2(0.001), vec2(0.999)));
  outColor = sum / 8.0;
}
`

const FRAG_SRC = `#version 300 es
precision highp float;

uniform sampler2D uWallpaper;
uniform sampler2D uBlurHalf;
uniform sampler2D uBlurQuarter;
uniform sampler2D uHoleNoise;
uniform float uHasMipBlur;
uniform vec2 uResolution;
uniform vec2 uBufferSize;
uniform vec2 uWallpaperSize;
uniform float uDpr;
uniform vec4 uRect;
uniform float uRadius;
uniform float uBezel;
uniform float uRefract;
uniform float uDispersion;
uniform float uFrostPx;
uniform float uTintAlpha;
uniform float uSheenBoost;
uniform float uShadowStrength;
uniform float uRimBoost;
uniform float uSurfaceAlpha;
uniform float uIsLight;
uniform float uIsHoleCapable;
uniform float uGlassCapable;
uniform float uIsFeatured;
uniform float uOuterSpan;
uniform float uHoleSeed;
uniform float uTime;
uniform vec3 uAccentRgb;
uniform vec3 uCursor;
uniform float uHoleMorph;
uniform float uHoleMorphActive;
uniform float uHoleMorphDir;
uniform vec2 uHoleOrigin;
uniform float uHoleMaxRadius;

out vec4 outColor;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float sdRoundedBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
}

vec2 sdRoundedBoxGrad(vec2 p, vec2 b, float r) {
  vec2 s = sign(p);
  vec2 q = abs(p) - b + vec2(r);
  if (q.x > 0.0 && q.y > 0.0) {
    return s * normalize(q);
  }
  return (q.x > q.y) ? vec2(s.x, 0.0) : vec2(0.0, s.y);
}

vec2 cssToWallpaperUv(vec2 cssPos) {
  return clamp(cssPos / max(uWallpaperSize, vec2(1.0)), vec2(0.001), vec2(0.999));
}

vec3 sampleDualKawase(vec2 cssPos, float blurPx) {
  vec2 centerUv = cssToWallpaperUv(cssPos);
  if (blurPx < 0.15) {
    return texture(uWallpaper, centerUv).rgb;
  }

  vec2 resSafe = max(uWallpaperSize, vec2(1.0));
  if (uHasMipBlur > 0.5) {
    if (blurPx < 12.5) {
      vec2 micro = (vec2(1.0) / resSafe) * min(blurPx, 5.0);
      vec3 halfC = (
        texture(uBlurHalf, centerUv).rgb * 0.52 +
        texture(uBlurHalf, clamp(centerUv + micro, vec2(0.001), vec2(0.999))).rgb * 0.24 +
        texture(uBlurHalf, clamp(centerUv - micro, vec2(0.001), vec2(0.999))).rgb * 0.24
      );
      if (blurPx < 5.0) {
        vec3 base = texture(uWallpaper, centerUv).rgb;
        return mix(base, halfC, smoothstep(0.15, 5.0, blurPx));
      }
      vec2 qStep = (vec2(1.0) / resSafe) * clamp((blurPx - 4.0) * 1.15, 1.5, 11.0);
      vec3 quarterC = (
        texture(uBlurQuarter, centerUv).rgb * 0.44 +
        texture(uBlurQuarter, clamp(centerUv + qStep, vec2(0.001), vec2(0.999))).rgb * 0.14 +
        texture(uBlurQuarter, clamp(centerUv - qStep, vec2(0.001), vec2(0.999))).rgb * 0.14 +
        texture(uBlurQuarter, clamp(centerUv + vec2(qStep.x, -qStep.y), vec2(0.001), vec2(0.999))).rgb * 0.14 +
        texture(uBlurQuarter, clamp(centerUv + vec2(-qStep.x, qStep.y), vec2(0.001), vec2(0.999))).rgb * 0.14
      );
      return mix(halfC, quarterC, smoothstep(5.0, 12.5, blurPx));
    }

    vec2 qStep = (vec2(1.0) / resSafe) * clamp((blurPx - 4.0) * 1.15, 1.5, 11.0);
    vec3 quarterC = (
      texture(uBlurQuarter, centerUv).rgb * 0.44 +
      texture(uBlurQuarter, clamp(centerUv + qStep, vec2(0.001), vec2(0.999))).rgb * 0.14 +
      texture(uBlurQuarter, clamp(centerUv - qStep, vec2(0.001), vec2(0.999))).rgb * 0.14 +
      texture(uBlurQuarter, clamp(centerUv + vec2(qStep.x, -qStep.y), vec2(0.001), vec2(0.999))).rgb * 0.14 +
      texture(uBlurQuarter, clamp(centerUv + vec2(-qStep.x, qStep.y), vec2(0.001), vec2(0.999))).rgb * 0.14
    );
    vec2 wideStep = (vec2(1.0) / resSafe) * clamp((blurPx - 6.0) * 1.65, 6.0, 24.0);
    vec3 deepC = (
      quarterC * 0.36 +
      texture(uBlurQuarter, clamp(centerUv + vec2(wideStep.x, 0.0), vec2(0.001), vec2(0.999))).rgb * 0.16 +
      texture(uBlurQuarter, clamp(centerUv - vec2(wideStep.x, 0.0), vec2(0.001), vec2(0.999))).rgb * 0.16 +
      texture(uBlurQuarter, clamp(centerUv + vec2(0.0, wideStep.y), vec2(0.001), vec2(0.999))).rgb * 0.16 +
      texture(uBlurQuarter, clamp(centerUv - vec2(0.0, wideStep.y), vec2(0.001), vec2(0.999))).rgb * 0.16
    );
    return mix(quarterC, deepC, smoothstep(12.5, 22.0, blurPx));
  }

  vec3 base = texture(uWallpaper, centerUv).rgb;
  vec2 pxToUv = (vec2(1.0) / resSafe) * blurPx;
  vec3 acc = base * 0.24;
  acc += texture(uWallpaper, clamp(centerUv + vec2(1.0, 0.0) * pxToUv, vec2(0.001), vec2(0.999))).rgb * 0.19;
  acc += texture(uWallpaper, clamp(centerUv - vec2(1.0, 0.0) * pxToUv, vec2(0.001), vec2(0.999))).rgb * 0.19;
  acc += texture(uWallpaper, clamp(centerUv + vec2(0.0, 1.0) * pxToUv, vec2(0.001), vec2(0.999))).rgb * 0.19;
  acc += texture(uWallpaper, clamp(centerUv - vec2(0.0, 1.0) * pxToUv, vec2(0.001), vec2(0.999))).rgb * 0.19;
  return acc;
}

vec3 adjustSaturation(vec3 c, float sat) {
  float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
  return mix(vec3(luma), c, sat);
}

vec4 evalHoleSurface(vec2 fragCss, vec2 p, vec2 halfSize, float r, float d, float holeScale) {
  vec2 seedUv = vec2(uHoleSeed * 0.1731, uHoleSeed * 0.1173);
  vec2 rimDrift = vec2(
    sin(uTime * 0.62 + uHoleSeed * 0.61),
    cos(uTime * 0.51 - uHoleSeed * 0.43)
  ) * 0.0075;
  vec4 nCoarse = texture(uHoleNoise, p * 0.0022 + seedUv + rimDrift * 0.4);
  vec4 nDetail = texture(uHoleNoise, p * 0.0072 + seedUv * 1.9 + vec2(0.37, -0.29) + rimDrift);

  float nLow = nCoarse.r - 0.5;
  float nMid = nCoarse.g - 0.5;
  float nFine = nDetail.g - 0.5;
  float edgeBreath = sin(uTime * 0.95 + uHoleSeed * 0.9 + nLow * 6.2831853) * 0.24;
  // Деликатная живая микро-фактура разлома (<= 2.2px): плашки остаются геометрически ровными и не налезают на соседей
  float edgeWarp = (nLow * 1.95 + nMid * 0.78 + nFine * 0.28 + edgeBreath) * holeScale;
  float dHole = d + edgeWarp;

  float span = max(uOuterSpan, 4.0);
  if (dHole > span) return vec4(0.0);

  float h0 = nDetail.r;
  vec2 bumpGrad = (nDetail.ba - vec2(0.5)) * 1.65 * holeScale;
  vec2 baseGrad = sdRoundedBoxGrad(p, halfSize, r);
  vec2 holeNormal = normalize(baseGrad + bumpGrad * 0.35);
  vec2 tang = vec2(-holeNormal.y, holeNormal.x);

  float perimAng = atan(p.y, p.x);
  float sway = sin(uTime * 0.85 + uHoleSeed * 0.37) * 1.4 + cos(uTime * 0.45 - uHoleSeed * 0.23) * 0.7;
  float fallWave = sin(perimAng * 2.0 + sway + nLow * 3.8);
  float grain = hash21(fragCss * 0.75 + seedUv * 97.0);
  float alphaBase = clamp(uSurfaceAlpha * holeScale, 0.0, 1.0);

  float edgeBand = exp(-abs(dHole - 0.8) / 3.2);
  float rimSparkle = 0.0;
  if (edgeBand > 0.1) {
    vec2 spCoord = (p + holeNormal * (uTime * 2.8) + vec2(uHoleSeed * 13.7, -uHoleSeed * 9.3)) / 9.0;
    vec2 spCell = floor(spCoord);
    vec2 spUv = fract(spCoord) - vec2(0.5);
    float cellRnd = hash21(spCell + vec2(uHoleSeed * 0.71, uHoleSeed * 0.31));
    if (cellRnd > 0.88) {
      float phase = cellRnd * 47.0 + uHoleSeed * 2.3;
      float freq = 1.25 + fract(cellRnd * 19.3) * 1.45;
      float twinkle = pow(0.5 + 0.5 * sin(uTime * freq + phase), 16.0);
      vec2 jitter = (vec2(hash21(spCell * 1.9 + 3.1), hash21(spCell * 2.7 + 7.4)) - 0.5) * 0.42;
      float pinpoint = smoothstep(0.26, 0.04, length(spUv - jitter));
      rimSparkle = pinpoint * twinkle * edgeBand;
    }
  }

  float lightMode = step(0.5, uIsLight);
  vec3 darkAbyss = vec3(0.0) + vec3(max(0.0, (grain - 0.5) * 0.006));
  vec3 lightFloor = vec3(0.978) + vec3((grain - 0.5) * 0.006);
  float wallShade = dot(-holeNormal, vec2(-0.70710678, -0.70710678));
  float wallShade01 = clamp(wallShade * 0.5 + 0.5, 0.0, 1.0);
  vec3 sparkCol = mix(
    mix(vec3(0.92), uAccentRgb, uIsFeatured * 0.55),
    mix(vec3(0.22), uAccentRgb, 0.45 + uIsFeatured * 0.35),
    lightMode
  );

  // Компактный внешний склон затягивания обоев без грязного серого ореола вокруг карточки
  if (dHole > 0.0) {
    float normSpan = clamp(1.0 - dHole / span, 0.0, 1.0);
    float pullCurve = normSpan * normSpan * (3.0 - 2.0 * normSpan);
    float dispMag = pullCurve * (13.5 + (h0 - 0.45) * 4.5) * holeScale;
    float swirlMag = pullCurve * fallWave * 2.0 * holeScale;
    vec2 samplePos = fragCss - holeNormal * dispMag + tang * swirlMag;
    float outerBlur = pullCurve * 3.5 * holeScale;

    float chromaShift = pullCurve * 1.8 * holeScale;
    vec3 colC = sampleDualKawase(samplePos, outerBlur);
    vec3 colR = sampleDualKawase(samplePos - holeNormal * chromaShift, outerBlur);
    vec3 colB = sampleDualKawase(samplePos + holeNormal * chromaShift, outerBlur);
    vec3 warpedWp = vec3(colR.r, colC.g, colB.b);

    float slopeShadowDark = mix(1.0, 0.32, pow(pullCurve, 1.25));
    vec3 slopeDark = mix(darkAbyss, warpedWp, slopeShadowDark);
    vec3 slopeLight = mix(warpedWp, vec3(0.945), pullCurve * 0.32);

    vec3 slopeCol = mix(slopeDark, slopeLight, lightMode);
    slopeCol += sparkCol * rimSparkle * mix(0.32, 0.18, lightMode);

    float outA = clamp(pullCurve * 0.82 * alphaBase, 0.0, 1.0);
    if (outA < 0.004) return vec4(0.0);
    return vec4(slopeCol * outA, outA);
  }

  float depth = max(-dHole, 0.0);
  // Аккуратная кромка разлома у периметра колодца (чёткая геометрия во всех 4 матрицах)
  float innerLip = exp(-depth / 2.2);
  vec3 lipTintDark = mix(vec3(0.14), uAccentRgb, 0.25 + uIsFeatured * 0.45) * innerLip * (0.38 + max(wallShade, 0.0) * 0.35);
  vec3 lipTintLight = mix(vec3(0.78), uAccentRgb, 0.18 + uIsFeatured * 0.42);

  if (depth >= 24.0) {
    vec3 cavityColFast = mix(darkAbyss, lightFloor, lightMode);
    float cavityAFast = clamp(mix(0.992, 0.985, lightMode) * alphaBase, 0.0, 1.0);
    return vec4(cavityColFast * cavityAFast, cavityAFast);
  }

  float wallFalloff = exp(-depth / 9.5);
  float wallPull = (14.0 + depth * 1.45 + (h0 - 0.45) * 4.5) * holeScale;
  float wallSwirl = wallFalloff * fallWave * 2.2 * holeScale;
  vec2 wallSamplePos = fragCss - holeNormal * wallPull + tang * wallSwirl;
  float wallBlur = (4.0 + depth * 0.42) * holeScale;

  float wallChroma = wallFalloff * 2.0 * holeScale;
  vec3 wC = sampleDualKawase(wallSamplePos, wallBlur);
  vec3 wR = sampleDualKawase(wallSamplePos - holeNormal * wallChroma, wallBlur);
  vec3 wB = sampleDualKawase(wallSamplePos + holeNormal * wallChroma, wallBlur);
  vec3 wallWp = vec3(wR.r, wC.g, wB.b);

  float deepMask = smoothstep(0.0, 22.0, depth);
  vec3 fallingDark = wallWp * 0.24 * wallFalloff + lipTintDark + sparkCol * rimSparkle * 0.24 * wallFalloff;
  vec3 cavityDark = mix(darkAbyss + fallingDark, darkAbyss, deepMask);

  // Направленная вогнутая светотень -45° в светлой чаше без серых пятен
  vec3 lightWallShade = mix(vec3(0.895), vec3(0.992), wallShade01);
  lightWallShade = mix(lightWallShade, lipTintLight, innerLip * (0.42 + uIsFeatured * 0.25));
  vec3 lightWallCol = mix(lightWallShade, wallWp * 0.96, 0.22 * wallFalloff);
  vec3 cavityLight = mix(lightFloor, lightWallCol, 0.76 * wallFalloff);
  cavityLight = mix(cavityLight, lightFloor, deepMask * 0.9);
  cavityLight += sparkCol * rimSparkle * 0.14 * wallFalloff;

  vec3 cavityCol = mix(cavityDark, cavityLight, lightMode);
  float cavityA = clamp(
    mix(mix(0.965, 0.955, lightMode), mix(0.992, 0.985, lightMode), deepMask) * alphaBase,
    0.0,
    1.0
  );
  return vec4(cavityCol * cavityA, cavityA);
}

vec4 evalGlassSurface(
  vec2 fragCss,
  vec2 p,
  vec2 halfSize,
  float r,
  float d,
  float glassScale,
  float crest
) {
  if (d > 1.0) {
    float shadowOffsetD = sdRoundedBox(p - vec2(0.0, 4.5), halfSize, r);
    float sh = exp(-max(shadowOffsetD, 0.0) * 0.24) * uShadowStrength;

    float outerGlowAlpha = 0.0;
    vec3 outerGlowRgb = vec3(0.0);
    float outerEdgeMask = exp(-d * 0.28);
    if (uCursor.z > 0.01 && outerEdgeMask > 0.02) {
      float cd = length(fragCss - uCursor.xy);
      float cMask = exp(-cd / 120.0) * uCursor.z * outerEdgeMask;
      vec3 cursorOuterCol = mix(vec3(1.0), uAccentRgb, 0.55);
      outerGlowRgb += cursorOuterCol * cMask * 0.32;
      outerGlowAlpha = max(outerGlowAlpha, cMask * 0.22);
    }

    float combA = max(sh, outerGlowAlpha) * clamp(uSurfaceAlpha * glassScale, 0.0, 1.0);
    if (combA < 0.003) return vec4(0.0);
    vec3 finOutRgb = mix(vec3(0.0), outerGlowRgb, clamp(outerGlowAlpha / max(max(sh, outerGlowAlpha), 0.001), 0.0, 1.0));
    return vec4(finOutRgb * combA, combA);
  }

  float mask = smoothstep(0.85, -0.75, d);
  float edgeDist = max(-d, 0.0);
  float bezel = max(uBezel, 4.0);
  float t = clamp(edgeDist / bezel, 0.0, 1.0);

  float edgeCurve = pow(1.0 - t, 2.35);
  float innerBand = smoothstep(0.0, 0.24, t) * (1.0 - smoothstep(0.28, 0.92, t));
  vec2 grad = sdRoundedBoxGrad(p, halfSize, r);

  float dispBoost = uDispersion * (1.0 + crest * 1.35);
  vec2 refractShift = -grad * edgeCurve * bezel * 1.55 * uRefract;
  vec2 centerDome = -(p / max(halfSize, vec2(1.0))) * 3.2 * uRefract;
  vec2 dispShift = -grad * edgeCurve * bezel * dispBoost * uRefract;

  float blurPx = (uFrostPx <= 0.001 && edgeCurve <= 0.03) ? 0.0 : (uFrostPx + edgeCurve * 2.2);
  vec2 baseSample = fragCss + refractShift + centerDome;

  vec3 colG = (blurPx <= 0.001)
    ? texture(uWallpaper, cssToWallpaperUv(baseSample)).rgb
    : sampleDualKawase(baseSample, blurPx);
  vec3 glassCol;
  if (edgeCurve > 0.03 && uRefract > 0.05) {
    float dispBlur = blurPx * 0.85;
    float rCh = (dispBlur <= 0.001)
      ? texture(uWallpaper, cssToWallpaperUv(baseSample - dispShift)).r
      : sampleDualKawase(baseSample - dispShift, dispBlur).r;
    float bCh = (dispBlur <= 0.001)
      ? texture(uWallpaper, cssToWallpaperUv(baseSample + dispShift)).b
      : sampleDualKawase(baseSample + dispShift, dispBlur).b;
    glassCol = vec3(rCh, colG.g, bCh);
  } else {
    glassCol = colG;
  }

  float satBoost = mix(1.16, 1.46, edgeCurve);
  glassCol = adjustSaturation(glassCol, satBoost);
  glassCol *= mix(1.0, 1.07, edgeCurve);

  vec3 deepSample = (uHasMipBlur > 0.5)
    ? texture(uBlurQuarter, cssToWallpaperUv(fragCss)).rgb
    : colG;
  float bgLuma = dot(deepSample, vec3(0.2126, 0.7152, 0.0722));
  float adaptiveTint = (uIsLight > 0.5)
    ? clamp(uTintAlpha + (1.0 - bgLuma) * 0.14, 0.14, 0.90)
    : clamp(uTintAlpha + bgLuma * 0.18, 0.16, 0.90);

  vec3 baseTintRgb = (uIsLight > 0.5) ? vec3(1.0) : vec3(0.0);
  glassCol = mix(glassCol, baseTintRgb, adaptiveTint);

  const vec2 KEY_LIGHT_45 = vec2(-0.70710678, -0.70710678);
  const vec2 FILL_LIGHT_45 = vec2(0.70710678, 0.70710678);

  vec2 normP = p / max(halfSize, vec2(1.0));
  float sheenDiag = smoothstep(0.58, -0.86, dot(normP, FILL_LIGHT_45));
  glassCol += vec3(1.0) * sheenDiag * (uIsLight > 0.5 ? 0.11 : 0.05) * uSheenBoost;

  float keyDot = max(dot(grad, KEY_LIGHT_45), 0.0);
  float fillDot = max(dot(grad, FILL_LIGHT_45), 0.0);

  float bevelGlint = (pow(keyDot, 2.2) * 0.22 + pow(fillDot, 2.8) * 0.11) * (edgeCurve * 0.7 + innerBand * 0.5) * uRimBoost;
  glassCol += vec3(1.0) * bevelGlint;

  if (crest > 0.01) {
    vec3 crestCol = (uIsLight > 0.5)
      ? mix(vec3(0.18), uAccentRgb, 0.55)
      : mix(vec3(1.0), uAccentRgb, 0.6);
    glassCol = mix(glassCol, crestCol, crest * (0.12 + edgeCurve * 0.24));
  }

  float dynamicRimBoost = uIsFeatured * 0.35;
  vec3 dynamicRimTint = uAccentRgb * (uIsFeatured * (edgeCurve * 0.16 + 0.02));
  if (uCursor.z > 0.005) {
    float cDist = length(fragCss - uCursor.xy);
    float cProximity = exp(-cDist / 145.0) * uCursor.z;
    vec3 cursorRimCol = mix(vec3(1.0), uAccentRgb, 0.55);
    dynamicRimBoost += cProximity * 0.62;
    dynamicRimTint += cursorRimCol * cProximity * (edgeCurve * 0.24 + 0.05);
  }
  glassCol += dynamicRimTint;

  float hairline = 1.0 - smoothstep(0.0, 1.35, edgeDist);
  float innerRim = (1.0 - smoothstep(0.85, 2.9, edgeDist)) * 0.20;
  float rimDirectional = 0.36 + 0.64 * pow(keyDot, 1.2) + 0.40 * pow(fillDot, 1.5);
  float rimIntensity = clamp((hairline * 0.88 + innerRim) * rimDirectional * (uRimBoost + dynamicRimBoost), 0.0, 1.0);
  vec3 rimBase = (uIsLight > 0.5) ? vec3(0.14) : vec3(1.0);
  vec3 rimColor = clamp(
    mix(rimBase, vec3(1.0), (uIsLight > 0.5) ? pow(keyDot, 1.3) * 0.82 : 1.0) + dynamicRimTint * 0.55,
    vec3(0.0),
    vec3(1.0)
  );
  if (uIsFeatured > 0.5) {
    rimColor = mix(rimColor, uAccentRgb, uIsLight > 0.5 ? 0.65 : 0.58);
  }
  glassCol = mix(glassCol, rimColor, rimIntensity * (uIsLight > 0.5 ? 0.56 : 0.88));

  float outsideShadow = exp(-max(d, 0.0) * 0.24) * uShadowStrength;
  vec3 finalRgb = mix(vec3(0.0), glassCol, mask);
  float finalAlpha = max(mask, outsideShadow) * clamp(uSurfaceAlpha * glassScale, 0.0, 1.0);
  return vec4(finalRgb * finalAlpha, finalAlpha);
}

void main() {
  vec2 bufSafe = max(uBufferSize, vec2(1.0));
  vec2 fragCss = vec2(
    (gl_FragCoord.x / bufSafe.x) * uResolution.x,
    (1.0 - gl_FragCoord.y / bufSafe.y) * uResolution.y
  );
  vec2 halfSize = uRect.zw * 0.5;
  vec2 center = uRect.xy + halfSize;
  vec2 p = fragCss - center;
  float r = min(uRadius, min(halfSize.x, halfSize.y));
  float d = sdRoundedBox(p, halfSize, r);

  float localHole = clamp(uHoleMorph, 0.0, 1.0);
  if (uHoleMorphActive > 0.5) {
    float distOrig = length(fragCss - uHoleOrigin);
    if (uHoleMorphDir > 0.0) {
      float waveR = (1.0 - pow(1.0 - localHole, 3.1)) * uHoleMaxRadius;
      localHole = 1.0 - smoothstep(waveR - 46.0, waveR + 46.0, distOrig);
    } else {
      float waveR = (1.0 - pow(localHole, 3.0)) * uHoleMaxRadius;
      float localGlass = 1.0 - smoothstep(waveR - 62.0, waveR + 62.0, distOrig);
      localHole = 1.0 - localGlass;
    }
  }

  float glassWeight = (1.0 - localHole) * uGlassCapable;
  float holeWeight = localHole * uIsHoleCapable;
  float crest = (uHoleMorphActive > 0.5) ? (4.0 * localHole * (1.0 - localHole)) : 0.0;

  if (glassWeight < 0.004 && holeWeight < 0.004) discard;

  vec4 glassCol = vec4(0.0);
  if (glassWeight >= 0.004 && d <= 14.0) {
    glassCol = evalGlassSurface(fragCss, p, halfSize, r, d, glassWeight, crest);
  }

  vec4 holeCol = vec4(0.0);
  if (holeWeight >= 0.004) {
    holeCol = evalHoleSurface(fragCss, p, halfSize, r, d, holeWeight);
  }

  vec4 combined = glassCol + holeCol;
  if (combined.a < 0.003) discard;
  outColor = combined;
}
`

function periodicHash(ix: number, iy: number, period: number, seed: number): number {
  const x = ((ix % period) + period) % period
  const y = ((iy % period) + period) % period
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041)
  h = (h ^ (h >>> 13)) >>> 0
  h = Math.imul(h, 1274126177) >>> 0
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

function periodicNoise(u: number, v: number, period: number, seed: number): number {
  const x = u * period
  const y = v * period
  const ix = Math.floor(x)
  const iy = Math.floor(y)
  const fx = x - ix
  const fy = y - iy
  const ux = fx * fx * (3 - 2 * fx)
  const uy = fy * fy * (3 - 2 * fy)
  const a = periodicHash(ix, iy, period, seed)
  const b = periodicHash(ix + 1, iy, period, seed)
  const c = periodicHash(ix, iy + 1, period, seed)
  const d = periodicHash(ix + 1, iy + 1, period, seed)
  return (a + (b - a) * ux) * (1 - uy) + (c + (d - c) * ux) * uy
}

function periodicFbm(u: number, v: number, basePeriod: number, seed: number): number {
  let sum = 0
  let amp = 0.52
  let norm = 0
  let period = basePeriod
  for (let oct = 0; oct < 4; oct++) {
    sum += amp * periodicNoise(u, v, period, seed + oct * 31)
    norm += amp
    period *= 2
    amp *= 0.48
  }
  return sum / norm
}

let cachedHoleNoiseBytes: Uint8Array | null = null

function getHoleNoisePixels(): Uint8Array {
  if (cachedHoleNoiseBytes) return cachedHoleNoiseBytes
  const size = HOLE_NOISE_SIZE
  const lowField = new Float32Array(size * size)
  const midField = new Float32Array(size * size)
  for (let y = 0; y < size; y++) {
    const v = y / size
    for (let x = 0; x < size; x++) {
      const u = x / size
      const idx = y * size + x
      lowField[idx] = periodicFbm(u, v, 8, 17)
      midField[idx] = periodicFbm(u + 0.37, v + 0.61, 20, 89)
    }
  }
  const data = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size
    const yp = (y + 1) % size
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size
      const xp = (x + 1) % size
      const idx = y * size + x
      const rVal = lowField[idx] ?? 0.5
      const gVal = midField[idx] ?? 0.5
      const dx = ((lowField[y * size + xp] ?? 0.5) - (lowField[y * size + xm] ?? 0.5)) * 6.5
      const dy = ((lowField[yp * size + x] ?? 0.5) - (lowField[ym * size + x] ?? 0.5)) * 6.5
      const p = idx * 4
      data[p] = Math.max(0, Math.min(255, Math.round(rVal * 255)))
      data[p + 1] = Math.max(0, Math.min(255, Math.round(gVal * 255)))
      data[p + 2] = Math.max(
        0,
        Math.min(255, Math.round((0.5 + Math.max(-0.5, Math.min(0.5, dx))) * 255))
      )
      data[p + 3] = Math.max(
        0,
        Math.min(255, Math.round((0.5 + Math.max(-0.5, Math.min(0.5, dy))) * 255))
      )
    }
  }
  cachedHoleNoiseBytes = data
  return data
}

function compileShader(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader | null {
  const shader = gl.createShader(type)
  if (!shader) return null
  gl.shaderSource(shader, src)
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader)
    return null
  }
  return shader
}

function linkProgram(
  gl: WebGL2RenderingContext,
  vertSrc: string,
  fragSrc: string
): WebGLProgram | null {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vertSrc)
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fragSrc)
  if (!vs || !fs) {
    if (vs) gl.deleteShader(vs)
    if (fs) gl.deleteShader(fs)
    return null
  }
  const prog = gl.createProgram()
  gl.attachShader(prog, vs)
  gl.attachShader(prog, fs)
  gl.linkProgram(prog)
  gl.deleteShader(vs)
  gl.deleteShader(fs)
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    gl.deleteProgram(prog)
    return null
  }
  return prog
}

function createBlurTarget(
  gl: WebGL2RenderingContext,
  width: number,
  height: number
): BlurTarget | null {
  const tex = gl.createTexture()
  const fbo = gl.createFramebuffer()
  gl.bindTexture(gl.TEXTURE_2D, tex)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)

  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo)
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0)
  const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE
  gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  if (!ok) {
    gl.deleteFramebuffer(fbo)
    gl.deleteTexture(tex)
    return null
  }
  return { fbo, tex, width, height }
}

function deleteBlurTarget(gl: WebGL2RenderingContext, target: BlurTarget | null): void {
  if (!target) return
  gl.deleteFramebuffer(target.fbo)
  gl.deleteTexture(target.tex)
}

function parseSurfaceKind(value: string | undefined): SiteSurfaceKind | null {
  if (
    value === 'header' ||
    value === 'window' ||
    value === 'widget' ||
    value === 'card' ||
    value === 'bubble' ||
    value === 'bar'
  ) {
    return value
  }
  return null
}

function isTierBKind(kind: SiteSurfaceKind): boolean {
  return kind === 'card' || kind === 'bubble' || kind === 'bar'
}

function isCompactHoleKind(kind: SiteSurfaceKind): boolean {
  return kind === 'bubble' || kind === 'bar'
}

function hashSeedString(str: string): number {
  let h = 2166136261
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return ((h >>> 0) % 1000) / 10
}

function getSurfaceStyleParams(
  kind: SiteSurfaceKind,
  isLight: boolean
): {
  readonly bezel: number
  readonly refract: number
  readonly dispersion: number
  readonly frostPx: number
  readonly tintAlpha: number
  readonly sheenBoost: number
  readonly shadow: number
  readonly rimBoost: number
} {
  if (kind === 'header') {
    return {
      bezel: 13,
      refract: 0.88,
      dispersion: 0.22,
      frostPx: 14.0,
      tintAlpha: isLight ? 0.68 : 0.52,
      sheenBoost: 1.0,
      shadow: isLight ? 0.11 : 0.3,
      rimBoost: 1.06
    }
  }
  if (kind === 'window') {
    return {
      bezel: 18,
      refract: 0.94,
      dispersion: 0.24,
      frostPx: 16.5,
      tintAlpha: isLight ? 0.72 : 0.58,
      sheenBoost: 1.02,
      shadow: isLight ? 0.13 : 0.34,
      rimBoost: 1.08
    }
  }
  if (kind === 'widget') {
    return {
      bezel: 13,
      refract: 0.84,
      dispersion: 0.2,
      frostPx: 15.0,
      tintAlpha: isLight ? 0.64 : 0.48,
      sheenBoost: 1.0,
      shadow: isLight ? 0.09 : 0.22,
      rimBoost: 1.02
    }
  }
  if (kind === 'bubble') {
    return {
      bezel: 14,
      refract: 0.88,
      dispersion: 0.22,
      frostPx: 17.0,
      tintAlpha: isLight ? 0.72 : 0.58,
      sheenBoost: 1.04,
      shadow: isLight ? 0.1 : 0.26,
      rimBoost: 1.08
    }
  }
  if (kind === 'bar') {
    return {
      bezel: 12,
      refract: 0.9,
      dispersion: 0.22,
      frostPx: 17.0,
      tintAlpha: isLight ? 0.74 : 0.6,
      sheenBoost: 1.04,
      shadow: isLight ? 0.11 : 0.28,
      rimBoost: 1.1
    }
  }
  return {
    bezel: 16,
    refract: 0.9,
    dispersion: 0.22,
    frostPx: 17.5,
    tintAlpha: isLight ? 0.72 : 0.58,
    sheenBoost: 1.02,
    shadow: isLight ? 0.12 : 0.3,
    rimBoost: 1.08
  }
}

export const SiteGlassAndHoleCanvas = memo(function SiteGlassAndHoleCanvas({
  themeMode,
  themeAccent,
  themeTone,
  wallpaperId,
  holeMode
}: SiteGlassAndHoleCanvasProps): React.JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const propsRef = useRef({ themeMode, themeAccent, themeTone, wallpaperId, holeMode })
  const wakeRef = useRef<() => void>(() => undefined)

  useEffect(() => {
    propsRef.current = { themeMode, themeAccent, themeTone, wallpaperId, holeMode }
    wakeRef.current()
  }, [themeMode, themeAccent, themeTone, wallpaperId, holeMode])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || typeof window === 'undefined' || typeof document === 'undefined') return

    const reducedTransparencyQuery =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-transparency: reduce)')
        : null
    const reducedMotionQuery =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null
    const coarsePointerQuery =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(pointer: coarse)')
        : null
    const finePointerQuery =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(hover: hover) and (pointer: fine)')
        : null

    let reducedTransparency = reducedTransparencyQuery?.matches === true
    let reducedMotion = reducedMotionQuery?.matches === true
    let finePointer = finePointerQuery?.matches === true

    const gl = reducedTransparency
      ? null
      : canvas.getContext('webgl2', {
          alpha: true,
          antialias: false,
          depth: false,
          stencil: false,
          premultipliedAlpha: true,
          powerPreference: 'high-performance',
          preserveDrawingBuffer: false
        })

    if (!gl) {
      document.documentElement.dataset.lgWebgl = '0'
      return
    }

    const mainProg = linkProgram(gl, VERT_SRC, FRAG_SRC)
    const kawaseProg = linkProgram(gl, KAWASE_VERT_SRC, KAWASE_FRAG_SRC)
    if (!mainProg || !kawaseProg) {
      if (mainProg) gl.deleteProgram(mainProg)
      if (kawaseProg) gl.deleteProgram(kawaseProg)
      document.documentElement.dataset.lgWebgl = '0'
      return
    }

    document.documentElement.dataset.lgWebgl = '1'

    const quadVao = gl.createVertexArray()
    const quadBuf = gl.createBuffer()
    gl.bindVertexArray(quadVao)
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf)
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([0, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 1]),
      gl.STATIC_DRAW
    )
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    gl.bindVertexArray(null)

    const wpTex = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, wpTex)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      1,
      1,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      new Uint8Array([0, 0, 0, 255])
    )

    const noiseTex = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, noiseTex)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      HOLE_NOISE_SIZE,
      HOLE_NOISE_SIZE,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      getHoleNoisePixels()
    )

    // Компактный промежуточный буфер захвата для мгновенного GPU->GPU даунскейла обоев перед Dual-Kawase
    const captureCanvas = document.createElement('canvas')
    const captureCtx = captureCanvas.getContext('2d', { alpha: false })

    const mainLoc = {
      uWallpaper: gl.getUniformLocation(mainProg, 'uWallpaper'),
      uBlurHalf: gl.getUniformLocation(mainProg, 'uBlurHalf'),
      uBlurQuarter: gl.getUniformLocation(mainProg, 'uBlurQuarter'),
      uHoleNoise: gl.getUniformLocation(mainProg, 'uHoleNoise'),
      uHasMipBlur: gl.getUniformLocation(mainProg, 'uHasMipBlur'),
      uResolution: gl.getUniformLocation(mainProg, 'uResolution'),
      uBufferSize: gl.getUniformLocation(mainProg, 'uBufferSize'),
      uWallpaperSize: gl.getUniformLocation(mainProg, 'uWallpaperSize'),
      uDpr: gl.getUniformLocation(mainProg, 'uDpr'),
      uRect: gl.getUniformLocation(mainProg, 'uRect'),
      uPad: gl.getUniformLocation(mainProg, 'uPad'),
      uRadius: gl.getUniformLocation(mainProg, 'uRadius'),
      uBezel: gl.getUniformLocation(mainProg, 'uBezel'),
      uRefract: gl.getUniformLocation(mainProg, 'uRefract'),
      uDispersion: gl.getUniformLocation(mainProg, 'uDispersion'),
      uFrostPx: gl.getUniformLocation(mainProg, 'uFrostPx'),
      uTintAlpha: gl.getUniformLocation(mainProg, 'uTintAlpha'),
      uSheenBoost: gl.getUniformLocation(mainProg, 'uSheenBoost'),
      uShadowStrength: gl.getUniformLocation(mainProg, 'uShadowStrength'),
      uRimBoost: gl.getUniformLocation(mainProg, 'uRimBoost'),
      uSurfaceAlpha: gl.getUniformLocation(mainProg, 'uSurfaceAlpha'),
      uIsLight: gl.getUniformLocation(mainProg, 'uIsLight'),
      uIsHoleCapable: gl.getUniformLocation(mainProg, 'uIsHoleCapable'),
      uGlassCapable: gl.getUniformLocation(mainProg, 'uGlassCapable'),
      uIsFeatured: gl.getUniformLocation(mainProg, 'uIsFeatured'),
      uOuterSpan: gl.getUniformLocation(mainProg, 'uOuterSpan'),
      uHoleSeed: gl.getUniformLocation(mainProg, 'uHoleSeed'),
      uTime: gl.getUniformLocation(mainProg, 'uTime'),
      uAccentRgb: gl.getUniformLocation(mainProg, 'uAccentRgb'),
      uCursor: gl.getUniformLocation(mainProg, 'uCursor'),
      uHoleMorph: gl.getUniformLocation(mainProg, 'uHoleMorph'),
      uHoleMorphActive: gl.getUniformLocation(mainProg, 'uHoleMorphActive'),
      uHoleMorphDir: gl.getUniformLocation(mainProg, 'uHoleMorphDir'),
      uHoleOrigin: gl.getUniformLocation(mainProg, 'uHoleOrigin'),
      uHoleMaxRadius: gl.getUniformLocation(mainProg, 'uHoleMaxRadius')
    }

    const kawaseLoc = {
      uSource: gl.getUniformLocation(kawaseProg, 'uSource'),
      uHalfPixel: gl.getUniformLocation(kawaseProg, 'uHalfPixel'),
      uOffset: gl.getUniformLocation(kawaseProg, 'uOffset')
    }

    const initRect = canvas.getBoundingClientRect()
    let cssW = Math.max(1, initRect.width || document.documentElement.clientWidth || window.innerWidth)
    let cssH = Math.max(1, initRect.height || window.innerHeight)
    let lockedCssW = 0
    let lockedCssH = 0
    let canvasOffsetX = initRect.left
    let canvasOffsetY = initRect.top
    let dpr = 1
    let wpTexW = 1
    let wpTexH = 1
    let lastUploadedSeq = -1
    let blurHalf: BlurTarget | null = null
    let blurQuarter: BlurTarget | null = null
    let contextLost = false
    let needsDraw = true
    let rectsDirty = true
    let stylesDirtyAll = true
    let scrollUntilMs = 0
    let motionUntilMs = 0
    let canvasClearedEmpty = false
    const movingTargets = new Map<HTMLElement, number>()

    const cursor = { x: cssW * 0.5, y: cssH * 0.5, active: 0, targetActive: 0 }

    const trackedMap = new Map<HTMLElement, TrackedSurface>()
    const visibleSet = new Set<HTMLElement>()
    const frameSurfaces: TrackedSurface[] = []
    const activeDrawList: TrackedSurface[] = []

    const getNow = (): number =>
      typeof performance !== 'undefined' && typeof performance.now === 'function'
        ? performance.now()
        : Date.now()

    const wakeLayout = (refreshStyles = false): void => {
      rectsDirty = true
      if (refreshStyles) {
        stylesDirtyAll = true
      }
      needsDraw = true
      if (!reducedMotion) {
        readSub.setActive(true)
      }
    }

    const io =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              for (const entry of entries) {
                if (!(entry.target instanceof HTMLElement)) continue
                if (entry.isIntersecting) {
                  visibleSet.add(entry.target)
                } else {
                  visibleSet.delete(entry.target)
                }
              }
              wakeLayout(false)
            },
            { rootMargin: '60px 0px 60px 0px', threshold: 0.001 }
          )
        : null

    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            wakeLayout(true)
          })
        : null

    const syncTrackedElements = (): void => {
      const nodes = document.querySelectorAll('[data-lg-surface]')
      const seen = new Set<HTMLElement>()
      let idx = 0
      let changed = false
      for (const node of nodes) {
        if (!(node instanceof HTMLElement)) continue
        const kind = parseSurfaceKind(node.dataset.lgSurface)
        if (!kind) continue
        seen.add(node)
        if (!trackedMap.has(node)) {
          const seedKey = node.dataset.testid ?? `${kind}-${String(idx)}`
          const entry: TrackedSurface = {
            el: node,
            kind,
            seed: hashSeedString(seedKey),
            holeOnly: node.dataset.lgHoleOnly === '1',
            featured:
              node.dataset.lgFeatured === '1' || node.classList.contains('pricing-card--featured'),
            x: 0,
            y: 0,
            w: 0,
            h: 0,
            radius: 16,
            alpha: 1,
            hidden: false,
            styleDirty: true,
            visible: true
          }
          trackedMap.set(node, entry)
          changed = true
          if (io) {
            io.observe(node)
          } else {
            visibleSet.add(node)
          }
          ro?.observe(node)
        }
        idx += 1
      }
      for (const [el] of trackedMap) {
        if (!seen.has(el)) {
          trackedMap.delete(el)
          visibleSet.delete(el)
          io?.unobserve(el)
          ro?.unobserve(el)
          changed = true
        }
      }
      if (changed) {
        wakeLayout(true)
      }
    }

    const mo =
      typeof MutationObserver !== 'undefined'
        ? new MutationObserver((records) => {
            let relevant = false
            for (const rec of records) {
              for (const n of rec.addedNodes) {
                if (
                  n instanceof HTMLElement &&
                  (n.hasAttribute('data-lg-surface') || n.querySelector('[data-lg-surface]'))
                ) {
                  relevant = true
                  break
                }
              }
              if (relevant) break
              for (const n of rec.removedNodes) {
                if (
                  n instanceof HTMLElement &&
                  (n.hasAttribute('data-lg-surface') || n.querySelector('[data-lg-surface]'))
                ) {
                  relevant = true
                  break
                }
              }
              if (relevant) break
            }
            if (relevant) {
              syncTrackedElements()
            }
          })
        : null
    mo?.observe(document.body, { childList: true, subtree: true })

    const resize = (forceUnlock = false): void => {
      if (forceUnlock) {
        canvas.style.height = ''
      }
      const cRect = canvas.getBoundingClientRect()
      const measuredW = Math.max(
        1,
        cRect.width || document.documentElement.clientWidth || window.innerWidth
      )
      const viewportH = Math.max(
        1,
        window.innerHeight || document.documentElement.clientHeight || 1
      )
      const measuredH = Math.max(1, cRect.height || viewportH, viewportH)
      canvasOffsetX = cRect.left
      canvasOffsetY = cRect.top

      const isCoarse = coarsePointerQuery?.matches === true || measuredW < 768
      let nextCssW = measuredW
      let nextCssH = Math.max(1, cRect.height || viewportH)

      if (isCoarse) {
        if (!forceUnlock && lockedCssW > 0 && Math.abs(measuredW - lockedCssW) <= 2) {
          // При колебаниях высоты адресной строки на мобильных не уменьшаем ни CSS-высоту, ни буфер WebGL2
          nextCssW = lockedCssW
          nextCssH = Math.max(lockedCssH, measuredH)
          lockedCssH = nextCssH
        } else {
          canvas.style.height = ''
          const freshRect = canvas.getBoundingClientRect()
          canvasOffsetX = freshRect.left
          canvasOffsetY = freshRect.top
          nextCssW = Math.max(
            1,
            freshRect.width || document.documentElement.clientWidth || window.innerWidth
          )
          nextCssH = Math.max(1, freshRect.height || viewportH, viewportH)
          lockedCssW = nextCssW
          lockedCssH = nextCssH
        }
        const targetStyleH = `${String(Math.round(nextCssH))}px`
        if (canvas.style.height !== targetStyleH) {
          canvas.style.height = targetStyleH
        }
      } else {
        if (canvas.style.height !== '') {
          canvas.style.height = ''
          const freshRect = canvas.getBoundingClientRect()
          canvasOffsetX = freshRect.left
          canvasOffsetY = freshRect.top
          nextCssW = Math.max(
            1,
            freshRect.width || document.documentElement.clientWidth || window.innerWidth
          )
          nextCssH = Math.max(1, freshRect.height || viewportH)
        }
        lockedCssW = nextCssW
        lockedCssH = nextCssH
      }

      cssW = nextCssW
      cssH = nextCssH
      dpr = Math.min(window.devicePixelRatio || 1, isCoarse ? 1.05 : 1.2)
      const bw = Math.max(1, Math.round(cssW * dpr))
      const bh = Math.max(1, Math.round(cssH * dpr))
      if (canvas.width !== bw) canvas.width = bw
      if (canvas.height !== bh) canvas.height = bh
      wakeLayout(true)
    }

    const canvasRo =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            resize(false)
            paintOnce(true)
          })
        : null

    const ensureBlurTargets = (srcW: number, srcH: number): void => {
      const hw = Math.max(2, Math.round(srcW * 0.5))
      const hh = Math.max(2, Math.round(srcH * 0.5))
      const qw = Math.max(2, Math.round(srcW * 0.25))
      const qh = Math.max(2, Math.round(srcH * 0.25))
      if (!blurHalf || blurHalf.width !== hw || blurHalf.height !== hh) {
        deleteBlurTarget(gl, blurHalf)
        blurHalf = createBlurTarget(gl, hw, hh)
      }
      if (!blurQuarter || blurQuarter.width !== qw || blurQuarter.height !== qh) {
        deleteBlurTarget(gl, blurQuarter)
        blurQuarter = createBlurTarget(gl, qw, qh)
      }
    }

    const uploadWallpaperAndBlur = (): boolean => {
      const wpCanvas = getLiveWallpaperCanvas()
      if (!wpCanvas || wpCanvas.width < 2 || wpCanvas.height < 2) return false
      const seq = getWallpaperFrameSeq()

      const capScale = Math.min(1, MAX_CAPTURE_WIDTH / Math.max(1, wpCanvas.width))
      const targetW = Math.max(2, Math.round(wpCanvas.width * capScale))
      const targetH = Math.max(2, Math.round(wpCanvas.height * capScale))

      if (seq === lastUploadedSeq && wpTexW === targetW && wpTexH === targetH) {
        return true
      }

      let uploadSource: HTMLCanvasElement = wpCanvas
      if (captureCtx && capScale < 0.96) {
        if (captureCanvas.width !== targetW) captureCanvas.width = targetW
        if (captureCanvas.height !== targetH) captureCanvas.height = targetH
        captureCtx.drawImage(wpCanvas, 0, 0, targetW, targetH)
        uploadSource = captureCanvas
      }

      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, wpTex)
      if (wpTexW !== uploadSource.width || wpTexH !== uploadSource.height) {
        wpTexW = uploadSource.width
        wpTexH = uploadSource.height
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, uploadSource)
        ensureBlurTargets(wpTexW, wpTexH)
      } else {
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, uploadSource)
      }
      lastUploadedSeq = seq

      if (blurHalf && blurQuarter) {
        gl.disable(gl.BLEND)
        gl.useProgram(kawaseProg)
        gl.bindVertexArray(quadVao)
        gl.uniform1i(kawaseLoc.uSource, 0)

        // Pass 1: source -> half
        gl.bindFramebuffer(gl.FRAMEBUFFER, blurHalf.fbo)
        gl.viewport(0, 0, blurHalf.width, blurHalf.height)
        gl.uniform2f(kawaseLoc.uHalfPixel, 0.5 / wpTexW, 0.5 / wpTexH)
        gl.uniform1f(kawaseLoc.uOffset, 1.45)
        gl.drawArrays(gl.TRIANGLES, 0, 6)

        // Pass 2: half -> quarter
        gl.activeTexture(gl.TEXTURE0)
        gl.bindTexture(gl.TEXTURE_2D, blurHalf.tex)
        gl.bindFramebuffer(gl.FRAMEBUFFER, blurQuarter.fbo)
        gl.viewport(0, 0, blurQuarter.width, blurQuarter.height)
        gl.uniform2f(kawaseLoc.uHalfPixel, 0.5 / blurHalf.width, 0.5 / blurHalf.height)
        gl.uniform1f(kawaseLoc.uOffset, 2.35)
        gl.drawArrays(gl.TRIANGLES, 0, 6)

        gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      }
      return true
    }

    const pruneMovingTargets = (now: number): boolean => {
      if (movingTargets.size === 0) return false
      for (const [el, exp] of movingTargets) {
        if (!el.isConnected || exp <= now) {
          movingTargets.delete(el)
        }
      }
      return movingTargets.size > 0
    }

    const readLayout = (now: number): void => {
      const morphActive = readHoleMorphSnapshot().active
      const hasMoving = pruneMovingTargets(now)
      const movingNow = hasMoving || now < scrollUntilMs || now < motionUntilMs || morphActive
      if (!rectsDirty && !stylesDirtyAll && !movingNow) {
        readSub.setActive(false)
        return
      }

      const refreshStyles = stylesDirtyAll || hasMoving
      stylesDirtyAll = false
      rectsDirty = false
      frameSurfaces.length = 0

      // Единый замер координат и размеров <canvas> на кадр — гарантия 0.0px совпадения с DOM при скроллбаре/DPR
      const cRect = canvas.getBoundingClientRect()
      const liveW = Math.max(1, cRect.width || document.documentElement.clientWidth || cssW)
      const liveH = Math.max(1, cRect.height || cssH)
      canvasOffsetX = cRect.left
      canvasOffsetY = cRect.top
      if (Math.abs(liveW - cssW) > 0.25 || Math.abs(liveH - cssH) > 0.25) {
        cssW = liveW
        cssH = liveH
      }

      const candidates = io ? visibleSet : trackedMap.keys()
      for (const el of candidates) {
        const entry = trackedMap.get(el)
        if (!entry || !el.isConnected) continue

        // Пропускаем элементы внутри неактивных вкладок превью IDEal без вызовов getComputedStyle
        if (el.closest('.preview-scene.is-inactive')) {
          continue
        }

        if (entry.styleDirty || refreshStyles) {
          const style = window.getComputedStyle(el)
          entry.hidden = style.display === 'none' || style.visibility === 'hidden'
          const op = Number.parseFloat(style.opacity)
          entry.alpha = Number.isNaN(op) ? 1 : Math.max(0, Math.min(1, op))
          const rad = Number.parseFloat(style.borderTopLeftRadius)
          entry.radius = Number.isNaN(rad) ? 16 : Math.max(0, rad)
          entry.styleDirty = false
        }

        if (entry.hidden || entry.alpha <= 0.01) continue

        const rect = el.getBoundingClientRect()
        if (rect.width < 8 || rect.height < 8) continue
        const relLeft = rect.left - canvasOffsetX
        const relTop = rect.top - canvasOffsetY
        const relRight = relLeft + rect.width
        const relBottom = relTop + rect.height
        if (
          relBottom < -GLASS_PAD_PX ||
          relTop > cssH + GLASS_PAD_PX ||
          relRight < -GLASS_PAD_PX ||
          relLeft > cssW + GLASS_PAD_PX
        ) {
          continue
        }

        entry.x = relLeft
        entry.y = relTop
        entry.w = rect.width
        entry.h = rect.height
        entry.visible = true
        frameSurfaces.push(entry)
      }

      needsDraw = true
      if (!movingNow) {
        readSub.setActive(false)
      }
    }

    const renderComposite = (elapsedSec: number, dtSec: number): void => {
      if (contextLost || reducedTransparency) return
      const morph = readHoleMorphSnapshot()
      if (morph.active && !readSub.isActive) {
        rectsDirty = true
        readLayout(getNow())
      }

      const current = propsRef.current
      const seq = getWallpaperFrameSeq()

      if (Math.abs(cursor.targetActive - cursor.active) > 0.001) {
        const lerpCursor = 1 - Math.exp(-8 * dtSec)
        cursor.active += (cursor.targetActive - cursor.active) * lerpCursor
      } else {
        cursor.active = cursor.targetActive
      }

      if (!needsDraw && seq === lastUploadedSeq && !morph.active && cursor.active < 0.01) {
        return
      }
      needsDraw = false

      const isScrolled = document.documentElement.dataset.scrolled === '1'
      activeDrawList.length = 0
      for (let i = 0; i < frameSurfaces.length; i++) {
        const s = frameSurfaces[i]
        if (!s) continue
        const holeCapable = isTierBKind(s.kind)
        const glassCapable = !s.holeOnly && !(s.kind === 'header' && isScrolled)
        if (!morph.active) {
          if (current.holeMode && !holeCapable) continue
          if (!current.holeMode && !glassCapable) continue
        } else if (!holeCapable && !glassCapable) {
          continue
        }
        activeDrawList.push(s)
      }

      // Ранний выход ДО загрузки текстуры обоев и Kawase Blur, если в кадре 0 активных WebGL-плашек
      if (activeDrawList.length === 0) {
        if (!canvasClearedEmpty) {
          gl.bindFramebuffer(gl.FRAMEBUFFER, null)
          gl.viewport(0, 0, canvas.width, canvas.height)
          gl.clearColor(0, 0, 0, 0)
          gl.clear(gl.COLOR_BUFFER_BIT)
          canvasClearedEmpty = true
        }
        return
      }

      const hasWp = uploadWallpaperAndBlur()
      if (!hasWp) return

      canvasClearedEmpty = false
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)

      const isLight = current.themeMode === 'light'
      const palette = getWallpaperPalette(
        current.themeMode,
        current.themeAccent,
        current.themeTone,
        current.wallpaperId
      )
      const accR = palette.primaryRgb[0] / 255
      const accG = palette.primaryRgb[1] / 255
      const accB = palette.primaryRgb[2] / 255

      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
      gl.useProgram(mainProg)
      gl.bindVertexArray(quadVao)

      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, wpTex)
      gl.uniform1i(mainLoc.uWallpaper, 0)

      const hasMip = blurHalf !== null && blurQuarter !== null
      if (hasMip && blurHalf && blurQuarter) {
        gl.activeTexture(gl.TEXTURE1)
        gl.bindTexture(gl.TEXTURE_2D, blurHalf.tex)
        gl.uniform1i(mainLoc.uBlurHalf, 1)

        gl.activeTexture(gl.TEXTURE2)
        gl.bindTexture(gl.TEXTURE_2D, blurQuarter.tex)
        gl.uniform1i(mainLoc.uBlurQuarter, 2)
      }

      gl.activeTexture(gl.TEXTURE3)
      gl.bindTexture(gl.TEXTURE_2D, noiseTex)
      gl.uniform1i(mainLoc.uHoleNoise, 3)

      const wpSize = getWallpaperCssSize()
      gl.uniform1f(mainLoc.uHasMipBlur, hasMip ? 1 : 0)
      gl.uniform2f(mainLoc.uResolution, cssW, cssH)
      gl.uniform2f(mainLoc.uBufferSize, canvas.width, canvas.height)
      gl.uniform2f(mainLoc.uWallpaperSize, wpSize.width, wpSize.height)
      gl.uniform1f(mainLoc.uDpr, dpr)
      gl.uniform1f(mainLoc.uIsLight, isLight ? 1 : 0)
      gl.uniform1f(mainLoc.uTime, elapsedSec)
      gl.uniform3f(mainLoc.uAccentRgb, accR, accG, accB)
      gl.uniform3f(
        mainLoc.uCursor,
        cursor.x - canvasOffsetX,
        cursor.y - canvasOffsetY,
        finePointer ? cursor.active : 0
      )

      const effectiveMorph = morph.active ? morph.morph : current.holeMode ? 1 : 0
      gl.uniform1f(mainLoc.uHoleMorph, effectiveMorph)
      gl.uniform1f(mainLoc.uHoleMorphActive, morph.active ? 1 : 0)
      gl.uniform1f(mainLoc.uHoleMorphDir, morph.direction)
      gl.uniform2f(
        mainLoc.uHoleOrigin,
        morph.originX - canvasOffsetX,
        morph.originY - canvasOffsetY
      )
      gl.uniform1f(mainLoc.uHoleMaxRadius, morph.maxRadius)

      for (let i = 0; i < activeDrawList.length; i++) {
        const s = activeDrawList[i]
        if (!s) continue
        const holeCapable = isTierBKind(s.kind)
        const glassCapable = !s.holeOnly && !(s.kind === 'header' && isScrolled)
        const outerSpan = isCompactHoleKind(s.kind) ? HOLE_COMPACT_SPAN_PX : HOLE_CARD_SPAN_PX
        const pad =
          holeCapable && (current.holeMode || morph.active)
            ? Math.ceil(outerSpan + 2)
            : GLASS_PAD_PX
        const params = getSurfaceStyleParams(s.kind, isLight)

        gl.uniform4f(mainLoc.uRect, s.x, s.y, s.w, s.h)
        gl.uniform1f(mainLoc.uPad, pad)
        gl.uniform1f(mainLoc.uRadius, s.radius)
        gl.uniform1f(mainLoc.uBezel, params.bezel)
        gl.uniform1f(mainLoc.uRefract, params.refract)
        gl.uniform1f(mainLoc.uDispersion, params.dispersion)
        gl.uniform1f(mainLoc.uFrostPx, params.frostPx)
        gl.uniform1f(mainLoc.uTintAlpha, params.tintAlpha)
        gl.uniform1f(mainLoc.uSheenBoost, params.sheenBoost)
        gl.uniform1f(mainLoc.uShadowStrength, params.shadow)
        gl.uniform1f(mainLoc.uRimBoost, params.rimBoost)
        gl.uniform1f(mainLoc.uSurfaceAlpha, s.alpha)
        gl.uniform1f(mainLoc.uIsHoleCapable, holeCapable ? 1 : 0)
        gl.uniform1f(mainLoc.uGlassCapable, glassCapable ? 1 : 0)
        gl.uniform1f(mainLoc.uIsFeatured, s.featured ? 1 : 0)
        gl.uniform1f(mainLoc.uOuterSpan, outerSpan)
        gl.uniform1f(mainLoc.uHoleSeed, s.seed)
        gl.drawArrays(gl.TRIANGLES, 0, 6)
      }
      gl.bindVertexArray(null)
    }

    let readActiveFlag = true
    const rawReadSub = masterFrameScheduler.subscribe(
      'READ_LAYOUT',
      ({ now }) => {
        if (!reducedTransparency && !contextLost) {
          readLayout(now)
        }
      },
      true
    )
    const readSub = {
      get isActive(): boolean {
        return readActiveFlag
      },
      setActive(next: boolean): void {
        readActiveFlag = next
        rawReadSub.setActive(next)
      },
      unsubscribe(): void {
        rawReadSub.unsubscribe()
      }
    }

    const compositeSub = masterFrameScheduler.subscribe(
      'COMPOSITE_FX',
      ({ elapsedSec, dtSec }) => {
        renderComposite(elapsedSec, dtSec)
      },
      !reducedMotion
    )

    const paintOnce = (refreshStyles = false): void => {
      wakeLayout(refreshStyles)
      if (reducedMotion) {
        readLayout(getNow())
        renderComposite(0, 1 / 60)
      }
    }

    wakeRef.current = () => {
      syncTrackedElements()
      paintOnce(true)
    }

    const unsubMorph = subscribeHoleMorphWake(() => {
      wakeLayout(true)
      if (reducedMotion) {
        paintOnce(true)
      }
    })

    const onScroll = (): void => {
      scrollUntilMs = getNow() + 260
      paintOnce(false)
    }

    const onResize = (): void => {
      resize(false)
      paintOnce(true)
    }

    const onOrientationChange = (): void => {
      lockedCssW = 0
      lockedCssH = 0
      resize(true)
      paintOnce(true)
    }

    const isRelevantMotionTarget = (target: EventTarget | null): HTMLElement | null => {
      if (!(target instanceof HTMLElement)) return null
      if (target.hasAttribute('data-lg-surface')) return target
      if (target.querySelector('[data-lg-surface]') !== null) return target
      return null
    }

    const onMotionStart = (e: Event): void => {
      const rel = isRelevantMotionTarget(e.target)
      if (!rel) return
      const now = getNow()
      movingTargets.set(rel, now + 680)
      motionUntilMs = now + 340
      wakeLayout(true)
    }

    const onMotionEnd = (e: Event): void => {
      const rel = isRelevantMotionTarget(e.target)
      if (!rel) return
      movingTargets.delete(rel)
      motionUntilMs = getNow() + 70
      paintOnce(true)
    }

    const onPointerMove = (e: PointerEvent): void => {
      if (!finePointer || e.pointerType !== 'mouse') return
      cursor.x = e.clientX
      cursor.y = e.clientY
      cursor.targetActive = 1
      needsDraw = true
    }

    const onPointerLeave = (): void => {
      cursor.targetActive = 0
      needsDraw = true
    }

    const onContextLost = (e: Event): void => {
      e.preventDefault()
      contextLost = true
      document.documentElement.dataset.lgWebgl = '0'
    }

    const onContextRestored = (): void => {
      contextLost = false
      document.documentElement.dataset.lgWebgl = '1'
      lastUploadedSeq = -1
      paintOnce(true)
    }

    const onReducedMotionChange = (e: MediaQueryListEvent): void => {
      reducedMotion = e.matches
      compositeSub.setActive(!reducedMotion)
      if (reducedMotion) {
        readSub.setActive(false)
      }
      paintOnce(true)
    }

    const onReducedTransparencyChange = (e: MediaQueryListEvent): void => {
      reducedTransparency = e.matches
      document.documentElement.dataset.lgWebgl = reducedTransparency ? '0' : '1'
      paintOnce(true)
    }

    const onFinePointerChange = (e: MediaQueryListEvent): void => {
      finePointer = e.matches
      if (!finePointer) cursor.targetActive = 0
    }

    resize(true)
    canvasRo?.observe(canvas)
    syncTrackedElements()
    // Страхующий стартовый захват после завершения входной волны Hero (<= 320ms)
    motionUntilMs = getNow() + 380
    paintOnce(true)

    const visualViewport = window.visualViewport
    window.addEventListener('scroll', onScroll, { passive: true })
    visualViewport?.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onResize, { passive: true })
    visualViewport?.addEventListener('resize', onResize, { passive: true })
    window.addEventListener('orientationchange', onOrientationChange, { passive: true })
    window.addEventListener('pointermove', onPointerMove, { passive: true })
    window.addEventListener('pointerleave', onPointerLeave, { passive: true })
    document.addEventListener('transitionrun', onMotionStart, { passive: true })
    document.addEventListener('transitionend', onMotionEnd, { passive: true })
    document.addEventListener('transitioncancel', onMotionEnd, { passive: true })
    document.addEventListener('animationstart', onMotionStart, { passive: true })
    document.addEventListener('animationend', onMotionEnd, { passive: true })
    document.addEventListener('animationcancel', onMotionEnd, { passive: true })
    canvas.addEventListener('webglcontextlost', onContextLost)
    canvas.addEventListener('webglcontextrestored', onContextRestored)
    reducedMotionQuery?.addEventListener('change', onReducedMotionChange)
    reducedTransparencyQuery?.addEventListener('change', onReducedTransparencyChange)
    finePointerQuery?.addEventListener('change', onFinePointerChange)

    return () => {
      wakeRef.current = () => undefined
      unsubMorph()
      readSub.unsubscribe()
      compositeSub.unsubscribe()
      io?.disconnect()
      ro?.disconnect()
      canvasRo?.disconnect()
      mo?.disconnect()
      window.removeEventListener('scroll', onScroll)
      visualViewport?.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onResize)
      visualViewport?.removeEventListener('resize', onResize)
      window.removeEventListener('orientationchange', onOrientationChange)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerleave', onPointerLeave)
      document.removeEventListener('transitionrun', onMotionStart)
      document.removeEventListener('transitionend', onMotionEnd)
      document.removeEventListener('transitioncancel', onMotionEnd)
      document.removeEventListener('animationstart', onMotionStart)
      document.removeEventListener('animationend', onMotionEnd)
      document.removeEventListener('animationcancel', onMotionEnd)
      canvas.removeEventListener('webglcontextlost', onContextLost)
      canvas.removeEventListener('webglcontextrestored', onContextRestored)
      reducedMotionQuery?.removeEventListener('change', onReducedMotionChange)
      reducedTransparencyQuery?.removeEventListener('change', onReducedTransparencyChange)
      finePointerQuery?.removeEventListener('change', onFinePointerChange)
      deleteBlurTarget(gl, blurHalf)
      deleteBlurTarget(gl, blurQuarter)
      gl.deleteTexture(wpTex)
      gl.deleteTexture(noiseTex)
      gl.deleteBuffer(quadBuf)
      gl.deleteVertexArray(quadVao)
      gl.deleteProgram(mainProg)
      gl.deleteProgram(kawaseProg)
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      className="site-glass-webgl-canvas"
      data-testid="site-glass-webgl-canvas"
      aria-hidden="true"
    />
  )
})
