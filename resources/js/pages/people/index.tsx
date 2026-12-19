import CorpoLayout from '@/layouts/corpo-layout';
import MemberPreviewModal from '@/components/member-preview-modal';
import { formatRoleBadge } from '@/lib/role-badges';
import { Link } from '@inertiajs/react';

import { Head, router, useForm } from '@inertiajs/react';
import {
    Award,
    Briefcase,
    Building2,
    Calendar,
    Check,
    ChevronLeft,
    ChevronRight,
    Pencil,
    Plus,
    Shield,
    Users,
    X,
} from 'lucide-react';
import { type FormEvent, useEffect, useRef, useState } from 'react';

type Branch = {
    id: number;
    name: string;
    city: string | null;
    address: string | null;
};

type Department = {
    id: number;
    name: string;
};

type MemberRecord = {
    id: number;
    org_id: number;
    user_id: number;
    branch_id: number | null;
    department_id: number | null;
    manager_id: number | null;
    job_title: string;
    joined_at?: string | null;
    badges: string[] | null;
    is_active: boolean;
    user?: {
        id: number;
        name: string;
        email: string;
    } | null;
    branch?: {
        id: number;
        name: string;
        city: string | null;
    } | null;
    department?: {
        id: number;
        name: string;
    } | null;
    manager?: {
        id: number;
        user?: {
            id: number;
            name: string;
        } | null;
    } | null;
};

type PeoplePageProps = {
    members?: MemberRecord[];
    branches?: Branch[];
    departments?: Department[];
    canManage?: boolean;
};

type CreateMemberForm = {
    name: string;
    email: string;
    password: string;
    job_title: string;
    joined_at: string;
    branch_id: string;
    department_id: string;
    manager_id: string;
    badges: string[];
};

type EditMemberForm = {
    name: string;
    job_title: string;
    joined_at: string;
    branch_id: string;
    department_id: string;
    manager_id: string;
};

type CreateBranchForm = {
    name: string;
    city: string;
};

type CreateDepartmentForm = {
    name: string;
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

const ASSIGNABLE_BADGES: { key: string; label: string }[] = [
    { key: 'EXECUTIVE', label: 'Executive / Boss' },
    { key: 'HR_ADMIN', label: 'HR Admin' },
    { key: 'ACCOUNTS', label: 'Accounts' },
    { key: 'OFFICE_ADMIN', label: 'Office Admin' },
    { key: 'TECH_HELPER', label: 'Tech Helper' },
    { key: 'IT_LEAD', label: 'IT Lead' },
];

function getInitials(name: string): string {
    return name
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() ?? '')
        .join('');
}

function parseIsoDate(iso?: string | null): Date | null {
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

function formatDateWord(iso?: string | null): string {
    if (!iso) return '—';
    const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
    if (!y || !m || !d) return iso;
    return `${String(d).padStart(2, '0')}/${MONTH_NAMES[m - 1] ?? ''}/${y}`;
}

function formatTenureShort(iso?: string | null): string | null {
    if (!iso) return null;
    const start = parseIsoDate(iso);
    if (!start) return null;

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
        return `${years} ${years === 1 ? 'yr' : 'yrs'} ${months} ${months === 1 ? 'mo' : 'mos'}`;
    }
    if (years > 0) return `${years} ${years === 1 ? 'yr' : 'yrs'}`;
    if (months > 0 && days > 0) {
        return `${months} ${months === 1 ? 'mo' : 'mos'} ${days} ${days === 1 ? 'day' : 'days'}`;
    }
    if (months > 0) return `${months} ${months === 1 ? 'mo' : 'mos'}`;
    return `${days} ${days === 1 ? 'day' : 'days'}`;
}

interface WordDatePickerProps {
    value: string;
    onChange: (isoDate: string) => void;
    placeholder?: string;
    bordered?: boolean;
}

