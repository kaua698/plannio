import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { expect, test, vi } from 'vitest';
import PaginaInicial from '../PaginaInicial.jsx';
import { Marca } from '../parts.jsx';

vi.mock('./personalizar.js', async (original) => {
  const real = await original();
  return {
    ...real,
    IMAGENS: {
      ...real.IMAGENS,
      logo: { caminho: '/imagens/logo.png', descricao: 'Plannio' },
      fundoHero: { caminho: '/imagens/fundo.jpg' },
    },
  };
});

test('com caminho preenchido, o logo vira imagem', () => {
  const { container } = render(<Marca />);
  const img = container.querySelector('img');
  expect(img).toHaveAttribute('src', '/imagens/logo.png');
  expect(img).toHaveAttribute('alt', 'Plannio');
  expect(container.querySelector('svg')).toBeNull();
});

test('com caminho preenchido, a imagem de fundo aparece no topo da página', () => {
  const { container } = render(<MemoryRouter><PaginaInicial pronto /></MemoryRouter>);
  expect(container.querySelector('.lp-hero-img')).toHaveAttribute('src', '/imagens/fundo.jpg');
});

test('as capturas vêm em AVIF e WebP, em 640 e 1280 px, com o JPEG como reserva e carregamento sob demanda', async () => {
  const { Demonstracao } = await import('../parts.jsx');
  const { container } = render(<Demonstracao />);
  const picture = container.querySelector('.lp-demo-tela picture');
  expect(picture).not.toBeNull();
  const fontes = [...picture.querySelectorAll('source')].map((s) => [s.getAttribute('type'), s.getAttribute('srcset')]);
  expect(fontes).toEqual([
    ['image/avif', '/imagens/demo-hoje-640.avif 640w, /imagens/demo-hoje.avif 1280w'],
    ['image/webp', '/imagens/demo-hoje-640.webp 640w, /imagens/demo-hoje.webp 1280w'],
  ]);
  const img = picture.querySelector('img');
  expect(img).toHaveAttribute('src', '/imagens/demo-hoje.jpg');
  expect(img).toHaveAttribute('loading', 'lazy');
  expect(img).toHaveAttribute('decoding', 'async');
  expect(picture.querySelector('source').getAttribute('sizes')).toBe('(max-width: 767px) 640px, min(1180px, 100vw)');
});
