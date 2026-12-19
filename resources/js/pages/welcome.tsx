import AppLogoIcon from '@/components/app-logo-icon';
import { Head, Link, usePage } from '@inertiajs/react';
import {
    ArrowRight,
    ArrowUpRight,
    Calendar,
    CheckCircle2,
    FileText,
    LifeBuoy,
    MapPin,
    Megaphone,
    Receipt,
    ShieldCheck,
    Sparkles,
    Users,
} from 'lucide-react';

type WelcomeSharedProps = {
    auth?: {
        user?: {
            id: number;
            name: string;
            email: string;
        } | null;
    };
    activeOrg?: {
        name: string;
        slug: string;
    } | null;
    [key: string]: unknown;
};

const MODULE_CARDS = [
    {
        tag: 'Organization',
        title: 'People & Org',
        description: 'Employee directory, branches, departments, tenure tracking, and role badges.',
        metric: 'Multi-branch',
        icon: Users,
        bg: 'bg-[#141416] text-white',
        muted: 'text-neutral-300',
        badge: 'bg-white/15 text-white',
    },
    {
        tag: 'Time Off & Shifts',
        title: 'Leave & Duty Hub',
        description: 'Custom leave quotas, working-day math, holiday calendar, and manager approvals.',
        metric: 'Auto-calculated',
        icon: Calendar,
        bg: 'bg-[#4E92A6] text-white',
        muted: 'text-teal-50/90',
        badge: 'bg-white/20 text-white',
    },
    {
        tag: 'Field Operations',
        title: 'Site Check-Ins',
        description: 'PDPO 2025 consent-only GPS visits with site photo proof and CHK- reference IDs.',
        metric: 'Zero background GPS',
        icon: MapPin,
        bg: 'bg-[#F0E14A] text-[#141416]',
        muted: 'text-[#141416]/75',
        badge: 'bg-[#141416]/10 text-[#141416]',
    },
    {
        tag: 'Finance',
        title: 'BDT TA/DA Claims',
        description: 'Itemized travel & meal claims, voucher uploads, and one-tap autofill from site visits.',
        metric: '৳ BDT Ready',
        icon: Receipt,
        bg: 'bg-[#2563EB] text-white',
        muted: 'text-blue-100',
        badge: 'bg-white/20 text-white',
    },
    {
        tag: 'HR Documents',
        title: 'Official Letters',
        description: 'Bilingual EN / বাংলা NOCs, salary & experience letters on your company letterhead.',
        metric: 'EN / বাংলা + Ref',
        icon: FileText,
        bg: 'bg-white/80 text-[#141416] border border-white/85',
        muted: 'text-[#646875]',
        badge: 'bg-neutral-900/5 text-[#141416]',
    },
    {
        tag: 'Broadcast & Desk',
        title: 'Notices & Help Desk',
        description: 'Pinned circulars with read receipts, IT/admin ticketing, and anonymous Speak Up.',
        metric: 'Live receipts',
        icon: Megaphone,
        bg: 'bg-white/80 text-[#141416] border border-white/85',
        muted: 'text-[#646875]',
        badge: 'bg-neutral-900/5 text-[#141416]',
    },
];

const HIGHLIGHTS = [
    'PDPO 2025 consent-only field check-ins',
    'Bilingual EN / বাংলা HR letters with letterhead',
    'Unified reference IDs (CHK, EXP, CRP, TCK, NTC, LVE)',
    'Spotlight-style Magic Search (Ctrl + K)',
];

