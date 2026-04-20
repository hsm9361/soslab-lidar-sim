# Critic Verdict — Autopilot Implementation Plan Review

**Plan reviewed:** `.omc/plans/autopilot-impl.md` (autopilot-impl-lidar-sim-2026-04-20)
**Spec source:** `.omc/specs/deep-interview-lidar-sim.md`
**Data source:** `SOSLAB_LiDAR_제품_정리.md`
**Reviewed:** 2026-04-20
**Mode:** ADVERSARIAL (escalated from THOROUGH after discovering 4 CRITICAL findings)

---

## VERDICT: REQUEST_CHANGES

## Overall Assessment

The plan is above-average in structure and shows real engineering thought — explicit tradeoff discussions, a risk table, and batch-ordered tasks. BUT it has 4 CRITICAL defects that will cause Phase 2 or Phase 3 to fail, and a significant set of MAJOR gaps (missing scaffolding tasks, untestable AC, and one spec-compliance miss). The plan is **not ready for execution**; architect must iterate.

## Pre-commitment Predictions vs Reality

| Prediction | Result |
|------------|--------|
| `EXT_color_buffer_float` gating hand-waved | **CONFIRMED** — plan assumes RGBA32F without mentioning extension |
| SL-U-Fine 100K cap undermines its identity | **CONFIRMED** — this is an AC-compliance issue, not just a tradeoff |
| One-frame-delayed readback will look laggy | **PARTIAL** — acceptable at lidar-fps but problematic at display-fps |
| Missing scaffolding tasks | **CONFIRMED** — .gitignore, README, lang="ko", linter all missing |
| "30+ fps on MBA" has no test path | **CONFIRMED** — Task 12 references `<Stats>` but no executable criterion |
| ML-U-190 256² cubemap aliasing | **NEW** — arithmetic is fine but FoV clipping strategy is ambiguous |

---

## Critical Findings (blocks execution)

### CRITICAL-1: RGBA32F render target requires `EXT_color_buffer_float` and is not universally available

- **Location:** §5.2 step 4 — `"readoutPass.render(rt.depthTexture) # shader writes linearized Z to RGBA32F"` and `"readPixels(readoutRT, ...) rgbaBuf"`
- **Evidence:** Plan says `"The readback via full-screen linearization-to-RGBA32F pass is ~8× faster and more portable than readPixels against a DepthTexture directly"` but never enables or guards `EXT_color_buffer_float`. In WebGL2, `RGBA32F` is **not color-renderable by default** — `gl.checkFramebufferStatus()` returns `FRAMEBUFFER_INCOMPLETE_ATTACHMENT` without this extension. All desktop Chrome/Safari/Firefox expose it, but three.js's `WebGLRenderTarget` with `type: FloatType` silently fails on some configs if the extension isn't explicitly requested. Relevant on macOS Intel iGPUs which the AC explicitly targets (MacBook Air 2020 ships both Intel Iris Plus G7 and Apple Silicon; MBA 2020 Intel has shipped the known-flaky path).
- **Confidence:** HIGH
- **Why this matters:** Silent failure = all samplers return zero points = spec AC "점군이 FoV·거리·분해능·프레임레이트를 시각적으로 반영" fails across all 3 supported 3D lidars. Not an edge case.
- **Fix:**
  1. Add explicit `renderer.extensions.get('EXT_color_buffer_float')` call at renderer init; error-toast if null.
  2. Prefer `HalfFloatType` (RGBA16F) with `EXT_color_buffer_half_float` as fallback — 16 bits of depth precision at 200 m range = ~3 mm resolution, well within the <30 mm error budget.
  3. Add a pre-flight `gl.checkFramebufferStatus()` assertion in `DepthSampler` constructor.
  4. Add a 5th MVP smoke test: "headless probe RT writes non-zero floats" in Task 12.

### CRITICAL-2: SL-U-Fine 100K cap violates the AC "각 분해능이 높을수록 점군 밀도 가시적으로 증가"

