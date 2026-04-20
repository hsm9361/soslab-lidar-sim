# SOSLAB LiDAR Web Simulator

웹 브라우저에서 SOSLAB LiDAR 제품군의 특성별 포인트 클라우드를 실시간으로 체감할 수 있는 인터랙티브 시뮬레이터.

3-4개의 가벼운 프리셋 장면(도심 교차로, 주차장, 실내 사무실, 창고)을 WASD + 마우스로 자유롭게 워크스루하면서, 드롭다운에서 라이다 모델을 바꾸면 **FoV · 감지거리 · 각 분해능 · 프레임레이트** 특성이 포인트 클라우드의 모양/밀도/범위 변화로 즉시 보입니다.

## MVP 지원 모델 (4)

| 모델 | 특성 |
|------|------|
| **ML-A (60)** | 자동차용 장거리·좁은 시야 (가장 멀리 "찌르는" 점군) |
| **ML-U (190)** | 190° 반구형 초광각 (거의 전방위로 퍼지는 점군) |
| **SL-U (Fine)** | 0.05° 초고해상도 (조밀하게 밀도 높은 점군) |
| **GL-5** | 2D 270° 평면 스캔 (단일 평면 원형 링 점군) |

나머지 10개 모델(ML-X 80/120, ML-XL, ML-XC, ML-XR, SL-U Range, ML-A 160, ML-U 140, GL-320, GL-310)은 스펙 JSON에 등록되어 드롭다운에 `(준비중)` 라벨로 노출됩니다.

## 기술 스택

- **Vite 5** — 번들러
- **React 18 + TypeScript 5**
- **three.js 0.168** — WebGL2 3D 엔진
- **@react-three/fiber 8.17** — React 렌더러
- **@react-three/drei 9.114** — R3F 헬퍼(PointerLockControls, Stats)
- **leva 0.9** — 개발용 컨트롤 패널
- **three-mesh-bvh 0.7** — RingSampler(2D) 레이캐스트 가속

## 개발

```bash
npm install         # 의존성 설치
npm run dev         # 개발 서버 (http://127.0.0.1:5173)
npm run build       # 프로덕션 번들 (dist/)
npm run preview     # 빌드 결과 미리보기
npm run lint        # ESLint
npm run typecheck   # tsc --noEmit
```

Node.js **18.17 이상**이 필요합니다.

### E2E 테스트 모드

Playwright 등 자동화에서 PointerLock이 동작하지 않으므로, `.env.e2e`의 `VITE_E2E=true`를 사용해 raw `mousemove` 로 전환합니다.

```bash
VITE_E2E=true npm run dev    # E2E 모드로 개발 서버 실행
```

## 조작

| 키/입력 | 동작 |
|---------|------|
| W / A / S / D | 전/좌/후/우 이동 (3.0 m/s 보행 속도) |
| 마우스 드래그 | 시점 회전 (클릭으로 PointerLock 잠금) |
| Esc | PointerLock 해제 |

카메라(=라이다)는 지면에서 **1.2 m** 고정 높이(eye-height)에서 움직입니다.

## Acceptance Criteria (요약)

- Chrome/Safari 데스크톱에서 5초 이내 첫 장면 로드
- WASD + 마우스가 4개 프리셋 장면 모두에서 동작
- 드롭다운에서 라이다 선택 시 리로드 없이 즉시 점군 교체
- 선택 라이다의 FoV/감지거리/각 분해능/프레임레이트 패널 상시 표시
- 점군이 FoV, 감지거리, 각 분해능, 프레임레이트 4가지 특성을 시각적으로 구분
- 2020년 이후 MacBook Air에서 모든 4 × 4 조합에서 평균 30 fps 이상

전체 AC는 `.omc/specs/deep-interview-lidar-sim.md` 참고.

## 소스 스펙

라이다 스펙의 단일 진실 출처는 루트의 `SOSLAB_LiDAR_제품_정리.md` 이며, `src/lidars/specs.json` 으로 코드에 임베드됩니다.
