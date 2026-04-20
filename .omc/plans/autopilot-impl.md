# Autopilot Implementation Plan — SOSLAB LiDAR Web Simulator (Rev 3)

**Plan ID:** `autopilot-impl-lidar-sim-2026-04-20-r3`
**Spec source:** `.omc/specs/deep-interview-lidar-sim.md` (ambiguity 9.5%)
**Target runtime:** Desktop Chrome/Safari/Firefox (last 2), 2020+ MacBook Air @ 30+ fps
**Stack:** Vite 5 + React 18 + TypeScript 5 + @react-three/fiber + drei + leva
**Working dir:** `/Users/hongsamyung/project-soslab` (empty except `.omc/` and source MD)

---

## Revision Log

### Rev 3 — Critic v2 Reservations (ACCEPT-WITH-RESERVATIONS → ACCEPT)

**Critique file:** `.omc/plans/autopilot-impl-critique-v2.md`

| # | Critique Item | Severity | Resolution |
|---|---------------|----------|------------|
| N1 | PointCloudPoints `gl_VertexID` requires backing geometry with 150K vertices | MAJOR | Added explicit dummy `BufferGeometry` with `Float32Array(MAX_POINTS_CAP * 3)` position attribute. Vertex shader ignores this attribute; it exists solely to set vertex count for draw call. See §5.6 "Backing geometry" subsection. |
| N2 | CubemapSampler `textureCube` on depth cubemap is unreliable in WebGL2 | MAJOR | Replaced with **6 separate 2D `WebGLRenderTarget`s** reusing the proven DepthSampler pipeline per face, then a stitching shader pass that selects the correct face texture by ray direction and writes to `positionRT`. See §5.3 rewrite. |
| MINOR-N8 | Playwright cannot grant PointerLock; Task 12c WASD test silently fails | MINOR | Added `VITE_E2E` env var bypass: when `import.meta.env.VITE_E2E === 'true'`, WasdControls listens to raw `mousemove` instead of PointerLockControls, and keys work without pointer lock. See §6.1 and Task 12c. |

### Rev 2 — Critic v1 Response

**Critique file:** `.omc/plans/autopilot-impl-critique.md`

| # | Critique Item | Severity | Resolution |
|---|---------------|----------|------------|
| C1 | RGBA32F readback missing `EXT_color_buffer_float` guard | CRITICAL | Added explicit extension check + HalfFloatType fallback chain + pre-flight FBO status assert in §5.2 step 2. Added smoke test in Task 12a. |
| C2 | SL-U-Fine 100K uniform cap violates AC "해상도 → 밀도 가시적 증가" | CRITICAL | Replaced uniform coarsening with **dual strategy**: (a) density-adaptive point size (`size ∝ 1/sqrt(density)`) so SL-U-Fine renders as a visibly fine-grained mist vs ML-A-60's coarse blobs, and (b) raised default cap to 150K with GPU-only reconstruction (enabled by C3 fix). See §5.6 and §8.2. |
| C3 | CPU point reconstruction loop at 100K blows 6ms budget | CRITICAL | Eliminated CPU loop entirely. Reconstruction now happens in a **vertex shader** that reads from the depth data texture — points are drawn directly from GPU data, no `readPixels` for position data at all. Only a 1-pixel readback for valid-count feedback. See §5.2 steps 4-6 rewrite. |
| C4 | No production-build verification; "5초 이내" AC unverifiable | CRITICAL | Added Task 11b (production build + bundle audit) and Task 12b (Playwright cold-load timing against `vite preview`). See §9 Batch 4. |
| M1 | Probe camera aspect `fovH/fovV` wrong; should be `tan(H/2)/tan(V/2)` | MAJOR | Fixed formula in §5.2 step 3. |
| M2 | Missing scaffolding: .gitignore, README, `lang="ko"`, favicon, eslint | MAJOR | Added Task 1.5 in Batch 1. See §9. |
| M3 | `@types/three@0.168.0` may conflict with three's bundled types | MAJOR | Removed `@types/three` from devDeps; three 0.168 ships its own `.d.ts`. Added `npm ls` peer-dep verification step to Task 1. See §1.1. |
| M4 | "30+ fps on MBA" has no executable test path | MAJOR | Added `window.__perfProbe` instrumentation + Playwright-based p95 frame-time assertion. See Task 12c in §9. |
| M5 | CubemapSampler: depth textures need NEAREST filtering; FoV mask ambiguous | MAJOR | Specified `NearestFilter` explicitly; rewrote cubemap sampling as a shader pass with lat/lon lookup + validity mask. See §5.3. |
| M6 | Korean font stack declared but never set in any file | MAJOR | Font stack now explicitly defined in overlay.css (Task 5d) and `index.html` `<body>` style. Added Noto Sans KR subset option. See §7. |
| M7 | One-frame delay is ambiguous (display-frame vs lidar-frame) | MAJOR | Clarified: delay is always 1 **display frame** (~16ms), not 1 lidar tick. Probe renders this display-frame, readback happens next display-frame. See §5.2 note. |
| m1 | Scene triangle counts not asserted at runtime | MINOR | Added dev-mode `scene.traverse` triangle count log in Task 10. |
| m2 | Shift 2x speed: commit or cut | MINOR | **Cut.** Removed from plan. Single speed `MOVE_SPEED=3.0` only. |
| m3 | StrictMode: decide now | MINOR | **Decision: Keep StrictMode ON.** All samplers must be idempotent (cleanup in useEffect return). Documented in §6 and executor handoff. |
| m4 | `npm create vite` interactive prompt in non-empty dir | MINOR | Changed to `--force` flag for non-interactive scaffold. See §1.1. |
| m5 | No commit/branch strategy | MINOR | Added git init + commit-per-batch strategy. See §9 preamble. |
| m6 | SL-U-Fine dual-mode (0.05°/0.1°) not documented | MINOR | Added note in §3.4 that MVP uses Fine mode (0.05°) only; 0.1° mode deferred. |
| m7 | LPGS/LCAS exclusion | MINOR | Already excluded. No change needed. Verified. |
| m8 | `noUncheckedIndexedAccess` might frustrate executor | MINOR | Added "hold the line" note in executor handoff with rationale. |
| Gap5 | Depth linearization formula wrong (`near+d*(far-near)` assumes linear buffer) | BORDERLINE-CRITICAL | Fixed: GPU shader uses correct `z = near * far / (far - d * (far - near))` for perspective depth. See §5.2 step 4 shader. |
| Gap1 | `public/models/` empty dir | MINOR | Added `.gitkeep`. |
| Gap2 | No WebGL context-loss handling | MINOR | Added `webglcontextlost` listener in Task 13. |
| Gap3 | No error UI for missing WebGL2 | MINOR | Added WebGL2 capability check + fallback message in Task 13. |
| Gap9 | Lidar position = camera position ambiguity | MINOR | Explicitly documented: lidar offset above ground = EYE_HEIGHT = 1.2m, same as camera. Zero additional offset. See §6.3. |
| Gap10 | No test for reload-free lidar swap | MINOR | Added to Task 14 AC checklist: swap lidar, assert no `window.location` change. |
| Ordering | Batch sub-splits needed; shared probeCamera.ts ownership | MAJOR (process) | Split Batch 2 into 2a/2b, Batch 3 into 3a/3b. Added Task 7-pre (probeCamera.ts shared utility). See §9. |
| RingSampler BVH | Critique ambiguity: three.js default raycaster has no BVH | MEDIUM | Added `three-mesh-bvh` as conditional dep; construct `MeshBVH` per scene on load. See §5.4. |

---

## 1. Project Bootstrap

### 1.1 Scaffolding commands (exact sequence)

Run from `/Users/hongsamyung/project-soslab`:

```bash
# 1) Scaffold with Vite official React-TS template — use --force for non-interactive (MINOR-4 fix)
npm create vite@5.5.0 . -- --template react-ts --force

# 2) Install base deps that Vite template provides (React 18, TS 5)
npm install

# 3) Add 3D + UI deps (pin for reproducibility)
#    r3f v8 requires three >=0.156 <0.170; drei 9.114 is last clean r3f-v8 point
npm install three@0.168.0 @react-three/fiber@8.17.10 @react-three/drei@9.114.0 leva@0.9.35

# 4) Conditional BVH dep (for RingSampler perf — see §5.4)
npm install three-mesh-bvh@0.7.8

# 5) NO @types/three — three@0.168 ships its own .d.ts (MAJOR-3 fix)
#    Verify no peer-dep warnings:
npm ls three @react-three/fiber @react-three/drei 2>&1 | grep -iE "WARN|ERR" || echo "peer deps OK"

# 6) Commit package-lock.json for reproducibility (MINOR-5)
git init && git add -A && git commit -m "chore: scaffold Vite+React+R3F project"
```

