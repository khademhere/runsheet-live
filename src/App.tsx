import { useEffect, useMemo, useState } from 'react';
import { CueCard } from './components/CueCard';
import { LiveStageDeck } from './components/LiveStageDeck';
import { SidePanel } from './components/SidePanel';
import { TimelineSummaryStrip } from './components/TimelineSummaryStrip';
import { TopBroadcastBar } from './components/TopBroadcastBar';
import { SEED_EVENTS } from './data/seedEvents';
import { DrawerMode, PersistedRunSheetState } from './types/runsheet';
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
import { loadRunSheetState, saveRunSheetState } from './utils/storage';

function getInitialDrawerMode(): DrawerMode {
  if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
    return 'cue';
  }
  return 'closed';
}

export default function App() {
  const [state, setState] = useState<PersistedRunSheetState>(() => loadRunSheetState());
  const [drawerMode, setDrawerMode] = useState<DrawerMode>(() => getInitialDrawerMode());
  const [nowDate, setNowDate] = useState<Date>(() => new Date());

  // Persist every state change cleanly to browser localStorage
  useEffect(() => {
    saveRunSheetState(state);
  }, [state]);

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
      };
    });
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

  const handleToggleDisruption = () => {
    setDrawerMode((prev) => (prev === 'disruption' ? 'closed' : 'disruption'));
  };

  const handleOpenInspector = () => {
    setDrawerMode('cue');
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
        drawerMode={drawerMode}
        onSelectEvent={handleSelectEvent}
        onToggleDemoMode={handleToggleDemoMode}
        onToggleDisruption={handleToggleDisruption}
      />

      <main className="mx-auto max-w-[1440px] px-3 py-4 sm:px-5 sm:py-5 lg:px-6 lg:py-6">
        <div className="flex items-stretch gap-6">
          {/* Main Live Desk & Timeline Canvas */}
          <div className="min-w-0 flex-1 space-y-4">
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

            <TimelineSummaryStrip
              event={activeEvent}
              summary={summary}
              drawerMode={drawerMode}
              onOpenInspector={handleOpenInspector}
            />

            <section aria-label="Run-sheet cue timeline" className="space-y-3">
              {computedCues.map((cue) => (
                <CueCard
                  key={cue.id}
                  cue={cue}
                  isSelected={drawerMode === 'cue' && selectedCue?.id === cue.id}
                  onSelect={handleSelectCue}
                />
              ))}
            </section>
          </div>

          {/* Collapsible Inspector / Disruption Side Panel & Mobile Sheet */}
          <SidePanel
            mode={drawerMode}
            selectedCue={selectedCue}
            totalCues={computedCues.length}
            hardStopTime={activeEvent.hardStopTime}
            onClose={handleClosePanel}
            onSelectCueByOffset={handleSelectCueByOffset}
            onReturnToCue={handleOpenInspector}
          />
        </div>
      </main>
    </div>
  );
}
