import type { LidarSpec } from '../types'

interface Props {
  spec: LidarSpec
}

const containerStyle: React.CSSProperties = {
  position: 'absolute',
  right: 16,
  top: 80,
  zIndex: 10,
  backgroundColor: 'rgba(0, 0, 0, 0.6)',
  backdropFilter: 'blur(8px)',
  border: '1px solid rgba(255, 255, 255, 0.1)',
  borderRadius: 8,
  padding: '14px 16px',
  width: 280,
  fontFamily: "'Noto Sans KR', system-ui, sans-serif",
  color: '#f0f0f0',
}

const titleStyle: React.CSSProperties = {
  fontSize: 18,
  fontWeight: 700,
  color: '#f0f0f0',
  marginBottom: 10,
  letterSpacing: 0.5,
}

const rowStyle: React.CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'baseline',
  marginBottom: 5,
  fontSize: 13,
}

const keyStyle: React.CSSProperties = {
  color: '#aaa',
  flexShrink: 0,
  marginRight: 8,
}

const valStyle: React.CSSProperties = {
  color: '#00ff88',
  textAlign: 'right',
  fontVariantNumeric: 'tabular-nums',
}

const descStyle: React.CSSProperties = {
  marginTop: 10,
  fontSize: 11,
  color: '#aaa',
  fontStyle: 'italic',
  lineHeight: 1.5,
  display: '-webkit-box',
  WebkitLineClamp: 3,
  WebkitBoxOrient: 'vertical',
  overflow: 'hidden',
}

const dividerStyle: React.CSSProperties = {
  borderColor: 'rgba(255, 255, 255, 0.1)',
  borderStyle: 'solid',
  borderWidth: 0,
  borderTopWidth: 1,
  marginTop: 10,
  marginBottom: 10,
}

export default function SpecPanel({ spec }: Props) {
  const is2d = spec.kind === '2d'

  const fovLabel = is2d
    ? `${spec.fovH_deg}°`
    : `${spec.fovH_deg}° × ${spec.fovV_deg}°`

  const angResLabel = is2d
    ? `${spec.angResH_deg}°`
    : `${spec.angResH_deg}° × ${spec.angResV_deg}°`

  const fpsLabel =
    spec.fpsMax != null
      ? `${spec.fps}–${spec.fpsMax} fps`
      : `${spec.fps} fps`

  return (
    <div style={containerStyle}>
      <div style={titleStyle}>{spec.displayName}</div>
      <hr style={dividerStyle} />
      <div style={rowStyle}>
        <span style={keyStyle}>FoV</span>
        <span style={valStyle}>{fovLabel}</span>
      </div>
      <div style={rowStyle}>
        <span style={keyStyle}>감지거리</span>
        <span style={valStyle}>{spec.rangeMax_m}m 이상</span>
      </div>
      <div style={rowStyle}>
        <span style={keyStyle}>각 분해능</span>
        <span style={valStyle}>{angResLabel}</span>
      </div>
      <div style={rowStyle}>
        <span style={keyStyle}>프레임레이트</span>
        <span style={valStyle}>{fpsLabel}</span>
      </div>
      <div style={descStyle}>{spec.positioning}</div>
    </div>
  )
}
