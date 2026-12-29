// Stato globale dell'app: voci, impostazioni, esperimenti e tutto ciò che
// ne deriva (analisi, modello, gamification), calcolato una volta sola.

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import {
  loadEntries, saveEntries, loadSettings, saveSettings, loadExperiments, saveExperiments,
  mergeEntries, wipeAll, parseBackup, DEFAULT_SETTINGS,
} from './lib/storage';
import { normalizeEntry, makeId } from './lib/entries';
import { todayISO } from './lib/dates';
import { analyze } from './lib/stats';
import { trainModel, weighFactors } from './lib/model';
import { gameState, XP } from './lib/game';
import { createExperiment, evaluate } from './lib/experiment';
import { generateDemo } from './lib/demo';
import { haptic, initNotifications } from './lib/platform';

const StoreContext = createContext(null);

const SAVED_MSG = { stool: 'Evacuazione salvata', meal: 'Pasto salvato', day: 'Check-in salvato' };

export function StoreProvider({ children }) {
  const [ready, setReady] = useState(false);
  const [entries, setEntries] = useState([]);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [experiments, setExperiments] = useState([]);
  const [migrated, setMigrated] = useState(0);
  const [today, setToday] = useState(todayISO());
  const [toast, setToast] = useState(null);
  const [celebration, setCelebration] = useState(null);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  // dopo un import i traguardi si aggiornano in silenzio: non sono conquiste di oggi
  const silentRef = useRef(false);

  // Caricamento iniziale (con migrazione dalla v1/v2.0)
  useEffect(() => {
    (async () => {
      const [{ entries: e, migrated: m }, s, x] = await Promise.all([loadEntries(), loadSettings(), loadExperiments()]);
      setEntries(e);
      setSettings(s);
      setExperiments(x);
      setMigrated(m);
      if (s.reminder && s.reminder.enabled) initNotifications();
      setReady(true);
    })();
  }, []);

  // "Oggi" si aggiorna a mezzanotte e quando l'app torna in primo piano
  useEffect(() => {
    const tick = () => setToday((t) => (t === todayISO() ? t : todayISO()));
    const id = setInterval(tick, 60 * 1000);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && tick());
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, []);

  const showToast = useCallback((text, xp) => {
    setToast({ text, xp, key: Date.now() });
  }, []);

  const commitEntries = useCallback((next) => {
    setEntries(next);
    saveEntries(next);
  }, []);

  const updateSettings = useCallback((patch) => {
    setSettings((s) => {
      const next = typeof patch === 'function' ? patch(s) : { ...s, ...patch };
      saveSettings(next);
      return next;
    });
  }, []);

  const commitExperiments = useCallback((next) => {
    setExperiments(next);
    saveExperiments(next);
  }, []);

  // ---- Voci ----------------------------------------------------------
  const saveEntry = useCallback((raw) => {
    const now = Date.now();
    const isNew = !raw.id || !entries.some((e) => e.id === raw.id);
    const [clean] = normalizeEntry({
      ...raw,
      id: raw.id || makeId(),
      createdAt: raw.createdAt || now,
      updatedAt: now,
    });
    if (!clean) return null;
    // La prima voce vera toglie i dati di esempio: non devono mai
    // mescolarsi con i dati reali nell'analisi.
    const hadDemo = isNew && !clean.demo && entries.some((e) => e.demo);
    const base = hadDemo ? entries.filter((e) => !e.demo) : entries;
    const next = isNew ? [...base, clean] : base.map((e) => (e.id === clean.id ? clean : e));
    commitEntries(next);
    haptic.success();
    if (hadDemo) {
      showToast('Dati di esempio rimossi: ora il diario è tuo');
    } else if (isNew) {
      const xp = (XP[clean.kind] || 0) + (clean.note && clean.note.length >= 15 ? XP.note : 0);
      showToast(SAVED_MSG[clean.kind], xp);
    } else {
      showToast('Modifiche salvate');
    }
    return clean;
  }, [entries, commitEntries, showToast]);

  const deleteEntry = useCallback((id) => {
    commitEntries(entries.filter((e) => e.id !== id));
    showToast('Voce eliminata');
  }, [entries, commitEntries, showToast]);

  const importBackup = useCallback((text) => {
    const { entries: incoming, experiments: incomingExp } = parseBackup(text);
    const { merged, added, inFile } = mergeEntries(entries.filter((e) => !e.demo), incoming);
    silentRef.current = true;
    commitEntries(merged);
    if (incomingExp.length) {
      const ids = new Set(experiments.map((x) => x.id));
      const hasActive = experiments.some((x) => x.status === 'active');
      // mai due esperimenti attivi insieme
      const extra = incomingExp
        .filter((x) => !ids.has(x.id))
        .map((x) => (hasActive && x.status === 'active' ? { ...x, status: 'stopped' } : x));
      if (extra.length) commitExperiments([...experiments, ...extra]);
    }
    return { added, inFile, total: merged.length };
  }, [entries, experiments, commitEntries, commitExperiments]);

  const loadDemo = useCallback(() => {
    const demo = generateDemo(todayISO());
    commitEntries([...entries.filter((e) => !e.demo), ...demo]);
    showToast('Dati di esempio caricati');
  }, [entries, commitEntries, showToast]);

  const clearDemo = useCallback(() => {
    commitEntries(entries.filter((e) => !e.demo));
    showToast('Dati di esempio rimossi');
  }, [entries, commitEntries, showToast]);

  const wipe = useCallback(async () => {
    await wipeAll();
    setEntries([]);
    setExperiments([]);
    setSettings({ ...DEFAULT_SETTINGS, onboarded: true });
    saveSettings({ ...DEFAULT_SETTINGS, onboarded: true });
    showToast('Tutti i dati sono stati cancellati');
  }, [showToast]);

  // ---- Derivati ------------------------------------------------------
  const analysis = useMemo(() => analyze(entries, today), [entries, today]);
  const model = useMemo(() => trainModel(entries, today, Date.now()), [entries, today]);
  const weigh = useMemo(() => weighFactors(entries, analysis), [entries, analysis]);

  const active = experiments.find((x) => x.status === 'active') || null;
  const experimentEval = useMemo(() => (active ? evaluate(active, entries, today) : null), [active, entries, today]);

  // Chiusura automatica dell'esperimento finito
  useEffect(() => {
    if (!active || !experimentEval || !experimentEval.finished) return;
    commitExperiments(experiments.map((x) => (x.id === active.id
      ? { ...x, status: 'completed', completedAt: Date.now(), result: experimentEval.result, con: experimentEval.con, senza: experimentEval.senza, adherence: experimentEval.adherence }
      : x)));
  }, [active, experimentEval, experiments, commitExperiments]);

  const startExperiment = useCallback(({ item, label, isCategory }) => {
    const exp = createExperiment({ item, label, isCategory, startDate: todayISO() });
    commitExperiments([...experiments.filter((x) => x.status !== 'active'), exp]);
    showToast('Esperimento avviato');
  }, [experiments, commitExperiments, showToast]);

  const stopExperiment = useCallback(() => {
    if (!active) return;
    commitExperiments(experiments.map((x) => (x.id === active.id ? { ...x, status: 'stopped', stoppedAt: Date.now() } : x)));
  }, [active, experiments, commitExperiments]);

  const game = useMemo(() => gameState({
    entries, experiments, settings, cov: analysis.cov, modelReady: model.ready, today,
  }), [entries, experiments, settings, analysis.cov, model.ready, today]);

  // Festeggiamenti: livello nuovo o traguardo appena sbloccato.
  // Al primo avvio (o dopo una migrazione) si registra lo stato attuale
  // senza festeggiare retroattivamente.
  useEffect(() => {
    if (!ready) return;
    const s = settingsRef.current;
    const unlocked = game.badges.filter((b) => b.unlocked).map((b) => b.key);
    if (!s.gameInit) {
      // con la demo si parte da zero, così la prima voce vera si festeggia
      updateSettings(game.demo
        ? { gameInit: true, seenBadges: [], lastLevel: 1 }
        : { gameInit: true, seenBadges: unlocked, lastLevel: game.level });
      return;
    }
    if (game.demo) return;
    if (silentRef.current) {
      silentRef.current = false;
      updateSettings({ seenBadges: unlocked, lastLevel: Math.max(game.level, s.lastLevel) });
      return;
    }
    const fresh = game.badges.filter((b) => b.unlocked && !s.seenBadges.includes(b.key));
    if (game.level > s.lastLevel) {
      setCelebration({ type: 'level', level: game.level, badges: fresh });
    } else if (fresh.length) {
      setCelebration({ type: 'badge', badges: fresh });
    }
    if (game.level !== s.lastLevel || fresh.length) {
      updateSettings({ seenBadges: unlocked, lastLevel: Math.max(game.level, s.lastLevel) });
    }
  }, [ready, game, updateSettings]);

  const value = {
    ready,
    today,
    entries,
    settings,
    experiments,
    migrated,
    analysis,
    model,
    weigh,
    game,
    activeExperiment: active,
    experimentEval,
    toast,
    celebration,
    hasDemo: entries.some((e) => e.demo),
    actions: {
      saveEntry,
      deleteEntry,
      importBackup,
      loadDemo,
      clearDemo,
      wipe,
      updateSettings,
      startExperiment,
      stopExperiment,
      showToast,
      dismissToast: () => setToast(null),
      dismissCelebration: () => setCelebration(null),
      dismissMigrated: () => setMigrated(0),
    },
  };
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  return useContext(StoreContext);
}
