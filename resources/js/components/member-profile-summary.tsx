import { Link } from '@inertiajs/react';
import {
    ArrowUpRight,
    BarChart3,
    Calendar,
    FileText,
    Lock,
    MapPin,
    Receipt,
} from 'lucide-react';

export type MemberSummaryRef = {
    id: number;
    name: string;
    job_title: string;
    department?: string;
};

export type MemberPublicProfile = {
    id: number;
    name: string;
    email: string;
    initials: string;
    job_title: string;
    department: string;
    branch: string | null;
    branch_city: string | null;
    joined_at: string | null;
    joined_formatted: string | null;
    tenure_label: string | null;
    duty_schedule: string;
    duty_hours: number;
    badges: string[];
    is_active: boolean;
    manager: MemberSummaryRef | null;
    direct_reports: MemberSummaryRef[];
};

export type MemberOperationalSummary = {
    leave_balances: {
        id: number;
        name: string;
        code: string;
        color: string;
        is_paid: boolean;
        allocated: number;
        used: number;
        pending: number;
        remaining: number;
    }[];
    total_leave_remaining: number;
    total_leave_allocated: number;
    recent_leaves: {
        id: number;
        reference_code: string;
        leave_type: string;
        leave_color: string;
        start_date: string | null;
        end_date: string | null;
        days_count: number;
        status: string;
        reason: string | null;
    }[];
    expense_stats: {
        this_month_approved_bdt: number;
        this_month_pending_bdt: number;
        ytd_approved_bdt: number;
        total_claims_count: number;
    };
    recent_expenses: {
        id: number;
        reference_code: string;
        claim_date: string | null;
        title: string;
        total_amount: number;
        status: string;
    }[];
    checkin_stats: {
        this_month_count: number;
        total_count: number;
        unique_sites_count: number;
    };
    recent_checkins: {
        id: number;
        reference_code: string;
        checked_in_at: string | null;
        site_name: string;
        purpose: string | null;
        location_label: string | null;
        has_gps: boolean;
        has_photo: boolean;
    }[];
    letter_stats: {
        issued_count: number;
        pending_count: number;
        total_count: number;
    };
    recent_letters: {
        id: number;
        reference_code: string;
        letter_type: string;
        language: string;
        status: string;
        date_label: string | null;
    }[];
    report_href: string;
};

export type MemberProfilePayload = {
    member: MemberPublicProfile;
    is_self: boolean;
    can_view_summary: boolean;
    can_manage_member: boolean;
    access_label: string;
    summary: MemberOperationalSummary | null;
};

interface MemberProfileSummaryProps {
    profile: MemberProfilePayload;
    compact?: boolean;
}

function formatBdt(amount: number): string {
    return `৳${Math.round(amount).toLocaleString('en-IN')}`;
}

function statusPillClass(status: string): string {
    switch (status.toLowerCase()) {
        case 'approved':
        case 'paid':
        case 'issued':
            return 'bg-emerald-100 text-emerald-800';
        case 'pending':
            return 'bg-amber-100 text-amber-800';
        case 'rejected':
        case 'cancelled':
            return 'bg-red-100 text-red-700';
        default:
            return 'bg-neutral-100 text-[#4D515E]';
    }
}

