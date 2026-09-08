export function doctorAccountStatus(doctorId, staff) {
  if (!Array.isArray(staff)) return { label: 'Account status unavailable', tone: 'pending' }
  const linked = staff.filter((member) => member.doctor_id === doctorId && !member.archived_at)
  if (linked.some((member) => member.role === 'doctor' && member.is_active === true)) {
    return { label: 'Linked account', tone: 'approved' }
  }
  return linked.length
    ? { label: 'Access disabled', tone: 'cancelled' }
    : { label: 'No linked staff account', tone: 'pending' }
}