function WordDatePicker({
    value,
    onChange,
    placeholder = 'DD/Month/YYYY',
    bordered = false,
}: WordDatePickerProps) {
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

    const currentYear = new Date().getFullYear();
    const yearOptions = Array.from({ length: 45 }, (_, idx) => currentYear + 2 - idx);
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
            <div className="flex items-center gap-1">
                <button
                    type="button"
                    onClick={() => setOpen((o) => !o)}
                    className={`flex w-full items-center justify-between rounded-xl bg-white px-3 py-2 text-left text-xs font-medium text-[#141416] focus:outline-none ${
                        bordered ? 'border border-neutral-200' : ''
                    }`}
                >
                    <span className={value ? 'text-[#141416]' : 'text-neutral-400'}>
                        {value ? formatDateWord(value) : placeholder}
                    </span>
                    <Calendar className="ml-2 h-3.5 w-3.5 shrink-0 text-[#4D515E]" />
                </button>
                {value && (
                    <button
                        type="button"
                        onClick={() => onChange('')}
                        title="Clear date"
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/85 text-[#4D515E] hover:bg-white"
                    >
                        <X className="h-3.5 w-3.5" />
                    </button>
                )}
            </div>

            {open && (
                <div className="absolute top-full left-0 z-50 mt-1.5 w-72 rounded-2xl border border-neutral-200 bg-white p-3 text-[#141416] shadow-2xl">
                    <div className="mb-2 flex items-center justify-between gap-1.5">
                        <button
                            type="button"
                            onClick={prevMonth}
                            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-[#141416] hover:bg-neutral-200"
                        >
                            <ChevronLeft className="h-3.5 w-3.5" />
                        </button>
                        <div className="flex items-center gap-1">
                            <select
                                value={viewMonth}
                                onChange={(e) => setViewMonth(Number(e.target.value))}
                                className="rounded-lg border border-neutral-200 bg-white px-1.5 py-1 text-[11px] font-bold text-[#141416]"
                            >
                                {MONTH_NAMES.map((mName, idx) => (
                                    <option key={mName} value={idx}>
                                        {mName}
                                    </option>
                                ))}
                            </select>
                            <select
                                value={viewYear}
                                onChange={(e) => setViewYear(Number(e.target.value))}
                                className="rounded-lg border border-neutral-200 bg-white px-1.5 py-1 text-[11px] font-bold text-[#141416]"
                            >
                                {yearOptions.map((yr) => (
                                    <option key={yr} value={yr}>
                                        {yr}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <button
                            type="button"
                            onClick={nextMonth}
                            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-[#141416] hover:bg-neutral-200"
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

export default function PeopleIndex({
    members = [],
    branches = [],
    departments = [],
    canManage = false,
}: PeoplePageProps) {
    const [editingMember, setEditingMember] = useState<MemberRecord | null>(null);
    const [savingEdit, setSavingEdit] = useState(false);
    const [previewMemberId, setPreviewMemberId] = useState<number | null>(null);

    const memberForm = useForm<CreateMemberForm>({
        name: '',
        email: '',
        password: '',
        job_title: '',
        joined_at: '',
        branch_id: '',
        department_id: '',
        manager_id: '',
        badges: [],
    });

    const editForm = useForm<EditMemberForm>({
        name: '',
        job_title: '',
        joined_at: '',
        branch_id: '',
        department_id: '',
        manager_id: '',
    });

    const branchForm = useForm<CreateBranchForm>({
        name: '',
        city: '',
    });

    const deptForm = useForm<CreateDepartmentForm>({
        name: '',
    });

    const openEditModal = (member: MemberRecord) => {
        setEditingMember(member);
        editForm.setData({
            name: member.user?.name ?? '',
            job_title: member.job_title ?? '',
            joined_at: member.joined_at ? member.joined_at.slice(0, 10) : '',
            branch_id: member.branch_id ? String(member.branch_id) : '',
            department_id: member.department_id ? String(member.department_id) : '',
            manager_id: member.manager_id ? String(member.manager_id) : '',
        });
    };

    const handleUpdateMember = (e: FormEvent) => {
        e.preventDefault();
        if (!editingMember) return;

        router.patch(
            `/people/${editingMember.id}`,
            {
                name: editForm.data.name,
                job_title: editForm.data.job_title,
                joined_at: editForm.data.joined_at === '' ? null : editForm.data.joined_at,
                branch_id:
                    editForm.data.branch_id === '' ? null : Number(editForm.data.branch_id),
                department_id:
                    editForm.data.department_id === ''
                        ? null
                        : Number(editForm.data.department_id),
                manager_id:
                    editForm.data.manager_id === '' ? null : Number(editForm.data.manager_id),
            },
            {
                preserveScroll: true,
                onStart: () => setSavingEdit(true),
                onFinish: () => setSavingEdit(false),
                onSuccess: () => setEditingMember(null),
            },
        );
    };

    const toggleFormBadge = (badge: string) => {
        const exists = memberForm.data.badges.includes(badge);
        memberForm.setData(
            'badges',
            exists
                ? memberForm.data.badges.filter((b) => b !== badge)
                : [...memberForm.data.badges, badge],
        );
    };

    const handleCreateMember = (e: FormEvent) => {
        e.preventDefault();
        memberForm.post('/people', {
            preserveScroll: true,
            onSuccess: () => memberForm.reset(),
        });
    };

    const handleCreateBranch = (e: FormEvent) => {
        e.preventDefault();
        branchForm.post('/org/branches', {
            preserveScroll: true,
            onSuccess: () => branchForm.reset(),
        });
    };

    const handleCreateDepartment = (e: FormEvent) => {
        e.preventDefault();
        deptForm.post('/org/departments', {
            preserveScroll: true,
            onSuccess: () => deptForm.reset(),
        });
    };

    const handleManagerChange = (memberId: number, managerIdValue: string) => {
        router.patch(
            `/people/${memberId}`,
            {
                manager_id: managerIdValue === '' ? null : Number(managerIdValue),
            },
            { preserveScroll: true },
        );
    };

    const handleToggleMemberBadge = (member: MemberRecord, badge: string) => {
        const current = member.badges ?? [];
        const next = current.includes(badge)
            ? current.filter((b) => b !== badge)
            : [...current, badge];

        router.patch(
            `/people/${member.id}`,
            { badges: next },
            { preserveScroll: true },
        );
    };

    return (
        <CorpoLayout activeNav="people">
            <Head title="People & Org" />

            {/* Header + Inline KPI Strip */}
            <section className="mb-6 flex flex-col justify-between gap-4 xl:flex-row xl:items-center">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight text-[#141416] sm:text-[34px] sm:leading-[1.12]">
                        People & Organization
                    </h1>
                </div>

                <div className="flex flex-wrap items-center gap-6">
                    <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white/75 text-[#141416] shadow-xs">
                            <Users className="h-4 w-4" />
                        </div>
                        <div>
                            <div className="flex items-center gap-2">
                                <span className="text-lg font-bold text-[#141416]">
                                    {members.length}
                                </span>
                                <span className="rounded-full bg-[#2563EB] px-2.5 py-0.5 text-[11px] font-semibold text-white">
                                    Active
                                </span>
                            </div>
                            <p className="text-xs text-[#646875]">Team Members</p>
                        </div>
                    </div>

                    <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white/75 text-[#141416] shadow-xs">
                            <Building2 className="h-4 w-4" />
                        </div>
                        <div>
                            <div className="flex items-center gap-2">
                                <span className="text-lg font-bold text-[#141416]">
                                    {branches.length}
                                </span>
                                <span className="rounded-full bg-[#4E92A6] px-2.5 py-0.5 text-[11px] font-semibold text-white">
                                    Offices
                                </span>
                            </div>
                            <p className="text-xs text-[#646875]">Branches</p>
                        </div>
                    </div>

                    <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white/75 text-[#141416] shadow-xs">
                            <Briefcase className="h-4 w-4" />
                        </div>
                        <div>
                            <div className="flex items-center gap-2">
                                <span className="text-lg font-bold text-[#141416]">
                                    {departments.length}
                                </span>
                                <span className="rounded-full bg-[#F0E14A] px-2.5 py-0.5 text-[11px] font-semibold text-[#141416]">
                                    Teams
                                </span>
                            </div>
                            <p className="text-xs text-[#646875]">Departments</p>
                        </div>
                    </div>
                </div>
            </section>

            {/* Admin Provisioning Row */}
            {canManage && (
                <div className="mb-6 grid grid-cols-1 gap-5 xl:grid-cols-12">
                    {/* Card 1: Create Boss / Employee Account */}
                    <section className="rounded-[28px] bg-[#2563EB] p-6 text-white shadow-[0_12px_32px_rgba(37,99,235,0.22)] xl:col-span-7">
                        <div className="mb-4 flex items-center justify-between">
                            <div>
                                <span className="rounded-full bg-white/20 px-3 py-1 text-[11px] font-semibold text-white">
                                    Provision Account
                                </span>
                                <h2 className="mt-2 text-lg font-bold">
                                    Add Boss or Employee
                                </h2>
                            </div>
                            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white/20">
                                <Plus className="h-5 w-5" />
                            </div>
                        </div>

                        <form onSubmit={handleCreateMember} className="space-y-3.5">
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                <div>
                                    <label className="mb-1 block text-xs font-medium text-blue-100">
                                        Full Name *
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        value={memberForm.data.name}
                                        onChange={(e) =>
                                            memberForm.setData('name', e.target.value)
                                        }
                                        placeholder="e.g. Tariqul Islam"
                                        className="w-full rounded-xl bg-white px-3.5 py-2 text-xs font-medium text-[#141416] placeholder:text-neutral-400 focus:outline-none"
                                    />
                                    {memberForm.errors.name && (
                                        <p className="mt-1 text-[11px] text-amber-200">
                                            {memberForm.errors.name}
                                        </p>
                                    )}
                                </div>

                                <div>
                                    <label className="mb-1 block text-xs font-medium text-blue-100">
                                        Work Email *
                                    </label>
                                    <input
                                        type="email"
                                        required
                                        value={memberForm.data.email}
                                        onChange={(e) =>
                                            memberForm.setData('email', e.target.value)
                                        }
                                        placeholder="tariq@company.com"
                                        className="w-full rounded-xl bg-white px-3.5 py-2 text-xs font-medium text-[#141416] placeholder:text-neutral-400 focus:outline-none"
                                    />
                                    {memberForm.errors.email && (
                                        <p className="mt-1 text-[11px] text-amber-200">
                                            {memberForm.errors.email}
                                        </p>
                                    )}
                                </div>

                                <div>
                                    <label className="mb-1 block text-xs font-medium text-blue-100">
                                        Temporary Password *
                                    </label>
                                    <input
                                        type="password"
                                        value={memberForm.data.password}
                                        onChange={(e) =>
                                            memberForm.setData('password', e.target.value)
                                        }
                                        placeholder="Min. 8 characters"
                                        className="w-full rounded-xl bg-white px-3.5 py-2 text-xs font-medium text-[#141416] placeholder:text-neutral-400 focus:outline-none"
                                    />
                                    {memberForm.errors.password && (
                                        <p className="mt-1 text-[11px] text-amber-200">
                                            {memberForm.errors.password}
                                        </p>
                                    )}
                                </div>

                                <div>
                                    <label className="mb-1 block text-xs font-medium text-blue-100">
                                        Job Title *
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        value={memberForm.data.job_title}
                                        onChange={(e) =>
                                            memberForm.setData('job_title', e.target.value)
                                        }
                                        placeholder="e.g. Senior Architect / HR Lead"
                                        className="w-full rounded-xl bg-white px-3.5 py-2 text-xs font-medium text-[#141416] placeholder:text-neutral-400 focus:outline-none"
                                    />
                                    {memberForm.errors.job_title && (
                                        <p className="mt-1 text-[11px] text-amber-200">
                                            {memberForm.errors.job_title}
                                        </p>
                                    )}
                                </div>
                            </div>

                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                                <div>
                                    <label className="mb-1 block text-xs font-medium text-blue-100">
                                        Joining Date
                                    </label>
                                    <WordDatePicker
                                        value={memberForm.data.joined_at}
                                        onChange={(iso) =>
                                            memberForm.setData('joined_at', iso)
                                        }
                                        placeholder="DD/Month/YYYY"
                                    />
                                </div>

                                <div>
                                    <label className="mb-1 block text-xs font-medium text-blue-100">
                                        Branch
                                    </label>
                                    <select
                                        value={memberForm.data.branch_id}
                                        onChange={(e) =>
                                            memberForm.setData('branch_id', e.target.value)
                                        }
                                        className="w-full rounded-xl bg-white px-3 py-2 text-xs font-medium text-[#141416] focus:outline-none"
                                    >
                                        <option value="">No Branch</option>
                                        {branches.map((b) => (
                                            <option key={b.id} value={b.id}>
                                                {b.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label className="mb-1 block text-xs font-medium text-blue-100">
                                        Department
                                    </label>
                                    <select
                                        value={memberForm.data.department_id}
                                        onChange={(e) =>
                                            memberForm.setData(
                                                'department_id',
                                                e.target.value,
                                            )
                                        }
                                        className="w-full rounded-xl bg-white px-3 py-2 text-xs font-medium text-[#141416] focus:outline-none"
                                    >
                                        <option value="">No Department</option>
                                        {departments.map((d) => (
                                            <option key={d.id} value={d.id}>
                                                {d.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label className="mb-1 block text-xs font-medium text-blue-100">
                                        Direct Manager
                                    </label>
                                    <select
                                        value={memberForm.data.manager_id}
                                        onChange={(e) =>
                                            memberForm.setData('manager_id', e.target.value)
                                        }
                                        className="w-full rounded-xl bg-white px-3 py-2 text-xs font-medium text-[#141416] focus:outline-none"
                                    >
                                        <option value="">No Manager</option>
                                        {members.map((m) => (
                                            <option key={m.id} value={m.id}>
                                                {m.user?.name ?? 'Member'} ({m.job_title})
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            {/* Role Badges / Special Hats */}
                            <div>
                                <span className="mb-1.5 block text-xs font-medium text-blue-100">
                                    Assign Special Hats (Role Badges)
                                </span>
                                <div className="flex flex-wrap gap-1.5">
                                    {ASSIGNABLE_BADGES.map((badge) => {
                                        const selected = memberForm.data.badges.includes(
                                            badge.key,
                                        );
                                        return (
                                            <button
                                                key={badge.key}
                                                type="button"
                                                onClick={() => toggleFormBadge(badge.key)}
                                                className={`flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                                                    selected
                                                        ? 'bg-[#F0E14A] text-[#141416]'
                                                        : 'bg-white/20 text-white hover:bg-white/30'
                                                }`}
                                            >
                                                {selected && <Check className="h-3 w-3" />}
                                                {badge.label}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            <div className="pt-1">
                                <button
                                    type="submit"
                                    disabled={memberForm.processing}
                                    className="inline-flex items-center gap-2 rounded-full bg-[#141416] px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-black/85 disabled:opacity-60"
                                >
                                    <Plus className="h-3.5 w-3.5" />
                                    {memberForm.processing
                                        ? 'Creating Account...'
                                        : 'Create Team Account'}
                                </button>
                            </div>
                        </form>
                    </section>

                    {/* Card 2: Branches & Departments Setup */}
                    <section className="flex flex-col justify-between rounded-[28px] bg-[#4E92A6] p-6 text-white shadow-[0_12px_32px_rgba(78,146,166,0.22)] xl:col-span-5">
                        <div>
                            <span className="rounded-full bg-white/20 px-3 py-1 text-[11px] font-semibold text-white">
                                Structure
                            </span>
                            <h2 className="mt-2 text-lg font-bold">
                                Branches & Departments
                            </h2>

                            {/* Add Branch Form */}
                            <form
                                onSubmit={handleCreateBranch}
                                className="mt-4 space-y-2 rounded-2xl bg-white/15 p-3.5"
                            >
                                <p className="text-xs font-semibold">Add Office / Site Branch</p>
                                <div className="flex flex-col gap-2 sm:flex-row">
                                    <input
                                        type="text"
                                        required
                                        value={branchForm.data.name}
                                        onChange={(e) =>
                                            branchForm.setData('name', e.target.value)
                                        }
                                        placeholder="Branch name (e.g. Uttara HQ)"
                                        className="flex-1 rounded-xl bg-white px-3 py-2 text-xs font-medium text-[#141416] placeholder:text-neutral-400 focus:outline-none"
                                    />
                                    <input
                                        type="text"
                                        value={branchForm.data.city}
                                        onChange={(e) =>
                                            branchForm.setData('city', e.target.value)
                                        }
                                        placeholder="City (Dhaka)"
                                        className="w-full rounded-xl bg-white px-3 py-2 text-xs font-medium text-[#141416] placeholder:text-neutral-400 focus:outline-none sm:w-28"
                                    />
                                    <button
                                        type="submit"
                                        disabled={branchForm.processing}
                                        className="rounded-xl bg-[#141416] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-black/85"
                                    >
                                        Add
                                    </button>
                                </div>
                                {branches.length > 0 && (
                                    <div className="flex flex-wrap gap-1.5 pt-1">
                                        {branches.map((b) => (
                                            <span
                                                key={b.id}
                                                className="rounded-full bg-white/25 px-2.5 py-0.5 text-[11px] font-medium"
                                            >
                                                {b.name}
                                                {b.city ? ` • ${b.city}` : ''}
                                            </span>
                                        ))}
                                    </div>
                                )}
                            </form>

                            {/* Add Department Form */}
                            <form
                                onSubmit={handleCreateDepartment}
                                className="mt-3.5 space-y-2 rounded-2xl bg-white/15 p-3.5"
                            >
                                <p className="text-xs font-semibold">Add Department</p>
                                <div className="flex gap-2">
                                    <input
                                        type="text"
                                        required
                                        value={deptForm.data.name}
                                        onChange={(e) =>
                                            deptForm.setData('name', e.target.value)
                                        }
                                        placeholder="e.g. Architecture, Steel Ops, Accounts"
                                        className="flex-1 rounded-xl bg-white px-3 py-2 text-xs font-medium text-[#141416] placeholder:text-neutral-400 focus:outline-none"
                                    />
                                    <button
                                        type="submit"
                                        disabled={deptForm.processing}
                                        className="rounded-xl bg-[#141416] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-black/85"
                                    >
                                        Add
                                    </button>
                                </div>
                                {departments.length > 0 && (
                                    <div className="flex flex-wrap gap-1.5 pt-1">
                                        {departments.map((d) => (
                                            <span
                                                key={d.id}
                                                className="rounded-full bg-white/25 px-2.5 py-0.5 text-[11px] font-medium"
                                            >
                                                {d.name}
                                            </span>
                                        ))}
                                    </div>
                                )}
                            </form>
                        </div>
                    </section>
                </div>
            )}

            {/* Card 3: Team Directory */}
            <section className="rounded-[28px] border border-white/75 bg-white/55 p-6 shadow-[0_8px_32px_rgba(20,20,22,0.04)] backdrop-blur-xl">
                <div className="mb-4 flex items-center justify-between">
                    <div>
                        <h2 className="text-base font-bold text-[#141416]">
                            Team Directory
                        </h2>
                        {canManage && (
                            <p className="text-xs text-[#646875]">
                                Click Edit on any row to update profile details or joining date, or
                                toggle managers and role badges directly.
                            </p>
                        )}
                    </div>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/80 px-3 py-1 text-xs font-semibold text-[#141416]">
                        <Shield className="h-3.5 w-3.5 text-[#2563EB]" />
                        {members.length} {members.length === 1 ? 'Member' : 'Members'}
                    </span>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full min-w-[880px] border-collapse text-left">
                        <thead>
                            <tr className="border-b border-neutral-200/70 text-[11px] font-semibold tracking-wide text-[#646875] uppercase">
                                <th className="pb-3">Name</th>
                                <th className="pb-3">Role</th>
                                <th className="pb-3">Tenure</th>
                                <th className="pb-3">Direct Manager</th>
                                {canManage && <th className="pb-3 text-right">Action</th>}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-neutral-200/50 text-xs">
                            {members.map((member) => {
                                const badges = member.badges ?? [];
                                const isOwner = badges.includes('ORG_OWNER');
                                const memberName = member.user?.name ?? 'Team Member';
                                const tenure = formatTenureShort(member.joined_at);

                                return (
                                    <tr key={member.id} className="align-top">
                                        {/* Name & Email */}
                                        <td className="py-3.5 pr-4">
                                            <button
                                                type="button"
                                                onClick={() => setPreviewMemberId(member.id)}
                                                className="group flex items-center gap-3 text-left focus:outline-none"
                                            >
                                                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#141416] text-xs font-bold text-white transition group-hover:bg-[#2563EB]">
                                                    {getInitials(memberName)}
                                                </div>
                                                <div>
                                                    <p className="font-bold text-[#141416] group-hover:text-[#2563EB] group-hover:underline">
                                                        {memberName}
                                                    </p>
                                                    <p className="text-[11px] text-[#646875]">
                                                        {member.user?.email ?? ''}
                                                    </p>
                                                </div>
                                            </button>
                                        </td>

                                        {/* Role & Formatted Active Hats */}
                                        <td className="py-3.5 pr-4">
                                            <p className="font-semibold text-[#141416]">
                                                {member.job_title}
                                            </p>
                                            <div className="mt-1 flex flex-wrap gap-1">
                                                {member.branch && (
                                                    <span className="rounded-full bg-white/85 px-2 py-0.5 text-[10px] font-medium text-[#4D515E]">
                                                        {member.branch.name}
                                                    </span>
                                                )}
                                                {member.department && (
                                                    <span className="rounded-full bg-[#2563EB]/10 px-2 py-0.5 text-[10px] font-semibold text-[#2563EB]">
                                                        {member.department.name}
                                                    </span>
                                                )}
                                                
                                            </div>
                                            {(() => { const raw = [...(isOwner ? ["ORG_OWNER"] : []), ...badges.filter(b => b !== "ORG_OWNER")]; const filtered = raw.map(b => formatRoleBadge(b)).filter(l => l && l.toLowerCase() !== member.job_title?.toLowerCase()); if (filtered.length === 0) return null; return <p className="mt-1 text-[11px] font-medium text-[#646875]">{filtered.join(" & ")}</p>; })()}
                                        </td>

                                        {/* Dedicated Tenure Column */}
                                        <td className="py-3.5 pr-4">
                                            {tenure ? (
                                                <div className="space-y-0.5">
                                                    <p className="inline-flex items-center gap-1 font-semibold text-[#141416]">
                                                        <Award className="h-3 w-3 text-[#4E92A6]" />
                                                        <span>{tenure}</span>
                                                    </p>
                                                    <p className="text-[11px] text-[#646875]">
                                                        {formatDateWord(member.joined_at)}
                                                    </p>
                                                </div>
                                            ) : (
                                                <span className="text-[#646875]">—</span>
                                            )}
                                        </td>

                                        {/* Direct Manager Dropdown */}
                                        <td className="py-3.5 pr-4">
                                            {canManage ? (
                                                <select
                                                    value={member.manager_id ?? ''}
                                                    onChange={(e) =>
                                                        handleManagerChange(
                                                            member.id,
                                                            e.target.value,
                                                        )
                                                    }
                                                    className="rounded-xl border border-white/80 bg-white/85 px-2.5 py-1.5 text-xs font-medium text-[#141416] shadow-2xs focus:outline-none"
                                                >
                                                    <option value="">No Manager</option>
                                                    {members
                                                        .filter((m) => m.id !== member.id)
                                                        .map((m) => (
                                                            <option key={m.id} value={m.id}>
                                                                {m.user?.name ?? 'Member'}
                                                            </option>
                                                        ))}
                                                </select>
                                            ) : (
                                                <span className="font-medium text-[#141416]">
                                                    {member.manager?.user?.name ?? '—'}
                                                </span>
                                            )}
                                        </td>

                                        {/* Edit Button */}
                                        {canManage && (
                                            <td className="py-3.5 text-right">
                                                <button
                                                    type="button"
                                                    onClick={() => openEditModal(member)}
                                                    className="inline-flex items-center gap-1 rounded-full border border-white/80 bg-white/85 px-3 py-1.5 text-[11px] font-semibold text-[#141416] shadow-2xs transition hover:bg-[#141416] hover:text-white"
                                                >
                                                    <Pencil className="h-3 w-3" />
                                                    Edit
                                                </button>
                                            </td>
                                        )}
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </section>

            {/* Edit Member Modal */}
            {editingMember && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-xs">
                    <div className="w-full max-w-md rounded-[28px] border border-white/80 bg-white/95 p-6 text-[#141416] shadow-2xl">
                        <div className="mb-4 flex items-center justify-between">
                            <div>
                                <span className="rounded-full bg-[#2563EB]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#2563EB]">
                                    Edit Profile
                                </span>
                                <h3 className="mt-1 text-lg font-bold">
                                    {editingMember.user?.name ?? 'Team Member'}
                                </h3>
                            </div>
                            <button
                                type="button"
                                onClick={() => setEditingMember(null)}
                                className="flex h-8 w-8 items-center justify-center rounded-full bg-neutral-100 text-[#4D515E] hover:bg-neutral-200"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <form onSubmit={handleUpdateMember} className="space-y-3.5">
                            <div>
                                <label className="mb-1 block text-xs font-semibold text-[#4D515E]">
                                    Full Name
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={editForm.data.name}
                                    onChange={(e) => editForm.setData('name', e.target.value)}
                                    className="w-full rounded-xl border border-neutral-200 bg-white px-3.5 py-2 text-xs font-medium text-[#141416] focus:outline-none"
                                />
                            </div>

                            <div>
                                <label className="mb-1 block text-xs font-semibold text-[#4D515E]">
                                    Job Title
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={editForm.data.job_title}
                                    onChange={(e) =>
                                        editForm.setData('job_title', e.target.value)
                                    }
                                    className="w-full rounded-xl border border-neutral-200 bg-white px-3.5 py-2 text-xs font-medium text-[#141416] focus:outline-none"
                                />
                            </div>

                            <div>
                                <label className="mb-1 block text-xs font-semibold text-[#4D515E]">
                                    Joining Date (Used to calculate company tenure)
                                </label>
                                <WordDatePicker
                                    bordered
                                    value={editForm.data.joined_at}
                                    onChange={(iso) => editForm.setData('joined_at', iso)}
                                    placeholder="DD/Month/YYYY"
                                />
                            </div>

                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                <div>
                                    <label className="mb-1 block text-xs font-semibold text-[#4D515E]">
                                        Branch
                                    </label>
                                    <select
                                        value={editForm.data.branch_id}
                                        onChange={(e) =>
                                            editForm.setData('branch_id', e.target.value)
                                        }
                                        className="w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs font-medium text-[#141416] focus:outline-none"
                                    >
                                        <option value="">No Branch</option>
                                        {branches.map((b) => (
                                            <option key={b.id} value={b.id}>
                                                {b.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label className="mb-1 block text-xs font-semibold text-[#4D515E]">
                                        Department
                                    </label>
                                    <select
                                        value={editForm.data.department_id}
                                        onChange={(e) =>
                                            editForm.setData('department_id', e.target.value)
                                        }
                                        className="w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs font-medium text-[#141416] focus:outline-none"
                                    >
                                        <option value="">No Department</option>
                                        {departments.map((d) => (
                                            <option key={d.id} value={d.id}>
                                                {d.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            <div>
                                <label className="mb-1 block text-xs font-semibold text-[#4D515E]">
                                    Direct Manager
                                </label>
                                <select
                                    value={editForm.data.manager_id}
                                    onChange={(e) =>
                                        editForm.setData('manager_id', e.target.value)
                                    }
                                    className="w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs font-medium text-[#141416] focus:outline-none"
                                >
                                    <option value="">No Manager (Top Level)</option>
                                    {members
                                        .filter((m) => m.id !== editingMember.id)
                                        .map((m) => (
                                            <option key={m.id} value={m.id}>
                                                {m.user?.name ?? 'Member'} ({m.job_title})
                                            </option>
                                        ))}
                                </select>
                            </div>

                            <div className="flex justify-end gap-2 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setEditingMember(null)}
                                    className="rounded-full bg-neutral-100 px-4 py-2 text-xs font-semibold text-[#4D515E] hover:bg-neutral-200"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={savingEdit}
                                    className="rounded-full bg-[#141416] px-5 py-2 text-xs font-semibold text-white hover:bg-black/85 disabled:opacity-60"
                                >
                                    {savingEdit ? 'Saving...' : 'Save Changes'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
            {/* Member Preview Modal */}
            <MemberPreviewModal
                memberId={previewMemberId}
                onClose={() => setPreviewMemberId(null)}
                onSelectMember={(id) => setPreviewMemberId(id)}
                secondaryLabel="Close"
            />
        </CorpoLayout>
    );
}