Rationale for versions:
- `three@0.168.0` — ships bundled TypeScript types (`three/build/three.d.ts`), no `@types/three` needed. Stable with r3f 8.x / drei 9.x.
- `@react-three/fiber@8.17.10` — last solid v8 line; React 18 compatible.
- `@react-three/drei@9.114.0` — last version pairing cleanly with r3f 8 before 9.115 peer-dep bump. Provides `<PointerLockControls/>`, `<Stats/>`.
- `leva@0.9.35` — dev control panel, peer React 18.
- `three-mesh-bvh@0.7.8` — accelerates raycasting from O(n) to O(log n) per ray. Critical for RingSampler (see §5.4).

### 1.2 `package.json` expected result (relevant slice)

```json
{
  "name": "soslab-lidar-sim",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "engines": { "node": ">=18.0.0" },
  "scripts": {
    "dev": "vite",
    "build": "tsc -b && vite build",
    "preview": "vite preview",
    "typecheck": "tsc -b --noEmit",
    "lint": "eslint . --ext ts,tsx"
  },
  "dependencies": {
    "react": "^18.3.1",
    "react-dom": "^18.3.1",
    "three": "0.168.0",
    "@react-three/fiber": "8.17.10",
    "@react-three/drei": "9.114.0",
    "leva": "0.9.35",
    "three-mesh-bvh": "0.7.8"
  },
  "devDependencies": {
    "@types/react": "^18.3.12",
    "@types/react-dom": "^18.3.1",
    "@vitejs/plugin-react": "^4.3.3",
    "typescript": "~5.6.2",
    "eslint": "^8.57.0",
    "typescript-eslint": "^7.18.0",
    "vite": "^5.5.0"
  }
}
```

### 1.3 `tsconfig.json` choices (override Vite default)

- `"target": "ES2022"` — broad Chromium/Safari support.
- `"module": "ESNext"`, `"moduleResolution": "Bundler"` — Vite-native.
- `"jsx": "react-jsx"`.
- `"strict": true`, `"noUncheckedIndexedAccess": true`.
  - **Executor note (MINOR-8 hold-the-line):** `noUncheckedIndexedAccess` will flag array access in ray-grid loops. Use `!` assertion ONLY after manual bounds verification, never blindly. This catches real OOB bugs in the depth sampler — do not disable it.
- `"resolveJsonModule": true` — we import `specs.json` directly.
- `"types": ["vite/client"]`.

### 1.4 `vite.config.ts` choices

```ts
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, host: '127.0.0.1' },
  build: {
    target: 'es2022',
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three'],
          r3f: ['@react-three/fiber', '@react-three/drei'],
        },
      },
    },
    chunkSizeWarningLimit: 800,
  },
  assetsInclude: ['**/*.glb'],
})
```

Acceptance for this phase: `npm run dev` opens browser; `npm run typecheck` clean; `npm ls` shows zero peer-dep warnings.

---

## 2. File / Module Layout

```
/Users/hongsamyung/project-soslab/
├── index.html                       # lang="ko", <title>SOSLAB LiDAR Simulator</title>,
│                                    #   <meta charset="utf-8">, viewport, preconnect (§7)
├── README.md                        # 1-page: how to run, what it shows, AC checklist
├── .gitignore                       # node_modules/, dist/, .DS_Store, .env*, *.local
├── package.json
├── package-lock.json                # Committed for reproducibility
├── tsconfig.json / tsconfig.app.json / tsconfig.node.json
├── vite.config.ts
├── public/
│   ├── models/
│   │   └── .gitkeep                 # Placeholder for future GLB scenes (Gap1 fix)
│   └── favicon.svg                  # Simple SOSLAB-inspired icon (or retain Vite default)
├── src/
│   ├── main.tsx                     # ReactDOM.createRoot; mounts <App/>; StrictMode ON (MINOR-3)
│   ├── App.tsx                      # <Canvas> + UI overlay + WebGL2 capability gate
│   ├── constants.ts                 # EYE_HEIGHT=1.2, MOVE_SPEED=3.0, MAX_POINTS_CAP=150_000,
│   │                                #   POINT_BASE_SIZE=0.08, PERF_SAMPLE_COUNT=120
│   ├── types.ts                     # LidarSpec, SceneDef, ViewerState, PointSamplerKind
│   ├── perfProbe.ts                 # window.__perfProbe instrumentation (MAJOR-4)
│   ├── scenes/
│   │   ├── index.ts                 # SCENES registry: { id, displayName, component, spawnPoint }[]
│   │   ├── Intersection.tsx         # Procedural urban intersection
│   │   ├── Parking.tsx              # Procedural parking lot
│   │   ├── Office.tsx               # Procedural office interior
│   │   └── Warehouse.tsx            # Procedural warehouse
│   ├── lidars/
│   │   ├── specs.json               # All 14 models, see §3
│   │   └── supported.ts             # MVP 4 ids + density-to-pointSize map
│   ├── simulation/
│   │   ├── probeCamera.ts           # Shared probe PerspectiveCamera factory + aspect formula (MAJOR-1)
│   │   ├── depthMaterial.ts         # Custom ShaderMaterial: linearizes depth → writes world-pos to RT
│   │   ├── DepthSampler.ts          # Perspective frustum depth → draws points from data texture
│   │   ├── CubemapSampler.ts        # 6 × 2D perspective RTs stitched via face-select shader (N2 fix)
│   │   ├── RingSampler.ts           # CPU raycaster + BVH for 2D GL-5
│   │   ├── PointCloudPoints.tsx     # <points> with dummy geometry + vertex shader from data texture
│   │   └── useLidarSimulation.ts    # Dispatch hook + fps accumulator + ext checks
│   ├── controls/
│   │   ├── WasdControls.tsx         # WASD translate + PointerLock (or raw mousemove in E2E mode)
│   │   └── useGroundClamp.ts        # Ground-plane Y clamp @ EYE_HEIGHT
│   ├── hooks/
│   │   ├── useLocalStorage.ts       # Persist last lidar+scene. Key prefix: 'soslab-sim:'
│   │   └── useKeys.ts              # Key-down map for WASD
│   └── ui/
│       ├── LidarSelector.tsx        # Top-left dropdown (14 models, 10 marked 준비중)
│       ├── SpecPanel.tsx            # Right side — FoV/range/resolution/fps
│       ├── SceneSelector.tsx        # Top-right dropdown (4 scenes)
│       ├── Crosshair.tsx            # Small center dot
│       ├── WebGLError.tsx           # Fallback UI when WebGL2 unavailable (Gap3)
│       └── overlay.css              # Absolute layout + font stack (MAJOR-6)
└── .omc/  (existing)
```

### Per-file purpose (executor-facing)

| File | Purpose | Key exports |
|------|---------|-------------|
| `src/constants.ts` | All tunables | `EYE_HEIGHT`, `MOVE_SPEED`, `MAX_POINTS_CAP=150_000`, `POINT_BASE_SIZE=0.08` |
| `src/types.ts` | Domain types | `LidarSpec`, `SceneDef`, `ViewerState`, `PointSamplerKind` |
| `src/perfProbe.ts` | Perf instrumentation | Exposes `window.__perfProbe = {p95FrameTimeMs, minFps, avgFps}` for automated testing |
| `src/simulation/probeCamera.ts` | Shared camera setup | `createProbeCamera(spec)` with correct aspect formula (MAJOR-1 fix) |
| `src/simulation/depthMaterial.ts` | GPU shader for depth to world-pos | ShaderMaterial that reads depth texture, reconstructs world-space XYZ, writes to RGBA RT |
| `src/simulation/DepthSampler.ts` | Orchestrator for perspective lidars | Manages RTs, runs depth render + world-pos pass, exposes data texture for PointCloudPoints |
| `src/simulation/CubemapSampler.ts` | 6x2D-RT pipeline for ML-U-190 (N2) | 6 perspective renders + face-stitching shader + positionRT output |
| `src/simulation/RingSampler.ts` | CPU 270 deg ring raycaster | Uses three-mesh-bvh for O(log n) intersection |
| `src/simulation/PointCloudPoints.tsx` | `<points>` component with dummy geometry (N1) | Vertex shader reads data texture, applies density-adaptive size |
| `src/simulation/useLidarSimulation.ts` | Main hook | Extension checks (C1), sampler dispatch, fps gating, readback scheduling |
| `src/controls/WasdControls.tsx` | WASD + PointerLock / E2E raw-mouse (N8) | default export component |
| `src/ui/WebGLError.tsx` | Error boundary for no WebGL2 | Full-page message in Korean |

---

## 3. Data Layer — `specs.json`

