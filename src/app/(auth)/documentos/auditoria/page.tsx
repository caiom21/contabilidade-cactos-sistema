import AuditDashboard from '@/components/audit/AuditDashboard';

export const metadata = {
  title: 'Auditoria Fiscal | Renova',
  description: 'Dashboard de gestão por exceção — auditoria em lote de NF-es com divergências ICMS',
};

export default function AuditoriaPage() {
  return <AuditDashboard />;
}
