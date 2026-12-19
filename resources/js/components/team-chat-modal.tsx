import { router } from '@inertiajs/react';
import {
    ArrowUpRight,
    Award,
    Building2,
    Calendar,
    Clock,
    FileText,
    Globe,
    Loader2,
    Lock,
    Mail,
    MapPin,
    MessageCircle,
    Receipt,
    Send,
    Shield,
    Users,
    X,
} from 'lucide-react';
import { type FormEvent, type KeyboardEvent, useCallback, useEffect, useRef, useState } from 'react';
import { type MemberProfilePayload } from '@/components/member-profile-summary';
import { formatRoleBadge } from '@/lib/role-badges';

export type ChatChannel = {
    key: string;
    kind: 'general' | 'department' | 'management';
    name: string;
    description: string;
    member_count: number;
    unread_count: number;
    latest_preview: string;
    latest_at: string | null;
};

type ChatMessageItem = {
    id: number;
    channel_key: string;
    member_id: number;
    is_mine: boolean;
    sender_name: string;
    sender_title: string;
    body: string;
    created_at: string | null;
    time_label: string;
    date_label: string;
};

interface TeamChatModalProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onUnreadChange?: (count: number) => void;
}

const REF_CODE_REGEX = /\b((?:CHK|EXP|CRP|TCK|NTC|LVE)-\d{4}-\d{3,6})\b/gi;

function getRefHref(code: string): string {
    const prefix = code.slice(0, 3).toUpperCase();
    switch (prefix) {
        case 'CHK':
            return '/services?tab=checkins';
        case 'EXP':
            return '/services?tab=expenses';
        case 'CRP':
            return '/services?tab=letters';
        case 'TCK':
            return '/services?tab=tickets';
        case 'NTC':
            return '/notices';
        case 'LVE':
            return '/leave?tab=balances';
        default:
            return '/dashboard';
    }
}

function getInitials(name: string): string {
    return name
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((p) => p[0]?.toUpperCase() ?? '')
        .join('');
}

function getXsrfToken(): string {
    const match = document.cookie
        .split('; ')
        .find((row) => row.startsWith('XSRF-TOKEN='));
    if (!match) return '';
    return decodeURIComponent(match.split('=').slice(1).join('='));
}

function getChannelIcon(kind: ChatChannel['kind']) {
    if (kind === 'department') return Building2;
    if (kind === 'management') return Shield;
    return Globe;
}

