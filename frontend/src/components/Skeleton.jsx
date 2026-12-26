// Esqueletos de carregamento: blocos no formato do conteúdo real, para a tela não pular quando os dados chegam.
// O leitor de tela ouve só o rótulo; os blocos ficam escondidos dele.
export function Skeleton({ label, className = '', children }) {
  return (
    <div role="status" aria-label={label} aria-busy="true">
      <span className="sr-only">{label}…</span>
      <div className={`skel-area ${className}`} aria-hidden="true">{children}</div>
    </div>
  );
}

export const Bone = ({ w = '100%', h = 12, r }) => <span className="skel" style={{ width: w, height: h, borderRadius: r }} />;

// Linhas como as das listas (horário à esquerda, bloco da atividade à direita).
export function SkeletonRows({ rows = 4, time = true }) {
  return Array.from({ length: rows }, (_, i) => (
    <div className="skel-row" key={i}>
      {time && <Bone w={42} h={12} />}
      <span className="skel-block"><Bone w={`${60 - (i % 3) * 12}%`} h={12} /><Bone w="34%" h={10} /></span>
    </div>
  ));
}

// Itens com nome à esquerda e botões à direita (categorias, histórico).
export function SkeletonItems({ rows = 3 }) {
  return Array.from({ length: rows }, (_, i) => (
    <div className="skel-item" key={i}>
      <span className="skel-block"><Bone w={`${48 - (i % 2) * 14}%`} h={13} /><Bone w="28%" h={10} /></span>
      <Bone w={84} h={28} r={4} />
    </div>
  ));
}
