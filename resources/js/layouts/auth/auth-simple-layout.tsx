import AppLogoIcon from '@/components/app-logo-icon';
import { Link } from '@inertiajs/react';

interface AuthLayoutProps {
    children: React.ReactNode;
    name?: string;
    title?: string;
    description?: string;
}

export default function AuthSimpleLayout({
    children,
    title,
    description,
}: AuthLayoutProps) {
    return (
        <div className="corpo-canvas flex min-h-svh flex-col items-center justify-center p-6 text-[#141416] antialiased selection:bg-[#2563EB]/20 md:p-10">
            <div className="w-full max-w-md rounded-[28px] border border-white/85 bg-white/70 p-7 shadow-[0_20px_60px_rgba(20,20,22,0.08)] backdrop-blur-2xl sm:p-8">
                <div className="flex flex-col gap-6">
                    <div className="flex flex-col items-center gap-3.5 text-center">
                        <Link
                            href={route('home')}
                            className="group flex flex-col items-center gap-2"
                        >
                            <div className="flex h-13 w-13 items-center justify-center rounded-2xl border border-neutral-200/80 bg-white text-[#141416] shadow-sm transition group-hover:scale-105">
                                <AppLogoIcon className="h-8 w-8" />
                            </div>
                            <span className="sr-only">{title}</span>
                        </Link>

                        <div className="space-y-1">
                            <h1 className="text-2xl font-bold tracking-tight text-[#141416]">
                                {title}
                            </h1>
                            {description && (
                                <p className="text-xs text-[#646875]">{description}</p>
                            )}
                        </div>
                    </div>

                    {children}
                </div>
            </div>
        </div>
    );
}