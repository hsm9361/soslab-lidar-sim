# Deep Interview Spec: SOSLAB LiDAR 웹 인터랙티브 시뮬레이터

## Metadata
- Interview ID: `lidar-sim-2026-04-20`
- Rounds: 6
- Final Ambiguity Score: **9.5%** ✅
- Type: greenfield
- Generated: 2026-04-20
- Threshold: 20%
- Status: **PASSED**
- Source material: [SOSLAB_LiDAR_제품_정리.md](../../SOSLAB_LiDAR_제품_정리.md)

## Clarity Breakdown
| Dimension | Score | Weight | Weighted |
|-----------|-------|--------|----------|
| Goal Clarity | 0.95 | 0.40 | 0.380 |
| Constraint Clarity | 0.85 | 0.30 | 0.255 |
| Success Criteria | 0.90 | 0.30 | 0.270 |
| **Total Clarity** | | | **0.905** |
| **Ambiguity** | | | **0.095** |

---

## Goal

**웹 브라우저에서 동작하는, 가벼운 3D 장면을 자유롭게 워크스루하며 SOSLAB LiDAR의 특성별 포인트 클라우드를 실시간으로 체감할 수 있는 인터랙티브 시뮬레이터.**

한 문장 정의: 사용자가 브라우저를 열어 3-4개 프리셋 장면 중 하나를 선택하고, WASD + 마우스로 자유롭게 돌아다니면서 드롭다운으로 라이다 모델을 바꾸면, 해당 모델의 FoV·감지거리·각 분해능·프레임레이트 특성을 **눈에 보이는 포인트 클라우드의 모양/밀도/범위 변화**로 즉시 확인할 수 있어야 한다.

---

## Constraints

- **플랫폼**: 웹 브라우저 (데스크톱 Chrome / Safari / Firefox 최신 2개 버전)
- **기술 스택**: Three.js 계열 (React Three Fiber 권장, 또는 vanilla Three.js)
- **성능 타깃**: 2020년 이후 MacBook Air 기준 **30 fps 이상 유지** (60 fps 이상이 이상)
- **장면**: 사전에 제작된 **3-4개 프리셋 장면**에서 선택 (도심 교차로, 주차장, 실내 사무실, 창고 예시)
- **라이다 범위**: **대표 4개 모델**로 MVP 시작, 나머지 10개는 스펙 JSON만 등록 후 "준비중" 표시
- **시각화 방식**: **포인트 클라우드만** (FoV 볼륨 오버레이 없음)
- **점군 업데이트**: 누적이 아닌 매 프레임 재생성 (실제 라이다의 "지금 이 순간 보는 것" 동작)
- **폴리곤 예산**: 장면당 < 100K 삼각형, GLTF/GLB 포맷, 장면당 파일 < 5MB
- **라이다 입력 방식**: 드롭다운 하나로 즉시 모델 전환 (리로드 없음)
- **초기 로딩**: 초기 번들 + 첫 장면 < 5초 (광대역 기준)

### 대표 4개 모델 선정안 (특성 대비 극대화)

| 모델 | 선정 이유 |
|------|-----------|
| **ML-A (60)** | 자동차용 장거리·좁은 시야 — 가장 멀리 "찌르는" 점군 |
| **ML-U (190)** | 190° 반구형 초광각 — 거의 전방위로 퍼지는 점군 |
| **SL-U (Fine)** | 0.05° 초고해상도 — 조밀하게 밀도 높은 점군 |
| **GL-5** | 2D 270° 평면 스캔 — 단일 평면의 원형 링 점군 (2D 대비) |

이 조합은 **FoV 좁음/넓음, 범위 길고/짧음, 해상도 높음/낮음, 3D/2D** 축에서 각각 극단을 차지해 한눈에 "라이다마다 이렇게 다르구나"를 체감시키는 데 최적.

---

## Non-Goals

- 센서 노이즈·반사 강도(intensity) 물리 시뮬레이션
- Multi-LiDAR split view (동시 2개 이상 나란히 비교)
- 절차적 장면 생성 (랜덤 생성)
- 사용자 업로드 장면 (GLB 드래그앤드롭)
- 모바일/태블릿 지원
- 14개 모델 모두 MVP에서 구현 (스펙은 등록하되 시뮬은 대표 4개만)
- 정량적 검증(실제 하드웨어 출력과의 수치 일치) — 이건 "체감" 도구이지 캘리브레이션 도구가 아님
- 녹화·공유·인게이지먼트 기능