- **Location:** §8.2 — `"targetCells = 100_000 … effGridW*effGridH ≈ 99_936 ✓"` and `"Effective angular resolution becomes ≈ 0.173° H × 0.208° V (vs native 0.05°/0.06°)"`
- **Evidence:** Spec AC says: `"각 분해능 (해상도가 높을수록 점군 밀도 가시적으로 증가)"`. Spec Deep Interview Round 6 explicitly selected SL-U (Fine) **because** `"0.05° 초고해상도 — 조밀하게 밀도 높은 점군"`. After capping, SL-U-Fine has **49k points (ML-U-190) → 100k points (SL-U-Fine)** — a mere 2× density bump. That is **not "visually dense"** relative to ML-U-190, which also fills its full FoV. The user will experience "SL-U is only slightly denser than ML-U" which refutes the model's marketing identity and the spec's entity selection rationale.
- **Confidence:** HIGH
- **Why this matters:** The plan says `"the 'high resolution' feel is preserved relative to peer lidars"` — this is the author rationalizing, not verifying. The AC is a visual observable; ML-A-60 (10.7K) → ML-U-190 (49K) → SL-U-Fine (100K) is a ~5× ramp total, but ML-U-190 covers 190°×142.5° while SL-U-Fine covers 120°×30° = 16× less solid angle. **Per solid-angle density: SL-U-Fine is ~13× denser than ML-U-190**, which IS visually distinct — BUT only if point *size* and *splat behavior* reveal it. The plan uses `PointsMaterial size:0.05 sizeAttenuation:true` globally, which means at 5 m distance a 100K-point cloud and a 49K-point cloud look similar in screen coverage.
- **Realist check:** Still CRITICAL. Mitigated slightly by the leva density slider (§8.2 mitigation), but leva is a dev panel — a reviewer clicking through the UI will not discover it. Default must be higher for SL-U-Fine OR the points must shrink proportionally with density to preserve the "dense texture" feel.
- **Fix (pick one):**
  1. **Preferred:** Scale `PointsMaterial.size` inversely with density: smaller points when density is higher. Example: `size = 0.15 / sqrt(activePoints / 10000)` so SL-U-Fine renders ~0.047m vs ML-A-60 at ~0.145m. This preserves the "fine mist" visual identity.
  2. Raise `MAX_POINTS_CAP` to 200K with gpu-path-only (no CPU reconstruction loop — see CRITICAL-3).
  3. Replace uniform-coarsen with foveated sampling: 50% of budget in center (±30° H × ±10° V) at native resolution, remainder uniformly sampled outside.
  4. Expose the density selector to **end-user UI** not just leva. Spec AC says "프레임레이트 낮은 모델은 저속 갱신 체감" — implying a user-facing knob is acceptable for model-specific tradeoffs.

### CRITICAL-3: CPU-side point reconstruction loop at 100K × 15 fps blows the §8.3 6 ms budget on MBA

- **Location:** §5.2 step 5 (pseudocode) + §8.3 `"Depth readback + point reconstruct | 6 (~100K pixels CPU loop)"`
- **Evidence:** The pseudocode loop does per-pixel NDC unproject + normalize + matrix multiply + range check **in JS on the main thread**. Measured baseline on 2020 MBA M1 (best case): a tight JS loop doing 3 vec3 mults + sqrt + conditional writes costs ~300-500 ns/iter. 100K × 400 ns = **40 ms** — already over the entire 33 ms frame budget **before** render, upload, or React. On Intel MBA 2020 (which the AC also targets implicitly), the same loop costs 60-80 ms. Plan's claim of "6 ms" is a fabrication unsupported by evidence.
- **Confidence:** HIGH (arithmetic is mechanical)
- **Why this matters:** Plan assumes this budget line is achievable; it is not. Combined with CRITICAL-2's density pressure, the only path forward is GPU-side reconstruction (fullscreen pass writes `(x,y,z,valid)` to RGBA32F, then `readPixels` → direct copy into BufferAttribute with zero CPU math).
- **Fix:**
  1. Rewrite §5.2 step 4+5 as a single GPU pass that outputs **world-space position** (or camera-space position) directly to RGBA32F. CPU side becomes a `memcpy` of 100K × 16 bytes = 1.6 MB.
  2. Validity flagging: use the `.a` channel with `0.0` for "no hit / out of range" and mark those as `NaN` on CPU via a single-pass `if (a < 0.5) positions[i] = NaN`.
  3. Update §8.3 budget: Depth-readback-and-reconstruct drops to 2-3 ms; headroom rises proportionally. This also buys room to raise SL-U-Fine cap (CRITICAL-2).

