import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Download, FileText, Printer } from 'lucide-react';
import { CrewRoleFilter } from '../types/runsheet';
import { getRoleLabel } from '../utils/crewTools';

interface ExportPrintMenuProps {
  roleFilter: CrewRoleFilter;
  onDownloadMarkdown: () => void;
  onPrintRunSheet: () => void;
}

export function ExportPrintMenu({
  roleFilter,
  onDownloadMarkdown,
  onPrintRunSheet,
}: ExportPrintMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const rolePrintLabel =
    roleFilter === 'all' ? 'All Crew full table' : `${getRoleLabel(roleFilter)} focused sheet`;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((prev) => !prev)}
        className={`inline-flex min-h-[44px] sm:min-h-[40px] items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 ${
          isOpen
            ? 'border-cyan-400/70 bg-[#152033] text-cyan-100'
            : 'border-slate-700/85 bg-[#121826] text-slate-200 hover:border-slate-600 hover:text-white'
        }`}
      >
        <Download className="h-3.5 w-3.5 text-slate-300 shrink-0" aria-hidden="true" />
        <span>Export / Print</span>
        <ChevronDown
          className={`h-3.5 w-3.5 text-slate-400 transition-transform ${isOpen ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>

      {isOpen && (
        <div
          role="menu"
          aria-label="Export and print run-sheet options"
          className="absolute right-0 top-full z-40 mt-1.5 w-64 rounded-xl border border-slate-700/90 bg-[#0F1623] p-1.5 shadow-2xl shadow-black/80"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setIsOpen(false);
              onDownloadMarkdown();
            }}
            className="flex w-full items-start gap-2.5 rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-slate-800/85 cursor-pointer"
          >
            <FileText className="mt-0.5 h-4 w-4 text-cyan-300 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <div className="text-xs font-bold text-slate-100">Download Markdown (.md)</div>
              <div className="mt-0.5 text-[11px] text-slate-400">
                Offline table backup + active recovery pack
              </div>
            </div>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setIsOpen(false);
              onPrintRunSheet();
            }}
            className="mt-0.5 flex w-full items-start gap-2.5 rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-slate-800/85 cursor-pointer"
          >
            <Printer className="mt-0.5 h-4 w-4 text-emerald-300 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <div className="text-xs font-bold text-slate-100">Print / Save PDF Run-Sheet</div>
              <div className="mt-0.5 text-[11px] text-slate-400">
                Ink-friendly sheet ({rolePrintLabel})
              </div>
            </div>
          </button>
        </div>
      )}
    </div>
  );
}
