import animatedFire from '../../assets/animated-emoji/1f525.webp'
import './StreakFlame.css'

export default function StreakFlame({ size = 24, pulseKey }) {
  return <span key={pulseKey ?? 'idle'} aria-hidden="true" style={{ width: size, height: size, fontSize: size }}
    className={`streak-flame-wrap ${pulseKey ? 'streak-flame-turn' : ''}`}>
    <img src={animatedFire} alt="" width={size} height={size} className="streak-flame" />
    <span className="streak-flame-static">🔥</span>
  </span>
}
