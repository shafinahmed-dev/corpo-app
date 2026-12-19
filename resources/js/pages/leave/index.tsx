import CorpoLayout from '@/layouts/corpo-layout';
import { Head, router, useForm, usePage } from '@inertiajs/react';
import {
    Briefcase,
    Calendar,
    Check,
    ChevronLeft,
    ChevronRight,
    Clock,
    Paperclip,
    Pencil,
    Plus,
    Shield,
    Trash2,
    Users,
    X,
} from 'lucide-react';
import { type FormEvent, useEffect, useMemo, useRef, useState } from 'react';

type TabKey = 'balances' | 'apply' | 'approvals' | 'calendar';

type LeaveBalance = {
    id: number;
    name: string;
    code: string;
    color: string;
    is_paid: boolean;
    allocated: number;
    used: number;
    pending: number;
    remaining: number;
};

type LeaveTypeRecord = {
    id: number;
    name: string;
    code: string;
    annual_days: number;
    is_paid: boolean;
    color: string;
    is_active: boolean;
};

type LeaveRequestRecord = {
    id: number;
    member_id: number;
    leave_type_id: number;
    start_date: string;
    end_date: string;
    days_count: number;
    reason: string | null;
    attachment_name: string | null;
    attachment_url: string | null;
    status: 'pending' | 'approved' | 'rejected' | 'cancelled';
    reviewer_note: string | null;
    leave_type?: {
        id: number;
        name: string;
        code: string;
        color: string;
    } | null;
    member?: {
        id: number;
        user?: {
            id: number;
            name: string;
            email?: string;
        } | null;
        department?: {
            id: number;
            name: string;
        } | null;
    } | null;
    reviewer?: {
        id: number;
        user?: {
            id: number;
            name: string;
        } | null;
    } | null;
};

type HolidayRecord = {
    id: number;
    name: string;
    date: string;
    is_recurring: boolean;
};

type OrgSchedule = {
    weekend_days: string[];
    default_duty_start: string;
    default_duty_end: string;
    default_duty_hours: number;
    sandwich_leave_enabled: boolean;
};

type MyDuty = {
    start_time: string;
    end_time: string;
    hours: number;
    is_custom: boolean;
};

type TeamDutySchedule = {
    id: number;
    name: string;
    job_title: string;
    department: string | null;
    duty_start_time: string | null;
    duty_end_time: string | null;
    duty_hours: number | null;
    effective_start: string;
    effective_end: string;
    effective_hours: number;
    is_custom: boolean;
};

type LeavePageProps = {
    balances?: LeaveBalance[];
    leaveTypes?: LeaveTypeRecord[];
    myRequests?: LeaveRequestRecord[];
    pendingApprovals?: LeaveRequestRecord[];
    whosAway?: LeaveRequestRecord[];
    holidays?: HolidayRecord[];
    orgSchedule?: OrgSchedule;
    myDuty?: MyDuty;
    teamDutySchedules?: TeamDutySchedule[];
    canManagePolicies?: boolean;
    canApprove?: boolean;
};

type ApplyLeaveForm = {
    leave_type_id: string;
    start_date: string;
    end_date: string;
    reason: string;
    attachment: File | null;
};

type LeaveTypeForm = {
    name: string;
    code: string;
    annual_days: string;
    is_paid: boolean;
    color: string;
};

