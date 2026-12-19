import CorpoLayout from '@/layouts/corpo-layout';
import { Head, router, useForm, usePage } from '@inertiajs/react';
import {
    AlertTriangle,
    Building2,
    Calendar,
    Check,
    ChevronLeft,
    ChevronRight,
    Compass,
    ExternalLink,
    Eye,
    FileText,
    LifeBuoy,
    MapPin,
    Paperclip,
    Plus,
    Printer,
    Receipt,
    ShieldAlert,
    Sparkles,
    Trash2,
    X,
} from 'lucide-react';
import { type FormEvent, useEffect, useRef, useState } from 'react';

type ServiceTab = 'checkins' | 'expenses' | 'letters' | 'tickets';

type LatestCheckinSummary = {
    id: number;
    reference_code: string;
    site_name: string;
    purpose: string | null;
    location_label: string | null;
    checked_in_at: string;
};

type CheckinRecord = {
    id: number;
    reference_code: string;
    site_name: string;
    purpose: string | null;
    latitude: number | null;
    longitude: number | null;
    accuracy_meters: number | null;
    location_label: string | null;
    photo_url: string | null;
    photo_name: string | null;
    checked_in_at: string;
    member?: {
        id: number;
        user?: { id: number; name: string } | null;
        department?: { id: number; name: string } | null;
    } | null;
};

type ExpenseItemRow = {
    category: string;
    description: string;
    amount: string;
};

type ExpenseRecord = {
    id: number;
    reference_code: string;
    title: string;
    claim_date: string;
    items: { category: string; description: string; amount: number }[];
    total_amount: number;
    receipt_url: string | null;
    receipt_name: string | null;
    status: 'pending' | 'approved' | 'rejected' | 'paid';
    reviewer_note: string | null;
    member?: {
        id: number;
        user?: { id: number; name: string } | null;
        department?: { id: number; name: string } | null;
    } | null;
    reviewer?: {
        id: number;
        user?: { id: number; name: string } | null;
    } | null;
};

type LetterRecord = {
    id: number;
    letter_type:
        | 'employment_certificate'
        | 'noc_visa'
        | 'salary_certificate'
        | 'experience_letter';
    language: 'en' | 'bn';
    purpose: string | null;
    reference_code: string;
    status: 'pending' | 'issued' | 'rejected';
    custom_body: string | null;
    issued_at: string | null;
    member?: {
        id: number;
        user?: { id: number; name: string } | null;
        department?: { id: number; name: string } | null;
    } | null;
    issuer?: {
        id: number;
        user?: { id: number; name: string } | null;
    } | null;
};

type TicketRecord = {
    id: number;
    reference_code: string;
    category: 'it_support' | 'office_admin' | 'hr_query' | 'speak_up';
    subject: string;
    description: string;
    priority: 'normal' | 'urgent';
    is_anonymous: boolean;
    status: 'open' | 'in_progress' | 'resolved';
    resolution_note: string | null;
    created_at: string;
    member?: {
        id: number;
        user?: { id: number; name: string } | null;
        department?: { id: number; name: string } | null;
    } | null;
};

type ServicesPageProps = {
    latestMyCheckin?: LatestCheckinSummary | null;
    checkins?: CheckinRecord[];
    myExpenses?: ExpenseRecord[];
    teamExpenses?: ExpenseRecord[];
    myLetters?: LetterRecord[];
    teamLetters?: LetterRecord[];
    myTickets?: TicketRecord[];
    teamTickets?: TicketRecord[];
    canReviewExpenses?: boolean;
    canIssueLetters?: boolean;
    canManageDesk?: boolean;
    orgInfo?: {
        name: string;
        slug: string;
        tagline?: string | null;
        logo_url?: string | null;
        address?: string | null;
        phone?: string | null;
        email?: string | null;
        website?: string | null;
        registration_number?: string | null;
        signatory_name?: string | null;
        signatory_title?: string | null;
    };
    memberInfo?: {
        name: string;
        job_title: string;
        department?: string | null;
        branch?: string | null;
        joined_at?: string | null;
    };
};

type CheckinFormData = {
    site_name: string;
    purpose: string;
    latitude: string;
    longitude: string;
    accuracy_meters: string;
    location_label: string;
    consent_given: boolean;
    photo: File | null;
};

type ExpenseFormData = {
    title: string;
    claim_date: string;
    items: ExpenseItemRow[];
    receipt: File | null;
};

type LetterFormData = {
    letter_type: 'employment_certificate' | 'noc_visa' | 'salary_certificate' | 'experience_letter';
    language: 'en' | 'bn';
    purpose: string;
};

type TicketFormData = {
    category: 'it_support' | 'office_admin' | 'hr_query' | 'speak_up';
    subject: string;
    description: string;
    priority: 'normal' | 'urgent';
    is_anonymous: boolean;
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

const LETTER_TYPE_LABELS: Record<
    LetterRecord['letter_type'],
    { en: string; bn: string }
> = {
    employment_certificate: {
        en: 'Employment Certificate',
        bn: 'কর্মসংস্থান প্রত্যয়নপত্র',
    },
    noc_visa: {
        en: 'NOC (Visa / Travel)',
        bn: 'অনাপত্তিপত্র (ভিসা / ভ্রমণ)',
    },
    salary_certificate: {
        en: 'Salary Certificate',
        bn: 'বেতন প্রত্যয়নপত্র',
    },
    experience_letter: {
        en: 'Experience Letter',
        bn: 'অভিজ্ঞতা সনদপত্র',
    },
};

const TICKET_CATEGORY_LABELS: Record<TicketRecord['category'], string> = {
    it_support: 'IT Support',
    office_admin: 'Office & Admin',
    hr_query: 'HR Query',
    speak_up: 'Speak Up (Confidential)',
};

function ticketStatusDisplay(status: TicketRecord['status']): {
    label: string;
    classes: string;
} {
    switch (status) {
        case 'in_progress':
            return {
                label: 'Status: In Progress',
                classes: 'bg-amber-100 text-amber-800',
            };
        case 'resolved':
            return {
                label: 'Status: Resolved',
                classes: 'bg-emerald-100 text-emerald-800',
            };
        default:
            return {
                label: 'Status: Open',
                classes: 'bg-blue-100 text-[#2563EB]',
            };
    }
}

function formatDateWord(iso?: string | null): string {
    if (!iso) return '—';
    const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
    if (!y || !m || !d) return iso;
    return `${String(d).padStart(2, '0')}/${MONTH_NAMES[m - 1] ?? ''}/${y}`;
}

function formatDateTimeWord(iso?: string | null): string {
    if (!iso) return '—';
    const dateObj = new Date(iso);
    if (Number.isNaN(dateObj.getTime())) return formatDateWord(iso);
    const dd = String(dateObj.getDate()).padStart(2, '0');
    const monthWord = MONTH_NAMES[dateObj.getMonth()] ?? '';
    const yyyy = dateObj.getFullYear();
    const timeStr = dateObj.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
    });
    return `${dd}/${monthWord}/${yyyy} • ${timeStr}`;
}

