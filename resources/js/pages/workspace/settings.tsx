import CorpoLayout from '@/layouts/corpo-layout';
import { Head, Link, router, useForm } from '@inertiajs/react';
import {
    ArrowUpRight,
    Briefcase,
    Building2,
    Calendar,
    Check,
    Clock,
    FileBadge,
    Globe,
    Image as ImageIcon,
    Mail,
    MapPin,
    Phone,
    Shield,
    Trash2,
    Upload,
    Users,
} from 'lucide-react';
import { type FormEvent, useRef, useState } from 'react';

type WorkspaceData = {
    id: number;
    name: string;
    slug: string;
    tagline: string | null;
    logo_url: string | null;
    address: string | null;
    phone: string | null;
    email: string | null;
    website: string | null;
    registration_number: string | null;
    signatory_name: string | null;
    signatory_title: string | null;
    weekend_days: string[];
    default_duty_start: string;
    default_duty_end: string;
    default_duty_hours: number;
    sandwich_leave_enabled: boolean;
};

type SettingsPageProps = {
    workspace: WorkspaceData;
    counts?: {
        members: number;
        branches: number;
        departments: number;
    };
    canManage?: boolean;
};

type SettingsFormData = {
    name: string;
    slug: string;
    tagline: string;
    address: string;
    phone: string;
    email: string;
    website: string;
    registration_number: string;
    signatory_name: string;
    signatory_title: string;
    logo: File | null;
};