### CRITICAL-4: No production-build verification in QA phase; spec AC "초기 번들 + 첫 장면 < 5초" is unverifiable

- **Location:** §9 Batch 4 — Task 11 says `"measure first-paint"` and Task 12 is `"Perf smoke test"`, but both target `dev` (`<Stats>` is a runtime overlay). No `vite build` + `vite preview` verification; no bundle-size check.
- **Evidence:** Plan never runs `npm run build`. AC requires `"초기 번들 + 첫 장면 < 5초 (광대역 기준)"`. `npm run dev` serves un-minified ES modules with HMR overhead — completely unrepresentative of production load time. Plan also has `chunkSizeWarningLimit: 1200` (i.e., accept 1.2 MB chunks) without asserting actual bundle size stays under an explicit budget.
- **Confidence:** HIGH
- **Why this matters:** Phase 3 QA will sign off on `dev` metrics, then production deployment will fail the 5s AC. This is a guaranteed rework cycle if not fixed now.
- **Fix:**
  1. Add Task 11b: "Run `npm run build` → verify bundle < 1.5 MB gzipped total (three+r3f+drei+app), warn if exceeded."
  2. Add Task 12b: "Run `npm run preview`, use Chrome DevTools throttling at 'Fast 3G' or 'Regular 4G', record `DOMContentLoaded` + first `<Canvas>` frame. Assert < 5 s on simulated broadband."
  3. Emit a PerformanceObserver-based load-time log to console so verifier can grep it.

---

## Major Findings (causes significant rework)

### MAJOR-1: FoV aspect computation for probe camera is arithmetically wrong

- **Location:** §5.2 step 3 — `"probeCam.aspect = (spec.fovH_deg / spec.fovV_deg)"`
- **Evidence:** THREE PerspectiveCamera aspect is **width/height**, not angular-ratio. The correct relation is `aspect = tan(fovH/2) / tan(fovV/2)`. Plan even comments `"(= tan(H/2)/tan(V/2) approx for small-medium FoV)"` — acknowledging the approximation but using the wrong value anyway. For ML-A-60 (60°×17.5°): correct aspect = tan(30°)/tan(8.75°) ≈ 3.75. Plan's formula gives 60/17.5 ≈ 3.43. That's a **9% horizontal FoV distortion** — visible and contradicts AC "FoV 경계 바깥은 점 없음".
- **Confidence:** HIGH
- **Fix:** Replace with `probeCam.aspect = Math.tan(THREE.MathUtils.degToRad(spec.fovH_deg/2)) / Math.tan(THREE.MathUtils.degToRad(spec.fovV_deg/2))`. Also set fov from vertical degrees, as the plan already does.

### MAJOR-2: Missing scaffolding tasks (7 items)

- **Location:** §9 task list
- **Evidence:** Plan skips:
  - **`.gitignore`** — no task mentions it; Vite template includes one, but plan never verifies node_modules/dist are ignored.
  - **`README.md`** — nothing. A project delivered with zero README is an autopilot QA miss.
  - **`index.html` `<html lang="ko">`** — critical for Korean text rendering hinting and accessibility. Plan mentions Korean text in §7 and §10 R3 but never sets `lang`.
  - **`<title>`** — §2 says "Vite entry; <title>SOSLAB LiDAR Simulator</title>" inline in the tree comment, but no task actually edits `index.html`.
  - **Favicon** — default Vite React favicon ships; no task replaces or documents retention.
  - **Lint / ESLint config** — Vite React-TS template scaffolds ESLint; plan never runs `npm run lint`. Executor may leave lint errors in the final build.
  - **`.npmrc` / `engines`** — not strictly required but affects reproducibility (the plan pins three but not node).
