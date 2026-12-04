import React from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { verifyAdminSession, ADMIN_COOKIE_NAME } from '@/lib/auth/rbac';
import { AdminLoginForm } from '@/components/admin/AdminLoginForm';

export const instant = false;

export default async function AdminLoginPage() {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
  const adminSession = await verifyAdminSession(sessionCookie);

  if (adminSession) {
    redirect('/admin');
  }

  return <AdminLoginForm />;
}