export default function MemberProfileSummary({
    profile,
    compact = false,
}: MemberProfileSummaryProps) {
    const { summary, access_label: accessLabel, can_view_summary: canView } = profile;

    if (!canView || !summary) {
        return (
            <section className="rounded-[28px] border border-white/75 bg-white/55 p-6 shadow-[0_8px_32px_rgba(20,20,22,0.04)] backdrop-blur-xl">
                <div className="flex items-start gap-3.5">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-neutral-100 text-[#4D515E]">
                        <Lock className="h-4 w-4" />
                    </span>
                    <div>
                        <h2 className="text-sm font-bold text-[#141416]">
                            Operational Records Protected
                        </h2>
                        <p className="mt-1 text-xs leading-relaxed text-[#646875]">
                            Leave balances, field site visits, TA/DA expense claims, and official
                            HR letters are confidential and visible only to the employee, their
                            Direct Manager, HR Admins, and Workspace Owners.
                        </p>
                    </div>
                </div>
            </section>
        );
    }

    const kpiGridClass = compact
        ? 'grid grid-cols-1 gap-3 sm:grid-cols-2'
        : 'grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4';

    const detailGridClass = compact
        ? 'grid grid-cols-1 gap-4'
        : 'grid grid-cols-1 gap-5 lg:grid-cols-2';

    return (
        <div className="space-y-5">
            {/* Section Header */}
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-bold tracking-tight text-[#141416]">
                        Operational Summary
                    </h2>
                    <span className="rounded-full bg-[#2563EB]/12 px-2.5 py-0.5 text-[10px] font-bold text-[#2563EB]">
                        {accessLabel}
                    </span>
                </div>

                <Link
                    href={summary.report_href}
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/80 bg-white/75 px-3.5 py-1.5 text-xs font-semibold text-[#141416] shadow-2xs transition hover:bg-white"
                >
                    <BarChart3 className="h-3.5 w-3.5 text-[#2563EB]" />
                    <span>Monthly Report</span>
                    <ArrowUpRight className="h-3 w-3 text-[#646875]" />
                </Link>
            </div>

            {/* 4 Accent KPI Tiles */}
            <div className={kpiGridClass}>
                <div className="flex flex-col justify-between rounded-[22px] bg-[#2563EB] p-4 text-white shadow-sm">
                    <div className="flex items-start justify-between">
                        <div>
                            <span className="text-[11px] font-medium text-blue-100">
                                TA/DA • This Month
                            </span>
                            <p className="mt-0.5 text-xl font-bold">
                                {formatBdt(summary.expense_stats.this_month_approved_bdt)}
                            </p>
                        </div>
                        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/20">
                            <Receipt className="h-4 w-4" />
                        </span>
                    </div>
                    <p className="mt-2.5 text-[11px] text-blue-100">
                        Pending: {formatBdt(summary.expense_stats.this_month_pending_bdt)} • YTD:{' '}
                        {formatBdt(summary.expense_stats.ytd_approved_bdt)}
                    </p>
                </div>

                <div className="flex flex-col justify-between rounded-[22px] bg-[#4E92A6] p-4 text-white shadow-sm">
                    <div className="flex items-start justify-between">
                        <div>
                            <span className="text-[11px] font-medium text-teal-50/90">
                                Leave Balance
                            </span>
                            <p className="mt-0.5 text-xl font-bold">
                                {summary.total_leave_remaining} / {summary.total_leave_allocated}d
                            </p>
                        </div>
                        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/20">
                            <Calendar className="h-4 w-4" />
                        </span>
                    </div>
                    <p className="mt-2.5 text-[11px] text-teal-50/90">
                        {summary.leave_balances
                            .slice(0, 3)
                            .map((b) => `${b.code}: ${b.remaining}d`)
                            .join(' • ') || 'Annual quota'}
                    </p>
                </div>

                <div className="flex flex-col justify-between rounded-[22px] bg-[#F0E14A] p-4 text-[#141416] shadow-sm">
                    <div className="flex items-start justify-between">
                        <div>
                            <span className="text-[11px] font-medium text-[#141416]/75">
                                Field Visits
                            </span>
                            <p className="mt-0.5 text-xl font-bold">
                                {summary.checkin_stats.this_month_count} This Month
                            </p>
                        </div>
                        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#141416]/10">
                            <MapPin className="h-4 w-4" />
                        </span>
                    </div>
                    <p className="mt-2.5 text-[11px] text-[#141416]/75">
                        {summary.checkin_stats.total_count} total across{' '}
                        {summary.checkin_stats.unique_sites_count}{' '}
                        {summary.checkin_stats.unique_sites_count === 1 ? 'site' : 'sites'}
                    </p>
                </div>

                <div className="flex flex-col justify-between rounded-[22px] bg-[#141416] p-4 text-white shadow-sm">
                    <div className="flex items-start justify-between">
                        <div>
                            <span className="text-[11px] font-medium text-neutral-300">
                                Official Letters
                            </span>
                            <p className="mt-0.5 text-xl font-bold">
                                {summary.letter_stats.issued_count} Issued
                            </p>
                        </div>
                        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15">
                            <FileText className="h-4 w-4" />
                        </span>
                    </div>
                    <p className="mt-2.5 text-[11px] text-neutral-300">
                        {summary.letter_stats.pending_count} pending •{' '}
                        {summary.letter_stats.total_count} total requests
                    </p>
                </div>
            </div>

            {/* Detailed Operational Cards */}
            <div className={detailGridClass}>
                {/* Leave Balances & Recent Requests */}
                <section className="rounded-[26px] border border-white/75 bg-white/60 p-5 shadow-[0_8px_32px_rgba(20,20,22,0.04)] backdrop-blur-xl">
                    <div className="mb-3.5 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <Calendar className="h-4 w-4 text-[#4E92A6]" />
                            <h3 className="text-sm font-bold text-[#141416]">
                                Leave & Time Off
                            </h3>
                        </div>
                        <Link
                            href="/leave"
                            className="text-[11px] font-semibold text-[#2563EB] hover:underline"
                        >
                            Leave Hub →
                        </Link>
                    </div>

                    {summary.leave_balances.length > 0 && (
                        <div className="mb-4 grid grid-cols-3 gap-2">
                            {summary.leave_balances.map((b) => (
                                <div
                                    key={b.id}
                                    className="rounded-2xl border border-white/80 bg-white/70 px-3 py-2.5"
                                >
                                    <div className="flex items-center gap-1.5">
                                        <span
                                            className="h-2 w-2 rounded-full"
                                            style={{ backgroundColor: b.color }}
                                        />
                                        <span className="truncate text-[10px] font-bold text-[#4D515E]">
                                            {b.code}
                                        </span>
                                    </div>
                                    <p className="mt-1 text-base font-bold text-[#141416]">
                                        {b.remaining}
                                        <span className="text-[11px] font-medium text-[#646875]">
                                            /{b.allocated}
                                        </span>
                                    </p>
                                </div>
                            ))}
                        </div>
                    )}

                    {summary.recent_leaves.length === 0 ? (
                        <p className="rounded-2xl bg-white/50 px-3.5 py-4 text-center text-xs text-[#646875]">
                            No leave requests on record yet.
                        </p>
                    ) : (
                        <div className="space-y-2">
                            {summary.recent_leaves.map((lr) => (
                                <div
                                    key={lr.id}
                                    className="flex items-center justify-between gap-2 rounded-2xl border border-white/75 bg-white/65 px-3.5 py-2.5 text-xs"
                                >
                                    <div className="min-w-0">
                                        <p className="truncate font-semibold text-[#141416]">
                                            {lr.leave_type} ({lr.days_count}d)
                                        </p>
                                        <p className="truncate text-[11px] text-[#646875]">
                                            {lr.start_date} – {lr.end_date}
                                        </p>
                                    </div>
                                    <span
                                        className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold capitalize ${statusPillClass(lr.status)}`}
                                    >
                                        {lr.status}
                                    </span>
                                </div>
                            ))}
                        </div>
                    )}
                </section>

                {/* Recent TA/DA Claims */}
                <section className="rounded-[26px] border border-white/75 bg-white/60 p-5 shadow-[0_8px_32px_rgba(20,20,22,0.04)] backdrop-blur-xl">
                    <div className="mb-3.5 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <Receipt className="h-4 w-4 text-[#2563EB]" />
                            <h3 className="text-sm font-bold text-[#141416]">
                                Recent TA/DA Claims
                            </h3>
                        </div>
                        <Link
                            href="/services?tab=expenses"
                            className="text-[11px] font-semibold text-[#2563EB] hover:underline"
                        >
                            TA/DA Hub →
                        </Link>
                    </div>

                    {summary.recent_expenses.length === 0 ? (
                        <p className="rounded-2xl bg-white/50 px-3.5 py-8 text-center text-xs text-[#646875]">
                            No TA/DA claims submitted yet.
                        </p>
                    ) : (
                        <div className="space-y-2">
                            {summary.recent_expenses.map((exp) => (
                                <div
                                    key={exp.id}
                                    className="flex items-center justify-between gap-2 rounded-2xl border border-white/75 bg-white/65 px-3.5 py-2.5 text-xs"
                                >
                                    <div className="min-w-0">
                                        <p className="truncate font-semibold text-[#141416]">
                                            {exp.title}
                                        </p>
                                        <p className="truncate text-[11px] text-[#646875]">
                                            <span className="font-mono font-semibold">
                                                {exp.reference_code}
                                            </span>{' '}
                                            • {exp.claim_date ?? '—'}
                                        </p>
                                    </div>
                                    <div className="flex shrink-0 items-center gap-2">
                                        <span className="font-bold text-[#141416]">
                                            {formatBdt(exp.total_amount)}
                                        </span>
                                        <span
                                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold capitalize ${statusPillClass(exp.status)}`}
                                        >
                                            {exp.status}
                                        </span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </section>

                {/* Recent Field Site Check-Ins */}
                <section className="rounded-[26px] border border-white/75 bg-white/60 p-5 shadow-[0_8px_32px_rgba(20,20,22,0.04)] backdrop-blur-xl">
                    <div className="mb-3.5 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <MapPin className="h-4 w-4 text-amber-600" />
                            <h3 className="text-sm font-bold text-[#141416]">
                                Recent Field Site Visits
                            </h3>
                        </div>
                        <Link
                            href="/services?tab=checkins"
                            className="text-[11px] font-semibold text-[#2563EB] hover:underline"
                        >
                            Check-Ins →
                        </Link>
                    </div>

                    {summary.recent_checkins.length === 0 ? (
                        <p className="rounded-2xl bg-white/50 px-3.5 py-8 text-center text-xs text-[#646875]">
                            No field site check-ins logged yet.
                        </p>
                    ) : (
                        <div className="space-y-2">
                            {summary.recent_checkins.map((c) => (
                                <div
                                    key={c.id}
                                    className="flex items-start justify-between gap-2 rounded-2xl border border-white/75 bg-white/65 px-3.5 py-2.5 text-xs"
                                >
                                    <div className="min-w-0">
                                        <p className="truncate font-semibold text-[#141416]">
                                            {c.site_name}
                                        </p>
                                        <p className="truncate text-[11px] text-[#646875]">
                                            {c.checked_in_at}
                                            {c.location_label ? ` • ${c.location_label}` : ''}
                                        </p>
                                    </div>
                                    <div className="flex shrink-0 items-center gap-1">
                                        {c.has_gps && (
                                            <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                                                GPS
                                            </span>
                                        )}
                                        {c.has_photo && (
                                            <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-bold text-blue-700">
                                                Photo
                                            </span>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </section>

                {/* Recent Official Letters */}
                <section className="rounded-[26px] border border-white/75 bg-white/60 p-5 shadow-[0_8px_32px_rgba(20,20,22,0.04)] backdrop-blur-xl">
                    <div className="mb-3.5 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <FileText className="h-4 w-4 text-[#141416]" />
                            <h3 className="text-sm font-bold text-[#141416]">
                                Official HR Letters
                            </h3>
                        </div>
                        <Link
                            href="/services?tab=letters"
                            className="text-[11px] font-semibold text-[#2563EB] hover:underline"
                        >
                            Letters Hub →
                        </Link>
                    </div>

                    {summary.recent_letters.length === 0 ? (
                        <p className="rounded-2xl bg-white/50 px-3.5 py-8 text-center text-xs text-[#646875]">
                            No official letters requested yet.
                        </p>
                    ) : (
                        <div className="space-y-2">
                            {summary.recent_letters.map((l) => (
                                <div
                                    key={l.id}
                                    className="flex items-center justify-between gap-2 rounded-2xl border border-white/75 bg-white/65 px-3.5 py-2.5 text-xs"
                                >
                                    <div className="min-w-0">
                                        <p className="truncate font-semibold text-[#141416]">
                                            {l.letter_type} ({l.language})
                                        </p>
                                        <p className="truncate text-[11px] text-[#646875]">
                                            <span className="font-mono font-semibold">
                                                {l.reference_code}
                                            </span>{' '}
                                            • {l.date_label ?? '—'}
                                        </p>
                                    </div>
                                    <span
                                        className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold capitalize ${statusPillClass(l.status)}`}
                                    >
                                        {l.status}
                                    </span>
                                </div>
                            ))}
                        </div>
                    )}
                </section>
            </div>
        </div>
    );
}