---

## Acceptance Criteria

- [ ] Chrome/Safari 데스크톱에서 index URL 접속 시 5초 이내 첫 장면이 로드되어 조작 가능
- [ ] WASD 키 이동 + 마우스 드래그 시점 회전이 3-4개 프리셋 장면 모두에서 동작
- [ ] 헤더/사이드바 드롭다운에서 4개 라이다 모델 중 택1 → 점군이 리로드 없이 즉시 교체
- [ ] 선택된 라이다의 스펙 패널(FoV, 감지거리, 각 분해능, 프레임레이트) 항시 표시
- [ ] 점군이 아래 4가지 특성을 **시각적으로 구분 가능**하게 반영:
  - FoV (원뿔/반구 경계 — 경계 바깥은 점 없음)
  - 감지 거리 (최대 거리 이후 점 없음)
  - 각 분해능 (해상도가 높을수록 점군 밀도 가시적으로 증가)
  - 프레임레이트 (update rate가 화면 갱신에 반영; 프레임레이트 낮은 모델은 저속 갱신 체감)
- [ ] 2020년 이후 MacBook Air(또는 동급)에서 모든 4개 모델 × 모든 3-4개 장면 조합에서 **평균 30 fps 이상** 유지
- [ ] 라이다 위치는 사용자 카메라 위치와 동기화 (지면에서 일정 높이 오프셋, 예: 1.2m)
- [ ] 스펙 소스는 `SOSLAB_LiDAR_제품_정리.md` 기반 JSON 스펙 카드로 단일 진실 출처 유지
- [ ] 10개 미지원 모델은 드롭다운에 `(준비중)` 라벨로 노출되나 선택 불가 또는 스펙만 표시

---

## Technical Context

### 점군 생성 접근법 (권장)
**GPU depth sampling** — 성능과 구현 난이도의 균형:

1. 매 프레임 카메라 위치(라이다 위치 = 카메라 위치)에서 라이다 FoV와 동일한 frustum/cubemap depth render target에 장면을 렌더링
2. Depth 값을 각 픽셀의 ray 방향과 곱해 3D 포인트 좌표로 복원
3. 각 분해능만큼 픽셀을 샘플링 (고해상도 모델 = 많이, 저해상도 = 듬성듬성)
4. 복원된 포인트를 `THREE.Points` 지오메트리에 매 프레임 업로드

**대안**: CPU raycaster 반복 — 정확하지만 해상도 × 프레임레이트에서 급격히 느려짐. 저해상도 라이다(GL-5)에만 허용.

### 라이브러리 선정
- **React Three Fiber** (권장) — React 컴포넌트 모델로 UI(드롭다운/스펙 패널)와 3D 장면이 한 프레임워크 안에서 깔끔하게 통합
- **drei** — Helpers, 컨트롤, Stats
- **leva** — 디버그 컨트롤 패널
- **Vite** — 번들러 (Three.js tree-shaking 잘 됨)

### 디렉토리 구조 (제안)
```
src/
  scenes/              # GLB 로더 + 각 프리셋 장면 정의
    intersection.tsx
    parking.tsx
    office.tsx
    warehouse.tsx
  lidars/
    specs.json         # 14개 전 모델 스펙
    ML-A-60.ts         # MVP 4개 모델의 시뮬 파라미터
    ML-U-190.ts
    SL-U-Fine.ts
    GL-5.ts
  simulation/
    depthSampler.ts    # GPU depth → point cloud 변환
    pointCloudMesh.tsx # THREE.Points 래퍼
  ui/
    LidarSelector.tsx
    SpecPanel.tsx
    SceneSelector.tsx
  App.tsx
public/
  models/              # GLB 장면 에셋
```

---

## Ontology (Key Entities)

| Entity | Type | Fields | Relationships |
|--------|------|--------|---------------|
| **LiDAR** | core domain | model, fovH, fovV, rangeMax, angResH, angResV, fps | has-a Position; attached-to Viewer |
| **PresetScene** | core domain | id, gltfPath, spawnPoints, navBounds | contains Viewer; contains Obstacles |
| **Viewer** | core domain | position, rotation, moveSpeed, eyeHeight | hosts LiDAR; navigates PresetScene |
| **PointCloud** | core domain | points[], maxPoints, colorMap | generated-by LiDAR; rendered-in Scene |
| **Ray/Hit** | supporting | origin, direction, hitPoint, distance | aggregates-into PointCloud |
| **SpecPanel** | supporting UI | model, fields[], i18n | reflects-selected LiDAR |

