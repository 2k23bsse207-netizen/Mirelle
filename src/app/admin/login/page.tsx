import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AdminLoginForm } from '@/components/admin/AdminLoginForm';
import { getAdminAuthConfigStatus, getAdminSession } from '@/lib/admin/auth';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Sign in',
};

interface AdminLoginPageProps {
  searchParams: Promise<{ next?: string }>;
}

export default async function AdminLoginPage({ searchParams }: AdminLoginPageProps) {
  const session = await getAdminSession();
  if (session) {
    redirect('/admin');
  }

  const params = await searchParams;
  const configStatus = getAdminAuthConfigStatus();
  const nextPath = typeof params.next === 'string' ? params.next : '/admin';

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-12 bg-[#080808]">
      <AdminLoginForm
        initialSetupRequired={configStatus.setupRequired}
        nextPath={nextPath}
      />
    </div>
  );
}