export default function Welcome() {
    const { auth, activeOrg } = usePage<WelcomeSharedProps>().props;
    const isLoggedIn = Boolean(auth?.user);

    return (
        <div className="corpo-canvas min-h-screen w-full text-[#141416] antialiased selection:bg-[#2563EB]/20">
            <Head title="Corpo — Workspace Operations Hub" />

            {/* Top Floating Frosted Navbar */}
            <header className="sticky top-0 z-30 mx-auto max-w-[1280px] px-4 py-4 sm:px-6 lg:px-8">
                <div className="flex items-center justify-between gap-3 rounded-full border border-white/80 bg-white/65 py-2 pr-2.5 pl-3 shadow-[0_6px_28px_rgba(20,20,22,0.06)] backdrop-blur-2xl">
                    <Link href="/" className="flex items-center gap-2.5">
                        <span className="flex h-9 w-9 items-center justify-center rounded-full border border-neutral-200/80 bg-white text-[#141416] shadow-2xs">
                            <AppLogoIcon className="h-5 w-5" />
                        </span>
                        <div className="leading-tight">
                            <span className="block text-sm font-bold tracking-tight text-[#141416]">
                                Corpo
                            </span>
                            <span className="hidden text-[10px] font-medium text-[#646875] sm:block">
                                SME Operations Hub
                            </span>
                        </div>
                    </Link>

                    <div className="flex items-center gap-2">
                        {isLoggedIn ? (
                            <Link
                                href={route('dashboard')}
                                className="inline-flex items-center gap-1.5 rounded-full bg-[#141416] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-black/85"
                            >
                                <span>
                                    {activeOrg?.name ? `Open ${activeOrg.name}` : 'Open Workspace'}
                                </span>
                                <ArrowRight className="h-3.5 w-3.5" />
                            </Link>
                        ) : (
                            <>
                                <Link
                                    href={route('login')}
                                    className="rounded-full px-4 py-2 text-xs font-semibold text-[#4D515E] transition hover:bg-white/80 hover:text-[#141416]"
                                >
                                    Log in
                                </Link>
                                <Link
                                    href={route('register')}
                                    className="inline-flex items-center gap-1.5 rounded-full bg-[#141416] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-black/85"
                                >
                                    <span>Create Workspace</span>
                                    <ArrowUpRight className="h-3.5 w-3.5" />
                                </Link>
                            </>
                        )}
                    </div>
                </div>
            </header>

            {/* Main Content */}
            <main className="mx-auto max-w-[1280px] px-4 pt-6 pb-16 sm:px-6 lg:px-8 lg:pt-10">
                {/* Hero Section */}
                <section className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
                    <div className="space-y-5 lg:col-span-7">
                        <div className="inline-flex items-center gap-2 rounded-full border border-white/85 bg-white/70 px-3.5 py-1.5 text-[11px] font-semibold text-[#141416] shadow-2xs backdrop-blur-md">
                            <ShieldCheck className="h-3.5 w-3.5 text-[#2563EB]" />
                            <span>Built for modern teams • Privacy-first & bilingual</span>
                        </div>

                        <h1 className="text-4xl font-bold tracking-tight text-[#141416] sm:text-5xl sm:leading-[1.08]">
                            Run your team, leave, field ops & notices from{' '}
                            <span className="text-[#2563EB]">one calm workspace.</span>
                        </h1>

                        <p className="max-w-xl text-sm leading-relaxed text-[#4D515E] sm:text-base">
                            Replace scattered spreadsheets and chat threads with a clean,
                            multi-tenant operations suite covering org structure, shift &
                            leave approvals, consent-only site check-ins, BDT TA/DA claims,
                            official letters, and company circulars.
                        </p>

                        <div className="flex flex-wrap items-center gap-3 pt-1">
                            {isLoggedIn ? (
                                <Link
                                    href={route('dashboard')}
                                    className="inline-flex items-center gap-2 rounded-full bg-[#141416] px-6 py-3 text-xs font-semibold text-white shadow-md transition hover:bg-black/85"
                                >
                                    <span>Go to Dashboard</span>
                                    <ArrowRight className="h-4 w-4" />
                                </Link>
                            ) : (
                                <>
                                    <Link
                                        href={route('register')}
                                        className="inline-flex items-center gap-2 rounded-full bg-[#141416] px-6 py-3 text-xs font-semibold text-white shadow-md transition hover:bg-black/85"
                                    >
                                        <span>Create Your Workspace</span>
                                        <ArrowRight className="h-4 w-4" />
                                    </Link>
                                    <Link
                                        href={route('login')}
                                        className="inline-flex items-center gap-2 rounded-full border border-white/85 bg-white/75 px-6 py-3 text-xs font-semibold text-[#141416] shadow-xs backdrop-blur-md transition hover:bg-white"
                                    >
                                        <span>Sign In</span>
                                    </Link>
                                </>
                            )}
                        </div>

                        <div className="grid grid-cols-1 gap-2 pt-2 sm:grid-cols-2">
                            {HIGHLIGHTS.map((item) => (
                                <div
                                    key={item}
                                    className="flex items-center gap-2 text-xs font-medium text-[#4D515E]"
                                >
                                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#2563EB]" />
                                    <span>{item}</span>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Right Hero Visual: Workspace Command Preview */}
                    <div className="lg:col-span-5">
                        <div className="rounded-[28px] border border-white/85 bg-white/60 p-5 shadow-[0_20px_60px_rgba(20,20,22,0.08)] backdrop-blur-2xl">
                            <div className="flex items-center justify-between border-b border-neutral-200/70 pb-3.5">
                                <div className="flex items-center gap-2.5">
                                    <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#141416] text-white">
                                        <AppLogoIcon className="h-4 w-4" />
                                    </span>
                                    <div>
                                        <p className="text-xs font-bold text-[#141416]">
                                            Live Operations Snapshot
                                        </p>
                                        <p className="text-[10px] text-[#646875]">
                                            Every workflow tracked with reference IDs
                                        </p>
                                    </div>
                                </div>
                                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800">
                                    PDPO 2025
                                </span>
                            </div>

                            <div className="mt-4 space-y-2.5 text-xs">
                                <div className="flex items-center justify-between rounded-2xl bg-white/85 p-3 shadow-2xs">
                                    <div className="flex items-center gap-2.5">
                                        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#F0E14A] text-[#141416]">
                                            <MapPin className="h-4 w-4" />
                                        </span>
                                        <div>
                                            <p className="font-bold text-[#141416]">
                                                Field Site Check-In
                                            </p>
                                            <p className="text-[11px] text-[#646875]">
                                                GPS verified + site photo attached
                                            </p>
                                        </div>
                                    </div>
                                    <span className="rounded-full bg-neutral-100 px-2 py-0.5 font-mono text-[10px] font-bold text-[#4D515E]">
                                        CHK-2026
                                    </span>
                                </div>

                                <div className="flex items-center justify-between rounded-2xl bg-white/85 p-3 shadow-2xs">
                                    <div className="flex items-center gap-2.5">
                                        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#2563EB] text-white">
                                            <Receipt className="h-4 w-4" />
                                        </span>
                                        <div>
                                            <p className="font-bold text-[#141416]">
                                                Itemized TA/DA Claim
                                            </p>
                                            <p className="text-[11px] text-[#646875]">
                                                BDT transport, meals & receipt review
                                            </p>
                                        </div>
                                    </div>
                                    <span className="rounded-full bg-neutral-100 px-2 py-0.5 font-mono text-[10px] font-bold text-[#4D515E]">
                                        EXP-2026
                                    </span>
                                </div>

                                <div className="flex items-center justify-between rounded-2xl bg-white/85 p-3 shadow-2xs">
                                    <div className="flex items-center gap-2.5">
                                        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#4E92A6] text-white">
                                            <LifeBuoy className="h-4 w-4" />
                                        </span>
                                        <div>
                                            <p className="font-bold text-[#141416]">
                                                Office Desk & Speak Up
                                            </p>
                                            <p className="text-[11px] text-[#646875]">
                                                IT support tickets & confidential channel
                                            </p>
                                        </div>
                                    </div>
                                    <span className="rounded-full bg-neutral-100 px-2 py-0.5 font-mono text-[10px] font-bold text-[#4D515E]">
                                        TCK-2026
                                    </span>
                                </div>
                            </div>

                            {/* Mini Magic Search Teaser */}
                            <div className="mt-4 flex items-center justify-between rounded-full border border-white/80 bg-white/75 px-3.5 py-2 text-[11px] text-[#646875]">
                                <span className="inline-flex items-center gap-2 font-medium">
                                    <Sparkles className="h-3.5 w-3.5 text-[#141416]" />
                                    Jump to any person, notice, or ID...
                                </span>
                                <kbd className="rounded-full border border-neutral-200 bg-white px-2 py-0.5 font-mono text-[10px] font-bold text-[#141416]">
                                    Ctrl K
                                </kbd>
                            </div>
                        </div>
                    </div>
                </section>

                {/* 3x2 Modules Grid */}
                <section className="mt-12 rounded-[28px] border border-white/75 bg-white/45 p-6 shadow-[0_8px_32px_rgba(20,20,22,0.04)] backdrop-blur-xl">
                    <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
                        <div>
                            <h2 className="text-lg font-bold text-[#141416]">
                                Everything your workspace runs on
                            </h2>
                            <p className="text-xs text-[#646875]">
                                Six integrated hubs built around the same role-based workspace.
                            </p>
                        </div>
                        <Link
                            href={isLoggedIn ? route('dashboard') : route('register')}
                            className="rounded-full bg-white/85 px-3.5 py-1.5 text-xs font-semibold text-[#141416] transition hover:bg-white"
                        >
                            {isLoggedIn ? 'Enter Workspace →' : 'Get Started →'}
                        </Link>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {MODULE_CARDS.map((card) => {
                            const Icon = card.icon;
                            return (
                                <div
                                    key={card.title}
                                    className={`flex min-h-[168px] flex-col justify-between rounded-[22px] p-5 shadow-xs ${card.bg}`}
                                >
                                    <div className="flex items-start justify-between gap-3">
                                        <div>
                                            <span
                                                className={`text-[11px] font-medium ${card.muted}`}
                                            >
                                                {card.tag}
                                            </span>
                                            <h3 className="mt-0.5 text-base font-bold">
                                                {card.title}
                                            </h3>
                                        </div>
                                        <span
                                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${card.badge}`}
                                        >
                                            <Icon className="h-4 w-4" />
                                        </span>
                                    </div>

                                    <p className={`mt-2 text-xs leading-relaxed ${card.muted}`}>
                                        {card.description}
                                    </p>

                                    <div className="mt-4">
                                        <span
                                            className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold ${card.badge}`}
                                        >
                                            {card.metric}
                                        </span>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </section>

                {/* Minimal Footer */}
                <footer className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-white/60 pt-6 text-xs text-[#646875]">
                    <div className="flex items-center gap-2">
                        <AppLogoIcon className="h-4 w-4 text-[#141416]" />
                        <span className="font-semibold text-[#141416]">Corpo</span>
                        <span>• Multi-tenant SME Operations Suite</span>
                    </div>
                    <span>Privacy-first • Built for Bangladesh & global teams</span>
                </footer>
            </main>
        </div>
    );
}