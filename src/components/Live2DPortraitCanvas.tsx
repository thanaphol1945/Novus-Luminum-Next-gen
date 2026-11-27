import React, { useEffect, useRef } from 'react';
import type { EmotionKey } from '../types';
import {
  buildSubdividedMeshGrid,
  computeCoverCropUvRect,
  createBlinkState,
  evaluateCanvas2DFallbackPose,
  getEmotionMotionProfile,
  stepBlinkState,
} from '../utils/live2dMeshEngine';

export interface Live2DPortraitCanvasProps {
  imageSrc: string;
  alt?: string;
  emotionKey: EmotionKey;
  tension?: number;
  enabled: boolean;
  pointerRef?: React.MutableRefObject<{ x: number; y: number; active: boolean }>;
  className?: string;
  onFirstFrameReady?: () => void;
  onImageError?: () => void;
}

const VERTEX_SHADER_SOURCE = `
  attribute vec2 a_uv;

  uniform float u_time;
  uniform vec4 u_uvRect;
  uniform vec2 u_pointer;
  uniform float u_windAmp;
  uniform float u_windSpeed;
  uniform float u_bounceAmp;
  uniform float u_bounceSpeed;
  uniform float u_swayAmp;
  uniform float u_tiltBias;
  uniform float u_blink;
  uniform float u_burst;

  varying vec2 v_uv;
  varying vec2 v_texCoord;
  varying float v_eyeBand;
  varying float v_hairHighlight;

  void main() {
    float u = a_uv.x;
    float v = a_uv.y;
    v_uv = a_uv;

    // Viewport-locked quad vertex in NDC (-1..1, top-down v)
    gl_Position = vec4(u * 2.0 - 1.0, 1.0 - v * 2.0, 0.0, 1.0);

    // Anatomical zone masks matching live2dMeshEngine.ts
    vec2 fDelta = vec2((u - 0.5) / 0.16, (v - 0.43) / 0.18);
    float faceDist = length(fDelta);
    float faceGuard = 1.0 - smoothstep(0.52, 1.12, faceDist);

    float crownHair = (1.0 - smoothstep(0.06, 0.27, v)) * smoothstep(0.0, 0.04, v) * (1.0 - faceGuard * 0.85);
    float sideSpread = smoothstep(0.14, 0.34, abs(u - 0.5));
    float sideSpan = smoothstep(0.05, 0.18, v) * (1.0 - smoothstep(0.84, 0.99, v));
    float sideHair = sideSpread * sideSpan;
    float hairWeight = clamp(max(crownHair, sideHair) * (1.0 - faceGuard * 0.92), 0.0, 1.0);

    float torsoWeight = smoothstep(0.48, 0.92, v);
    float headWeight = 1.0 - smoothstep(0.46, 0.79, v);

    float eyeDy = (v - 0.355) / 0.032;
    float eyeVert = exp(-0.5 * eyeDy * eyeDy);
    float eyeHoriz = 1.0 - smoothstep(0.13, 0.23, abs(u - 0.5));
    float eyeBand = clamp(eyeVert * eyeHoriz, 0.0, 1.0);
    v_eyeBand = eyeBand;

    // Soft border pin keeps UV clamping completely invisible
    float edgeFade = smoothstep(0.0, 0.025, u) * smoothstep(1.0, 0.975, u)
                   * smoothstep(0.0, 0.02, v) * smoothstep(1.0, 0.98, v);

    // Multi-harmonic wind wave across hair locks
    float gust = (0.74 + 0.26 * sin(u_time * 0.95)) * (1.0 + u_burst * 1.1);
    float wave1 = sin(u_time * u_windSpeed - v * 6.0 + u * 3.4);
    float wave2 = sin(u_time * (u_windSpeed * 1.48) - v * 9.4 - u * 4.2 + 1.25) * 0.45;
    float hairWave = (wave1 + wave2) * gust;

    // Expressive breathing & bounce
    float breath = sin(u_time * u_bounceSpeed);
    float bounceHarmonic = sin(u_time * u_bounceSpeed * 2.0 + 0.5) * 0.28;
    float bounceDisp = (breath + bounceHarmonic) * u_bounceAmp * (0.55 * torsoWeight + 1.18 * headWeight) * (1.0 + u_burst * 0.85);

    // Gentle body sway & neck-pivot tilt
    float swayDisp = sin(u_time * (u_bounceSpeed * 0.68) + 0.4) * u_swayAmp * (0.35 * torsoWeight + 1.0 * headWeight);
    float tiltAngle = u_tiltBias + sin(u_time * (u_bounceSpeed * 0.72)) * (0.018 + u_burst * 0.014) + u_pointer.x * 0.032;
    vec2 pivot = vec2(u - 0.5, v - 0.58);
    float rotA = tiltAngle * headWeight;
    vec2 tiltDisp = vec2(-pivot.y * rotA, pivot.x * rotA);

    // Torso chest expansion on inhale
    vec2 chestExpand = vec2((u - 0.5) * 0.014, (v - 0.78) * 0.012) * breath * torsoWeight;

    // 2.5D cursor depth parallax
    vec2 parallaxDisp = u_pointer * (0.013 * headWeight + 0.010 * hairWeight + 0.005 * torsoWeight);

    // Hair displacement (lateral sweep + subtle buoyant lift)
    vec2 hairDisp = vec2(
      hairWave * u_windAmp * (0.85 * sideHair + 0.65 * crownHair),
      abs(wave1) * u_windAmp * 0.32 * hairWeight + wave2 * u_windAmp * 0.24 * crownHair
    );

    // Eyelid blink warp: pulls upper eyelid downward into the eye band
    float blinkPull = u_blink * eyeBand * 0.034;

    vec2 totalScreenOffset = (
      hairDisp +
      vec2(swayDisp, bounceDisp) +
      tiltDisp +
      chestExpand +
      parallaxDisp
    ) * edgeFade;

    // Inverse UV warp: moving visual feature +dx/+dy samples -dx/-dy in UV space
    vec2 warpedUv = a_uv - vec2(totalScreenOffset.x, totalScreenOffset.y + blinkPull);

    v_texCoord = warpedUv * u_uvRect.xy + u_uvRect.zw;
    v_hairHighlight = hairWeight * (0.5 + 0.5 * wave1);
  }
`;