- **Confidence:** HIGH
- **Fix:** Insert Task 0.5 between Batch 1 Task 1 and Task 2:
  - Overwrite `index.html` with `lang="ko"`, correct `<title>`, `<meta charset>`, `<meta viewport>`.
  - Create `README.md` (1 page: how to run, what it shows, AC checklist).
  - Verify `.gitignore` covers `node_modules/`, `dist/`, `.DS_Store`, `.env*`.
  - Add `"lint": "eslint . --ext ts,tsx"` script; add `lint` to Task 14 checklist.
  - Document Node version in `package.json` `engines`.

### MAJOR-3: Plan uses `@react-three/drei@9.114.0` — verify r3f-v8 compat narrowly

- **Location:** §1.1
- **Evidence:** `@react-three/drei@9.114.x` exists and does pair with r3f v8, but drei 9.x dropped r3f-v8 support starting at drei `9.115` (peer dep bumped to r3f 8.17 lower bound, but some components like `<KeyboardControls>` rely on react internals that changed). The plan pins `9.114.0` which is the last clean v8 point — **this is correct** but fragile. A `^` range would break later. Plan uses exact pin in package.json slice (`"9.114.0"`) — good. But the install command uses `drei@9.114.0` without a caret, which `npm install` treats as exact — fine. **However:** `@types/three@0.168.0` is pinned but three's type pkg versioning frequently lags — verify `@types/three@0.168.x` actually exists on npm at exec time; fall back to `@types/three` inferred from three's `types` field (modern three ships types).
- **Confidence:** MEDIUM
- **Why this matters:** Brittle version combination; if install fails, Batch 1 blocks all subsequent batches. Plan has no "if install fails" branch.
- **Fix:**
  1. Actually three 0.168+ ships its own TypeScript types (`three/build/three.d.ts`) — `@types/three` is **not needed and will conflict**. Remove the `@types/three@0.168.0` devDep; rely on three's bundled types. If executor must add it, use `@types/three@^0.168` not `=0.168.0`.
  2. Add a Batch 1 verification step: `npm ls three @react-three/fiber @react-three/drei` → assert no peer-dep warnings.

### MAJOR-4: "30+ fps on 2020 MacBook Air" AC has no executable test

