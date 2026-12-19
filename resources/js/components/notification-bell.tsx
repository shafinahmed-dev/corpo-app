import { router } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowUpRight,
    Bell,
    Calendar,
    CheckCheck,
    FileText,
    LifeBuoy,
    Megaphone,
    Receipt,
    RefreshCw,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

type NotificationItem = {
    id: string;
    group: 'action' | 'update';
    type: 'notice' | 'leave' | 'expense' | 'letter' | 'ticket';
    urgent: boolean;
    title: string;
    subtitle: string;
    badge: string;
    ref: string | null;
    href: string;
    time_ago: string;
    timestamp: number;
};

type NotificationFilter = 'all' | 'action' | 'update';

interface NotificationBellProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    userId?: number;
}

function getTypeStyle(type: NotificationItem['type'], urgent: boolean) {
    if (urgent) {
        return {
            Icon: AlertTriangle,
            className: 'bg-red-500 text-white',
        };
    }
    switch (type) {
        case 'notice':
            return { Icon: Megaphone, className: 'bg-[#F0E14A] text-[#141416]' };
        case 'leave':
            return { Icon: Calendar, className: 'bg-[#4E92A6] text-white' };
        case 'expense':
            return { Icon: Receipt, className: 'bg-[#2563EB] text-white' };
        case 'letter':
            return { Icon: FileText, className: 'bg-[#141416] text-white' };
        case 'ticket':
            return { Icon: LifeBuoy, className: 'bg-emerald-600 text-white' };
    }
}