### 3.1 MVP-supported (4)
- `ML-A-60` — long range narrow FoV (automotive)
- `ML-U-190` — hemispherical ultra-wide
- `SL-U-Fine` — ultra-high resolution (0.05 deg — MVP uses Fine mode only; the 0.1 deg secondary mode is deferred)
- `GL-5` — 2D ring

### 3.2 Marked 준비중 in dropdown, data-only (10)
- `ML-X-80`, `ML-X-120`, `ML-XL`, `ML-XC`, `ML-XR`
- `SL-U-Range`
- `ML-A-160`
- `ML-U-140`
- `GL-320`, `GL-310`

### 3.3 `LidarSpec` TS type

```ts
export type LidarKind = '3d' | '2d'
export interface LidarSpec {
  id: string
  displayName: string
  series: 'ML-X'|'ML-XL'|'ML-XC'|'ML-XR'|'SL-U'|'ML-A'|'ML-U'|'GL'
  kind: LidarKind
  fovH_deg: number
  fovV_deg: number          // 0 for 2D
  rangeMax_m: number
  angResH_deg: number
  angResV_deg: number       // 0 for 2D
  fps: number
  fpsMax?: number
  distanceErr_mm: number
  positioning: string       // Korean
  supported: boolean
}
```

### 3.4 `specs.json` contents (exact 14 entries)

```json
[
  { "id":"ML-X-80",    "displayName":"ML-X (80)",   "series":"ML-X",  "kind":"3d", "fovH_deg":80,  "fovV_deg":23.3, "rangeMax_m":150, "angResH_deg":0.417, "angResV_deg":0.417, "fps":20, "distanceErr_mm":30, "positioning":"장거리·좁은 시야",      "supported":false },
  { "id":"ML-X-120",   "displayName":"ML-X (120)",  "series":"ML-X",  "kind":"3d", "fovH_deg":120, "fovV_deg":35,   "rangeMax_m":100, "angResH_deg":0.625, "angResV_deg":0.625, "fps":20, "distanceErr_mm":30, "positioning":"중거리·넓은 시야",     "supported":false },
  { "id":"ML-XL",      "displayName":"ML-XL",       "series":"ML-XL", "kind":"3d", "fovH_deg":120, "fovV_deg":35,   "rangeMax_m":40,  "angResH_deg":0.625, "angResV_deg":0.625, "fps":10, "fpsMax":20, "distanceErr_mm":30, "positioning":"근거리 정밀",     "supported":false },
  { "id":"ML-XC",      "displayName":"ML-XC",       "series":"ML-XC", "kind":"3d", "fovH_deg":120, "fovV_deg":35,   "rangeMax_m":30,  "angResH_deg":0.625, "angResV_deg":0.625, "fps":20, "distanceErr_mm":30, "positioning":"컴팩트 근중거리",     "supported":false },
  { "id":"ML-XR",      "displayName":"ML-XR",       "series":"ML-XR", "kind":"3d", "fovH_deg":120, "fovV_deg":90,   "rangeMax_m":150, "angResH_deg":0.469, "angResV_deg":0.469, "fps":20, "fpsMax":25, "distanceErr_mm":30, "positioning":"장거리·고화각", "supported":false },
  { "id":"SL-U-Fine",  "displayName":"SL-U (Fine)", "series":"SL-U",  "kind":"3d", "fovH_deg":120, "fovV_deg":30,   "rangeMax_m":200, "angResH_deg":0.05,  "angResV_deg":0.06,  "fps":10, "fpsMax":20, "distanceErr_mm":30, "positioning":"초고해상도 정밀 모드 (MVP: 0.05° Fine 단일 모드)", "supported":true  },
  { "id":"SL-U-Range", "displayName":"SL-U (Range)","series":"SL-U",  "kind":"3d", "fovH_deg":120, "fovV_deg":30,   "rangeMax_m":300, "angResH_deg":0.1,   "angResV_deg":0.11,  "fps":10, "fpsMax":20, "distanceErr_mm":30, "positioning":"초장거리 모드",   "supported":false },
  { "id":"ML-A-60",    "displayName":"ML-A (60)",   "series":"ML-A",  "kind":"3d", "fovH_deg":60,  "fovV_deg":17.5, "rangeMax_m":200, "angResH_deg":0.313, "angResV_deg":0.313, "fps":20, "distanceErr_mm":30, "positioning":"오토모티브 장거리",   "supported":true  },
  { "id":"ML-A-160",   "displayName":"ML-A (160)",  "series":"ML-A",  "kind":"3d", "fovH_deg":160, "fovV_deg":46.6, "rangeMax_m":40,  "angResH_deg":0.833, "angResV_deg":0.833, "fps":20, "distanceErr_mm":30, "positioning":"오토모티브 광각",    "supported":false },
  { "id":"ML-U-140",   "displayName":"ML-U (140)",  "series":"ML-U",  "kind":"3d", "fovH_deg":140, "fovV_deg":105,  "rangeMax_m":20,  "angResH_deg":0.55,  "angResV_deg":0.55,  "fps":15, "fpsMax":20, "distanceErr_mm":30, "positioning":"초광각 근거리",  "supported":false },
  { "id":"ML-U-190",   "displayName":"ML-U (190)",  "series":"ML-U",  "kind":"3d", "fovH_deg":190, "fovV_deg":142.5,"rangeMax_m":12,  "angResH_deg":0.74,  "angResV_deg":0.74,  "fps":15, "fpsMax":20, "distanceErr_mm":30, "positioning":"반구형 시야",     "supported":true  },
  { "id":"GL-320",     "displayName":"GL-320",      "series":"GL",    "kind":"2d", "fovH_deg":180, "fovV_deg":0,    "rangeMax_m":20,  "angResH_deg":0.18,  "angResV_deg":0,     "fps":40, "distanceErr_mm":30, "positioning":"장거리 영역 감지",   "supported":false },
  { "id":"GL-310",     "displayName":"GL-310",      "series":"GL",    "kind":"2d", "fovH_deg":180, "fovV_deg":0,    "rangeMax_m":10,  "angResH_deg":0.18,  "angResV_deg":0,     "fps":40, "distanceErr_mm":30, "positioning":"표준 영역 감지",    "supported":false },
  { "id":"GL-5",       "displayName":"GL-5",        "series":"GL",    "kind":"2d", "fovH_deg":270, "fovV_deg":0,    "rangeMax_m":9,   "angResH_deg":0.18,  "angResV_deg":0,     "fps":40, "distanceErr_mm":30, "positioning":"초광각·소형, 이동 로봇용", "supported":true }
]
```

Notes:
- `fovV_deg=0` and `angResV_deg=0` are sentinels for 2D mode — UI and simulation branch on `kind==='2d'`.
- SL-U-Fine `positioning` field explicitly notes "MVP: 0.05 deg Fine" (MINOR-6).

### 3.5 `supported.ts`

```ts
export const SUPPORTED_IDS = ['ML-A-60','ML-U-190','SL-U-Fine','GL-5'] as const
```

---

## 4. Scene Assets Strategy

### Recommendation: Option (a) — procedural geometry in Three.js

**Rationale:**
- Zero assets exist, zero time budget for asset sourcing/licensing/optimization.
- Spec says "가벼운 3D 모델"; procedural stays under the 100K-triangle budget trivially.
- Procedural gives full control over scale, material, and depth diversity for point-cloud differentiation.
- Single-placeholder (c) fails the AC "3-4 프리셋 장면 모두에서 동작" test.

**Tradeoffs vs (b) CC0 GLBs:**
| | Pro | Con |
|---|-----|-----|
| (a) Procedural | No pipeline; sync scene swap; deterministic perf; full scale control | Visually plain (untextured boxes) |
| (b) CC0 GLB | Prettier | Format audit, tri decimation, licensing, async loading, texture memory |

**Decision:** (a). Point cloud is the hero; scene is a stage.

### Scene geometry blueprints

Each scene MUST register with BVH on mount (for RingSampler — see §5.4).

| Scene | Footprint | Primary geometry | Target tris (assert < 20K) |
|-------|-----------|------------------|----|
| `Intersection.tsx` | 80 x 80 m | Ground plane, 4 road strips, 4 curbs, 8 light poles (cylinders), 12 car boxes, 2 traffic signals, 4 corner buildings | ~8K |
| `Parking.tsx` | 50 x 40 m | Ground, line markers, 30 parked cars (boxes), 4 walls, 2 light poles | ~6K |
| `Office.tsx` | 15 x 12 m | Floor, walls + ceiling, 8 desks, 8 chairs (box+cyl), 2 partitions | ~5K |
| `Warehouse.tsx` | 40 x 30 m | Floor, 4 walls, 6 shelf rows (box arrays), 4 pallets, 2 forklifts | ~10K |

Materials: `MeshStandardMaterial` with flat color (no textures) + `ambientLight(0.6)` + `directionalLight(0.8)`. Color palette per scene: Intersection=cool grey, Parking=asphalt grey, Office=warm beige, Warehouse=tan/orange.

