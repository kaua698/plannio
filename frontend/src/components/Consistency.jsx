import { useAnimacao } from '../lib/motion.js';

const NIVEL = (d) => {
  if (!d.total) return 0;
  const p = d.done / d.total;
  return p >= 1 ? 4 : p >= 0.66 ? 3 : p >= 0.33 ? 2 : 1;
};
const DESCRICAO = ['nada planejado', 'pouco cumprido', 'parte cumprida', 'quase tudo', 'dia completo'];
const PERIODOS = [['morning', 'Manhã'], ['afternoon', 'Tarde'], ['night', 'Noite']];

// Mapa de constância: um quadrado por dia, mais forte quanto mais do planejado foi feito. Aparece em cascata.
export function ConsistencyMap({ days }) {
  const ref = useAnimacao((el, g) => {
    g.from(el.querySelectorAll('li'), { opacity: 0, scale: 0.4, duration: 0.35, ease: 'power2.out', stagger: { each: 0.0025, from: 'end' } });
  }, [days.length]);
  return (
    <section className="card mapa" aria-label="Mapa de constância">
      <div className="card-head"><h2>Mapa de constância</h2><span className="soft small-text">Cada quadrado é um dia. Mais forte, mais do planejado você fez.</span></div>
      <div className="mapa-rolagem">
        <ol ref={ref} className="mapa-grade">
          {days.map((d) => {
            const desc = d.shielded ? 'escudo usado' : d.total ? `${d.done} de ${d.total} (${DESCRICAO[NIVEL(d)]})` : DESCRICAO[0];
            return <li key={d.date} className={`n${NIVEL(d)}${d.shielded ? ' escudo' : ''}`} aria-label={`${d.date}: ${desc}`} title={`${d.date}: ${desc}`} />;
          })}
        </ol>
      </div>
      <div className="mapa-legenda soft small-text" aria-hidden="true">
        Menos {[0, 1, 2, 3, 4].map((n) => <i key={n} className={`n${n}`} />)} Mais <i className="n0 escudo" /> Escudo usado
      </div>
    </section>
  );
}

export function BestHours({ periods }) {
  const lista = PERIODOS.filter(([k]) => periods[k] != null);
  const melhor = [...lista].sort((a, b) => periods[b[0]] - periods[a[0]])[0];
  return (
    <section className="card" aria-label="Seus melhores horários">
      <h2>Seus melhores horários</h2>
      {lista.length === 0 && <p className="soft small-text">Ainda sem dados das últimas 4 semanas.</p>}
      {lista.map(([k, nome]) => (
        <div className="goal" key={k}>
          <div className="goal-head"><b>{nome}</b><span className="soft mono">{periods[k]}%</span></div>
          <div className="bar"><i style={{ width: `${periods[k]}%` }} /></div>
        </div>
      ))}
      {melhor && <p className="soft small-text">Coloque o mais difícil de {melhor[1].toLowerCase()}: é quando você mais cumpre.</p>}
    </section>
  );
}

export function Habits({ habits }) {
  return (
    <section className="card" aria-label="Rumo ao automático">
      <h2>Rumo ao automático</h2>
      <p className="soft small-text">Em média, um hábito leva 66 dias para ficar automático. Falhar um dia não desfaz o caminho.</p>
      {habits.length === 0 && <p className="soft small-text">Crie uma repetição para acompanhar aqui.</p>}
      <ul className="plain-list habitos">
        {habits.map((h) => (
          <li key={h.id ?? h.name}>
            <span>{h.name}</span>
            {h.automatic ? <span className="chip status-done">automático</span> : <span className="soft mono">{h.doneDays} / {h.goal}</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}
