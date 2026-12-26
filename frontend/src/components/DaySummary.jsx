import { categoryStyle } from '../lib/categories.js';
import { freeSlots, resumoDoDia } from '../lib/daySummary.js';
import { formatDuration, formatRange } from '../lib/time.js';

// Painel ao lado da lista em Planejar: quanto do dia está ocupado, os horários livres e onde a semana está atrasada.
export default function DaySummary({ acts, categories, inicio, fim, atrasada, podeUsar, onUsar }) {
  const r = resumoDoDia(acts, categories, inicio, fim);
  const livres = freeSlots(acts, inicio, fim);
  const total = Math.max(1, r.ocupado + r.livre);
  return (
    <aside className="dia-resumo" aria-label="Resumo do dia">
      <section className="card">
        <h2>Resumo do dia</h2>
        <div className="resumo-numeros">
          <div><small>Ocupado</small><b>{formatDuration(r.ocupado)}</b></div>
          <div><small>Livre</small><b className="livre">{formatDuration(r.livre)}</b></div>
        </div>
        {r.categorias.length > 0 && (
          <>
            <div className="resumo-barra" role="img" aria-label={r.categorias.map((c) => `${c.nome} ${formatDuration(c.minutos)}`).join(', ')}>
              {r.categorias.map((c) => <span key={c.nome} style={{ ...categoryStyle(c.cor), width: `${(c.minutos / total) * 100}%` }} />)}
            </div>
            <ul className="resumo-legenda">
              {r.categorias.map((c) => <li key={c.nome} style={categoryStyle(c.cor)}>{c.nome} {formatDuration(c.minutos)}</li>)}
            </ul>
          </>
        )}
      </section>
      <section className="card">
        <h2>Horários livres</h2>
        {livres.length === 0 && <p className="soft small-text">Nenhum intervalo de 30 minutos ou mais.</p>}
        <ul className="plain-list livres">
          {livres.slice(0, 5).map((l) => (
            <li key={l.start}>
              <span className="mono">{formatRange(l.start, l.end)}</span>
              {podeUsar && <button type="button" className="ghost small" aria-label={`Usar ${formatRange(l.start, l.end)}`} onClick={() => onUsar({ startMinutes: l.start, endMinutes: Math.min(l.end, l.start + 60) })}>Usar</button>}
            </li>
          ))}
        </ul>
      </section>
      {atrasada && podeUsar && livres.length > 0 && (
        <section className="card sugestao" aria-label="Sugestão">
          <h2>Sugestão</h2>
          <p>{atrasada.label} está {formatDuration(atrasada.faltam)} atrás da meta da semana. Que tal um bloco às {formatRange(livres[0].start, Math.min(livres[0].end, livres[0].start + 60)).split(' às ')[0]}?</p>
          <button type="button" className="btn small" onClick={() => onUsar({ startMinutes: livres[0].start, endMinutes: Math.min(livres[0].end, livres[0].start + 60), categoryId: atrasada.id, name: atrasada.label })}>Adicionar bloco</button>
        </section>
      )}
    </aside>
  );
}
