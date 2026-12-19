import { Head, Link, useForm } from '@inertiajs/react';
import { LoaderCircle } from 'lucide-react';
import { FormEventHandler } from 'react';

import InputError from '@/components/input-error';
import AuthLayout from '@/layouts/auth-layout';

type LoginForm = {
    email: string;
    password: string;
    remember: boolean;
};

interface LoginProps {
    status?: string;
    canResetPassword: boolean;
}

export default function Login({ status, canResetPassword }: LoginProps) {
    const { data, setData, post, processing, errors, reset } = useForm<LoginForm>({
        email: '',
        password: '',
        remember: false,
    });

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        post(route('login'), {
            onFinish: () => reset('password'),
        });
    };

    return (
        <AuthLayout
            title="Welcome back"
            description="Sign in to your workspace to continue"
        >
            <Head title="Log in" />

            {status && (
                <div className="rounded-xl bg-emerald-50 px-3.5 py-2.5 text-center text-xs font-semibold text-emerald-700">
                    {status}
                </div>
            )}

            <form className="flex flex-col gap-4" onSubmit={submit}>
                <div>
                    <label
                        htmlFor="email"
                        className="mb-1.5 block text-xs font-semibold text-[#4D515E]"
                    >
                        Work Email
                    </label>
                    <input
                        id="email"
                        type="email"
                        required
                        autoFocus
                        tabIndex={1}
                        autoComplete="email"
                        value={data.email}
                        onChange={(e) => setData('email', e.target.value)}
                        placeholder="email@example.com"
                        className="w-full rounded-xl border border-neutral-200/90 bg-white/90 px-3.5 py-2.5 text-xs font-medium text-[#141416] placeholder:text-neutral-400 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 focus:outline-none"
                    />
                    <InputError message={errors.email} className="mt-1.5" />
                </div>

                <div>
                    <div className="mb-1.5 flex items-center justify-between">
                        <label
                            htmlFor="password"
                            className="text-xs font-semibold text-[#4D515E]"
                        >
                            Password
                        </label>
                        {canResetPassword && (
                            <Link
                                href={route('password.request')}
                                tabIndex={5}
                                className="text-[11px] font-semibold text-[#2563EB] hover:underline"
                            >
                                Forgot password?
                            </Link>
                        )}
                    </div>
                    <input
                        id="password"
                        type="password"
                        required
                        tabIndex={2}
                        autoComplete="current-password"
                        value={data.password}
                        onChange={(e) => setData('password', e.target.value)}
                        placeholder="Enter your password"
                        className="w-full rounded-xl border border-neutral-200/90 bg-white/90 px-3.5 py-2.5 text-xs font-medium text-[#141416] placeholder:text-neutral-400 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 focus:outline-none"
                    />
                    <InputError message={errors.password} className="mt-1.5" />
                </div>

                <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-[#4D515E]">
                    <input
                        id="remember"
                        name="remember"
                        type="checkbox"
                        tabIndex={3}
                        checked={data.remember}
                        onChange={(e) => setData('remember', e.target.checked)}
                        className="h-4 w-4 rounded border-neutral-300 accent-[#141416]"
                    />
                    <span>Keep me signed in</span>
                </label>

                <button
                    type="submit"
                    tabIndex={4}
                    disabled={processing}
                    className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#141416] px-6 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-black/85 disabled:opacity-60"
                >
                    {processing && <LoaderCircle className="h-4 w-4 animate-spin" />}
                    {processing ? 'Signing in...' : 'Log in'}
                </button>

                <p className="pt-1 text-center text-xs text-[#646875]">
                    Don't have a workspace yet?{' '}
                    <Link
                        href={route('register')}
                        tabIndex={6}
                        className="font-semibold text-[#2563EB] hover:underline"
                    >
                        Create one
                    </Link>
                </p>
            </form>
        </AuthLayout>
    );
}