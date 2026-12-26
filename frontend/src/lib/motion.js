import { useEffect, useRef } from 'react';
import gsap from 'gsap';

// Animações do aplicativo com o núcleo do GSAP (sem plugins, para pesar pouco).
// Quem pediu menos movimento no sistema vê o estado final direto.
export const reduzMovimento = () => typeof window === 'undefined' || !window.matchMedia
  || window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Roda uma animação depois de montar ou quando `deps` mudam, e desfaz ao sair.
export function useAnimacao(fn, deps) {
  const ref = useRef(null);
  useEffect(() => {
    if (!ref.current || reduzMovimento()) return undefined;
    const ctx = gsap.context(() => fn(ref.current, gsap), ref);
    return () => ctx.revert();
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
  return ref;
}

// Número que sobe de 0 até o valor (ofensiva, percentuais). O texto final já está no HTML, para leitores de tela e testes.
export function useContador(valor) {
  return useAnimacao((el, g) => {
    const alvo = { n: 0 };
    g.to(alvo, { n: valor, duration: 0.8, ease: 'power2.out', onUpdate: () => { el.textContent = String(Math.round(alvo.n)); } });
  }, [valor]);
}
