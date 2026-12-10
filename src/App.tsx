import { useEffect, useMemo, useState } from 'react';
import { CueCard } from './components/CueCard';
import { SidePanel } from './components/SidePanel';
import { TimelineSummaryStrip } from './components/TimelineSummaryStrip';
import { TopBroadcastBar } from './components/TopBroadcastBar';
import { DrawerMode, PersistedRunSheetState } from './types/runsheet';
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

  // Persist every state change cleanly to browser localStorage
  useEffect(() => {
    saveRunSheetState(state);
  }, [state]);

  const activeEvent = useMemo(() => {
    return state.events.find((ev) => ev.id === state.activeEventId) ?? state.events[0];
  }, [state.events, state.activeEventId]);

  const computedCues = useMemo(() => computeEventSchedule(activeEvent), [activeEvent]);

  const summary = useMemo(
    () => computeEventSummary(activeEvent, computedCues),
    [activeEvent, computedCues]
  );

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
        drawerMode={drawerMode}
        onSelectEvent={handleSelectEvent}
        onToggleDisruption={handleToggleDisruption}
      />

      <main className="mx-auto max-w-[1440px] px-3 py-4 sm:px-5 sm:py-5 lg:px-6 lg:py-6">
        <div className="flex items-stretch gap-6">
          {/* Main Timeline Canvas */}
          <div className="min-w-0 flex-1 space-y-4">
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