Acceptance: Each scene renders at 60+ fps with no point cloud; triangle count logged to console in dev mode (MINOR-1).

---

## 5. Point-cloud Simulation Algorithm

### 5.1 Design decision tree

```
switch (lidar.kind) {
  case '2d':
    use RingSampler (CPU raycaster + BVH — 1500 rays/frame, simpler than GPU)
  case '3d':
    if (lidar.fovH_deg <= 120 && lidar.fovV_deg <= 90)
      use DepthSampler (single perspective frustum)
    else  // ML-U-190 (190 x 142.5)
      use CubemapSampler (6 x 2D perspective RTs, face-stitching shader)
}
```

### 5.2 `DepthSampler` — GPU-only pipeline (CRITICAL-1, CRITICAL-3, Gap5 fixes)

**Architecture:** No CPU reconstruction loop. Points are drawn directly from a GPU data texture via a custom vertex shader. The only CPU-GPU sync is a 1-pixel readback for valid-point count.

Per lidar tick (when fps accumulator fires — see §5.5):

```
function tick(renderer, scene, lidarPos, lidarRot, spec):

    # --- Step 1. Compute grid (capped at MAX_POINTS_CAP = 150,000) ---
    let gridW = min(ceil(spec.fovH_deg / spec.angResH_deg), MAX_GRID_DIM)
    let gridH = min(ceil(spec.fovV_deg / spec.angResV_deg), MAX_GRID_DIM)
    if gridW * gridH > MAX_POINTS_CAP:
        let scale = sqrt(MAX_POINTS_CAP / (gridW * gridH))
        gridW = floor(gridW * scale); gridH = floor(gridH * scale)

    # --- Step 2. Extension preflight (CRITICAL-1 fix) ---
    # Run ONCE at sampler init, not per tick:
    const gl = renderer.getContext()
    const floatExt = gl.getExtension('EXT_color_buffer_float')
    const halfFloatExt = gl.getExtension('EXT_color_buffer_half_float')
    if (!floatExt && !halfFloatExt):
        throw new Error('GPU does not support float color rendering; cannot run LiDAR sim')
    const rtType = floatExt ? FloatType : HalfFloatType   # Prefer 32F, fallback to 16F
    # NOTE (Critic v2 MINOR-N7): HalfFloat at 200m far-plane has ~125mm quantization steps.
    # Acceptable: spec non-goal #7 says this is a "체감 도구이지 캘리브레이션 도구가 아님".

    # Lazy-init WebGLRenderTarget for depth capture:
    depthRT = new WebGLRenderTarget(gridW, gridH, {
        depthTexture: new DepthTexture(gridW, gridH, UnsignedIntType),
        depthBuffer: true,
    })
    # Second RT for world-position output:
    positionRT = new WebGLRenderTarget(gridW, gridH, {
        type: rtType,
        format: RGBAFormat,
        minFilter: NearestFilter,
        magFilter: NearestFilter,
    })
    # Pre-flight assertion:
    renderer.setRenderTarget(positionRT)
    assert(gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE,
           'positionRT framebuffer incomplete — float RT unsupported on this GPU')
    renderer.setRenderTarget(null)

    # --- Step 3. Render scene depth from lidar POV ---
    probeCam.fov = spec.fovV_deg
    # MAJOR-1 fix: correct aspect ratio
    probeCam.aspect = Math.tan(degToRad(spec.fovH_deg / 2))
                    / Math.tan(degToRad(spec.fovV_deg / 2))
    probeCam.near = 0.1
    probeCam.far = spec.rangeMax_m
    probeCam.position.copy(lidarPos)
    probeCam.quaternion.copy(lidarRot)
    probeCam.updateProjectionMatrix()

    renderer.setRenderTarget(depthRT)
    renderer.render(scene, probeCam)

    # --- Step 4. GPU world-position reconstruction (CRITICAL-3 + Gap5 fix) ---
    # Full-screen quad shader reads depthRT.depthTexture, reconstructs world XYZ.
    # Runs entirely on GPU — zero CPU math for point positions.
    #
    # Vertex shader: passthrough fullscreen triangle
    # Fragment shader (depthMaterial.ts):
    #
    #   uniform sampler2D uDepthTex;
    #   uniform float uNear, uFar;
    #   uniform mat4 uInvProj;      // inverse of probeCam projection
    #   uniform mat4 uCamMatWorld;   // probeCam.matrixWorld
    #
    #   void main() {
    #     float rawDepth = texture2D(uDepthTex, vUv).r;    // 0..1 non-linear
    #
    #     // Correct perspective depth linearization (Gap5 fix):
    #     float z_eye = uNear * uFar / (uFar - rawDepth * (uFar - uNear));
    #
    #     // Reconstruct camera-space position:
    #     // Inverse projection for XY; explicit linearization for Z precision.
    #     vec2 ndc = vUv * 2.0 - 1.0;
    #     vec4 clipPos = vec4(ndc, rawDepth * 2.0 - 1.0, 1.0);
    #     vec4 viewPos = uInvProj * clipPos;
    #     viewPos /= viewPos.w;
    #     viewPos.z = -z_eye;  // eye-space Z is negative; use precise value
    #     vec3 worldPos = (uCamMatWorld * vec4(viewPos.xyz, 1.0)).xyz;
    #
    #     // Validity: .a = 0 if sky (depth near 1) or beyond range
    #     float valid = (rawDepth < 0.999 && z_eye < uFar - 0.1) ? 1.0 : 0.0;
    #     gl_FragColor = vec4(worldPos, valid);
    #   }

    renderer.setRenderTarget(positionRT)
    renderer.render(fullscreenQuad, orthoCam)
    renderer.setRenderTarget(null)

    # --- Step 5. positionRT is now the data texture for PointCloudPoints ---
    # PointCloudPoints vertex shader (see §5.6) reads positionRT.texture directly.
    # NO readPixels for position data. Zero CPU-GPU sync for point positions.

    # --- Step 6. Valid-count feedback (optional, for UI display) ---
    # Use setDrawRange(0, gridW * gridH) and let the vertex shader discard invalid
    # points by moving them to gl_Position = vec4(2,2,2,1) (off-screen clip).
    # This avoids any readback entirely. Point count for display purposes can be
    # estimated from grid dimensions or sampled via a 1-pixel reduction pass.

    return { texture: positionRT.texture, gridW, gridH }
```

**Readback timing clarification (MAJOR-7 fix):**
- The depth render + world-pos pass executes in the current display frame.
- `positionRT.texture` is available to `PointCloudPoints` vertex shader in the **same display frame** (GPU to GPU, no CPU roundtrip).
- **Net latency: 0 display frames for point positions.**

**Extension fallback chain (CRITICAL-1):**
1. Try `EXT_color_buffer_float` -> use `FloatType` (32-bit, full precision)
2. Else try `EXT_color_buffer_half_float` -> use `HalfFloatType` (16-bit: ~125mm quantization at 200m range — visually acceptable for a non-calibration tool)
3. Else show `<WebGLError>` component

### 5.3 `CubemapSampler` — for ML-U-190 (190 x 142.5) — N2 REVISION

**Architecture: 6 separate 2D perspective RTs, reusing the DepthSampler pipeline per face.**

This approach was chosen over `WebGLCubeRenderTarget` because depth cube textures have unreliable `textureCube` sampling behavior in WebGL2 (the texture may perform comparison mode returns instead of raw depth). Using 6 standard 2D RTs reuses the proven `depthMaterial.ts` path from DepthSampler with zero new GPU API surface.

