import { useCallback, useEffect, useState } from 'react';
import { api } from '../services/api.js';
import { useNow, notifyChanged } from '../lib/useNow.js';
import { addDays, weekday, weekdayShort } from '../lib/dates.js';
import { formatRange, parseTime } from '../lib/time.js';
import { ruleText, WEEKDAY_SHORT } from '../lib/rules.js';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import { Skeleton, SkeletonItems } from '../components/Skeleton.jsx';

const INTERVALOS = ['Hoje', '+1 dia', '+3', '+7', '+14'];
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

function Registrar({ subjects, hoje, onSalvo, onCancelar }) {
  const [f, setF] = useState({ subjectId: subjects[0]?.id || '', name: '', studiedOn: hoje });
  const [erro, setErro] = useState('');
  const salvar = async (e) => {
    e.preventDefault();
    try { await api('/topics', { method: 'POST', body: f }); onSalvo(); } catch (err) { setErro(Object.values(err.fields || {})[0] || err.message); }
  };
  return (
    <form className="card registrar" aria-label="Registrar o que estudei" onSubmit={salvar} noValidate>
      <h2>Registrar o que estudei</h2>
      {subjects.length === 0 && <p className="soft small-text">Crie uma matéria primeiro, no quadro Matérias.</p>}
      <div className="g3">
        <label className="f">Matéria
          <select value={f.subjectId} onChange={(e) => setF({ ...f, subjectId: e.target.value })}>
            {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
        <label className="f">Assunto<input maxLength={120} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
        <label className="f">Quando estudei<input type="date" max={hoje} value={f.studiedOn} onChange={(e) => setF({ ...f, studiedOn: e.target.value })} /></label>
      </div>
      {erro && <p className="error" role="alert">{erro}</p>}
      <div className="row-gap"><button type="button" className="ghost" onClick={onCancelar}>Cancelar</button><button type="submit" className="btn">Salvar</button></div>
    </form>
  );
}

// Horário de estudo: uma repetição na categoria Estudos, nos dias escolhidos. Aparece em Hoje, Planejar e Semana.
function HorarioDeEstudo({ hoje, now }) {
  const [rotinas, setRotinas] = useState(null);
  const [categoria, setCategoria] = useState(null);
  const [f, setF] = useState({ start: '', end: '', weekdays: [] });
  const [erro, setErro] = useState('');
  const [sobrepoe, setSobrepoe] = useState(false);
  const carregar = useCallback(async () => {
    const [r, c] = await Promise.all([api('/routines'), api('/categories')]);
    const cat = c.find((x) => x.name === 'Estudos') || null;
    setCategoria(cat);
    const ativa = (x) => (!x.endDate || x.endDate >= hoje) && (!x.cancelledFrom || x.cancelledFrom > hoje);
    const vistos = new Set();
    setRotinas(r.filter((x) => ativa(x) && cat && x.categoryId === cat.id).filter((x) => !vistos.has(x.seriesId) && vistos.add(x.seriesId)));
  }, [hoje]);
  useEffect(() => { carregar().catch((e) => setErro(e.message)); }, [carregar]);
  const alterna = (d) => setF((s) => ({ ...s, weekdays: s.weekdays.includes(d) ? s.weekdays.filter((x) => x !== d) : [...s.weekdays, d] }));
  const salvar = async (allowOverlap = false) => {
    setErro('');
    if (!f.start || !f.end) { setErro('Informe o início e o término.'); return; }
    if (!f.weekdays.length) { setErro('Escolha pelo menos um dia.'); return; }
    // Começa no primeiro dia escolhido: criada fora dele, a repetição incluiria hoje.
    const inicio = Array.from({ length: 7 }, (_, i) => addDays(hoje, i)).find((d) => f.weekdays.includes(weekday(d)));
    try {
      await api('/routines', { method: 'POST', body: {
        name: 'Hora de estudo', categoryId: categoria?.id ?? null, startMinutes: parseTime(f.start), endMinutes: parseTime(f.end),
        frequency: 'SPECIFIC_DAYS', weekdays: [...f.weekdays].sort(), startDate: inicio, now, allowOverlap,
      } });
      setF({ start: '', end: '', weekdays: [] }); setSobrepoe(false);
      notifyChanged();
      carregar();
    } catch (e) {
      if (e.code === 'OVERLAP') { setSobrepoe(true); setErro('Esse horário já tem outra atividade em algum desses dias.'); } else setErro(Object.values(e.fields || {})[0] || e.message);
    }
  };
  return (
    <section className="card" aria-label="Seu horário de estudo">
      <h2>Seu horário de estudo</h2>
      {rotinas && rotinas.length > 0 && (
        <ul className="plain-list habitos">
          {rotinas.map((r) => <li key={r.seriesId}><span>{r.name}<small className="soft block">{ruleText(r)}</small></span><span className="mono">{formatRange(r.startMinutes, r.endMinutes)}</span></li>)}
        </ul>
      )}
      {rotinas && rotinas.length === 0 && <p className="soft small-text">Escolha quando você estuda. O horário vira uma repetição e aparece em Hoje e na Semana.</p>}
      <div className="g2">
        <label className="f">Início<input type="time" value={f.start} onChange={(e) => { setF({ ...f, start: e.target.value }); setSobrepoe(false); }} /></label>
        <label className="f">Término<input type="time" value={f.end} onChange={(e) => { setF({ ...f, end: e.target.value }); setSobrepoe(false); }} /></label>
      </div>
      <div className="chips days" role="group" aria-label="Dias">
        {[1, 2, 3, 4, 5, 6, 0].map((d) => (
          <label key={d} className={`rp${f.weekdays.includes(d) ? ' on' : ''}`}><input type="checkbox" checked={f.weekdays.includes(d)} onChange={() => alterna(d)} />{WEEKDAY_SHORT[d]}</label>
        ))}
      </div>
      {erro && <p className="error" role="alert">{erro}</p>}
      <div className="row-gap" style={{ marginTop: 10 }}>
        <button type="button" className="btn small" onClick={() => salvar(false)}>Salvar horário de estudo</button>
        {sobrepoe && <button type="button" className="ghost small" onClick={() => salvar(true)}>Salvar mesmo assim</button>}
      </div>
    </section>
  );
}

// Estudos: matérias, o que foi estudado e as revisões espaçadas de cada assunto.
export default function Studies() {
  const now = useNow();
  const [dados, setDados] = useState(null);
  const [erro, setErro] = useState('');
  const [registrando, setRegistrando] = useState(false);
  const [nova, setNova] = useState('');
  const [excluir, setExcluir] = useState(null);

  const load = useCallback(async () => {
    try { setDados(await api('/studies', { query: { today: now.date } })); setErro(''); } catch (e) { setErro(e.message); }
  }, [now.date]);
  useEffect(() => { load(); }, [load]);

  const criarMateria = async (e) => {
    e.preventDefault();
    try { await api('/subjects', { method: 'POST', body: { name: nova } }); setNova(''); load(); } catch (err) { setErro(Object.values(err.fields || {})[0] || err.message); }
  };
  // A revisão respondida sai da lista na hora; se o servidor recusar, a lista volta.
  const responder = async (r, result) => {
    setDados((d) => ({ ...d, due: d.due.filter((x) => x.id !== r.id) }));
    try { await api(`/reviews/${r.id}`, { method: 'POST', body: { result, today: now.date } }); notifyChanged(); load(); } catch (e) { setErro(e.message); load(); }
  };
  const apagar = async () => {
    try { await api(`/subjects/${excluir.id}`, { method: 'DELETE' }); setExcluir(null); load(); } catch (e) { setErro(e.message); setExcluir(null); }
  };

  const max = dados ? Math.max(1, ...dados.upcoming.map((d) => d.count)) : 1;
  return (
    <section>
      <div className="head">
        <div><small>Matérias e revisões</small><h1>Estudos</h1></div>
        <button type="button" className="btn" onClick={() => setRegistrando(true)} disabled={!dados}>+ Registrar o que estudei</button>
      </div>
      {erro && <p className="error" role="alert">{erro}</p>}
      <section className="card como-funciona" aria-label="Como funciona">
        <p>Estudou um assunto? O Plannio marca as revisões em dias cada vez mais espaçados. Espaçar o estudo e testar a memória são as técnicas mais bem avaliadas pela pesquisa.</p>
        <ol className="intervalos" aria-label="Revisões em 1, 3, 7 e 14 dias">{INTERVALOS.map((t, i) => <li key={t} className={i === 0 ? 'on' : ''}>{t}</li>)}</ol>
      </section>
      {registrando && dados && <Registrar subjects={dados.subjects} hoje={now.date} onCancelar={() => setRegistrando(false)} onSalvo={() => { setRegistrando(false); load(); }} />}
      {!dados && !erro && <Skeleton label="Carregando os estudos"><SkeletonItems rows={3} /></Skeleton>}
      {dados && (
        <div className="estudos-grade">
          <section className="card" aria-label="Revisões de hoje">
            <div className="card-head"><h2>Revisões de hoje</h2><span className="soft small-text">{plural(dados.due.length, 'assunto', 'assuntos')}</span></div>
            {dados.due.length === 0 && <p className="soft">Nada para revisar hoje. Registre o que estudar para ganhar revisões.</p>}
            <ul className="plain-list revisoes">
              {dados.due.map((r) => (
                <li key={r.id} aria-label={r.topic}>
                  <span>
                    <b>{r.topic}</b>
                    <small className="soft">{r.subject} · revisão {r.step} de {r.steps}{r.dueDate < now.date ? ' · atrasada' : ''}</small>
                    <span className="pontos" aria-hidden="true">{Array.from({ length: r.steps }, (_, i) => <i key={i} className={i < r.step ? 'on' : ''} />)}</span>
                  </span>
                  <span className="row-gap">
                    <button type="button" className="ghost small" onClick={() => responder(r, 'OK')}>Acertei</button>
                    <button type="button" className="ghost small" onClick={() => responder(r, 'HARD')}>Errei bastante</button>
                  </span>
                </li>
              ))}
            </ul>
            <p className="soft small-text">Responda questões ou flashcards antes de reler. “Errei bastante” traz o assunto de volta amanhã.</p>
          </section>
          <div className="estudos-lado">
            <HorarioDeEstudo hoje={now.date} now={now} />
            <section className="card" aria-label="Matérias">
              <h2>Matérias</h2>
              <ul className="plain-list habitos">
                {dados.subjects.map((s) => (
                  <li key={s.id}>
                    <span>{s.name}</span>
                    <span className="row-gap"><span className="soft small-text">{plural(s.topics, 'assunto', 'assuntos')}</span>
                      <button type="button" className="link-btn" aria-label={`Excluir ${s.name}`} onClick={() => setExcluir(s)}>Excluir</button></span>
                  </li>
                ))}
              </ul>
              <form className="nova-materia" onSubmit={criarMateria}>
                <label className="f">Nova matéria<input maxLength={60} value={nova} onChange={(e) => setNova(e.target.value)} /></label>
                <button type="submit" className="ghost small">Adicionar</button>
              </form>
            </section>
            <section className="card" aria-label="Próximos dias">
              <h2>Próximos dias</h2>
              <div className="barras-dias">
                {dados.upcoming.map((d) => (
                  <div key={d.date} role="img" aria-label={`${weekdayShort(d.date)}: ${plural(d.count, 'revisão', 'revisões')}`}>
                    <span className="barra-v"><i style={{ height: `${(d.count / max) * 100}%` }} /></span>
                    <small>{weekdayShort(d.date)}</small>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      )}
      {excluir && (
        <ConfirmDialog title="Excluir matéria" confirmLabel="Excluir" danger onClose={() => setExcluir(null)} onConfirm={apagar}>
          {excluir.name} e as revisões dos assuntos dela serão apagados.
        </ConfirmDialog>
      )}
    </section>
  );
}
