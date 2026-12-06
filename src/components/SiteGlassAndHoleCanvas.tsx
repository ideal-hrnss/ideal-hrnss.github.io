import { memo, useEffect, useRef } from 'react'
import type { ThemeAccent, ThemeMode, WallpaperId } from '../types/theme'
import { masterFrameScheduler } from '../utils/frameScheduler'
import {
  getLiveWallpaperCanvas,
  getWallpaperCssSize,
  getWallpaperFrameSeq
} from '../utils/surfaceMorphBus'
import { getWallpaperPalette } from '../utils/wallpapers'

export interface SiteGlassAndHoleCanvasProps {
  readonly themeMode: ThemeMode
  readonly themeAccent: ThemeAccent
  readonly customAccentHex?: string
  readonly wallpaperId: WallpaperId
}

type SiteSurfaceKind = 'header' | 'window' | 'widget' | 'card' | 'bubble' | 'bar'

interface SurfaceStyleParams {
  readonly bezel: number
  readonly refract: number
  readonly dispersion: number
  readonly frostPx: number
  readonly tintAlpha: number
  readonly sheenBoost: number
  readonly shadow: number
  readonly rimBoost: number
}

interface TrackedSurface {
  readonly el: HTMLElement
  readonly kind: SiteSurfaceKind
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

export interface BlurTarget {
  readonly fbo: WebGLFramebuffer
  readonly tex: WebGLTexture
  readonly width: number
  readonly height: number
}

export interface GlassMainLocations {
  readonly uWallpaper: WebGLUniformLocation | null
  readonly uBlurHalf: WebGLUniformLocation | null
  readonly uBlurQuarter: WebGLUniformLocation | null
  readonly uHasMipBlur: WebGLUniformLocation | null
  readonly uResolution: WebGLUniformLocation | null
  readonly uBufferSize: WebGLUniformLocation | null
  readonly uWallpaperSize: WebGLUniformLocation | null
  readonly uRect: WebGLUniformLocation | null
  readonly uPad: WebGLUniformLocation | null
  readonly uRadius: WebGLUniformLocation | null
  readonly uBezel: WebGLUniformLocation | null
  readonly uRefract: WebGLUniformLocation | null
  readonly uDispersion: WebGLUniformLocation | null
  readonly uFrostPx: WebGLUniformLocation | null
  readonly uTintAlpha: WebGLUniformLocation | null
  readonly uSheenBoost: WebGLUniformLocation | null
  readonly uShadowStrength: WebGLUniformLocation | null
  readonly uRimBoost: WebGLUniformLocation | null
  readonly uSurfaceAlpha: WebGLUniformLocation | null
  readonly uIsLight: WebGLUniformLocation | null
  readonly uIsFeatured: WebGLUniformLocation | null
  readonly uAccentRgb: WebGLUniformLocation | null
  readonly uCursor: WebGLUniformLocation | null
}

export interface GlassKawaseLocations {
  readonly uSource: WebGLUniformLocation | null
  readonly uHalfPixel: WebGLUniformLocation | null
  readonly uOffset: WebGLUniformLocation | null
}

export interface GlassGpuPipeline {
  readonly mainProg: WebGLProgram
  readonly kawaseProg: WebGLProgram
  readonly quadVao: WebGLVertexArrayObject
  readonly quadBuf: WebGLBuffer
  readonly wpTex: WebGLTexture
  readonly mainLoc: GlassMainLocations
  readonly kawaseLoc: GlassKawaseLocations
}

const GLASS_PAD_PX = 14
const MAX_CAPTURE_WIDTH = 960
const QUAD_VERTS = new Float32Array([0, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 1])
const INIT_PIXEL_BLACK = new Uint8Array([0, 0, 0, 255])

const NON_LAYOUT_TRANSITION_PROPS = new Set<string>([
  'color',
  'background-color',
  'border-color',
  'border-top-color',
  'border-right-color',
  'border-bottom-color',
  'border-left-color',
  'outline-color',
  'box-shadow',
  'fill',
  'stroke',
  'text-decoration-color'
])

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
uniform float uHasMipBlur;
uniform vec2 uResolution;
uniform vec2 uBufferSize;
uniform vec2 uWallpaperSize;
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
uniform float uIsFeatured;
uniform vec3 uAccentRgb;
uniform vec3 uCursor;

out vec4 outColor;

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

vec4 evalGlassSurface(vec2 fragCss, vec2 p, vec2 halfSize, float r, float d) {
  if (d > 1.0) {
    float shadowOffsetD = sdRoundedBox(p - vec2(0.0, 4.5), halfSize, r);
    float sh = exp(-max(shadowOffsetD, 0.0) * 0.24) * uShadowStrength;

    float outerGlowAlpha = 0.0;
    vec3 outerGlowRgb = vec3(0.0);
    float outerEdgeMask = exp(-d * 0.28);
    if (uCursor.z > 0.01 && outerEdgeMask > 0.02) {
      float cd = length(fragCss - uCursor.xy);
      float cMask = smoothstep(180.0, 0.0, cd) * exp(-cd / 135.0) * uCursor.z * outerEdgeMask;
      vec3 cursorOuterCol = mix(vec3(1.0), uAccentRgb, (uIsLight > 0.5) ? 0.78 : 0.72);
      outerGlowRgb += cursorOuterCol * cMask * ((uIsLight > 0.5) ? 0.34 : 0.44);
      outerGlowAlpha = max(outerGlowAlpha, cMask * ((uIsLight > 0.5) ? 0.20 : 0.28));
    }

    float combA = max(sh, outerGlowAlpha) * clamp(uSurfaceAlpha, 0.0, 1.0);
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

  vec2 refractShift = -grad * edgeCurve * bezel * 1.55 * uRefract;
  vec2 centerDome = -(p / max(halfSize, vec2(1.0))) * 3.2 * uRefract;
  vec2 dispShift = -grad * edgeCurve * bezel * uDispersion * uRefract;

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
    ? texture(uBlurQuarter, cssToWallpaperUv(baseSample)).rgb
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

  float dynamicRimBoost = uIsFeatured * 0.35;
  vec3 dynamicRimTint = uAccentRgb * (uIsFeatured * (edgeCurve * 0.16 + 0.02));
  float cursorRimWeight = 0.0;
  if (uCursor.z > 0.005) {
    float cDist = length(fragCss - uCursor.xy);
    float rad180 = smoothstep(180.0, 0.0, cDist);
    float cProximity = rad180 * (0.45 + 0.55 * exp(-cDist / 96.0)) * uCursor.z;
    vec2 toCursor = normalize(uCursor.xy - fragCss + vec2(1e-5));
    float specAlign = 0.42 + 0.58 * max(dot(grad, toCursor), 0.0);
    cursorRimWeight = cProximity * specAlign;
    vec3 cursorRimCol = mix(vec3(1.0), uAccentRgb, (uIsLight > 0.5) ? 0.78 : 0.72);
    dynamicRimBoost += cursorRimWeight * 0.95;
    dynamicRimTint += cursorRimCol * cursorRimWeight * (edgeCurve * 0.34 + 0.045);
  }
  glassCol += dynamicRimTint;

  float hairline = 1.0 - smoothstep(0.0, 1.40, edgeDist);
  float innerRim = (1.0 - smoothstep(0.85, 3.0, edgeDist)) * 0.20;
  float rimDirectional = 0.36 + 0.64 * pow(keyDot, 1.2) + 0.40 * pow(fillDot, 1.5);
  float rimIntensity = clamp((hairline * 0.88 + innerRim) * rimDirectional * (uRimBoost + dynamicRimBoost), 0.0, 1.0);
  vec3 baseRimCol = (uIsLight > 0.5)
    ? mix(vec3(0.16), vec3(0.985), pow(keyDot, 1.25) * 0.84)
    : vec3(1.0);
  vec3 rimAccentTarget = mix(uAccentRgb, vec3(1.0), (uIsLight > 0.5) ? 0.14 : 0.26);
  float rimTintEnergy = clamp(
    cursorRimWeight * 0.78 + uIsFeatured * ((uIsLight > 0.5) ? 0.68 : 0.62),
    0.0,
    0.86
  );
  vec3 rimColor = mix(baseRimCol, rimAccentTarget, rimTintEnergy);
  glassCol = mix(glassCol, rimColor, rimIntensity * (uIsLight > 0.5 ? 0.62 : 0.88));
  if (uIsLight > 0.5) {
    float lightContour = (1.0 - smoothstep(0.0, 1.15, edgeDist)) * (0.35 + 0.65 * fillDot);
    glassCol = mix(glassCol, vec3(0.0), lightContour * 0.085);
  }

  float outsideShadow = exp(-max(d, 0.0) * 0.24) * uShadowStrength;
  vec3 finalRgb = mix(vec3(0.0), glassCol, mask);
  float finalAlpha = max(mask, outsideShadow) * clamp(uSurfaceAlpha, 0.0, 1.0);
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

  if (d > 14.0) discard;

  vec4 glassCol = evalGlassSurface(fragCss, p, halfSize, r, d);
  if (glassCol.a < 0.003) discard;
  outColor = glassCol;
}
`

const SURFACE_STYLE_TABLE: Readonly<
  Record<ThemeMode, Readonly<Record<SiteSurfaceKind, SurfaceStyleParams>>>
> = {
  dark: {
    header: {
      bezel: 13,
      refract: 0.92,
      dispersion: 0.24,
      frostPx: 11.5,
      tintAlpha: 0.42,
      sheenBoost: 1.0,
      shadow: 0.24,
      rimBoost: 1.06
    },
    window: {
      bezel: 16,
      refract: 0.94,
      dispersion: 0.24,
      frostPx: 16.5,
      tintAlpha: 0.58,
      sheenBoost: 1.02,
      shadow: 0.34,
      rimBoost: 1.08
    },
    widget: {
      bezel: 13,
      refract: 0.84,
      dispersion: 0.2,
      frostPx: 15.0,
      tintAlpha: 0.48,
      sheenBoost: 1.0,
      shadow: 0.22,
      rimBoost: 1.02
    },
    bubble: {
      bezel: 14,
      refract: 0.88,
      dispersion: 0.22,
      frostPx: 17.0,
      tintAlpha: 0.58,
      sheenBoost: 1.04,
      shadow: 0.26,
      rimBoost: 1.08
    },
    bar: {
      bezel: 12,
      refract: 0.9,
      dispersion: 0.22,
      frostPx: 17.0,
      tintAlpha: 0.6,
      sheenBoost: 1.04,
      shadow: 0.28,
      rimBoost: 1.1
    },
    card: {
      bezel: 14,
      refract: 0.9,
      dispersion: 0.22,
      frostPx: 17.5,
      tintAlpha: 0.58,
      sheenBoost: 1.02,
      shadow: 0.3,
      rimBoost: 1.08
    }
  },
  light: {
    header: {
      bezel: 13,
      refract: 0.92,
      dispersion: 0.24,
      frostPx: 11.5,
      tintAlpha: 0.54,
      sheenBoost: 1.0,
      shadow: 0.09,
      rimBoost: 1.06
    },
    window: {
      bezel: 16,
      refract: 0.94,
      dispersion: 0.24,
      frostPx: 16.5,
      tintAlpha: 0.72,
      sheenBoost: 1.02,
      shadow: 0.13,
      rimBoost: 1.08
    },
    widget: {
      bezel: 13,
      refract: 0.84,
      dispersion: 0.2,
      frostPx: 15.0,
      tintAlpha: 0.64,
      sheenBoost: 1.0,
      shadow: 0.09,
      rimBoost: 1.02
    },
    bubble: {
      bezel: 14,
      refract: 0.88,
      dispersion: 0.22,
      frostPx: 17.0,
      tintAlpha: 0.72,
      sheenBoost: 1.04,
      shadow: 0.1,
      rimBoost: 1.08
    },
    bar: {
      bezel: 12,
      refract: 0.9,
      dispersion: 0.22,
      frostPx: 17.0,
      tintAlpha: 0.74,
      sheenBoost: 1.04,
      shadow: 0.11,
      rimBoost: 1.1
    },
    card: {
      bezel: 14,
      refract: 0.9,
      dispersion: 0.22,
      frostPx: 17.5,
      tintAlpha: 0.72,
      sheenBoost: 1.02,
      shadow: 0.12,
      rimBoost: 1.08
    }
  }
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
  if (!prog) {
    gl.deleteShader(vs)
    gl.deleteShader(fs)
    return null
  }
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

export function createGlassGpuPipeline(gl: WebGL2RenderingContext): GlassGpuPipeline | null {
  if (typeof gl.isContextLost === 'function' && gl.isContextLost()) {
    return null
  }
  const mainProg = linkProgram(gl, VERT_SRC, FRAG_SRC)
  const kawaseProg = linkProgram(gl, KAWASE_VERT_SRC, KAWASE_FRAG_SRC)
  if (!mainProg || !kawaseProg) {
    if (mainProg) gl.deleteProgram(mainProg)
    if (kawaseProg) gl.deleteProgram(kawaseProg)
    return null
  }

  const quadVao = gl.createVertexArray()
  const quadBuf = gl.createBuffer()
  const wpTex = gl.createTexture()
  if (!quadVao || !quadBuf || !wpTex) {
    if (quadVao) gl.deleteVertexArray(quadVao)
    if (quadBuf) gl.deleteBuffer(quadBuf)
    if (wpTex) gl.deleteTexture(wpTex)
    gl.deleteProgram(mainProg)
    gl.deleteProgram(kawaseProg)
    return null
  }

  gl.bindVertexArray(quadVao)
  gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf)
  gl.bufferData(gl.ARRAY_BUFFER, QUAD_VERTS, gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
  gl.bindVertexArray(null)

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
    INIT_PIXEL_BLACK
  )

  const mainLoc: GlassMainLocations = {
    uWallpaper: gl.getUniformLocation(mainProg, 'uWallpaper'),
    uBlurHalf: gl.getUniformLocation(mainProg, 'uBlurHalf'),
    uBlurQuarter: gl.getUniformLocation(mainProg, 'uBlurQuarter'),
    uHasMipBlur: gl.getUniformLocation(mainProg, 'uHasMipBlur'),
    uResolution: gl.getUniformLocation(mainProg, 'uResolution'),
    uBufferSize: gl.getUniformLocation(mainProg, 'uBufferSize'),
    uWallpaperSize: gl.getUniformLocation(mainProg, 'uWallpaperSize'),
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
    uIsFeatured: gl.getUniformLocation(mainProg, 'uIsFeatured'),
    uAccentRgb: gl.getUniformLocation(mainProg, 'uAccentRgb'),
    uCursor: gl.getUniformLocation(mainProg, 'uCursor')
  }

  const kawaseLoc: GlassKawaseLocations = {
    uSource: gl.getUniformLocation(kawaseProg, 'uSource'),
    uHalfPixel: gl.getUniformLocation(kawaseProg, 'uHalfPixel'),
    uOffset: gl.getUniformLocation(kawaseProg, 'uOffset')
  }

  return {
    mainProg,
    kawaseProg,
    quadVao,
    quadBuf,
    wpTex,
    mainLoc,
    kawaseLoc
  }
}

export function destroyGlassGpuPipeline(
  gl: WebGL2RenderingContext,
  pipeline: GlassGpuPipeline | null,
  blurHalf: BlurTarget | null,
  blurQuarter: BlurTarget | null
): void {
  if (typeof gl.isContextLost === 'function' && gl.isContextLost()) {
    return
  }
  deleteBlurTarget(gl, blurHalf)
  deleteBlurTarget(gl, blurQuarter)
  if (!pipeline) return
  gl.deleteTexture(pipeline.wpTex)
  gl.deleteBuffer(pipeline.quadBuf)
  gl.deleteVertexArray(pipeline.quadVao)
  gl.deleteProgram(pipeline.mainProg)
  gl.deleteProgram(pipeline.kawaseProg)
}

export function applyWebglGlassRootState(root: HTMLElement, active: boolean): void {
  root.dataset.lgWebgl = active ? '1' : '0'
  root.dataset.webglGlass = active ? 'active' : 'fallback'
}

export interface StripCaptureMetrics {
  readonly fullCssW: number
  readonly fullCssH: number
  readonly stripCssH: number
  readonly srcStripPxH: number
  readonly targetW: number
  readonly targetStripH: number
}

export function computeHeaderStripCapture(
  wpPixelW: number,
  wpPixelH: number,
  wpCssW: number,
  wpCssH: number,
  headerCanvasCssW: number,
  headerCanvasCssH: number
): StripCaptureMetrics {
  const safeWpPxW = Math.max(2, wpPixelW)
  const safeWpPxH = Math.max(2, wpPixelH)
  const fullCssW = Math.max(1, wpCssW || headerCanvasCssW)
  const fullCssH = Math.max(1, wpCssH || headerCanvasCssH)
  const stripCssH = Math.min(fullCssH, Math.ceil(Math.max(1, headerCanvasCssH) + 36))
  const srcStripPxH = Math.max(
    2,
    Math.min(safeWpPxH, Math.round((stripCssH / fullCssH) * safeWpPxH))
  )
  const capScale = Math.min(1, MAX_CAPTURE_WIDTH / Math.max(1, safeWpPxW))
  const targetW = Math.max(2, Math.round(safeWpPxW * capScale))
  const targetStripH = Math.max(2, Math.round(srcStripPxH * capScale))
  return {
    fullCssW,
    fullCssH,
    stripCssH,
    srcStripPxH,
    targetW,
    targetStripH
  }
}

export function createBlurTarget(
  gl: WebGL2RenderingContext,
  width: number,
  height: number
): BlurTarget | null {
  if (typeof gl.isContextLost === 'function' && gl.isContextLost()) {
    return null
  }
  const tex = gl.createTexture()
  const fbo = gl.createFramebuffer()
  if (!tex || !fbo) {
    if (tex) gl.deleteTexture(tex)
    if (fbo) gl.deleteFramebuffer(fbo)
    return null
  }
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

export const SiteGlassAndHoleCanvas = memo(function SiteGlassAndHoleCanvas({
  themeMode,
  themeAccent,
  customAccentHex,
  wallpaperId
}: SiteGlassAndHoleCanvasProps): React.JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const prevThemeRef = useRef<ThemeMode>(themeMode)
  const propsRef = useRef({ themeMode, themeAccent, customAccentHex, wallpaperId })
  const wakeRef = useRef<(themeChanged: boolean) => void>(() => undefined)

  useEffect(() => {
    const themeChanged = prevThemeRef.current !== themeMode
    prevThemeRef.current = themeMode
    propsRef.current = { themeMode, themeAccent, customAccentHex, wallpaperId }
    wakeRef.current(themeChanged)
  }, [themeMode, themeAccent, customAccentHex, wallpaperId])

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
      applyWebglGlassRootState(document.documentElement, false)
      canvas.dataset.gpuReady = '0'
      return
    }

    let gpu: GlassGpuPipeline | null = createGlassGpuPipeline(gl)
    if (!gpu) {
      applyWebglGlassRootState(document.documentElement, false)
      canvas.dataset.gpuReady = '0'
      return
    }

    applyWebglGlassRootState(document.documentElement, true)
    let programLinks = 1
    let fboAllocations = 0
    let bufferResizes = 0
    let contextLosses = 0
    let contextRestores = 0
    canvas.dataset.programLinks = '1'
    canvas.dataset.fboAllocations = '0'
    canvas.dataset.bufferResizes = '0'
    canvas.dataset.contextLosses = '0'
    canvas.dataset.contextRestores = '0'
    canvas.dataset.gpuReady = '1'

    // Компактный промежуточный буфер захвата для мгновенного GPU->GPU даунскейла обоев перед Dual-Kawase
    const captureCanvas = document.createElement('canvas')
    const captureCtx = captureCanvas.getContext('2d', { alpha: false })

    // Предвыделенный кэш нормализованного RGB активного акцента (0 парсинга строк в горячем цикле rAF)
    const accentRgbFloat = new Float32Array(3)
    const syncCachedAccentRgb = (): void => {
      const cur = propsRef.current
      const palette = getWallpaperPalette(cur.themeMode, cur.themeAccent, cur.customAccentHex)
      accentRgbFloat[0] = palette.primaryUnitRgb[0]
      accentRgbFloat[1] = palette.primaryUnitRgb[1]
      accentRgbFloat[2] = palette.primaryUnitRgb[2]
    }
    syncCachedAccentRgb()

    const initRect = canvas.getBoundingClientRect()
    let cssW = Math.max(1, initRect.width || document.documentElement.clientWidth || window.innerWidth)
    let cssH = Math.max(1, initRect.height || 116)
    let canvasOffsetX = initRect.left
    let canvasOffsetY = initRect.top
    let dpr = 1
    let wpTexW = 1
    let wpTexH = 1
    let uploadedWpCssW = cssW
    let uploadedWpCssH = Math.ceil(cssH + 36)
    let lastUploadedSeq = -1
    let lastWpUploadMs = -1000
    let lastPointerMoveMs = -1000
    let blurHalf: BlurTarget | null = null
    let blurQuarter: BlurTarget | null = null
    let contextLost = false
    let needsDraw = true
    let rectsDirty = true
    let stylesDirtyAll = true
    let resizeDirty = false
    let pendingStyleHeight: string | null = null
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

    const applyPendingStyleHeight = (): void => {
      if (pendingStyleHeight === null) return
      const nextH = pendingStyleHeight
      pendingStyleHeight = null
      if (canvas.style.height !== nextH) {
        canvas.style.height = nextH
      }
    }

    const hasNonHeaderSurfaces = (): boolean => {
      for (const s of trackedMap.values()) {
        if (s.kind !== 'header') return true
      }
      return false
    }

    const isSleepingBelowHeader = (): boolean => {
      if (hasNonHeaderSurfaces()) return false
      if (!canvasClearedEmpty) return false
      const scrolledAway = document.documentElement.dataset.scrolled === '1' && window.scrollY > 12
      return !finePointer || scrolledAway
    }

    const wakeLayout = (refreshStyles = false): void => {
      rectsDirty = true
      if (refreshStyles) {
        stylesDirtyAll = true
      }
      needsDraw = true
      if (isSleepingBelowHeader()) {
        return
      }
      if (!reducedMotion && !contextLost && !reducedTransparency) {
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
              paintOnce(false)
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
      let changed = false
      for (const node of nodes) {
        if (!(node instanceof HTMLElement)) continue
        const kind = parseSurfaceKind(node.dataset.lgSurface)
        if (!kind) continue
        seen.add(node)
        if (!trackedMap.has(node)) {
          const entry: TrackedSurface = {
            el: node,
            kind,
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
          visibleSet.add(node)
          if (io) {
            io.observe(node)
          }
          ro?.observe(node)
        }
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

    /**
     * Чтение геометрии ресайза БЕЗ мутаций `canvas.style.height` до чтения -> 0 Forced Reflow.
     * Размер холста задаётся верхней CSS-полосой `116px` без зажима по `window.innerHeight`.
     */
    const readAndResizeCanvasBuffer = (): void => {
      const cRect = canvas.getBoundingClientRect()
      const viewportW = Math.max(
        1,
        document.documentElement.clientWidth || window.innerWidth || cRect.width || 1
      )
      const measuredW = Math.max(1, Math.round(cRect.width || viewportW))
      const measuredH = Math.max(1, Math.round(cRect.height || 116))
      canvasOffsetX = cRect.left
      canvasOffsetY = cRect.top

      if (canvas.style.height !== '') {
        pendingStyleHeight = ''
      }

      const isCoarse = coarsePointerQuery?.matches === true || measuredW < 768
      const prevW = cssW
      const prevH = cssH
      cssW = measuredW
      cssH = measuredH
      dpr = Math.min(window.devicePixelRatio || 1, isCoarse ? 1.05 : 1.2)
      const bw = Math.max(1, Math.round(cssW * dpr))
      const bh = Math.max(1, Math.round(cssH * dpr))
      const bufChanged = canvas.width !== bw || canvas.height !== bh
      if (canvas.width !== bw) canvas.width = bw
      if (canvas.height !== bh) canvas.height = bh
      if (bufChanged) {
        bufferResizes += 1
        canvas.dataset.bufferResizes = String(bufferResizes)
      }
      const cssChanged = Math.abs(prevW - cssW) > 0.5 || Math.abs(prevH - cssH) > 0.5
      if (bufChanged || cssChanged) {
        rectsDirty = true
        stylesDirtyAll = true
        needsDraw = true
      }
    }

    let skipInitialCanvasRo = true
    const canvasRo =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            if (skipInitialCanvasRo) {
              skipInitialCanvasRo = false
              return
            }
            resizeDirty = true
            wakeLayout(true)
            if (reducedMotion && !contextLost) {
              readLayout(getNow())
              renderComposite(1 / 60)
              applyPendingStyleHeight()
            }
          })
        : null

    const ensureBlurTargets = (srcW: number, srcH: number): void => {
      if (contextLost) return
      const hw = Math.max(2, Math.round(srcW * 0.5))
      const hh = Math.max(2, Math.round(srcH * 0.5))
      const qw = Math.max(2, Math.round(srcW * 0.25))
      const qh = Math.max(2, Math.round(srcH * 0.25))
      let reallocated = false
      if (!blurHalf || blurHalf.width !== hw || blurHalf.height !== hh) {
        deleteBlurTarget(gl, blurHalf)
        blurHalf = createBlurTarget(gl, hw, hh)
        reallocated = blurHalf !== null
      }
      if (!blurQuarter || blurQuarter.width !== qw || blurQuarter.height !== qh) {
        deleteBlurTarget(gl, blurQuarter)
        blurQuarter = createBlurTarget(gl, qw, qh)
        reallocated = reallocated || blurQuarter !== null
      }
      if (reallocated) {
        fboAllocations += 1
        canvas.dataset.fboAllocations = String(fboAllocations)
      }
    }

    const uploadWallpaperAndBlur = (activeGpu: GlassGpuPipeline, nowMs: number): boolean => {
      const wpCanvas = getLiveWallpaperCanvas()
      if (!wpCanvas || wpCanvas.width < 2 || wpCanvas.height < 2) return false
      const seq = getWallpaperFrameSeq()

      const wpSize = getWallpaperCssSize()
      const fullCssW = Math.max(1, wpSize.width || cssW)
      const fullCssH = Math.max(1, wpSize.height || cssH)
      const stripCssH = Math.min(fullCssH, Math.ceil(cssH + 36))
      const srcStripPxH = Math.max(
        2,
        Math.min(wpCanvas.height, Math.round((stripCssH / fullCssH) * wpCanvas.height))
      )
      const capScale = Math.min(1, MAX_CAPTURE_WIDTH / Math.max(1, wpCanvas.width))
      const targetW = Math.max(2, Math.round(wpCanvas.width * capScale))
      const targetStripH = Math.max(2, Math.round(srcStripPxH * capScale))
      const expectedTexW = captureCtx ? targetW : wpCanvas.width
      const expectedTexH = captureCtx ? targetStripH : wpCanvas.height

      if (
        seq === lastUploadedSeq &&
        wpTexW === expectedTexW &&
        wpTexH === expectedTexH &&
        blurHalf !== null &&
        blurQuarter !== null
      ) {
        uploadedWpCssW = fullCssW
        uploadedWpCssH = captureCtx ? stripCssH : fullCssH
        return true
      }

      let uploadSource: HTMLCanvasElement = wpCanvas
      if (captureCtx) {
        if (captureCanvas.width !== targetW) captureCanvas.width = targetW
        if (captureCanvas.height !== targetStripH) captureCanvas.height = targetStripH
        captureCtx.drawImage(
          wpCanvas,
          0,
          0,
          wpCanvas.width,
          srcStripPxH,
          0,
          0,
          targetW,
          targetStripH
        )
        uploadSource = captureCanvas
        uploadedWpCssW = fullCssW
        uploadedWpCssH = stripCssH
      } else {
        uploadedWpCssW = fullCssW
        uploadedWpCssH = fullCssH
      }

      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, activeGpu.wpTex)
      if (wpTexW !== uploadSource.width || wpTexH !== uploadSource.height || !blurHalf || !blurQuarter) {
        wpTexW = uploadSource.width
        wpTexH = uploadSource.height
        canvas.dataset.stripTexSize = `${String(wpTexW)}x${String(wpTexH)}`
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, uploadSource)
        ensureBlurTargets(wpTexW, wpTexH)
      } else {
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, uploadSource)
      }
      lastUploadedSeq = seq
      lastWpUploadMs = nowMs

      if (blurHalf && blurQuarter) {
        const kawaseLoc = activeGpu.kawaseLoc
        gl.disable(gl.BLEND)
        gl.useProgram(activeGpu.kawaseProg)
        gl.bindVertexArray(activeGpu.quadVao)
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

    const warmUpBlurTargets = (activeGpu: GlassGpuPipeline | null): void => {
      if (contextLost || reducedTransparency || !activeGpu) return
      if (blurHalf !== null && blurQuarter !== null) return
      const uploaded = uploadWallpaperAndBlur(activeGpu, getNow())
      if (!uploaded && (blurHalf === null || blurQuarter === null)) {
        const wpSize = getWallpaperCssSize()
        const fullCssH = Math.max(1, wpSize.height || cssH || 180)
        const stripCssH = Math.min(fullCssH, Math.ceil(cssH + 36))
        const fallbackW = Math.max(
          2,
          Math.min(MAX_CAPTURE_WIDTH, Math.round(wpSize.width || cssW || 320))
        )
        const fallbackH = Math.max(2, Math.round(stripCssH))
        ensureBlurTargets(fallbackW, fallbackH)
      }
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
      if (resizeDirty) {
        resizeDirty = false
        readAndResizeCanvasBuffer()
        if (pendingStyleHeight !== null) {
          writeSub.setActive(true)
        }
      }

      const hasMoving = pruneMovingTargets(now)
      const movingNow = hasMoving || now < scrollUntilMs || now < motionUntilMs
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

    const renderComposite = (dtSec: number, now = getNow()): void => {
      if (contextLost || reducedTransparency || !gpu) return

      const current = propsRef.current
      const seq = getWallpaperFrameSeq()
      const isScrolled = document.documentElement.dataset.scrolled === '1'

      activeDrawList.length = 0
      for (let i = 0; i < frameSurfaces.length; i++) {
        const s = frameSurfaces[i]
        if (!s) continue
        if (s.kind === 'header' && (isScrolled || !finePointer)) continue
        activeDrawList.push(s)
      }

      // Ранний выход ДО загрузки текстуры обоев и Kawase Blur + полный сон ниже шапки (scrollY > 12 / !finePointer)
      if (activeDrawList.length === 0) {
        if (!canvasClearedEmpty) {
          gl.bindFramebuffer(gl.FRAMEBUFFER, null)
          gl.viewport(0, 0, canvas.width, canvas.height)
          gl.clearColor(0, 0, 0, 0)
          gl.clear(gl.COLOR_BUFFER_BIT)
          canvasClearedEmpty = true
        }
        needsDraw = false
        if ((isScrolled || !finePointer) && !hasNonHeaderSurfaces()) {
          compositeSub.setActive(false)
          readSub.setActive(false)
        }
        return
      }

      const cursorInterpolating = Math.abs(cursor.targetActive - cursor.active) > 0.001
      if (cursorInterpolating) {
        const lerpCursor = 1 - Math.exp(-8 * dtSec)
        cursor.active += (cursor.targetActive - cursor.active) * lerpCursor
      } else {
        cursor.active = cursor.targetActive
      }

      const pointerActiveRecently = now - lastPointerMoveMs <= 80 || cursorInterpolating
      if (!needsDraw && seq === lastUploadedSeq && !pointerActiveRecently) {
        return
      }
      if (
        !needsDraw &&
        !pointerActiveRecently &&
        lastUploadedSeq >= 0 &&
        blurHalf !== null &&
        blurQuarter !== null &&
        now - lastWpUploadMs < 32
      ) {
        return
      }
      needsDraw = false

      const hasWp = uploadWallpaperAndBlur(gpu, now)
      if (!hasWp) return

      const mainLoc = gpu.mainLoc
      canvasClearedEmpty = false
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)

      const modeKey: ThemeMode = current.themeMode === 'light' ? 'light' : 'dark'
      const isLight = modeKey === 'light'
      const styleMap = SURFACE_STYLE_TABLE[modeKey]

      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
      gl.useProgram(gpu.mainProg)
      gl.bindVertexArray(gpu.quadVao)

      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, gpu.wpTex)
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

      gl.uniform1f(mainLoc.uHasMipBlur, hasMip ? 1 : 0)
      gl.uniform2f(mainLoc.uResolution, cssW, cssH)
      gl.uniform2f(mainLoc.uBufferSize, canvas.width, canvas.height)
      gl.uniform2f(mainLoc.uWallpaperSize, uploadedWpCssW, uploadedWpCssH)
      gl.uniform1f(mainLoc.uIsLight, isLight ? 1 : 0)
      gl.uniform3f(
        mainLoc.uAccentRgb,
        accentRgbFloat[0] ?? 0.95,
        accentRgbFloat[1] ?? 0.96,
        accentRgbFloat[2] ?? 0.99
      )
      gl.uniform3f(
        mainLoc.uCursor,
        cursor.x - canvasOffsetX,
        cursor.y - canvasOffsetY,
        finePointer ? cursor.active : 0
      )

      for (let i = 0; i < activeDrawList.length; i++) {
        const s = activeDrawList[i]
        if (!s) continue
        const params = styleMap[s.kind]

        gl.uniform4f(mainLoc.uRect, s.x, s.y, s.w, s.h)
        gl.uniform1f(mainLoc.uPad, GLASS_PAD_PX)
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
        gl.uniform1f(mainLoc.uIsFeatured, s.featured ? 1 : 0)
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
      ({ dtSec, now }) => {
        renderComposite(dtSec, now)
      },
      !reducedMotion
    )

    const writeSub = masterFrameScheduler.subscribe(
      'WRITE_DOM',
      () => {
        applyPendingStyleHeight()
        writeSub.setActive(false)
      },
      false
    )

    const paintOnce = (refreshStyles = false): void => {
      wakeLayout(refreshStyles)
      if (reducedMotion && !contextLost && !reducedTransparency && !document.hidden) {
        readLayout(getNow())
        renderComposite(1 / 60)
        applyPendingStyleHeight()
      }
    }

    wakeRef.current = (themeChanged: boolean) => {
      syncCachedAccentRgb()
      if (themeChanged) {
        paintOnce(true)
        return
      }
      needsDraw = true
      if (reducedMotion && !contextLost && !reducedTransparency && !document.hidden) {
        if (frameSurfaces.length === 0) {
          readLayout(getNow())
        }
        renderComposite(1 / 60)
      }
    }

    const syncHeaderScrollWakeState = (): void => {
      if (contextLost || reducedTransparency) return
      const isScrolled = document.documentElement.dataset.scrolled === '1'
      if (isScrolled || !finePointer) {
        if (hasNonHeaderSurfaces()) return
        if (canvasClearedEmpty) {
          compositeSub.setActive(false)
          readSub.setActive(false)
          return
        }
        needsDraw = true
        if (reducedMotion && !document.hidden) {
          renderComposite(1 / 60, getNow())
        } else if (!reducedMotion) {
          compositeSub.setActive(true)
        }
        return
      }
      if (!reducedMotion) {
        compositeSub.setActive(true)
      }
      paintOnce(false)
    }

    const rootMo =
      typeof MutationObserver !== 'undefined'
        ? new MutationObserver(() => {
            syncHeaderScrollWakeState()
          })
        : null
    rootMo?.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-scrolled']
    })

    const onScroll = (): void => {
      if (contextLost || reducedTransparency || !finePointer) return
      if (window.scrollY <= 20) {
        scrollUntilMs = getNow() + 220
        if (!reducedMotion) {
          compositeSub.setActive(true)
        }
        paintOnce(false)
        return
      }
      if (isSleepingBelowHeader()) {
        return
      }
      scrollUntilMs = getNow() + 140
      paintOnce(false)
    }

    const onResize = (): void => {
      resizeDirty = true
      wakeLayout(true)
      if (reducedMotion && !contextLost && !reducedTransparency && !document.hidden) {
        readLayout(getNow())
        renderComposite(1 / 60)
        applyPendingStyleHeight()
      }
    }

    const onOrientationChange = (): void => {
      resizeDirty = true
      paintOnce(true)
    }

    const isRelevantMotionTarget = (e: Event): HTMLElement | null => {
      if (e instanceof TransitionEvent && NON_LAYOUT_TRANSITION_PROPS.has(e.propertyName)) {
        return null
      }
      const target = e.target
      if (!(target instanceof HTMLElement)) return null
      if (target.hasAttribute('data-lg-surface')) return target
      if (target.querySelector('[data-lg-surface]') !== null) return target
      return null
    }

    const onMotionStart = (e: Event): void => {
      if (contextLost || reducedTransparency) return
      const rel = isRelevantMotionTarget(e)
      if (!rel) return
      const now = getNow()
      movingTargets.set(rel, now + 680)
      motionUntilMs = now + 340
      wakeLayout(true)
    }

    const onMotionEnd = (e: Event): void => {
      if (contextLost || reducedTransparency) return
      const rel = isRelevantMotionTarget(e)
      if (!rel) return
      movingTargets.delete(rel)
      motionUntilMs = getNow() + 70
      paintOnce(true)
    }

    const onPointerMove = (e: PointerEvent): void => {
      if (!finePointer || e.pointerType !== 'mouse' || contextLost || document.hidden) return
      cursor.x = e.clientX
      cursor.y = e.clientY
      cursor.targetActive = 1
      lastPointerMoveMs = getNow()
      if (isSleepingBelowHeader()) return
      needsDraw = true
    }

    const onPointerLeave = (): void => {
      cursor.targetActive = 0
      if (isSleepingBelowHeader()) return
      needsDraw = true
    }

    const onContextLost = (e: Event): void => {
      e.preventDefault()
      contextLost = true
      // Все ресурсы потерянного WebGL2 контекста уже инвалидированы драйвером — не вызываем gl.delete*
      gpu = null
      blurHalf = null
      blurQuarter = null
      wpTexW = 0
      wpTexH = 0
      lastUploadedSeq = -1
      canvasClearedEmpty = false
      contextLosses += 1
      canvas.dataset.contextLosses = String(contextLosses)
      canvas.dataset.gpuReady = '0'
      readSub.setActive(false)
      compositeSub.setActive(false)
      writeSub.setActive(false)
      applyWebglGlassRootState(document.documentElement, false)
    }

    const onContextRestored = (): void => {
      const rebuilt = createGlassGpuPipeline(gl)
      if (!rebuilt) {
        contextLost = true
        canvas.dataset.gpuReady = '0'
        applyWebglGlassRootState(document.documentElement, false)
        return
      }
      gpu = rebuilt
      contextLost = false
      programLinks += 1
      contextRestores += 1
      canvas.dataset.programLinks = String(programLinks)
      canvas.dataset.contextRestores = String(contextRestores)
      canvas.dataset.gpuReady = '1'
      wpTexW = 1
      wpTexH = 1
      lastUploadedSeq = -1
      blurHalf = null
      blurQuarter = null
      canvasClearedEmpty = false
      syncCachedAccentRgb()
      warmUpBlurTargets(gpu)
      if (!reducedTransparency && !document.hidden) {
        if (frameSurfaces.length === 0) {
          rectsDirty = true
          stylesDirtyAll = true
          readLayout(getNow())
          applyPendingStyleHeight()
        } else {
          needsDraw = true
        }
        renderComposite(1 / 60)
      }
      applyWebglGlassRootState(document.documentElement, !reducedTransparency)
      compositeSub.setActive(!reducedMotion && !reducedTransparency)
      paintOnce(true)
    }

    const onReducedMotionChange = (e: MediaQueryListEvent): void => {
      reducedMotion = e.matches
      compositeSub.setActive(!reducedMotion && !contextLost && !reducedTransparency)
      if (reducedMotion) {
        readSub.setActive(false)
      }
      paintOnce(true)
    }

    const onReducedTransparencyChange = (e: MediaQueryListEvent): void => {
      reducedTransparency = e.matches
      applyWebglGlassRootState(document.documentElement, !reducedTransparency && !contextLost)
      compositeSub.setActive(!reducedMotion && !contextLost && !reducedTransparency)
      paintOnce(true)
    }

    const onFinePointerChange = (e: MediaQueryListEvent): void => {
      finePointer = e.matches
      if (!finePointer) cursor.targetActive = 0
      needsDraw = true
      if (finePointer && !reducedMotion && !contextLost && !reducedTransparency) {
        if (document.documentElement.dataset.scrolled !== '1') {
          compositeSub.setActive(true)
        }
      }
      paintOnce(true)
    }

    const onVisibilityChange = (): void => {
      if (!document.hidden && !contextLost && !reducedTransparency) {
        if (isSleepingBelowHeader()) return
        if (!reducedMotion) {
          compositeSub.setActive(true)
        }
        needsDraw = true
        wakeLayout(false)
      }
    }

    readAndResizeCanvasBuffer()
    applyPendingStyleHeight()
    canvasRo?.observe(canvas)
    syncTrackedElements()
    warmUpBlurTargets(gpu)
    // Страхующий стартовый захват для точной мыши
    if (finePointer) {
      motionUntilMs = getNow() + 380
    }
    paintOnce(true)

    const visualViewport = window.visualViewport
    window.addEventListener('scroll', onScroll, { passive: true })
    visualViewport?.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onResize, { passive: true })
    visualViewport?.addEventListener('resize', onResize, { passive: true })
    window.addEventListener('orientationchange', onOrientationChange, { passive: true })
    window.addEventListener('pointermove', onPointerMove, { passive: true })
    window.addEventListener('pointerleave', onPointerLeave, { passive: true })
    document.addEventListener('visibilitychange', onVisibilityChange)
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
      readSub.unsubscribe()
      compositeSub.unsubscribe()
      writeSub.unsubscribe()
      io?.disconnect()
      ro?.disconnect()
      canvasRo?.disconnect()
      mo?.disconnect()
      rootMo?.disconnect()
      window.removeEventListener('scroll', onScroll)
      visualViewport?.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onResize)
      visualViewport?.removeEventListener('resize', onResize)
      window.removeEventListener('orientationchange', onOrientationChange)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerleave', onPointerLeave)
      document.removeEventListener('visibilitychange', onVisibilityChange)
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
      if (!contextLost) {
        destroyGlassGpuPipeline(gl, gpu, blurHalf, blurQuarter)
      }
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
