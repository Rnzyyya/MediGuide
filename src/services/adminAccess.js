export const ADMIN_SECTIONS = [
  { id: 'calendar', label: 'Calendar', roles: ['super_admin', 'clinic_admin', 'doctor', 'secretary'] },
  { id: 'requests', label: 'Requests', roles: ['super_admin', 'clinic_admin', 'doctor', 'secretary'] },
  { id: 'appointments', label: 'Appointments', roles: ['super_admin', 'clinic_admin', 'doctor', 'secretary'] },
  { id: 'patients', label: 'Patient Records', roles: ['super_admin', 'clinic_admin', 'doctor', 'secretary'] },
  { id: 'doctors', label: 'Doctors', roles: ['super_admin', 'clinic_admin'] },
  { id: 'staff', label: 'Staff', roles: ['super_admin'] },
  { id: 'insights', label: 'Chatbot Insights', roles: ['super_admin'] },
  { id: 'archive', label: 'Archive', roles: ['super_admin', 'clinic_admin'] },
]

export function normalizeAdminRole(session) {
  const metadataRole = session?.user?.app_metadata?.role
    || session?.user?.app_metadata?.user_role
  const role = session?.admin?.role || metadataRole || ''
  return role === 'admin' ? 'super_admin' : role
}

export function getAdminWorkspacePath(session) {
  return normalizeAdminRole(session) === 'super_admin' ? '/super-admin' : '/staff-access'
}

export function getAllowedAdminSections(session) {
  const role = normalizeAdminRole(session)
  return ADMIN_SECTIONS.filter((section) => section.roles.includes(role))
}