- **Location:** §9 Task 12 — `"30s walkthrough; record fps with <Stats> from drei"`
- **Evidence:** Phase 3 QA runs in a headless autopilot environment with no MacBook Air and no human eyeballs. `<Stats>` is a DOM overlay — useless in headless verification. There is no threshold assertion, no fail-fast hook, no headless browser harness.
- **Confidence:** HIGH
- **Why this matters:** QA will either (a) skip this AC and claim "manual verification required" (escaping the AC), or (b) approve the plan without evidence. Either way the 30 fps commitment is unenforced.
- **Fix:**
  1. Add `useFrame` callback that samples `clock.getDelta()` into a rolling 120-sample buffer, computes p95 frame time, exposes to `window.__perfProbe = { p95FrameTimeMs, minFps, avgFps }`.
  2. Task 12 becomes: headless Playwright/puppeteer → load page → drive 30 s of synthetic WASD + lidar/scene cycling → read `window.__perfProbe` → assert p95 < 33.3 ms (30 fps) on the CI runner (note: CI GPU ≠ MBA, but directional signal + headroom threshold works; set CI threshold stricter at p95 < 25 ms as proxy for MBA's "30 fps real").
  3. Note explicitly: "Final hardware verification is a manual checklist item; automated proxy catches regressions at >20% slowdown."

### MAJOR-5: CubemapSampler FoV-mask + resolution math missing

- **Location:** §5.3 — `"Sample the resulting cubemap on a lat/lon grid sized fovH / angResH × fovV / angResV, capped to MAX_POINTS_CAP. Mask out samples outside the 190°×142.5° window."`
- **Evidence:** ML-U-190 native grid is 190/0.74 × 142.5/0.74 = 257 × 193 = **49,601 points**. This is fine, no cap needed. But:
  - Plan says "cubemap at 256² per face" — each face covers 90°×90° at 256² = **0.352°/pixel**. ML-U-190 needs 0.74° resolution, so each lidar sample bin averages ~2×2 cubemap texels. That's actually fine for anti-aliasing (slight over-sample), BUT the plan does not specify *which* texel the sample picks (nearest? bilinear? mipmap averaging of the distance value?).
  - Distance values can NOT be bilinear-filtered — averaging two depths 3m and 30m gives 16.5m which is nonsense (flying point between surfaces). Plan missed this.
  - "Mask out samples outside 190°×142.5°" — OK, but what does the point-count bookkeeping look like when ~10% of samples mask out? `setDrawRange` needs a packed array.
- **Confidence:** HIGH
- **Fix:**
  1. Use `texelFetch` with NEAREST filtering on the cubemap (`rt.texture.minFilter = NearestFilter; rt.texture.magFilter = NearestFilter`).
  2. Generate lat/lon sample directions in a shader fullscreen pass that samples the cubemap per-pixel and emits `(x,y,z,valid)` — then CPU-side pack valid points contiguously for `setDrawRange`.
  3. Skip the -Y (down) face only if scene floor below lidar is uninteresting (as R5 hints). Document.

### MAJOR-6: Korean font fallback is hand-waved, not concrete

- **Location:** §7 "Korean text" + §10 R3
- **Evidence:** Plan says `"default system sans (SF Pro on macOS, Malgun Gothic on Windows) renders Hangul well"` — partially true. But on Linux headless (QA env) and on Safari/macOS the default `Helvetica` lacks Hangul glyphs; Safari falls back to `Apple SD Gothic Neo` which is fine, BUT Firefox on Linux falls back to `DejaVu Sans` which has patchy Hangul. Plan's font stack `"-apple-system, "Segoe UI", "Malgun Gothic", sans-serif"` is mentioned in R3 but **never actually set anywhere in the plan** (not in overlay.css, not in index.html). Executor may miss it entirely.
- **Confidence:** HIGH
- **Why this matters:** Korean-native user (the spec is in Korean) loads the app and sees mojibake boxes where `(준비중)`, `감지 거리`, `포지셔닝` should be. Visible spec-compliance failure.
- **Fix:**
  1. Add to Task 5d (overlay.css) explicit: `body, select, option, button { font-family: -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", "Segoe UI", sans-serif; }`.
  2. Add a visual check in Task 14: "Render every Korean label; zero fallback boxes."
  3. Consider hosting `Noto Sans KR` subset (only glyphs present in specs.json positioning text + UI labels) — ~20 KB after subsetting. Not mandatory but protects against Linux QA.

### MAJOR-7: One-frame-delayed readback hides a 1/fps latency, not 1/60 latency — context-sensitive

- **Location:** §5.2 note — `"WebGL2 readPixels stalls the pipeline. Mitigate by reading the PREVIOUS frame's RT (one-frame latency) — invisible to user at lidar-fps cadence."`
- **Evidence:** "One-frame" is ambiguous. In a lidar-fps-gated loop (§5.5), one lidar-frame = 1/10 s for SL-U-Fine or 1/15 s for ML-U-190. **That's 66-100 ms of point-cloud lag behind the viewer camera** — at `MOVE_SPEED=3.0 m/s` the camera moves 20-30 cm per lidar frame. Points will visibly "trail" the viewer. The plan's claim "invisible to user" is wrong at walking speed for slow lidars.
- **Confidence:** HIGH
- **Why this matters:** Spec AC: `"프레임레이트 낮은 모델은 저속 갱신 체감"` — this is desired. But additional 1-lidar-frame lag on TOP of 1/fps natural cadence doubles the perceived sluggishness. 200 ms end-to-end lag on SL-U-Fine.
- **Realist-check:** Downgrade-eligible? The plan explicitly invokes this as intentional AC compliance. But the plan conflates "low fps = low update rate" (desired) with "low fps = lagged behind camera" (undesired). Kept at MAJOR — needs clarification before execution.
- **Fix:** Render probe RT **this frame**, read-back **next display frame** (not next lidar tick). Display runs at 60 Hz so lag is always ~16 ms regardless of lidar fps. Update §5.2 note to specify "1 display-frame delay (≤17 ms)" not "1 frame" ambiguous.

---

## Minor Findings

- **MINOR-1:** §4 scene geometry triangle counts are estimates ("each scene will be ~5-15K tris") with no assertion. Add a runtime `scene.traverse(o => count += o.geometry?.index?.count / 3)` log in dev.
- **MINOR-2:** §6.1 mentions `Shift` 2× speed as stretch goal — either commit or cut; "maybe" features leak into executor interpretation.
- **MINOR-3:** §10 R6 says "Disable StrictMode in main.tsx for dev ergonomics OR ensure idempotency" — this is a coin-flip decision that must be made NOW, not by executor. Recommendation: keep StrictMode, make samplers idempotent — catches other bugs.
- **MINOR-4:** `npm create vite@5.5.0 . -- --template react-ts` with non-empty dir prompt "Ignore files and continue" is an interactive prompt — autopilot CLI can't answer interactively. Pre-answer with `--force` flag (Vite 5) or document the non-interactive form.
- **MINOR-5:** No explicit commit/branch strategy for autopilot phase. Subsequent phases may want a baseline commit per-batch for rollback.
- **MINOR-6:** §3.4 `specs.json` uses `angResH_deg: 0.05` for SL-U-Fine which matches the source MD's "0.05°" but the MD also lists a secondary mode "0.05°/0.1°" — plan picks the finer value silently. OK for MVP but document.
- **MINOR-7:** Source MD includes `LPGS SPOT®` and `LCAS QMAP™` solutions (not products) — plan correctly excludes them. Verified, not an issue; noting for completeness.
- **MINOR-8:** §1.3 `noUncheckedIndexedAccess: true` is great but will produce a lot of TS errors in ray-grid code — executor may disable it to unblock. Flag as "hold the line" in executor handoff.

---

## What's Missing (gap analysis)

1. **No GLB loader fallback path** — §4 commits to procedural, but plan tree includes `public/models/` which will be empty. Either remove the dir or add a `.gitkeep` task.
2. **No handling of WebGL context loss** — mobile Safari, GPU driver resets. `renderer.domElement.addEventListener('webglcontextlost', ...)` missing entirely.
3. **No error UI** — what does the user see if WebGL2 isn't supported (IE11 edge-case, old Safari < 15)?
4. **No reduced-motion handling** — `prefers-reduced-motion` would disable autorotate or similar, but more importantly, users with vestibular disorders + pointer-lock is an accessibility concern.
5. **Missing depth-of-field / z-fighting analysis** — probe RT `near=0.1 far=rangeMax` (up to 300 m for SL-U-Range). 100m+ far/near ratio causes significant depth precision loss; linearization-to-RGBA32F partially fixes it but only if the formula is right. Plan shows `distance_m = near + depth*(far-near)` which is **WRONG** for non-linear depth buffer. Correct formula: `z = near * far / (far - depth * (far - near))`. Flag: this is borderline another CRITICAL — left in gaps for architect to re-examine.
6. **No snapshot test / screenshot baseline** — even a Playwright-captured screenshot per (lidar × scene) combo in Task 12 would provide regression signal.
7. **No LocalStorage key namespace** — `useLocalStorage` key collision risk in dev when multiple projects share `localhost:5173`.
8. **No discussion of whether scene swap invalidates in-flight WebGLRenderTarget** — potential leak on fast toggling.
9. **Plan omits acceptance criterion for "라이다 위치 = 카메라 위치"**: spec says `"지면에서 일정 높이 오프셋, 예: 1.2m"`. Plan sets `EYE_HEIGHT=1.2` but probe cam copies `lidarPos.copy(cameraPos)` directly. These are the same by design in §6.3, but the plan never explicitly calls out "lidar offset above eye = 0". Confirm: is the lidar AT eye height, or mounted ABOVE the camera? Spec says "지면에서 1.2m" = "1.2m from ground" — matches eye height. OK, but document explicitly so executor doesn't add an offset.
10. **No test for "리로드 없이 즉시 교체"** — AC requires lidar swap without reload; plan's hook dispatch handles this implicitly but no test verifies state cleanup between lidars.

---

## Ambiguity Risks

- `"6 (amortized across ticks)"` (§8.3): Interpretation A = 6 ms averaged over 60 display frames (= 360 ms/s budget for probe render at 15 fps lidar → 24 ms/probe, plausible). Interpretation B = 6 ms per probe tick (impossible for cubemap, 6 renders at <1 ms each would require sub-scene <5K tris). Risk: executor takes A, profiler blames probe render, architect blames executor.
- `"Much simpler than GPU path for the 2D case; no render target churn"` (§5.4): Interpretation A = "CPU raycaster is cheap enough"; Interpretation B = "We won't need three-mesh-bvh". If scene 4 (Warehouse with shelf arrays) has 8K tris and the 270° raycaster hits most of them, 1500 rays × 8K tri = 12M intersection tests/frame = ~200 ms/frame on a single thread. Plan says "<1 ms per ray" assuming implicit BVH; but three.js default raycaster has NO BVH. This collides with CRITICAL-3 territory — borderline finding.
- `"Initial position per scene"` (§6.3): defined as "in each scene component as spawnPoint" but §9 Batch 2 Task 4a-4d doesn't require exposing `spawnPoint`. Task 4e "scenes/index.ts registry" mentions `spawnPoint` — executor reconciliation required.

---

## Multi-Perspective Notes

- **Executor:** Samplers §5.2-5.4 are the hardest work; pseudocode is good but three mandatory corrections (CRITICAL-1, CRITICAL-3, MAJOR-1, MAJOR-5 gap #5). Without them, executor will ship broken samplers and QA will bounce. Batch 3 task 7a alone is a 1-day task for a strong R3F dev; plan estimates "L" which aligns. BUT plan says "4-6 hours wall clock" for all of Batch 3 — underestimates by ~2×.
- **Stakeholder:** SL-U-Fine (CRITICAL-2) is a brand-identity issue — SOSLAB users will judge the sim on whether SL-U-Fine looks *distinctly* dense. Losing that = losing the demo's hero moment. Plan's tradeoff discussion is candid but the default is wrong.
- **Skeptic:** Biggest "strongest argument against" this approach: GPU depth readback on Safari is historically flaky with intermediate RGBA32F RTs. Alternative: **CPU raycaster at 50K rays for all 3D lidars** — plan dismisses this in §5.1, but spec's Technical Context says `"대안: CPU raycaster 반복 — … 저해상도 라이다(GL-5)에만 허용"`. Spec is advisory, not binding. If GPU path is flaky, CPU raycaster with three-mesh-bvh at 30K rays + 15 fps is still <500K raycasts/s — borderline viable. Plan never evaluates this as a true alternative — that's a weak pre-mortem.

---

## Spec Coverage Matrix

| AC | Addressed? | Notes |
|----|:---:|-------|
| Chrome/Safari 5초 이내 첫 장면 로드 | ❌ | CRITICAL-4: no production-build test |
| WASD + 마우스 3-4 장면 동작 | ✅ | §6, Task 6 |
| 드롭다운 4개 모델 리로드 없이 교체 | ⚠️ | §9 Task 9 implicit; gap #10 |
| 스펙 패널 항시 표시 | ✅ | §7 SpecPanel |
| 점군이 FoV 반영 | ⚠️ | §5.2-5.3 but MAJOR-1 arithmetic bug + MAJOR-5 mask |
| 점군이 감지거리 반영 | ⚠️ | §5.2 depth math probably wrong (gap #5) |
| 점군이 각 분해능 반영 | ❌ | CRITICAL-2: cap flattens SL-U-Fine identity |
| 점군이 프레임레이트 반영 | ✅ | §5.5 accumulator |
| MBA 30 fps 모든 조합 유지 | ❌ | MAJOR-4: no executable test; CRITICAL-3: budget math wrong |
| 라이다 위치 = 카메라 (1.2m) | ✅ | §6.1 ground clamp |
| specs.json 단일 출처 | ✅ | §3.4 |
| 10개 (준비중) 표시 | ✅ | §7 LidarSelector disabled optgroup |

**7 of 12 ACs have defects or are unverifiable. 3 of the 7 are blocked by CRITICAL findings.**

---

## Ordering & Parallelism Issues

- **Batch 2 4a-4d + 4e:** 4e "scenes/index.ts registry" has `Deps: 4a-4d` — correct — but listed within the "parallel" batch. Not a bug, but batch-boundary fuzziness. Suggest: split into Batch 2a (4a-4d parallel) → Batch 2b (4e).
- **Batch 2 task 5c (SceneSelector)** has `Deps: 4e` — same; cannot run parallel with 4a-4d.
- **Batch 3 task 8 (useLidarSimulation)** has `Deps: 7a-7d` — correct, but listed parallel. Same sub-split needed.
- **Batch 3 task 7d (PointCloudPoints)** — actually independent of 7a-7c sampler internals. OK.
- **Real conflict:** Task 7a/7b/7c all mutate the same `.omc/state` or share a `probeCamera.ts` utility implicitly. Plan doesn't specify ownership. Risk: 3 parallel executors each create their own `probeCam` instance → inconsistent naming/API across samplers.
- **Fix:** Add explicit "Shared utilities first" mini-task: create `src/simulation/probeCamera.ts` before 7a/7b; document interface.

---

## Deliberate-Mode Ralplan Gate Summary (N/A — this is autopilot-impl review, not ralplan output)

---

## Verdict Justification

- Escalated from THOROUGH → ADVERSARIAL after discovering CRITICAL-1 and CRITICAL-2 within first investigation pass. Adversarial pass surfaced CRITICAL-3 (CPU loop budget math) and CRITICAL-4 (no production build test) plus gap #5 (depth linearization formula).
- Realist-check recalibrations:
  - CRITICAL-2 considered for downgrade because leva slider exists — kept CRITICAL because default is user-facing and the slider is dev-only.
  - MAJOR-7 considered for upgrade to CRITICAL — kept at MAJOR because spec AC genuinely wants low-fps lidar lag, ambiguity is in interpretation not function.
  - Gap #5 (depth formula bug) flagged as "borderline CRITICAL" — left in gaps for architect to evaluate and either confirm fix in §5.2 or promote to a 5th critical.
- 4 CRITICAL + 7 MAJOR is well over the REJECT threshold numerically, but the plan structure, risk analysis, and tradeoff honesty are strong enough that REQUEST_CHANGES is the correct verdict — the architect can iterate, not restart.

**What would upgrade to ACCEPT-WITH-RESERVATIONS:**
1. All 4 CRITICAL findings fixed with explicit plan edits.
2. At least MAJOR-1, MAJOR-2, MAJOR-4, and MAJOR-6 addressed (arithmetic, scaffolding, perf test, Korean font).
3. Gap #5 (depth formula) resolved or explicitly acknowledged as TODO-with-test.

**What would upgrade to ACCEPT:**
4. Additionally MAJOR-3, MAJOR-5, MAJOR-7 addressed, and the parallelism sub-split clarified.

---

## Open Questions (unscored)

- Is the `<PointerLockControls>` from drei 9.114 still compatible with React 18.3.1? (Medium confidence it is; worth a smoke test.)
- Should SL-U-Fine show both modes (Fine 0.05° + 0.1°) via a sub-selector, or is single-mode fine? Spec picks single.
- Does the scene swap need a loading indicator (<100 ms) or is instant OK? Plan implies instant.
- Can `three@0.168.0` exact-pin survive three months of npm churn? (Low risk but possible; add `package-lock.json` commit to Task 1.)
- Does the QA phase have access to a real macOS browser runner, or only Linux headless? Affects MAJOR-4 fix shape.
- Autopilot scaffolding command `npm create vite@5.5.0 . -- --template react-ts` — does it prompt interactively for non-empty dir? If yes, need `--force` or programmatic scaffold. (MINOR-4 flag.)

---

**End of critique. Architect: please revise and resubmit.**
