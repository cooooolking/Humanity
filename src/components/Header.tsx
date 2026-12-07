import type { ActiveTab } from '../types/archive';

interface HeaderProps {
  activeTab: ActiveTab;
  pendingAlertCount: number;
  onSelectTab: (tab: ActiveTab) => void;
  onOpenStudio: () => void;
}

const NAV_ITEMS: { id: ActiveTab; label: string }[] = [
  { id: 'globe', label: '星图地球' },
  { id: 'appraisal', label: '鉴定池' },
  { id: 'archive', label: '纸页馆藏' },
  { id: 'ledger', label: '链上存证' },
  { id: 'collection', label: '我的珍藏' },
];

export function Header({
  activeTab,
  pendingAlertCount,
  onSelectTab,
  onOpenStudio,
}: HeaderProps) {
  const isGlobe = activeTab === 'globe';

  return (
    <header
      className={
        isGlobe
          ? 'fixed top-0 left-0 right-0 z-30 bg-[#050A14]/48 border-b border-white/10'
          : 'sticky top-0 z-30 bg-white/78 backdrop-blur-md border-b border-slate-900/8'
      }
    >
      <div className="max-w-[1320px] mx-auto px-5 md:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Macroscopic Humanity editorial wordmark */}
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            onSelectTab('globe');
          }}
          className={`font-brand text-[1.85rem] font-semibold leading-none whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-400 focus-visible:outline-offset-4 ${
            isGlobe ? 'text-white/95' : 'text-slate-900'
          }`}
        >
          Humanity
        </a>

        {/* Zone 2: 5 whisper-quiet single-line nav links */}
        <nav aria-label="主导航" className="hidden md:flex items-center gap-7">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            const showAlert = item.id === 'appraisal' && pendingAlertCount > 0;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative py-1 text-[14px] whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-sky-400 focus-visible:outline-offset-4 ${
                  isGlobe
                    ? isActive
                      ? 'text-white font-medium'
                      : 'text-slate-300/78 hover:text-white'
                    : isActive
                    ? 'text-slate-950 font-medium'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <span>{item.label}</span>
                {showAlert && (
                  <span
                    className={`ml-1 font-archive-mono text-[11px] font-medium ${
                      isGlobe ? 'text-sky-300' : 'text-rose-600'
                    }`}
                  >
                    ({pendingAlertCount})
                  </span>
                )}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className={`absolute left-0 right-0 -bottom-0.5 h-[1.5px] rounded-full ${
                      isGlobe ? 'bg-sky-300/90' : 'bg-slate-900'
                    }`}
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 restrained translucent glass CTA */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onOpenStudio}
            className={`px-4 py-1.5 text-[13px] font-medium whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 ${
              isGlobe ? 'glass-btn-primary' : 'glass-action-primary'
            }`}
          >
            投递创作
          </button>
        </div>
      </div>

      {/* Compact single-row mobile nav bar */}
      <nav
        aria-label="移动端主导航"
        className={`md:hidden px-4 h-10 flex items-center justify-between gap-2 overflow-x-auto no-scrollbar ${
          isGlobe
            ? 'border-t border-white/10 bg-[#050A14]/65'
            : 'border-t border-slate-900/8 bg-white/85'
        }`}
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          const showAlert = item.id === 'appraisal' && pendingAlertCount > 0;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`px-2 py-1 text-xs whitespace-nowrap shrink-0 cursor-pointer ${
                isGlobe
                  ? isActive
                    ? 'text-white font-medium border-b border-sky-300'
                    : 'text-slate-300/80'
                  : isActive
                  ? 'text-slate-950 font-medium border-b border-slate-900'
                  : 'text-slate-500'
              }`}
            >
              {item.label}
              {showAlert ? `(${pendingAlertCount})` : ''}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
