import { useEffect, useMemo, useRef, useState } from 'react';
import { ListPlus, Plus, Sparkles } from 'lucide-react';
import { CueCard } from './components/CueCard';
import { DisruptionConsoleModal } from './components/DisruptionConsoleModal';
import { EventSettingsModal } from './components/EventSettingsModal';
import { LiveStageDeck } from './components/LiveStageDeck';
import { SidePanel } from './components/SidePanel';
import { SmartImportModal } from './components/SmartImportModal';
import { TimelineSummaryStrip } from './components/TimelineSummaryStrip';
import { TopBroadcastBar } from './components/TopBroadcastBar';
import { UndoToast } from './components/UndoToast';
import { SEED_EVENTS } from './data/seedEvents';
import {
  CueItem,
  DisruptionPresetId,
  DrawerMode,
  PersistedRunSheetState,
  RecoveryTone,
  RunSheetEvent,
} from './types/runsheet';
import {
  addCueToEvent,
  createBlankEvent,
  createNewCue,
  deleteCueFromEvent,
  duplicateCueInEvent,
  EditableCueStatus,
  reorderCues,
  setCueStatus,
  setEventCurrentAsBaseline,
  updateCueFields,
  updateEventSettings,
} from './utils/cueMutations';
import {
  adjustActiveCueDuration,
  computeScheduleDrift,
  createInitialEventRuntime,
  finishActiveCue,
  formatCountdown,
  formatRealClock,
  formatSimulatedClock,
  resetEventFromSeed,
} from './utils/liveEngine';
import {
  computeEventSchedule,
  computeEventSummary,
  getDefaultSelectedCueId,
} from './utils/schedule';
import {
  applyDisruptionDelayToEvent,
  buildSampleChiefGuestRecoveryPack,
  createActiveDisruption,
  switchDisruptionTone,
  toggleDisruptionChecklistItem,
} from './utils/disruption';
import {
  applyDraftToExistingEvent,
  buildImportedEvent,
  ParsedScheduleDraft,
} from './utils/smartImport';
import { createDefaultState, loadRunSheetState, saveRunSheetState } from './utils/storage';

interface UndoDeleteSnapshot {
  eventId: string;
  deletedTitle: string;
  previousCues: CueItem[];
  previousSelectedCueId: string;
  previousRuntimeSeconds: number;
}

function getInitialDrawerMode(initialState: PersistedRunSheetState): DrawerMode {
  const hasActiveCrisis = Boolean(
    initialState.activeDisruptionByEvent[initialState.activeEventId]
  );
  if (hasActiveCrisis) {
    return 'disruption';
  }
  if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
    return 'cue';
  }
  return 'closed';
}

