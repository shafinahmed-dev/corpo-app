import { router } from '@inertiajs/react';
import {
    ArrowRight,
    BarChart3,
    Building2,
    Calendar,
    Clock,
    CornerDownLeft,
    FileText,
    Home,
    LifeBuoy,
    Loader2,
    MapPin,
    Megaphone,
    Receipt,
    Search,
    Settings,
    Sparkles,
    Users,
    X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';

type SearchScope =
    | 'all'
    | 'people'
    | 'notices'
    | 'checkins'
    | 'expenses'
    | 'letters'
    | 'tickets'
    | 'leave';

type MagicResultItem = {
    id: string;
    type: SearchScope | 'command';
    category: string;
    title: string;
    subtitle: string;
    badge?: string | null;
    ref?: string | null;
    href: string;
    score?: number;
};

type MagicSearchApiResponse = {
    query: string;
    scope: string;
    engine: string;
    ai_ready: boolean;
    ai_summary: string | null;
    total: number;
    results: MagicResultItem[];
};

interface MagicSearchBarProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    userId?: number;
    showTrigger?: boolean;
}

const SCOPE_CHIPS: { key: SearchScope; label: string }[] = [
    { key: 'all', label: 'All' },
    { key: 'people', label: 'People' },
    { key: 'notices', label: 'Notices' },
    { key: 'checkins', label: 'Check-Ins' },
    { key: 'expenses', label: 'TA/DA' },
    { key: 'letters', label: 'Letters' },
    { key: 'tickets', label: 'Help Desk' },
    { key: 'leave', label: 'Leave' },
];

const QUICK_COMMANDS: (MagicResultItem & { keywords: string })[] = [
    {
        id: 'cmd-apply-leave',
        type: 'command',
        category: 'Quick Action',
        title: 'Apply for Leave',
        subtitle: 'Submit time-off request with attachment & working-day calculation',
        badge: 'Leave Hub',
        href: '/leave?tab=apply',
        keywords: 'apply leave time off vacation sick casual holiday',
    },
    {
        id: 'cmd-checkin',
        type: 'command',
        category: 'Quick Action',
        title: 'Record Field Check-In',
        subtitle: 'Consent-only GPS site visit with optional photo',
        badge: 'Services',
        href: '/services?tab=checkins',
        keywords: 'field check in checkin gps site visit location',
    },
    {
        id: 'cmd-tada',
        type: 'command',
        category: 'Quick Action',
        title: 'Submit TA/DA Expense Claim',
        subtitle: 'Itemized BDT reimbursement claim with receipt upload',
        badge: 'Services',
        href: '/services?tab=expenses',
        keywords: 'tada ta da expense claim bdt reimbursement money transport meal',
    },
    {
        id: 'cmd-letter',
        type: 'command',
        category: 'Quick Action',
        title: 'Request Official HR Letter',
        subtitle: 'Bilingual EN / বাংলা NOC, Salary, Employment or Experience letter',
        badge: 'Services',
        href: '/services?tab=letters',
        keywords: 'letter noc salary certificate experience employment document bangla',
    },
    {
        id: 'cmd-ticket',
        type: 'command',
        category: 'Quick Action',
        title: 'Open Support Ticket / Speak Up',
        subtitle: 'IT support, office admin request, or confidential feedback',
        badge: 'Services',
        href: '/services?tab=tickets',
        keywords: 'help desk ticket support it speak up anonymous issue report',
    },
    {
        id: 'cmd-notices',
        type: 'command',
        category: 'Quick Action',
        title: 'Open Notice Board',
        subtitle: 'Read company circulars, pinned announcements & read receipts',
        badge: 'Notices',
        href: '/notices',
        keywords: 'notice board circular announcement pinned memo broadcast',
    },
    {
        id: 'cmd-reports',
        type: 'command',
        category: 'Quick Action',
        title: 'Monthly Reports & CSV Exports',
        subtitle: 'TA/DA summaries, leave logs, site check-ins & Excel exports',
        badge: 'Reports',
        href: '/reports',
        keywords: 'report reports monthly csv excel export summary payroll accounts',
    },
    {
        id: 'cmd-people',
        type: 'command',
        category: 'Quick Action',
        title: 'Team Directory & Org Chart',
        subtitle: 'Add employees, manage roles, branches, departments & tenure',
        badge: 'People',
        href: '/people',
        keywords: 'people org team directory employee boss branch department role',
    },
    {
        id: 'cmd-settings',
        type: 'command',
        category: 'Quick Action',
        title: 'Workspace Settings & Letterhead',
        subtitle: 'Update company name, logo, handle & official letterhead details',
        badge: 'Settings',
        href: '/workspace/settings',
        keywords: 'workspace settings logo branding slug letterhead signatory',
    },
    {
        id: 'cmd-dashboard',
        type: 'command',
        category: 'Quick Action',
        title: 'Go to Workspace Overview',
        subtitle: 'Return to home dashboard, KPI strip & holiday calendar',
        badge: 'Home',
        href: '/dashboard',
        keywords: 'home dashboard overview kpi calendar',
    },
];

