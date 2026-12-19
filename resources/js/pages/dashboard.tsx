import CorpoLayout from '@/layouts/corpo-layout';
import { formatRoleBadge } from '@/lib/role-badges';
import { Head, Link, usePage } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowUpRight,
    Award,
    Building2,
    Calendar,
    CheckCircle2,
    Clock,
    Mail,
    Megaphone,
    Pin,
    Plus,
    Users,
} from 'lucide-react';

type Organization = {
    id: number;
    name: string;
    slug: string;
};

type OrgMember = {
    id: number;
    job_title: string;
    joined_at?: string | null;
    badges: string[] | null;
    is_active: boolean;
};

type LeaveBalanceItem = {
    id: number;
    name: string;
    code: string;
    color: string;
    allocated: number;
    used: number;
    pending: number;
    remaining: number;
};

type CalendarHoliday = {
    date: string;
    name: string;
};

type CalendarApprovedLeave = {
    start_date: string;
    end_date: string;
    member_name: string;
};

type DashboardNoticeItem = {
    id: number;
    reference_code: string;
    title: string;
    body: string;
    category: string;
    priority: 'normal' | 'urgent';
    is_pinned: boolean;
    published_at: string | null;
    author_name: string;
    is_acknowledged: boolean;
};

type LiveOpsMetrics = {
    canApproveAny: boolean;
    isHrOrOwner: boolean;
    canManageDesk: boolean;
    pendingLeaves: number;
    pendingExpenses: number;
    pendingExpensesAmount: number;
    pendingLetters: number;
    issuedLetters: number;
    openTickets: number;
    checkinsToday: number;
    checkinsMonth: number;
    latestCheckinSite: string | null;
    unreadNotices: number;
};

type DashboardProps = {
    companyName?: string;
    serverTime?: string;
    stats?: {
        activeMembers: number;
        pendingApprovals: number;
        awayToday: number;
    };
    liveOps?: LiveOpsMetrics;
    recentNotices?: DashboardNoticeItem[];
    leaveBalances?: LeaveBalanceItem[];
    myDuty?: {
        start_time: string;
        end_time: string;
        hours: number;
        weekend_days: string[];
    };
    calendarData?: {
        year: number;
        month: number;
        monthLabel: string;
        daysInMonth: number;
        today: number;
        firstWeekdayIndex: number;
        weekendDays: string[];
        holidays: CalendarHoliday[];
        approvedLeaves: CalendarApprovedLeave[];
    };
};

type SharedPageProps = {
    auth?: {
        user?: {
            id: number;
            name: string;
            email: string;
        };
    };
    activeOrg?: Organization | null;
    activeMember?: OrgMember | null;
    [key: string]: unknown;
};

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

const WEEKDAY_KEYS = [
    'sunday',
    'monday',
    'tuesday',
    'wednesday',
    'thursday',
    'friday',
    'saturday',
];

const WEEKDAY_HEADERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

function getInitials(name: string): string {
    return name
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() ?? '')
        .join('');
}

function formatDateWord(iso?: string | null): string | null {
    if (!iso) return null;
    const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
    if (!y || !m || !d) return null;
    return `${String(d).padStart(2, '0')}/${MONTH_NAMES[m - 1] ?? ''}/${y}`;
}

function formatBdtShort(amount: number): string {
    return `৳${Math.round(amount).toLocaleString('en-IN')}`;
}

function formatTenure(iso?: string | null): string | null {
    if (!iso) return null;
    const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
    if (!y || !m || !d) return null;

    const start = new Date(y, m - 1, d);
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    if (start > today) {
        return `Starts ${formatDateWord(iso)}`;
    }

    let years = today.getFullYear() - start.getFullYear();
    let months = today.getMonth() - start.getMonth();
    let days = today.getDate() - start.getDate();

    if (days < 0) {
        months -= 1;
        days += new Date(today.getFullYear(), today.getMonth(), 0).getDate();
    }
    if (months < 0) {
        years -= 1;
        months += 12;
    }

    if (years === 0 && months === 0 && days === 0) return 'Joined today';
    if (years > 0 && months > 0) {
        return `${years} ${years === 1 ? 'year' : 'years'}, ${months} ${months === 1 ? 'month' : 'months'}`;
    }
    if (years > 0) return `${years} ${years === 1 ? 'year' : 'years'}`;
    if (months > 0 && days > 0) {
        return `${months} ${months === 1 ? 'month' : 'months'}, ${days} ${days === 1 ? 'day' : 'days'}`;
    }
    if (months > 0) return `${months} ${months === 1 ? 'month' : 'months'}`;
    return `${days} ${days === 1 ? 'day' : 'days'}`;
}