export default function App() {
  const [state, setState] = useState<PersistedRunSheetState>(() => loadRunSheetState());
  const [drawerMode, setDrawerMode] = useState<DrawerMode>(() => getInitialDrawerMode(state));
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isSmartImportOpen, setIsSmartImportOpen] = useState(false);
  const [isDisruptionConsoleOpen, setIsDisruptionConsoleOpen] = useState(false);
  const [nowDate, setNowDate] = useState<Date>(() => new Date());

  // Drag-and-drop state
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  // 5-second Undo delete toast state & confirmation toast state
  const [undoDelete, setUndoDelete] = useState<UndoDeleteSnapshot | null>(null);
  const undoTimerRef = useRef<number | null>(null);
  const [statusToast, setStatusToast] = useState<string | null>(null);
  const statusToastTimerRef = useRef<number | null>(null);

  // Persist every state change cleanly to browser localStorage
  useEffect(() => {
    saveRunSheetState(state);
  }, [state]);

  // Clean up toast timeouts on unmount
  useEffect(() => {
    return () => {
      if (undoTimerRef.current !== null) {
        window.clearTimeout(undoTimerRef.current);
      }
      if (statusToastTimerRef.current !== null) {
        window.clearTimeout(statusToastTimerRef.current);
      }
    };
  }, []);

  // Avoid unexpectedly popping the desktop-pinned cue editor as a mobile modal when resizing narrower
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(min-width: 1024px)');
    const handleChange = (e: MediaQueryListEvent) => {
      if (!e.matches) {
        setDrawerMode((prev) => (prev === 'cue' ? 'closed' : prev));
      }
    };
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, []);

  // 1-second live heartbeat driving both real wall-clock and active ON AIR timer / simulated clock
  useEffect(() => {
    const interval = window.setInterval(() => {
      const now = new Date();
      const nowMs = now.getTime();
      setNowDate(now);

      setState((prev) => {
        const currentEvent =
          prev.events.find((ev) => ev.id === prev.activeEventId) ?? prev.events[0];
        if (!currentEvent) return prev;

        const hasOnAirCue = currentEvent.cues.some((cue) => cue.status === 'ON AIR');
        const runtime = prev.liveRuntimeByEvent[currentEvent.id] ?? createInitialEventRuntime(nowMs);

        if (!hasOnAirCue || runtime.isPaused) {
          return prev;
        }

        return {
          ...prev,
          liveRuntimeByEvent: {
            ...prev.liveRuntimeByEvent,
            [currentEvent.id]: {
              ...runtime,
              activeCueElapsedSeconds: runtime.activeCueElapsedSeconds + 1,
              lastTickAtMs: nowMs,
            },
          },
        };
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, []);

  const activeEvent = useMemo(() => {
    return state.events.find((ev) => ev.id === state.activeEventId) ?? state.events[0];
  }, [state.events, state.activeEventId]);

  const activeRuntime = useMemo(() => {
    return state.liveRuntimeByEvent[activeEvent.id] ?? createInitialEventRuntime();
  }, [state.liveRuntimeByEvent, activeEvent.id]);

  const activeDisruption = useMemo(() => {
    return state.activeDisruptionByEvent[activeEvent.id] ?? null;
  }, [state.activeDisruptionByEvent, activeEvent.id]);

  const computedCues = useMemo(() => computeEventSchedule(activeEvent), [activeEvent]);

  const summary = useMemo(
    () => computeEventSummary(activeEvent, computedCues),
    [activeEvent, computedCues]
  );

  const drift = useMemo(() => computeScheduleDrift(summary), [summary]);

  const onAirCue = useMemo(
    () => computedCues.find((c) => c.status === 'ON AIR') ?? null,
    [computedCues]
  );

  const nextUpCue = useMemo(
    () => computedCues.find((c) => c.status === 'NEXT UP') ?? null,
    [computedCues]
  );

  const countdown = useMemo(() => {
    if (!onAirCue) return null;
    return formatCountdown(onAirCue.durationMinutes, activeRuntime.activeCueElapsedSeconds);
  }, [onAirCue, activeRuntime.activeCueElapsedSeconds]);

  const showClockText = useMemo(() => {
    if (state.demoMode) {
      return formatSimulatedClock(
        activeEvent,
        computedCues,
        activeRuntime.activeCueElapsedSeconds
      );
    }
    return formatRealClock(nowDate);
  }, [state.demoMode, activeEvent, computedCues, activeRuntime.activeCueElapsedSeconds, nowDate]);

  const selectedCueId =
    state.selectedCueIdByEvent[activeEvent.id] ?? getDefaultSelectedCueId(activeEvent);

  const selectedCue = useMemo(
    () => computedCues.find((c) => c.id === selectedCueId) ?? computedCues[0] ?? null,
    [computedCues, selectedCueId]
  );

  const clearUndoToast = () => {
    if (undoTimerRef.current !== null) {
      window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
    setUndoDelete(null);
  };

  const clearStatusToast = () => {
    if (statusToastTimerRef.current !== null) {
      window.clearTimeout(statusToastTimerRef.current);
      statusToastTimerRef.current = null;
    }
    setStatusToast(null);
  };

  const showStatusToast = (message: string) => {
    clearUndoToast();
    clearStatusToast();
    setStatusToast(message);
    statusToastTimerRef.current = window.setTimeout(() => {
      setStatusToast(null);
      statusToastTimerRef.current = null;
    }, 4500);
  };

  const handleSelectEvent = (eventId: string) => {
    setState((prev) => {
      if (prev.activeEventId === eventId) return prev;
      const target = prev.events.find((ev) => ev.id === eventId);
      if (!target) return prev;
      const existingSelection = prev.selectedCueIdByEvent[eventId];
      const fallbackSelection = getDefaultSelectedCueId(target);
      return {
        ...prev,
        activeEventId: eventId,
        selectedCueIdByEvent: {
          ...prev.selectedCueIdByEvent,
          [eventId]: existingSelection ?? fallbackSelection ?? '',
        },
      };
    });
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleToggleDemoMode = () => {
    setState((prev) => ({
      ...prev,
      demoMode: !prev.demoMode,
    }));
  };

  const handleAdjustActiveDuration = (deltaMinutes: number) => {
    setState((prev) => ({
      ...prev,
      events: prev.events.map((ev) =>
        ev.id === activeEvent.id ? adjustActiveCueDuration(ev, deltaMinutes) : ev
      ),
    }));
  };

  const handleFinishNow = () => {
    const nowMs = Date.now();
    setState((prev) => {
      const targetEvent = prev.events.find((ev) => ev.id === activeEvent.id);
      if (!targetEvent) return prev;

      const runtime = prev.liveRuntimeByEvent[targetEvent.id] ?? createInitialEventRuntime(nowMs);
      const { event: updatedEvent, nextActiveCueId } = finishActiveCue(
        targetEvent,
        runtime.activeCueElapsedSeconds
      );

      return {
        ...prev,
        events: prev.events.map((ev) => (ev.id === targetEvent.id ? updatedEvent : ev)),
        selectedCueIdByEvent: nextActiveCueId
          ? {
              ...prev.selectedCueIdByEvent,
              [targetEvent.id]: nextActiveCueId,
            }
          : prev.selectedCueIdByEvent,
        liveRuntimeByEvent: {
          ...prev.liveRuntimeByEvent,
          [targetEvent.id]: {
            activeCueElapsedSeconds: 0,
            isPaused: false,
            lastTickAtMs: nowMs,
          },
        },
      };
    });
  };

  const handleTogglePause = () => {
    const nowMs = Date.now();
    setState((prev) => {
      const runtime = prev.liveRuntimeByEvent[activeEvent.id] ?? createInitialEventRuntime(nowMs);
      return {
        ...prev,
        liveRuntimeByEvent: {
          ...prev.liveRuntimeByEvent,
          [activeEvent.id]: {
            ...runtime,
            isPaused: !runtime.isPaused,
            lastTickAtMs: nowMs,
          },
        },
      };
    });
  };

  const handleResetEvent = () => {
    const nowMs = Date.now();
    setState((prev) => {
      const seed = SEED_EVENTS.find((ev) => ev.id === activeEvent.id);
      const resetEv = resetEventFromSeed(activeEvent, seed);
      const defaultCueId = getDefaultSelectedCueId(resetEv) ?? '';
      return {
        ...prev,
        events: prev.events.map((ev) => (ev.id === activeEvent.id ? resetEv : ev)),
        selectedCueIdByEvent: {
          ...prev.selectedCueIdByEvent,
          [activeEvent.id]: defaultCueId,
        },
        liveRuntimeByEvent: {
          ...prev.liveRuntimeByEvent,
          [activeEvent.id]: createInitialEventRuntime(nowMs),
        },
        activeDisruptionByEvent: {
          ...prev.activeDisruptionByEvent,
          [activeEvent.id]: null,
        },
      };
    });
  };

  // --- Prompt 3: Manual Cue Editor CRUD & Reorder Handlers ---

  const handleAddCue = () => {
    const newCue = createNewCue();
    setState((prev) => ({
      ...prev,
      events: prev.events.map((ev) =>
        ev.id === activeEvent.id ? addCueToEvent(ev, newCue) : ev
      ),
      selectedCueIdByEvent: {
        ...prev.selectedCueIdByEvent,
        [activeEvent.id]: newCue.id,
      },
    }));
    setDrawerMode('cue');
  };

  const handleUpdateCueFields = (
    cueId: string,
    patch: Partial<
      Pick<CueItem, 'title' | 'durationMinutes' | 'stageAvNote' | 'mcCue' | 'videographerNote'>
    >
  ) => {
    setState((prev) => ({
      ...prev,
      events: prev.events.map((ev) =>
        ev.id === activeEvent.id ? updateCueFields(ev, cueId, patch) : ev
      ),
    }));
  };

  const handleSetCueStatus = (cueId: string, nextStatus: EditableCueStatus) => {
    const nowMs = Date.now();
    setState((prev) => {
      const targetEvent = prev.events.find((ev) => ev.id === activeEvent.id);
      if (!targetEvent) return prev;

      const { event: updatedEvent, resetActiveTimer } = setCueStatus(
        targetEvent,
        cueId,
        nextStatus
      );

      const currentRuntime =
        prev.liveRuntimeByEvent[targetEvent.id] ?? createInitialEventRuntime(nowMs);

      return {
        ...prev,
        events: prev.events.map((ev) => (ev.id === targetEvent.id ? updatedEvent : ev)),
        liveRuntimeByEvent: resetActiveTimer
          ? {
              ...prev.liveRuntimeByEvent,
              [targetEvent.id]: {
                ...currentRuntime,
                activeCueElapsedSeconds: 0,
                isPaused: false,
                lastTickAtMs: nowMs,
              },
            }
          : prev.liveRuntimeByEvent,
      };
    });
  };

  const handleDuplicateCue = (cueId: string) => {
    setState((prev) => {
      const targetEvent = prev.events.find((ev) => ev.id === activeEvent.id);
      if (!targetEvent) return prev;
      const { event: updatedEvent, duplicatedCueId } = duplicateCueInEvent(targetEvent, cueId);
      if (!duplicatedCueId) return prev;

      return {
        ...prev,
        events: prev.events.map((ev) => (ev.id === targetEvent.id ? updatedEvent : ev)),
        selectedCueIdByEvent: {
          ...prev.selectedCueIdByEvent,
          [targetEvent.id]: duplicatedCueId,
        },
      };
    });
    setDrawerMode('cue');
  };

  const handleDeleteCue = (cueId: string) => {
    const cueToDelete = activeEvent.cues.find((c) => c.id === cueId);
    if (!cueToDelete) return;

    const snapshot: UndoDeleteSnapshot = {
      eventId: activeEvent.id,
      deletedTitle: cueToDelete.title.trim() || 'Untitled Segment',
      previousCues: activeEvent.cues.map((c) => ({ ...c })),
      previousSelectedCueId: cueId,
      previousRuntimeSeconds: activeRuntime.activeCueElapsedSeconds,
    };

    const nowMs = Date.now();
    const { event: updatedEvent, fallbackSelectedCueId, wasOnAir } = deleteCueFromEvent(
      activeEvent,
      cueId
    );

    setState((prev) => ({
      ...prev,
      events: prev.events.map((ev) => (ev.id === activeEvent.id ? updatedEvent : ev)),
      selectedCueIdByEvent: {
        ...prev.selectedCueIdByEvent,
        [activeEvent.id]: fallbackSelectedCueId ?? '',
      },
      liveRuntimeByEvent: wasOnAir
        ? {
            ...prev.liveRuntimeByEvent,
            [activeEvent.id]: {
              ...(prev.liveRuntimeByEvent[activeEvent.id] ?? createInitialEventRuntime(nowMs)),
              activeCueElapsedSeconds: 0,
              lastTickAtMs: nowMs,
            },
          }
        : prev.liveRuntimeByEvent,
    }));

    if (!fallbackSelectedCueId) {
      setDrawerMode('closed');
    }

    if (undoTimerRef.current !== null) {
      window.clearTimeout(undoTimerRef.current);
    }
    setUndoDelete(snapshot);
    undoTimerRef.current = window.setTimeout(() => {
      setUndoDelete(null);
      undoTimerRef.current = null;
    }, 5000);
  };

  const handleUndoDelete = () => {
    if (!undoDelete) return;
    const nowMs = Date.now();
    const snapshot = undoDelete;
    clearUndoToast();

    setState((prev) => ({
      ...prev,
      activeEventId: snapshot.eventId,
      events: prev.events.map((ev) =>
        ev.id === snapshot.eventId ? { ...ev, cues: snapshot.previousCues } : ev
      ),
      selectedCueIdByEvent: {
        ...prev.selectedCueIdByEvent,
        [snapshot.eventId]: snapshot.previousSelectedCueId,
      },
      liveRuntimeByEvent: {
        ...prev.liveRuntimeByEvent,
        [snapshot.eventId]: {
          ...(prev.liveRuntimeByEvent[snapshot.eventId] ?? createInitialEventRuntime(nowMs)),
          activeCueElapsedSeconds: snapshot.previousRuntimeSeconds,
          lastTickAtMs: nowMs,
        },
      },
    }));
    setDrawerMode('cue');
  };

  const handleReorderCue = (fromIndex: number, toIndex: number) => {
    if (fromIndex === toIndex) return;
    setState((prev) => ({
      ...prev,
      events: prev.events.map((ev) =>
        ev.id === activeEvent.id ? reorderCues(ev, fromIndex, toIndex) : ev
      ),
    }));
  };

  const handleMoveCueByDirection = (fromIndex: number, direction: -1 | 1) => {
    const toIndex = fromIndex + direction;
    if (toIndex < 0 || toIndex >= activeEvent.cues.length) return;
    handleReorderCue(fromIndex, toIndex);
  };

  // --- Prompt 3: Event & Venue Settings Modal Handlers ---

  const handleUpdateEventSettings = (
    patch: Partial<Pick<RunSheetEvent, 'title' | 'venue' | 'startTime' | 'hardStopTime'>>
  ) => {
    setState((prev) => ({
      ...prev,
      events: prev.events.map((ev) =>
        ev.id === activeEvent.id ? updateEventSettings(ev, patch) : ev
      ),
    }));
  };

  const handleSetBaseline = () => {
    setState((prev) => ({
      ...prev,
      events: prev.events.map((ev) =>
        ev.id === activeEvent.id ? setEventCurrentAsBaseline(ev) : ev
      ),
    }));
  };

  const handleCreateBlankEvent = () => {
    const nowMs = Date.now();
    const blank = createBlankEvent(state.events);
    setState((prev) => ({
      ...prev,
      activeEventId: blank.id,
      events: [...prev.events, blank],
      selectedCueIdByEvent: {
        ...prev.selectedCueIdByEvent,
        [blank.id]: '',
      },
      liveRuntimeByEvent: {
        ...prev.liveRuntimeByEvent,
        [blank.id]: {
          activeCueElapsedSeconds: 0,
          isPaused: false,
          lastTickAtMs: nowMs,
        },
      },
      activeDisruptionByEvent: {
        ...prev.activeDisruptionByEvent,
        [blank.id]: null,
      },
    }));
    setDrawerMode('closed');
  };

  const handleDeleteCurrentEvent = () => {
    if (state.events.length <= 1) return;
    clearUndoToast();
    setState((prev) => {
      const remaining = prev.events.filter((ev) => ev.id !== activeEvent.id);
      if (remaining.length === 0) return prev;
      const nextActive = remaining[0];
      return {
        ...prev,
        activeEventId: nextActive.id,
        events: remaining,
        selectedCueIdByEvent: {
          ...prev.selectedCueIdByEvent,
          [nextActive.id]:
            prev.selectedCueIdByEvent[nextActive.id] ?? getDefaultSelectedCueId(nextActive) ?? '',
        },
      };
    });
  };

  const handleResetAllDemos = () => {
    clearUndoToast();
    clearStatusToast();
    const fresh = createDefaultState();
    setState(fresh);
    if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
      setDrawerMode('cue');
    } else {
      setDrawerMode('closed');
    }
  };

  // --- Prompt 4: Smart Schedule Import Confirmation Handlers ---

  const handleImportCreateNewEvent = (draft: ParsedScheduleDraft) => {
    const nowMs = Date.now();
    const importedEvent = buildImportedEvent(draft, state.events);
    const firstCueId = importedEvent.cues[0]?.id ?? '';

    setState((prev) => ({
      ...prev,
      activeEventId: importedEvent.id,
      events: [...prev.events, importedEvent],
      selectedCueIdByEvent: {
        ...prev.selectedCueIdByEvent,
        [importedEvent.id]: firstCueId,
      },
      liveRuntimeByEvent: {
        ...prev.liveRuntimeByEvent,
        [importedEvent.id]: {
          activeCueElapsedSeconds: 0,
          isPaused: false,
          lastTickAtMs: nowMs,
        },
      },
      activeDisruptionByEvent: {
        ...prev.activeDisruptionByEvent,
        [importedEvent.id]: null,
      },
    }));

    if (typeof window !== 'undefined') {
      if (window.innerWidth >= 1024) {
        setDrawerMode('cue');
      } else {
        setDrawerMode('closed');
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    showStatusToast(
      `Imported "${importedEvent.title}" (${importedEvent.cues.length} cues)`
    );
  };

  const handleImportReplaceCurrentEvent = (draft: ParsedScheduleDraft) => {
    const nowMs = Date.now();
    const replacedEvent = applyDraftToExistingEvent(activeEvent, draft);
    const firstCueId = replacedEvent.cues[0]?.id ?? '';

    setState((prev) => ({
      ...prev,
      events: prev.events.map((ev) => (ev.id === activeEvent.id ? replacedEvent : ev)),
      selectedCueIdByEvent: {
        ...prev.selectedCueIdByEvent,
        [activeEvent.id]: firstCueId,
      },
      liveRuntimeByEvent: {
        ...prev.liveRuntimeByEvent,
        [activeEvent.id]: {
          activeCueElapsedSeconds: 0,
          isPaused: false,
          lastTickAtMs: nowMs,
        },
      },
      activeDisruptionByEvent: {
        ...prev.activeDisruptionByEvent,
        [activeEvent.id]: null,
      },
    }));

    if (typeof window !== 'undefined') {
      if (window.innerWidth >= 1024) {
        setDrawerMode('cue');
      } else {
        setDrawerMode('closed');
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    showStatusToast(
      `Replaced show with "${replacedEvent.title}" (${replacedEvent.cues.length} cues)`
    );
  };

  // --- Prompt 5: Disruption Console & Zero-API Crew Recovery Pack Handlers ---

  const handleSelectRecoveryTone = (tone: RecoveryTone) => {
    setState((prev) => {
      const currentEvent =
        prev.events.find((ev) => ev.id === prev.activeEventId) ?? prev.events[0];
      const existingDisruption = currentEvent
        ? prev.activeDisruptionByEvent[currentEvent.id] ?? null
        : null;

      return {
        ...prev,
        recoveryTone: tone,
        activeDisruptionByEvent:
          currentEvent && existingDisruption
            ? {
                ...prev.activeDisruptionByEvent,
                [currentEvent.id]: switchDisruptionTone(existingDisruption, currentEvent, tone),
              }
            : prev.activeDisruptionByEvent,
      };
    });
  };

  const handleSimulateSampleCrisis = () => {
    setState((prev) => {
      const targetEvent =
        prev.events.find((ev) => ev.id === prev.activeEventId) ?? prev.events[0];
      if (!targetEvent) return prev;

      const delayedEvent = applyDisruptionDelayToEvent(targetEvent, 30);
      const samplePack = buildSampleChiefGuestRecoveryPack(delayedEvent, prev.recoveryTone);
      const disruption = createActiveDisruption({
        presetId: 'chief-guest-late',
        title: 'Chief Guest +30m Late',
        delayMinutes: 30,
        tone: prev.recoveryTone,
        pack: samplePack,
      });

      return {
        ...prev,
        events: prev.events.map((ev) => (ev.id === targetEvent.id ? delayedEvent : ev)),
        activeDisruptionByEvent: {
          ...prev.activeDisruptionByEvent,
          [targetEvent.id]: disruption,
        },
      };
    });

    setDrawerMode('disruption');
    showStatusToast('Sample crisis active: Chief Guest +30m Late (+30m shifted)');
  };

  const handleTriggerDisruption = (params: {
    presetId: DisruptionPresetId;
    title: string;
    delayMinutes: number;
  }) => {
    const safeDelay = Math.max(0, Math.round(params.delayMinutes));
    setState((prev) => {
      const targetEvent =
        prev.events.find((ev) => ev.id === prev.activeEventId) ?? prev.events[0];
      if (!targetEvent) return prev;

      const updatedEvent = applyDisruptionDelayToEvent(targetEvent, safeDelay);
      const disruption = createActiveDisruption({
        presetId: params.presetId,
        title: params.title,
        delayMinutes: safeDelay,
        tone: prev.recoveryTone,
        pack: null,
      });

      return {
        ...prev,
        events: prev.events.map((ev) => (ev.id === targetEvent.id ? updatedEvent : ev)),
        activeDisruptionByEvent: {
          ...prev.activeDisruptionByEvent,
          [targetEvent.id]: disruption,
        },
      };
    });

    setDrawerMode('disruption');
    showStatusToast(
      safeDelay > 0
        ? `Disruption logged: ${params.title} (+${safeDelay}m shifted)`
        : `Disruption alert logged: ${params.title}`
    );
  };

  const handleLoadSamplePackIntoActive = () => {
    setState((prev) => {
      const targetEvent =
        prev.events.find((ev) => ev.id === prev.activeEventId) ?? prev.events[0];
      if (!targetEvent) return prev;
      const existing = prev.activeDisruptionByEvent[targetEvent.id];
      if (!existing) return prev;

      const samplePack = buildSampleChiefGuestRecoveryPack(targetEvent, existing.tone);
      return {
        ...prev,
        activeDisruptionByEvent: {
          ...prev.activeDisruptionByEvent,
          [targetEvent.id]: {
            ...existing,
            pack: samplePack,
          },
        },
      };
    });
    showStatusToast('Loaded Zero-API 4-part crew recovery sample pack');
  };

  const handleToggleChecklistItem = (itemId: string) => {
    setState((prev) => {
      const existing = prev.activeDisruptionByEvent[activeEvent.id];
      if (!existing) return prev;
      return {
        ...prev,
        activeDisruptionByEvent: {
          ...prev.activeDisruptionByEvent,
          [activeEvent.id]: toggleDisruptionChecklistItem(existing, itemId),
        },
      };
    });
  };

  const handleApplyReflowClick = () => {
    showStatusToast('Auto-Reflow activates in the next build step');
  };

  const handleDismissCrisis = () => {
    setState((prev) => ({
      ...prev,
      activeDisruptionByEvent: {
        ...prev.activeDisruptionByEvent,
        [activeEvent.id]: null,
      },
    }));
    if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
      setDrawerMode('cue');
    } else {
      setDrawerMode('closed');
    }
    showStatusToast('Crisis dismissed and resolved');
  };

  const handleSelectCue = (cueId: string) => {
    setState((prev) => ({
      ...prev,
      selectedCueIdByEvent: {
        ...prev.selectedCueIdByEvent,
        [activeEvent.id]: cueId,
      },
    }));
    setDrawerMode('cue');
  };

  const handleSelectCueByOffset = (offset: -1 | 1) => {
    if (!selectedCue) return;
    const currentIdx = computedCues.findIndex((c) => c.id === selectedCue.id);
    const nextCue = computedCues[currentIdx + offset];
    if (nextCue) {
      handleSelectCue(nextCue.id);
    }
  };

  const handleOpenEditor = () => {
    setDrawerMode('cue');
  };

  const handleOpenRecoveryPack = () => {
    setDrawerMode('disruption');
  };

  const handleClosePanel = () => {
    setDrawerMode('closed');
  };

  return (
    <div className="min-h-screen bg-[#070A10] text-slate-100">
      <TopBroadcastBar
        events={state.events}
        activeEvent={activeEvent}
        showClockText={showClockText}
        demoMode={state.demoMode}
        drift={drift}
        summary={summary}
        isDisruptionConsoleOpen={isDisruptionConsoleOpen}
        hasActiveDisruption={activeDisruption !== null}
        onSelectEvent={handleSelectEvent}
        onOpenEventSettings={() => setIsSettingsOpen(true)}
        onToggleDemoMode={handleToggleDemoMode}
        onOpenDisruptionConsole={() => setIsDisruptionConsoleOpen(true)}
      />

      <main className="mx-auto max-w-[1440px] px-3 py-4 sm:px-5 sm:py-5 lg:px-6 lg:py-6">
        <div className="flex items-stretch gap-6">
          {/* Main Live Desk & Timeline Canvas */}
          <div className="min-w-0 flex-1 space-y-4">
            {computedCues.length > 0 && (
              <LiveStageDeck
                onAirCue={onAirCue}
                nextUpCue={nextUpCue}
                countdown={countdown}
                isPaused={activeRuntime.isPaused}
                summary={summary}
                onAdjustDuration={handleAdjustActiveDuration}
                onFinishNow={handleFinishNow}
                onTogglePause={handleTogglePause}
                onSelectCue={handleSelectCue}
                onResetEvent={handleResetEvent}
              />
            )}

            <TimelineSummaryStrip
              event={activeEvent}
              summary={summary}
              drawerMode={drawerMode}
              hasActiveDisruption={activeDisruption !== null}
              onAddCue={handleAddCue}
              onOpenSmartImport={() => setIsSmartImportOpen(true)}
              onOpenEditor={handleOpenEditor}
              onOpenRecoveryPack={handleOpenRecoveryPack}
            />

            {computedCues.length === 0 ? (
              <section
                aria-label="Empty run-sheet timeline"
                className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-700/80 bg-[#0C111B] px-6 py-12 text-center"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-cyan-500/35 bg-cyan-500/12 text-cyan-300">
                  <ListPlus className="h-6 w-6" aria-hidden="true" />
                </div>
                <h2 className="mt-4 text-base sm:text-lg font-bold text-slate-100">
                  No cues in this run-sheet yet
                </h2>
                <p className="mt-1.5 max-w-md text-xs sm:text-sm text-slate-400">
                  Start building your backstage schedule from{' '}
                  <span className="tabular-clock font-semibold text-slate-200">
                    {activeEvent.startTime}
                  </span>{' '}
                  with a venue hard stop at{' '}
                  <span className="tabular-clock font-semibold text-amber-300">
                    {activeEvent.hardStopTime}
                  </span>
                  .
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setIsSmartImportOpen(true)}
                    className="inline-flex min-h-[46px] items-center gap-2 rounded-lg border border-indigo-400/60 bg-indigo-500/15 px-4 py-2.5 text-sm font-bold text-indigo-200 transition-colors hover:border-indigo-300 hover:bg-indigo-500/25 hover:text-white cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-300"
                  >
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                    <span>Smart Import Schedule</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleAddCue}
                    className="inline-flex min-h-[46px] items-center gap-2 rounded-lg border border-cyan-400/70 bg-cyan-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-cyan-500 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
                  >
                    <Plus className="h-4.5 w-4.5" aria-hidden="true" />
                    <span>Add First Cue</span>
                  </button>
                </div>
              </section>
            ) : (
              <section aria-label="Run-sheet cue timeline" className="space-y-3">
                {computedCues.map((cue, idx) => (
                  <CueCard
                    key={cue.id}
                    cue={cue}
                    totalCues={computedCues.length}
                    isSelected={drawerMode === 'cue' && selectedCue?.id === cue.id}
                    isDragging={dragIndex === idx}
                    isDragOver={dragOverIndex === idx && dragIndex !== null && dragIndex !== idx}
                    onSelect={handleSelectCue}
                    onMove={handleMoveCueByDirection}
                    onDragStart={(index) => setDragIndex(index)}
                    onDragOver={(index) => setDragOverIndex(index)}
                    onDrop={(toIndex) => {
                      if (dragIndex !== null) {
                        handleReorderCue(dragIndex, toIndex);
                      }
                      setDragIndex(null);
                      setDragOverIndex(null);
                    }}
                    onDragEnd={() => {
                      setDragIndex(null);
                      setDragOverIndex(null);
                    }}
                  />
                ))}

                {/* Subtle bottom-of-timeline + Add Cue button */}
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={handleAddCue}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-dashed border-slate-800 bg-[#0B0F17]/70 px-4 py-2.5 text-xs font-semibold text-slate-400 transition-colors hover:border-cyan-500/50 hover:bg-[#0F1623] hover:text-cyan-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    <span>Add Cue to End of Run-Sheet</span>
                  </button>
                </div>
              </section>
            )}
          </div>

          {/* Collapsible Manual Cue Editor / 4-Part Crew Recovery Pack Panel & Mobile Sheet */}
          <SidePanel
            mode={drawerMode}
            selectedCue={selectedCue}
            totalCues={computedCues.length}
            hardStopTime={activeEvent.hardStopTime}
            activeDisruption={activeDisruption}
            onClose={handleClosePanel}
            onSelectTab={(tab) => setDrawerMode(tab)}
            onSelectCueByOffset={handleSelectCueByOffset}
            onUpdateCueFields={handleUpdateCueFields}
            onSetCueStatus={handleSetCueStatus}
            onDuplicateCue={handleDuplicateCue}
            onDeleteCue={handleDeleteCue}
            onMoveCue={handleMoveCueByDirection}
            onOpenDisruptionConsole={() => setIsDisruptionConsoleOpen(true)}
            onSimulateSampleCrisis={handleSimulateSampleCrisis}
            onLoadSamplePackIntoActive={handleLoadSamplePackIntoActive}
            onChangeActiveTone={handleSelectRecoveryTone}
            onToggleChecklistItem={handleToggleChecklistItem}
            onApplyReflowClick={handleApplyReflowClick}
            onDismissCrisis={handleDismissCrisis}
          />
        </div>
      </main>

      {/* Live Disruption Console Modal */}
      <DisruptionConsoleModal
        isOpen={isDisruptionConsoleOpen}
        activeEventTitle={activeEvent.title}
        summary={summary}
        recoveryTone={state.recoveryTone}
        activeDisruption={activeDisruption}
        onClose={() => setIsDisruptionConsoleOpen(false)}
        onSelectTone={handleSelectRecoveryTone}
        onSimulateSampleCrisis={handleSimulateSampleCrisis}
        onTriggerDisruption={handleTriggerDisruption}
        onOpenRecoveryDrawer={handleOpenRecoveryPack}
      />

      {/* Event & Venue Settings Modal */}
      <EventSettingsModal
        isOpen={isSettingsOpen}
        event={activeEvent}
        summary={summary}
        totalEventsCount={state.events.length}
        onClose={() => setIsSettingsOpen(false)}
        onUpdateSettings={handleUpdateEventSettings}
        onSetBaseline={handleSetBaseline}
        onCreateBlankEvent={handleCreateBlankEvent}
        onDeleteEvent={handleDeleteCurrentEvent}
        onResetAllDemos={handleResetAllDemos}
      />

      {/* Smart Schedule Import Modal */}
      <SmartImportModal
        isOpen={isSmartImportOpen}
        activeEventTitle={activeEvent.title}
        onClose={() => setIsSmartImportOpen(false)}
        onCreateNewEvent={handleImportCreateNewEvent}
        onReplaceCurrentEvent={handleImportReplaceCurrentEvent}
      />

      {/* 5-Second Floating Undo Delete Toast */}
      {undoDelete && (
        <UndoToast
          message={`Deleted "${undoDelete.deletedTitle}"`}
          onUndo={handleUndoDelete}
          onDismiss={clearUndoToast}
        />
      )}

      {/* Confirmation Toast (e.g., Smart Import success) */}
      {!undoDelete && statusToast && (
        <UndoToast message={statusToast} tone="success" onDismiss={clearStatusToast} />
      )}
    </div>
  );
}