export default function NotificationBell({
    open,
    onOpenChange,
    userId,
}: NotificationBellProps) {
    const [items, setItems] = useState<NotificationItem[]>([]);
    const [loading, setLoading] = useState(false);
    const [filter, setFilter] = useState<NotificationFilter>('all');
    const [seenIds, setSeenIds] = useState<string[]>([]);

    const containerRef = useRef<HTMLDivElement | null>(null);
    const storageKey = `corpo_notif_seen_${userId ?? 'guest'}`;

    useEffect(() => {
        try {
            const raw = window.localStorage.getItem(storageKey);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed)) {
                    setSeenIds(parsed.slice(-120));
                }
            }
        } catch {
            // ignore storage errors
        }
    }, [storageKey]);

    const persistSeen = (ids: string[]) => {
        const trimmed = Array.from(new Set(ids)).slice(-120);
        setSeenIds(trimmed);
        try {
            window.localStorage.setItem(storageKey, JSON.stringify(trimmed));
        } catch {
            // ignore storage errors
        }
    };

    const fetchNotifications = useCallback(async (showSpinner = false) => {
        if (showSpinner) setLoading(true);
        try {
            const res = await fetch('/workspace/notifications', {
                credentials: 'same-origin',
                headers: {
                    Accept: 'application/json',
                    'X-Requested-With': 'XMLHttpRequest',
                },
            });
            if (!res.ok) return;
            const data = (await res.json()) as { items?: NotificationItem[] };
            setItems(data.items ?? []);
        } catch {
            // ignore transient network errors
        } finally {
            if (showSpinner) setLoading(false);
        }
    }, []);

    // Initial load + smart 20s background polling (paused when tab is hidden)
    useEffect(() => {
        fetchNotifications(false);
        const timer = window.setInterval(() => {
            if (!document.hidden) {
                fetchNotifications(false);
            }
        }, 20000);
        return () => window.clearInterval(timer);
    }, [fetchNotifications]);

    // Refresh whenever opened
    useEffect(() => {
        if (open) {
            fetchNotifications(false);
        }
    }, [open, fetchNotifications]);

    // Close on click outside or Escape
    useEffect(() => {
        if (!open) return;

        const onMouseDown = (e: MouseEvent) => {
            if (
                containerRef.current &&
                !containerRef.current.contains(e.target as Node)
            ) {
                onOpenChange(false);
            }
        };
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                onOpenChange(false);
            }
        };

        document.addEventListener('mousedown', onMouseDown);
        window.addEventListener('keydown', onKeyDown);
        return () => {
            document.removeEventListener('mousedown', onMouseDown);
            window.removeEventListener('keydown', onKeyDown);
        };
    }, [open, onOpenChange]);

    const seenSet = useMemo(() => new Set(seenIds), [seenIds]);

    const unseenItems = useMemo(
        () => items.filter((item) => !seenSet.has(item.id)),
        [items, seenSet],
    );

    const hasUrgentUnseen = useMemo(
        () => unseenItems.some((item) => item.urgent),
        [unseenItems],
    );

    const actionCount = useMemo(
        () => items.filter((item) => item.group === 'action').length,
        [items],
    );

    const updateCount = useMemo(
        () => items.filter((item) => item.group === 'update').length,
        [items],
    );

    const filteredItems = useMemo(() => {
        if (filter === 'all') return items;
        return items.filter((item) => item.group === filter);
    }, [items, filter]);

    const handleMarkAllSeen = () => {
        persistSeen([...seenIds, ...items.map((i) => i.id)]);
    };

    const handleOpenItem = (item: NotificationItem) => {
        persistSeen([...seenIds, item.id]);
        onOpenChange(false);
        router.visit(item.href);
    };

    return (
        <div ref={containerRef} className="relative">
            <button
                type="button"
                onClick={() => onOpenChange(!open)}
                aria-label="Notifications"
                title="Notifications"
                className="relative flex h-10 w-10 items-center justify-center rounded-full border border-white/80 bg-white/75 text-[#141416] shadow-[0_4px_18px_rgba(20,20,22,0.05)] backdrop-blur-xl transition hover:bg-white"
            >
                <Bell className="h-4 w-4" />
                {unseenItems.length > 0 && (
                    <span
                        className={`absolute -top-0.5 -right-0.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full px-1 text-[9px] font-bold text-white shadow-sm ring-2 ring-white ${
                            hasUrgentUnseen ? 'bg-red-500' : 'bg-[#2563EB]'
                        }`}
                    >
                        {unseenItems.length > 9 ? '9+' : unseenItems.length}
                    </span>
                )}
            </button>

            {open && (
                <div className="fixed inset-x-3 top-[68px] z-50 sm:absolute sm:inset-x-auto sm:top-12 sm:right-0 sm:w-[390px] overflow-hidden rounded-[24px] border border-white/90 bg-white/92 text-[#141416] shadow-[0_24px_70px_rgba(20,20,22,0.18)] backdrop-blur-2xl backdrop-saturate-150">
                    {/* Header */}
                    <div className="flex items-center justify-between border-b border-neutral-200/75 px-4 py-3.5">
                        <div>
                            <h3 className="text-xs font-bold text-[#141416]">
                                Activity & Alerts
                            </h3>
                            <p className="text-[10px] text-[#646875]">
                                {actionCount > 0
                                    ? `${actionCount} pending${actionCount === 1 ? 'action' : 'actions'} in your workspace`
                                    : 'You are all caught up'}
                            </p>
                        </div>

                        <div className="flex items-center gap-1.5">
                            {unseenItems.length > 0 && (
                                <button
                                    type="button"
                                    onClick={handleMarkAllSeen}
                                    className="inline-flex items-center gap-1 rounded-full bg-neutral-100 px-2.5 py-1 text-[10px] font-semibold text-[#141416] transition hover:bg-neutral-200"
                                >
                                    <CheckCheck className="h-3 w-3 text-[#2563EB]" />
                                    Mark seen
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={() => fetchNotifications(true)}
                                title="Refresh"
                                className="flex h-7 w-7 items-center justify-center rounded-full bg-neutral-100 text-[#4D515E] transition hover:bg-neutral-200"
                            >
                                <RefreshCw
                                    className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> </button> </div> </div>  {/* Filter Pills */} <div className="flex items-center gap-1.5 border-b border-neutral-200/60 bg-white/55 px-4 py-2"> {( [ { key: 'all', label: `All (${items.length})` },
                                { key: 'action', label: `Action (${actionCount})` }, { key: 'update', label: `Updates (${updateCount})` },
                            ] as const
                        ).map((tab) => (
                            <button
                                key={tab.key}
                                type="button"
                                onClick={() => setFilter(tab.key)}
                                className={`rounded-full px-3 py-1 text-[10px] font-semibold transition ${
                                    filter === tab.key
                                        ? 'bg-[#141416] text-white'
                                        : 'bg-white/80 text-[#4D515E] hover:bg-white'
                                }`}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>

                    {/* List */}
                    <div className="max-h-[380px] overflow-y-auto p-2.5">
                        {filteredItems.length === 0 ? (
                            <div className="px-4 py-10 text-center">
                                <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-neutral-100 text-[#646875]">
                                    <Bell className="h-4 w-4" />
                                </div>
                                <p className="mt-2.5 text-xs font-semibold text-[#141416]">
                                    Nothing pending here
                                </p>
                                <p className="mt-0.5 text-[11px] text-[#646875]">
                                    Approvals, unread notices, and request decisions appear here
                                    live.
                                </p>
                            </div>
                        ) : (
                            <div className="space-y-1">
                                {filteredItems.map((item) => {
                                    const isUnseen = !seenSet.has(item.id);
                                    const { Icon, className: iconBg } = getTypeStyle(
                                        item.type,
                                        item.urgent,
                                    );

                                    return (
                                        <button
                                            key={item.id}
                                            type="button"
                                            onClick={() => handleOpenItem(item)}
                                            className={`group flex w-full items-start gap-3 rounded-2xl p-2.5 text-left transition ${
                                                isUnseen
                                                    ? 'bg-[#2563EB]/[0.06] hover:bg-[#2563EB]/[0.11]'
                                                    : 'hover:bg-neutral-100/80'
                                            }`}
                                        >
                                            <span
                                                className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl shadow-2xs ${iconBg}`}
                                            >
                                                <Icon className="h-3.5 w-3.5" />
                                            </span>

                                            <div className="min-w-0 flex-1">
                                                <div className="flex items-center justify-between gap-2">
                                                    <p className="truncate text-xs font-bold text-[#141416]">
                                                        {item.title}
                                                    </p>
                                                    {isUnseen && (
                                                        <span className="h-2 w-2 shrink-0 rounded-full bg-[#2563EB]" />
                                                    )}
                                                </div>

                                                <p className="mt-0.5 truncate text-[11px] text-[#4D515E]">
                                                    {item.subtitle}
                                                </p>

                                                <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10px]">
                                                    <span className="rounded-full bg-white px-2 py-0.5 font-semibold text-[#4D515E] shadow-2xs">
                                                        {item.badge}
                                                    </span>
                                                    {item.ref && (
                                                        <span className="rounded-full bg-neutral-100 px-2 py-0.5 font-mono font-bold text-[#4D515E]">
                                                            {item.ref}
                                                        </span>
                                                    )}
                                                    <span className="ml-auto text-[#646875]">
                                                        {item.time_ago}
                                                    </span>
                                                </div>
                                            </div>

                                            <ArrowUpRight className="mt-1 h-3.5 w-3.5 shrink-0 text-[#646875] opacity-0 transition group-hover:opacity-100" />
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}