import { router } from '@inertiajs/react';
import {
    ArrowUpRight,
    Award,
    Building2,
    Calendar,
    Clock,
    Loader2,
    Mail,
    MapPin,
    X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { type MemberProfilePayload } from '@/components/member-profile-summary';
import { formatRoleBadge } from '@/lib/role-badges';

interface MemberPreviewModalProps {
    memberId: number | null;
    onClose: () => void;
    onSelectMember?: (memberId: number) => void;
    onOpenFullProfile?: (memberId: number) => void;
    secondaryLabel?: string;
}

export default function MemberPreviewModal({
    memberId,
    onClose,
    onSelectMember,
    onOpenFullProfile,
    secondaryLabel = 'Close',
}: MemberPreviewModalProps) {
    const [profile, setProfile] = useState<MemberProfilePayload | null>(null);
    const [loading, setLoading] = useState(false);
    const [errorText, setErrorText] = useState<string | null>(null);

    useEffect(() => {
        if (memberId === null) {
            setProfile(null);
            setErrorText(null);
            setLoading(false);
            return;
        }

        const controller = new AbortController();
        let active = true;
        setLoading(true);
        setProfile(null);
        setErrorText(null);

        fetch(`/people/${memberId}/preview`, {
            credentials: 'same-origin',
            headers: {
                Accept: 'application/json',
                'X-Requested-With': 'XMLHttpRequest',
            },
            signal: controller.signal,
        })
            .then(async (res) => {
                if (!res.ok) {
                    throw new Error('Could not load member profile preview.');
                }
                const data = (await res.json()) as MemberProfilePayload;
                if (active) {
                    setProfile(data);
                }
            })
            .catch((err) => {
                if (err?.name === 'AbortError') return;
                if (active) {
                    setErrorText('Could not load member profile preview.');
                }
            })
            .finally(() => {
                if (active) {
                    setLoading(false);
                }
            });

        return () => {
            active = false;
            controller.abort();
        };
    }, [memberId]);

    useEffect(() => {
        if (memberId === null) return;

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                onClose();
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => {
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, [memberId, onClose]);

    const handleOpenProfile = () => {
        const id = profile?.member.id ?? memberId;
        if (id === null) return;
        onClose();
        if (onOpenFullProfile) {
            onOpenFullProfile(id);
        } else {
            router.visit(`/people/${id}`);
        }
    };

    if (memberId === null) {
        return null;
    }

    return (
        <div
            className="fixed inset-0 z-[60] flex items-center justify-center bg-[#141416]/40 p-4 backdrop-blur-[6px]"
            onMouseDown={(e) => {
                if (e.target === e.currentTarget) {
                    onClose();
                }
            }}
        >
            <div className="flex max-h-[85vh] w-full max-w-lg flex-col overflow-hidden rounded-[24px] border border-white/90 bg-white/95 text-[#141416] shadow-[0_32px_100px_rgba(20,20,22,0.3)] backdrop-blur-2xl">
                {/* Header */}
                <div className="flex items-center justify-between border-b border-neutral-200/80 px-5 py-4">
                    <div className="flex items-center gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#141416] text-xs font-bold text-white shadow-xs">
                            {profile ? profile.member.initials : '...'}
                        </span>
                        <div>
                            <div className="flex items-center gap-2">
                                <h3 className="text-sm font-bold text-[#141416]">
                                    {profile ? profile.member.name : 'Loading Profile...'}
                                </h3>
                                {profile?.is_self && (
                                    <span className="rounded-full bg-[#2563EB]/10 px-2 py-0.5 text-[10px] font-bold text-[#2563EB]">
                                        You
                                    </span>
                                )}
                            </div>
                            <p className="text-[11px] text-[#646875]">
                                {profile ? profile.member.job_title : 'Member Quick View'}
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="rounded-full border border-neutral-200 bg-white p-1.5 text-[#646875] hover:bg-neutral-100 hover:text-[#141416]"
                        title="Close Quick View"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>

                {/* Content Area */}
                <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
                    {loading ? (
                        <div className="flex h-48 items-center justify-center text-[#646875]">
                            <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#2563EB]" />
                            Loading member profile...
                        </div>
                    ) : errorText ? (
                        <div className="rounded-2xl bg-red-50 p-4 text-red-700">
                            {errorText}
                        </div>
                    ) : profile ? (
                        <>
                            {/* Badges / Tenure row */}
                            <div className="flex flex-wrap items-center gap-1.5">
                                {profile.member.tenure_label && (
                                    <span className="inline-flex items-center gap-1 rounded-full bg-[#F0E14A] px-2.5 py-1 text-[10px] font-bold text-[#141416]">
                                        <Calendar className="h-3 w-3" />
                                        {profile.member.tenure_label}
                                    </span>
                                )}
                                {profile.member.badges.map((b) => (
                                    <span
                                        key={b}
                                        className="inline-flex items-center gap-1 rounded-full bg-[#141416] px-2.5 py-1 text-[10px] font-bold text-white shadow-2xs"
                                    >
                                        <Award className="h-3 w-3 text-[#F0E14A]" />
                                        {formatRoleBadge(b)}
                                    </span>
                                ))}
                            </div>

                            {/* Public Info Grid */}
                            <div className="grid grid-cols-1 gap-3 rounded-2xl border border-neutral-200/80 bg-neutral-50/70 p-4 sm:grid-cols-2">
                                <div className="space-y-1">
                                    <span className="flex items-center gap-1 text-[10px] font-semibold text-[#646875]">
                                        <Mail className="h-3 w-3" /> Work Email
                                    </span>
                                    <p className="font-semibold text-[#141416] break-all">
                                        {profile.member.email}
                                    </p>
                                </div>

                                <div className="space-y-1">
                                    <span className="flex items-center gap-1 text-[10px] font-semibold text-[#646875]">
                                        <Building2 className="h-3 w-3" /> Department & Branch
                                    </span>
                                    <p className="font-semibold text-[#141416]">
                                        {profile.member.department}
                                        {profile.member.branch ? ` • ${profile.member.branch}` : ''}
                                    </p>
                                </div>

                                <div className="space-y-1">
                                    <span className="flex items-center gap-1 text-[10px] font-semibold text-[#646875]">
                                        <Clock className="h-3 w-3" /> Duty Schedule
                                    </span>
                                    <p className="font-semibold text-[#141416]">
                                        {profile.member.duty_schedule} ({profile.member.duty_hours} hrs/day)
                                    </p>
                                </div>

                                <div className="space-y-1">
                                    <span className="flex items-center gap-1 text-[10px] font-semibold text-[#646875]">
                                        <MapPin className="h-3 w-3" /> Direct Manager
                                    </span>
                                    {profile.member.manager ? (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                if (onSelectMember) {
                                                    onSelectMember(profile.member.manager!.id);
                                                }
                                            }}
                                            className="font-semibold text-[#2563EB] hover:underline text-left block cursor-pointer"
                                        >
                                            {profile.member.manager.name} ({profile.member.manager.job_title})
                                        </button>
                                    ) : (
                                        <p className="font-medium text-[#646875]">None assigned</p>
                                    )}
                                </div>
                            </div>

                            {profile.can_view_summary && profile.summary && (
                                <div className="space-y-2">
                                    <div className="flex items-center justify-between">
                                        <span className="text-[11px] font-bold text-[#141416]">
                                            Operational Activity (This Month)
                                        </span>
                                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                                            {profile.access_label}
                                        </span>
                                    </div>
                                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                                        <div className="rounded-xl border border-neutral-200/80 bg-white p-3 text-center shadow-2xs">
                                            <span className="text-[10px] font-medium text-[#646875]">TA / DA Visits</span>
                                            <p className="mt-1 text-sm font-bold text-[#141416]">
                                                {profile.summary.checkin_stats.this_month_count}
                                            </p>
                                        </div>
                                        <div className="rounded-xl border border-neutral-200/80 bg-white p-3 text-center shadow-2xs">
                                            <span className="text-[10px] font-medium text-[#646875]">Leave Remaining</span>
                                            <p className="mt-1 text-sm font-bold text-[#2563EB]">
                                                {profile.summary.total_leave_remaining} days
                                            </p>
                                        </div>
                                        <div className="rounded-xl border border-neutral-200/80 bg-white p-3 text-center shadow-2xs">
                                            <span className="text-[10px] font-medium text-[#646875]">Expenses (Bdt)</span>
                                            <p className="mt-1 text-sm font-bold text-emerald-700">
                                                ৳{Math.round(profile.summary.expense_stats.this_month_approved_bdt).toLocaleString('en-IN')}
                                            </p>
                                        </div>
                                        <div className="rounded-xl border border-neutral-200/80 bg-white p-3 text-center shadow-2xs">
                                            <span className="text-[10px] font-medium text-[#646875]">Official Letters</span>
                                            <p className="mt-1 text-sm font-bold text-[#141416]">
                                                {profile.summary.letter_stats.issued_count}
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </>
                    ) : null}
                </div>

                <div className="flex items-center justify-between border-t border-neutral-200/80 bg-neutral-50/80 px-5 py-3.5">
                    <button
                        type="button"
                        onClick={onClose}
                        className="rounded-xl border border-neutral-200 bg-white px-4 py-2 text-xs font-semibold text-[#4D515E] hover:bg-neutral-100 hover:text-[#141416]"
                    >
                        {secondaryLabel}
                    </button>

                    {profile && (
                        <button
                            type="button"
                            onClick={handleOpenProfile}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[#141416] px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-black/85"
                        >
                            <span>Open Full Profile</span>
                            <ArrowUpRight className="h-3.5 w-3.5" />
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}
