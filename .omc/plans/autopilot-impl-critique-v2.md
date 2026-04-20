# Critic Verdict v2 — Autopilot Implementation Plan Rev 2

**Plan reviewed:** `.omc/plans/autopilot-impl.md` (Rev 2, autopilot-impl-lidar-sim-2026-04-20-r2)
**Previous critique:** `.omc/plans/autopilot-impl-critique.md`
**Reviewed:** 2026-04-20
**Mode:** THOROUGH (no escalation to ADVERSARIAL — see justification)

---

## VERDICT: ACCEPT-WITH-RESERVATIONS

## Overall Assessment

Rev 2 is a substantial and honest rework. All 4 CRITICAL findings are resolved — the GPU-only pipeline (CRITICAL-3 fix) is architecturally superior to Rev 1 and unlocks the rest. All 7 MAJOR findings are addressed with concrete, verifiable changes. The AC coverage matrix (§11) maps all 12 spec ACs to tasks. The plan is now executable. Two new MAJOR issues were introduced by the revisions, and several minor concerns remain. None block execution, but both MAJORs should be addressed early in Batch 3 to avoid mid-implementation rework.

---

## Pre-commitment Predictions vs Reality

| Prediction | Result |
|------------|--------|
| `gl_VertexID` requires pre-allocated geometry with enough vertices | **CONFIRMED** — plan does not specify the dummy geometry. New MAJOR-N1. |
| Depth linearization shader has sign/convention bug | **NOT CONFIRMED** — the shader mixes NDC and eye-space correctly. Formula is sound. |
| `textureCube` with NEAREST on depth cubemap may have WebGL2 quirks | **PARTIALLY** — see MAJOR-N2 (cubemap depth texture is not a standard WebGL2 feature). |
| Playwright "Fast 3G" tests network, not GPU | **CONFIRMED** — but plan already notes this (Task 12b vs 12c). 12b tests load time (network-bound), 12c tests frame time (GPU-bound). Correctly separated. No issue. |
| `three-mesh-bvh` monkey-patching may conflict with r3f reconciler | **NOT CONFIRMED** — monkey-patching is the documented usage pattern; r3f does not override `Mesh.prototype.raycast`. |

---

## CRITICAL Fix Verification

### CRITICAL-1 (EXT_color_buffer_float): RESOLVED

§5.2 step 2 now contains:
- Explicit `gl.getExtension('EXT_color_buffer_float')` with HalfFloatType fallback chain
- Pre-flight `gl.checkFramebufferStatus()` assertion
- Three-tier fallback: Float32 → HalfFloat16 → `<WebGLError>` UI
- Task 12a adds a probe-RT smoke test

The 16-bit HalfFloat path (11-bit mantissa) covers 200m range at ~0.1m precision — well within the 30mm error budget on paper. At 200m far-plane, HalfFloat discretization is ~0.02m (half-float can represent 200.0 exactly; nearby values step by 2^(ceil(log2(200))-10) = 2^(8-10) = 0.25 for values 128-256... actually this is tighter than I initially calculated: half-float has 1 sign + 5 exponent + 10 mantissa bits; for z=200, the exponent is 7 (128-256 range), step = 2^(7-10) = 0.125m). 0.125m quantization steps at max range is 125mm — significantly above the 30mm error budget.

