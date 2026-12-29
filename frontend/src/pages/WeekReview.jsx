import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api.js';
import { useNow } from '../lib/useNow.js';
import { addDays, mondayOf, rangeLabel, weekdayName, weekdayShort } from '../lib/dates.js';
import { formatDuration } from '../lib/time.js';
import { useAnimacao } from '../lib/motion.js';
import { Skeleton, SkeletonItems } from '../components/Skeleton.jsx';

const PERIODO = { morning: 'manhãs', afternoon: 'tardes', night: 'noites' };
const nomeDia = (date) => weekdayName(date).replace('-feira', '');

// Revisão da semana: como foi, o que deu certo, o que travou, uma reflexão e ajustes para a próxima.
export default function WeekReview() {
  const now = useNow();
  const navigate = useNavigate();
  // No fim de semana, revisa a semana atual; nos outros dias, a anterior, que já terminou.
  const [weekStart, setWeekStart] = useState(() => {
    const seg = mondayOf(now.date);
    return [0, 6].includes(new Date(`${now.date}T12:00:00`).getDay()) ? seg : addDays(seg, -7);
  });
  const [dados, setDados] = useState(null);
  const [erro, setErro] = useState('');
  const [reflexao, setReflexao] = useState('');
  const [salvo, setSalvo] = useState('');

  const pedido = useRef(0);
  const load = useCallback(async () => {
    const vez = ++pedido.current;
    try {
      const r = await api('/week-review', { query: { weekStart, today: now.date } });
      if (vez !== pedido.current) return;
      setDados(r); setReflexao(r.reflection || ''); setErro(''); setSalvo('');
    } catch (e) { setErro(e.message); }
  }, [weekStart, now.date]);
  useEffect(() => { load(); }, [load]);

  const barras = useAnimacao((el, g) => {
    g.from(el.querySelectorAll('.rs-barra i'), { scaleY: 0, transformOrigin: 'bottom', duration: 0.6, ease: 'power3.out', stagger: 0.05 });
  }, [dados?.weekStart]);

  const salvar = async () => {
    try {
      await api(`/days/${dados.reflectionDate}/note`, { method: 'PATCH', body: { weekReflection: reflexao } });
      setSalvo('Reflexão salva.');
    } catch (e) { setErro(Object.values(e.fields || {})[0] || e.message); }
  };
  const planejar = (g) => navigate('/planejar', { state: { date: addDays(weekStart, 7), item: { name: g.label, categoryId: g.categoryId, estimatedMinutes: 90 } } });

  const descricao = dados ? dados.byDay.map((d) => `${weekdayShort(d.date)} ${d.percent == null ? 'sem dados' : `${d.percent}%`}`).join(', ') : '';
  return (
    <section>
      <div className="head">
        <div>
          <small>Revisão da semana · {rangeLabel(weekStart, addDays(weekStart, 6))}</small>
          <h1>{dados ? (dados.percent == null ? 'Nada planejado nesta semana' : `Você cumpriu ${dados.percent}% da semana`) : 'Revisão da semana'}</h1>
        </div>
        <div className="row-gap">
          <button type="button" className="ghost" onClick={() => setWeekStart(addDays(weekStart, -7))}>Anterior</button>
          <button type="button" className="ghost" disabled={addDays(weekStart, 7) > now.date} onClick={() => setWeekStart(addDays(weekStart, 7))}>Próxima</button>
        </div>
      </div>
      {erro && <p className="error" role="alert">{erro}</p>}
      {!dados && !erro && <Skeleton label="Carregando a revisão"><SkeletonItems rows={4} /></Skeleton>}
      {dados && (
        <div className="revisao">
          <section ref={barras} className="card rs-dias" role="img" aria-label={descricao}>
            {dados.byDay.map((d) => (
              <div key={d.date} className="rs-dia" aria-hidden="true">
                <span className="mono soft small-text">{d.percent == null ? '–' : `${d.percent}%`}</span>
                <span className="rs-barra"><i className={d.percent >= 80 ? 'forte' : ''} style={{ height: `${d.percent ?? 0}%` }} /></span>
                <small>{weekdayShort(d.date)}</small>
              </div>
            ))}
          </section>
          <div className="g3 rs-cards">
            <section className="card" aria-label="O que deu certo">
              <h2>O que deu certo</h2>
              {dados.strongestDay && <p>Melhor dia: <b>{nomeDia(dados.strongestDay.date)}</b>, {dados.strongestDay.percent}%.</p>}
              {dados.bestPeriod && <p>Suas {PERIODO[dados.bestPeriod.period]} renderam mais: {dados.bestPeriod.percent}%.</p>}
              {!dados.strongestDay && <p className="soft">Sem dias com dados ainda.</p>}
            </section>
            <section className="card" aria-label="O que travou">
              <h2>O que travou</h2>
              {dados.weakestDay && dados.weakestDay.percent < 100 && <p>Dia mais difícil: <b>{nomeDia(dados.weakestDay.date)}</b>, {dados.weakestDay.percent}%.</p>}
              {dados.behindGoals.map((g) => <p key={g.label}>{g.label} ficou {formatDuration(g.missingMinutes)} atrás da meta.</p>)}
              {dados.mostMoved && <p>{dados.mostMoved.name} mudou de horário {dados.mostMoved.times} {dados.mostMoved.times === 1 ? 'vez' : 'vezes'}.</p>}
              {!(dados.weakestDay?.percent < 100) && !dados.behindGoals.length && !dados.mostMoved && <p className="soft">Nada travou. Boa semana.</p>}
            </section>
            <section className="card" aria-label="Sua reflexão">
              <h2>Sua reflexão</h2>
              <label className="f">Uma coisa para mudar na próxima semana
                <textarea rows="3" maxLength={1000} value={reflexao} onChange={(e) => { setReflexao(e.target.value); setSalvo(''); }} />
              </label>
              <div className="row-gap"><button type="button" className="ghost small" onClick={salvar}>Salvar reflexão</button>{salvo && <span className="soft small-text" role="status">{salvo}</span>}</div>
            </section>
          </div>
          <section className="card sugestao" aria-label="Ajustes para a próxima semana">
            <h2>Ajustes para a próxima semana</h2>
            {dados.behindGoals.map((g) => (
              <div key={g.label} className="rs-ajuste">
                <span>Faltou {formatDuration(g.missingMinutes)} de {g.label}. Reserve um bloco já na segunda.</span>
                <button type="button" className="btn small" aria-label={`Planejar um bloco de ${g.label}`} onClick={() => planejar(g)}>Planejar</button>
              </div>
            ))}
            {dados.bestPeriod && dados.weakestDay && dados.weakestDay.percent < 100 && (
              <div className="rs-ajuste"><span>Deixe o que é mais difícil para as {PERIODO[dados.bestPeriod.period]}, quando você mais cumpre.</span></div>
            )}
            {!dados.behindGoals.length && !(dados.weakestDay?.percent < 100) && <p className="soft">Mantenha a rotina como está.</p>}
          </section>
        </div>
      )}
    </section>
  );
}