export default function TeamChatModal({
    open,
    onOpenChange,
    onUnreadChange,
}: TeamChatModalProps) {
    const [channels, setChannels] = useState<ChatChannel[]>([]);
    const [activeChannelKey, setActiveChannelKey] = useState<string>('general');
    const [messages, setMessages] = useState<ChatMessageItem[]>([]);
    const [loadingMessages, setLoadingMessages] = useState(false);
    const [sending, setSending] = useState(false);
    const [draft, setDraft] = useState('');
    const [errorText, setErrorText] = useState<string | null>(null);

    const [previewMemberId, setPreviewMemberId] = useState<number | null>(null);
    const [previewProfile, setPreviewProfile] = useState<MemberProfilePayload | null>(null);
    const [previewLoading, setPreviewLoading] = useState(false);
    const [previewError, setPreviewError] = useState<string | null>(null);

    const endRef = useRef<HTMLDivElement | null>(null);
    const inputRef = useRef<HTMLTextAreaElement | null>(null);
    const lastIdRef = useRef<number>(0);

    const fetchChannels = useCallback(async () => {
        try {
            const res = await fetch('/workspace/chat/channels', {
                credentials: 'same-origin',
                headers: {
                    Accept: 'application/json',
                    'X-Requested-With': 'XMLHttpRequest',
                },
            });
            if (!res.ok) return;
            const data = (await res.json()) as {
                total_unread: number;
                channels: ChatChannel[];
            };
            const list = data.channels ?? [];
            setChannels(list);
            onUnreadChange?.(data.total_unread ?? 0);

            if (list.length > 0 && !list.some((c) => c.key === activeChannelKey)) {
                setActiveChannelKey(list[0].key);
            }
        } catch {
            // ignore transient network errors
        }
    }, [activeChannelKey, onUnreadChange]);

    // Background polling for unread counts (every 12s when closed, 6s when open)
    useEffect(() => {
        fetchChannels();
        const interval = window.setInterval(fetchChannels, open ? 6000 : 12000);
        return () => window.clearInterval(interval);
    }, [fetchChannels, open]);

    // Global shortcut: Ctrl + J / Cmd + J to toggle Team Chat, Esc to close
    useEffect(() => {
        if (!open) {
            setPreviewMemberId(null);
            setPreviewProfile(null);
            setPreviewError(null);
        }
    }, [open]);

    const openMemberPreview = useCallback(async (memberId: number) => {
        setPreviewMemberId(memberId);
        setPreviewProfile(null);
        setPreviewError(null);
        setPreviewLoading(true);

        try {
            const res = await fetch(`/people/${memberId}/preview`, {
                credentials: 'same-origin',
                headers: {
                    Accept: 'application/json',
                    'X-Requested-With': 'XMLHttpRequest',
                },
            });
            if (!res.ok) {
                setPreviewError('Could not load member profile preview.');
                return;
            }
            const data = (await res.json()) as MemberProfilePayload;
            setPreviewProfile(data);
        } catch {
            setPreviewError('Network error while loading member preview.');
        } finally {
            setPreviewLoading(false);
        }
    }, []);

    useEffect(() => {
        const onKeyDown = (e: globalThis.KeyboardEvent) => {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'j') {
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

    const scrollToBottom = (smooth = false) => {
        window.setTimeout(() => {
            endRef.current?.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto' });
        }, 25);
    };

    // Initial load when opening or switching channels
    const loadChannelMessages = useCallback(
        async (channelKey: string, incremental: boolean) => {
            if (!incremental) {
                setLoadingMessages(true);
                setErrorText(null);
            }

            try {
                const afterId = incremental ? lastIdRef.current : 0;
                const params = new URLSearchParams({
                    channel: channelKey,
                    after_id: String(afterId),
                });
                const res = await fetch(`/workspace/chat/messages?${params.toString()}`, {
                    credentials: 'same-origin',
                    headers: {
                        Accept: 'application/json',
                        'X-Requested-With': 'XMLHttpRequest',
                    },
                });
                if (!res.ok) {
                    if (!incremental) {
                        setErrorText('Unable to load this conversation.');
                    }
                    return;
                }

                const data = (await res.json()) as { messages: ChatMessageItem[] };
                const incoming = data.messages ?? [];

                if (!incremental) {
                    setMessages(incoming);
                    lastIdRef.current = incoming.length > 0 ? incoming[incoming.length - 1].id : 0;
                    scrollToBottom(false);
                    fetchChannels();
                } else if (incoming.length > 0) {
                    setMessages((prev) => {
                        const existingIds = new Set(prev.map((m) => m.id));
                        const merged = [...prev];
                        for (const item of incoming) {
                            if (!existingIds.has(item.id)) {
                                merged.push(item);
                            }
                        }
                        return merged;
                    });
                    lastIdRef.current = incoming[incoming.length - 1].id;
                    scrollToBottom(true);
                    fetchChannels();
                }
            } catch {
                if (!incremental) {
                    setErrorText('Connection issue while loading messages.');
                }
            } finally {
                if (!incremental) {
                    setLoadingMessages(false);
                }
            }
        },
        [fetchChannels],
    );

    useEffect(() => {
        if (!open) return;
        lastIdRef.current = 0;
        loadChannelMessages(activeChannelKey, false);
        window.setTimeout(() => inputRef.current?.focus(), 60);

        const poll = window.setInterval(() => {
            loadChannelMessages(activeChannelKey, true);
        }, 3500);

        return () => window.clearInterval(poll);
    }, [open, activeChannelKey, loadChannelMessages]);

    const handleSend = async (e?: FormEvent) => {
        e?.preventDefault();
        const text = draft.trim();
        if (!text || sending) return;

        setSending(true);
        setErrorText(null);

        try {
            const xsrf = getXsrfToken();
            const metaCsrf =
                document
                    .querySelector<HTMLMetaElement>('meta[name="csrf-token"]')
                    ?.getAttribute('content') ?? '';

            const res = await fetch('/workspace/chat/messages', {
                method: 'POST',
                credentials: 'same-origin',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-Requested-With': 'XMLHttpRequest',
                    ...(xsrf ? { 'X-XSRF-TOKEN': xsrf } : {}),
                    ...(metaCsrf ? { 'X-CSRF-TOKEN': metaCsrf } : {}),
                },
                body: JSON.stringify({
                    channel_key: activeChannelKey,
                    body: text,
                }),
            });

            if (!res.ok) {
                setErrorText('Could not send message. Please refresh and try again.');
                return;
            }

            const data = (await res.json()) as { message: ChatMessageItem };
            setDraft('');
            if (data.message) {
                setMessages((prev) =>
                    prev.some((m) => m.id === data.message.id) ? prev : [...prev, data.message],
                );
                lastIdRef.current = Math.max(lastIdRef.current, data.message.id);
                scrollToBottom(true);
                fetchChannels();
            }
        } catch {
            setErrorText('Network error while sending message.');
        } finally {
            setSending(false);
            window.setTimeout(() => inputRef.current?.focus(), 10);
        }
    };

    const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSend();
        }
    };

    const renderBodyWithRefs = (body: string, isMine: boolean) => {
        const parts = body.split(REF_CODE_REGEX);
        return parts.map((part, idx) => {
            if (/^(?:CHK|EXP|CRP|TCK|NTC|LVE)-\d{4}-\d{3,6}$/i.test(part)) {
                const upper = part.toUpperCase();
                return (
                    <button
                        key={idx}
                        type="button"
                        onClick={() => {
                            onOpenChange(false);
                            router.visit(getRefHref(upper));
                        }}
                        className={`mx-0.5 inline-flex items-center rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold underline decoration-dotted underline-offset-2 transition ${
                            isMine
                                ? 'bg-white/20 text-[#F0E14A] hover:bg-white/30'
                                : 'bg-[#2563EB]/10 text-[#2563EB] hover:bg-[#2563EB]/20'
                        }`}
                    >
                        {upper}
                    </button>
                );
            }
            return <span key={idx}>{part}</span>;
        });
    };

    if (!open) {
        return null;
    }

    const activeChannel =
        channels.find((c) => c.key === activeChannelKey) ?? channels[0] ?? null;

    return (
        <div
            className="fixed inset-0 z-50 flex items-end justify-center bg-[#141416]/30 p-0 backdrop-blur-[4px] sm:items-center sm:px-4"
            onMouseDown={(e) => {
                if (e.target === e.currentTarget) {
                    onOpenChange(false);
                }
            }}
        >
            <div className="flex h-[88dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-[28px] rounded-b-none border border-white/90 bg-white/90 text-[#141416] shadow-[0_28px_90px_rgba(20,20,22,0.24)] backdrop-blur-2xl backdrop-saturate-150 sm:h-[78vh] sm:max-h-[680px] sm:rounded-[28px]">
                {/* Header Row */}
                <div className="flex items-center justify-between gap-3 border-b border-neutral-200/75 px-5 py-3.5">
                    <div className="flex items-center gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#141416] text-white">
                            <MessageCircle className="h-4 w-4" />
                        </span>
                        <div>
                            <h2 className="text-sm font-bold text-[#141416]">
                                Workspace Conversations
                            </h2>
                            <p className="flex items-center gap-1.5 text-[11px] text-[#646875]">
                                <Lock className="h-3 w-3 text-[#2563EB]" />
                                <span>
                                    {activeChannel?.description ?? 'Territorial team channels'}
                                </span>
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        {activeChannel && (
                            <span className="hidden items-center gap-1 rounded-full bg-white/85 px-2.5 py-1 text-[10px] font-semibold text-[#4D515E] shadow-2xs sm:inline-flex">
                                <Users className="h-3 w-3" />
                                {activeChannel.member_count}{' '}
                                {activeChannel.member_count === 1 ? 'member' : 'members'}
                            </span>
                        )}
                        <button
                            type="button"
                            onClick={() => onOpenChange(false)}
                            className="rounded-full border border-neutral-200 bg-white p-1.5 text-[#646875] hover:bg-neutral-100 hover:text-[#141416]"
                            title="Close (Esc)"
                        >
                            <X className="h-4 w-4" />
                        </button>
                    </div>
                </div>

                {/* Territorial Channel Pills */}
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar border-b border-neutral-200/60 bg-white/50 px-5 py-2.5">
                    {channels.map((ch) => {
                        const Icon = getChannelIcon(ch.kind);
                        const isActive = ch.key === activeChannelKey;
                        return (
                            <button
                                key={ch.key}
                                type="button"
                                onClick={() => setActiveChannelKey(ch.key)}
                                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                                    isActive
                                        ? 'bg-[#141416] text-white shadow-xs'
                                        : 'bg-white/80 text-[#4D515E] hover:bg-white hover:text-[#141416]'
                                }`}
                            >
                                <Icon className="h-3.5 w-3.5" />
                                <span>{ch.name}</span>
                                {ch.unread_count > 0 && !isActive && (
                                    <span className="ml-0.5 rounded-full bg-[#2563EB] px-1.5 py-0.2 text-[10px] font-bold text-white">
                                        {ch.unread_count}
                                    </span>
                                )}
                            </button>
                        );
                    })}
                </div>

                {/* Message Feed */}
                <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
                    {loadingMessages ? (
                        <div className="flex h-full items-center justify-center text-xs text-[#646875]">
                            <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#2563EB]" />
                            Loading conversation...
                        </div>
                    ) : messages.length === 0 ? (
                        <div className="flex h-full flex-col items-center justify-center text-center">
                            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/85 text-[#141416] shadow-xs">
                                <MessageCircle className="h-5 w-5" />
                            </div>
                            <p className="mt-3 text-xs font-bold text-[#141416]">
                                Start the conversation in {activeChannel?.name ?? 'General'}
                            </p>
                            <p className="mt-1 max-w-xs text-[11px] text-[#646875]">
                                {activeChannel?.description}. You can also paste any Corpo ID
                                (like <span className="font-mono font-semibold">EXP-2026-0001</span>
                                ) to make it clickable.
                            </p>
                        </div>
                    ) : (
                        messages.map((msg, idx) => {
                            const prev = messages[idx - 1];
                            const showDateDivider = !prev || prev.date_label !== msg.date_label;

                            return (
                                <div key={msg.id}>
                                    {showDateDivider && (
                                        <div className="my-2 flex justify-center">
                                            <span className="rounded-full bg-white/80 px-3 py-0.5 text-[10px] font-semibold text-[#646875] shadow-2xs">
                                                {msg.date_label}
                                            </span>
                                        </div>
                                    )}

                                    <div
                                        className={`flex items-end gap-2.5 ${
                                            msg.is_mine ? 'justify-end' : 'justify-start'
                                        }`}
                                    >
                                        <button
                                            type="button"
                                            onClick={() => openMemberPreview(msg.member_id)}
                                            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#141416] text-[10px] font-bold text-white transition hover:scale-105 cursor-pointer"
                                            title={`View ${msg.sender_name}'s profile`}
                                        >
                                            {getInitials(msg.sender_name)}
                                        </button>

                                        <div
                                            className={`max-w-[78%] rounded-2xl px-3.5 py-2.5 text-xs shadow-2xs ${
                                                msg.is_mine
                                                    ? 'rounded-br-md bg-[#141416] text-white'
                                                    : 'rounded-bl-md border border-white/90 bg-white/95 text-[#141416]'
                                            }`}
                                        >
                                            <div className="mb-1 flex items-center gap-1.5">
                                                <button
                                                    type="button"
                                                    onClick={() => openMemberPreview(msg.member_id)}
                                                    className={`cursor-pointer text-[11px] font-bold hover:underline ${
                                                        msg.is_mine ? 'text-white/95' : 'text-[#141416]'
                                                    }`}
                                                >
                                                    {msg.sender_name} {msg.is_mine && '(You)'}
                                                </button>
                                                {msg.sender_title && (
                                                    <span className={`text-[10px] ${msg.is_mine ? 'text-neutral-300' : 'text-[#646875]'}`}>
                                                        • {msg.sender_title}
                                                    </span>
                                                )}
                                            </div>

                                            <p className="leading-relaxed whitespace-pre-wrap break-words">
                                                {renderBodyWithRefs(msg.body, msg.is_mine)}
                                            </p>

                                            <p
                                                className={`mt-1 text-right text-[10px] ${
                                                    msg.is_mine
                                                        ? 'text-neutral-400'
                                                        : 'text-[#646875]'
                                                }`}
                                            >
                                                {msg.time_label}
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            );
                        })
                    )}
                    <div ref={endRef} />
                </div>

                {/* Error Bar */}
                {errorText && (
                    <div className="mx-5 mb-2 rounded-xl bg-red-50 px-3 py-1.5 text-[11px] font-semibold text-red-700">
                        {errorText}
                    </div>
                )}

                {/* Composer */}
                <form
                    onSubmit={handleSend}
                    className="flex items-end gap-2 border-t border-neutral-200/75 bg-white/70 px-4 py-3"
                >
                    <textarea
                        ref={inputRef}
                        rows={1}
                        value={draft}
                        onChange={(e) => setDraft(e.target.value)}
                        onKeyDown={handleKeyDown}
                        placeholder={`Message ${activeChannel?.name ?? 'General'}...`}
                        className="max-h-28 min-h-[38px] flex-1 resize-none rounded-2xl border border-neutral-200/90 bg-white px-3.5 py-2 text-base sm:text-xs font-medium text-[#141416] placeholder:text-[#646875] focus:border-[#2563EB] focus:outline-none"
                    />
                    <button
                        type="submit"
                        disabled={sending || !draft.trim()}
                        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#141416] text-white shadow-xs transition hover:bg-black/85 disabled:opacity-40"
                        title="Send (Enter)"
                    >
                        {sending ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                            <Send className="h-4 w-4" />
                        )}
                    </button>
                </form>
            </div>

            {/* Member Quick-View Popup Modal */}
            {previewMemberId !== null && (
                <div
                    className="fixed inset-0 z-[60] flex items-center justify-center bg-[#141416]/40 p-4 backdrop-blur-[6px]"
                    onMouseDown={(e) => {
                        if (e.target === e.currentTarget) {
                            setPreviewMemberId(null);
                        }
                    }}
                >
                    <div className="flex max-h-[85vh] w-full max-w-lg flex-col overflow-hidden rounded-[24px] border border-white/90 bg-white/95 text-[#141416] shadow-[0_32px_100px_rgba(20,20,22,0.3)] backdrop-blur-2xl">
                        {/* Header */}
                        <div className="flex items-center justify-between border-b border-neutral-200/80 px-5 py-4">
                            <div className="flex items-center gap-3">
                                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#141416] text-xs font-bold text-white shadow-xs">
                                    {previewProfile ? previewProfile.member.initials : '...'}
                                </span>
                                <div>
                                    <div className="flex items-center gap-2">
                                        <h3 className="text-sm font-bold text-[#141416]">
                                            {previewProfile ? previewProfile.member.name : 'Loading Profile...'}
                                        </h3>
                                        {previewProfile?.is_self && (
                                            <span className="rounded-full bg-[#2563EB]/10 px-2 py-0.5 text-[10px] font-bold text-[#2563EB]">
                                                You
                                            </span>
                                        )}
                                    </div>
                                    <p className="text-[11px] text-[#646875]">
                                        {previewProfile ? previewProfile.member.job_title : 'Member Quick View'}
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setPreviewMemberId(null)}
                                className="rounded-full border border-neutral-200 bg-white p-1.5 text-[#646875] hover:bg-neutral-100 hover:text-[#141416]"
                                title="Close Quick View"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>
                        {/* Content Area */}
                        <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
                            {previewLoading ? (
                                <div className="flex h-48 items-center justify-center text-[#646875]">
                                    <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#2563EB]" />
                                    Loading member profile...
                                </div>
                            ) : previewError ? (
                                <div className="rounded-2xl bg-red-50 p-4 text-red-700">
                                    {previewError}
                                </div>
                            ) : previewProfile ? (
                                <>
                                    {/* Badges / Tenure row */}
                                    <div className="flex flex-wrap items-center gap-1.5">
                                        {previewProfile.member.tenure_label && (
                                            <span className="inline-flex items-center gap-1 rounded-full bg-[#F0E14A] px-2.5 py-1 text-[10px] font-bold text-[#141416]">
                                                <Calendar className="h-3 w-3" />
                                                {previewProfile.member.tenure_label}
                                            </span>
                                        )}
                                        {previewProfile.member.badges.map((b) => (
                                            <span
                                                key={b}
                                                className="inline-flex items-center gap-1 rounded-full bg-[#141416] px-2.5 py-1 text-[10px] font-bold text-white shadow-2xs"
                                            >
                                                <Award className="h-3 w-3 text-[#F0E14A]" />
                                                {formatRoleBadge(b)}
                                            </span>
                                        ))}
                                    </div>
                                    {/* Public Info Grid */}
                                    <div className="grid grid-cols-1 gap-3 rounded-2xl border border-neutral-200/80 bg-neutral-50/70 p-4 sm:grid-cols-2">
                                        <div className="space-y-1">
                                            <span className="flex items-center gap-1 text-[10px] font-semibold text-[#646875]">
                                                <Mail className="h-3 w-3" /> Work Email
                                            </span>
                                            <p className="font-semibold text-[#141416] break-all">
                                                {previewProfile.member.email}
                                            </p>
                                        </div>

                                        <div className="space-y-1">
                                            <span className="flex items-center gap-1 text-[10px] font-semibold text-[#646875]">
                                                <Building2 className="h-3 w-3" /> Department & Branch
                                            </span>
                                            <p className="font-semibold text-[#141416]">
                                                {previewProfile.member.department}
                                                {previewProfile.member.branch ? ` • ${previewProfile.member.branch}` : ''}
                                            </p>
                                        </div>

                                        <div className="space-y-1">
                                            <span className="flex items-center gap-1 text-[10px] font-semibold text-[#646875]">
                                                <Clock className="h-3 w-3" /> Duty Schedule
                                            </span>
                                            <p className="font-semibold text-[#141416]">
                                                {previewProfile.member.duty_schedule} ({previewProfile.member.duty_hours} hrs/day)
                                            </p>
                                        </div>

                                        <div className="space-y-1">
                                            <span className="flex items-center gap-1 text-[10px] font-semibold text-[#646875]">
                                                <MapPin className="h-3 w-3" /> Direct Manager
                                            </span>
                                            {previewProfile.member.manager ? (
                                                <button
                                                    type="button"
                                                    onClick={() => openMemberPreview(previewProfile.member.manager!.id)}
                                                    className="font-semibold text-[#2563EB] hover:underline text-left block"
                                                >
                                                    {previewProfile.member.manager.name} ({previewProfile.member.manager.job_title})
                                                </button>
                                            ) : (
                                                <p className="font-medium text-[#646875]">None assigned</p>
                                            )}
                                        </div>
                                    </div>
                                    {/* Operational Summary Strip (if allowed) */}
                                    {previewProfile.can_view_summary && previewProfile.summary && (
                                        <div className="space-y-2">
                                            <div className="flex items-center justify-between">
                                                <span className="text-[11px] font-bold text-[#141416]">
                                                    Operational Activity (This Month)
                                                </span>
                                                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                                                    {previewProfile.access_label}
                                                </span>
                                            </div>
                                            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                                                <div className="rounded-xl border border-neutral-200/80 bg-white p-3 text-center shadow-2xs">
                                                    <span className="text-[10px] font-medium text-[#646875]">TA / DA Visits</span>
                                                    <p className="mt-1 text-sm font-bold text-[#141416]">
                                                        {previewProfile.summary.checkin_stats.this_month_count}
                                                    </p>
                                                </div>
                                                <div className="rounded-xl border border-neutral-200/80 bg-white p-3 text-center shadow-2xs">
                                                    <span className="text-[10px] font-medium text-[#646875]">Leave Remaining</span>
                                                    <p className="mt-1 text-sm font-bold text-[#2563EB]">
                                                        {previewProfile.summary.total_leave_remaining} days
                                                    </p>
                                                </div>
                                                <div className="rounded-xl border border-neutral-200/80 bg-white p-3 text-center shadow-2xs">
                                                    <span className="text-[10px] font-medium text-[#646875]">Expenses (Bdt)</span>
                                                    <p className="mt-1 text-sm font-bold text-emerald-700">
                                                        ৳{Math.round(previewProfile.summary.expense_stats.this_month_approved_bdt).toLocaleString('en-IN')}
                                                    </p>
                                                </div>
                                                <div className="rounded-xl border border-neutral-200/80 bg-white p-3 text-center shadow-2xs">
                                                    <span className="text-[10px] font-medium text-[#646875]">Official Letters</span>
                                                    <p className="mt-1 text-sm font-bold text-[#141416]">
                                                        {previewProfile.summary.letter_stats.issued_count}
                                                    </p>
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </>
                            ) : null}
                        </div>

                        {/* Action Footer */}
                        <div className="flex items-center justify-between border-t border-neutral-200/80 bg-neutral-50/80 px-5 py-3.5">
                            <button
                                type="button"
                                onClick={() => setPreviewMemberId(null)}
                                className="rounded-xl border border-neutral-200 bg-white px-4 py-2 text-xs font-semibold text-[#4D515E] hover:bg-neutral-100 hover:text-[#141416]"
                            >
                                ← Back to Chat
                            </button>

                            {previewProfile && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        onOpenChange(false);
                                        router.visit(`/people/${previewProfile.member.id}`);
                                    }}
                                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#141416] px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-black/85"
                                >
                                    <span>Open Full Profile</span>
                                    <ArrowUpRight className="h-3.5 w-3.5" />
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}