### Ontology Convergence

| Round | Entity Count | New | Changed | Stable | Stability Ratio |
|-------|-------------:|----:|--------:|-------:|----------------:|
| 1 | 4 (LiDAR, Scene, Viewer, Detection) | 4 | - | - | N/A |
| 2 | 4 | 0 | 0 | 4 | 100% |
| 3 | 5 (+PointCloud, Detection→Ray/Hit) | 0 | 1 | 4 | 80% |
| 4 | 6 (+SpecPanel; Scene→PresetScene) | 1 | 1 | 4 | 83% |
| 5 | 6 | 0 | 0 | 6 | 100% |
| 6 | 6 | 0 | 0 | 6 | 100% |

→ 3 라운드 연속 동일 → 도메인 모델 수렴 완료.

---

## Assumptions Exposed & Resolved

| Assumption | Challenge | Resolution |
|------------|-----------|------------|
| "라이다 시뮬 = 정적 FoV 시각화" | 4개 본질 옵션 제시 → 워크스루 선택 | 인터랙티브 1인칭 워크스루 |
| "가벼운 = 모든 플랫폼" | 웹/데스크톱/노트북/모바일 분기 | 웹 브라우저 데스크톱 1종으로 축소 |
| "FoV 볼륨으로 충분" | FoV/포인트/둘 다 중 선택 | 포인트 클라우드만 (모든 특성이 시각에 반영됨) |
| "랜덤 장소" = 절차적 생성 | Contrarian 반대 방향 제시 | 3-4개 프리셋으로 축소 (난이도·품질 동시 확보) |
| "14개 모델 전부 구현" | Simplifier: 대비 극대화 3-4개면 충분 | MVP 4개 + 나머지 10개는 스펙만 등록 |

---

## Interview Transcript

<details>
<summary>전체 Q&A (6 rounds)</summary>

### Round 1 — Goal: 시뮬레이션의 본질
**Q:** 이 3D 시뮬레이션의 핵심은 무엇을 보여주는 것인가요?
**A:** 인터랙티브 워크스루
**Ambiguity:** 70.5% (Goal 0.55, Constraints 0.10, Criteria 0.15)

### Round 2 — Constraints: 플랫폼
**Q:** "가벼운 3D 모델"이라 하셨는데 어디서 돌아가야 하나요?
**A:** 웹 브라우저
**Ambiguity:** 61.5% (Goal 0.55, Constraints 0.40, Criteria 0.15)

### Round 3 — Goal: 시각화 방식
**Q:** 워크스루 중에 화면에 실제로 뭐가 그려져야 체감되나요?
**A:** 포인트 클라우드만
**Ambiguity:** 49.5% (Goal 0.85, Constraints 0.40, Criteria 0.15)

### Round 4 — Contrarian: 장면 전략
**Q:** "랜덤한 장소"가 정말 필요한지, 3-4 프리셋이면 충분한지?
**A:** 3-4개 프리셋 장면
**Ambiguity:** 41.5% (Goal 0.90, Constraints 0.60, Criteria 0.15)

### Round 5 — Success Criteria: 완성 순간
**Q:** 어떤 장면에서 "이게 내가 원하던 거"라고 확신할까요?
**A:** 자유로운 워크스루 + 라이다별 포인트 클라우드 실시간
**Ambiguity:** 24.2% (Goal 0.92, Constraints 0.60, Criteria 0.70)

### Round 6 — Simplifier: 라이다 범위
**Q:** 14개 모두 필수인가, 대표 3-4개로 충분한가?
**A:** 대표 4개 + 나중에 확장
**Ambiguity:** 9.5% ✅ (Goal 0.95, Constraints 0.85, Criteria 0.90)

</details>

---

## Challenge Modes Used
- Round 4: Contrarian ✅
- Round 6: Simplifier ✅
- Ontologist: 미사용 (ambiguity가 round 6에 threshold 이하로 떨어져 불필요)

---

## Next Steps (Execution Bridge)

Spec 완성. 다음 단계 선택 필요:
1. **Ralplan → Autopilot** (권장): Planner/Architect/Critic 합의로 설계 검증 후 자동 실행
2. **Autopilot 단독**: Ralplan 건너뛰고 자동 실행
3. **Ralph**: 완료까지 반복 루프
4. **Team**: N개 병렬 에이전트로 최대 속도
5. **추가 면접**: 잔여 모호성(프레임레이트 수치 등) 더 줄이기
