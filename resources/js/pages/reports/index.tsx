import CorpoLayout from '@/layouts/corpo-layout';
import { Head, router } from '@inertiajs/react';
import {
    BarChart3,
    Calendar,
    ChevronLeft,
    ChevronRight,
    Download,
    FileSpreadsheet,
    FileText,
    MapPin,
    Printer,
    Receipt,
    Users,
} from 'lucide-react';
import { useState } from 'react';

type ReportSummary = {
    membersCount: number;
    expensesCount: number;
    expensesApprovedBdt: number;
    expensesPendingBdt: number;
    leaveDaysApproved: number;
    leavesCount: number;
    leavesPendingCount: number;
    checkinsCount: number;
    uniqueSitesCount: number;
    lettersTotal: number;
    lettersIssued: number;
    ticketsTotal: number;
    ticketsResolved: number;
};

type RollupRow = {
    member_id: number;
    name: string;
    job_title: string;
    department: string;
    branch: string;
    leave_days_approved: number;
    leave_requests_pending: number;
    expense_count: number;
    expense_approved_bdt: number;
    expense_pending_bdt: number;
    checkins_count: number;
    letters_issued: number;
};

type ExpenseRow = {
    id: number;
    reference_code: string;
    claim_date: string | null;
    member_name: string;
    department: string;
    title: string;
    items_summary: string;
    total_amount: number;
    status: string;
    reviewer_note: string | null;
};

type LeaveRow = {
    id: number;
    reference_code: string;
    member_name: string;
    department: string;
    leave_type: string;
    leave_color: string;
    start_date: string | null;
    end_date: string | null;
    days_count: number;
    status: string;
    reason: string | null;
};

type CheckinRow = {
    id: number;
    reference_code: string;
    checked_in_at: string | null;
    member_name: string;
    department: string;
    site_name: string;
    purpose: string | null;
    location_label: string | null;
    has_gps: boolean;
    has_photo: boolean;
};

interface ReportsPageProps {
    companyName: string;
    month: string;
    monthLabel: string;
    scopeLabel: string;
    isFullReporter: boolean;
    selectedMember: string;
    canFilterMembers: boolean;
    selectableMembers: { id: number; name: string }[];
    summary: ReportSummary;
    employeeRollup: RollupRow[];
    expenses: ExpenseRow[];
    leaves: LeaveRow[];
    checkins: CheckinRow[];
}

type ReportTab = 'rollup' | 'expenses' | 'leave' | 'checkins';

function formatBdt(amount: number): string {
    return `৳${Math.round(amount).toLocaleString('en-IN')}`;
}