**This creates a new concern, but NOT critical:** The 30mm `distanceErr_mm` is documented as a *reference* value from the hardware spec; the simulator is explicitly NOT a calibration tool (spec non-goal #7: "정량적 검증... 이건 체감 도구이지 캘리브레이션 도구가 아님"). 125mm quantization at extreme range (200m) is visually indistinguishable from 30mm in a point cloud viewed from 1.2m eye height. **Accepted.** But the plan should note this precision degradation in the HalfFloat path for transparency.

**Status: RESOLVED.** Minor note below.

### CRITICAL-2 (SL-U-Fine density): RESOLVED

Two-pronged fix:
1. Cap raised to 150K (enabled by GPU-only pipeline)
2. Density-adaptive point size: `densityScale = sqrt(refCount / pointCount)`

The math is verified:
- SL-U-Fine: 150K points, size 0.27x → fine mist
- ML-A-60: 10.7K points, size 1.0x → coarse blobs
- ML-U-190: 49K points, size 0.47x → medium

The per-solid-angle density argument in §8.2 is now sound: SL-U-Fine at 150K in 120°×30° vs ML-U-190 at 49K in 190°×142.5° gives ~12× higher angular density. Combined with 0.27× smaller points, the visual identity is preserved: SL-U-Fine will look unmistakably denser and finer. AC "해상도가 높을수록 점군 밀도 가시적으로 증가" is satisfied.

**Status: RESOLVED.**

### CRITICAL-3 (CPU reconstruction loop): RESOLVED — architecturally improved

The GPU-only pipeline is the biggest win in Rev 2. No `readPixels` for position data at all. The vertex shader reads `positionRT.texture` via `texelFetch`. This eliminates:
- The 40ms CPU loop
- The CPU-GPU sync stall
- The one-frame delay (MAJOR-7 also resolved as a side effect)

The budget ledger in §8.3 is now credible: 13.5 ms total with 59% headroom. The probe render + world-pos pass costs are amortized correctly (lidar ticks at 10-20 fps but display runs at 60 fps).

**Status: RESOLVED.**

### CRITICAL-4 (Production build verification): RESOLVED

Rev 2 adds:
- Task 11b: `npm run build` + bundle size assertion (<1.5 MB gz)
- Task 12b: Playwright cold-load test against `vite preview` with throttling
- Task 12c: Playwright perf probe for frame time across all 16 combos

The separation of load-time (12b, network-relevant) from frame-time (12c, GPU-relevant) is correct. The p95 < 25ms threshold for CI as a proxy for MBA 30fps is a reasonable engineering choice — stricter than needed to build headroom.

**Status: RESOLVED.**

---

## Previous MAJOR Fix Verification

| # | Finding | Status | Notes |
|---|---------|:------:|-------|
| M1 | Probe camera aspect wrong | RESOLVED | §5.2 step 3 now uses `tan(fovH/2)/tan(fovV/2)`. Correct. |
| M2 | Missing scaffolding | RESOLVED | Task 1.5 adds lang="ko", README, .gitignore, lint, engines, favicon. §7 shows concrete `index.html` template. |
| M3 | @types/three conflict | RESOLVED | Removed from devDeps. `npm ls` verification added to Task 1. |
| M4 | No executable perf test | RESOLVED | Task 7-perf (perfProbe.ts) + Task 12c (Playwright + window.__perfProbe). |
| M5 | CubemapSampler filtering | RESOLVED | NearestFilter explicit. Shader-based lat/lon sampling with validity mask. |
| M6 | Korean font stack not set | RESOLVED | overlay.css now has explicit stack. Task 14 includes Korean label visual check. |
| M7 | One-frame delay ambiguity | RESOLVED (side effect) | GPU-only pipeline means zero frame delay for positions. Only the optional 1-pixel valid-count readback is deferred. |

**All 7 previous MAJORs are resolved.**

---

## New Findings Introduced by Rev 2

### MAJOR-N1: PointCloudPoints vertex shader uses `gl_VertexID` but plan never specifies the backing geometry

- **Location:** §5.6 vertex shader — `texelFetch(uPositionTex, ivec2(gl_VertexID % gridW, gl_VertexID / gridW), 0)`
- **Evidence:** `gl_VertexID` in a `<points>` draw call requires a `BufferGeometry` with at least `MAX_POINTS_CAP` (150,000) vertices. The plan describes `PointCloudPoints.tsx` as a `<points>` wrapper but never specifies creating a dummy `BufferGeometry` with a position attribute of size 150K. In three.js, `<points>` without a position attribute has `drawRange.count = 0` and draws nothing. R3F's `<points>` component requires a `<bufferGeometry>` child with at least a position attribute.
- **Confidence:** HIGH
- **Why this matters:** Executor will attempt to render `<points>` with a data texture but no backing geometry and see zero points. This is a 30-minute fix once understood, but confusing if not documented.
- **Fix:** Add to §5.6 or PointCloudPoints.tsx description: "Create a `BufferGeometry` with a dummy `Float32Array(MAX_POINTS_CAP * 3)` position attribute (all zeros). Set `drawRange(0, gridW * gridH)`. The vertex shader ignores this attribute and reads positions from `uPositionTex` instead. The dummy attribute exists only to tell three.js how many vertices to draw."

### MAJOR-N2: CubemapSampler assumes `textureCube` can sample a depth cubemap — WebGL2 depth cube textures have restrictions

- **Location:** §5.3 — `cubeRT` with `depthTexture` + `textureCube(uCubeDepth, dir).r`
- **Evidence:** The plan renders depth to a `WebGLCubeRenderTarget` and then samples the depth via `textureCube` in a shader. However, `WebGLCubeRenderTarget` in three.js stores depth in `cubeRT.depthTexture`, which is a `DepthTexture`. In WebGL2, depth textures attached to cube maps are supported, BUT `textureCube()` on a depth cube texture performs a depth comparison by default (returns 0 or 1) unless the texture's `compareMode` is set to `NONE`. Three.js sets `texture.compareFunction = null` by default, which maps to `NONE` — so this *should* work. BUT: the plan renders to `cubeRT` (which captures color+depth), then tries to read the depth via the cubemap's depth attachment. The `cubeRT.texture` is the COLOR texture, not the depth. Accessing `cubeRT.depthTexture` as a cube sampler requires binding it separately — three.js's `WebGLCubeRenderTarget` does not expose depth as a cube-sampleable texture by default.
- **Confidence:** MEDIUM — the exact three.js API behavior here depends on the r168 implementation.
- **Why this matters:** If the cubemap depth texture is not sampleable as a cube texture, the CubemapSampler produces zero points for ML-U-190 — one of the 4 MVP lidars.
- **Fix (two options):**
  1. **Recommended:** Instead of sampling depth from the cube, render 6 faces to 6 separate 2D `WebGLRenderTarget`s (each 256×256), reconstruct world-pos per face via the same `depthMaterial.ts` used by `DepthSampler`, then stitch the 6 positionRTs into a single lat/lon output RT via a second shader pass. This reuses the proven DepthSampler path and avoids cube-depth-texture issues entirely.
  2. **Alternative:** Render scene with a custom `MeshDepthMaterial` override to write linear depth to the COLOR channels of the cube RT (not the depth buffer). Then `textureCube(cubeColorRT, dir).r` works because it is sampling a regular RGBA cubemap, not a depth cubemap. Three.js supports `overrideMaterial` on the scene for this purpose.
  
  Either approach works. Option 1 is safer (reuses proven code path). Option 2 is simpler (single cubemap pass). Plan should pick one and specify it.

---

## Minor Findings (new or residual)

- **MINOR-N1:** §5.6 vertex shader uses `projectionMatrix * viewMatrix * vec4(worldPos, 1.0)` — in three.js's ShaderMaterial, the built-in `modelViewMatrix` is for the points object itself. Since PointCloudPoints is at world origin, `viewMatrix * vec4(worldPos, 1.0)` is correct IF the points object has identity transform. Plan should note: "PointCloudPoints must be placed at world origin with no transform."
- **MINOR-N2:** §5.6 `gl_PointSize = ... * (300.0 / dist)` — the constant 300.0 is unexplained. This is a screen-space attenuation factor. Should be `(screenHeight / (2.0 * tan(fov/2))) / dist` for physically correct size attenuation relative to the viewer camera. Using a magic number will produce different-sized points at different browser window sizes. Not blocking (clamped 1-16px), but a visual inconsistency across window sizes.
- **MINOR-N3:** §5.2 step 4 shader mixes two reconstruction approaches: it computes `z_eye` via the correct `near*far/(far - d*(far-near))` formula, but then reconstructs `viewPos` via `uInvProj * clipPos` which already accounts for the non-linear depth. The shader then overrides `viewPos.z = -z_eye`. This double-reconstruction is correct (the inverse-projection gives correct XY but potentially imprecise Z; the explicit formula gives precise Z), but it is confusing. Add a comment: "// Inverse projection for XY; explicit linearization for Z precision."
- **MINOR-N4:** `three-mesh-bvh@0.7.8` — the monkey-patching approach (`THREE.BufferGeometry.prototype.computeBoundsTree = ...`) is standard but may trigger ESLint `no-extend-native` or similar warnings depending on config. Executor should add an eslint-disable comment for that block.
- **MINOR-N5:** §1.1 command `npm ls ... 2>&1 | grep -i "WARN\|ERR" || echo "peer deps OK"` — the `\|` inside double-quoted grep on some shells may need single quotes. Use `grep -iE "WARN|ERR"` for portability.
- **MINOR-N6:** Residual from Rev 1 — no snapshot/screenshot regression baseline. Acknowledged as a nice-to-have; not blocking.
- **MINOR-N7:** HalfFloatType depth precision at 200m range is ~125mm (see CRITICAL-1 verification above). Not a visual issue per spec non-goal, but the plan should document this as a known limitation of the HalfFloat fallback path in §5.2 or the Risks table.
- **MINOR-N8:** Task 12c Playwright script "programmatically dispatch keydown('w')" — PointerLock is required for WASD to take effect. Playwright cannot engage PointerLock by default (requires user gesture). Plan should note: either (a) add a URL query param `?autoWalk=1` that bypasses PointerLock for automated testing, or (b) use Playwright's `page.mouse.click()` first to trigger pointer lock, then dispatch keys.

---

## Answering the 5 Specific Review Questions

### Q1: Are the CRITICAL blockers genuinely resolved, or does the GPU data-texture approach introduce new issues?

**Genuinely resolved.** The GPU-only pipeline is sound in principle. Two new issues were introduced (MAJOR-N1: missing backing geometry for gl_VertexID, MAJOR-N2: cubemap depth texture sampleability), but both are implementable fixes, not architectural flaws. The extension fallback chain (CRITICAL-1), density-adaptive sizing (CRITICAL-2), elimination of CPU loop (CRITICAL-3), and Playwright verification (CRITICAL-4) are all correctly addressed.

The depth linearization formula (Gap5) is now correct: `z = near * far / (far - rawDepth * (far - near))`. The shader's approach of using inverse-projection for XY and explicit linearization for Z is a valid and precision-conscious technique.

### Q2: Is 150K cap + density-adaptive point size actually distinguishable on screen?

**Yes.** The question frames it as "150K / (1920*1080) = 7% coverage" — but this is the wrong metric. Point cloud coverage depends on distance and point size, not pixel ratio. At a typical viewing distance (5-10m from objects), SL-U-Fine's 150K points at 0.27× size will form a visibly dense surface with minimal gaps. ML-A-60's 10.7K points at 1.0× size will form sparse, clearly separated blobs. The contrast is geometric: SL-U-Fine has 14× more points with 0.27× smaller points → the inter-point gap (proportional to `1/sqrt(density)`) is ~3.7× smaller. This produces the "fine mist vs coarse blob" effect described in §5.6. **The AC is satisfied.**

One nuance: at long range (>50m), all point clouds look sparse because point size attenuates with distance. But this is physically correct (a lidar at 50m range also produces visually sparser coverage). No issue.

### Q3: Does the Playwright perf harness work without MBA hardware?

**Yes, with the documented caveat.** Task 12c explicitly states: "CI GPU != MBA; threshold set stricter as proxy. Final hardware verification is a manual checklist item." The p95 < 25ms threshold on CI (which likely has better GPU than MBA) provides directional regression detection. The plan correctly separates automated proxy (catches regressions) from manual hardware verification (catches absolute threshold). This is the standard industry approach. **Accepted.**

MINOR-N8 (PointerLock in Playwright) is a practical obstacle that needs addressing but is not architectural.

### Q4: Any new issues introduced by the revisions?

**Two MAJORs, eight MINORs.** See findings above. Summary:
- MAJOR-N1: `gl_VertexID` needs a dummy backing geometry — 30-minute fix if documented, confusing if not.
- MAJOR-N2: Cubemap depth texture sampleability is uncertain — needs architectural clarification (6 separate 2D RTs OR color-channel depth trick).
- MINOR-N1 through N8: All implementable without rework.

### Q5: Are all 12 ACs covered by concrete, verifiable tasks?

**Yes.** The AC coverage matrix in §11 maps every AC to specific tasks. I verified each mapping:

| AC | Task(s) | Verified? |
|---|---|:---:|
| AC1 (5s load) | 12b (Playwright cold-load) | YES |
| AC2 (WASD+mouse) | 6, 14 | YES |
| AC3 (no-reload swap) | 8, 13, 14 | YES |
| AC4 (spec panel) | 5b, 14 | YES |
| AC5 (FoV boundary) | 7a/7b (corrected aspect), 14 | YES |
| AC6 (range cutoff) | 7a/7b (corrected depth formula), 14 | YES |
| AC7 (density ∝ resolution) | 7d (density-adaptive size), 14 | YES |
| AC8 (framerate feel) | 8 (fps accumulator), 14 | YES |
| AC9 (30fps MBA) | 12c (perf probe), 14 | YES |
| AC10 (lidar = camera pos) | 6 (ground clamp), §6.3 | YES |
| AC11 (specs.json single source) | 3 | YES |
| AC12 (10x 준비중) | 5a | YES |

**Zero gaps in AC coverage.**

---

## What's Missing (gap analysis — residual)

1. **Playwright PointerLock workaround** — MINOR-N8 above. Without this, Task 12c's automated WASD test will silently fail (keys ignored without pointer lock). Needs a concrete solution.
2. **Backing geometry for PointCloudPoints** — MAJOR-N1 above. Without this, zero points render.
3. **CubemapSampler implementation path** — MAJOR-N2 above. Without architectural clarification, executor faces a day-1 ambiguity on ML-U-190.
4. **HalfFloat precision documentation** — MINOR-N7. Transparency for future maintainers.
5. **Window-size-dependent point size** — MINOR-N2. Not blocking but produces inconsistent visuals.

Items from Rev 1 critique gaps that are now addressed:
- Gap1 (.gitkeep): addressed
- Gap2 (context loss): addressed in Task 13
- Gap3 (WebGL2 error UI): addressed — WebGLError.tsx
- Gap5 (depth formula): addressed — correct formula in shader
- Gap7 (localStorage namespace): addressed — `soslab-sim:` prefix
- Gap9 (lidar offset): addressed — explicit documentation
- Gap10 (reload-free swap test): addressed — Task 14

Items from Rev 1 gaps NOT addressed but acceptable:
- Gap4 (reduced-motion): nice-to-have, not an AC
- Gap6 (screenshot baseline): nice-to-have
- Gap8 (scene swap RT invalidation): implicitly handled by §5.5 "Handle scene swap (re-init RTs, rebuild BVH)" in Task 8

---

## Multi-Perspective Notes

- **Executor:** The plan is now executable. The two new MAJORs (N1, N2) will surface within the first hour of Batch 3b work. The rest of the plan is clear enough to follow without questions. Time estimate of 17-20 hours is realistic — ~40% more than Rev 1, justified by the additional verification tasks. The biggest complexity risk is CubemapSampler (Task 7b); recommend starting it first in Batch 3b.
- **Stakeholder:** All 12 ACs are mapped. The density-adaptive point size is a smart solution that preserves SL-U-Fine's identity without blowing the performance budget. The production-build + Playwright verification pipeline provides real confidence.
- **Skeptic:** The GPU-only pipeline is architecturally elegant but couples the point cloud tightly to the GPU texture. If a bug in the vertex shader produces garbage points, debugging is harder than with a CPU array (can't `console.log` positions). Mitigation: Task 12a's smoke test + the leva dev panel showing point count. The CPU raycaster fallback strategy in the Appendix is a credible escape hatch. Acceptable.

---

## Ordering & Parallelism: CLEAN

The batch split (2a/2b, 3a/3b) resolves all previous ordering issues. Task 7-pre (probeCamera.ts + depthMaterial.ts) correctly gates 7a/7b. Task 7c (RingSampler) is independent of 7-pre (uses CPU raycaster, not GPU pipeline). Task 8 (useLidarSimulation) correctly depends on all samplers. No hidden dependencies within parallel batches.

---

## Verdict Justification

- Operated in **THOROUGH mode** throughout. No escalation to ADVERSARIAL: zero CRITICAL findings in Rev 2; only 2 new MAJORs found, both narrow in scope. This is a clean revision, not a pattern of systemic issues.
- All 4 original CRITICALs are genuinely resolved with sound engineering.
- All 7 original MAJORs are resolved.
- 2 new MAJORs introduced (N1: backing geometry, N2: cubemap implementation path) — both are concrete, bounded issues fixable by adding 2-3 sentences to the plan. Neither blocks the overall architecture.
- All 12 spec ACs have concrete task mappings with verification.
- The GPU-only pipeline (CRITICAL-3 fix) is the keystone improvement — it unlocks the 150K cap (CRITICAL-2), eliminates frame delay (MAJOR-7), and makes the performance budget credible (§8.3).
- Realist check: Both new MAJORs would surface within the first hour of implementation and take <1 hour combined to fix. Neither requires architectural rework. This is ACCEPT-WITH-RESERVATIONS territory, not REQUEST_CHANGES.

**What would upgrade to full ACCEPT:**
1. MAJOR-N1: Add 2 sentences about dummy backing geometry in §5.6 or PointCloudPoints.tsx description.
2. MAJOR-N2: Pick one of the two cubemap implementation options and specify it in §5.3.
3. MINOR-N8: Document the Playwright PointerLock workaround for Task 12c.

These are ~15 minutes of plan edits. If the architect prefers, the executor can resolve them at implementation time — hence ACCEPT-WITH-RESERVATIONS rather than REQUEST_CHANGES.

---

## Reservations (must be addressed during execution, not blocking plan approval)

1. **MAJOR-N1:** Create a dummy `BufferGeometry` with `MAX_POINTS_CAP` vertices for `PointCloudPoints`. Without this, `gl_VertexID`-based rendering draws nothing.
2. **MAJOR-N2:** Clarify CubemapSampler architecture — either use 6 separate 2D RTs with the proven DepthSampler path, or render linear depth to cubemap COLOR channels. Do not attempt to sample a depth cubemap directly via `textureCube`.
3. **MINOR-N8:** Implement a Playwright-compatible PointerLock bypass for automated perf testing (e.g., `?autoWalk=1` URL param).

---

## Open Questions (unscored)

- Will `three-mesh-bvh@0.7.8` work with `three@0.168.0`? The library has three as a peer dep; version ranges may not include 0.168. Verify at install time (Task 1).
- The `chunkSizeWarningLimit: 800` (tightened from 1200) — is three.js alone under 800 KB uncompressed? Three.js 0.168 is typically ~600-700 KB minified. If over 800, the build will warn (not fail). Acceptable.
- `eslint@^8.57.0` + `typescript-eslint@^7.18.0` in §1.2 — Vite 5.5's default template may scaffold ESLint 9 + flat config instead. If so, the exact versions need adjustment. Executor should adapt at install time.

---

**End of critique v2. Plan is approved with reservations. Architect: address the 3 reservations inline or delegate to executor.**
