interface SceneItem {
  id: string
  displayName: string
}

interface Props {
  value: string
  onChange: (id: string) => void
  scenes: SceneItem[]
}

const containerStyle: React.CSSProperties = {
  position: 'absolute',
  right: 16,
  top: 16,
  zIndex: 10,
  backgroundColor: 'rgba(0, 0, 0, 0.6)',
  backdropFilter: 'blur(8px)',
  border: '1px solid rgba(255, 255, 255, 0.1)',
  borderRadius: 8,
  padding: '12px 14px',
  width: 180,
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

export default function SceneSelector({ value, onChange, scenes }: Props) {
  return (
    <div style={containerStyle}>
      <label style={labelStyle}>장면</label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        style={selectStyle}
      >
        {scenes.map((scene) => (
          <option key={scene.id} value={scene.id}>
            {scene.displayName}
          </option>
        ))}
      </select>
    </div>
  )
}