```
# --- Setup (once, or on grid resize) ---
const FACE_DIRS = [
  { dir: [1,0,0], up: [0,1,0] },   // +X
  { dir: [-1,0,0], up: [0,1,0] },  // -X
  { dir: [0,1,0], up: [0,0,-1] },  // +Y
  { dir: [0,-1,0], up: [0,0,1] },  // -Y
  { dir: [0,0,1], up: [0,1,0] },   // +Z
  { dir: [0,0,-1], up: [0,1,0] },  // -Z
]
const FACE_RES = 256   // per face

# Create 6 depth RTs + 6 world-position RTs — identical to DepthSampler setup:
faceDepthRTs = Array(6).fill(null).map(() =>
  new WebGLRenderTarget(FACE_RES, FACE_RES, {
    depthTexture: new DepthTexture(FACE_RES, FACE_RES, UnsignedIntType),
    depthBuffer: true,
  })
)
facePosRTs = Array(6).fill(null).map(() =>
  new WebGLRenderTarget(FACE_RES, FACE_RES, {
    type: rtType,          // FloatType or HalfFloatType per extension
    format: RGBAFormat,
    minFilter: NearestFilter,
    magFilter: NearestFilter,
  })
)

# Final output RT (same shape as DepthSampler positionRT):
positionRT = new WebGLRenderTarget(gridW, gridH, {
    type: rtType, format: RGBAFormat,
    minFilter: NearestFilter, magFilter: NearestFilter,
})

# Probe camera for each face: 90 deg FoV, aspect = 1.0
faceCam = new PerspectiveCamera(90, 1.0, 0.1, spec.rangeMax_m)

# --- Per tick ---
# Phase 1: Render 6 face depths + world-position RTs
#   (identical to DepthSampler per-face — reuse depthMaterial.ts)
for (let f = 0; f < 6; f++):
    faceCam.position.copy(lidarPos)
    faceCam.lookAt(lidarPos.clone().add(new Vector3(...FACE_DIRS[f].dir)))
    faceCam.up.copy(new Vector3(...FACE_DIRS[f].up))
    faceCam.updateMatrixWorld(true)

    # Render depth:
    renderer.setRenderTarget(faceDepthRTs[f])
    renderer.render(scene, faceCam)

    # Reconstruct world-pos via same depthMaterial fullscreen pass:
    depthMaterial.uniforms.uDepthTex.value = faceDepthRTs[f].depthTexture
    depthMaterial.uniforms.uNear.value = 0.1
    depthMaterial.uniforms.uFar.value = spec.rangeMax_m
    depthMaterial.uniforms.uInvProj.value = faceCam.projectionMatrixInverse
    depthMaterial.uniforms.uCamMatWorld.value = faceCam.matrixWorld
    renderer.setRenderTarget(facePosRTs[f])
    renderer.render(fullscreenQuad, orthoCam)

renderer.setRenderTarget(null)

# Phase 2: Stitch 6 face posRTs into final positionRT via face-select shader
#
# The stitching shader (cubemapStitchMaterial):
#   uniform sampler2D uFace0, uFace1, uFace2, uFace3, uFace4, uFace5;
#   uniform float uFovH, uFovV;    // 190.0, 142.5 degrees
#   uniform int uGridW, uGridH;
#
#   void main() {
#     // Each output pixel (i,j) maps to a lidar ray direction:
#     int i = int(gl_FragCoord.x);
#     int j = int(gl_FragCoord.y);
#     float phi   = radians(-uFovH/2.0 + (float(i)+0.5) / float(uGridW) * uFovH);
#     float theta = radians(-uFovV/2.0 + (float(j)+0.5) / float(uGridH) * uFovV);
#
#     // Spherical to cartesian (lidar-local, forward = +Z):
#     vec3 dir = vec3(cos(theta)*sin(phi), sin(theta), cos(theta)*cos(phi));
#
#     // Determine which cube face this direction hits:
#     vec3 absDir = abs(dir);
#     int face; vec2 faceUV;
#     if (absDir.x >= absDir.y && absDir.x >= absDir.z) {
#       face = dir.x > 0.0 ? 0 : 1;  // +X or -X
#       faceUV = dir.x > 0.0
#         ? vec2(-dir.z/absDir.x, -dir.y/absDir.x) * 0.5 + 0.5
#         : vec2( dir.z/absDir.x, -dir.y/absDir.x) * 0.5 + 0.5;
#     } else if (absDir.y >= absDir.x && absDir.y >= absDir.z) {
#       face = dir.y > 0.0 ? 2 : 3;  // +Y or -Y
#       faceUV = dir.y > 0.0
#         ? vec2(dir.x/absDir.y, dir.z/absDir.y) * 0.5 + 0.5
#         : vec2(dir.x/absDir.y, -dir.z/absDir.y) * 0.5 + 0.5;
#     } else {
#       face = dir.z > 0.0 ? 4 : 5;  // +Z or -Z
#       faceUV = dir.z > 0.0
#         ? vec2(dir.x/absDir.z, -dir.y/absDir.z) * 0.5 + 0.5
#         : vec2(-dir.x/absDir.z, -dir.y/absDir.z) * 0.5 + 0.5;
#     }
#
#     // Sample the selected face (GLSL does not allow variable texture indexing;
#     // use if/else chain — 6 branches, acceptable for a fullscreen pass):
#     vec4 data;
#     if      (face == 0) data = texture2D(uFace0, faceUV);
#     else if (face == 1) data = texture2D(uFace1, faceUV);
#     else if (face == 2) data = texture2D(uFace2, faceUV);
#     else if (face == 3) data = texture2D(uFace3, faceUV);
#     else if (face == 4) data = texture2D(uFace4, faceUV);
#     else                data = texture2D(uFace5, faceUV);
#
#     gl_FragColor = data;  // (worldPos.xyz, valid)
#   }

renderer.setRenderTarget(positionRT)
renderer.render(stitchQuad, orthoCam)
renderer.setRenderTarget(null)

# positionRT.texture now feeds into PointCloudPoints (same as DepthSampler).
return { texture: positionRT.texture, gridW, gridH }
```

**Why 6 x 2D over cubemap (N2 decision documented):**
- **Reuse:** `depthMaterial.ts` is the exact same shader used by DepthSampler. No new GPU API surface; same extension checks, same FBO assertions.
- **Portability:** Standard 2D `WebGLRenderTarget` with depth texture — universally supported in WebGL2. No cube-depth-texture sampling quirks.
- **Debuggability:** Each face RT is independently inspectable via leva dev panel.
- **Cost:** 6 scene renders at 256x256 = 393K total texels + 1 stitching pass. At 20K-tri scenes: ~2ms total (6 x 0.3ms render + 0.2ms stitch). At 15 fps lidar: 30ms/s — well within budget.

**Face skip optimization (R5 mitigation):** Skip face 3 (-Y) to save 1 render if profiling shows pressure. ML-U-190 has 142.5 deg vertical FoV centered at horizon; the -Y face covers 45-90 deg below, where floor points are useful but not critical.

### 5.4 `RingSampler` — for GL-5 (2D) (BVH fix from critique)

CPU `THREE.Raycaster` with **three-mesh-bvh acceleration:**

```
# On scene load:
import { computeBoundsTree, disposeBoundsTree, acceleratedRaycast }
  from 'three-mesh-bvh'

// Monkey-patch three.js Mesh prototype (standard three-mesh-bvh pattern):
// eslint-disable-next-line no-extend-native -- required by three-mesh-bvh API
THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree
THREE.BufferGeometry.prototype.disposeBoundsTree = disposeBoundsTree
THREE.Mesh.prototype.raycast = acceleratedRaycast

// Build BVH for all meshes in scene:
scene.traverse(obj => {
  if (obj.isMesh) obj.geometry.computeBoundsTree()
})

# Per tick (40 fps):
for i in 0..1499:                       # 270 / 0.18 = 1500 rays
    angle = -135 + i * 0.18             # centered 0=forward, degrees
    dir = lidarRot * vec3(sin(rad(angle)), 0, cos(rad(angle)))
    raycaster.set(lidarPos, dir)
    hit = raycaster.intersectObjects(sceneMeshes, true)[0]
    if hit && hit.distance <= 9:
        positions[i*3..i*3+2] = hit.point
    else
        positions[i*3..i*3+2] = NaN

# Upload to BufferAttribute (1500 x 3 x 4 bytes = 18 KB — trivial)
pointsGeom.attributes.position.needsUpdate = true
pointsGeom.setDrawRange(0, validCount)
```

With BVH: 1500 rays x O(log(20K)) ~ 1500 x 14 steps x ~200ns = **~4.2 ms/tick**. At 40 Hz: 168 ms/s CPU — acceptable on M1 MBA.

**Cleanup:** Call `geometry.disposeBoundsTree()` on scene unmount to free memory.

### 5.5 FPS decoupling (render loop vs lidar tick)

```ts
// In useLidarSimulation hook:
const accum = useRef(0)
useFrame((state, delta) => {
  accum.current += delta
  const tickInterval = 1 / spec.fps
  if (accum.current >= tickInterval) {
    accum.current -= tickInterval
    // For DepthSampler/CubemapSampler: run GPU passes, update positionRT
    // For RingSampler: run CPU raycasts, update BufferAttribute
    sampler.tick(...)
  }
  // Between ticks: PointCloudPoints still renders the SAME positionRT texture
  // (stale data = desired "low fps feel" per spec AC)
})
```

### 5.6 Visual styling of points (CRITICAL-2 fix — density-adaptive point size)

**The problem:** With uniform 100K cap, SL-U-Fine's visual identity is flattened. This violates AC "해상도가 높을수록 점군 밀도 가시적으로 증가".

**The solution: two complementary strategies.**

**Strategy A — Density-adaptive point size (primary):**

#### Backing geometry (N1 fix)