function formatBdt(amount: number): string {
    return `৳${amount.toLocaleString('en-IN', {
        minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
        maximumFractionDigits: 2,
    })}`;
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

function todayIso(): string {
    const now = new Date();
    return toIsoDate(now.getFullYear(), now.getMonth(), now.getDate());
}

function WordDatePicker({
    value,
    onChange,
    placeholder = 'DD/Month/YYYY',
}: {
    value: string;
    onChange: (isoDate: string) => void;
    placeholder?: string;
}) {
    const [open, setOpen] = useState(false);
    const containerRef = useRef<HTMLDivElement | null>(null);

    const initialDate = parseIsoDate(value) ?? new Date();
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

    return (
        <div ref={containerRef} className="relative">
            <button
                type="button"
                onClick={() => setOpen((o) => !o)}
                className="flex w-full items-center justify-between rounded-xl bg-white px-3.5 py-2 text-left text-xs font-semibold text-[#141416] focus:outline-none"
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
                            onClick={() => {
                                if (viewMonth === 0) {
                                    setViewMonth(11);
                                    setViewYear((y) => y - 1);
                                } else {
                                    setViewMonth((m) => m - 1);
                                }
                            }}
                            className="flex h-7 w-7 items-center justify-center rounded-full bg-neutral-100 hover:bg-neutral-200"
                        >
                            <ChevronLeft className="h-3.5 w-3.5" />
                        </button>
                        <span className="text-xs font-bold">
                            {MONTH_NAMES[viewMonth]} {viewYear}
                        </span>
                        <button
                            type="button"
                            onClick={() => {
                                if (viewMonth === 11) {
                                    setViewMonth(0);
                                    setViewYear((y) => y + 1);
                                } else {
                                    setViewMonth((m) => m + 1);
                                }
                            }}
                            className="flex h-7 w-7 items-center justify-center rounded-full bg-neutral-100 hover:bg-neutral-200"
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
                            const selected = value === iso;
                            return (
                                <button
                                    key={d}
                                    type="button"
                                    onClick={() => {
                                        onChange(iso);
                                        setOpen(false);
                                    }}
                                    className={`flex h-7 w-full items-center justify-center rounded-lg text-xs transition ${
                                        selected
                                            ? 'bg-[#2563EB] font-bold text-white'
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

export default function ServicesIndex({
    latestMyCheckin = null,
    checkins = [],
    myExpenses = [],
    teamExpenses = [],
    myLetters = [],
    teamLetters = [],
    myTickets = [],
    teamTickets = [],
    canReviewExpenses = false,
    canIssueLetters = false,
    canManageDesk = false,
    orgInfo = { name: 'Corpo Workspace', slug: 'workspace' },
    memberInfo = { name: 'Employee', job_title: 'Team Member' },
}: ServicesPageProps) {
    const [activeTab, setActiveTab] = useState<ServiceTab>('checkins');
    const { url: currentUrl } = usePage();
    useEffect(() => {
        const query = currentUrl.split('?')[1] ?? '';
        const tab = new URLSearchParams(query).get('tab');
        if (
            tab === 'checkins' ||
            tab === 'expenses' ||
            tab === 'letters' ||
            tab === 'tickets'
        ) {
            setActiveTab(tab);
        }
    }, [currentUrl]);


    // Geolocation helper state
    const [locating, setLocating] = useState(false);
    const [geoMessage, setGeoMessage] = useState<string | null>(null);
    const checkinPhotoRef = useRef<HTMLInputElement | null>(null);

    // Expense decision notes & receipt ref
    const [expenseNotes, setExpenseNotes] = useState<Record<number, string>>({});
    const expenseReceiptRef = useRef<HTMLInputElement | null>(null);

    // Letter custom bodies & preview modal
    const [letterBodies, setLetterBodies] = useState<Record<number, string>>({});
    const [previewLetter, setPreviewLetter] = useState<LetterRecord | null>(null);

    // Help desk resolution notes & updating state
    const [ticketNotes, setTicketNotes] = useState<Record<number, string>>({});
    const [updatingTicketId, setUpdatingTicketId] = useState<number | null>(null);

    // Forms
    const checkinForm = useForm<CheckinFormData>({
        site_name: '',
        purpose: '',
        latitude: '',
        longitude: '',
        accuracy_meters: '',
        location_label: '',
        consent_given: false,
        photo: null,
    });

    const expenseForm = useForm<ExpenseFormData>({
        title: '',
        claim_date: todayIso(),
        items: [{ category: 'Transport', description: '', amount: '' }],
        receipt: null,
    });

    const letterForm = useForm<LetterFormData>({
        letter_type: 'employment_certificate',
        language: 'en',
        purpose: '',
    });

    const ticketForm = useForm<TicketFormData>({
        category: 'it_support',
        subject: '',
        description: '',
        priority: 'normal',
        is_anonymous: false,
    });

    const captureCurrentGps = () => {
        if (!('geolocation' in navigator)) {
            setGeoMessage('Browser geolocation unavailable — enter Location Label manually.');
            return;
        }
        setLocating(true);
        setGeoMessage(null);

        navigator.geolocation.getCurrentPosition(
            (pos) => {
                checkinForm.setData((prev) => ({
                    ...prev,
                    latitude: pos.coords.latitude.toFixed(6),
                    longitude: pos.coords.longitude.toFixed(6),
                    accuracy_meters: String(Math.round(pos.coords.accuracy)),
                }));
                setLocating(false);
                setGeoMessage(
                    `GPS locked (${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)} ±${Math.round(pos.coords.accuracy)}m)`,
                );
            },
            (err) => {
                setLocating(false);
                setGeoMessage(
                    `GPS unavailable (${err.message}). You can still check in with a Location Label.`,
                );
            },
            { enableHighAccuracy: true, timeout: 10000 },
        );
    };

    const handleSubmitCheckin = (e: FormEvent) => {
        e.preventDefault();
        checkinForm.post('/services/checkins', {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                checkinForm.reset();
                setGeoMessage(null);
                if (checkinPhotoRef.current) {
                    checkinPhotoRef.current.value = '';
                }
            },
        });
    };

    const applyLatestCheckinToClaim = () => {
        if (!latestMyCheckin) return;
        expenseForm.setData((prev) => ({
            ...prev,
            title: latestMyCheckin.site_name,
            claim_date: latestMyCheckin.checked_in_at.slice(0, 10),
        }));
    };

    const addExpenseRow = () => {
        expenseForm.setData('items', [
            ...expenseForm.data.items,
            { category: 'Transport', description: '', amount: '' },
        ]);
    };

    const removeExpenseRow = (idx: number) => {
        if (expenseForm.data.items.length <= 1) return;
        expenseForm.setData(
            'items',
            expenseForm.data.items.filter((_, i) => i !== idx),
        );
    };

    const updateExpenseRow = (
        idx: number,
        field: keyof ExpenseItemRow,
        val: string,
    ) => {
        const next = expenseForm.data.items.map((row, i) =>
            i === idx ? { ...row, [field]: val } : row,
        );
        expenseForm.setData('items', next);
    };

    const expenseRunningTotal = expenseForm.data.items.reduce(
        (sum, row) => sum + (Number(row.amount) || 0),
        0,
    );

    const handleSubmitExpense = (e: FormEvent) => {
        e.preventDefault();
        expenseForm.post('/services/expenses', {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                expenseForm.setData({
                    title: '',
                    claim_date: todayIso(),
                    items: [{ category: 'Transport', description: '', amount: '' }],
                    receipt: null,
                });
                if (expenseReceiptRef.current) {
                    expenseReceiptRef.current.value = '';
                }
            },
        });
    };

    const handleExpenseDecision = (
        expenseId: number,
        status: 'approved' | 'rejected' | 'paid',
    ) => {
        router.patch(
            `/services/expenses/${expenseId}/decision`,
            {
                status,
                reviewer_note: expenseNotes[expenseId] ?? '',
            },
            { preserveScroll: true },
        );
    };

    const handleSubmitLetter = (e: FormEvent) => {
        e.preventDefault();
        letterForm.post('/services/letters', {
            preserveScroll: true,
            onSuccess: () => letterForm.reset('purpose'),
        });
    };

    const handleLetterDecision = (
        letterId: number,
        status: 'issued' | 'rejected',
    ) => {
        router.patch(
            `/services/letters/${letterId}/decision`,
            {
                status,
                custom_body: letterBodies[letterId] ?? '',
            },
            { preserveScroll: true },
        );
    };

    const handleSubmitTicket = (e: FormEvent) => {
        e.preventDefault();
        ticketForm.post('/services/tickets', {
            preserveScroll: true,
            onSuccess: () => ticketForm.reset('subject', 'description'),
        });
    };

    const handleUpdateTicket = (
        ticketId: number,
        status: 'open' | 'in_progress' | 'resolved',
    ) => {
        router.patch(
            `/services/tickets/${ticketId}/status`,
            {
                status,
                resolution_note: ticketNotes[ticketId] ?? '',
            },
            {
                preserveScroll: true,
                onStart: () => setUpdatingTicketId(ticketId),
                onFinish: () => setUpdatingTicketId(null),
            },
        );
    };

    const pendingExpensesCount = teamExpenses.filter((e) => e.status === 'pending').length;
    const pendingLettersCount = teamLetters.filter((l) => l.status === 'pending').length;
    const openTicketsCount = teamTickets.filter((t) => t.status !== 'resolved').length;

    const tabs: { key: ServiceTab; label: string }[] = [
        { key: 'checkins', label: `Field Check-Ins (${checkins.length})` },
        {
            key: 'expenses',
            label: canReviewExpenses
                ? `TA/DA Claims (${pendingExpensesCount})`
                : 'TA/DA Claims',
        },
        {
            key: 'letters',
            label: canIssueLetters
                ? `Official Letters (${pendingLettersCount})`
                : 'Official Letters',
        },
        {
            key: 'tickets',
            label: canManageDesk ? `Help Desk (${openTicketsCount})` : 'Help Desk',
        },
    ];

    return (
        <CorpoLayout activeNav="services" activeSubTab={activeTab}>
            <Head title="Services & Operations Hub" />

            {/* Header Row + Tab Pills */}
            <section className="mb-6 flex flex-col justify-between gap-4 xl:flex-row xl:items-center">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight text-[#141416] sm:text-[34px] sm:leading-[1.12]">
                        Services & Operations Hub
                    </h1>
                    <p className="mt-1 text-xs text-[#646875]">
                        Consent-only site check-ins, BDT TA/DA claims, bilingual HR letters &
                        office desk.
                    </p>
                </div>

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

            {/* TAB 1: CONSENT-ONLY FIELD CHECK-INS */}
            {activeTab === 'checkins' && (
                <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
                    {/* Left Card: Tap-to-Check-In */}
                    <section className="rounded-[28px] bg-[#2563EB] p-6 text-white shadow-[0_12px_32px_rgba(37,99,235,0.22)] xl:col-span-5">
                        <div className="flex items-center justify-between">
                            <span className="rounded-full bg-white/20 px-3 py-1 text-[11px] font-semibold">
                                PDPO 2025 Consent-Only
                            </span>
                            <MapPin className="h-5 w-5" />
                        </div>
                        <h2 className="mt-2 text-xl font-bold">Record Site Check-In</h2>
                        <p className="mt-1 text-xs text-blue-100">
                            Zero background tracking — coordinates are captured only when you tap
                            below.
                        </p>

                        <form onSubmit={handleSubmitCheckin} className="mt-4 space-y-3.5">
                            <div>
                                <label className="mb-1 block text-xs font-medium text-blue-100">
                                    Client / Project Site Name *
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={checkinForm.data.site_name}
                                    onChange={(e) =>
                                        checkinForm.setData('site_name', e.target.value)
                                    }
                                    placeholder="e.g. Bashundhara N-Block Site / Uttara Office"
                                    className="w-full rounded-xl bg-white px-3.5 py-2 text-xs font-medium text-[#141416] placeholder:text-neutral-400 focus:outline-none"
                                />
                                {checkinForm.errors.site_name && (
                                    <p className="mt-1 text-[11px] text-amber-200">
                                        {checkinForm.errors.site_name}
                                    </p>
                                )}
                            </div>

                            <div>
                                <label className="mb-1 block text-xs font-medium text-blue-100">
                                    Visit Purpose / Notes
                                </label>
                                <input
                                    type="text"
                                    value={checkinForm.data.purpose}
                                    onChange={(e) =>
                                        checkinForm.setData('purpose', e.target.value)
                                    }
                                    placeholder="e.g. Steel structure inspection / Client handover"
                                    className="w-full rounded-xl bg-white px-3.5 py-2 text-xs font-medium text-[#141416] placeholder:text-neutral-400 focus:outline-none"
                                />
                            </div>

                            {/* GPS Capture Bar */}
                            <div className="rounded-2xl bg-white/15 p-3.5">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <span className="text-xs font-semibold">GPS Location</span>
                                    <button
                                        type="button"
                                        onClick={captureCurrentGps}
                                        disabled={locating}
                                        className="inline-flex items-center gap-1.5 rounded-full bg-[#F0E14A] px-3 py-1 text-[11px] font-bold text-[#141416] transition hover:brightness-95"
                                    >
                                        <Compass className="h-3.5 w-3.5" />
                                        {locating ? 'Locking GPS...' : 'Capture Current GPS'}
                                    </button>
                                </div>
                                {geoMessage && (
                                    <p className="mt-2 text-[11px] text-amber-200">{geoMessage}</p>
                                )}
                                <input
                                    type="text"
                                    value={checkinForm.data.location_label}
                                    onChange={(e) =>
                                        checkinForm.setData('location_label', e.target.value)
                                    }
                                    placeholder="Area / Landmark label (e.g. Sector 11, Uttara, Dhaka)"
                                    className="mt-2.5 w-full rounded-xl bg-white px-3 py-2 text-xs font-medium text-[#141416] placeholder:text-neutral-400 focus:outline-none"
                                />
                            </div>

                            {/* Optional Site Photo */}
                            <div>
                                <label className="mb-1 block text-xs font-medium text-blue-100">
                                    Site Photo (Optional — JPG, PNG, WEBP, max 5MB)
                                </label>
                                <div className="flex items-center justify-between rounded-xl bg-white px-3.5 py-2 text-xs text-[#141416]">
                                    <label className="flex cursor-pointer items-center gap-2 font-semibold text-[#2563EB] hover:underline">
                                        <Paperclip className="h-4 w-4" />
                                        <span>
                                            {checkinForm.data.photo
                                                ? checkinForm.data.photo.name
                                                : 'Attach site photo...'}
                                        </span>
                                        <input
                                            ref={checkinPhotoRef}
                                            type="file"
                                            accept=".jpg,.jpeg,.png,.webp"
                                            onChange={(e) =>
                                                checkinForm.setData(
                                                    'photo',
                                                    e.target.files?.[0] ?? null,
                                                )
                                            }
                                            className="hidden"
                                        />
                                    </label>
                                    {checkinForm.data.photo && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                checkinForm.setData('photo', null);
                                                if (checkinPhotoRef.current) {
                                                    checkinPhotoRef.current.value = '';
                                                }
                                            }}
                                            className="rounded-full bg-neutral-100 px-2 py-0.5 text-[11px] text-neutral-600"
                                        >
                                            Remove
                                        </button>
                                    )}
                                </div>
                            </div>

                            {/* Mandatory Explicit Consent Checkbox */}
                            <label className="flex cursor-pointer items-start gap-2.5 rounded-2xl bg-white/15 p-3 text-xs">
                                <input
                                    type="checkbox"
                                    checked={checkinForm.data.consent_given}
                                    onChange={(e) =>
                                        checkinForm.setData('consent_given', e.target.checked)
                                    }
                                    className="mt-0.5 h-4 w-4 rounded accent-[#F0E14A]"
                                />
                                <span className="leading-snug text-blue-50">
                                    I explicitly consent to share this single check-in location and
                                    timestamp with my workspace (PDPO 2025).
                                </span>
                            </label>
                            {checkinForm.errors.consent_given && (
                                <p className="text-[11px] text-amber-200">
                                    {checkinForm.errors.consent_given}
                                </p>
                            )}

                            <button
                                type="submit"
                                disabled={checkinForm.processing}
                                className="inline-flex items-center gap-2 rounded-full bg-[#141416] px-6 py-2.5 text-xs font-semibold text-white transition hover:bg-black/85 disabled:opacity-60"
                            >
                                <Check className="h-4 w-4" />
                                {checkinForm.processing ? 'Recording...' : 'Submit Check-In'}
                            </button>
                        </form>
                    </section>

                    {/* Right Card: Recent Field Check-Ins Feed */}
                    <section className="rounded-[28px] border border-white/75 bg-white/60 p-6 backdrop-blur-xl xl:col-span-7">
                        <div className="mb-4 flex items-center justify-between">
                            <div>
                                <h2 className="text-base font-bold text-[#141416]">
                                    Recent Site Check-Ins
                                </h2>
                                <p className="text-xs text-[#646875]">
                                    Verified field visits with reference ID, timestamp, and photo
                                    proof.
                                </p>
                            </div>
                            <span className="rounded-full bg-white/85 px-3 py-1 text-xs font-semibold text-[#141416]">
                                {checkins.length} {checkins.length === 1 ? 'Log' : 'Logs'}
                            </span>
                        </div>

                        {checkins.length === 0 ? (
                            <div className="rounded-2xl bg-white/70 p-10 text-center text-xs text-[#646875]">
                                No field check-ins recorded yet. Submit your first site visit on
                                the left.
                            </div>
                        ) : (
                            <div className="space-y-3">
                                {checkins.map((item) => (
                                    <div
                                        key={item.id}
                                        className="flex flex-col justify-between gap-3 rounded-2xl border border-white/80 bg-white/80 p-4 sm:flex-row sm:items-center"
                                    >
                                        <div className="space-y-1">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <span className="text-sm font-bold text-[#141416]">
                                                    {item.site_name}
                                                </span>
                                                <span className="rounded-full bg-[#2563EB]/10 px-2.5 py-0.5 text-[10px] font-semibold text-[#2563EB]">
                                                    {item.member?.user?.name ?? 'Team Member'}
                                                </span>
                                                <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#4D515E]">
                                                    {item.reference_code}
                                                </span>
                                            </div>
                                            {item.purpose && (
                                                <p className="text-xs text-[#4D515E]">
                                                    {item.purpose}
                                                </p>
                                            )}
                                            <p className="text-[11px] text-[#646875]">
                                                {formatDateTimeWord(item.checked_in_at)}
                                                {item.location_label
                                                    ? ` • ${item.location_label}`
                                                    : ''}
                                            </p>
                                        </div>

                                        <div className="flex flex-wrap items-center gap-2">
                                            {item.latitude !== null && item.longitude !== null && (
                                                <a
                                                    href={`https://www.google.com/maps?q=${item.latitude},${item.longitude}`}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100"
                                                >
                                                    <ExternalLink className="h-3 w-3" />
                                                    Map ({item.latitude.toFixed(4)},{' '}
                                                    {item.longitude.toFixed(4)})
                                                </a>
                                            )}
                                            {item.photo_url && (
                                                <a
                                                    href={item.photo_url}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-3 py-1 text-[11px] font-semibold text-[#2563EB] hover:bg-blue-100"
                                                >
                                                    <Paperclip className="h-3 w-3" />
                                                    Photo
                                                </a>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </section>
                </div>
            )}

            {/* TAB 2: ITEMIZED BDT TA/DA EXPENSE CLAIMS */}
            {activeTab === 'expenses' && (
                <div className="space-y-6">
                    <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
                        {/* Submit TA/DA Claim Form */}
                        <section className="rounded-[28px] bg-[#4E92A6] p-6 text-white shadow-[0_12px_32px_rgba(78,146,166,0.22)] xl:col-span-6">
                            <div className="flex items-center justify-between">
                                <span className="rounded-full bg-white/20 px-3 py-1 text-[11px] font-semibold">
                                    BDT Reimbursement
                                </span>
                                <Receipt className="h-5 w-5" />
                            </div>
                            <h2 className="mt-2 text-xl font-bold">Submit TA/DA Claim</h2>

                            {/* Smart Autofill from Latest Field Check-In */}
                            {latestMyCheckin && (
                                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white/15 px-3.5 py-2.5 text-xs">
                                    <div className="min-w-0">
                                        <p className="flex items-center gap-1.5 font-bold text-[#F0E14A]">
                                            <Sparkles className="h-3.5 w-3.5 shrink-0" />
                                            <span>
                                                Last Check-In ({latestMyCheckin.reference_code})
                                            </span>
                                        </p>
                                        <p className="truncate text-[11px] text-teal-50">
                                            {latestMyCheckin.site_name} •{' '}
                                            {formatDateWord(latestMyCheckin.checked_in_at)}
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={applyLatestCheckinToClaim}
                                        className="shrink-0 rounded-full bg-[#F0E14A] px-3 py-1 text-[11px] font-bold text-[#141416] transition hover:brightness-95"
                                    >
                                        + Add Your Last Field Check-In
                                    </button>
                                </div>
                            )}

                            <form onSubmit={handleSubmitExpense} className="mt-4 space-y-3.5">
                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                    <div>
                                        <label className="mb-1 block text-xs font-medium text-teal-50">
                                            Trip / Claim Title *
                                        </label>
                                        <input
                                            type="text"
                                            required
                                            value={expenseForm.data.title}
                                            onChange={(e) =>
                                                expenseForm.setData('title', e.target.value)
                                            }
                                            placeholder="e.g. Gazipur Factory Site Visit"
                                            className="w-full rounded-xl bg-white px-3.5 py-2 text-xs font-medium text-[#141416] placeholder:text-neutral-400 focus:outline-none"
                                        />
                                    </div>
                                    <div>
                                        <label className="mb-1 block text-xs font-medium text-teal-50">
                                            Expense Date *
                                        </label>
                                        <WordDatePicker
                                            value={expenseForm.data.claim_date}
                                            onChange={(iso) =>
                                                expenseForm.setData('claim_date', iso)
                                            }
                                        />
                                    </div>
                                </div>

                                {/* Itemized Rows */}
                                <div className="space-y-2 rounded-2xl bg-white/15 p-3.5">
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs font-bold">
                                            Itemized Expenses (BDT)
                                        </span>
                                        <button
                                            type="button"
                                            onClick={addExpenseRow}
                                            className="inline-flex items-center gap-1 rounded-full bg-[#F0E14A] px-2.5 py-1 text-[11px] font-bold text-[#141416]"
                                        >
                                            <Plus className="h-3 w-3" /> Add Row
                                        </button>
                                    </div>

                                    {expenseForm.data.items.map((row, idx) => (
                                        <div
                                            key={idx}
                                            className="grid grid-cols-1 gap-2 sm:grid-cols-12"
                                        >
                                            <select
                                                value={row.category}
                                                onChange={(e) =>
                                                    updateExpenseRow(
                                                        idx,
                                                        'category',
                                                        e.target.value,
                                                    )
                                                }
                                                className="rounded-xl bg-white px-2.5 py-2 text-xs font-medium text-[#141416] sm:col-span-3"
                                            >
                                                <option value="Transport">Transport</option>
                                                <option value="Meal">Meal</option>
                                                <option value="Accommodation">Hotel</option>
                                                <option value="Site Supplies">Supplies</option>
                                                <option value="Other">Other</option>
                                            </select>
                                            <input
                                                type="text"
                                                required
                                                value={row.description}
                                                onChange={(e) =>
                                                    updateExpenseRow(
                                                        idx,
                                                        'description',
                                                        e.target.value,
                                                    )
                                                }
                                                placeholder="CNG / Uber / Lunch..."
                                                className="rounded-xl bg-white px-3 py-2 text-xs text-[#141416] placeholder:text-neutral-400 sm:col-span-5"
                                            />
                                            <input
                                                type="number"
                                                min={1}
                                                step="any"
                                                required
                                                value={row.amount}
                                                onChange={(e) =>
                                                    updateExpenseRow(
                                                        idx,
                                                        'amount',
                                                        e.target.value,
                                                    )
                                                }
                                                placeholder="৳ BDT"
                                                className="rounded-xl bg-white px-3 py-2 text-xs font-bold text-[#141416] placeholder:text-neutral-400 sm:col-span-3"
                                            />
                                            {expenseForm.data.items.length > 1 && (
                                                <button
                                                    type="button"
                                                    onClick={() => removeExpenseRow(idx)}
                                                    className="flex items-center justify-center rounded-xl bg-red-500/80 p-2 text-white hover:bg-red-600 sm:col-span-1"
                                                >
                                                    <Trash2 className="h-3.5 w-3.5" />
                                                </button>
                                            )}
                                        </div>
                                    ))}

                                    <div className="flex items-center justify-between pt-1 text-xs">
                                        <span className="font-semibold text-teal-50">
                                            Total Claim Amount:
                                        </span>
                                        <span className="rounded-full bg-[#141416] px-3 py-1 font-bold text-[#F0E14A]">
                                            {formatBdt(expenseRunningTotal)}
                                        </span>
                                    </div>
                                </div>

                                {/* Optional Voucher / Receipt */}
                                <div>
                                    <label className="mb-1 block text-xs font-medium text-teal-50">
                                        Voucher / Receipt (Optional — PDF, JPG, PNG, max 5MB)
                                    </label>
                                    <div className="flex items-center justify-between rounded-xl bg-white px-3.5 py-2 text-xs text-[#141416]">
                                        <label className="flex cursor-pointer items-center gap-2 font-semibold text-[#2563EB] hover:underline">
                                            <Paperclip className="h-4 w-4" />
                                            <span>
                                                {expenseForm.data.receipt
                                                    ? expenseForm.data.receipt.name
                                                    : 'Attach receipt...'}
                                            </span>
                                            <input
                                                ref={expenseReceiptRef}
                                                type="file"
                                                accept=".pdf,.jpg,.jpeg,.png,.webp"
                                                onChange={(e) =>
                                                    expenseForm.setData(
                                                        'receipt',
                                                        e.target.files?.[0] ?? null,
                                                    )
                                                }
                                                className="hidden"
                                            />
                                        </label>
                                    </div>
                                </div>

                                <button
                                    type="submit"
                                    disabled={expenseForm.processing}
                                    className="inline-flex items-center gap-2 rounded-full bg-[#141416] px-6 py-2.5 text-xs font-semibold text-white transition hover:bg-black/85 disabled:opacity-60"
                                >
                                    <Check className="h-4 w-4" />
                                    {expenseForm.processing ? 'Submitting...' : 'Submit TA/DA Claim'}
                                </button>
                            </form>
                        </section>

                        {/* My Expense Claims */}
                        <section className="rounded-[28px] border border-white/75 bg-white/60 p-6 backdrop-blur-xl xl:col-span-6">
                            <h2 className="mb-4 text-base font-bold text-[#141416]">
                                My TA/DA Claims
                            </h2>
                            {myExpenses.length === 0 ? (
                                <p className="rounded-2xl bg-white/70 p-8 text-center text-xs text-[#646875]">
                                    No expense claims submitted yet.
                                </p>
                            ) : (
                                <div className="space-y-3">
                                    {myExpenses.map((claim) => (
                                        <div
                                            key={claim.id}
                                            className="rounded-2xl border border-white/80 bg-white/80 p-4 text-xs"
                                        >
                                            <div className="flex items-start justify-between gap-2">
                                                <div>
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <p className="font-bold text-[#141416]">
                                                            {claim.title}
                                                        </p>
                                                        <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#4D515E]">
                                                            {claim.reference_code}
                                                        </span>
                                                    </div>
                                                    <p className="mt-1 text-[11px] text-[#646875]">
                                                        {formatDateWord(claim.claim_date)} •{' '}
                                                        {claim.items?.length ?? 0} item(s)
                                                    </p>
                                                </div>
                                                <div className="text-right">
                                                    <p className="text-sm font-bold text-[#141416]">
                                                        {formatBdt(claim.total_amount)}
                                                    </p>
                                                    <span
                                                        className={`mt-1 inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                                                            claim.status === 'paid'
                                                                ? 'bg-emerald-100 text-emerald-800'
                                                                : claim.status === 'approved'
                                                                  ? 'bg-blue-100 text-blue-800'
                                                                  : claim.status === 'rejected'
                                                                    ? 'bg-red-100 text-red-700'
                                                                    : 'bg-[#F0E14A] text-[#141416]'
                                                        }`}
                                                    >
                                                        {claim.status}
                                                    </span>
                                                </div>
                                            </div>
                                            {claim.receipt_url && (
                                                <a
                                                    href={claim.receipt_url}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-[#2563EB] hover:underline"
                                                >
                                                    <Paperclip className="h-3 w-3" /> View Receipt
                                                </a>
                                            )}
                                            {claim.reviewer_note && (
                                                <p className="mt-1 text-[11px] text-[#646875]">
                                                    Note: {claim.reviewer_note}
                                                </p>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </section>
                    </div>

                    {/* Finance / Manager Approval Queue */}
                    {canReviewExpenses && (
                        <section className="rounded-[28px] border border-white/75 bg-white/60 p-6 backdrop-blur-xl">
                            <h2 className="mb-4 text-base font-bold text-[#141416]">
                                Team TA/DA Approval & Payout Queue
                            </h2>
                            {teamExpenses.length === 0 ? (
                                <p className="rounded-2xl bg-white/70 p-6 text-center text-xs text-[#646875]">
                                    No team claims to review.
                                </p>
                            ) : (
                                <div className="space-y-3">
                                    {teamExpenses.map((claim) => (
                                        <div
                                            key={claim.id}
                                            className="flex flex-col justify-between gap-3 rounded-2xl border border-white/80 bg-white/80 p-4 text-xs lg:flex-row lg:items-center"
                                        >
                                            <div className="space-y-1">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <span className="font-bold text-[#141416]">
                                                        {claim.member?.user?.name ?? 'Member'}
                                                    </span>
                                                    <span className="rounded-full bg-[#141416] px-2.5 py-0.5 text-[11px] font-bold text-[#F0E14A]">
                                                        {formatBdt(claim.total_amount)}
                                                    </span>
                                                    <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-[10px] font-bold uppercase">
                                                        {claim.status}
                                                    </span>
                                                    <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#4D515E]">
                                                        {claim.reference_code}
                                                    </span>
                                                </div>
                                                <p className="font-semibold text-[#4D515E]">
                                                    {claim.title} •{' '}
                                                    {formatDateWord(claim.claim_date)}
                                                </p>
                                                <p className="text-[11px] text-[#646875]">
                                                    {(claim.items ?? [])
                                                        .map(
                                                            (i) =>
                                                                `${i.category}: ${i.description} (${formatBdt(i.amount)})`,
                                                        )
                                                        .join(' • ')}
                                                </p>
                                            </div>

                                            <div className="flex flex-wrap items-center gap-2">
                                                {claim.receipt_url && (
                                                    <a
                                                        href={claim.receipt_url}
                                                        target="_blank"
                                                        rel="noreferrer"
                                                        className="rounded-full bg-blue-50 px-3 py-1.5 text-[11px] font-semibold text-[#2563EB]"
                                                    >
                                                        Receipt
                                                    </a>
                                                )}
                                                <input
                                                    type="text"
                                                    value={expenseNotes[claim.id] ?? ''}
                                                    onChange={(e) =>
                                                        setExpenseNotes((p) => ({
                                                            ...p,
                                                            [claim.id]: e.target.value,
                                                        }))
                                                    }
                                                    placeholder="Note..."
                                                    className="rounded-xl border border-neutral-200 bg-white px-3 py-1.5 text-xs"
                                                />
                                                {claim.status === 'pending' && (
                                                    <>
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                handleExpenseDecision(
                                                                    claim.id,
                                                                    'approved',
                                                                )
                                                            }
                                                            className="rounded-full bg-blue-600 px-3.5 py-1.5 text-[11px] font-semibold text-white hover:bg-blue-700"
                                                        >
                                                            Approve
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                handleExpenseDecision(
                                                                    claim.id,
                                                                    'rejected',
                                                                )
                                                            }
                                                            className="rounded-full bg-red-600 px-3.5 py-1.5 text-[11px] font-semibold text-white hover:bg-red-700"
                                                        >
                                                            Reject
                                                        </button>
                                                    </>
                                                )}
                                                {(claim.status === 'pending' ||
                                                    claim.status === 'approved') && (
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            handleExpenseDecision(
                                                                claim.id,
                                                                'paid',
                                                            )
                                                        }
                                                        className="rounded-full bg-emerald-600 px-3.5 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-700"
                                                    >
                                                        Mark Paid
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </section>
                    )}
                </div>
            )}

            {/* TAB 3: BILINGUAL OFFICIAL HR LETTERS (EN / বাংলা) */}
            {activeTab === 'letters' && (
                <div className="space-y-6">
                    <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
                        {/* Request Letter Card */}
                        <section className="rounded-[28px] bg-[#141416] p-6 text-white shadow-xl xl:col-span-5">
                            <div className="flex items-center justify-between">
                                <span className="rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold">
                                    EN / বাংলা + QR Ref
                                </span>
                                <FileText className="h-5 w-5 text-[#F0E14A]" />
                            </div>
                            <h2 className="mt-2 text-xl font-bold">Request Official Letter</h2>

                            <form onSubmit={handleSubmitLetter} className="mt-4 space-y-3.5">
                                <div>
                                    <label className="mb-1 block text-xs font-medium text-neutral-300">
                                        Letter Type *
                                    </label>
                                    <select
                                        value={letterForm.data.letter_type}
                                        onChange={(e) =>
                                            letterForm.setData(
                                                'letter_type',
                                                e.target.value as LetterFormData['letter_type'],
                                            )
                                        }
                                        className="w-full rounded-xl bg-white px-3.5 py-2.5 text-xs font-semibold text-[#141416]"
                                    >
                                        <option value="employment_certificate">
                                            Employment Certificate
                                        </option>
                                        <option value="noc_visa">NOC (Visa / Travel)</option>
                                        <option value="salary_certificate">
                                            Salary Certificate
                                        </option>
                                        <option value="experience_letter">
                                            Experience Letter
                                        </option>
                                    </select>
                                </div>

                                <div>
                                    <label className="mb-1 block text-xs font-medium text-neutral-300">
                                        Language *
                                    </label>
                                    <div className="grid grid-cols-2 gap-2">
                                        {(
                                            [
                                                { key: 'en', label: 'English (EN)' },
                                                { key: 'bn', label: 'বাংলা (BN)' },
                                            ] as const
                                        ).map((lang) => (
                                            <button
                                                key={lang.key}
                                                type="button"
                                                onClick={() =>
                                                    letterForm.setData('language', lang.key)
                                                }
                                                className={`rounded-xl py-2 text-xs font-bold transition ${
                                                    letterForm.data.language === lang.key
                                                        ? 'bg-[#F0E14A] text-[#141416]'
                                                        : 'bg-white/15 text-white hover:bg-white/25'
                                                }`}
                                            >
                                                {lang.label}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                <div>
                                    <label className="mb-1 block text-xs font-medium text-neutral-300">
                                        Purpose / Addressed To (Optional)
                                    </label>
                                    <input
                                        type="text"
                                        value={letterForm.data.purpose}
                                        onChange={(e) =>
                                            letterForm.setData('purpose', e.target.value)
                                        }
                                        placeholder="e.g. Embassy visa application / Bank loan"
                                        className="w-full rounded-xl bg-white px-3.5 py-2 text-xs text-[#141416] placeholder:text-neutral-400"
                                    />
                                </div>

                                <button
                                    type="submit"
                                    disabled={letterForm.processing}
                                    className="inline-flex items-center gap-2 rounded-full bg-[#2563EB] px-6 py-2.5 text-xs font-semibold text-white transition hover:bg-blue-700"
                                >
                                    <Check className="h-4 w-4" />
                                    {letterForm.processing ? 'Requesting...' : 'Request Letter'}
                                </button>
                            </form>
                        </section>

                        {/* My Letters */}
                        <section className="rounded-[28px] border border-white/75 bg-white/60 p-6 backdrop-blur-xl xl:col-span-7">
                            <h2 className="mb-4 text-base font-bold text-[#141416]">
                                My Official Letters
                            </h2>
                            {myLetters.length === 0 ? (
                                <p className="rounded-2xl bg-white/70 p-8 text-center text-xs text-[#646875]">
                                    No official letter requests yet.
                                </p>
                            ) : (
                                <div className="space-y-3">
                                    {myLetters.map((letter) => (
                                        <div
                                            key={letter.id}
                                            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/80 bg-white/80 p-4 text-xs"
                                        >
                                            <div>
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <span className="font-bold text-[#141416]">
                                                        {
                                                            LETTER_TYPE_LABELS[letter.letter_type][
                                                                letter.language
                                                            ]
                                                        }
                                                    </span>
                                                    <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] font-bold uppercase">
                                                        {letter.language}
                                                    </span>
                                                    <span className="rounded-full bg-[#2563EB]/10 px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#2563EB]">
                                                        {letter.reference_code}
                                                    </span>
                                                </div>
                                                {letter.purpose && (
                                                    <p className="mt-1 text-[11px] text-[#646875]">
                                                        {letter.purpose}
                                                    </p>
                                                )}
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <span
                                                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                                                        letter.status === 'issued'
                                                            ? 'bg-emerald-100 text-emerald-800'
                                                            : letter.status === 'rejected'
                                                              ? 'bg-red-100 text-red-700'
                                                              : 'bg-[#F0E14A] text-[#141416]'
                                                    }`}
                                                >
                                                    {letter.status}
                                                </span>
                                                {letter.status === 'issued' && (
                                                    <button
                                                        type="button"
                                                        onClick={() => setPreviewLetter(letter)}
                                                        className="inline-flex items-center gap-1 rounded-full bg-[#141416] px-3 py-1.5 text-[11px] font-semibold text-white"
                                                    >
                                                        <Eye className="h-3 w-3" /> View Letter
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </section>
                    </div>

                    {/* HR Letter Issuance Queue */}
                    {canIssueLetters && (
                        <section className="rounded-[28px] border border-white/75 bg-white/60 p-6 backdrop-blur-xl">
                            <h2 className="mb-4 text-base font-bold text-[#141416]">
                                HR Letter Issuance Queue
                            </h2>
                            {teamLetters.length === 0 ? (
                                <p className="rounded-2xl bg-white/70 p-6 text-center text-xs text-[#646875]">
                                    No employee letter requests yet.
                                </p>
                            ) : (
                                <div className="space-y-3">
                                    {teamLetters.map((letter) => (
                                        <div
                                            key={letter.id}
                                            className="flex flex-col justify-between gap-3 rounded-2xl border border-white/80 bg-white/80 p-4 text-xs lg:flex-row lg:items-center"
                                        >
                                            <div>
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <span className="font-bold text-[#141416]">
                                                        {letter.member?.user?.name ?? 'Employee'}
                                                    </span>
                                                    <span>•</span>
                                                    <span className="font-semibold">
                                                        {
                                                            LETTER_TYPE_LABELS[letter.letter_type][
                                                                letter.language
                                                            ]
                                                        }
                                                    </span>
                                                    <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] font-bold uppercase">
                                                        {letter.language}
                                                    </span>
                                                    <span className="rounded-full bg-[#2563EB]/10 px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#2563EB]">
                                                        {letter.reference_code}
                                                    </span>
                                                </div>
                                                {letter.purpose && (
                                                    <p className="mt-1 text-[11px] text-[#646875]">
                                                        Purpose: {letter.purpose}
                                                    </p>
                                                )}
                                            </div>

                                            <div className="flex flex-wrap items-center gap-2">
                                                {letter.status === 'pending' ? (
                                                    <>
                                                        <input
                                                            type="text"
                                                            value={letterBodies[letter.id] ?? ''}
                                                            onChange={(e) =>
                                                                setLetterBodies((p) => ({
                                                                    ...p,
                                                                    [letter.id]: e.target.value,
                                                                }))
                                                            }
                                                            placeholder="Optional custom remarks..."
                                                            className="rounded-xl border border-neutral-200 bg-white px-3 py-1.5 text-xs"
                                                        />
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                handleLetterDecision(
                                                                    letter.id,
                                                                    'issued',
                                                                )
                                                            }
                                                            className="rounded-full bg-emerald-600 px-3.5 py-1.5 text-[11px] font-semibold text-white"
                                                        >
                                                            Issue Letter
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                handleLetterDecision(
                                                                    letter.id,
                                                                    'rejected',
                                                                )
                                                            }
                                                            className="rounded-full bg-red-600 px-3.5 py-1.5 text-[11px] font-semibold text-white"
                                                        >
                                                            Reject
                                                        </button>
                                                    </>
                                                ) : (
                                                    <>
                                                        <span className="rounded-full bg-neutral-100 px-2.5 py-1 text-[10px] font-bold uppercase">
                                                            {letter.status}
                                                        </span>
                                                        {letter.status === 'issued' && (
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    setPreviewLetter(letter)
                                                                }
                                                                className="rounded-full bg-[#141416] px-3 py-1 text-[11px] font-semibold text-white"
                                                            >
                                                                Preview
                                                            </button>
                                                        )}
                                                    </>
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </section>
                    )}
                </div>
            )}

            {/* TAB 4: HELP DESK & ANONYMOUS SPEAK UP */}
            {activeTab === 'tickets' && (
                <div className="space-y-6">
                    <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
                        {/* Submit Ticket / Speak Up */}
                        <section className="rounded-[28px] bg-[#F0E14A] p-6 text-[#141416] shadow-md xl:col-span-5">
                            <div className="flex items-center justify-between">
                                <span className="rounded-full bg-[#141416]/10 px-3 py-1 text-[11px] font-bold">
                                    IT, Admin & Speak Up
                                </span>
                                <LifeBuoy className="h-5 w-5" />
                            </div>
                            <h2 className="mt-2 text-xl font-bold">Open Support Ticket</h2>

                            <form onSubmit={handleSubmitTicket} className="mt-4 space-y-3.5">
                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                    <div>
                                        <label className="mb-1 block text-xs font-semibold">
                                            Category *
                                        </label>
                                        <select
                                            value={ticketForm.data.category}
                                            onChange={(e) => {
                                                const cat = e.target
                                                    .value as TicketFormData['category'];
                                                ticketForm.setData((prev) => ({
                                                    ...prev,
                                                    category: cat,
                                                    is_anonymous:
                                                        cat === 'speak_up'
                                                            ? true
                                                            : prev.is_anonymous,
                                                }));
                                            }}
                                            className="w-full rounded-xl bg-white px-3 py-2 text-xs font-semibold"
                                        >
                                            <option value="it_support">IT Support</option>
                                            <option value="office_admin">Office & Admin</option>
                                            <option value="hr_query">HR Query</option>
                                            <option value="speak_up">
                                                Anonymous Speak Up
                                            </option>
                                        </select>
                                    </div>

                                    <div>
                                        <label className="mb-1 block text-xs font-semibold">
                                            Priority *
                                        </label>
                                        <select
                                            value={ticketForm.data.priority}
                                            onChange={(e) =>
                                                ticketForm.setData(
                                                    'priority',
                                                    e.target.value as TicketFormData['priority'],
                                                )
                                            }
                                            className="w-full rounded-xl bg-white px-3 py-2 text-xs font-semibold"
                                        >
                                            <option value="normal">Normal</option>
                                            <option value="urgent">Urgent</option>
                                        </select>
                                    </div>
                                </div>

                                <div>
                                    <label className="mb-1 block text-xs font-semibold">
                                        Subject *
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        value={ticketForm.data.subject}
                                        onChange={(e) =>
                                            ticketForm.setData('subject', e.target.value)
                                        }
                                        placeholder="e.g. Laptop charger replacement / AC repair"
                                        className="w-full rounded-xl bg-white px-3.5 py-2 text-xs font-medium"
                                    />
                                </div>

                                <div>
                                    <label className="mb-1 block text-xs font-semibold">
                                        Description *
                                    </label>
                                    <textarea
                                        rows={3}
                                        required
                                        value={ticketForm.data.description}
                                        onChange={(e) =>
                                            ticketForm.setData('description', e.target.value)
                                        }
                                        placeholder="Describe the issue or confidential feedback..."
                                        className="w-full rounded-xl bg-white px-3.5 py-2 text-xs font-medium"
                                    />
                                </div>

                                <label className="flex cursor-pointer items-center gap-2 rounded-xl bg-white/70 p-3 text-xs font-semibold">
                                    <input
                                        type="checkbox"
                                        checked={
                                            ticketForm.data.is_anonymous ||
                                            ticketForm.data.category === 'speak_up'
                                        }
                                        disabled={ticketForm.data.category === 'speak_up'}
                                        onChange={(e) =>
                                            ticketForm.setData('is_anonymous', e.target.checked)
                                        }
                                        className="h-4 w-4 rounded accent-[#141416]"
                                    />
                                    <ShieldAlert className="h-4 w-4 text-[#141416]" />
                                    <span>Submit anonymously (identity withheld)</span>
                                </label>

                                <button
                                    type="submit"
                                    disabled={ticketForm.processing}
                                    className="inline-flex items-center gap-2 rounded-full bg-[#141416] px-6 py-2.5 text-xs font-semibold text-white hover:bg-black/85"
                                >
                                    <Check className="h-4 w-4" />
                                    {ticketForm.processing ? 'Submitting...' : 'Submit Ticket'}
                                </button>
                            </form>
                        </section>

                        {/* My Tickets */}
                        <section className="rounded-[28px] border border-white/75 bg-white/60 p-6 backdrop-blur-xl xl:col-span-7">
                            <h2 className="mb-4 text-base font-bold text-[#141416]">
                                My Support Tickets
                            </h2>
                            {myTickets.length === 0 ? (
                                <p className="rounded-2xl bg-white/70 p-8 text-center text-xs text-[#646875]">
                                    No support tickets opened yet.
                                </p>
                            ) : (
                                <div className="space-y-3">
                                    {myTickets.map((t) => {
                                        const badge = ticketStatusDisplay(t.status);
                                        return (
                                            <div
                                                key={t.id}
                                                className="rounded-2xl border border-white/80 bg-white/80 p-4 text-xs"
                                            >
                                                <div className="flex flex-wrap items-center justify-between gap-2">
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <span className="font-bold text-[#141416]">
                                                            {t.subject}
                                                        </span>
                                                        <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] font-semibold">
                                                            {TICKET_CATEGORY_LABELS[t.category]}
                                                        </span>
                                                        {t.priority === 'urgent' && (
                                                            <span className="inline-flex items-center gap-0.5 rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-700">
                                                                <AlertTriangle className="h-2.5 w-2.5" />
                                                                Urgent
                                                            </span>
                                                        )}
                                                        <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#4D515E]">
                                                            {t.reference_code}
                                                        </span>
                                                    </div>
                                                    <span
                                                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${badge.classes}`}
                                                    >
                                                        {badge.label}
                                                    </span>
                                                </div>
                                                <p className="mt-1.5 text-[#4D515E]">
                                                    {t.description}
                                                </p>
                                                {t.resolution_note && (
                                                    <p className="mt-1.5 rounded-xl bg-emerald-50 px-3 py-1.5 text-[11px] font-medium text-emerald-800">
                                                        Resolution: {t.resolution_note}
                                                    </p>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </section>
                    </div>

                    {/* Desk Queue for Admin / IT */}
                    {canManageDesk && (
                        <section className="rounded-[28px] border border-white/75 bg-white/60 p-6 backdrop-blur-xl">
                            <h2 className="mb-4 text-base font-bold text-[#141416]">
                                Office & IT Desk Queue
                            </h2>
                            {teamTickets.length === 0 ? (
                                <p className="rounded-2xl bg-white/70 p-6 text-center text-xs text-[#646875]">
                                    No workspace tickets yet.
                                </p>
                            ) : (
                                <div className="space-y-3">
                                    {teamTickets.map((t) => {
                                        const badge = ticketStatusDisplay(t.status);
                                        const isBusy = updatingTicketId === t.id;
                                        return (
                                            <div
                                                key={t.id}
                                                className="flex flex-col justify-between gap-3 rounded-2xl border border-white/80 bg-white/80 p-4 text-xs lg:flex-row lg:items-center"
                                            >
                                                <div className="space-y-1">
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <span className="font-bold text-[#141416]">
                                                            {t.subject}
                                                        </span>
                                                        <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] font-semibold">
                                                            {t.is_anonymous
                                                                ? 'Anonymous'
                                                                : (t.member?.user?.name ??
                                                                  'Member')}
                                                        </span>
                                                        <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-[#2563EB]">
                                                            {TICKET_CATEGORY_LABELS[t.category]}
                                                        </span>
                                                        <span
                                                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${badge.classes}`}
                                                        >
                                                            {badge.label}
                                                        </span>
                                                        <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#4D515E]">
                                                            {t.reference_code}
                                                        </span>
                                                    </div>
                                                    <p className="text-[#4D515E]">
                                                        {t.description}
                                                    </p>
                                                    {t.resolution_note && (
                                                        <p className="text-[11px] font-medium text-emerald-700">
                                                            Note: {t.resolution_note}
                                                        </p>
                                                    )}
                                                </div>

                                                <div className="flex flex-wrap items-center gap-2">
                                                    <input
                                                        type="text"
                                                        value={ticketNotes[t.id] ?? ''}
                                                        onChange={(e) =>
                                                            setTicketNotes((p) => ({
                                                                ...p,
                                                                [t.id]: e.target.value,
                                                            }))
                                                        }
                                                        placeholder="Resolution note..."
                                                        className="rounded-xl border border-neutral-200 bg-white px-3 py-1.5 text-xs"
                                                    />
                                                    {t.status !== 'in_progress' && (
                                                        <button
                                                            type="button"
                                                            disabled={isBusy}
                                                            onClick={() =>
                                                                handleUpdateTicket(
                                                                    t.id,
                                                                    'in_progress',
                                                                )
                                                            }
                                                            className="cursor-pointer rounded-full bg-amber-500 px-3.5 py-1.5 text-[11px] font-semibold text-white hover:bg-amber-600 disabled:opacity-50"
                                                        >
                                                            {isBusy ? 'Saving...' : 'In Progress'}
                                                        </button>
                                                    )}
                                                    {t.status !== 'resolved' && (
                                                        <button
                                                            type="button"
                                                            disabled={isBusy}
                                                            onClick={() =>
                                                                handleUpdateTicket(
                                                                    t.id,
                                                                    'resolved',
                                                                )
                                                            }
                                                            className="cursor-pointer rounded-full bg-emerald-600 px-3.5 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                                                        >
                                                            {isBusy ? 'Saving...' : 'Resolve'}
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </section>
                    )}
                </div>
            )}

            {/* Official Bilingual Letter Preview Modal */}
            {previewLetter && (
                <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center overflow-y-auto bg-black/45 p-3 sm:p-6 backdrop-blur-xs">
                    <div className="corpo-paper my-auto w-full max-w-2xl rounded-[28px] bg-white p-5 sm:p-8 text-[#141416] shadow-2xl">
                        <div className="flex items-start justify-between border-b border-neutral-200 pb-4">
                            <div className="flex items-center gap-3">
                                <div className="corpo-logo-box flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#141416] text-white">
                                    {orgInfo.logo_url ? (
                                        <img
                                            src={orgInfo.logo_url}
                                            alt={orgInfo.name}
                                            className="h-full w-full bg-white object-contain p-1"
                                        />
                                    ) : (
                                        <Building2 className="h-5 w-5"/>
                                    )}
                                </div>
                                <div>
                                    <h3 className="text-lg font-bold">{orgInfo.name}</h3>
                                    {orgInfo.tagline && (
                                        <p className="text-[11px] text-[#4D515E]">
                                            {orgInfo.tagline}
                                        </p>
                                    )}
                                    {orgInfo.address && (
                                        <p className="text-[11px] text-[#646875]">
                                            {orgInfo.address}
                                        </p>
                                    )}
                                    {(orgInfo.phone || orgInfo.email || orgInfo.website) && (
                                        <p className="text-[11px] text-[#646875]">
                                            {[orgInfo.phone, orgInfo.email, orgInfo.website]
                                                .filter(Boolean)
                                                .join(' • ')}
                                        </p>
                                    )}
                                    <p className="mt-0.5 font-mono text-xs text-[#646875]">
                                        Ref: {previewLetter.reference_code} • Issued:{' '}
                                        {formatDateWord(previewLetter.issued_at)}
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setPreviewLetter(null)}
                                className="rounded-full bg-neutral-100 p-2 hover:bg-neutral-200"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <div className="mt-6 space-y-4 text-sm leading-relaxed">
                            <h4 className="text-center text-base font-bold underline">
                                {
                                    LETTER_TYPE_LABELS[previewLetter.letter_type][
                                        previewLetter.language
                                    ]
                                }
                            </h4>

                            {previewLetter.language === 'bn' ? (
                                <p>
                                    এতদ্বারা প্রত্যয়ন করা যাচ্ছে যে,{' '}
                                    <strong>
                                        {previewLetter.member?.user?.name ?? memberInfo.name}
                                    </strong>{' '}
                                    বর্তমানে <strong>{orgInfo.name}</strong>-এ{' '}
                                    <strong>{memberInfo.job_title}</strong> পদে কর্মরত আছেন।
                                    {previewLetter.purpose
                                        ? ` এই প্রত্যয়নপত্রটি "${previewLetter.purpose}" উদ্দেশ্যে প্রদান করা হলো।`
                                        : ''}
                                </p>
                            ) : (
                                <p>
                                    To Whom It May Concern, this is to certify that{' '}
                                    <strong>
                                        {previewLetter.member?.user?.name ?? memberInfo.name}
                                    </strong>{' '}
                                    is employed with <strong>{orgInfo.name}</strong> as{' '}
                                    <strong>{memberInfo.job_title}</strong>
                                    {memberInfo.joined_at
                                        ? ` since ${formatDateWord(memberInfo.joined_at)}`
                                        : ''}
                                    .
                                    {previewLetter.purpose
                                        ? ` This letter is issued upon request for ${previewLetter.purpose}.`
                                        : ''}
                                </p>
                            )}

                            {previewLetter.custom_body && (
                                <p className="rounded-xl bg-neutral-50 p-3 text-xs text-[#4D515E]">
                                    {previewLetter.custom_body}
                                </p>
                            )}

                            <div className="pt-6 text-xs text-[#646875]">
                                <p className="font-bold text-[#141416]">
                                    {orgInfo.signatory_name || `Authorized Signatory • ${orgInfo.name}`}
                                </p>
                                {orgInfo.signatory_title && <p>{orgInfo.signatory_title}</p>}
                                <p>Verification Code: {previewLetter.reference_code}</p>
                                {orgInfo.registration_number && (
                                    <p className="font-mono text-[10px]">
                                        Reg: {orgInfo.registration_number}
                                    </p>
                                )}
                            </div>
                        </div>

                        <div className="mt-6 flex justify-end gap-2 border-t border-neutral-200 pt-4">
                            <button
                                type="button"
                                onClick={() => window.print()}
                                className="inline-flex items-center gap-1.5 rounded-full bg-[#141416] px-4 py-2 text-xs font-semibold text-white"
                            >
                                <Printer className="h-3.5 w-3.5" /> Print / Save PDF
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </CorpoLayout>
    );
}