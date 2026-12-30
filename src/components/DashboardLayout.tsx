import { AppShell } from './AppShell';

export function DashboardLayout({
  title,
  subtitle,
  action,
  showBack = false,
  backTo,
  children,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  showBack?: boolean;
  backTo?: string;
  children: React.ReactNode;
}) {
  return (
    <AppShell
      title={title}
      subtitle={subtitle}
      action={action}
      showBack={showBack}
      backTo={backTo}
    >
      {children}
    </AppShell>
  );
}