`PointCloudPoints.tsx` MUST create a `BufferGeometry` pre-populated with `MAX_POINTS_CAP` (150,000) dummy vertex positions. This is necessary because three.js's `<points>` draw call uses the position attribute's count to determine how many vertices to process; without it, `gl_VertexID` iterates over zero vertices and nothing renders.

```tsx
// In PointCloudPoints.tsx:
const geometry = useMemo(() => {
  const geom = new BufferGeometry()
  // Dummy position attribute — vertex shader ignores these values entirely.
  // It reads real positions from uPositionTex via texelFetch(gl_VertexID).
  // This attribute exists ONLY to tell three.js how many vertices to draw.
  const dummy = new Float32Array(MAX_POINTS_CAP * 3)  // all zeros, 1.8 MB
  geom.setAttribute('position', new BufferAttribute(dummy, 3))
  return geom
}, [])

// When activeGridSize changes (lidar swap), update drawRange:
useEffect(() => {
  geometry.setDrawRange(0, gridW * gridH)
}, [geometry, gridW, gridH])
```

The vertex shader then uses `gl_VertexID` to index into the data texture, discarding vertices beyond the active grid or with invalid positions:

```glsl
// PointCloudPoints custom ShaderMaterial — vertex shader:
uniform sampler2D uPositionTex;    // positionRT.texture from sampler
uniform int uGridW;
uniform int uGridH;
uniform float uPointBaseSizePx;
uniform float uPointCount;         // gridW * gridH (active count)
uniform float uRefCount;           // 10_000 (ML-A-60 baseline)

void main() {
  // Discard vertices beyond the active point count
  if (gl_VertexID >= uGridW * uGridH) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);  // off-screen clip
    gl_PointSize = 0.0;
    return;
  }

  // Read world position from data texture
  int texX = gl_VertexID % uGridW;
  int texY = gl_VertexID / uGridW;
  vec4 data = texelFetch(uPositionTex, ivec2(texX, texY), 0);

  if (data.a < 0.5) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);  // off-screen: invalid point
    gl_PointSize = 0.0;
    return;
  }

  vec3 worldPos = data.xyz;

  // NOTE (Critic v2 MINOR-N1): PointCloudPoints MUST be placed at world origin
  // with identity transform. viewMatrix alone (not modelViewMatrix) is correct
  // because worldPos is already in world space.
  gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);

  // Density-adaptive sizing (CRITICAL-2 fix):
  // High-density (SL-U-Fine 150K) -> small points -> "fine mist" texture
  // Low-density  (ML-A-60 10.7K)  -> large points -> "coarse blob" texture
  float densityScale = sqrt(uRefCount / uPointCount);
  float dist = length(cameraPosition - worldPos);

  // Screen-space attenuation proportional to projection scale:
  float projScale = uPointBaseSizePx / dist;
  gl_PointSize = projScale * densityScale;
  gl_PointSize = clamp(gl_PointSize, 1.0, 16.0);
}
```

Effect on each lidar:
| Model | Points | densityScale | Effective point size vs ML-A-60 |
|-------|-------:|:------------:|:-------------------------------:|
| ML-A-60 | 10.7K | 1.0 (ref) | 1.0x (large blobs) |
| ML-U-190 | 49K | 0.47 | 0.47x (medium) |
| SL-U-Fine | 150K | 0.27 | 0.27x (fine mist) |
| GL-5 | 1.5K | 2.58 | 2.58x (fat ring dots) |

SL-U-Fine will render as a **visually distinct, dense, fine-grained mist**. ML-A-60 renders as large, sparse blobs. The contrast is unmistakable.

**Strategy B — Raised cap (enabled by GPU-only pipeline):**

`MAX_POINTS_CAP = 150,000`. SL-U-Fine at 150K: grid ~ 849x177, effective resolution ~ 0.141 deg H x 0.169 deg V. 3x denser than ML-U-190 (49K).

**Updated constants:**
```ts
export const MAX_POINTS_CAP = 150_000
export const POINT_BASE_SIZE = 0.08   // world meters (sizeAttenuation equivalent)
export const POINT_REF_COUNT = 10_000 // ML-A-60 baseline for density scaling
```

---

## 6. Controls & Camera

### 6.1 Behavior
- **Mouse:** `PointerLockControls` (drei) in normal mode. Click canvas to engage; Escape to release.
- **E2E test mode (MINOR-N8 fix):** When `import.meta.env.VITE_E2E === 'true'`, bypass `PointerLockControls` entirely. Instead, listen to raw `mousemove` events on the canvas for look-rotation, and accept WASD key events without requiring pointer lock. This allows Playwright to drive the camera programmatically. Implementation:
  ```tsx
  // In WasdControls.tsx:
  const isE2E = import.meta.env.VITE_E2E === 'true'

  // Conditionally render PointerLockControls or raw mouse handler:
  {isE2E ? <RawMouseLook /> : <PointerLockControls makeDefault />}

  // RawMouseLook: useEffect adds 'mousemove' listener on canvas,
  // applies movementX/Y to camera.rotation. No lock needed.
  ```
  Executor: add `VITE_E2E` to `.env.e2e` file; Task 12c Playwright command becomes `VITE_E2E=true npm run dev &` before running Playwright.
- **Keys:** `W/A/S/D` — forward/left/backward/right along camera horizontal forward.
- **Eye height:** constant 1.2 m. After every movement, clamp `camera.position.y = EYE_HEIGHT`.
- **Speed:** `MOVE_SPEED = 3.0 m/s` (walking pace). Diagonal movement normalized.
- **Collision:** NONE. User can walk through geometry. Ground clamp prevents going underground.
- **StrictMode:** ON (MINOR-3 decision). All useEffect hooks in samplers must clean up RTs via return function. Executor: do NOT disable StrictMode.

### 6.2 `WasdControls.tsx` sketch

```tsx
const forward = new Vector3(), right = new Vector3(), move = new Vector3()
useFrame((state, dt) => {
  const { camera } = state
  camera.getWorldDirection(forward); forward.y = 0; forward.normalize()
  right.crossVectors(forward, camera.up).normalize()
  move.set(0,0,0)
  if (keys.w) move.add(forward)
  if (keys.s) move.sub(forward)
  if (keys.d) move.add(right)
  if (keys.a) move.sub(right)
  if (move.lengthSq() > 0) move.normalize().multiplyScalar(MOVE_SPEED * dt)
  camera.position.add(move)
  camera.position.y = EYE_HEIGHT
})
```

### 6.3 Camera
- Viewer camera: `<PerspectiveCamera fov={75} near={0.01} far={500} makeDefault />`
- Initial position per scene (each scene exports `spawnPoint: [x, y, z]`).
- **Lidar position (Gap9 clarification):** The lidar is at the exact same position as the camera: `lidarPos = camera.position` (which is always at Y=1.2m from ground). There is ZERO additional vertical offset. Spec says "지면에서 일정 높이 오프셋, 예: 1.2m" — this means 1.2m from ground, which is eye height. Executor: do NOT add a separate lidar offset.
- The lidar probe camera is a separate `THREE.PerspectiveCamera` not attached to the scene tree; it copies position/rotation from the viewer camera each tick.

---

## 7. UI Layout

### Recommendation: **Inline styles + overlay.css** (no Tailwind)

### `index.html` template (MAJOR-2 scaffolding fix)

```html
<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>SOSLAB LiDAR Simulator</title>
  <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
</head>
<body>
  <div id="root"></div>
  <script type="module" src="/src/main.tsx"></script>
</body>
</html>
```

### `overlay.css` — Korean font stack (MAJOR-6 fix)

```css
/* MAJOR-6: explicit Korean-capable font stack */
body, select, option, button, input {
  font-family:
    -apple-system,
    BlinkMacSystemFont,
    "Apple SD Gothic Neo",    /* macOS Korean */
    "Malgun Gothic",          /* Windows Korean */
    "Noto Sans KR",           /* Linux / fallback */
    "Segoe UI",
    sans-serif;
  margin: 0;
  overflow: hidden;
}
```

### Layout spec

```
+------------------------------------------------------+
| [LidarSelector]                     [SceneSelector]  |    top bar, z-10
|                                                      |
|                                                      |
|                        +                             |    crosshair
|                                                      |
|                                            +-------+ |
|                                            | Spec  | |    right panel (fixed)
|                                            | Panel | |
|                                            +-------+ |
|                                                      |
|  Click to look around / WASD to move                 |    bottom-left hint
+------------------------------------------------------+
```

### `LidarSelector.tsx`
- `<select>` grouped by series via `<optgroup>`.
- `disabled` attr on unsupported models; append `(준비중)` to `displayName`.
- On change: update App state; sampler switches instantly (no reload).

### `SpecPanel.tsx`
- Right side, 280px wide, translucent dark `rgba(0,0,0,0.75)`.
- Fields: FoV, 감지 거리, 각 분해능, 프레임레이트, 포지셔닝.
- 2D lidars show FoV as `{fovH} deg (2D)`.

