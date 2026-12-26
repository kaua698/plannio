import { Link } from 'react-router-dom';
import { formatMinutes } from '../lib/time.js';

// Cards da coluna da direita em Hoje: prioridades do ritual, revisões de estudo, sequências e a revisão da semana.

export function PrioritiesCard({ note, activities, onPlan, onToggle }) {
  const porId = new Map(activities.map((a) => [a.id, a]));
  const lista = (note?.priorities || []).map((id) => porId.get(id)).filter(Boolean);
  return (
    <section className="card prioridades" aria-label="Prioridades de hoje">
      <div className="card-head"><h2>Prioridades de hoje</h2>{lista.length > 0 && <button type="button" className="link-btn small-text" onClick={onPlan}>Mudar</button>}</div>
      {lista.length === 0 ? (
        <>
          <p className="soft small-text">Escolha até 3. Se o dia apertar, são as que você garante.</p>
          <button type="button" className="btn small" onClick={onPlan}>Planejar o dia</button>
        </>
      ) : (
        <ul className="plain-list">
          {lista.map((a) => (
            <li key={a.id}>
              <label className={`step${a.status === 'DONE' ? ' feita' : ''}`}>
                <input type="checkbox" checked={a.status === 'DONE'} onChange={() => onToggle(a)} />
                <span>{a.name} <span className="soft mono small-text">{formatMinutes(a.startMinutes)}</span></span>
              </label>
            </li>
          ))}
        </ul>
      )}
      {note?.intention && <p className="intencao">“{note.intention}”</p>}
    </section>
  );
}

export function ReviewsCard({ reviews, onAnswer }) {
  if (!reviews?.length) return null;
  return (
    <section className="card" aria-label="Revisões de hoje">
      <div className="card-head"><h2>Revisões de hoje</h2><Link className="small-text" to="/estudos">Ver estudos</Link></div>
      <ul className="plain-list revisoes">
        {reviews.slice(0, 3).map((r) => (
          <li key={r.id} aria-label={r.topic}>
            <span><b>{r.topic}</b><small className="soft">{r.subject} · revisão {r.step} de {r.steps}</small></span>
            <span className="row-gap">
              <button type="button" className="ghost small" onClick={() => onAnswer(r, 'OK')}>Acertei</button>
              <button type="button" className="ghost small" onClick={() => onAnswer(r, 'HARD')}>Errei</button>
            </span>
          </li>
        ))}
      </ul>
      {reviews.length > 3 && <p className="soft small-text">e mais {reviews.length - 3} em Estudos</p>}
      <p className="soft small-text">Teste a memória com questões, em vez de reler.</p>
    </section>
  );
}

export function ChainsCard({ chains, onToggle }) {
  if (!chains?.length) return null;
  return (
    <section className="card" aria-label="Sequências">
      <div className="card-head"><h2>Sequências</h2><Link className="small-text" to="/repeticoes">Editar</Link></div>
      <ul className="plain-list">
        {chains.map((c) => (
          <li key={c.id}>
            <label className={`step${c.doneToday ? ' feita' : ''}`}>
              <input type="checkbox" checked={c.doneToday} onChange={() => onToggle(c)} />
              <span>Depois de {c.anchor}: {c.action}</span>
            </label>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function WeekReviewCard() {
  return (
    <section className="card close-day" aria-label="Revisão da semana">
      <span><b>Fim de semana</b><br /><span className="soft">Veja como foi e ajuste a próxima.</span></span>
      <Link className="ghost small" to="/revisao-semana">Revisar a semana</Link>
    </section>
  );
}
