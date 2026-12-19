import CorpoLayout from '@/layouts/corpo-layout';
import { Head, router, useForm } from '@inertiajs/react';
import {
    AlertTriangle,
    Check,
    CheckCircle2,
    Eye,
    Megaphone,
    Paperclip,
    Pin,
    Trash2,
    Users,
} from 'lucide-react';
import { type FormEvent, useRef, useState } from 'react';

type BranchOption = {
    id: number;
    name: string;
};

type DepartmentOption = {
    id: number;
    name: string;
};

type AcknowledgmentEntry = {
    id: number;
    name: string;
    acknowledged_at: string | null;
};

type NoticeRecord = {
    id: number;
    reference_code: string;
    title: string;
    body: string;
    category: 'general' | 'hr_policy' | 'holiday_schedule' | 'urgent_safety' | 'event';
    priority: 'normal' | 'urgent';
    is_pinned: boolean;
    requires_acknowledgment: boolean;
    attachment_name: string | null;
    attachment_url: string | null;
    published_at: string | null;
    author_name: string;
    target_branch: string | null;
    target_department: string | null;
    is_acknowledged: boolean;
    acknowledged_at: string | null;
    ack_count: number;
    audience_count: number;
    acknowledged_by: AcknowledgmentEntry[];
};

type NoticesPageProps = {
    notices?: NoticeRecord[];
    branches?: BranchOption[];
    departments?: DepartmentOption[];
    canPublish?: boolean;
};

type NoticeFormData = {
    title: string;
    body: string;
    category: NoticeRecord['category'];
    priority: NoticeRecord['priority'];
    is_pinned: boolean;
    requires_acknowledgment: boolean;
    target_branch_id: string;
    target_department_id: string;
    attachment: File | null;
};

type FilterKey = 'all' | 'pinned' | 'urgent' | 'unread';

const MONTH_NAMES = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
];

const CATEGORY_LABELS: Record<NoticeRecord['category'], string> = {
    general: 'General Announcement',
    hr_policy: 'HR & Policy',
    holiday_schedule: 'Holiday & Schedule',
    urgent_safety: 'Urgent / Safety',
    event: 'Company Event',
};

function formatDateTimeWord(iso?: string | null): string {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    const dd = String(d.getDate()).padStart(2, '0');
    const monthWord = MONTH_NAMES[d.getMonth()] ?? '';
    const yyyy = d.getFullYear();
    const time = d.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
    });
    return `${dd}/${monthWord}/${yyyy} • ${time}`;
}

