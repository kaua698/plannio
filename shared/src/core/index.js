// Ponto único de entrada do núcleo de regras. Importar daqui garante que as repetições
// estejam registradas antes de qualquer leitura da agenda.
export * from './errors.js';
export { createMemoryStore } from './memoryStore.js';
export * from './users.js';
export * from './categories.js';
export {
  copyDay, createActivity, deleteActivity, getActivity, listActivities, listUndated, setStatus, setStep, updateActivity,
} from './activities.js';
export {
  cancelRoutine, createRoutine, ensureOccurrences, getRoutine, listRoutines, updateRoutine,
} from './routines.js';
export { applyOption, getSuggestions } from './reorganization.js';
export { getStreak } from './streakQuery.js';
export { getProgress } from './progressQuery.js';
export { deleteHistory, listHistory } from './history.js';
export { getDayNote, saveDayNote } from './dayNotes.js';
export { answerReview, createSubject, deleteSubject, listStudies, recordStudy } from './studies.js';
export { createChain, deleteChain, listChains, logChain } from './chains.js';
export { getConsistency, getWeekReview } from './insights.js';