function getItemIcon(type: MagicResultItem['type']) {
    switch (type) {
        case 'people':
            return Users;
        case 'notices':
            return Megaphone;
        case 'checkins':
            return MapPin;
        case 'expenses':
            return Receipt;
        case 'letters':
            return FileText;
        case 'tickets':
            return LifeBuoy;
        case 'leave':
            return Calendar;
        default:
            return Sparkles;
    }
}

function getCommandIcon(id: string) {
    if (id.includes('leave')) return Calendar;
    if (id.includes('checkin')) return MapPin;
    if (id.includes('tada')) return Receipt;
    if (id.includes('letter')) return FileText;
    if (id.includes('ticket')) return LifeBuoy;
    if (id.includes('notices')) return Megaphone;
    if (id.includes('reports')) return BarChart3;
    if (id.includes('people')) return Users;
    if (id.includes('settings')) return Settings;
    if (id.includes('dashboard')) return Home;
    return Building2;
}

function highlightText(text: string, query: string) {
    const clean = query.trim();
    if (!clean) return text;
    const tokens = clean
        .split(/\s+/)
        .filter((t) => t.length >= 2)
        .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    if (tokens.length === 0) return text;

    const regex = new RegExp(`(${tokens.join('|')})`, 'gi');
    const parts = text.split(regex);

    return parts.map((part, idx) =>
        idx % 2 === 1 ? (
            <mark
                key={idx}
                className="rounded bg-[#F0E14A]/70 px-0.5 font-semibold text-[#141416]"
            >
                {part}
            </mark>
        ) : (
            part
        ),
    );
}