export default function NoticesIndex({
    notices = [],
    branches = [],
    departments = [],
    canPublish = false,
}: NoticesPageProps) {
    const [filter, setFilter] = useState<FilterKey>('all');
    const [expandedAckId, setExpandedAckId] = useState<number | null>(null);
    const attachmentInputRef = useRef<HTMLInputElement | null>(null);

    const form = useForm<NoticeFormData>({
        title: '',
        body: '',
        category: 'general',
        priority: 'normal',
        is_pinned: false,
        requires_acknowledgment: true,
        target_branch_id: '',
        target_department_id: '',
        attachment: null,
    });

    const handlePublish = (e: FormEvent) => {
        e.preventDefault();
        form.post('/notices', {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                form.reset('title', 'body', 'attachment', 'is_pinned');
                if (attachmentInputRef.current) {
                    attachmentInputRef.current.value = '';
                }
            },
        });
    };

    const handleAcknowledge = (noticeId: number) => {
        router.post(`/notices/${noticeId}/acknowledge`, {}, { preserveScroll: true });
    };

    const handleTogglePin = (noticeId: number) => {
        router.patch(`/notices/${noticeId}/pin`, {}, { preserveScroll: true });
    };

    const handleDelete = (noticeId: number) => {
        if (!window.confirm('Delete this notice permanently?')) return;
        router.delete(`/notices/${noticeId}`, { preserveScroll: true });
    };

    const unreadCount = notices.filter((n) => !n.is_acknowledged).length;
    const pinnedCount = notices.filter((n) => n.is_pinned).length;

    const filteredNotices = notices.filter((n) => {
        if (filter === 'pinned') return n.is_pinned;
        if (filter === 'urgent') return n.priority === 'urgent';
        if (filter === 'unread') return !n.is_acknowledged;
        return true;
    });

    const filterTabs: { key: FilterKey; label: string }[] = [
        { key: 'all', label: `All (${notices.length})` },
        { key: 'pinned', label: `Pinned (${pinnedCount})` },
        { key: 'urgent', label: 'Urgent' },
        { key: 'unread', label: `Unread (${unreadCount})` },
    ];

    return (
        <CorpoLayout activeNav="notices">
            <Head title="Notice Board" />

            {/* Header Row + Filter Pills */}
            <section className="mb-6 flex flex-col justify-between gap-4 xl:flex-row xl:items-center">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight text-[#141416] sm:text-[34px] sm:leading-[1.12]">
                        Notice Board
                    </h1>
                    <p className="mt-1 text-xs text-[#646875]">
                        Official company circulars, policy updates, and team announcements with
                        read receipts.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 rounded-full bg-white/55 p-1.5 shadow-xs backdrop-blur-md">
                    {filterTabs.map((tab) => {
                        const active = filter === tab.key;
                        return (
                            <button
                                key={tab.key}
                                type="button"
                                onClick={() => setFilter(tab.key)}
                                className={`rounded-full px-4 py-2 text-xs font-semibold transition ${
                                    active
                                        ? 'bg-[#141416] text-white shadow-sm'
                                        : 'text-[#4D515E] hover:bg-white/80 hover:text-[#141416]'
                                }`}
                            >
                                {tab.label}
                            </button>
                        );
                    })}
                </div>
            </section>

            <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
                {/* Publish Circular Form (Admin / HR / Executive / Office Admin) */}
                {canPublish && (
                    <section className="rounded-[28px] bg-[#2563EB] p-6 text-white shadow-[0_12px_32px_rgba(37,99,235,0.22)] xl:col-span-5 xl:self-start">
                        <div className="flex items-center justify-between">
                            <span className="rounded-full bg-white/20 px-3 py-1 text-[11px] font-semibold">
                                Broadcast Circular
                            </span>
                            <Megaphone className="h-5 w-5" />
                        </div>
                        <h2 className="mt-2 text-xl font-bold">Publish Official Notice</h2>
                        <p className="mt-1 text-xs text-blue-100">
                            Reach everyone or target a specific office branch or department.
                        </p>

                        <form onSubmit={handlePublish} className="mt-4 space-y-3.5">
                            <div>
                                <label className="mb-1 block text-xs font-medium text-blue-100">
                                    Notice Title *
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={form.data.title}
                                    onChange={(e) => form.setData('title', e.target.value)}
                                    placeholder="e.g. Updated Eid Office Hours / Site Safety Protocol"
                                    className="w-full rounded-xl bg-white px-3.5 py-2 text-xs font-medium text-[#141416] placeholder:text-neutral-400 focus:outline-none"
                                />
                                {form.errors.title && (
                                    <p className="mt-1 text-[11px] text-amber-200">
                                        {form.errors.title}
                                    </p>
                                )}
                            </div>

                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                <div>
                                    <label className="mb-1 block text-xs font-medium text-blue-100">
                                        Category *
                                    </label>
                                    <select
                                        value={form.data.category}
                                        onChange={(e) =>
                                            form.setData(
                                                'category',
                                                e.target.value as NoticeRecord['category'],
                                            )
                                        }
                                        className="w-full rounded-xl bg-white px-3 py-2 text-xs font-semibold text-[#141416]"
                                    >
                                        <option value="general">General Announcement</option>
                                        <option value="hr_policy">HR & Policy</option>
                                        <option value="holiday_schedule">
                                            Holiday & Schedule
                                        </option>
                                        <option value="urgent_safety">Urgent / Safety</option>
                                        <option value="event">Company Event</option>
                                    </select>
                                </div>

                                <div>
                                    <label className="mb-1 block text-xs font-medium text-blue-100">
                                        Priority *
                                    </label>
                                    <select
                                        value={form.data.priority}
                                        onChange={(e) =>
                                            form.setData(
                                                'priority',
                                                e.target.value as NoticeRecord['priority'],
                                            )
                                        }
                                        className="w-full rounded-xl bg-white px-3 py-2 text-xs font-semibold text-[#141416]"
                                    >
                                        <option value="normal">Normal</option>
                                        <option value="urgent">Urgent</option>
                                    </select>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                <div>
                                    <label className="mb-1 block text-xs font-medium text-blue-100">
                                        Target Branch
                                    </label>
                                    <select
                                        value={form.data.target_branch_id}
                                        onChange={(e) =>
                                            form.setData('target_branch_id', e.target.value)
                                        }
                                        className="w-full rounded-xl bg-white px-3 py-2 text-xs font-medium text-[#141416]"
                                    >
                                        <option value="">All Branches</option>
                                        {branches.map((b) => (
                                            <option key={b.id} value={b.id}>
                                                {b.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label className="mb-1 block text-xs font-medium text-blue-100">
                                        Target Department
                                    </label>
                                    <select
                                        value={form.data.target_department_id}
                                        onChange={(e) =>
                                            form.setData('target_department_id', e.target.value)
                                        }
                                        className="w-full rounded-xl bg-white px-3 py-2 text-xs font-medium text-[#141416]"
                                    >
                                        <option value="">All Departments</option>
                                        {departments.map((d) => (
                                            <option key={d.id} value={d.id}>
                                                {d.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            <div>
                                <label className="mb-1 block text-xs font-medium text-blue-100">
                                    Circular Message *
                                </label>
                                <textarea
                                    rows={5}
                                    required
                                    value={form.data.body}
                                    onChange={(e) => form.setData('body', e.target.value)}
                                    placeholder="Write the full announcement in English or বাংলা..."
                                    className="w-full rounded-xl bg-white px-3.5 py-2.5 text-xs font-medium text-[#141416] placeholder:text-neutral-400 focus:outline-none"
                                />
                                {form.errors.body && (
                                    <p className="mt-1 text-[11px] text-amber-200">
                                        {form.errors.body}
                                    </p>
                                )}
                            </div>

                            <div>
                                <label className="mb-1 block text-xs font-medium text-blue-100">
                                    Attachment (Optional — PDF, JPG, PNG, DOC/DOCX, max 5MB)
                                </label>
                                <div className="flex items-center justify-between rounded-xl bg-white px-3.5 py-2 text-xs text-[#141416]">
                                    <label className="flex cursor-pointer items-center gap-2 font-semibold text-[#2563EB] hover:underline">
                                        <Paperclip className="h-4 w-4" />
                                        <span className="max-w-[220px] truncate">
                                            {form.data.attachment
                                                ? form.data.attachment.name
                                                : 'Attach circular document...'}
                                        </span>
                                        <input
                                            ref={attachmentInputRef}
                                            type="file"
                                            accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx"
                                            onChange={(e) =>
                                                form.setData(
                                                    'attachment',
                                                    e.target.files?.[0] ?? null,
                                                )
                                            }
                                            className="hidden"
                                        />
                                    </label>
                                    {form.data.attachment && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                form.setData('attachment', null);
                                                if (attachmentInputRef.current) {
                                                    attachmentInputRef.current.value = '';
                                                }
                                            }}
                                            className="rounded-full bg-neutral-100 px-2 py-0.5 text-[11px] text-neutral-600"
                                        >
                                            Remove
                                        </button>
                                    )}
                                </div>
                            </div>

                            <div className="flex flex-wrap gap-3 rounded-2xl bg-white/15 p-3 text-xs">
                                <label className="flex cursor-pointer items-center gap-2">
                                    <input
                                        type="checkbox"
                                        checked={form.data.is_pinned}
                                        onChange={(e) =>
                                            form.setData('is_pinned', e.target.checked)
                                        }
                                        className="h-4 w-4 rounded accent-[#F0E14A]"
                                    />
                                    <span>Pin to top</span>
                                </label>

                                <label className="flex cursor-pointer items-center gap-2">
                                    <input
                                        type="checkbox"
                                        checked={form.data.requires_acknowledgment}
                                        onChange={(e) =>
                                            form.setData(
                                                'requires_acknowledgment',
                                                e.target.checked,
                                            )
                                        }
                                        className="h-4 w-4 rounded accent-[#F0E14A]"
                                    />
                                    <span>Track read receipts</span>
                                </label>
                            </div>

                            <button
                                type="submit"
                                disabled={form.processing}
                                className="inline-flex items-center gap-2 rounded-full bg-[#141416] px-6 py-2.5 text-xs font-semibold text-white transition hover:bg-black/85 disabled:opacity-60"
                            >
                                <Check className="h-4 w-4" />
                                {form.processing ? 'Publishing...' : 'Publish Notice'}
                            </button>
                        </form>
                    </section>
                )}

                {/* Notice Feed */}
                <section
                    className={`rounded-[28px] border border-white/75 bg-white/60 p-6 backdrop-blur-xl ${
                        canPublish ? 'xl:col-span-7' : 'xl:col-span-12'
                    }`}
                >
                    <div className="mb-4 flex items-center justify-between">
                        <div>
                            <h2 className="text-base font-bold text-[#141416]">
                                Company Circulars & Announcements
                            </h2>
                            <p className="text-xs text-[#646875]">
                                {unreadCount > 0
                                    ? `${unreadCount} notice(s) waiting for your acknowledgment.`
                                    : 'You are caught up on all workspace notices.'}
                            </p>
                        </div>
                        <span className="rounded-full bg-white/85 px-3 py-1 text-xs font-semibold text-[#141416]">
                            {filteredNotices.length}{' '}
                            {filteredNotices.length === 1 ? 'Notice' : 'Notices'}
                        </span>
                    </div>

                    {filteredNotices.length === 0 ? (
                        <div className="rounded-2xl bg-white/70 p-12 text-center text-xs text-[#646875]">
                            No notices match this filter yet.
                        </div>
                    ) : (
                        <div className="space-y-4">
                            {filteredNotices.map((notice) => {
                                const audienceLabel =
                                    notice.target_branch || notice.target_department
                                        ? [notice.target_branch, notice.target_department]
                                              .filter(Boolean)
                                              .join(' • ')
                                        : 'All Staff';

                                const ackOpen = expandedAckId === notice.id;

                                return (
                                    <article
                                        key={notice.id}
                                        className={`rounded-2xl border p-5 transition ${
                                            notice.is_pinned
                                                ? 'border-[#F0E14A] bg-white/90 shadow-xs'
                                                : 'border-white/80 bg-white/80'
                                        }`}
                                    >
                                        {/* Title Row — Reference ID at the End */}
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <div className="flex flex-wrap items-center gap-2">
                                                {notice.is_pinned && (
                                                    <span className="inline-flex items-center gap-1 rounded-full bg-[#F0E14A] px-2.5 py-0.5 text-[10px] font-bold text-[#141416]">
                                                        <Pin className="h-2.5 w-2.5" />
                                                        Pinned
                                                    </span>
                                                )}
                                                <h3 className="text-sm font-bold text-[#141416]">
                                                    {notice.title}
                                                </h3>
                                                <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[10px] font-semibold text-[#2563EB]">
                                                    {CATEGORY_LABELS[notice.category]}
                                                </span>
                                                {notice.priority === 'urgent' && (
                                                    <span className="inline-flex items-center gap-0.5 rounded-full bg-red-100 px-2.5 py-0.5 text-[10px] font-bold text-red-700">
                                                        <AlertTriangle className="h-2.5 w-2.5" />
                                                        Urgent
                                                    </span>
                                                )}
                                                <span className="inline-flex items-center gap-1 rounded-full bg-neutral-100 px-2.5 py-0.5 text-[10px] font-semibold text-[#4D515E]">
                                                    <Users className="h-2.5 w-2.5" />
                                                    {audienceLabel}
                                                </span>
                                                <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#4D515E]">
                                                    {notice.reference_code}
                                                </span>
                                            </div>

                                            {canPublish && (
                                                <div className="flex items-center gap-1.5">
                                                    <button
                                                        type="button"
                                                        onClick={() => handleTogglePin(notice.id)}
                                                        title={
                                                            notice.is_pinned
                                                                ? 'Unpin notice'
                                                                : 'Pin to top'
                                                        }
                                                        className={`rounded-full p-1.5 transition ${
                                                            notice.is_pinned
                                                                ? 'bg-[#F0E14A] text-[#141416]'
                                                                : 'bg-neutral-100 text-[#4D515E] hover:bg-neutral-200'
                                                        }`}
                                                    >
                                                        <Pin className="h-3.5 w-3.5" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDelete(notice.id)}
                                                        title="Delete notice"
                                                        className="rounded-full bg-red-50 p-1.5 text-red-600 hover:bg-red-100"
                                                    >
                                                        <Trash2 className="h-3.5 w-3.5" />
                                                    </button>
                                                </div>
                                            )}
                                        </div>

                                        {/* Notice Body */}
                                        <p className="mt-3 text-xs leading-relaxed whitespace-pre-line text-[#30333B]">
                                            {notice.body}
                                        </p>

                                        {/* Footer: Metadata, Attachment, Read Receipt & Acknowledge */}
                                        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-neutral-200/70 pt-3 text-[11px]">
                                            <div className="flex flex-wrap items-center gap-2 text-[#646875]">
                                                <span className="font-semibold text-[#141416]">
                                                    {notice.author_name}
                                                </span>
                                                <span>•</span>
                                                <span>
                                                    {formatDateTimeWord(notice.published_at)}
                                                </span>
                                                {notice.attachment_url && (
                                                    <a
                                                        href={notice.attachment_url}
                                                        target="_blank"
                                                        rel="noreferrer"
                                                        className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 font-semibold text-[#2563EB] hover:bg-blue-100"
                                                    >
                                                        <Paperclip className="h-3 w-3" />
                                                        {notice.attachment_name ?? 'Attachment'}
                                                    </a>
                                                )}
                                            </div>

                                            <div className="flex flex-wrap items-center gap-2">
                                                {canPublish && notice.requires_acknowledgment && (
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setExpandedAckId(
                                                                ackOpen ? null : notice.id,
                                                            )
                                                        }
                                                        className="inline-flex items-center gap-1 rounded-full bg-neutral-100 px-3 py-1 font-semibold text-[#141416] hover:bg-neutral-200"
                                                    >
                                                        <Eye className="h-3 w-3" />
                                                        Read: {notice.ack_count} /{' '}
                                                        {notice.audience_count}
                                                    </button>
                                                )}

                                                {notice.is_acknowledged ? (
                                                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 font-semibold text-emerald-800">
                                                        <CheckCircle2 className="h-3.5 w-3.5" />
                                                        Acknowledged
                                                    </span>
                                                ) : (
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            handleAcknowledge(notice.id)
                                                        }
                                                        className="inline-flex items-center gap-1 rounded-full bg-[#141416] px-3.5 py-1 font-semibold text-white transition hover:bg-black/85"
                                                    >
                                                        <Check className="h-3.5 w-3.5" />
                                                        Acknowledge Read
                                                    </button>
                                                )}
                                            </div>
                                        </div>

                                        {/* Expandable Read Receipts List (Publishers Only) */}
                                        {canPublish && ackOpen && (
                                            <div className="mt-3 rounded-xl bg-neutral-50 p-3 text-[11px]">
                                                <p className="mb-1.5 font-bold text-[#141416]">
                                                    Acknowledged By ({notice.acknowledged_by.length})
                                                </p>
                                                {notice.acknowledged_by.length === 0 ? (
                                                    <p className="text-[#646875]">
                                                        No acknowledgments yet.
                                                    </p>
                                                ) : (
                                                    <div className="flex flex-wrap gap-1.5">
                                                        {notice.acknowledged_by.map((entry) => (
                                                            <span
                                                                key={entry.id}
                                                                className="rounded-full bg-white px-2.5 py-1 text-[#4D515E] shadow-2xs"
                                                            >
                                                                <strong className="text-[#141416]">
                                                                    {entry.name}
                                                                </strong>{' '}
                                                                •{' '}
                                                                {formatDateTimeWord(
                                                                    entry.acknowledged_at,
                                                                )}
                                                            </span>
                                                        ))}
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </article>
                                );
                            })}
                        </div>
                    )}
                </section>
            </div>
        </CorpoLayout>
    );
}