const FRAGMENT_SHADER_SOURCE = `
  precision mediump float;

  uniform sampler2D u_texture;
  uniform float u_blink;
  uniform float u_hairHighlightScale;

  varying vec2 v_uv;
  varying vec2 v_texCoord;
  varying float v_eyeBand;
  varying float v_hairHighlight;

  void main() {
    vec2 clampedCoord = clamp(v_texCoord, vec2(0.001), vec2(0.999));
    vec4 color = texture2D(u_texture, clampedCoord);

    // Subtle upper-lash fold shadow during eye blink closure
    float lashCurve = exp(-pow((v_uv.y - (0.352 + u_blink * 0.012)) / 0.016, 2.0));
    float eyeHoriz = 1.0 - smoothstep(0.11, 0.20, abs(v_uv.x - 0.5));
    float lidMask = clamp(v_eyeBand * lashCurve * eyeHoriz * u_blink, 0.0, 1.0);
    color.rgb = mix(color.rgb, color.rgb * vec3(0.42, 0.40, 0.48), lidMask * 0.46);

    // Soft shimmering breeze catchlight across moving hair strands
    color.rgb += color.rgb * (v_hairHighlight * u_hairHighlightScale * 0.055);

    gl_FragColor = color;
  }
`;

function compileShader(gl: WebGLRenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function createShaderProgram(gl: WebGLRenderingContext): WebGLProgram | null {
  const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER_SOURCE);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER_SOURCE);
  if (!vs || !fs) {
    if (vs) gl.deleteShader(vs);
    if (fs) gl.deleteShader(fs);
    return null;
  }
  const program = gl.createProgram();
  if (!program) {
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return null;
  }
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  return program;
}