### `SceneSelector.tsx`
- `<select>` with 4 scenes.
- On change: dispose old scene BVH, mount new scene, rebuild BVH, reset camera to spawnPoint, clear point buffer.

### `WebGLError.tsx` (Gap3)
- Full-page centered message: "이 시뮬레이터는 WebGL 2.0이 필요합니다. 최신 Chrome, Safari, 또는 Firefox를 사용해 주세요."

### Korean text visual check (MAJOR-6 followup)
- Task 14 must verify: every Korean label renders without fallback boxes.

---

## 8. Performance Budget

### 8.1 Per-lidar point counts (theoretical vs capped)

| Model | Theoretical | Policy | Actual budget | Point size |
|-------|------------:|--------|:-------------:|:----------:|
| ML-A-60    | 192 x 56 = 10.7K | native | 10.7K | large (1.0x) |
| ML-U-190   | 257 x 192 = 49K  | native | 49K | medium (0.47x) |
| SL-U-Fine  | 2400 x 500 = 1.2M | CAP to 150K | 150K | fine (0.27x) |
| GL-5 (2D)  | 1500 x 1 = 1.5K  | native | 1.5K | fat (2.58x) |

### 8.2 SL-U-Fine capping strategy — revised (CRITICAL-2 fix)

**Chosen approach: grid coarsening to 150K + density-adaptive point size.**

```
MAX_POINTS_CAP = 150_000
effGridW = ceil(sqrt(150K * (fovH/fovV)))  ~ 849
effGridH = ceil(150K / 849)                ~ 177
effAngResH ~ 120 / 849 ~ 0.141 deg
effAngResV ~ 30 / 177  ~ 0.169 deg
```

**Why this satisfies AC:**
1. SL-U-Fine: 150K points in 120x30 deg vs ML-U-190: 49K in 190x142.5 deg -> ~12x higher angular density.
2. Point size 0.27x smaller -> fine-grained mist vs coarse blobs.
3. Contrast is unmistakable. AC satisfied.

**Leva dev slider:** Expose `MAX_POINTS_CAP` override (50K / 100K / 150K / 250K). Default: 150K.

### 8.3 Global budget ledger (30 fps target, 33.3 ms/frame)

| Cost line | Budget (ms/frame) | Notes |
|-----------|-------------------:|-------|
| Scene render (viewer camera) | 4 | 20K tris, simple materials |
| Lidar probe render | 4 (amort) | At 15fps lidar: 4ms x 15/60 = 1ms avg. Cubemap: 6x1ms = 6ms/tick, amort to 1.5ms |
| World-pos GPU pass | 1 (amort) | Fullscreen shader on 150K-texel RT |
| Cubemap stitch pass | 0.5 (amort) | Only for ML-U-190 ticks |
| Points draw (vertex shader) | 3 | 150K vertices, texture fetch + transform |
| BufferAttribute upload | 0 | No upload — reads texture directly |
| React / UI reconcile | 1 | Minimal DOM updates |
| **Total** | **~14** | |
| **Headroom** | **~19.3** | 58% headroom |

Escalation if budget blown:
1. Drop `MAX_POINTS_CAP` to 100K.
2. Skip cubemap -Y face.
3. Reduce cube face resolution from 256 to 192.

---

## 9. Ordered Task List

### Git & branch strategy (MINOR-5)
- `git init` in Task 1.
- Commit after each batch completes.
- All work on `main` branch (single developer, no PR workflow for MVP).

### Batch 1 — Scaffolding (serial)

| # | Task | Desc | Complexity | Deps |
|---|------|------|------------|------|
| 1 | **Project init** | Run Vite scaffold with `--force`, install deps per §1.1, verify `npm ls` clean, commit baseline. | S | -- |
| 1.5 | **Scaffolding polish** (MAJOR-2) | Edit `index.html` (`lang="ko"`, title, meta, favicon link). Create `README.md`. Verify `.gitignore`. Add `"lint"` script. Add `engines` field. Create `public/models/.gitkeep`. Create `.env.e2e` with `VITE_E2E=true` (for Task 12c). | S | 1 |
| 2 | **Constants + types** | Create `src/constants.ts` (EYE_HEIGHT, MOVE_SPEED, MAX_POINTS_CAP=150K, POINT_BASE_SIZE, POINT_REF_COUNT, PERF_SAMPLE_COUNT) + `src/types.ts` | S | 1 |
| 3 | **Specs data** | Write `src/lidars/specs.json` (14 entries per §3.4) + `supported.ts` | S | 2 |

**Commit: `"batch-1: project scaffold + data layer"`**

### Batch 2a — Scenes (parallel)

| # | Task | Desc | Complexity | Deps |
|---|------|------|------------|------|
| 4a | **Procedural Intersection** | Component, ground+poles+cars+buildings, export `spawnPoint`, dev triangle-count log | M | 2 |
| 4b | **Procedural Parking** | Component, parked cars grid, spawnPoint | M | 2 |
| 4c | **Procedural Office** | Component, walls+desks+chairs, spawnPoint | M | 2 |
| 4d | **Procedural Warehouse** | Component, shelves+pallets, spawnPoint | M | 2 |

### Batch 2b — Scene registry + UI (serial after 2a, parallel within)

| # | Task | Desc | Complexity | Deps |
|---|------|------|------------|------|
| 4e | **scenes/index.ts** | Export `SCENES[]` with id, displayName, component, spawnPoint | S | 4a-4d |
| 5a | **LidarSelector UI** | Dropdown with optgroups + `(준비중)` + disabled | S | 3 |
| 5b | **SpecPanel UI** | Right-side panel showing active spec fields | S | 3 |
| 5c | **SceneSelector UI** | Top-right dropdown, onChange dispatches scene swap | S | 4e |
| 5d | **overlay.css + Crosshair + WebGLError** | Layout CSS with Korean font stack (MAJOR-6), crosshair dot, WebGL2 error page | S | -- |

**Commit: `"batch-2: procedural scenes + UI shell"`**

### Batch 3a — Shared utilities + Controls (parallel)

| # | Task | Desc | Complexity | Deps |
|---|------|------|------------|------|
| 6 | **useKeys + WasdControls** | Keydown map + movement + PointerLockControls + ground clamp. Include `VITE_E2E` bypass: when true, use `RawMouseLook` component instead of PointerLockControls (MINOR-N8). | M | 2 |
| 7-pre | **probeCamera.ts + depthMaterial.ts** (shared) | `createProbeCamera(spec)` with correct aspect formula (MAJOR-1). `depthMaterial` ShaderMaterial with correct depth linearization formula (Gap5). Extension preflight check function (CRITICAL-1). | M | 2 |
| 7d | **PointCloudPoints.tsx** | Create dummy `BufferGeometry` with `Float32Array(MAX_POINTS_CAP * 3)` position attribute (N1 fix). Custom vertex shader reads `uPositionTex` via `texelFetch(gl_VertexID)`, applies density-adaptive size (§5.6), clips invalid points off-screen. Component must be at world origin with identity transform. | M | 2 |
| 7-perf | **perfProbe.ts** | `useFrame` hook sampling `clock.getDelta()` into rolling 120-sample buffer, exposes `window.__perfProbe = {p95FrameTimeMs, minFps, avgFps}` (MAJOR-4) | S | 2 |

### Batch 3b — Samplers (parallel, depends on 7-pre)

| # | Task | Desc | Complexity | Deps |
|---|------|------|------------|------|
| 7a | **DepthSampler** | Perspective RT, depth render, world-pos GPU pass, expose positionRT.texture. Extension check, FBO assertion, correct aspect via probeCamera.ts. | L | 7-pre |
| 7b | **CubemapSampler** | 6 separate 2D perspective RTs (reusing depthMaterial.ts per face) + face-stitching shader pass to positionRT. NearestFilter on all RTs. Same output API as DepthSampler. (N2 fix — see §5.3) | L | 7-pre |
| 7c | **RingSampler** | CPU raycaster + three-mesh-bvh init/cleanup. BVH build on scene mount, dispose on unmount. `eslint-disable no-extend-native` for monkey-patch line. | M | 2 |
| 8 | **useLidarSimulation** | Dispatch to 7a/7b/7c by spec kind+FoV. FPS accumulator (§5.5). Extension checks at init. Handle lidar swap (dispose old sampler RTs, create new). Handle scene swap (re-init RTs, rebuild BVH). | M | 7a-7c, 7d |

**Commit: `"batch-3: simulation core + controls"`**

### Batch 4 — Integration + Verification (serial)

