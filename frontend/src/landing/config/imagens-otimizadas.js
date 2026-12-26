// Capturas que já têm versões leves em frontend/public/imagens: AVIF e WebP em 1280 e 640 px, e JPEG em 640 px.
// Ao trocar ou incluir uma captura, gere essas versões com o mesmo nome (veja "Imagens" no README) e liste aqui.
// Uma captura fora desta lista continua funcionando, só que no JPEG original.
export const CAPTURAS_OTIMIZADAS = new Set([
  '/imagens/demo-hoje.jpg', '/imagens/demo-planejar.jpg', '/imagens/demo-semana.jpg', '/imagens/demo-repeticoes.jpg',
  '/imagens/demo-progresso.jpg', '/imagens/demo-configuracoes.jpg',
]);

// Largura em que a captura aparece: 640 px no celular (ela rola de lado) e até 1180 px no computador.
export const TAMANHOS_CAPTURA = '(max-width: 767px) 640px, min(1180px, 100vw)';

export function versoesDaCaptura(caminho) {
  if (!CAPTURAS_OTIMIZADAS.has(caminho)) return null;
  const base = caminho.replace(/\.jpg$/, '');
  const par = (ext) => `${base}-640.${ext} 640w, ${base}.${ext} 1280w`;
  return { avif: par('avif'), webp: par('webp'), jpg: `${base}-640.jpg 640w, ${caminho} 1280w` };
}