function shiftMonth(ym: string, delta: number): string {
    const [y, m] = ym.split('-').map(Number);
    if (!y || !m) return ym;
    const d = new Date(y, m - 1 + delta, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function statusBadgeClass(status: string): string {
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

export default function ReportsIndex({
    companyName,
    month,
    monthLabel,
    scopeLabel,
    selectedMember,
    canFilterMembers,
    selectableMembers,
    summary,
    employeeRollup,
    expenses,
    leaves,
    checkins,
}: ReportsPageProps) {
    const [activeTab, setActiveTab] = useState<ReportTab>('rollup');

    const updateFilter = (nextMonth: string, nextMember: string) => {
        router.get(
            '/reports',
            {
                month: nextMonth,
                ...(nextMember !== 'all' ? { member_id: nextMember } : {}),
            },
            { preserveState: true, preserveScroll: true },
        );
    };

    const navigateMonth = (nextMonth: string) => {
        if (!nextMonth) return;
        updateFilter(nextMonth, selectedMember);
    };

    const currentMonthKey = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`;

    const exportHref = (dataset: 'summary' | 'expenses' | 'leave' | 'checkins') =>
        `/reports/export/${dataset}?month=${encodeURIComponent(month)}${selectedMember !== 'all' ? `&member_id=${encodeURIComponent(selectedMember)}` : ''}`;

    return (
        <CorpoLayout activeNav="reports" companyName={companyName}>
            <Head title={`Monthly Reports — ${monthLabel}`} />

            {/* Header Row + Month Controls */}
            <section className="mb-6 flex flex-col justify-between gap-4 xl:flex-row xl:items-center">
                <div>
                    <div className="flex flex-wrap items-center gap-2">
                        <h1 className="text-3xl font-bold tracking-tight text-[#141416] sm:text-[34px] sm:leading-[1.12]">
                            Monthly Reports
                        </h1>
                        <span className="rounded-full bg-white/80 px-3 py-1 text-[11px] font-semibold text-[#4D515E] shadow-2xs">
                            {scopeLabel}
                        </span>
                    </div>
                    <p className="mt-1 text-xs text-[#646875]">
                        {monthLabel} operational rollup & Excel-ready UTF-8 CSV exports for
                        Accounts and HR.
                    </p>
                </div>

                {/* Month Selector Pill Bar */}
                <div className="print:hidden flex flex-wrap items-center gap-2">
                    {canFilterMembers && (
                        <select
                            value={selectedMember}
                            onChange={(e) => updateFilter(month, e.target.value)}
                            aria-label="Filter by member"
                            className="rounded-full border border-white/80 bg-white/75 px-3 py-2 text-xs font-semibold text-[#141416] shadow-xs backdrop-blur-xl focus:outline-none"
                        >
                            <option value="all">All Visible ({selectableMembers.length})</option>
                            <option value="me">Only Me</option>
                            {selectableMembers.map((m) => (
                                <option key={m.id} value={String(m.id)}>
                                    {m.name}
                                </option>
                            ))}
                        </select>
                    )}

                    <div className="flex items-center gap-1 rounded-full border border-white/80 bg-white/75 p-1 shadow-xs backdrop-blur-xl">
                        <button
                            type="button"
                            onClick={() => navigateMonth(shiftMonth(month, -1))}
                            aria-label="Previous month"
                            className="flex h-8 w-8 items-center justify-center rounded-full text-[#4D515E] transition hover:bg-white hover:text-[#141416]"
                        >
                            <ChevronLeft className="h-4 w-4" />
                        </button>

                        <input
                            type="month"
                            value={month}
                            onChange={(e) => navigateMonth(e.target.value)}
                            aria-label="Select report month"
                            className="bg-transparent px-2 text-xs font-bold text-[#141416] focus:outline-none"
                        />

                        <button
                            type="button"
                            onClick={() => navigateMonth(shiftMonth(month, 1))}
                            aria-label="Next month"
                            className="flex h-8 w-8 items-center justify-center rounded-full text-[#4D515E] transition hover:bg-white hover:text-[#141416]"
                        >
                            <ChevronRight className="h-4 w-4" />
                        </button>
                    </div>

                    {month !== currentMonthKey && (
                        <button
                            type="button"
                            onClick={() => navigateMonth(currentMonthKey)}
                            className="rounded-full border border-white/80 bg-white/75 px-3.5 py-2 text-xs font-semibold text-[#141416] shadow-2xs transition hover:bg-white"
                        >
                            This Month
                        </button>
                    )}

                    <button
                        type="button"
                        onClick={() => window.print()}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#141416] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-black/85"
                    >
                        <Printer className="h-3.5 w-3.5" />
                        <span>Print / PDF</span>
                    </button>
                </div>
            </section>

            {/* 4 Accent KPI Summary Cards */}
            <section className="mb-5 grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
                <div className="flex flex-col justify-between rounded-[24px] bg-[#2563EB] p-5 text-white shadow-sm print:border print:border-neutral-300 print:bg-white print:text-[#141416] print:shadow-none">
                    <div className="flex items-start justify-between">
                        <div>
                            <span className="text-[11px] font-medium text-blue-100 print:text-[#4D515E]">
                                Finance • TA/DA
                            </span>
                            <h2 className="mt-0.5 text-2xl font-bold">
                                {formatBdt(summary.expensesApprovedBdt)}
                            </h2>
                        </div>
                        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/20 print:hidden">
                            <Receipt className="h-4 w-4" />
                        </span>
                    </div>
                    <p className="mt-3 text-xs text-blue-100 print:text-[#4D515E]">
                        Approved/Paid • Pending: {formatBdt(summary.expensesPendingBdt)} ({summary.expensesCount} {summary.expensesCount === 1 ? 'claim' : 'claims'})
                    </p>
                </div>

                <div className="flex flex-col justify-between rounded-[24px] bg-[#4E92A6] p-5 text-white shadow-sm print:border print:border-neutral-300 print:bg-white print:text-[#141416] print:shadow-none">
                    <div className="flex items-start justify-between">
                        <div>
                            <span className="text-[11px] font-medium text-teal-50/90 print:text-[#4D515E]">
                                Time Off • Leave
                            </span>
                            <h2 className="mt-0.5 text-2xl font-bold">
                                {summary.leaveDaysApproved} {summary.leaveDaysApproved === 1 ? 'Day' : 'Days'}
                            </h2>
                        </div>
                        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/20 print:hidden">
                            <Calendar className="h-4 w-4" />
                        </span>
                    </div>
                    <p className="mt-3 text-xs text-teal-50/90 print:text-[#4D515E]">
                        Approved in {monthLabel} • {summary.leavesPendingCount} pending review
                    </p>
                </div>

                <div className="flex flex-col justify-between rounded-[24px] bg-[#F0E14A] p-5 text-[#141416] shadow-sm print:border print:border-neutral-300 print:bg-white print:text-[#141416] print:shadow-none">
                    <div className="flex items-start justify-between">
                        <div>
                            <span className="text-[11px] font-medium text-[#141416]/75 print:text-[#4D515E]">
                                Field Ops • Visits
                            </span>
                            <h2 className="mt-0.5 text-2xl font-bold">
                                {summary.checkinsCount} {summary.checkinsCount === 1 ? 'Check-In' : 'Check-Ins'}
                            </h2>
                        </div>
                        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#141416]/10 print:hidden">
                            <MapPin className="h-4 w-4" />
                        </span>
                    </div>
                    <p className="mt-3 text-xs text-[#141416]/75 print:text-[#4D515E]">
                        Across {summary.uniqueSitesCount} {summary.uniqueSitesCount === 1 ? 'unique site' : 'unique sites'}
                    </p>
                </div>

                <div className="flex flex-col justify-between rounded-[24px] bg-[#141416] p-5 text-white shadow-sm print:border print:border-neutral-300 print:bg-white print:text-[#141416] print:shadow-none">
                    <div className="flex items-start justify-between">
                        <div>
                            <span className="text-[11px] font-medium text-neutral-300 print:text-[#4D515E]">
                                HR Docs & Desk
                            </span>
                            <h2 className="mt-0.5 text-2xl font-bold">
                                {summary.lettersIssued} Issued
                            </h2>
                        </div>
                        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 print:hidden">
                            <FileText className="h-4 w-4" />
                        </span>
                    </div>
                    <p className="mt-3 text-xs text-neutral-300 print:text-[#4D515E]">
                        {summary.lettersTotal} letters • {summary.ticketsResolved}/{summary.ticketsTotal} tickets resolved
                    </p>
                </div>
            </section>

            {/* Excel-Ready Export Strip */}
            <section className="print:hidden mb-5 rounded-[26px] border border-white/75 bg-white/55 p-4 shadow-[0_8px_32px_rgba(20,20,22,0.04)] backdrop-blur-xl sm:p-5">
                <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
                    <div className="flex items-center gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-800">
                            <FileSpreadsheet className="h-5 w-5" />
                        </span>
                        <div>
                            <h2 className="text-sm font-bold text-[#141416]">
                                Excel-Ready CSV Exports ({monthLabel})
                            </h2>
                            <p className="text-[11px] text-[#646875]">
                                UTF-8 BOM encoded so বাংলা names, sites, and BDT figures open
                                cleanly in Microsoft Excel.
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <a
                            href={exportHref('summary')}
                            className="inline-flex items-center gap-1.5 rounded-full bg-[#141416] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-black/85"
                        >
                            <Download className="h-3.5 w-3.5" />
                            <span>Employee Summary</span>
                        </a>
                        <a
                            href={exportHref('expenses')}
                            className="inline-flex items-center gap-1.5 rounded-full border border-white/80 bg-white/85 px-3.5 py-2 text-xs font-semibold text-[#141416] transition hover:bg-white"
                        >
                            <Download className="h-3.5 w-3.5 text-[#2563EB]" />
                            <span>TA/DA Claims ({expenses.length})</span>
                        </a>
                        <a
                            href={exportHref('leave')}
                            className="inline-flex items-center gap-1.5 rounded-full border border-white/80 bg-white/85 px-3.5 py-2 text-xs font-semibold text-[#141416] transition hover:bg-white"
                        >
                            <Download className="h-3.5 w-3.5 text-[#4E92A6]" />
                            <span>Leave Logs ({leaves.length})</span>
                        </a>
                        <a
                            href={exportHref('checkins')}
                            className="inline-flex items-center gap-1.5 rounded-full border border-white/80 bg-white/85 px-3.5 py-2 text-xs font-semibold text-[#141416] transition hover:bg-white"
                        >
                            <Download className="h-3.5 w-3.5 text-amber-600" />
                            <span>Site Check-Ins ({checkins.length})</span>
                        </a>
                    </div>
                </div>
            </section>

            {/* Tabbed Detailed Preview Card */}
            <section className="rounded-[28px] border border-white/75 bg-white/60 p-5 shadow-[0_8px_32px_rgba(20,20,22,0.04)] backdrop-blur-xl sm:p-6 print:border-neutral-300 print:bg-white print:p-4 print:shadow-none">
                <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                    <div className="flex items-center gap-2">
                        <BarChart3 className="h-4 w-4 text-[#2563EB]" />
                        <h2 className="text-sm font-bold text-[#141416]">
                            Detailed Monthly Ledger
                        </h2>
                    </div>

                    <div className="print:hidden no-scrollbar flex max-w-full items-center gap-1 overflow-x-auto rounded-full bg-white/70 p-1 shadow-2xs">
                        {(
                            [
                                { key: 'rollup', label: `Rollup (${employeeRollup.length})`, Icon: Users },
                                { key: 'expenses', label: `TA/DA (${expenses.length})`, Icon: Receipt },
                                { key: 'leave', label: `Leave (${leaves.length})`, Icon: Calendar },
                                { key: 'checkins', label: `Check-Ins (${checkins.length})`, Icon: MapPin },
                            ] as const
                        ).map(({ key, label, Icon }) => {
                            const active = activeTab === key;
                            return (
                                <button
                                    key={key}
                                    type="button"
                                    onClick={() => setActiveTab(key)}
                                    className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                                        active
                                            ? 'bg-[#141416] text-white shadow-xs'
                                            : 'text-[#4D515E] hover:bg-white/80 hover:text-[#141416]'
                                    }`}
                                >
                                    <Icon className="h-3.5 w-3.5" />
                                    <span>{label}</span>
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* Tab 1: Employee Rollup */}
                {activeTab === 'rollup' && (
                    <div className="overflow-x-auto print:overflow-visible">
                        <table className="w-full min-w-[760px] border-collapse text-left text-xs print:min-w-0 print:text-[10px]">
                            <thead>
                                <tr className="border-b border-neutral-200/80 text-[10px] font-bold tracking-wider text-[#646875] uppercase">
                                    <th className="py-3 pr-4">Employee</th>
                                    <th className="px-3 py-3">Department</th>
                                    <th className="px-3 py-3 text-right">Leave (Approved)</th>
                                    <th className="px-3 py-3 text-right">TA/DA Approved</th>
                                    <th className="px-3 py-3 text-right">TA/DA Pending</th>
                                    <th className="px-3 py-3 text-right">Site Visits</th>
                                    <th className="py-3 pl-3 text-right">Letters</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-neutral-200/60">
                                {employeeRollup.length === 0 ? (
                                    <tr>
                                        <td
                                            colSpan={7}
                                            className="py-10 text-center text-xs text-[#646875]"
                                        >
                                            No active team members found for this scope.
                                        </td>
                                    </tr>
                                ) : (
                                    employeeRollup.map((row) => (
                                        <tr key={row.member_id} className="hover:bg-white/40">
                                            <td className="py-3 pr-4">
                                                <p className="font-bold text-[#141416]">
                                                    {row.name}
                                                </p>
                                                <p className="text-[11px] text-[#646875]">
                                                    {row.job_title || 'Member'}
                                                </p>
                                            </td>
                                            <td className="px-3 py-3 text-[#4D515E]">
                                                {row.department}
                                            </td>
                                            <td className="px-3 py-3 text-right font-semibold text-[#141416]">
                                                {row.leave_days_approved}d
                                                {row.leave_requests_pending > 0 && (
                                                    <span className="ml-1.5 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                                                        +{row.leave_requests_pending}
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-3 py-3 text-right font-bold text-[#141416]">
                                                {formatBdt(row.expense_approved_bdt)}
                                            </td>
                                            <td className="px-3 py-3 text-right text-[#4D515E]">
                                                {row.expense_pending_bdt > 0
                                                    ? formatBdt(row.expense_pending_bdt)
                                                    : '—'}
                                            </td>
                                            <td className="px-3 py-3 text-right font-semibold text-[#141416]">
                                                {row.checkins_count}
                                            </td>
                                            <td className="py-3 pl-3 text-right font-semibold text-[#141416]">
                                                {row.letters_issued}
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                )}

                {/* Tab 2: TA/DA Expense Claims */}
                {activeTab === 'expenses' && (
                    <div className="overflow-x-auto print:overflow-visible">
                        <table className="w-full min-w-[760px] border-collapse text-left text-xs print:min-w-0 print:text-[10px]">
                            <thead>
                                <tr className="border-b border-neutral-200/80 text-[10px] font-bold tracking-wider text-[#646875] uppercase">
                                    <th className="py-3 pr-3">Ref ID</th>
                                    <th className="px-3 py-3">Date</th>
                                    <th className="px-3 py-3">Employee</th>
                                    <th className="px-3 py-3">Claim & Items</th>
                                    <th className="px-3 py-3 text-right">Amount</th>
                                    <th className="py-3 pl-3 text-right">Status</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-neutral-200/60">
                                {expenses.length === 0 ? (
                                    <tr>
                                        <td
                                            colSpan={6}
                                            className="py-10 text-center text-xs text-[#646875]"
                                        >
                                            No TA/DA claims recorded in {monthLabel}.
                                        </td>
                                    </tr>
                                ) : (
                                    expenses.map((exp) => (
                                        <tr key={exp.id} className="hover:bg-white/40">
                                            <td className="py-3 pr-3 font-mono text-[11px] font-bold text-[#4D515E]">
                                                {exp.reference_code}
                                            </td>
                                            <td className="px-3 py-3 whitespace-nowrap text-[#4D515E]">
                                                {exp.claim_date ?? '—'}
                                            </td>
                                            <td className="px-3 py-3">
                                                <p className="font-bold text-[#141416]">
                                                    {exp.member_name}
                                                </p>
                                                <p className="text-[10px] text-[#646875]">
                                                    {exp.department}
                                                </p>
                                            </td>
                                            <td className="px-3 py-3">
                                                <p className="font-semibold text-[#141416]">
                                                    {exp.title}
                                                </p>
                                                {exp.items_summary && (
                                                    <p className="mt-0.5 max-w-sm truncate text-[11px] text-[#646875]">
                                                        {exp.items_summary}
                                                    </p>
                                                )}
                                            </td>
                                            <td className="px-3 py-3 text-right font-bold whitespace-nowrap text-[#141416]">
                                                {formatBdt(exp.total_amount)}
                                            </td>
                                            <td className="py-3 pl-3 text-right">
                                                <span
                                                    className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold capitalize ${statusBadgeClass(exp.status)}`}
                                                >
                                                    {exp.status}
                                                </span>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                )}

                {/* Tab 3: Leave Logs */}
                {activeTab === 'leave' && (
                    <div className="overflow-x-auto print:overflow-visible">
                        <table className="w-full min-w-[740px] border-collapse text-left text-xs print:min-w-0 print:text-[10px]">
                            <thead>
                                <tr className="border-b border-neutral-200/80 text-[10px] font-bold tracking-wider text-[#646875] uppercase">
                                    <th className="py-3 pr-3">Ref ID</th>
                                    <th className="px-3 py-3">Employee</th>
                                    <th className="px-3 py-3">Leave Type</th>
                                    <th className="px-3 py-3">Dates</th>
                                    <th className="px-3 py-3 text-right">Days</th>
                                    <th className="py-3 pl-3 text-right">Status</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-neutral-200/60">
                                {leaves.length === 0 ? (
                                    <tr>
                                        <td
                                            colSpan={6}
                                            className="py-10 text-center text-xs text-[#646875]"
                                        >
                                            No leave requests recorded in {monthLabel}.
                                        </td>
                                    </tr>
                                ) : (
                                    leaves.map((lr) => (
                                        <tr key={lr.id} className="hover:bg-white/40">
                                            <td className="py-3 pr-3 font-mono text-[11px] font-bold text-[#4D515E]">
                                                {lr.reference_code}
                                            </td>
                                            <td className="px-3 py-3">
                                                <p className="font-bold text-[#141416]">
                                                    {lr.member_name}
                                                </p>
                                                <p className="text-[10px] text-[#646875]">
                                                    {lr.department}
                                                </p>
                                            </td>
                                            <td className="px-3 py-3">
                                                <span className="inline-flex items-center gap-1.5 font-semibold text-[#141416]">
                                                    <span
                                                        className="h-2 w-2 rounded-full"
                                                        style={{ backgroundColor: lr.leave_color }}
                                                    />
                                                    {lr.leave_type}
                                                </span>
                                            </td>
                                            <td className="px-3 py-3 whitespace-nowrap text-[#4D515E]">
                                                {lr.start_date} → {lr.end_date}
                                            </td>
                                            <td className="px-3 py-3 text-right font-bold text-[#141416]">
                                                {lr.days_count}d
                                            </td>
                                            <td className="py-3 pl-3 text-right">
                                                <span
                                                    className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold capitalize ${statusBadgeClass(lr.status)}`}
                                                >
                                                    {lr.status}
                                                </span>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                )}

                {/* Tab 4: Field Site Check-Ins */}
                {activeTab === 'checkins' && (
                    <div className="overflow-x-auto print:overflow-visible">
                        <table className="w-full min-w-[740px] border-collapse text-left text-xs print:min-w-0 print:text-[10px]">
                            <thead>
                                <tr className="border-b border-neutral-200/80 text-[10px] font-bold tracking-wider text-[#646875] uppercase">
                                    <th className="py-3 pr-3">Ref ID</th>
                                    <th className="px-3 py-3">Date & Time</th>
                                    <th className="px-3 py-3">Employee</th>
                                    <th className="px-3 py-3">Site & Purpose</th>
                                    <th className="py-3 pl-3 text-right">Verification</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-neutral-200/60">
                                {checkins.length === 0 ? (
                                    <tr>
                                        <td
                                            colSpan={5}
                                            className="py-10 text-center text-xs text-[#646875]"
                                        >
                                            No field site check-ins logged in {monthLabel}.
                                        </td>
                                    </tr>
                                ) : (
                                    checkins.map((c) => (
                                        <tr key={c.id} className="hover:bg-white/40">
                                            <td className="py-3 pr-3 font-mono text-[11px] font-bold text-[#4D515E]">
                                                {c.reference_code}
                                            </td>
                                            <td className="px-3 py-3 whitespace-nowrap text-[#4D515E]">
                                                {c.checked_in_at ?? '—'}
                                            </td>
                                            <td className="px-3 py-3">
                                                <p className="font-bold text-[#141416]">
                                                    {c.member_name}
                                                </p>
                                                <p className="text-[10px] text-[#646875]">
                                                    {c.department}
                                                </p>
                                            </td>
                                            <td className="px-3 py-3">
                                                <p className="font-semibold text-[#141416]">
                                                    {c.site_name}
                                                </p>
                                                <p className="mt-0.5 text-[11px] text-[#646875]">
                                                    {[c.purpose, c.location_label]
                                                        .filter(Boolean)
                                                        .join(' • ') || 'Field visit'}
                                                </p>
                                            </td>
                                            <td className="py-3 pl-3 text-right">
                                                <div className="inline-flex items-center gap-1">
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
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>
        </CorpoLayout>
    );
}