export default function WorkspaceSettings({
    workspace,
    counts = { members: 1, branches: 0, departments: 0 },
    canManage = false,
}: SettingsPageProps) {
    const [savedBanner, setSavedBanner] = useState(false);
    const [localPreview, setLocalPreview] = useState<string | null>(null);
    const logoInputRef = useRef<HTMLInputElement | null>(null);

    const form = useForm<SettingsFormData>({
        name: workspace.name ?? '',
        slug: workspace.slug ?? '',
        tagline: workspace.tagline ?? '',
        address: workspace.address ?? '',
        phone: workspace.phone ?? '',
        email: workspace.email ?? '',
        website: workspace.website ?? '',
        registration_number: workspace.registration_number ?? '',
        signatory_name: workspace.signatory_name ?? '',
        signatory_title: workspace.signatory_title ?? '',
        logo: null,
    });

    const previewLogoSrc = localPreview ?? workspace.logo_url;

    const handleLogoSelected = (file: File | null) => {
        form.setData('logo', file);
        if (file) {
            setLocalPreview(URL.createObjectURL(file));
        } else {
            setLocalPreview(null);
        }
    };

    const handleSave = (e: FormEvent) => {
        e.preventDefault();
        setSavedBanner(false);
        form.post('/workspace/settings', {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                form.setData('logo', null);
                setLocalPreview(null);
                if (logoInputRef.current) {
                    logoInputRef.current.value = '';
                }
                setSavedBanner(true);
                window.setTimeout(() => setSavedBanner(false), 3000);
            },
        });
    };

    const handleRemoveLogo = () => {
        if (!window.confirm('Remove the workspace logo?')) return;
        router.delete('/workspace/settings/logo', {
            preserveScroll: true,
            onSuccess: () => {
                setLocalPreview(null);
                form.setData('logo', null);
            },
        });
    };

    const weekendLabel =
        workspace.weekend_days.length > 0
            ? workspace.weekend_days
                  .map((d) => d.charAt(0).toUpperCase() + d.slice(1, 3))
                  .join(', ')
            : 'None (7-day)';

    return (
        <CorpoLayout activeNav="settings">
            <Head title="Workspace Settings" />

            {/* Header Row */}
            <section className="mb-6 flex flex-col justify-between gap-4 xl:flex-row xl:items-center">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight text-[#141416] sm:text-[34px] sm:leading-[1.12]">
                        Workspace Settings
                    </h1>
                    <p className="mt-1 text-xs text-[#646875]">
                        Company identity, branding logo, and official letterhead used on printable
                        HR documents.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    {savedBanner && (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3.5 py-1.5 text-xs font-semibold text-emerald-800">
                            <Check className="h-3.5 w-3.5" />
                            Settings saved
                        </span>
                    )}
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/75 px-3.5 py-1.5 text-xs font-semibold text-[#141416] shadow-2xs">
                        <Shield className="h-3.5 w-3.5 text-[#2563EB]" />
                        {canManage ? 'Admin Edit Access' : 'Read-Only View'}
                    </span>
                </div>
            </section>

            <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
                {/* Left Column (8 cols): Editable Form */}
                <form onSubmit={handleSave} className="space-y-5 xl:col-span-8">
                    {/* Card 1: Workspace Identity & Logo */}
                    <section className="rounded-[28px] bg-[#2563EB] p-6 text-white shadow-[0_12px_32px_rgba(37,99,235,0.22)]">
                        <div className="flex items-center justify-between">
                            <span className="rounded-full bg-white/20 px-3 py-1 text-[11px] font-semibold">
                                Brand & Identity
                            </span>
                            <Building2 className="h-5 w-5" />
                        </div>
                        <h2 className="mt-2 text-xl font-bold">Company Name & Logo</h2>

                        {/* Logo Upload Row */}
                        <div className="mt-4 flex flex-wrap items-center gap-4 rounded-2xl bg-white/15 p-4">
                            <div className="corpo-logo-box flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-white shadow-sm">
                                {previewLogoSrc ? (
                                    <img
                                        src={previewLogoSrc}
                                        alt={workspace.name}
                                        className="h-full w-full object-contain p-1.5"
                                    />
                                ) : (
                                    <Briefcase className="h-7 w-7 text-[#141416]" />
                                )}
                            </div>
                            <div className="min-w-0 flex-1">
                                <p className="text-xs font-bold">Workspace Logo</p>
                                <p className="mt-0.5 text-[11px] text-blue-100">
                                    Shown in the top navbar pill and Official Letterhead (PNG,
                                    JPG, WEBP, or SVG, max 3MB).
                                </p>
                                {canManage && (
                                    <div className="mt-2.5 flex flex-wrap items-center gap-2">
                                        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#F0E14A] px-3.5 py-1.5 text-[11px] font-bold text-[#141416] transition hover:brightness-95">
                                            <Upload className="h-3.5 w-3.5" />
                                            <span>
                                                {form.data.logo
                                                    ? form.data.logo.name
                                                    : 'Upload Logo'}
                                            </span>
                                            <input
                                                ref={logoInputRef}
                                                type="file"
                                                accept=".png,.jpg,.jpeg,.webp,.svg"
                                                onChange={(e) =>
                                                    handleLogoSelected(
                                                        e.target.files?.[0] ?? null,
                                                    )
                                                }
                                                className="hidden"
                                            />
                                        </label>
                                        {workspace.logo_url && (
                                            <button
                                                type="button"
                                                onClick={handleRemoveLogo}
                                                className="inline-flex items-center gap-1 rounded-full bg-white/20 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-red-500/80"
                                            >
                                                <Trash2 className="h-3 w-3" />
                                                Remove
                                            </button>
                                        )}
                                    </div>
                                )}
                                {form.errors.logo && (
                                    <p className="mt-1 text-[11px] text-amber-200">
                                        {form.errors.logo}
                                    </p>
                                )}
                            </div>
                        </div>

                        <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                            <div>
                                <label className="mb-1 block text-xs font-medium text-blue-100">
                                    Company / Workspace Name *
                                </label>
                                <input
                                    type="text"
                                    required
                                    disabled={!canManage}
                                    value={form.data.name}
                                    onChange={(e) => form.setData('name', e.target.value)}
                                    placeholder="e.g. Task Design & Consultancy"
                                    className="w-full rounded-xl bg-white px-3.5 py-2 text-xs font-semibold text-[#141416] placeholder:text-neutral-400 focus:outline-none disabled:opacity-80"
                                />
                                {form.errors.name && (
                                    <p className="mt-1 text-[11px] text-amber-200">
                                        {form.errors.name}
                                    </p>
                                )}
                            </div>

                            <div>
                                <label className="mb-1 block text-xs font-medium text-blue-100">
                                    Workspace Handle (@slug) *
                                </label>
                                <div className="flex items-center rounded-xl bg-white px-3 py-2 text-xs text-[#141416]">
                                    <span className="mr-1 font-bold text-[#646875]">@</span>
                                    <input
                                        type="text"
                                        required
                                        disabled={!canManage}
                                        value={form.data.slug}
                                        onChange={(e) =>
                                            form.setData(
                                                'slug',
                                                e.target.value
                                                    .toLowerCase()
                                                    .replace(/[^a-z0-9-]/g, '-'),
                                            )
                                        }
                                        placeholder="task-design"
                                        className="w-full bg-transparent font-mono font-semibold text-[#141416] focus:outline-none disabled:opacity-80"
                                    />
                                </div>
                                {form.errors.slug && (
                                    <p className="mt-1 text-[11px] text-amber-200">
                                        {form.errors.slug}
                                    </p>
                                )}
                            </div>

                            <div className="sm:col-span-2">
                                <label className="mb-1 block text-xs font-medium text-blue-100">
                                    Short Tagline / Industry (Optional)
                                </label>
                                <input
                                    type="text"
                                    disabled={!canManage}
                                    value={form.data.tagline}
                                    onChange={(e) => form.setData('tagline', e.target.value)}
                                    placeholder="e.g. Architectural, Engineering & Construction Consultancy"
                                    className="w-full rounded-xl bg-white px-3.5 py-2 text-xs font-medium text-[#141416] placeholder:text-neutral-400 focus:outline-none disabled:opacity-80"
                                />
                            </div>
                        </div>
                    </section>

                    {/* Card 2: Official Letterhead & Contact Details */}
                    <section className="rounded-[28px] border border-white/75 bg-white/60 p-6 shadow-[0_8px_32px_rgba(20,20,22,0.04)] backdrop-blur-xl">
                        <div className="mb-4 flex items-center justify-between">
                            <div>
                                <h2 className="text-base font-bold text-[#141416]">
                                    Official Letterhead & Signatory
                                </h2>
                                <p className="text-xs text-[#646875]">
                                    Automatically appears on issued NOCs, Employment Certificates,
                                    and Experience Letters.
                                </p>
                            </div>
                            <FileBadge className="h-5 w-5 text-[#4E92A6]" />
                        </div>

                        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                            <div className="sm:col-span-2">
                                <label className="mb-1 block text-xs font-semibold text-[#4D515E]">
                                    Registered Office Address
                                </label>
                                <input
                                    type="text"
                                    disabled={!canManage}
                                    value={form.data.address}
                                    onChange={(e) => form.setData('address', e.target.value)}
                                    placeholder="e.g. House 12, Road 5, Sector 11, Uttara, Dhaka-1230"
                                    className="w-full rounded-xl border border-neutral-200 bg-white px-3.5 py-2 text-xs font-medium text-[#141416] focus:outline-none disabled:bg-neutral-50"
                                />
                            </div>

                            <div>
                                <label className="mb-1 block text-xs font-semibold text-[#4D515E]">
                                    Official Phone
                                </label>
                                <input
                                    type="text"
                                    disabled={!canManage}
                                    value={form.data.phone}
                                    onChange={(e) => form.setData('phone', e.target.value)}
                                    placeholder="+880 1XXX-XXXXXX"
                                    className="w-full rounded-xl border border-neutral-200 bg-white px-3.5 py-2 text-xs font-medium text-[#141416] focus:outline-none disabled:bg-neutral-50"
                                />
                            </div>

                            <div>
                                <label className="mb-1 block text-xs font-semibold text-[#4D515E]">
                                    Official Email
                                </label>
                                <input
                                    type="email"
                                    disabled={!canManage}
                                    value={form.data.email}
                                    onChange={(e) => form.setData('email', e.target.value)}
                                    placeholder="hr@company.com"
                                    className="w-full rounded-xl border border-neutral-200 bg-white px-3.5 py-2 text-xs font-medium text-[#141416] focus:outline-none disabled:bg-neutral-50"
                                />
                                {form.errors.email && (
                                    <p className="mt-1 text-[11px] text-red-600">
                                        {form.errors.email}
                                    </p>
                                )}
                            </div>

                            <div>
                                <label className="mb-1 block text-xs font-semibold text-[#4D515E]">
                                    Company Website
                                </label>
                                <input
                                    type="text"
                                    disabled={!canManage}
                                    value={form.data.website}
                                    onChange={(e) => form.setData('website', e.target.value)}
                                    placeholder="https://company.com"
                                    className="w-full rounded-xl border border-neutral-200 bg-white px-3.5 py-2 text-xs font-medium text-[#141416] focus:outline-none disabled:bg-neutral-50"
                                />
                            </div>

                            <div>
                                <label className="mb-1 block text-xs font-semibold text-[#4D515E]">
                                    Trade License / BIN / TIN (Optional)
                                </label>
                                <input
                                    type="text"
                                    disabled={!canManage}
                                    value={form.data.registration_number}
                                    onChange={(e) =>
                                        form.setData('registration_number', e.target.value)
                                    }
                                    placeholder="e.g. TRAD/DNCC/000123/2026"
                                    className="w-full rounded-xl border border-neutral-200 bg-white px-3.5 py-2 text-xs font-medium text-[#141416] focus:outline-none disabled:bg-neutral-50"
                                />
                            </div>

                            <div>
                                <label className="mb-1 block text-xs font-semibold text-[#4D515E]">
                                    Authorized Signatory Name
                                </label>
                                <input
                                    type="text"
                                    disabled={!canManage}
                                    value={form.data.signatory_name}
                                    onChange={(e) =>
                                        form.setData('signatory_name', e.target.value)
                                    }
                                    placeholder="e.g. Shafin Ahmed"
                                    className="w-full rounded-xl border border-neutral-200 bg-white px-3.5 py-2 text-xs font-medium text-[#141416] focus:outline-none disabled:bg-neutral-50"
                                />
                            </div>

                            <div>
                                <label className="mb-1 block text-xs font-semibold text-[#4D515E]">
                                    Authorized Signatory Title
                                </label>
                                <input
                                    type="text"
                                    disabled={!canManage}
                                    value={form.data.signatory_title}
                                    onChange={(e) =>
                                        form.setData('signatory_title', e.target.value)
                                    }
                                    placeholder="e.g. Managing Director / Head of HR"
                                    className="w-full rounded-xl border border-neutral-200 bg-white px-3.5 py-2 text-xs font-medium text-[#141416] focus:outline-none disabled:bg-neutral-50"
                                />
                            </div>
                        </div>

                        {canManage && (
                            <div className="mt-5 flex items-center justify-end gap-3 border-t border-neutral-200/70 pt-4">
                                <button
                                    type="submit"
                                    disabled={form.processing}
                                    className="inline-flex items-center gap-2 rounded-full bg-[#141416] px-6 py-2.5 text-xs font-semibold text-white transition hover:bg-black/85 disabled:opacity-60"
                                >
                                    <Check className="h-4 w-4" />
                                    {form.processing ? 'Saving Settings...' : 'Save Workspace Settings'}
                                </button>
                            </div>
                        )}
                    </section>
                </form>

                {/* Right Column (4 cols): Live Letterhead Preview & Policy Shortcuts */}
                <div className="space-y-5 xl:col-span-4">
                    {/* Live Letterhead Preview Card */}
                    <section className="rounded-[28px] border border-white/75 bg-white/75 p-6 shadow-[0_8px_32px_rgba(20,20,22,0.04)] backdrop-blur-xl">
                        <div className="mb-3 flex items-center justify-between">
                            <span className="text-xs font-bold text-[#141416]">
                                Live Letterhead Preview
                            </span>
                            <ImageIcon className="h-4 w-4 text-[#2563EB]" />
                        </div>

                        <div className="rounded-2xl border border-neutral-200 bg-white p-4 text-xs shadow-2xs">
                            <div className="flex items-start gap-3 border-b border-neutral-200 pb-3">
                                <div className="corpo-logo-box flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#141416] text-white">
                                    {previewLogoSrc ? (
                                        <img
                                            src={previewLogoSrc}
                                            alt="Logo preview"
                                            className="h-full w-full bg-white object-contain p-1"
                                        />
                                    ) : (
                                        <Briefcase className="h-5 w-5" />
                                    )}
                                </div>
                                <div className="min-w-0">
                                    <p className="truncate text-sm font-bold text-[#141416]">
                                        {form.data.name || 'Workspace Name'}
                                    </p>
                                    {form.data.tagline && (
                                        <p className="text-[11px] text-[#646875]">
                                            {form.data.tagline}
                                        </p>
                                    )}
                                </div>
                            </div>

                            <div className="mt-3 space-y-1.5 text-[11px] text-[#4D515E]">
                                {form.data.address && (
                                    <p className="flex items-start gap-1.5">
                                        <MapPin className="mt-0.5 h-3 w-3 shrink-0 text-[#646875]" />
                                        <span>{form.data.address}</span>
                                    </p>
                                )}
                                {(form.data.phone || form.data.email) && (
                                    <p className="flex flex-wrap items-center gap-3">
                                        {form.data.phone && (
                                            <span className="inline-flex items-center gap-1">
                                                <Phone className="h-3 w-3 text-[#646875]" />
                                                {form.data.phone}
                                            </span>
                                        )}
                                        {form.data.email && (
                                            <span className="inline-flex items-center gap-1">
                                                <Mail className="h-3 w-3 text-[#646875]" />
                                                {form.data.email}
                                            </span>
                                        )}
                                    </p>
                                )}
                                {form.data.website && (
                                    <p className="flex items-center gap-1.5">
                                        <Globe className="h-3 w-3 shrink-0 text-[#646875]" />
                                        <span>{form.data.website}</span>
                                    </p>
                                )}
                                {form.data.registration_number && (
                                    <p className="font-mono text-[10px] text-[#646875]">
                                        Reg: {form.data.registration_number}
                                    </p>
                                )}
                            </div>

                            <div className="mt-4 border-t border-dashed border-neutral-200 pt-3 text-[11px]">
                                <p className="font-bold text-[#141416]">
                                    {form.data.signatory_name || 'Authorized Signatory'}
                                </p>
                                <p className="text-[#646875]">
                                    {form.data.signatory_title || form.data.name || 'Management'}
                                </p>
                            </div>
                        </div>
                    </section>

                    {/* Connected Policy Summary Card */}
                    <section className="rounded-[28px] bg-[#4E92A6] p-6 text-white shadow-[0_12px_32px_rgba(78,146,166,0.22)]">
                        <span className="rounded-full bg-white/20 px-3 py-1 text-[11px] font-semibold">
                            Active Rules & Structure
                        </span>
                        <h2 className="mt-2 text-lg font-bold">Workspace Snapshot</h2>

                        <div className="mt-4 space-y-2.5 text-xs">
                            <div className="flex items-center justify-between rounded-xl bg-white/15 px-3.5 py-2.5">
                                <span className="inline-flex items-center gap-2 text-teal-50">
                                    <Clock className="h-3.5 w-3.5" /> Default Duty
                                </span>
                                <span className="font-bold">
                                    {workspace.default_duty_start} – {workspace.default_duty_end} (
                                    {workspace.default_duty_hours}h)
                                </span>
                            </div>
                            <div className="flex items-center justify-between rounded-xl bg-white/15 px-3.5 py-2.5">
                                <span className="inline-flex items-center gap-2 text-teal-50">
                                    <Calendar className="h-3.5 w-3.5" /> Weekends
                                </span>
                                <span className="font-bold">{weekendLabel}</span>
                            </div>
                            <div className="flex items-center justify-between rounded-xl bg-white/15 px-3.5 py-2.5">
                                <span className="text-teal-50">Sandwich Leave Rule</span>
                                <span className="rounded-full bg-[#F0E14A] px-2.5 py-0.5 text-[10px] font-bold text-[#141416]">
                                    {workspace.sandwich_leave_enabled ? 'ON' : 'OFF'}
                                </span>
                            </div>
                            <div className="flex items-center justify-between rounded-xl bg-white/15 px-3.5 py-2.5">
                                <span className="inline-flex items-center gap-2 text-teal-50">
                                    <Users className="h-3.5 w-3.5" /> Org Structure
                                </span>
                                <span className="font-bold">
                                    {counts.members} Staff • {counts.branches} Branches •{' '}
                                    {counts.departments} Depts
                                </span>
                            </div>
                        </div>

                        <div className="mt-4 flex flex-wrap gap-2">
                            <Link
                                href="/leave"
                                className="inline-flex items-center gap-1 rounded-full bg-[#141416] px-3.5 py-2 text-[11px] font-semibold text-white hover:bg-black/85"
                            >
                                Leave & Duty Rules <ArrowUpRight className="h-3 w-3" />
                            </Link>
                            <Link
                                href="/people"
                                className="inline-flex items-center gap-1 rounded-full bg-white/20 px-3.5 py-2 text-[11px] font-semibold text-white hover:bg-white/30"
                            >
                                Branches & Team <ArrowUpRight className="h-3 w-3" />
                            </Link>
                        </div>
                    </section>
                </div>
            </div>
        </CorpoLayout>
    );
}