| # | Task | Desc | Complexity | Deps |
|---|------|------|------------|------|
| 9 | **App.tsx wiring** | `<Canvas>` with `gl={{antialias:false}}`. State for selected lidar/scene. Mount active scene + WasdControls + PointCloudPoints + UI overlay. WebGL2 gate. `webglcontextlost` handler (Gap2). | M | All batch 2+3 |
| 10 | **leva dev panel** | Point-count cap slider, triangle-count display (MINOR-1), fps metric, lidar tick rate, BVH status, face-RT debug for CubemapSampler | S | 9 |
| 11a | **useLocalStorage** | Persist last-selected lidar + scene. Key prefix: `soslab-sim:` | S | 9 |
| 11b | **Production build + bundle audit** (CRITICAL-4) | Run `npm run build`. Assert total gzipped bundle < 1.5 MB. Assert no chunk > 800 KB. Log output sizes. Fix any TS / lint errors. | M | 9 |
| 12a | **Sampler smoke test** (CRITICAL-1 followup) | In dev mode: on init, render 1 probe frame, verify positionRT contains non-zero values. Log "probe RT preflight: OK" or throw. | S | 9 |
| 12b | **Production load-time test** (CRITICAL-4) | `npm run build && npm run preview`. Use Playwright: navigate, measure DOMContentLoaded + first Canvas frame. Assert < 5s on simulated broadband throttle. | M | 11b |
| 12c | **Perf automation** (MAJOR-4 + MINOR-N8) | Playwright script: launch with `VITE_E2E=true npm run dev`, load page, `page.mouse.move()` for look + dispatch keydown('w') for 30s (no PointerLock needed in E2E mode), cycle through all 4 lidars x 4 scenes, read `window.__perfProbe` after each combo, assert p95 < 25ms. Document: "CI GPU != MBA; threshold set stricter as proxy." | M | 7-perf, 12b |
| 13 | **Edge cases** | PointerLock unsupported -> show hint. Lidar swap mid-tick -> abort, dispose, re-init. Scene swap -> dispose BVH, clear positionRT, rebuild. WebGL context loss -> recovery message (Gap2). Reload-free swap test (Gap10). | M | 9 |
| 14 | **Final AC walkthrough** | For each of 12 spec ACs: execute, verify pass/fail, document. Run `npm run lint`. Run `npm run typecheck`. Verify Korean labels render without fallback boxes. Verify all 4x4 combos. | M | All |

**Commit: `"batch-4: integration, perf verification, AC signoff"`**

### Summary by batch

| Batch | Tasks | Est. wall clock | Notes |
|-------|-------|-----------------|-------|
| 1 | 4 (serial) | ~1.5 hours | |
| 2a | 4 (parallel) | ~3 hours | Scene geometry |
| 2b | 5 (mostly parallel) | ~1.5 hours | After 4e gates |
| 3a | 4 (parallel) | ~2 hours | Shared utils + controls |
| 3b | 4 (parallel after 7-pre) | ~5-6 hours | DepthSampler + CubemapSampler are L tasks |
| 4 | 10 (serial) | ~4-5 hours | Verification tasks added |
| **Total** | **31 tasks** | **~17-20 hours** | |

---

## 10. Risks and Mitigations

| # | Risk | Likelihood | Impact | Mitigation |
|---|------|:----------:|:------:|------------|
| R1 | **`EXT_color_buffer_float` missing** on Intel MBA 2020 iGPU | Medium | High | Extension check chain: Float32 -> HalfFloat -> error UI (§5.2 step 2). Pre-flight FBO assert. Smoke test Task 12a. |
| R2 | **GPU world-pos shader bugs** (depth formula, matrix inversion) | High (first impl) | High | Correct formula `z = n*f/(f-d*(f-n))`. Test against known geometry. |
| R3 | **SL-U-Fine 150K points** not visually distinct | Low (post-fix) | Medium | Density-adaptive point size ensures contrast. Leva slider for comparison. |
| R4 | **CubemapSampler 6-face cost** | Medium | High | 6x 256x256 RTs + 1 stitch pass. Skip -Y face if needed. Sub-sample to 30K fallback. |
| R5 | **Korean text mojibake** | Low | Medium | Font stack in overlay.css. `lang="ko"` on html. Visual check Task 14. |
| R6 | **Scene geometry too plain** | Medium | Low | Color palette per scene, lighting. Point cloud is hero. GLB for Phase 2. |
| R7 | **StrictMode double-mount leaks RTs** | Medium | Medium | All `useEffect` hooks must return cleanup: `rt.dispose()`. |
| R8 | **RingSampler without BVH** | Eliminated | -- | `three-mesh-bvh` is required dep. |
| R9 | **Bundle > 1.5 MB gzipped** | Low | Medium | `manualChunks` splits three/r3f. Task 11b measures. |
| R10 | **WebGL context loss** | Low | Medium | `webglcontextlost` event -> Korean recovery message. |

---

## 11. Spec AC Coverage Matrix

| # | AC | Verifying Task(s) | Status |
|---|---|---|:---:|
| AC1 | Chrome/Safari 5s load | Task 12b (Playwright cold-load) | OK |
| AC2 | WASD + mouse all scenes | Task 6, Task 14 | OK |
| AC3 | Dropdown swap no reload | Task 8 (swap logic), Task 13 (edge case), Task 14 | OK |
| AC4 | Spec panel always visible | Task 5b, Task 14 | OK |
| AC5 | Point cloud reflects FoV | Task 7a/7b (correct aspect), Task 14 | OK |
| AC6 | Point cloud reflects range | Task 7a/7b (correct depth formula), Task 14 | OK |
| AC7 | Point cloud reflects resolution | Task 7d (density-adaptive size), Task 14 | OK |
| AC8 | Point cloud reflects framerate | Task 8 (fps accumulator), Task 14 | OK |
| AC9 | MBA 30+ fps all combos | Task 12c (perf probe), Task 14 | OK |
| AC10 | Lidar pos = camera (1.2m) | Task 6 (ground clamp), §6.3 | OK |
| AC11 | specs.json single source | Task 3 | OK |
| AC12 | 10x (준비중) display | Task 5a | OK |

**All 12 ACs have concrete, verifiable task mappings. Zero gaps.**

---

## Executor Handoff Notes

- **Follow tasks in batch order.** Within a batch, parallelize freely. Across batches, strict sequence.
- **Commit after each batch** with the specified message.
- **Do NOT disable StrictMode** (MINOR-3 decision). Make all useEffect hooks idempotent with cleanup.
- **Do NOT relax `noUncheckedIndexedAccess`** (MINOR-8). Use `!` only after verified bounds.
- **Do NOT add textures, physics, or multi-lidar concurrency** — explicit non-goals.
- **Do NOT relax the 4 MVP lidars** — 10 others must remain `(준비중)`.
- **Hold the line on the depth formula:** `z = near * far / (far - rawDepth * (far - near))`. The linear formula is WRONG for perspective depth buffers. (Gap5)
- **Hold the line on probe camera aspect:** `tan(fovH/2) / tan(fovV/2)`, NOT `fovH / fovV`. (MAJOR-1)
- **Extension preflight is non-negotiable.** Float -> HalfFloat -> error. No RGBA8 fallback. (CRITICAL-1)
- **PointCloudPoints MUST have dummy geometry** with `MAX_POINTS_CAP` vertices. Without it, `gl_VertexID` iterates zero vertices and nothing renders. (N1)
- **CubemapSampler uses 6 separate 2D RTs**, NOT `WebGLCubeRenderTarget`. Reuses the proven DepthSampler/depthMaterial pipeline per face. (N2)
- **E2E mode:** `VITE_E2E=true` bypasses PointerLock. Use this for all Playwright tests. (MINOR-N8)
- **`three-mesh-bvh` is a required dep**, not optional. RingSampler is unusable without BVH.
- When stuck on any L task > 3 hours, escalate with specific file:line context.

---

## Appendix: CPU Raycaster Fallback Strategy

If the GPU depth pipeline proves unreliable on Safari or Intel Macs despite all mitigations:

**Fallback plan:** Replace DepthSampler + CubemapSampler with a unified CPU raycaster using `three-mesh-bvh`:
- ML-A-60 at 10.7K rays/tick x 20 fps = 214K raycasts/s
- ML-U-190 at 49K rays/tick x 15 fps = 735K raycasts/s
- SL-U-Fine at 50K rays/tick (further capped) x 10 fps = 500K raycasts/s

With BVH: ~200ns/ray x 1.45M rays/s = **~290 ms/s CPU time**. Marginal on M1, risky on Intel.

**When to trigger:** If >5% of test environments fail the Task 12a probe-RT preflight.
**Cost:** ~4 hours rework; PointCloudPoints reverts to BufferAttribute upload instead of texture read.

This is a documented escape hatch, not the plan. The GPU pipeline is the primary path.

**End of plan (Rev 3).**
