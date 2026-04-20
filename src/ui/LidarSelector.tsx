import specs from '../lidars/specs.json'
import type { LidarSpec } from '../types'

interface Props {
  value: string
  onChange: (id: string) => void
}

const containerStyle: React.CSSProperties = {
  position: 'absolute',
  top: 16,
  left: 16,
  zIndex: 10,
  backgroundColor: 'rgba(0, 0, 0, 0.6)',
  backdropFilter: 'blur(8px)',
  border: '1px solid rgba(255, 255, 255, 0.1)',
  borderRadius: 8,
  padding: '12px 14px',
  width: 240,
  fontFamily: "'Noto Sans KR', system-ui, sans-serif",
}

const labelStyle: React.CSSProperties = {
  display: 'block',
  color: '#aaa',
  fontSize: 11,
  marginBottom: 6,
  letterSpacing: 0.3,
}

const selectStyle: React.CSSProperties = {
  width: '100%',
  backgroundColor: 'rgba(0, 0, 0, 0.5)',
  color: '#f0f0f0',
  border: '1px solid rgba(255, 255, 255, 0.15)',
  borderRadius: 4,
  padding: '5px 8px',
  fontSize: 13,
  cursor: 'pointer',
  outline: 'none',
  fontFamily: "'Noto Sans KR', system-ui, sans-serif",
}

const allSpecs = specs as LidarSpec[]
const specs3d = allSpecs.filter((s) => s.kind === '3d')
const specs2d = allSpecs.filter((s) => s.kind === '2d')

export default function LidarSelector({ value, onChange }: Props) {
  return (
    <div style={containerStyle}>
      <label style={labelStyle}>LiDAR 모델</label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        style={selectStyle}
      >
        <optgroup label="3D LiDAR">
          {specs3d.map((spec) => (
            <option key={spec.id} value={spec.id} disabled={!spec.supported}>
              {spec.supported ? spec.displayName : `${spec.displayName} (준비중)`}
            </option>
          ))}
        </optgroup>
        <optgroup label="2D LiDAR">
          {specs2d.map((spec) => (
            <option key={spec.id} value={spec.id} disabled={!spec.supported}>
              {spec.supported ? spec.displayName : `${spec.displayName} (준비중)`}
            </option>
          ))}
        </optgroup>
      </select>
    </div>
  )
}
