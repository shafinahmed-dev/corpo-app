import { Head, Link, useForm } from '@inertiajs/react';
import { LoaderCircle } from 'lucide-react';
import { FormEventHandler } from 'react';

import InputError from '@/components/input-error';
import AuthLayout from '@/layouts/auth-layout';

type RegisterForm = {
    name: string;
    email: string;
    password: string;
    password_confirmation: string;
    company_name: string;
};

export default function Register() {
    const { data, setData, post, processing, errors, reset } = useForm<RegisterForm>({
        name: '',
        email: '',
        password: '',
        password_confirmation: '',
        company_name: '',
    });

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        post(route('register'), {
            onFinish: () => reset('password', 'password_confirmation'),
        });
    };

    return (
        <AuthLayout
            title="Create your workspace"
            description="Set up your organization and admin account in seconds"
        >
            <Head title="Register" />

            <form className="flex flex-col gap-3.5" onSubmit={submit}>
                <div>
                    <label
                        htmlFor="company_name"
                        className="mb-1.5 block text-xs font-semibold text-[#4D515E]"
                    >
                        Company / Organization Name
                    </label>
                    <input
                        id="company_name"
                        type="text"
                        autoFocus
                        tabIndex={1}
                        autoComplete="organization"
                        value={data.company_name}
                        onChange={(e) => setData('company_name', e.target.value)}
                        disabled={processing}
                        placeholder="e.g. Task Design & Consultancy"
                        className="w-full rounded-xl border border-neutral-200/90 bg-white/90 px-3.5 py-2.5 text-xs font-medium text-[#141416] placeholder:text-neutral-400 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 focus:outline-none disabled:opacity-60"
                    />
                    <InputError message={errors.company_name} className="mt-1.5" />
                </div>

                <div>
                    <label
                        htmlFor="name"
                        className="mb-1.5 block text-xs font-semibold text-[#4D515E]"
                    >
                        Full Name *
                    </label>
                    <input
                        id="name"
                        type="text"
                        required
                        tabIndex={2}
                        autoComplete="name"
                        value={data.name}
                        onChange={(e) => setData('name', e.target.value)}
                        disabled={processing}
                        placeholder="Your full name"
                        className="w-full rounded-xl border border-neutral-200/90 bg-white/90 px-3.5 py-2.5 text-xs font-medium text-[#141416] placeholder:text-neutral-400 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 focus:outline-none disabled:opacity-60"
                    />
                    <InputError message={errors.name} className="mt-1.5" />
                </div>

                <div>
                    <label
                        htmlFor="email"
                        className="mb-1.5 block text-xs font-semibold text-[#4D515E]"
                    >
                        Work Email *
                    </label>
                    <input
                        id="email"
                        type="email"
                        required
                        tabIndex={3}
                        autoComplete="email"
                        value={data.email}
                        onChange={(e) => setData('email', e.target.value)}
                        disabled={processing}
                        placeholder="email@example.com"
                        className="w-full rounded-xl border border-neutral-200/90 bg-white/90 px-3.5 py-2.5 text-xs font-medium text-[#141416] placeholder:text-neutral-400 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 focus:outline-none disabled:opacity-60"
                    />
                    <InputError message={errors.email} className="mt-1.5" />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                        <label
                            htmlFor="password"
                            className="mb-1.5 block text-xs font-semibold text-[#4D515E]"
                        >
                            Password *
                        </label>
                        <input
                            id="password"
                            type="password"
                            required
                            tabIndex={4}
                            autoComplete="new-password"
                            value={data.password}
                            onChange={(e) => setData('password', e.target.value)}
                            disabled={processing}
                            placeholder="Password"
                            className="w-full rounded-xl border border-neutral-200/90 bg-white/90 px-3.5 py-2.5 text-xs font-medium text-[#141416] placeholder:text-neutral-400 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 focus:outline-none disabled:opacity-60"
                        />
                        <InputError message={errors.password} className="mt-1.5" />
                    </div>

                    <div>
                        <label
                            htmlFor="password_confirmation"
                            className="mb-1.5 block text-xs font-semibold text-[#4D515E]"
                        >
                            Confirm Password *
                        </label>
                        <input
                            id="password_confirmation"
                            type="password"
                            required
                            tabIndex={5}
                            autoComplete="new-password"
                            value={data.password_confirmation}
                            onChange={(e) =>
                                setData('password_confirmation', e.target.value)
                            }
                            disabled={processing}
                            placeholder="Confirm password"
                            className="w-full rounded-xl border border-neutral-200/90 bg-white/90 px-3.5 py-2.5 text-xs font-medium text-[#141416] placeholder:text-neutral-400 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 focus:outline-none disabled:opacity-60"
                        />
                        <InputError
                            message={errors.password_confirmation}
                            className="mt-1.5"
                        />
                    </div>
                </div>

                <button
                    type="submit"
                    tabIndex={6}
                    disabled={processing}
                    className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#141416] px-6 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-black/85 disabled:opacity-60"
                >
                    {processing && <LoaderCircle className="h-4 w-4 animate-spin" />}
                    {processing ? 'Creating account...' : 'Create account'}
                </button>

                <p className="pt-1 text-center text-xs text-[#646875]">
                    Already have an account?{' '}
                    <Link
                        href={route('login')}
                        tabIndex={7}
                        className="font-semibold text-[#2563EB] hover:underline"
                    >
                        Log in
                    </Link>
                </p>
            </form>
        </AuthLayout>
    );
}