type HolidayForm = {
    name: string;
    date: string;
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

const WEEKDAYS: { key: string; short: string; label: string }[] = [
    { key: 'sunday', short: 'Sun', label: 'Sunday' },
    { key: 'monday', short: 'Mon', label: 'Monday' },
    { key: 'tuesday', short: 'Tue', label: 'Tuesday' },
    { key: 'wednesday', short: 'Wed', label: 'Wednesday' },
    { key: 'thursday', short: 'Thu', label: 'Thursday' },
    { key: 'friday', short: 'Fri', label: 'Friday' },
    { key: 'saturday', short: 'Sat', label: 'Saturday' },
];

const LEAVE_COLORS = ['#2563EB', '#4E92A6', '#141416', '#059669', '#D97706', '#7C3AED'];

/**
 * Formats ISO date (YYYY-MM-DD) strictly as DD/Month/YYYY (e.g., 10/December/2026).
 */
function formatDateWord(iso: string): string {
    if (!iso) return '—';
    const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
    if (!y || !m || !d) return iso;
    const dayStr = String(d).padStart(2, '0');
    const monthWord = MONTH_NAMES[m - 1] ?? '';
    return `${dayStr}/${monthWord}/${y}`;
}

function parseIsoDate(iso: string): Date | null {
    if (!iso) return null;
    const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
    if (!y || !m || !d) return null;
    return new Date(y, m - 1, d);
}

function toIsoDate(year: number, monthIndex: number, day: number): string {
    const mm = String(monthIndex + 1).padStart(2, '0');
    const dd = String(day).padStart(2, '0');
    return `${year}-${mm}-${dd}`;
}

function computeHoursBetween(start: string, end: string): number {
    if (!start || !end) return 8;
    const [sh, sm] = start.split(':').map(Number);
    const [eh, em] = end.split(':').map(Number);
    if (Number.isNaN(sh) || Number.isNaN(eh)) return 8;
    const startMins = sh * 60 + (sm || 0);
    let endMins = eh * 60 + (em || 0);
    if (endMins <= startMins) {
        endMins += 24 * 60;
    }
    return Math.round(((endMins - startMins) / 60) * 100) / 100;
}

function statusPillClasses(status: LeaveRequestRecord['status']): string {
    switch (status) {
        case 'approved':
            return 'bg-emerald-100 text-emerald-800';
        case 'rejected':
            return 'bg-red-100 text-red-700';
        case 'cancelled':
            return 'bg-neutral-200 text-neutral-600';
        default:
            return 'bg-[#F0E14A] text-[#141416]';
    }
}

interface WordDatePickerProps {
    value: string;
    onChange: (isoDate: string) => void;
    minDate?: string;
    placeholder?: string;
    compact?: boolean;
}

function WordDatePicker({
    value,
    onChange,
    minDate,
    placeholder = 'DD/Month/YYYY',
    compact = false,
}: WordDatePickerProps) {
    const [open, setOpen] = useState(false);
    const containerRef = useRef<HTMLDivElement | null>(null);

    const initialDate = parseIsoDate(value) ?? parseIsoDate(minDate ?? '') ?? new Date();
    const [viewYear, setViewYear] = useState<number>(initialDate.getFullYear());
    const [viewMonth, setViewMonth] = useState<number>(initialDate.getMonth());

    useEffect(() => {
        const parsed = parseIsoDate(value);
        if (parsed) {
            setViewYear(parsed.getFullYear());
            setViewMonth(parsed.getMonth());
        }
    }, [value]);

    useEffect(() => {
        if (!open) return;
        const handleClickOutside = (event: MouseEvent) => {
            if (
                containerRef.current &&
                !containerRef.current.contains(event.target as Node)
            ) {
                setOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [open]);

    const firstWeekday = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const blanks = Array.from({ length: firstWeekday }, (_, i) => i);
    const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);

    const prevMonth = () => {
        if (viewMonth === 0) {
            setViewMonth(11);
            setViewYear((y) => y - 1);
        } else {
            setViewMonth((m) => m - 1);
        }
    };

    const nextMonth = () => {
        if (viewMonth === 11) {
            setViewMonth(0);
            setViewYear((y) => y + 1);
        } else {
            setViewMonth((m) => m + 1);
        }
    };

    return (
        <div ref={containerRef} className="relative">
            <button
                type="button"
                onClick={() => setOpen((o) => !o)}
                className={`flex w-full items-center justify-between border border-neutral-200 bg-white text-left text-xs font-semibold text-[#141416] focus:outline-none ${
                    compact ? 'rounded-xl px-3 py-2' : 'rounded-xl px-3.5 py-2.5'
                }`}
            >
                <span className={value ? 'text-[#141416]' : 'font-normal text-neutral-400'}>
                    {value ? formatDateWord(value) : placeholder}
                </span>
                <Calendar className="ml-2 h-3.5 w-3.5 shrink-0 text-[#4D515E]" />
            </button>

            {open && (
                <div className="absolute top-full left-0 z-50 mt-1.5 w-72 rounded-2xl border border-neutral-200 bg-white p-3 text-[#141416] shadow-2xl">
                    <div className="mb-2 flex items-center justify-between">
                        <button
                            type="button"
                            onClick={prevMonth}
                            className="flex h-7 w-7 items-center justify-center rounded-full bg-neutral-100 text-[#141416] hover:bg-neutral-200"
                        >
                            <ChevronLeft className="h-3.5 w-3.5" />
                        </button>
                        <span className="text-xs font-bold">
                            {MONTH_NAMES[viewMonth]} {viewYear}
                        </span>
                        <button
                            type="button"
                            onClick={nextMonth}
                            className="flex h-7 w-7 items-center justify-center rounded-full bg-neutral-100 text-[#141416] hover:bg-neutral-200"
                        >
                            <ChevronRight className="h-3.5 w-3.5" />
                        </button>
                    </div>

                    <div className="mb-1 grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-[#646875]">
                        <span>Su</span>
                        <span>Mo</span>
                        <span>Tu</span>
                        <span>We</span>
                        <span>Th</span>
                        <span>Fr</span>
                        <span>Sa</span>
                    </div>

                    <div className="grid grid-cols-7 gap-1 text-center">
                        {blanks.map((b) => (
                            <div key={`b-${b}`} className="h-7" />
                        ))}
                        {days.map((d) => {
                            const iso = toIsoDate(viewYear, viewMonth, d);
                            const disabled = Boolean(minDate && iso < minDate);
                            const selected = value === iso;

                            return (
                                <button
                                    key={d}
                                    type="button"
                                    disabled={disabled}
                                    onClick={() => {
                                        onChange(iso);
                                        setOpen(false);
                                    }}
                                    className={`flex h-7 w-full items-center justify-center rounded-lg text-xs transition ${
                                        selected
                                            ? 'bg-[#2563EB] font-bold text-white'
                                            : disabled
                                              ? 'cursor-not-allowed text-neutral-300'
                                              : 'font-medium text-[#141416] hover:bg-neutral-100'
                                    }`}
                                >
                                    {d}
                                </button>
                            );
                        })}
                    </div>
                </div>
            )}
        </div>
    );
}

export default function LeaveIndex({
    balances = [],
    leaveTypes = [],
    myRequests = [],
    pendingApprovals = [],
    whosAway = [],
    holidays = [],
    orgSchedule = {
        weekend_days: ['friday', 'saturday'],
        default_duty_start: '09:00',
        default_duty_end: '18:00',
        default_duty_hours: 9,
        sandwich_leave_enabled: false,
    },
    myDuty = {
        start_time: '09:00',
        end_time: '18:00',
        hours: 9,
        is_custom: false,
    },
    teamDutySchedules = [],
    canManagePolicies = false,
    canApprove = false,
}: LeavePageProps) {
    const [activeTab, setActiveTab] = useState<TabKey>('balances');
    const { url: currentUrl } = usePage();
    useEffect(() => {
        const query = currentUrl.split('?')[1] ?? '';
        const tab = new URLSearchParams(query).get('tab');
        if (
            tab === 'balances' ||
            tab === 'apply' ||
            tab === 'approvals' ||
            tab === 'calendar'
        ) {
            setActiveTab(tab);
        }
    }, [currentUrl]);

    const [decisionNotes, setDecisionNotes] = useState<Record<number, string>>({});
    const [clientValidationError, setClientValidationError] = useState<string | null>(null);
    const attachmentInputRef = useRef<HTMLInputElement | null>(null);

    // Org Schedule (Weekends + Default Duty Time + Sandwich Leave Rule) state
    const [weekendDays, setWeekendDays] = useState<string[]>(orgSchedule.weekend_days ?? []);
    const [defaultStart, setDefaultStart] = useState<string>(orgSchedule.default_duty_start);
    const [defaultEnd, setDefaultEnd] = useState<string>(orgSchedule.default_duty_end);
    const [defaultHours, setDefaultHours] = useState<string>(
        String(orgSchedule.default_duty_hours),
    );
    const [sandwichEnabled, setSandwichEnabled] = useState<boolean>(
        Boolean(orgSchedule.sandwich_leave_enabled),
    );
    const [savingSchedule, setSavingSchedule] = useState(false);

    // Per-Employee Duty Time editing state
    const [editingDutyMemberId, setEditingDutyMemberId] = useState<number | null>(null);
    const [memberDutyStart, setMemberDutyStart] = useState('09:00');
    const [memberDutyEnd, setMemberDutyEnd] = useState('18:00');
    const [memberDutyHours, setMemberDutyHours] = useState('9');

    // Editing Leave Type state
    const [editingTypeId, setEditingTypeId] = useState<number | null>(null);
    const [editTypeName, setEditTypeName] = useState('');
    const [editTypeCode, setEditTypeCode] = useState('');
    const [editTypeDays, setEditTypeDays] = useState('10');
    const [editTypePaid, setEditTypePaid] = useState(true);

    // Editing Holiday state
    const [editingHolidayId, setEditingHolidayId] = useState<number | null>(null);
    const [editHolidayName, setEditHolidayName] = useState('');
    const [editHolidayDate, setEditHolidayDate] = useState('');

    // Forms
    const applyForm = useForm<ApplyLeaveForm>({
        leave_type_id: balances[0] ? String(balances[0].id) : '',
        start_date: '',
        end_date: '',
        reason: '',
        attachment: null,
    });

    const newLeaveTypeForm = useForm<LeaveTypeForm>({
        name: '',
        code: '',
        annual_days: '10',
        is_paid: true,
        color: '#2563EB',
    });

    const newHolidayForm = useForm<HolidayForm>({
        name: '',
        date: '',
    });

    // Live working-day preview respecting configured weekends, company holidays & Sandwich Leave Rule
    const workingDaysPreview = useMemo(() => {
        if (!applyForm.data.start_date || !applyForm.data.end_date) {
            return null;
        }
        const start = parseIsoDate(applyForm.data.start_date);
        const end = parseIsoDate(applyForm.data.end_date);
        if (!start || !end || end < start) return 0;

        const holidaySet = new Set(holidays.map((h) => h.date.slice(0, 10)));
        const weekendSet = new Set(orgSchedule.weekend_days ?? []);

        let workingCount = 0;
        let firstWorking: Date | null = null;
        let lastWorking: Date | null = null;

        const cursor = new Date(start);
        let guard = 0;
        while (cursor <= end && guard < 400) {
            const weekdayName = WEEKDAYS[cursor.getDay()]?.key ?? '';
            const iso = toIsoDate(cursor.getFullYear(), cursor.getMonth(), cursor.getDate());

            if (!weekendSet.has(weekdayName) && !holidaySet.has(iso)) {
                workingCount++;
                if (!firstWorking) {
                    firstWorking = new Date(cursor);
                }
                lastWorking = new Date(cursor);
            }
            cursor.setDate(cursor.getDate() + 1);
            guard++;
        }

        if (workingCount === 0 || !firstWorking || !lastWorking) {
            return 0;
        }

        if (orgSchedule.sandwich_leave_enabled) {
            const msPerDay = 24 * 60 * 60 * 1000;
            return Math.round((lastWorking.getTime() - firstWorking.getTime()) / msPerDay) + 1;
        }

        return workingCount;
    }, [
        applyForm.data.start_date,
        applyForm.data.end_date,
        holidays,
        orgSchedule.weekend_days,
        orgSchedule.sandwich_leave_enabled,
    ]);

    const handleSubmitLeave = (e: FormEvent) => {
        e.preventDefault();
        setClientValidationError(null);

        if (!applyForm.data.start_date || !applyForm.data.end_date) {
            setClientValidationError('Please select both Start Date and End Date.');
            return;
        }
        if (!applyForm.data.attachment) {
            setClientValidationError(
                'Attachment is mandatory — please upload a supporting file before submitting.',
            );
            return;
        }

        applyForm.post('/leave/requests', {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                applyForm.reset('start_date', 'end_date', 'reason', 'attachment');
                if (attachmentInputRef.current) {
                    attachmentInputRef.current.value = '';
                }
                setActiveTab('balances');
            },
        });
    };

    const handleDecision = (requestId: number, status: 'approved' | 'rejected') => {
        router.patch(
            `/leave/requests/${requestId}/decision`,
            {
                status,
                reviewer_note: decisionNotes[requestId] ?? '',
            },
            { preserveScroll: true },
        );
    };

    const handleCancelRequest = (requestId: number) => {
        router.patch(`/leave/requests/${requestId}/cancel`, {}, { preserveScroll: true });
    };

    const toggleWeekendDay = (dayKey: string) => {
        setWeekendDays((prev) =>
            prev.includes(dayKey) ? prev.filter((d) => d !== dayKey) : [...prev, dayKey],
        );
    };

    const handleSaveOrgSchedule = (e: FormEvent) => {
        e.preventDefault();
        router.patch(
            '/leave/schedule',
            {
                weekend_days: weekendDays,
                default_duty_start: defaultStart,
                default_duty_end: defaultEnd,
                default_duty_hours:
                    Number(defaultHours) || computeHoursBetween(defaultStart, defaultEnd),
                sandwich_leave_enabled: sandwichEnabled,
            },
            {
                preserveScroll: true,
                onStart: () => setSavingSchedule(true),
                onFinish: () => setSavingSchedule(false),
            },
        );
    };

    const startEditMemberDuty = (member: TeamDutySchedule) => {
        setEditingDutyMemberId(member.id);
        setMemberDutyStart(member.effective_start);
        setMemberDutyEnd(member.effective_end);
        setMemberDutyHours(String(member.effective_hours));
    };

    const handleSaveMemberDuty = (memberId: number) => {
        router.patch(
            `/leave/members/${memberId}/duty`,
            {
                duty_start_time: memberDutyStart,
                duty_end_time: memberDutyEnd,
                duty_hours:
                    Number(memberDutyHours) || computeHoursBetween(memberDutyStart, memberDutyEnd),
            },
            {
                preserveScroll: true,
                onSuccess: () => setEditingDutyMemberId(null),
            },
        );
    };

    const handleResetMemberDuty = (memberId: number) => {
        router.patch(
            `/leave/members/${memberId}/duty`,
            { use_default: true },
            {
                preserveScroll: true,
                onSuccess: () => setEditingDutyMemberId(null),
            },
        );
    };

    const handleCreateLeaveType = (e: FormEvent) => {
        e.preventDefault();
        newLeaveTypeForm.post('/leave/types', {
            preserveScroll: true,
            onSuccess: () => newLeaveTypeForm.reset('name', 'code'),
        });
    };

    const startEditLeaveType = (lt: LeaveTypeRecord) => {
        setEditingTypeId(lt.id);
        setEditTypeName(lt.name);
        setEditTypeCode(lt.code);
        setEditTypeDays(String(lt.annual_days));
        setEditTypePaid(lt.is_paid);
    };

    const handleSaveLeaveType = (leaveTypeId: number) => {
        router.patch(
            `/leave/types/${leaveTypeId}`,
            {
                name: editTypeName,
                code: editTypeCode,
                annual_days: Number(editTypeDays),
                is_paid: editTypePaid,
                is_active: true,
            },
            {
                preserveScroll: true,
                onSuccess: () => setEditingTypeId(null),
            },
        );
    };

    const handleDeleteLeaveType = (leaveTypeId: number) => {
        router.delete(`/leave/types/${leaveTypeId}`, { preserveScroll: true });
    };

    const handleCreateHoliday = (e: FormEvent) => {
        e.preventDefault();
        if (!newHolidayForm.data.date) return;
        newHolidayForm.post('/leave/holidays', {
            preserveScroll: true,
            onSuccess: () => newHolidayForm.reset(),
        });
    };

    const startEditHoliday = (holiday: HolidayRecord) => {
        setEditingHolidayId(holiday.id);
        setEditHolidayName(holiday.name);
        setEditHolidayDate(holiday.date.slice(0, 10));
    };

    const handleSaveHoliday = (holidayId: number) => {
        router.patch(
            `/leave/holidays/${holidayId}`,
            {
                name: editHolidayName,
                date: editHolidayDate,
            },
            {
                preserveScroll: true,
                onSuccess: () => setEditingHolidayId(null),
            },
        );
    };

    const handleDeleteHoliday = (holidayId: number) => {
        router.delete(`/leave/holidays/${holidayId}`, { preserveScroll: true });
    };

    const handleImportBdHolidays = () => {
        router.post('/leave/holidays/preset-bd', {}, { preserveScroll: true });
    };

    const weekendSummary =
        (orgSchedule.weekend_days ?? []).length > 0
            ? WEEKDAYS.filter((w) => orgSchedule.weekend_days.includes(w.key))
                  .map((w) => w.short)
                  .join(', ')
            : 'None (7-day)';

    const tabs: { key: TabKey; label: string }[] = [
        { key: 'balances', label: 'Balances' },
        { key: 'apply', label: '+ Apply' },
        {
            key: 'approvals',
            label: `Approvals (${pendingApprovals.length})`,
        },
        {
            key: 'calendar',
            label: canManagePolicies ? 'Calendar & Policy' : 'Calendar',
        },
    ];

    return (
        <CorpoLayout activeNav="leave">
            <Head title="Leave & Duty Hub" />

            {/* Header Row + Duty/Weekend Strip + Tab Pills */}
            <section className="mb-6 flex flex-col justify-between gap-4 xl:flex-row xl:items-center">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight text-[#141416] sm:text-[34px] sm:leading-[1.12]">
                        Leave & Duty Hub
                    </h1>
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-[#4D515E]">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/75 px-3 py-1 font-semibold text-[#141416] shadow-2xs">
                            <Clock className="h-3.5 w-3.5 text-[#2563EB]" />
                            My Duty: {myDuty.start_time} – {myDuty.end_time} ({myDuty.hours}h/day)
                            {myDuty.is_custom && (
                                <span className="rounded-full bg-[#F0E14A] px-1.5 py-0.5 text-[10px] font-bold text-[#141416]">
                                    Custom
                                </span>
                            )}
                        </span>
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/75 px-3 py-1 font-semibold text-[#141416] shadow-2xs">
                            <Calendar className="h-3.5 w-3.5 text-[#4E92A6]" />
                            Weekends: {weekendSummary}
                        </span>
                        {orgSchedule.sandwich_leave_enabled && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#F0E14A] px-3 py-1 font-bold text-[#141416] shadow-2xs">
                                Sandwich Rule: ON
                            </span>
                        )}
                    </div>
                </div>

                {/* Pill Tab Bar */}
                <div className="flex max-w-full items-center gap-1.5 overflow-x-auto no-scrollbar rounded-full bg-white/55 p-1.5 shadow-xs backdrop-blur-md">
                    {tabs.map((tab) => {
                        const active = activeTab === tab.key;
                        return (
                            <button
                                key={tab.key}
                                type="button"
                                onClick={() => setActiveTab(tab.key)}
                                className={`whitespace-nowrap rounded-full px-4 py-2 text-xs font-semibold transition ${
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

            {/* TAB 1: BALANCES & MY HISTORY */}
            {activeTab === 'balances' && (
                <div className="space-y-6">
                    {balances.length === 0 ? (
                        <div className="rounded-[28px] border border-white/75 bg-white/60 p-8 text-center backdrop-blur-xl">
                            <p className="text-sm font-semibold text-[#141416]">
                                No active leave types configured yet.
                            </p>
                            {canManagePolicies && (
                                <button
                                    type="button"
                                    onClick={() => setActiveTab('calendar')}
                                    className="mt-3 rounded-full bg-[#141416] px-4 py-2 text-xs font-semibold text-white"
                                >
                                    Configure Leave Types
                                </button>
                            )}
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                            {balances.map((item) => (
                                <div
                                    key={item.id}
                                    className="rounded-[26px] border border-white/80 bg-white/70 p-5 shadow-[0_8px_28px_rgba(20,20,22,0.04)] backdrop-blur-xl"
                                >
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-2">
                                            <span
                                                className="h-2.5 w-2.5 rounded-full"
                                                style={{ backgroundColor: item.color }}
                                            />
                                            <h2 className="text-sm font-bold text-[#141416]">
                                                {item.name}
                                            </h2>
                                        </div>
                                        <div className="flex items-center gap-1.5">
                                            <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] font-bold text-[#4D515E]">
                                                {item.code}
                                            </span>
                                            <span
                                                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                                    item.is_paid
                                                        ? 'bg-emerald-100 text-emerald-800'
                                                        : 'bg-amber-100 text-amber-800'
                                                }`}
                                            >
                                                {item.is_paid ? 'Paid' : 'Unpaid'}
                                            </span>
                                        </div>
                                    </div>

                                    <div className="mt-5 grid grid-cols-4 gap-2 text-center">
                                        <div>
                                            <p className="text-[11px] text-[#646875]">Allocated</p>
                                            <p className="mt-0.5 text-lg font-bold text-[#141416]">
                                                {item.allocated}
                                            </p>
                                        </div>
                                        <div>
                                            <p className="text-[11px] text-[#646875]">Used</p>
                                            <p className="mt-0.5 text-lg font-bold text-[#2563EB]">
                                                {item.used}
                                            </p>
                                        </div>
                                        <div>
                                            <p className="text-[11px] text-[#646875]">Pending</p>
                                            <p className="mt-0.5 text-lg font-bold text-amber-600">
                                                {item.pending}
                                            </p>
                                        </div>
                                        <div>
                                            <p className="text-[11px] text-[#646875]">Remaining</p>
                                            <p className="mt-0.5 text-lg font-bold text-emerald-600">
                                                {item.remaining}
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}

                    {/* My Leave History */}
                    <section className="rounded-[28px] border border-white/75 bg-white/60 p-6 shadow-[0_8px_32px_rgba(20,20,22,0.04)] backdrop-blur-xl">
                        <div className="mb-4 flex items-center justify-between">
                            <div>
                                <h2 className="text-base font-bold text-[#141416]">
                                    My Leave Requests
                                </h2>
                                <p className="text-xs text-[#646875]">
                                    Track approval status, view attachments, or cancel pending
                                    requests.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setActiveTab('apply')}
                                className="inline-flex items-center gap-1.5 rounded-full bg-[#141416] px-4 py-2 text-xs font-semibold text-white transition hover:bg-black/85"
                            >
                                <Plus className="h-3.5 w-3.5" />
                                Apply Leave
                            </button>
                        </div>

                        {myRequests.length === 0 ? (
                            <p className="rounded-2xl bg-white/60 p-6 text-center text-xs text-[#646875]">
                                You haven't submitted any leave requests yet.
                            </p>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full min-w-[720px] border-collapse text-left text-xs">
                                    <thead>
                                        <tr className="border-b border-neutral-200/70 text-[11px] font-semibold text-[#646875] uppercase">
                                            <th className="pb-3">Leave Type</th>
                                            <th className="pb-3">Dates</th>
                                            <th className="pb-3">Days</th>
                                            <th className="pb-3">Attachment</th>
                                            <th className="pb-3">Reason & Note</th>
                                            <th className="pb-3">Status</th>
                                            <th className="pb-3 text-right">Action</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-neutral-200/50">
                                        {myRequests.map((req) => (
                                            <tr key={req.id}>
                                                <td className="py-3 pr-3 font-semibold text-[#141416]">
                                                    {req.leave_type?.name ?? 'Leave'}
                                                </td>
                                                <td className="py-3 pr-3 text-[#4D515E]">
                                                    {formatDateWord(req.start_date)} –{' '}
                                                    {formatDateWord(req.end_date)}
                                                </td>
                                                <td className="py-3 pr-3 font-bold text-[#141416]">
                                                    {req.days_count}d
                                                </td>
                                                <td className="py-3 pr-3">
                                                    {req.attachment_url ? (
                                                        <a
                                                            href={req.attachment_url}
                                                            target="_blank"
                                                            rel="noreferrer"
                                                            className="inline-flex max-w-[160px] items-center gap-1 truncate rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-[#2563EB] shadow-2xs hover:bg-blue-50"
                                                        >
                                                            <Paperclip className="h-3 w-3 shrink-0" />
                                                            <span className="truncate">
                                                                {req.attachment_name ?? 'File'}
                                                            </span>
                                                        </a>
                                                    ) : (
                                                        <span className="text-[#646875]">—</span>
                                                    )}
                                                </td>
                                                <td className="py-3 pr-3 text-[#4D515E]">
                                                    <p>{req.reason || '—'}</p>
                                                    {req.reviewer_note && (
                                                        <p className="mt-0.5 text-[11px] text-[#2563EB]">
                                                            Reviewer: {req.reviewer_note}
                                                        </p>
                                                    )}
                                                </td>
                                                <td className="py-3 pr-3">
                                                    <span
                                                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${statusPillClasses(req.status)}`}
                                                    >
                                                        {req.status}
                                                    </span>
                                                </td>
                                                <td className="py-3 text-right">
                                                    {req.status === 'pending' && (
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                handleCancelRequest(req.id)
                                                            }
                                                            className="rounded-full bg-red-50 px-3 py-1 text-[11px] font-semibold text-red-600 hover:bg-red-100"
                                                        >
                                                            Cancel
                                                        </button>
                                                    )}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </section>
                </div>
            )}

            {/* TAB 2: APPLY TIME OFF */}
            {activeTab === 'apply' && (
                <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
                    <section className="rounded-[28px] bg-[#2563EB] p-6 text-white shadow-[0_12px_32px_rgba(37,99,235,0.22)] xl:col-span-7">
                        <span className="rounded-full bg-white/20 px-3 py-1 text-[11px] font-semibold">
                            Time Off Request
                        </span>
                        <h2 className="mt-2 text-xl font-bold">Apply for Leave</h2>
                        <p className="mt-1 text-xs text-blue-100">
                            {orgSchedule.sandwich_leave_enabled
                                ? `Sandwich Leave Rule is ON — weekends (${weekendSummary}) or holidays between leave days are counted automatically.`
                                : `Configured weekends (${weekendSummary}) and company holidays are skipped automatically.`}
                        </p>

                        <form onSubmit={handleSubmitLeave} className="mt-5 space-y-4">
                            <div>
                                <label className="mb-1 block text-xs font-medium text-blue-100">
                                    Leave Type *
                                </label>
                                <select
                                    required
                                    value={applyForm.data.leave_type_id}
                                    onChange={(e) =>
                                        applyForm.setData('leave_type_id', e.target.value)
                                    }
                                    className="w-full rounded-xl bg-white px-3.5 py-2.5 text-xs font-semibold text-[#141416] focus:outline-none"
                                >
                                    <option value="">Select leave type</option>
                                    {balances.map((b) => (
                                        <option key={b.id} value={b.id}>
                                            {b.name} ({b.remaining} day(s) remaining)
                                        </option>
                                    ))}
                                </select>
                                {applyForm.errors.leave_type_id && (
                                    <p className="mt-1 text-[11px] text-amber-200">
                                        {applyForm.errors.leave_type_id}
                                    </p>
                                )}
                            </div>

                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                <div>
                                    <label className="mb-1 block text-xs font-medium text-blue-100">
                                        Start Date *
                                    </label>
                                    <WordDatePicker
                                        value={applyForm.data.start_date}
                                        onChange={(iso) => {
                                            applyForm.setData('start_date', iso);
                                            if (
                                                applyForm.data.end_date &&
                                                applyForm.data.end_date < iso
                                            ) {
                                                applyForm.setData('end_date', iso);
                                            }
                                            setClientValidationError(null);
                                        }}
                                        placeholder="DD/Month/YYYY"
                                    />
                                    {applyForm.errors.start_date && (
                                        <p className="mt-1 text-[11px] text-amber-200">
                                            {applyForm.errors.start_date}
                                        </p>
                                    )}
                                </div>

                                <div>
                                    <label className="mb-1 block text-xs font-medium text-blue-100">
                                        End Date *
                                    </label>
                                    <WordDatePicker
                                        value={applyForm.data.end_date}
                                        minDate={applyForm.data.start_date || undefined}
                                        onChange={(iso) => {
                                            applyForm.setData('end_date', iso);
                                            setClientValidationError(null);
                                        }}
                                        placeholder="DD/Month/YYYY"
                                    />
                                    {applyForm.errors.end_date && (
                                        <p className="mt-1 text-[11px] text-amber-200">
                                            {applyForm.errors.end_date}
                                        </p>
                                    )}
                                </div>
                            </div>

                            {workingDaysPreview !== null && (
                                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white/15 px-4 py-3 text-xs">
                                    <div>
                                        <span className="font-semibold text-blue-100">
                                            Leave days calculated:{' '}
                                        </span>
                                        <span className="rounded-full bg-[#F0E14A] px-2.5 py-0.5 font-bold text-[#141416]">
                                            {workingDaysPreview}{' '}
                                            {workingDaysPreview === 1 ? 'day' : 'days'}
                                        </span>
                                    </div>
                                    {orgSchedule.sandwich_leave_enabled && (
                                        <span className="text-[11px] font-medium text-amber-200">
                                            Sandwich rule active
                                        </span>
                                    )}
                                </div>
                            )}

                            {/* Mandatory Attachment Upload */}
                            <div>
                                <label className="mb-1 block text-xs font-medium text-blue-100">
                                    Attachment * (Mandatory — PDF, JPG, PNG, DOC/DOCX, max 5MB)
                                </label>
                                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white px-3.5 py-2.5 text-xs text-[#141416]">
                                    <label className="flex cursor-pointer items-center gap-2 font-semibold text-[#2563EB] hover:underline">
                                        <Paperclip className="h-4 w-4" />
                                        <span>
                                            {applyForm.data.attachment
                                                ? applyForm.data.attachment.name
                                                : 'Choose supporting file...'}
                                        </span>
                                        <input
                                            ref={attachmentInputRef}
                                            type="file"
                                            accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx"
                                            onChange={(e) => {
                                                const file = e.target.files?.[0] ?? null;
                                                applyForm.setData('attachment', file);
                                                setClientValidationError(null);
                                            }}
                                            className="hidden"
                                        />
                                    </label>
                                    {applyForm.data.attachment && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                applyForm.setData('attachment', null);
                                                if (attachmentInputRef.current) {
                                                    attachmentInputRef.current.value = '';
                                                }
                                            }}
                                            className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-[11px] font-semibold text-neutral-600 hover:bg-neutral-200"
                                        >
                                            Remove
                                        </button>
                                    )}
                                </div>
                                {applyForm.errors.attachment && (
                                    <p className="mt-1 text-[11px] text-amber-200">
                                        {applyForm.errors.attachment}
                                    </p>
                                )}
                            </div>

                            <div>
                                <label className="mb-1 block text-xs font-medium text-blue-100">
                                    Reason (Optional)
                                </label>
                                <textarea
                                    rows={3}
                                    value={applyForm.data.reason}
                                    onChange={(e) => applyForm.setData('reason', e.target.value)}
                                    placeholder="Family visit, medical checkup, etc."
                                    className="w-full rounded-xl bg-white px-3.5 py-2.5 text-xs font-medium text-[#141416] placeholder:text-neutral-400 focus:outline-none"
                                />
                            </div>

                            {clientValidationError && (
                                <p className="rounded-xl bg-amber-300/20 px-3.5 py-2 text-xs font-semibold text-amber-200">
                                    {clientValidationError}
                                </p>
                            )}

                            <button
                                type="submit"
                                disabled={applyForm.processing}
                                className="inline-flex items-center gap-2 rounded-full bg-[#141416] px-6 py-2.5 text-xs font-semibold text-white transition hover:bg-black/85 disabled:opacity-60"
                            >
                                <Check className="h-4 w-4" />
                                {applyForm.processing ? 'Submitting...' : 'Submit Leave Request'}
                            </button>
                        </form>
                    </section>

                    <section className="rounded-[28px] border border-white/75 bg-white/60 p-6 backdrop-blur-xl xl:col-span-5">
                        <h3 className="text-sm font-bold text-[#141416]">
                            Your Remaining Balances
                        </h3>
                        <div className="mt-4 space-y-2.5">
                            {balances.map((b) => (
                                <div
                                    key={b.id}
                                    className="flex items-center justify-between rounded-2xl bg-white/80 px-4 py-3"
                                >
                                    <div className="flex items-center gap-2.5">
                                        <span
                                            className="h-2.5 w-2.5 rounded-full"
                                            style={{ backgroundColor: b.color }}
                                        />
                                        <div>
                                            <p className="text-xs font-bold text-[#141416]">
                                                {b.name}
                                            </p>
                                            <p className="text-[11px] text-[#646875]">
                                                {b.used} used • {b.pending} pending
                                            </p>
                                        </div>
                                    </div>
                                    <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
                                        {b.remaining} left
                                    </span>
                                </div>
                            ))}
                        </div>
                    </section>
                </div>
            )}

            {/* TAB 3: APPROVALS INBOX */}
            {activeTab === 'approvals' && (
                <section className="rounded-[28px] border border-white/75 bg-white/60 p-6 shadow-[0_8px_32px_rgba(20,20,22,0.04)] backdrop-blur-xl">
                    <div className="mb-4 flex items-center justify-between">
                        <div>
                            <h2 className="text-base font-bold text-[#141416]">Approvals Inbox</h2>
                            <p className="text-xs text-[#646875]">
                                {canApprove
                                    ? 'Review pending time-off requests and attached documents from your team.'
                                    : 'Pending approvals appear here for managers, HR Admins, and Executives.'}
                            </p>
                        </div>
                        <span className="rounded-full bg-[#2563EB] px-3 py-1 text-xs font-semibold text-white">
                            {pendingApprovals.length} Pending
                        </span>
                    </div>

                    {pendingApprovals.length === 0 ? (
                        <div className="rounded-2xl bg-white/70 p-10 text-center text-xs text-[#646875]">
                            All caught up — no pending leave requests waiting for your review.
                        </div>
                    ) : (
                        <div className="space-y-3.5">
                            {pendingApprovals.map((req) => (
                                <div
                                    key={req.id}
                                    className="flex flex-col justify-between gap-4 rounded-2xl border border-white/80 bg-white/80 p-4 lg:flex-row lg:items-center"
                                >
                                    <div className="space-y-1.5">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="text-sm font-bold text-[#141416]">
                                                {req.member?.user?.name ?? 'Team Member'}
                                            </span>
                                            {req.member?.department && (
                                                <span className="rounded-full bg-[#2563EB]/10 px-2.5 py-0.5 text-[10px] font-semibold text-[#2563EB]">
                                                    {req.member.department.name}
                                                </span>
                                            )}
                                            <span className="rounded-full bg-[#F0E14A] px-2.5 py-0.5 text-[10px] font-bold text-[#141416]">
                                                {req.leave_type?.name ?? 'Leave'} • {req.days_count}d
                                            </span>
                                        </div>
                                        <p className="text-xs font-medium text-[#4D515E]">
                                            {formatDateWord(req.start_date)} →{' '}
                                            {formatDateWord(req.end_date)}
                                        </p>
                                        <div className="flex flex-wrap items-center gap-2">
                                            {req.attachment_url && (
                                                <a
                                                    href={req.attachment_url}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-[#2563EB] hover:bg-blue-100"
                                                >
                                                    <Paperclip className="h-3 w-3" />
                                                    View Attachment (
                                                    {req.attachment_name ?? 'Document'})
                                                </a>
                                            )}
                                            {req.reason && (
                                                <span className="text-xs text-[#646875]">
                                                    Reason: {req.reason}
                                                </span>
                                            )}
                                        </div>
                                    </div>

                                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                                        <input
                                            type="text"
                                            value={decisionNotes[req.id] ?? ''}
                                            onChange={(e) =>
                                                setDecisionNotes((prev) => ({
                                                    ...prev,
                                                    [req.id]: e.target.value,
                                                }))
                                            }
                                            placeholder="Optional note..."
                                            className="rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs text-[#141416] focus:outline-none"
                                        />
                                        <div className="flex items-center gap-2">
                                            <button
                                                type="button"
                                                onClick={() => handleDecision(req.id, 'approved')}
                                                className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                                            >
                                                <Check className="h-3.5 w-3.5" />
                                                Approve
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleDecision(req.id, 'rejected')}
                                                className="inline-flex items-center gap-1 rounded-full bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700"
                                            >
                                                <X className="h-3.5 w-3.5" />
                                                Reject
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </section>
            )}

            {/* TAB 4: CALENDAR, WHO'S AWAY & CUSTOM POLICIES */}
            {activeTab === 'calendar' && (
                <div className="space-y-6">
                    {/* Row 1: Who's Away + Company Holidays */}
                    <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
                        {/* Who's Away */}
                        <section className="rounded-[28px] border border-white/75 bg-white/60 p-6 backdrop-blur-xl xl:col-span-5">
                            <div className="mb-4 flex items-center justify-between">
                                <h2 className="text-base font-bold text-[#141416]">
                                    Who's Away (Next 45 Days)
                                </h2>
                                <Users className="h-4 w-4 text-[#2563EB]" />
                            </div>
                            {whosAway.length === 0 ? (
                                <p className="rounded-2xl bg-white/70 p-6 text-center text-xs text-[#646875]">
                                    Everyone is scheduled to be in — no approved leaves upcoming.
                                </p>
                            ) : (
                                <div className="space-y-2.5">
                                    {whosAway.map((away) => (
                                        <div
                                            key={away.id}
                                            className="flex items-center justify-between rounded-2xl bg-white/80 px-4 py-3 text-xs"
                                        >
                                            <div>
                                                <p className="font-bold text-[#141416]">
                                                    {away.member?.user?.name ?? 'Member'}
                                                </p>
                                                <p className="text-[11px] text-[#646875]">
                                                    {formatDateWord(away.start_date)} –{' '}
                                                    {formatDateWord(away.end_date)}
                                                </p>
                                            </div>
                                            <span className="rounded-full bg-[#2563EB]/10 px-2.5 py-1 text-[11px] font-semibold text-[#2563EB]">
                                                {away.leave_type?.code ?? 'OFF'} •{' '}
                                                {away.days_count}d
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </section>

                        {/* Custom Holidays */}
                        <section className="rounded-[28px] border border-white/75 bg-white/60 p-6 backdrop-blur-xl xl:col-span-7">
                            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                                <div>
                                    <h2 className="text-base font-bold text-[#141416]">
                                        Company Holidays
                                    </h2>
                                    <p className="text-xs text-[#646875]">
                                        Fully custom — add only the holidays your office observes.
                                    </p>
                                </div>
                                {canManagePolicies && (
                                    <button
                                        type="button"
                                        onClick={handleImportBdHolidays}
                                        className="rounded-full border border-[#141416]/15 bg-white px-3.5 py-1.5 text-[11px] font-semibold text-[#141416] hover:bg-[#141416] hover:text-white"
                                    >
                                        + Import BD Govt Holidays (Optional)
                                    </button>
                                )}
                            </div>

                            {canManagePolicies && (
                                <form
                                    onSubmit={handleCreateHoliday}
                                    className="mb-4 grid grid-cols-1 gap-2 rounded-2xl bg-white/75 p-3 sm:grid-cols-12"
                                >
                                    <input
                                        type="text"
                                        required
                                        value={newHolidayForm.data.name}
                                        onChange={(e) =>
                                            newHolidayForm.setData('name', e.target.value)
                                        }
                                        placeholder="Holiday name (e.g. Eid-ul-Fitr, Company Day)"
                                        className="rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs text-[#141416] focus:outline-none sm:col-span-6"
                                    />
                                    <div className="sm:col-span-4">
                                        <WordDatePicker
                                            compact
                                            value={newHolidayForm.data.date}
                                            onChange={(iso) =>
                                                newHolidayForm.setData('date', iso)
                                            }
                                            placeholder="DD/Month/YYYY"
                                        />
                                    </div>
                                    <button
                                        type="submit"
                                        disabled={newHolidayForm.processing}
                                        className="rounded-xl bg-[#141416] px-4 py-2 text-xs font-semibold text-white hover:bg-black/85 sm:col-span-2"
                                    >
                                        Add
                                    </button>
                                </form>
                            )}

                            {holidays.length === 0 ? (
                                <p className="rounded-2xl bg-white/70 p-6 text-center text-xs text-[#646875]">
                                    No holidays configured yet. Add your office's custom
                                    holidays above or import the BD Govt preset.
                                </p>
                            ) : (
                                <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                                    {holidays.map((h) => (
                                        <div
                                            key={h.id}
                                            className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white/80 px-4 py-2.5 text-xs"
                                        >
                                            {editingHolidayId === h.id ? (
                                                <div className="flex flex-1 flex-wrap items-center gap-2">
                                                    <input
                                                        type="text"
                                                        value={editHolidayName}
                                                        onChange={(e) =>
                                                            setEditHolidayName(e.target.value)
                                                        }
                                                        className="flex-1 rounded-lg border border-neutral-300 bg-white px-2.5 py-1 text-xs"
                                                    />
                                                    <div className="w-48">
                                                        <WordDatePicker
                                                            compact
                                                            value={editHolidayDate}
                                                            onChange={(iso) =>
                                                                setEditHolidayDate(iso)
                                                            }
                                                        />
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleSaveHoliday(h.id)}
                                                        className="rounded-full bg-[#141416] px-3 py-1 text-[11px] font-semibold text-white"
                                                    >
                                                        Save
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setEditingHolidayId(null)}
                                                        className="rounded-full bg-neutral-200 px-2.5 py-1 text-[11px]"
                                                    >
                                                        Cancel
                                                    </button>
                                                </div>
                                            ) : (
                                                <>
                                                    <div>
                                                        <p className="font-bold text-[#141416]">
                                                            {h.name}
                                                        </p>
                                                        <p className="text-[11px] text-[#646875]">
                                                            {formatDateWord(h.date)}
                                                        </p>
                                                    </div>
                                                    {canManagePolicies && (
                                                        <div className="flex items-center gap-1.5">
                                                            <button
                                                                type="button"
                                                                onClick={() => startEditHoliday(h)}
                                                                className="rounded-full bg-neutral-100 p-1.5 text-[#4D515E] hover:bg-neutral-200"
                                                                title="Edit Holiday"
                                                            >
                                                                <Pencil className="h-3.5 w-3.5" />
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    handleDeleteHoliday(h.id)
                                                                }
                                                                className="rounded-full bg-red-50 p-1.5 text-red-600 hover:bg-red-100"
                                                                title="Delete Holiday"
                                                            >
                                                                <Trash2 className="h-3.5 w-3.5" />
                                                            </button>
                                                        </div>
                                                    )}
                                                </>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </section>
                    </div>

                    {/* Admin-Only Policy Customization Cards */}
                    {canManagePolicies && (
                        <>
                            {/* Row 2: Custom Weekends, Sandwich Rule & Default Duty Hours + Custom Leave Types */}
                            <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
                                {/* Custom Weekends, Sandwich Rule & Default Duty Time */}
                                <section className="rounded-[28px] bg-[#4E92A6] p-6 text-white shadow-[0_12px_32px_rgba(78,146,166,0.22)] xl:col-span-5">
                                    <span className="rounded-full bg-white/20 px-3 py-1 text-[11px] font-semibold">
                                        Workspace Rules
                                    </span>
                                    <h2 className="mt-2 text-lg font-bold">
                                        Weekends, Sandwich Rule & Duty
                                    </h2>

                                    <form
                                        onSubmit={handleSaveOrgSchedule}
                                        className="mt-4 space-y-4"
                                    >
                                        <div>
                                            <p className="mb-2 text-xs font-semibold text-teal-50">
                                                Select Weekend Days (Toggle any days, or none)
                                            </p>
                                            <div className="flex flex-wrap gap-1.5">
                                                {WEEKDAYS.map((day) => {
                                                    const selected = weekendDays.includes(day.key);
                                                    return (
                                                        <button
                                                            key={day.key}
                                                            type="button"
                                                            onClick={() =>
                                                                toggleWeekendDay(day.key)
                                                            }
                                                            className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                                                                selected
                                                                    ? 'bg-[#F0E14A] text-[#141416]'
                                                                    : 'bg-white/20 text-white hover:bg-white/30'
                                                            }`}
                                                        >
                                                            {day.short}
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        </div>

                                        {/* Sandwich Leave Rule Toggle */}
                                        <div className="flex items-center justify-between gap-3 rounded-2xl bg-white/15 p-3.5">
                                            <div>
                                                <p className="text-xs font-bold text-white">
                                                    Sandwich Leave Rule
                                                </p>
                                                <p className="mt-0.5 text-[11px] leading-snug text-teal-50/90">
                                                    Count intervening weekends/holidays between
                                                    leave days (e.g., Thu–Sat with Fri off = 3
                                                    days).
                                                </p>
                                            </div>
                                            <button
                                                type="button"
                                                role="switch"
                                                aria-checked={sandwichEnabled}
                                                onClick={() =>
                                                    setSandwichEnabled((prev) => !prev)
                                                }
                                                className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full p-1 transition ${
                                                    sandwichEnabled
                                                        ? 'bg-[#F0E14A]'
                                                        : 'bg-[#141416]/45'
                                                }`}
                                            >
                                                <span
                                                    className={`h-5 w-5 rounded-full transition-transform ${
                                                        sandwichEnabled
                                                            ? 'translate-x-5 bg-[#141416]'
                                                            : 'translate-x-0 bg-white'
                                                    }`}
                                                />
                                            </button>
                                        </div>

                                        <div className="grid grid-cols-3 gap-2.5">
                                            <div>
                                                <label className="mb-1 block text-[11px] font-medium text-teal-50">
                                                    Duty Start
                                                </label>
                                                <input
                                                    type="time"
                                                    required
                                                    value={defaultStart}
                                                    onChange={(e) => {
                                                        setDefaultStart(e.target.value);
                                                        setDefaultHours(
                                                            String(
                                                                computeHoursBetween(
                                                                    e.target.value,
                                                                    defaultEnd,
                                                                ),
                                                            ),
                                                        );
                                                    }}
                                                    className="w-full rounded-xl bg-white px-2.5 py-2 text-xs font-semibold text-[#141416]"
                                                />
                                            </div>
                                            <div>
                                                <label className="mb-1 block text-[11px] font-medium text-teal-50">
                                                    Duty End
                                                </label>
                                                <input
                                                    type="time"
                                                    required
                                                    value={defaultEnd}
                                                    onChange={(e) => {
                                                        setDefaultEnd(e.target.value);
                                                        setDefaultHours(
                                                            String(
                                                                computeHoursBetween(
                                                                    defaultStart,
                                                                    e.target.value,
                                                                ),
                                                            ),
                                                        );
                                                    }}
                                                    className="w-full rounded-xl bg-white px-2.5 py-2 text-xs font-semibold text-[#141416]"
                                                />
                                            </div>
                                            <div>
                                                <label className="mb-1 block text-[11px] font-medium text-teal-50">
                                                    Duty Hours
                                                </label>
                                                <input
                                                    type="number"
                                                    step="0.5"
                                                    min="0.5"
                                                    max="24"
                                                    required
                                                    value={defaultHours}
                                                    onChange={(e) =>
                                                        setDefaultHours(e.target.value)
                                                    }
                                                    className="w-full rounded-xl bg-white px-2.5 py-2 text-xs font-semibold text-[#141416]"
                                                />
                                            </div>
                                        </div>

                                        <button
                                            type="submit"
                                            disabled={savingSchedule}
                                            className="rounded-full bg-[#141416] px-5 py-2.5 text-xs font-semibold text-white hover:bg-black/85 disabled:opacity-60"
                                        >
                                            {savingSchedule
                                                ? 'Saving Rules...'
                                                : 'Save Leave & Duty Rules'}
                                        </button>
                                    </form>
                                </section>

                                {/* Custom Leave Types & Annual Quotas */}
                                <section className="rounded-[28px] border border-white/75 bg-white/60 p-6 backdrop-blur-xl xl:col-span-7">
                                    <div className="mb-4 flex items-center justify-between">
                                        <div>
                                            <h2 className="text-base font-bold text-[#141416]">
                                                Custom Leave Types & Annual Days
                                            </h2>
                                            <p className="text-xs text-[#646875]">
                                                Add, edit, or remove leave categories and quotas for
                                                your company.
                                            </p>
                                        </div>
                                        <Briefcase className="h-4 w-4 text-[#2563EB]" />
                                    </div>

                                    {/* Add New Leave Type */}
                                    <form
                                        onSubmit={handleCreateLeaveType}
                                        className="mb-4 grid grid-cols-1 gap-2 rounded-2xl bg-white/80 p-3 sm:grid-cols-12"
                                    >
                                        <input
                                            type="text"
                                            required
                                            value={newLeaveTypeForm.data.name}
                                            onChange={(e) =>
                                                newLeaveTypeForm.setData('name', e.target.value)
                                            }
                                            placeholder="Name (e.g. Maternity, Comp Off)"
                                            className="rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs sm:col-span-4"
                                        />
                                        <input
                                            type="text"
                                            required
                                            maxLength={10}
                                            value={newLeaveTypeForm.data.code}
                                            onChange={(e) =>
                                                newLeaveTypeForm.setData(
                                                    'code',
                                                    e.target.value.toUpperCase(),
                                                )
                                            }
                                            placeholder="Code (ML)"
                                            className="rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs sm:col-span-2"
                                        />
                                        <input
                                            type="number"
                                            min={0}
                                            max={365}
                                            required
                                            value={newLeaveTypeForm.data.annual_days}
                                            onChange={(e) =>
                                                newLeaveTypeForm.setData(
                                                    'annual_days',
                                                    e.target.value,
                                                )
                                            }
                                            placeholder="Days"
                                            className="rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs sm:col-span-2"
                                        />
                                        <select
                                            value={newLeaveTypeForm.data.color}
                                            onChange={(e) =>
                                                newLeaveTypeForm.setData('color', e.target.value)
                                            }
                                            className="rounded-xl border border-neutral-200 bg-white px-2 py-2 text-xs sm:col-span-2"
                                        >
                                            {LEAVE_COLORS.map((hex) => (
                                                <option key={hex} value={hex}>
                                                    {hex}
                                                </option>
                                            ))}
                                        </select>
                                        <button
                                            type="submit"
                                            disabled={newLeaveTypeForm.processing}
                                            className="rounded-xl bg-[#141416] px-3 py-2 text-xs font-semibold text-white hover:bg-black/85 sm:col-span-2"
                                        >
                                            + Add
                                        </button>
                                    </form>

                                    {/* Existing Leave Types List */}
                                    <div className="space-y-2">
                                        {leaveTypes.map((lt) => (
                                            <div
                                                key={lt.id}
                                                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white/80 px-4 py-2.5 text-xs"
                                            >
                                                {editingTypeId === lt.id ? (
                                                    <div className="flex flex-1 flex-wrap items-center gap-2">
                                                        <input
                                                            type="text"
                                                            value={editTypeName}
                                                            onChange={(e) =>
                                                                setEditTypeName(e.target.value)
                                                            }
                                                            className="w-36 rounded-lg border border-neutral-300 bg-white px-2 py-1 text-xs"
                                                        />
                                                        <input
                                                            type="text"
                                                            value={editTypeCode}
                                                            onChange={(e) =>
                                                                setEditTypeCode(
                                                                    e.target.value.toUpperCase(),
                                                                )
                                                            }
                                                            className="w-16 rounded-lg border border-neutral-300 bg-white px-2 py-1 text-xs"
                                                        />
                                                        <input
                                                            type="number"
                                                            min={0}
                                                            max={365}
                                                            value={editTypeDays}
                                                            onChange={(e) =>
                                                                setEditTypeDays(e.target.value)
                                                            }
                                                            className="w-20 rounded-lg border border-neutral-300 bg-white px-2 py-1 text-xs"
                                                        />
                                                        <label className="flex items-center gap-1 text-[11px]">
                                                            <input
                                                                type="checkbox"
                                                                checked={editTypePaid}
                                                                onChange={(e) =>
                                                                    setEditTypePaid(
                                                                        e.target.checked,
                                                                    )
                                                                }
                                                            />
                                                            Paid
                                                        </label>
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                handleSaveLeaveType(lt.id)
                                                            }
                                                            className="rounded-full bg-[#141416] px-3 py-1 text-[11px] font-semibold text-white"
                                                        >
                                                            Save
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => setEditingTypeId(null)}
                                                            className="rounded-full bg-neutral-200 px-2.5 py-1 text-[11px]"
                                                        >
                                                            Cancel
                                                        </button>
                                                    </div>
                                                ) : (
                                                    <>
                                                        <div className="flex items-center gap-2.5">
                                                            <span
                                                                className="h-2.5 w-2.5 rounded-full"
                                                                style={{
                                                                    backgroundColor: lt.color,
                                                                }}
                                                            />
                                                            <span className="font-bold text-[#141416]">
                                                                {lt.name}
                                                            </span>
                                                            <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] font-bold text-[#4D515E]">
                                                                {lt.code}
                                                            </span>
                                                            <span className="rounded-full bg-[#2563EB]/10 px-2.5 py-0.5 text-[11px] font-bold text-[#2563EB]">
                                                                {lt.annual_days} days/yr
                                                            </span>
                                                            {!lt.is_active && (
                                                                <span className="rounded-full bg-neutral-200 px-2 py-0.5 text-[10px] text-neutral-600">
                                                                    Archived
                                                                </span>
                                                            )}
                                                        </div>
                                                        <div className="flex items-center gap-1.5">
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    startEditLeaveType(lt)
                                                                }
                                                                className="rounded-full bg-neutral-100 p-1.5 text-[#4D515E] hover:bg-neutral-200"
                                                                title="Edit Leave Type"
                                                            >
                                                                <Pencil className="h-3.5 w-3.5" />
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    handleDeleteLeaveType(lt.id)
                                                                }
                                                                className="rounded-full bg-red-50 p-1.5 text-red-600 hover:bg-red-100"
                                                                title="Delete / Archive Leave Type"
                                                            >
                                                                <Trash2 className="h-3.5 w-3.5" />
                                                            </button>
                                                        </div>
                                                    </>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                </section>
                            </div>

                            {/* Row 3: Per-Employee Duty Time Overrides */}
                            <section className="rounded-[28px] border border-white/75 bg-white/60 p-6 backdrop-blur-xl">
                                <div className="mb-4 flex items-center justify-between">
                                    <div>
                                        <h2 className="text-base font-bold text-[#141416]">
                                            Employee Duty Schedules
                                        </h2>
                                        <p className="text-xs text-[#646875]">
                                            Everyone follows the company default (
                                            {orgSchedule.default_duty_start} –{' '}
                                            {orgSchedule.default_duty_end},{' '}
                                            {orgSchedule.default_duty_hours}h) unless you set a
                                            custom shift below.
                                        </p>
                                    </div>
                                    <Shield className="h-4 w-4 text-[#2563EB]" />
                                </div>

                                <div className="overflow-x-auto">
                                    <table className="w-full min-w-[680px] border-collapse text-left text-xs">
                                        <thead>
                                            <tr className="border-b border-neutral-200/70 text-[11px] font-semibold text-[#646875] uppercase">
                                                <th className="pb-3">Employee</th>
                                                <th className="pb-3">Role / Dept</th>
                                                <th className="pb-3">Duty Time</th>
                                                <th className="pb-3">Daily Hours</th>
                                                <th className="pb-3 text-right">Action</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-neutral-200/50">
                                            {teamDutySchedules.map((member) => (
                                                <tr key={member.id}>
                                                    <td className="py-3 pr-3 font-bold text-[#141416]">
                                                        {member.name}
                                                    </td>
                                                    <td className="py-3 pr-3 text-[#4D515E]">
                                                        {member.job_title}
                                                        {member.department
                                                            ? ` • ${member.department}`
                                                            : ''}
                                                    </td>
                                                    <td className="py-3 pr-3">
                                                        {editingDutyMemberId === member.id ? (
                                                            <div className="flex items-center gap-1.5">
                                                                <input
                                                                    type="time"
                                                                    value={memberDutyStart}
                                                                    onChange={(e) => {
                                                                        setMemberDutyStart(
                                                                            e.target.value,
                                                                        );
                                                                        setMemberDutyHours(
                                                                            String(
                                                                                computeHoursBetween(
                                                                                    e.target.value,
                                                                                    memberDutyEnd,
                                                                                ),
                                                                            ),
                                                                        );
                                                                    }}
                                                                    className="rounded-lg border border-neutral-300 bg-white px-2 py-1 text-xs"
                                                                />
                                                                <span>–</span>
                                                                <input
                                                                    type="time"
                                                                    value={memberDutyEnd}
                                                                    onChange={(e) => {
                                                                        setMemberDutyEnd(
                                                                            e.target.value,
                                                                        );
                                                                        setMemberDutyHours(
                                                                            String(
                                                                                computeHoursBetween(
                                                                                    memberDutyStart,
                                                                                    e.target.value,
                                                                                ),
                                                                            ),
                                                                        );
                                                                    }}
                                                                    className="rounded-lg border border-neutral-300 bg-white px-2 py-1 text-xs"
                                                                />
                                                            </div>
                                                        ) : (
                                                            <span className="font-semibold text-[#141416]">
                                                                {member.effective_start} –{' '}
                                                                {member.effective_end}{' '}
                                                                {member.is_custom ? (
                                                                    <span className="ml-1 rounded-full bg-[#F0E14A] px-2 py-0.5 text-[10px] font-bold text-[#141416]">
                                                                        Custom
                                                                    </span>
                                                                ) : (
                                                                    <span className="ml-1 rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] text-[#646875]">
                                                                        Default
                                                                    </span>
                                                                )}
                                                            </span>
                                                        )}
                                                    </td>
                                                    <td className="py-3 pr-3 font-bold text-[#141416]">
                                                        {editingDutyMemberId === member.id ? (
                                                            <input
                                                                type="number"
                                                                step="0.5"
                                                                min="0.5"
                                                                max="24"
                                                                value={memberDutyHours}
                                                                onChange={(e) =>
                                                                    setMemberDutyHours(
                                                                        e.target.value,
                                                                    )
                                                                }
                                                                className="w-20 rounded-lg border border-neutral-300 bg-white px-2 py-1 text-xs"
                                                            />
                                                        ) : (
                                                            `${member.effective_hours}h`
                                                        )}
                                                    </td>
                                                    <td className="py-3 text-right">
                                                        {editingDutyMemberId === member.id ? (
                                                            <div className="inline-flex items-center gap-1.5">
                                                                <button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        handleSaveMemberDuty(
                                                                            member.id,
                                                                        )
                                                                    }
                                                                    className="rounded-full bg-[#141416] px-3 py-1 text-[11px] font-semibold text-white"
                                                                >
                                                                    Save
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        setEditingDutyMemberId(null)
                                                                    }
                                                                    className="rounded-full bg-neutral-200 px-2.5 py-1 text-[11px]"
                                                                >
                                                                    Cancel
                                                                </button>
                                                            </div>
                                                        ) : (
                                                            <div className="inline-flex items-center gap-1.5">
                                                                <button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        startEditMemberDuty(member)
                                                                    }
                                                                    className="rounded-full border border-neutral-200 bg-white px-3 py-1 text-[11px] font-semibold text-[#141416] hover:bg-[#141416] hover:text-white"
                                                                >
                                                                    Set Duty
                                                                </button>
                                                                {member.is_custom && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() =>
                                                                            handleResetMemberDuty(
                                                                                member.id,
                                                                            )
                                                                        }
                                                                        className="rounded-full bg-neutral-100 px-2.5 py-1 text-[11px] font-medium text-[#646875] hover:bg-neutral-200"
                                                                    >
                                                                        Reset
                                                                    </button>
                                                                )}
                                                            </div>
                                                        )}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </section>
                        </>
                    )}
                </div>
            )}
        </CorpoLayout>
    );
}