export default function MagicSearchBar({
    open,
    onOpenChange,
    userId,
    showTrigger = true,
}: MagicSearchBarProps) {
    const [query, setQuery] = useState('');
    const [scope, setScope] = useState<SearchScope>('all');
    const [apiResults, setApiResults] = useState<MagicResultItem[]>([]);
    const [aiSummary, setAiSummary] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const [selectedIndex, setSelectedIndex] = useState(0);
    const [recentQueries, setRecentQueries] = useState<string[]>([]);

    const inputRef = useRef<HTMLInputElement | null>(null);
    const listRef = useRef<HTMLDivElement | null>(null);
    const recentStorageKey = `corpo_magic_recent_${userId ?? 'guest'}`;

    // Load recent searches
    useEffect(() => {
        try {
            const raw = window.localStorage.getItem(recentStorageKey);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed)) {
                    setRecentQueries(parsed.slice(0, 5));
                }
            }
        } catch {
            // ignore storage errors
        }
    }, [recentStorageKey]);

    const saveRecentQuery = (term: string) => {
        const clean = term.trim();
        if (clean.length < 2) return;
        const next = [clean, ...recentQueries.filter((r) => r.toLowerCase() !== clean.toLowerCase())].slice(0, 5);
        setRecentQueries(next);
        try {
            window.localStorage.setItem(recentStorageKey, JSON.stringify(next));
        } catch {
            // ignore storage errors
        }
    };

    // Global keyboard shortcut: Ctrl + K / Cmd + K (and Escape to close)
    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
                e.preventDefault();
                onOpenChange(!open);
                return;
            }
            if (e.key === 'Escape' && open) {
                e.preventDefault();
                onOpenChange(false);
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [open, onOpenChange]);

    // Auto-focus input whenever opened
    useEffect(() => {
        if (open) {
            window.setTimeout(() => inputRef.current?.focus(), 20);
        } else {
            setSelectedIndex(0);
        }
    }, [open]);

    // Debounced live search against /workspace/search
    useEffect(() => {
        const clean = query.trim();
        if (!open || clean.length === 0) {
            setApiResults([]);
            setAiSummary(null);
            setLoading(false);
            return;
        }

        const controller = new AbortController();
        setLoading(true);

        const timer = window.setTimeout(async () => {
            try {
                const params = new URLSearchParams({ q: clean, scope });
                const res = await fetch(`/workspace/search?${params.toString()}`, {
                    headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
                    signal: controller.signal,
                });
                if (!res.ok) throw new Error('Search failed');
                const data = (await res.json()) as MagicSearchApiResponse;
                setApiResults(data.results ?? []);
                setAiSummary(data.ai_summary ?? null);
            } catch (err) {
                if ((err as Error).name !== 'AbortError') {
                    setApiResults([]);
                }
            } finally {
                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            }
        }, 160);

        return () => {
            window.clearTimeout(timer);
            controller.abort();
        };
    }, [query, scope, open]);

    // Local instant matching for Quick Commands
    const matchedCommands = useMemo(() => {
        const clean = query.trim().toLowerCase();
        if (!clean) {
            return QUICK_COMMANDS;
        }
        if (scope !== 'all') {
            return [];
        }
        const tokens = clean.split(/\s+/).filter(Boolean);
        return QUICK_COMMANDS.filter((cmd) => {
            const haystack = `${cmd.title} ${cmd.subtitle} ${cmd.keywords}`.toLowerCase();
            return tokens.every((t) => haystack.includes(t));
        }).slice(0, 4);
    }, [query, scope]);

    // Combined flat list for seamless arrow-key navigation
    const flatItems: MagicResultItem[] = useMemo(() => {
        if (!query.trim()) {
            return matchedCommands;
        }
        return [...apiResults, ...matchedCommands];
    }, [query, apiResults, matchedCommands]);

    useEffect(() => {
        setSelectedIndex(0);
    }, [query, scope, flatItems.length]);

    // Scroll highlighted item into view
    useEffect(() => {
        const el = listRef.current?.querySelector<HTMLElement>(
            `[data-magic-index="${selectedIndex}"]`,
        );
        el?.scrollIntoView({ block: 'nearest' });
    }, [selectedIndex]);

    const handleSelect = (item: MagicResultItem) => {
        if (query.trim()) {
            saveRecentQuery(query);
        }
        onOpenChange(false);
        setQuery('');
        router.visit(item.href);
    };

    const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            if (flatItems.length > 0) {
                setSelectedIndex((prev) => (prev + 1) % flatItems.length);
            }
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            if (flatItems.length > 0) {
                setSelectedIndex((prev) => (prev - 1 + flatItems.length) % flatItems.length);
            }
        } else if (e.key === 'Enter' && flatItems[selectedIndex]) {
            e.preventDefault();
            handleSelect(flatItems[selectedIndex]);
        }
    };

    return (
        <>
            {/* Idle Floating Bottom Frosted Glass Pill */}
            {showTrigger && (
                <div
                    className={`fixed bottom-5 left-1/2 z-40 -translate-x-1/2 transition-all duration-200 ${
                        open
                            ? 'pointer-events-none translate-y-3 scale-95 opacity-0'
                            : 'translate-y-0 scale-100 opacity-100'
                    }`}
                >
                    <button
                        type="button"
                        onClick={() => onOpenChange(true)}
                        title="Search (Ctrl + K)"
                        aria-label="Open Search"
                        className="group flex h-11 items-center justify-center rounded-full border border-white/70 bg-white/35 px-5 text-[#141416] shadow-[0_10px_32px_rgba(20,20,22,0.12),inset_0_1px_1px_rgba(255,255,255,0.75)] backdrop-blur-2xl backdrop-saturate-150 transition-all duration-200 hover:-translate-y-0.5 hover:bg-white/55 hover:shadow-[0_14px_38px_rgba(37,99,235,0.16),inset_0_1px_1px_rgba(255,255,255,0.85)]"
                    >
                        <Sparkles className="h-4 w-4 text-[#141416] transition-transform duration-200 group-hover:scale-110" />
                    </button>
                </div>
            )}

            {/* Active Spotlight / Power-Search Modal */}
            {open && (
                <div
                    className="fixed inset-0 z-50 flex items-end justify-center bg-[#141416]/30 p-0 backdrop-blur-[4px] sm:items-center sm:px-4"
                    onMouseDown={(e) => {
                        if (e.target === e.currentTarget) {
                            onOpenChange(false);
                        }
                    }}
                >
                    <div className="flex h-[84dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-[28px] rounded-b-none border border-white/90 bg-white/92 text-[#141416] shadow-[0_28px_90px_rgba(20,20,22,0.24)] backdrop-blur-2xl sm:h-auto sm:max-h-[82vh] sm:rounded-[28px]">
                        {/* Search Input Row */}
                        <div className="flex items-center gap-3 border-b border-neutral-200/75 px-5 py-4">
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#141416] text-[#F0E14A]">
                                {loading ? (
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                    <Search className="h-4 w-4" />
                                )}
                            </span>
                            <input
                                ref={inputRef}
                                type="text"
                                value={query}
                                onChange={(e) => setQuery(e.target.value)}
                                onKeyDown={handleInputKeyDown}
                                placeholder="Search people, notices, sites, claims, or IDs (CHK-, EXP-, CRP-, TCK-, NTC-)..."
                                className="min-w-0 flex-1 bg-transparent text-base sm:text-sm font-semibold text-[#141416] placeholder:font-normal placeholder:text-[#646875] focus:outline-none"
                            />
                            {query && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setQuery('');
                                        inputRef.current?.focus();
                                    }}
                                    className="rounded-full bg-neutral-100 p-1.5 text-[#4D515E] hover:bg-neutral-200"
                                    title="Clear search"
                                >
                                    <X className="h-3.5 w-3.5" />
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={() => onOpenChange(false)}
                                className="rounded-full border border-neutral-200 bg-white px-2.5 py-1 font-mono text-[10px] font-bold text-[#646875] hover:bg-neutral-100"
                            >
                                ESC
                            </button>
                        </div>

                        {/* Scope Filter Chips */}
                        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar border-b border-neutral-200/60 bg-white/50 px-5 py-2.5">
                            {SCOPE_CHIPS.map((chip) => {
                                const active = scope === chip.key;
                                return (
                                    <button
                                        key={chip.key}
                                        type="button"
                                        onClick={() => setScope(chip.key)}
                                        className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                                            active
                                                ? 'bg-[#141416] text-white shadow-2xs'
                                                : 'bg-white/80 text-[#4D515E] hover:bg-white hover:text-[#141416]'
                                        }`}
                                    >
                                        {chip.label}
                                    </button>
                                );
                            })}
                        </div>

                        {/* Recent Searches (when input empty) */}
                        {!query.trim() && recentQueries.length > 0 && (
                            <div className="flex flex-wrap items-center gap-1.5 border-b border-neutral-200/50 px-5 py-2.5 text-[11px]">
                                <span className="inline-flex items-center gap-1 font-semibold text-[#646875]">
                                    <Clock className="h-3 w-3" /> Recent:
                                </span>
                                {recentQueries.map((term) => (
                                    <button
                                        key={term}
                                        type="button"
                                        onClick={() => setQuery(term)}
                                        className="rounded-full bg-neutral-100 px-2.5 py-0.5 font-medium text-[#141416] transition hover:bg-[#2563EB]/10 hover:text-[#2563EB]"
                                    >
                                        {term}
                                    </button>
                                ))}
                            </div>
                        )}

                        {/* Future AI Answer Slot (renders automatically once AI search is hooked up) */}
                        {aiSummary && (
                            <div className="mx-5 mt-3 rounded-2xl border border-[#2563EB]/20 bg-blue-50/80 px-4 py-3 text-xs text-[#141416]">
                                <p className="flex items-center gap-1.5 font-bold text-[#2563EB]">
                                    <Sparkles className="h-3.5 w-3.5" /> AI Insight
                                </p>
                                <p className="mt-1 leading-relaxed text-[#30333B]">{aiSummary}</p>
                            </div>
                        )}

                        {/* Results / Quick Commands List */}
                        <div ref={listRef} className="flex-1 overflow-y-auto px-3 py-3">
                            <p className="px-2.5 pb-1.5 text-[10px] font-bold tracking-wider text-[#646875] uppercase">
                                {query.trim()
                                    ? loading
                                        ? 'Searching workspace...'
                                        : `${flatItems.length} ${flatItems.length === 1 ? 'match' : 'matches'} for "${query.trim()}"`
                                    : 'Quick Actions & Navigation'}
                            </p>

                            {flatItems.length === 0 && !loading ? (
                                <div className="px-4 py-10 text-center">
                                    <p className="text-xs font-semibold text-[#141416]">
                                        No matching records found for “{query.trim()}”
                                    </p>
                                    <p className="mt-1 text-[11px] text-[#646875]">
                                        Try searching a teammate's name, site name, notice
                                        title, or reference ID like{' '}
                                        <span className="font-mono font-bold">CHK-2026-0001</span>.
                                    </p>
                                </div>
                            ) : (
                                <div className="space-y-1">
                                    {flatItems.map((item, idx) => {
                                        const isSelected = idx === selectedIndex;
                                        const Icon =
                                            item.type === 'command'
                                                ? getCommandIcon(item.id)
                                                : getItemIcon(item.type);

                                        return (
                                            <button
                                                key={item.id}
                                                type="button"
                                                data-magic-index={idx}
                                                onMouseEnter={() => setSelectedIndex(idx)}
                                                onClick={() => handleSelect(item)}
                                                className={`flex w-full items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5 text-left transition ${
                                                    isSelected
                                                        ? 'bg-[#2563EB]/10 text-[#141416]'
                                                        : 'hover:bg-neutral-100/75'
                                                }`}
                                            >
                                                <div className="flex min-w-0 items-center gap-3">
                                                    <span
                                                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition ${
                                                            isSelected
                                                                ? 'bg-[#2563EB] text-white shadow-xs'
                                                                : 'bg-neutral-100 text-[#4D515E]'
                                                        }`}
                                                    >
                                                        <Icon className="h-4 w-4" />
                                                    </span>
                                                    <div className="min-w-0">
                                                        <div className="flex flex-wrap items-center gap-1.5">
                                                            <span className="truncate text-xs font-bold text-[#141416]">
                                                                {highlightText(item.title, query)}
                                                            </span>
                                                            <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-[#4D515E] shadow-2xs">
                                                                {item.category}
                                                            </span>
                                                            {item.badge && (
                                                                <span className="rounded-full bg-[#F0E14A]/65 px-2 py-0.5 text-[10px] font-bold text-[#141416]">
                                                                    {item.badge}
                                                                </span>
                                                            )}
                                                            {item.ref && (
                                                                <span className="rounded-full bg-neutral-100 px-2 py-0.5 font-mono text-[10px] font-bold text-[#4D515E]">
                                                                    {item.ref}
                                                                </span>
                                                            )}
                                                        </div>
                                                        {item.subtitle && (
                                                            <p className="mt-0.5 truncate text-[11px] text-[#646875]">
                                                                {highlightText(
                                                                    item.subtitle,
                                                                    query,
                                                                )}
                                                            </p>
                                                        )}
                                                    </div>
                                                </div>

                                                <span
                                                    className={`shrink-0 transition ${
                                                        isSelected
                                                            ? 'text-[#2563EB] opacity-100'
                                                            : 'text-[#646875] opacity-40'
                                                    }`}
                                                >
                                                    {isSelected ? (
                                                        <CornerDownLeft className="h-3.5 w-3.5" />
                                                    ) : (
                                                        <ArrowRight className="h-3.5 w-3.5" />
                                                    )}
                                                </span>
                                            </button>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        {/* Footer Status Bar */}
                        <div className="flex flex-wrap items-center gap-3 border-t border-neutral-200/75 bg-white/60 px-5 py-2.5 text-[11px] text-[#646875]">
                            <span className="inline-flex items-center gap-1">
                                <kbd className="rounded bg-neutral-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#141416]">
                                    ↑↓
                                </kbd>
                                Navigate
                            </span>
                            <span className="inline-flex items-center gap-1">
                                <kbd className="rounded bg-neutral-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#141416]">
                                    ↵
                                </kbd>
                                Open
                            </span>
                            <span className="inline-flex items-center gap-1">
                                <kbd className="rounded bg-neutral-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#141416]">
                                    Esc
                                </kbd>
                                Close
                            </span>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}