import { Link, usePage } from '@inertiajs/react';
import { ArrowUpRight, Award, Briefcase, Calendar, FileText, KeyRound, MapPin, Palette, Receipt, ShieldCheck, User } from 'lucide-react';
import { type ReactNode } from 'react';
import { type MemberProfilePayload } from '@/components/member-profile-summary';

type SharedProps = {
    auth?: {
        user?: {
            name: string;
            email: string;
        };
    };
    activeOrg?: {
        name: string;
        slug: string;
    } | null;
    memberProfile?: MemberProfilePayload | null;
    [key: string]: unknown;
};

const settingTabs = [
    { title: 'Profile', href: '/settings/profile', icon: User },
    { title: 'Password', href: '/settings/password', icon: KeyRound },
    { title: 'Appearance', href: '/settings/appearance', icon: Palette },
];

export default function SettingsLayout({ children, asideExtra }: { children: ReactNode; asideExtra?: ReactNode }) {
    const page = usePage<SharedProps>();
    const currentPath = page.url.split('?')[0];
    const user = page.props.auth?.user;
    const activeOrg = page.props.activeOrg;
    const memberProfile = page.props.memberProfile;

    const resolvedAsideExtra = asideExtra ?? (
        memberProfile?.summary && (
            <div className="rounded-[28px] border border-white/75 bg-white/70 p-5 shadow-xl backdrop-blur-xl space-y-4">
                <div className="flex items-start justify-between gap-3">
                    <div>
                        <h3 className="text-sm font-bold text-[#141416]">Workspace Snapshot</h3>
                        <p className="mt-0.5 text-xs font-medium text-[#646875]">
                            {memberProfile.member.job_title} • {memberProfile.member.department}
                        </p>
                    </div>
                    {memberProfile.member.tenure_label && (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#F0E14A] px-2.5 py-1 text-[11px] font-bold text-[#141416]">
                            <Award className="h-3 w-3" />
                            <span>{memberProfile.member.tenure_label}</span>
                        </span>
                    )}
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                    <div className="rounded-2xl border border-white/80 bg-white/75 p-3">
                        <div className="flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-[#646875] uppercase">
                            <Receipt className="h-3.5 w-3.5 text-blue-600" />
                            <span>TA/DA (Mo)</span>
                        </div>
                        <p className="mt-1.5 text-sm font-bold text-[#141416]">
                            ৳{Math.round(memberProfile.summary.expense_stats.this_month_approved_bdt).toLocaleString('en-IN')}
                        </p>
                    </div>

                    <div className="rounded-2xl border border-white/80 bg-white/75 p-3">
                        <div className="flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-[#646875] uppercase">
                            <Calendar className="h-3.5 w-3.5 text-emerald-600" />
                            <span>Leave Left</span>
                        </div>
                        <p className="mt-1.5 text-sm font-bold text-[#141416]">
                            {memberProfile.summary.total_leave_remaining}/{memberProfile.summary.total_leave_allocated}d
                        </p>
                    </div>

                    <div className="rounded-2xl border border-white/80 bg-white/75 p-3">
                        <div className="flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-[#646875] uppercase">
                            <MapPin className="h-3.5 w-3.5 text-[#4E92A6]" />
                            <span>Field Visits</span>
                        </div>
                        <p className="mt-1.5 text-sm font-bold text-[#141416]">
                            {memberProfile.summary.checkin_stats.this_month_count} this mo
                        </p>
                    </div>

                    <div className="rounded-2xl border border-white/80 bg-white/75 p-3">
                        <div className="flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-[#646875] uppercase">
                            <FileText className="h-3.5 w-3.5 text-amber-600" />
                            <span>Letters</span>
                        </div>
                        <p className="mt-1.5 text-sm font-bold text-[#141416]">
                            {memberProfile.summary.letter_stats.issued_count} issued
                        </p>
                    </div>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1">
                    <Link
                        href={`/people/${memberProfile.member.id}`}
                        className="inline-flex items-center justify-center gap-1 rounded-full bg-[#141416] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-black/85"
                    >
                        <span>View Profile</span>
                        <span>→</span>
                    </Link>
                    <Link
                        href={memberProfile.summary.report_href}
                        className="inline-flex items-center justify-center gap-1 rounded-full border border-white/80 bg-white/80 px-3.5 py-2 text-xs font-semibold text-[#141416] transition hover:bg-white"
                    >
                        <span>Monthly Report</span>
                        <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                </div>
            </div>
        )
    );

    return (
        <div>
            {/* Header Row + Pill Sub-Tabs */}
            <section className="mb-6 flex flex-col justify-between gap-4 xl:flex-row xl:items-center">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight text-[#141416] sm:text-[34px] sm:leading-[1.12]">
                        Account Settings
                    </h1>
                    <p className="mt-1 text-xs text-[#646875]">
                        Manage your personal profile, security password, and display preferences.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 rounded-full bg-white/55 p-1.5 shadow-xs backdrop-blur-md">
                    {settingTabs.map((item) => {
                        const Icon = item.icon;
                        const active = currentPath === item.href;
                        return (
                            <Link
                                key={item.href}
                                href={item.href}
                                prefetch
                                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition ${
                                    active
                                        ? 'bg-[#141416] text-white shadow-sm'
                                        : 'text-[#4D515E] hover:bg-white/80 hover:text-[#141416]'
                                }`}
                            >
                                <Icon className="h-3.5 w-3.5" />
                                {item.title}
                            </Link>
                        );
                    })}
                </div>
            </section>

            {/* 12-Column Glassmorphic Layout */}
            <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
                {/* Main Settings Form Card */}
                <section className="rounded-[28px] border border-white/75 bg-white/65 p-6 shadow-[0_8px_32px_rgba(20,20,22,0.04)] backdrop-blur-xl sm:p-7 xl:col-span-8">
                    <div className="max-w-xl space-y-10">{children}</div>
                </section>

                {/* Right-Hand Context & Shortcuts Card */}
                <aside className="space-y-5 xl:col-span-4">
                    <div className="rounded-[28px] bg-[#141416] p-6 text-white shadow-xl">
                        <div className="flex items-center justify-between">
                            <span className="rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold">
                                Signed-In Account
                            </span>
                            <ShieldCheck className="h-5 w-5 text-[#F0E14A]" />
                        </div>
                        <h2 className="mt-3 text-lg font-bold">
                            {user?.name ?? 'Workspace Member'}
                        </h2>
                        <p className="mt-0.5 truncate text-xs text-neutral-300">
                            {user?.email ?? ''}
                        </p>

                        {activeOrg && (
                            <div className="mt-4 rounded-2xl bg-white/10 px-3.5 py-2.5 text-xs">
                                <p className="text-[10px] font-semibold tracking-wide text-neutral-400 uppercase">
                                    Active Workspace
                                </p>
                                <p className="mt-0.5 font-bold text-white">{activeOrg.name}</p>
                                <p className="text-[11px] text-neutral-300">@{activeOrg.slug}</p>
                            </div>
                        )}

                        <div className="mt-4 flex flex-wrap gap-2">
                            <Link
                                href="/workspace/settings"
                                className="inline-flex items-center gap-1.5 rounded-full bg-[#F0E14A] px-3.5 py-2 text-[11px] font-bold text-[#141416] transition hover:brightness-95"
                            >
                                <Briefcase className="h-3.5 w-3.5" />
                                Workspace Settings
                                <ArrowUpRight className="h-3 w-3" />
                            </Link>
                            <Link
                                href="/dashboard"
                                className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3.5 py-2 text-[11px] font-semibold text-white transition hover:bg-white/25"
                            >
                                Overview
                            </Link>
                        </div>
                    </div>

                    {resolvedAsideExtra}
                </aside>
            </div>
        </div>
    );
}