export default function Dashboard({
    companyName = 'Corpo Workspace',
    stats = { activeMembers: 1, pendingApprovals: 0, awayToday: 0 },
    liveOps = {
        canApproveAny: false,
        isHrOrOwner: false,
        canManageDesk: false,
        pendingLeaves: 0,
        pendingExpenses: 0,
        pendingExpensesAmount: 0,
        pendingLetters: 0,
        issuedLetters: 0,
        openTickets: 0,
        checkinsToday: 0,
        checkinsMonth: 0,
        latestCheckinSite: null,
        unreadNotices: 0,
    },
    recentNotices = [],
    leaveBalances = [],
    myDuty = {
        start_time: '09:00',
        end_time: '18:00',
        hours: 9,
        weekend_days: ['friday', 'saturday'],
    },
    calendarData = {
        year: 2026,
        month: 12,
        monthLabel: 'December 2026',
        daysInMonth: 31,
        today: 15,
        firstWeekdayIndex: 2,
        weekendDays: ['friday'],
        holidays: [],
        approvedLeaves: [],
    },
}: DashboardProps) {
    const { auth, activeOrg, activeMember } = usePage<SharedPageProps>().props;
    const user = auth?.user;

    const totalRemainingLeave = leaveBalances.reduce((sum, b) => sum + b.remaining, 0);
    const totalAllocatedLeave = leaveBalances.reduce((sum, b) => sum + b.allocated, 0);

    const joinedDateWord = formatDateWord(activeMember?.joined_at);
    const tenureDuration = formatTenure(activeMember?.joined_at);

    // Smart target URL for Action Center based on where pending work sits
    const actionCenterHref =
        liveOps.pendingLeaves > 0
            ? '/leave?tab=approvals'
            : liveOps.pendingExpenses > 0
              ? '/services?tab=expenses'
              : liveOps.isHrOrOwner && liveOps.pendingLetters > 0
                ? '/services?tab=letters'
                : liveOps.openTickets > 0
                  ? '/services?tab=tickets'
                  : '/leave?tab=approvals';

    const actionSubtitleParts: string[] = [];
    if (liveOps.pendingLeaves > 0) actionSubtitleParts.push(`${liveOps.pendingLeaves} leave`);
    if (liveOps.canApproveAny && liveOps.pendingExpenses > 0) {
        actionSubtitleParts.push(`${liveOps.pendingExpenses} TA/DA`);
    }
    if (liveOps.isHrOrOwner && liveOps.pendingLetters > 0) {
        actionSubtitleParts.push(`${liveOps.pendingLetters} letter`);
    }
    if (liveOps.canManageDesk && liveOps.openTickets > 0) {
        actionSubtitleParts.push(`${liveOps.openTickets} desk`);
    }

    const actionSubtitle =
        actionSubtitleParts.length > 0
            ? `Queue: ${actionSubtitleParts.join(' • ')}`
            : 'Leave, TA/DA & HR approvals';

    const checkinsMetric =
        liveOps.checkinsToday > 0
            ? `${liveOps.checkinsToday} Today`
            : liveOps.checkinsMonth > 0
              ? `${liveOps.checkinsMonth} This Month`
              : 'Log Site Visit';

    const checkinsSubtitle = liveOps.latestCheckinSite
        ? `Latest: ${liveOps.latestCheckinSite}`
        : 'Consent-only GPS + Photos';

    const lettersMetric =
        liveOps.pendingLetters > 0
            ? `${liveOps.pendingLetters} Pending`
            : liveOps.issuedLetters > 0
              ? `${liveOps.issuedLetters} Issued`
              : 'Request Letter';

    const financeDeskMetric =
        liveOps.pendingExpenses > 0 && liveOps.openTickets > 0
            ? `${liveOps.pendingExpenses} Claims • ${liveOps.openTickets} Open`
            : liveOps.pendingExpenses > 0
              ? `${liveOps.pendingExpenses} ${liveOps.pendingExpenses === 1 ? 'Claim' : 'Claims'} (${formatBdtShort(liveOps.pendingExpensesAmount)})`
              : liveOps.openTickets > 0
                ? `${liveOps.openTickets} Open ${liveOps.openTickets === 1 ? 'Ticket' : 'Tickets'}`
                : 'All Clear';

    const financeDeskHref =
        liveOps.pendingExpenses === 0 && liveOps.openTickets > 0
            ? '/services?tab=tickets'
            : '/services?tab=expenses';

    const highlightCards = [
        {
            tag: 'Approvals',
            title: 'Action Center',
            subtitle: actionSubtitle,
            metric:
                stats.pendingApprovals > 0
                    ? `${stats.pendingApprovals} Pending`
                    : liveOps.canManageDesk && liveOps.openTickets > 0
                      ? `${liveOps.openTickets} Open Desk`
                      : 'All Clear',
            href: actionCenterHref,
            bg: 'bg-[#2563EB] text-white',
            muted: 'text-blue-100',
            chipBg: 'bg-white/20 text-white',
        },
        {
            tag: 'Time Off',
            title: 'Leave & Duty Hub',
            subtitle: `${myDuty.start_time} – ${myDuty.end_time} (${myDuty.hours}h/day)`,
            metric:
                leaveBalances.length > 0
                    ? `${totalRemainingLeave} Days Left`
                    : 'Configure Policy',
            href: '/leave?tab=balances',
            bg: 'bg-[#4E92A6] text-white',
            muted: 'text-teal-50/90',
            chipBg: 'bg-white/20 text-white',
        },
        {
            tag: 'Organization',
            title: 'People & Org',
            subtitle: 'Team, branches & role hats',
            metric: `${stats.activeMembers} ${stats.activeMembers === 1 ? 'Member' : 'Members'}`,
            href: '/people',
            bg: 'bg-[#141416] text-white',
            muted: 'text-neutral-300',
            chipBg: 'bg-white text-[#141416]',
        },
        {
            tag: 'Field Ops',
            title: 'Site Check-Ins',
            subtitle: checkinsSubtitle,
            metric: checkinsMetric,
            href: '/services?tab=checkins',
            bg: 'bg-[#F0E14A] text-[#141416]',
            muted: 'text-[#141416]/75',
            chipBg: 'bg-[#141416]/10 text-[#141416]',
        },
        {
            tag: 'HR Docs',
            title: 'Official Letters',
            subtitle: 'EN / বাংলা + Letterhead Ref',
            metric: lettersMetric,
            href: '/services?tab=letters',
            bg: 'bg-white/75 text-[#141416] border border-white/80',
            muted: 'text-[#646875]',
            chipBg: 'bg-neutral-900/5 text-[#141416]',
        },
        {
            tag: 'Finance & Desk',
            title: 'TA/DA & Help Desk',
            subtitle: 'BDT claims, IT SLA & Speak Up',
            metric: financeDeskMetric,
            href: financeDeskHref,
            bg: 'bg-white/75 text-[#141416] border border-white/80',
            muted: 'text-[#646875]',
            chipBg: 'bg-neutral-900/5 text-[#141416]',
        },
    ];

    const leadingBlanks = Array.from({ length: calendarData.firstWeekdayIndex }, (_, i) => i);
    const monthDays = Array.from({ length: calendarData.daysInMonth }, (_, i) => i + 1);

    const holidayByIso = new Map<string, string>();
    for (const h of calendarData.holidays) {
        holidayByIso.set(h.date, h.name);
    }

    const weekendSet = new Set(calendarData.weekendDays);

    const getDayDetails = (day: number) => {
        const yyyy = String(calendarData.year);
        const mm = String(calendarData.month).padStart(2, '0');
        const dd = String(day).padStart(2, '0');
        const iso = `${yyyy}-${mm}-${dd}`;

        const weekdayIndex = (calendarData.firstWeekdayIndex + day - 1) % 7;
        const weekdayKey = WEEKDAY_KEYS[weekdayIndex] ?? '';

        const isToday = day === calendarData.today;
        const holidayName = holidayByIso.get(iso) ?? null;
        const isWeekend = weekendSet.has(weekdayKey);
        const awayPeople = calendarData.approvedLeaves
            .filter((lr) => lr.start_date <= iso && lr.end_date >= iso)
            .map((lr) => lr.member_name);

        return { isToday, holidayName, isWeekend, awayPeople };
    };

    const weekendLabel =
        myDuty.weekend_days.length > 0
            ? myDuty.weekend_days.map((d) => d.slice(0, 3).toUpperCase()).join(', ')
            : 'None';

    return (
        <CorpoLayout activeNav="home" companyName={companyName}>
            <Head title="Dashboard" />

            {/* Header Row + Live Inline KPI Strip */}
            <section className="mb-6 flex flex-col justify-between gap-4 xl:flex-row xl:items-center">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight text-[#141416] sm:text-[34px] sm:leading-[1.12]">
                        Workspace Overview
                    </h1>
                </div>

                {/* Inline KPI Counters */}
                <div className="flex flex-wrap items-center gap-6">
                    <Link
                        href="/people"
                        className="flex items-center gap-3 transition hover:opacity-85"
                    >
                        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white/75 text-[#141416] shadow-xs">
                            <Users className="h-4 w-4" />
                        </div>
                        <div>
                            <div className="flex items-center gap-2">
                                <span className="text-lg font-bold text-[#141416]">
                                    {stats.activeMembers}
                                </span>
                                <span className="rounded-full bg-[#F0E14A] px-2.5 py-0.5 text-[11px] font-semibold text-[#141416]">
                                    Active
                                </span>
                            </div>
                            <p className="text-xs text-[#646875]">Team Members</p>
                        </div>
                    </Link>

                    <Link
                        href={actionCenterHref}
                        className="flex items-center gap-3 transition hover:opacity-85"
                    >
                        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white/75 text-[#141416] shadow-xs">
                            <CheckCircle2 className="h-4 w-4" />
                        </div>
                        <div>
                            <div className="flex items-center gap-2">
                                <span className="text-lg font-bold text-[#141416]">
                                    {stats.pendingApprovals}
                                </span>
                                <span
                                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                        stats.pendingApprovals > 0
                                            ? 'bg-[#2563EB] text-white'
                                            : 'bg-white/80 text-[#141416]'
                                    }`}
                                >
                                    {stats.pendingApprovals > 0 ? 'Needs Review' : 'All Clear'}
                                </span>
                            </div>
                            <p className="text-xs text-[#646875]">Pending Approvals</p>
                        </div>
                    </Link>

                    <Link
                        href="/leave"
                        className="flex items-center gap-3 transition hover:opacity-85"
                    >
                        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white/75 text-[#141416] shadow-xs">
                            <Clock className="h-4 w-4" />
                        </div>
                        <div>
                            <div className="flex items-center gap-2">
                                <span className="text-lg font-bold text-[#141416]">
                                    {myDuty.start_time}–{myDuty.end_time}
                                </span>
                                <span className="rounded-full bg-[#4E92A6] px-2.5 py-0.5 text-[11px] font-semibold text-white">
                                    {myDuty.hours}h
                                </span>
                            </div>
                            <p className="text-xs text-[#646875]">
                                Away Today: {stats.awayToday}
                            </p>
                        </div>
                    </Link>
                </div>
            </section>

            {/* Main 12-Column Glassmorphic Grid */}
            <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
                {/* Left & Center Column (8 cols) */}
                <div className="flex flex-col gap-5 xl:col-span-8">
                    {/* 3x2 Accent Modules Container */}
                    <section className="rounded-[28px] border border-white/70 bg-white/45 p-5 shadow-[0_8px_32px_rgba(20,20,22,0.04)] backdrop-blur-xl">
                        <div className="mb-4 flex items-center justify-between">
                            <h2 className="text-sm font-semibold text-[#141416]">
                                Operations & Modules
                            </h2>
                            <Link
                                href="/services"
                                className="rounded-full bg-white/80 px-3 py-1 text-[11px] font-semibold text-[#141416] transition hover:bg-white"
                            >
                                Open Services Hub →
                            </Link>
                        </div>

                        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                            {highlightCards.map((card) => (
                                <Link
                                    key={card.title}
                                    href={card.href}
                                    className={`flex min-h-[142px] flex-col justify-between rounded-[22px] p-4 shadow-xs transition hover:-translate-y-0.5 ${card.bg}`}
                                >
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="min-w-0">
                                            <span className={`text-[11px] font-medium ${card.muted}`}>
                                                {card.tag}
                                            </span>
                                            <h3 className="mt-0.5 text-sm font-bold leading-snug">
                                                {card.title}
                                            </h3>
                                            <p
                                                className={`mt-0.5 truncate text-xs ${card.muted}`}
                                                title={card.subtitle}
                                            >
                                                {card.subtitle}
                                            </p>
                                        </div>
                                        <span
                                            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${card.chipBg}`}
                                        >
                                            <ArrowUpRight className="h-3.5 w-3.5" />
                                        </span>
                                    </div>

                                    <div className="mt-4 flex items-center justify-between gap-2">
                                        <span className="truncate text-sm font-bold">
                                            {card.metric}
                                        </span>
                                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-white/80 bg-[#141416] text-[10px] font-bold text-white">
                                            {getInitials(user?.name ?? 'U')}
                                        </span>
                                    </div>
                                </Link>
                            ))}
                        </div>
                    </section>

                    {/* Middle 2-Panel Row: Live Calendar + Leave Balances */}
                    <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                        {/* Live Calendar */}
                        <section className="rounded-[28px] border border-white/70 bg-white/45 p-5 shadow-[0_8px_32px_rgba(20,20,22,0.04)] backdrop-blur-xl">
                            <div className="mb-3 flex items-center justify-between">
                                <h2 className="text-sm font-semibold text-[#141416]">
                                    Who's Away & Holidays
                                </h2>
                                <Link
                                    href="/leave?tab=calendar"
                                    className="rounded-full bg-white/80 px-3 py-1 text-[11px] font-semibold text-[#4D515E] hover:bg-white"
                                >
                                    {calendarData.monthLabel}
                                </Link>
                            </div>

                            <div className="mb-1.5 grid grid-cols-7 gap-1.5 text-center text-[10px] font-bold text-[#646875]">
                                {WEEKDAY_HEADERS.map((h, i) => (
                                    <span key={`${h}-${i}`}>{h}</span>
                                ))}
                            </div>

                            <div className="grid grid-cols-7 gap-1.5 text-center">
                                {leadingBlanks.map((blank) => (
                                    <div key={`blank-${blank}`} className="h-9" />
                                ))}
                                {monthDays.map((day) => {
                                    const { isToday, holidayName, isWeekend, awayPeople } =
                                        getDayDetails(day);

                                    let cellStyle = 'bg-white/65 text-[#4D515E]';
                                    let title = '';

                                    if (isToday) {
                                        cellStyle = 'bg-[#2563EB] font-bold text-white shadow-xs';
                                        title = 'Today';
                                    } else if (holidayName) {
                                        cellStyle = 'bg-[#4E92A6] font-bold text-white shadow-xs';
                                        title = `Holiday: ${holidayName}`;
                                    } else if (awayPeople.length > 0) {
                                        cellStyle =
                                            'bg-[#F0E14A] font-bold text-[#141416] shadow-xs';
                                        title = `Away: ${awayPeople.join(', ')}`;
                                    } else if (isWeekend) {
                                        cellStyle = 'bg-white/30 text-[#646875]/75';
                                        title = 'Configured Weekend';
                                    }

                                    return (
                                        <div
                                            key={day}
                                            title={title}
                                            className={`flex h-9 items-center justify-center rounded-xl text-xs ${cellStyle}`}
                                        >
                                            {day}
                                        </div>
                                    );
                                })}
                            </div>

                            <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] text-[#646875]">
                                <span className="inline-flex items-center gap-1">
                                    <span className="h-2 w-2 rounded-full bg-[#2563EB]" /> Today
                                </span>
                                <span className="inline-flex items-center gap-1">
                                    <span className="h-2 w-2 rounded-full bg-[#4E92A6]" /> Holiday
                                </span>
                                <span className="inline-flex items-center gap-1">
                                    <span className="h-2 w-2 rounded-full bg-[#F0E14A]" /> Team
                                    Away
                                </span>
                            </div>
                        </section>

                        {/* Live Leave Balances */}
                        <section className="rounded-[28px] border border-white/70 bg-white/45 p-5 shadow-[0_8px_32px_rgba(20,20,22,0.04)] backdrop-blur-xl">
                            <div className="mb-4 flex items-center justify-between">
                                <h2 className="text-sm font-semibold text-[#141416]">
                                    My Leave Balances
                                </h2>
                                <Link
                                    href="/leave?tab=balances"
                                    className="rounded-full bg-white/80 px-3 py-1 text-[11px] font-semibold text-[#4D515E] hover:bg-white"
                                >
                                    Manage →
                                </Link>
                            </div>

                            <div className="mb-4">
                                <p className="text-2xl font-bold text-[#141416]">
                                    {leaveBalances.length > 0
                                        ? `${totalRemainingLeave} / ${totalAllocatedLeave} Days`
                                        : 'No Policy Yet'}
                                </p>
                                <p className="text-xs text-[#646875]">
                                    Remaining paid & custom leave quota this year
                                </p>
                            </div>

                            {leaveBalances.length === 0 ? (
                                <Link
                                    href="/leave"
                                    className="flex items-center justify-between rounded-2xl border border-white/80 bg-white/75 px-4 py-3 text-xs font-semibold text-[#141416] hover:bg-white"
                                >
                                    <span>Initialize or customize leave types</span>
                                    <ArrowUpRight className="h-4 w-4" />
                                </Link>
                            ) : (
                                <div className="space-y-2.5">
                                    {leaveBalances.slice(0, 4).map((item) => {
                                        const pct =
                                            item.allocated > 0
                                                ? Math.min(
                                                      100,
                                                      Math.round(
                                                          (item.remaining / item.allocated) * 100,
                                                      ),
                                                  )
                                                : 0;
                                        return (
                                            <Link
                                                key={item.id}
                                                href="/leave?tab=balances"
                                                className="block rounded-2xl border border-white/75 bg-white/70 px-4 py-2.5 transition hover:bg-white"
                                            >
                                                <div className="flex items-center justify-between text-xs">
                                                    <span className="font-bold text-[#141416]">
                                                        {item.name}
                                                    </span>
                                                    <span className="font-semibold text-[#4D515E]">
                                                        {item.remaining} / {item.allocated} days
                                                    </span>
                                                </div>
                                                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-neutral-200/80">
                                                    <div
                                                        className="h-full rounded-full"
                                                        style={{
                                                            width: `${pct}%`,
                                                            backgroundColor: item.color,
                                                        }}
                                                    />
                                                </div>
                                            </Link>
                                        );
                                    })}
                                </div>
                            )}
                        </section>
                    </div>

                    {/* Live Pinned & Latest Notices Card */}
                    <section className="rounded-[28px] border border-white/70 bg-white/45 p-5 shadow-[0_8px_32px_rgba(20,20,22,0.04)] backdrop-blur-xl">
                        <div className="mb-3.5 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                                <Megaphone className="h-4 w-4 text-[#2563EB]" />
                                <h2 className="text-sm font-semibold text-[#141416]">
                                    Pinned & Latest Notices
                                </h2>
                                {liveOps.unreadNotices > 0 && (
                                    <span className="rounded-full bg-[#2563EB] px-2.5 py-0.5 text-[10px] font-bold text-white">
                                        {liveOps.unreadNotices} Unread
                                    </span>
                                )}
                            </div>
                            <Link
                                href="/notices"
                                className="rounded-full bg-white/80 px-3 py-1 text-[11px] font-semibold text-[#141416] transition hover:bg-white"
                            >
                                Notice Board →
                            </Link>
                        </div>

                        {recentNotices.length === 0 ? (
                            <div className="rounded-2xl bg-white/65 px-4 py-6 text-center text-xs text-[#646875]">
                                No company notices published yet.
                            </div>
                        ) : (
                            <div className="space-y-2.5">
                                {recentNotices.map((notice) => (
                                    <Link
                                        key={notice.id}
                                        href="/notices"
                                        className={`block rounded-2xl border p-3.5 transition hover:bg-white ${
                                            notice.is_pinned
                                                ? 'border-[#F0E14A] bg-white/85'
                                                : 'border-white/75 bg-white/70'
                                        }`}
                                    >
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <div className="flex flex-wrap items-center gap-1.5">
                                                {notice.is_pinned && (
                                                    <span className="inline-flex items-center gap-1 rounded-full bg-[#F0E14A] px-2 py-0.5 text-[10px] font-bold text-[#141416]">
                                                        <Pin className="h-2.5 w-2.5" />
                                                        Pinned
                                                    </span>
                                                )}
                                                <span className="text-xs font-bold text-[#141416]">
                                                    {notice.title}
                                                </span>
                                                {notice.priority === 'urgent' && (
                                                    <span className="inline-flex items-center gap-0.5 rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-700">
                                                        <AlertTriangle className="h-2.5 w-2.5" />
                                                        Urgent
                                                    </span>
                                                )}
                                                <span className="rounded-full bg-neutral-100 px-2 py-0.5 font-mono text-[10px] font-bold text-[#4D515E]">
                                                    {notice.reference_code}
                                                </span>
                                            </div>

                                            <span
                                                className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                                                    notice.is_acknowledged
                                                        ? 'bg-emerald-100 text-emerald-800'
                                                        : 'bg-blue-100 text-[#2563EB]'
                                                }`}
                                            >
                                                {notice.is_acknowledged ? 'Read' : 'Action Needed'}
                                            </span>
                                        </div>

                                        <p className="mt-1.5 line-clamp-1 text-[11px] text-[#4D515E]">
                                            {notice.body}
                                        </p>
                                        <p className="mt-1 text-[10px] text-[#646875]">
                                            {notice.author_name} •{' '}
                                            {formatDateWord(notice.published_at) ?? 'Recently'}
                                        </p>
                                    </Link>
                                ))}
                            </div>
                        )}
                    </section>
                </div>

                {/* Right Profile & Workspace Info Column (4 cols) */}
                <div className="flex flex-col gap-5 xl:col-span-4">
                    {/* Profile Card */}
                    <section className="flex flex-col items-center rounded-[28px] border border-white/70 bg-white/50 p-6 text-center shadow-[0_8px_32px_rgba(20,20,22,0.04)] backdrop-blur-xl">
                        <div className="flex h-20 w-20 items-center justify-center rounded-full bg-[#141416] text-2xl font-bold text-white shadow-md">
                            {getInitials(user?.name ?? 'U')}
                        </div>
                        <h2 className="mt-4 text-lg font-bold text-[#141416]">
                            {user?.name ?? 'Workspace Owner'}
                        </h2>
                        <p className="mt-0.5 text-xs text-[#646875]">
                            {activeMember?.job_title ?? 'Workspace Member'} •{' '}
                            {activeOrg?.name ?? companyName}
                        </p>

                        {/* Tenure Pill */}
                        {tenureDuration && (
                            <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-[#F0E14A] px-3 py-1 text-[11px] font-bold text-[#141416] shadow-2xs">
                                <Award className="h-3.5 w-3.5" />
                                <span>With company: {tenureDuration}</span>
                            </div>
                        )}

                        {/* Role Badges */}
                        {activeMember?.badges && activeMember.badges.length > 0 && (
                            <div className="mt-3 flex flex-wrap justify-center gap-1.5">
                                {activeMember.badges.map((badge) => (
                                    <span
                                        key={badge}
                                        className="rounded-full bg-[#141416] px-2.5 py-0.5 text-[10px] font-bold text-white"
                                    >
                                        {formatRoleBadge(badge)}
                                    </span>
                                ))}
                            </div>
                        )}

                        {/* Quick Action Links */}
                        <div className="mt-5 flex items-center gap-2.5">
                            <Link
                                href="/leave?tab=apply"
                                title="Apply Leave"
                                className="flex h-9 w-9 items-center justify-center rounded-full border border-white/80 bg-white/75 text-[#141416] shadow-2xs transition hover:bg-[#141416] hover:text-white"
                            >
                                <Calendar className="h-4 w-4" />
                            </Link>
                            <Link
                                href="/people"
                                title="Team & Org"
                                className="flex h-9 w-9 items-center justify-center rounded-full border border-white/80 bg-white/75 text-[#141416] shadow-2xs transition hover:bg-[#141416] hover:text-white"
                            >
                                <Plus className="h-4 w-4" />
                            </Link>
                        </div>
                    </section>

                    {/* Detailed Information Card */}
                    <section className="flex-1 rounded-[28px] border border-white/70 bg-white/50 p-6 shadow-[0_8px_32px_rgba(20,20,22,0.04)] backdrop-blur-xl">
                        <div className="mb-4 flex items-center justify-between">
                            <h2 className="text-sm font-semibold text-[#141416]">
                                Account & Duty Details
                            </h2>
                        </div>

                        <div className="space-y-4">
                            <div className="flex items-center gap-3.5">
                                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/80 text-[#4D515E]">
                                    <Building2 className="h-4 w-4" />
                                </div>
                                <div className="min-w-0">
                                    <p className="text-[11px] text-[#646875]">Organization</p>
                                    <p className="truncate text-sm font-semibold text-[#141416]">
                                        {activeOrg?.name ?? companyName}{' '}
                                        {activeOrg?.slug && (
                                            <span className="text-xs font-normal text-[#646875]">
                                                (@{activeOrg.slug})
                                            </span>
                                        )}
                                    </p>
                                </div>
                            </div>

                            <div className="flex items-center gap-3.5">
                                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/80 text-[#4D515E]">
                                    <Award className="h-4 w-4" />
                                </div>
                                <div className="min-w-0">
                                    <p className="text-[11px] text-[#646875]">Company Tenure</p>
                                    {tenureDuration ? (
                                        <p className="text-sm font-semibold text-[#141416]">
                                            {tenureDuration}{' '}
                                            <span className="text-xs font-normal text-[#646875]">
                                                (Since {joinedDateWord})
                                            </span>
                                        </p>
                                    ) : (
                                        <p className="text-xs text-[#646875]">
                                            Not set yet —{' '}
                                            <Link
                                                href="/people"
                                                className="font-semibold text-[#2563EB] hover:underline"
                                            >
                                                Set in People & Org
                                            </Link>
                                        </p>
                                    )}
                                </div>
                            </div>

                            <div className="flex items-center gap-3.5">
                                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/80 text-[#4D515E]">
                                    <Mail className="h-4 w-4" />
                                </div>
                                <div className="min-w-0">
                                    <p className="text-[11px] text-[#646875]">Work Email</p>
                                    <p className="truncate text-sm font-semibold text-[#141416]">
                                        {user?.email ?? '—'}
                                    </p>
                                </div>
                            </div>

                            <div className="flex items-center gap-3.5">
                                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/80 text-[#4D515E]">
                                    <Clock className="h-4 w-4" />
                                </div>
                                <div className="min-w-0">
                                    <p className="text-[11px] text-[#646875]">
                                        Duty Shift & Weekends
                                    </p>
                                    <p className="text-sm font-semibold text-[#141416]">
                                        {myDuty.start_time} – {myDuty.end_time} ({myDuty.hours}
                                        h) • Off: {weekendLabel}
                                    </p>
                                </div>
                            </div>
                        </div>
                    </section>
                </div>
            </div>
        </CorpoLayout>
    );
}