export const Live2DPortraitCanvas: React.FC<Live2DPortraitCanvasProps> = ({
  imageSrc,
  alt = 'Live2D Character Portrait',
  emotionKey,
  tension = 25,
  enabled,
  pointerRef,
  className = '',
  onFirstFrameReady,
  onImageError,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [canvasMode, setCanvasMode] = React.useState<'webgl' | '2d'>('webgl');
  const emotionRef = useRef<EmotionKey>(emotionKey);
  const tensionRef = useRef<number>(tension);
  const burstRef = useRef<number>(0);
  const firstFrameNotifiedRef = useRef<boolean>(false);
  const onFirstFrameReadyRef = useRef(onFirstFrameReady);
  const onImageErrorRef = useRef(onImageError);

  onFirstFrameReadyRef.current = onFirstFrameReady;
  onImageErrorRef.current = onImageError;

  useEffect(() => {
    if (emotionRef.current !== emotionKey) {
      const profile = getEmotionMotionProfile(emotionKey, tension);
      burstRef.current = Math.min(1.5, profile.burstScale * 0.72);
      emotionRef.current = emotionKey;
    }
    tensionRef.current = tension;
  }, [emotionKey, tension]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !enabled) return;

    if (
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    let disposed = false;
    let rafId = 0;
    let isInViewport = true;
    let isDocVisible = typeof document === 'undefined' ? true : document.visibilityState !== 'hidden';
    let lastTime = performance.now();
    let elapsedSec = 0;
    let blinkState = createBlinkState(1.2 + Math.random() * 1.4);
    const smoothPointer = { x: 0, y: 0 };
    firstFrameNotifiedRef.current = false;

    const img = new Image();
    if (/^https?:\/\//i.test(imageSrc)) {
      img.crossOrigin = 'anonymous';
    }

    let imageLoaded = false;

    // WebGL handles
    let gl: WebGLRenderingContext | null = null;
    let program: WebGLProgram | null = null;
    let texture: WebGLTexture | null = null;
    let vbo: WebGLBuffer | null = null;
    let ibo: WebGLBuffer | null = null;
    let meshIndexCount = 0;
    let textureUploaded = false;

    let uniformLocs: {
      u_time: WebGLUniformLocation | null;
      u_uvRect: WebGLUniformLocation | null;
      u_pointer: WebGLUniformLocation | null;
      u_windAmp: WebGLUniformLocation | null;
      u_windSpeed: WebGLUniformLocation | null;
      u_bounceAmp: WebGLUniformLocation | null;
      u_bounceSpeed: WebGLUniformLocation | null;
      u_swayAmp: WebGLUniformLocation | null;
      u_tiltBias: WebGLUniformLocation | null;
      u_blink: WebGLUniformLocation | null;
      u_burst: WebGLUniformLocation | null;
      u_texture: WebGLUniformLocation | null;
      u_hairHighlightScale: WebGLUniformLocation | null;
    } | null = null;

    const syncCanvasSize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.max(2, Math.round((rect.width || 160) * dpr));
      const targetH = Math.max(2, Math.round((rect.height || 200) * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
    };

    const cleanupWebGL = () => {
      if (gl) {
        if (texture) gl.deleteTexture(texture);
        if (vbo) gl.deleteBuffer(vbo);
        if (ibo) gl.deleteBuffer(ibo);
        if (program) gl.deleteProgram(program);
      }
      gl = null;
      program = null;
      texture = null;
      vbo = null;
      ibo = null;
      uniformLocs = null;
      textureUploaded = false;
    };

    const initWebGL = (): boolean => {
      try {
        const ctx =
          (canvas.getContext('webgl2', {
            alpha: true,
            antialias: true,
            premultipliedAlpha: true,
            powerPreference: 'default',
          }) as WebGLRenderingContext | null) ||
          (canvas.getContext('webgl', {
            alpha: true,
            antialias: true,
            premultipliedAlpha: true,
          }) as WebGLRenderingContext | null);

        if (!ctx) return false;
        const prog = createShaderProgram(ctx);
        if (!prog) return false;

        const grid = buildSubdividedMeshGrid(28, 36);
        meshIndexCount = grid.indexCount;

        const vertexBuf = ctx.createBuffer();
        const indexBuf = ctx.createBuffer();
        const tex = ctx.createTexture();
        if (!vertexBuf || !indexBuf || !tex) {
          if (vertexBuf) ctx.deleteBuffer(vertexBuf);
          if (indexBuf) ctx.deleteBuffer(indexBuf);
          if (tex) ctx.deleteTexture(tex);
          ctx.deleteProgram(prog);
          return false;
        }

        ctx.bindBuffer(ctx.ARRAY_BUFFER, vertexBuf);
        ctx.bufferData(ctx.ARRAY_BUFFER, grid.vertices, ctx.STATIC_DRAW);

        ctx.bindBuffer(ctx.ELEMENT_ARRAY_BUFFER, indexBuf);
        ctx.bufferData(ctx.ELEMENT_ARRAY_BUFFER, grid.indices, ctx.STATIC_DRAW);

        const aUvLoc = ctx.getAttribLocation(prog, 'a_uv');
        ctx.enableVertexAttribArray(aUvLoc);
        ctx.vertexAttribPointer(aUvLoc, 2, ctx.FLOAT, false, 0, 0);

        ctx.bindTexture(ctx.TEXTURE_2D, tex);
        ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_WRAP_S, ctx.CLAMP_TO_EDGE);
        ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_WRAP_T, ctx.CLAMP_TO_EDGE);
        ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_MIN_FILTER, ctx.LINEAR);
        ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_MAG_FILTER, ctx.LINEAR);

        gl = ctx;
        program = prog;
        vbo = vertexBuf;
        ibo = indexBuf;
        texture = tex;
        uniformLocs = {
          u_time: ctx.getUniformLocation(prog, 'u_time'),
          u_uvRect: ctx.getUniformLocation(prog, 'u_uvRect'),
          u_pointer: ctx.getUniformLocation(prog, 'u_pointer'),
          u_windAmp: ctx.getUniformLocation(prog, 'u_windAmp'),
          u_windSpeed: ctx.getUniformLocation(prog, 'u_windSpeed'),
          u_bounceAmp: ctx.getUniformLocation(prog, 'u_bounceAmp'),
          u_bounceSpeed: ctx.getUniformLocation(prog, 'u_bounceSpeed'),
          u_swayAmp: ctx.getUniformLocation(prog, 'u_swayAmp'),
          u_tiltBias: ctx.getUniformLocation(prog, 'u_tiltBias'),
          u_blink: ctx.getUniformLocation(prog, 'u_blink'),
          u_burst: ctx.getUniformLocation(prog, 'u_burst'),
          u_texture: ctx.getUniformLocation(prog, 'u_texture'),
          u_hairHighlightScale: ctx.getUniformLocation(prog, 'u_hairHighlightScale'),
        };

        return true;
      } catch {
        return false;
      }
    };

    const uploadTexture = () => {
      if (!gl || !texture || !imageLoaded || textureUploaded) return;
      try {
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        textureUploaded = true;
      } catch {
        cleanupWebGL();
        setCanvasMode('2d');
      }
    };

    const renderCanvas2DFallback = (
      profile: ReturnType<typeof getEmotionMotionProfile>,
      blinkAmount: number,
    ) => {
      const ctx2d = canvas.getContext('2d');
      if (!ctx2d || !imageLoaded) return;

      const w = canvas.width;
      const h = canvas.height;
      const pose = evaluateCanvas2DFallbackPose(
        elapsedSec,
        profile,
        blinkAmount,
        smoothPointer.x,
        smoothPointer.y,
        burstRef.current,
      );

      const uvRect = computeCoverCropUvRect(img.naturalWidth || w, img.naturalHeight || h, w, h, 1.055);
      const srcW = (img.naturalWidth || w) * uvRect.scaleU;
      const srcH = (img.naturalHeight || h) * uvRect.scaleV;
      const srcX = (img.naturalWidth || w) * uvRect.offsetU;
      const srcY = (img.naturalHeight || h) * uvRect.offsetV;

      ctx2d.clearRect(0, 0, w, h);
      ctx2d.save();
      ctx2d.translate(w * 0.5 + pose.headSwayXNorm * w, h * 0.58 + pose.bounceYNorm * h);
      ctx2d.rotate(pose.headTiltRad);
      ctx2d.scale(1, pose.breathScaleY);
      ctx2d.translate(-w * 0.5, -h * 0.58);

      const slices = 18;
      for (let i = 0; i < slices; i++) {
        const ny = (i + 0.5) / slices;
        const y0 = Math.floor((i / slices) * h);
        const y1 = Math.ceil(((i + 1) / slices) * h);
        const dh = Math.max(1, y1 - y0);

        const sy0 = srcY + (i / slices) * srcH;
        const sh = (dh / h) * srcH;

        const faceDamp = ny > 0.25 && ny < 0.54 ? 0.24 : 1.0;
        const waveShift =
          Math.sin(pose.windWavePhase - ny * 5.8) * pose.windAmpNorm * w * faceDamp;

        ctx2d.drawImage(img, srcX, sy0, srcW, sh, waveShift, y0, w, dh + 0.8);
      }

      if (pose.blinkAmount > 0.02) {
        const eyeY = h * 0.355;
        const lidHalfH = h * 0.036 * pose.blinkAmount;
        ctx2d.fillStyle = `rgba(14, 16, 28, ${0.42 * pose.blinkAmount})`;
        ctx2d.beginPath();
        ctx2d.ellipse(w * 0.5, eyeY, w * 0.24, Math.max(1, lidHalfH), 0, 0, Math.PI * 2);
        ctx2d.fill();
      }

      ctx2d.restore();

      if (!firstFrameNotifiedRef.current) {
        firstFrameNotifiedRef.current = true;
        onFirstFrameReadyRef.current?.();
      }
    };

    const renderFrame = (now: number) => {
      if (disposed) return;

      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      if (isInViewport && isDocVisible && imageLoaded) {
        syncCanvasSize();

        elapsedSec += dt;
        burstRef.current = Math.max(0, burstRef.current - dt * 1.15);

        const profile = getEmotionMotionProfile(emotionRef.current, tensionRef.current);
        blinkState = stepBlinkState(blinkState, dt, profile.blinkRateScale);

        const targetPointer = pointerRef?.current;
        const tx = targetPointer && targetPointer.active ? targetPointer.x : 0;
        const ty = targetPointer && targetPointer.active ? targetPointer.y : 0;
        const lerpAlpha = 1 - Math.exp(-dt * 8.5);
        smoothPointer.x += (tx - smoothPointer.x) * lerpAlpha;
        smoothPointer.y += (ty - smoothPointer.y) * lerpAlpha;

        if (canvasMode === 'webgl' && gl && program && uniformLocs) {
          if (!textureUploaded) {
            uploadTexture();
          }
          if (textureUploaded && gl && program && uniformLocs) {
            gl.viewport(0, 0, canvas.width, canvas.height);
            gl.clearColor(0, 0, 0, 0);
            gl.clear(gl.COLOR_BUFFER_BIT);
            gl.useProgram(program);

            const uvRect = computeCoverCropUvRect(
              img.naturalWidth || canvas.width,
              img.naturalHeight || canvas.height,
              canvas.width,
              canvas.height,
              1.055,
            );

            gl.activeTexture(gl.TEXTURE0);
            gl.bindTexture(gl.TEXTURE_2D, texture);
            gl.uniform1i(uniformLocs.u_texture, 0);

            gl.uniform1f(uniformLocs.u_time, elapsedSec);
            gl.uniform4f(
              uniformLocs.u_uvRect,
              uvRect.scaleU,
              uvRect.scaleV,
              uvRect.offsetU,
              uvRect.offsetV,
            );
            gl.uniform2f(uniformLocs.u_pointer, smoothPointer.x, smoothPointer.y);
            gl.uniform1f(uniformLocs.u_windAmp, profile.windAmp);
            gl.uniform1f(uniformLocs.u_windSpeed, profile.windSpeed);
            gl.uniform1f(uniformLocs.u_bounceAmp, profile.bounceAmp);
            gl.uniform1f(uniformLocs.u_bounceSpeed, profile.bounceSpeed);
            gl.uniform1f(uniformLocs.u_swayAmp, profile.swayAmp);
            gl.uniform1f(uniformLocs.u_tiltBias, profile.tiltBias);
            gl.uniform1f(uniformLocs.u_blink, blinkState.amount);
            gl.uniform1f(uniformLocs.u_burst, burstRef.current);
            gl.uniform1f(uniformLocs.u_hairHighlightScale, Math.min(1.5, 0.7 + burstRef.current * 0.6));

            gl.drawElements(gl.TRIANGLES, meshIndexCount, gl.UNSIGNED_SHORT, 0);

            if (!firstFrameNotifiedRef.current) {
              firstFrameNotifiedRef.current = true;
              onFirstFrameReadyRef.current?.();
            }
          }
        } else if (canvasMode === '2d') {
          renderCanvas2DFallback(profile, blinkState.amount);
        }
      }

      rafId = requestAnimationFrame(renderFrame);
    };

    if (canvasMode === 'webgl' && !initWebGL()) {
      setCanvasMode('2d');
      return;
    }

    const handleContextLost = (event: Event) => {
      event.preventDefault();
      cleanupWebGL();
      setCanvasMode('2d');
    };

    const handleContextRestored = () => {
      if (disposed) return;
      setCanvasMode('webgl');
    };

    canvas.addEventListener('webglcontextlost', handleContextLost);
    canvas.addEventListener('webglcontextrestored', handleContextRestored);

    const handleVisibilityChange = () => {
      isDocVisible = document.visibilityState !== 'hidden';
      lastTime = performance.now();
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          isInViewport = entry ? entry.isIntersecting : true;
          lastTime = performance.now();
        },
        { threshold: 0.02 },
      );
      observer.observe(canvas);
    }

    img.onload = () => {
      if (disposed) return;
      imageLoaded = true;
      if (canvasMode === 'webgl') {
        uploadTexture();
      }
    };
    img.onerror = () => {
      if (disposed) return;
      onImageErrorRef.current?.();
    };
    img.src = imageSrc;

    rafId = requestAnimationFrame(renderFrame);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      observer?.disconnect();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      canvas.removeEventListener('webglcontextrestored', handleContextRestored);
      cleanupWebGL();
    };
  }, [imageSrc, enabled, pointerRef, canvasMode]);

  if (!enabled) return null;

  return (
    <canvas
      key={canvasMode}
      ref={canvasRef}
      role="img"
      aria-label={alt}
      className={`pointer-events-none block w-full h-full ${className}`}
    />
  );
};
