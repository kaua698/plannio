import { useAnimacao } from '../lib/motion.js';

// Anel de progresso: `fracao` de 0 a 1 é o quanto já foi preenchido. O anel se desenha ao aparecer.
export default function Ring({ fracao, size = 120, espessura = 10, children, label }) {
  const r = (size - espessura) / 2;
  const volta = 2 * Math.PI * r;
  const f = Math.max(0, Math.min(1, fracao));
  const arco = useAnimacao((el, g) => {
    g.from(el, { strokeDashoffset: volta, duration: 0.9, ease: 'power3.out' });
  }, []);
  return (
    <div className="ring" style={{ width: size, height: size }} role={label ? 'img' : undefined} aria-label={label}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--well)" strokeWidth={espessura} />
        <circle ref={arco} cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--accent)" strokeWidth={espessura} strokeLinecap="round"
          strokeDasharray={volta} strokeDashoffset={volta * (1 - f)} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      </svg>
      {children && <div className="ring-centro">{children}</div>}
    </div>
  );
}
