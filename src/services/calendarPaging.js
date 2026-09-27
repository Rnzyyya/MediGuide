export async function collectCalendarAppointments(fetchPage, { maxPages = 100 } = {}) {
  const appointments = []
  const seen = new Set()

  for (let page = 1; page <= maxPages; page += 1) {
    const result = await fetchPage(page)
    if (!Array.isArray(result?.appointments) || typeof result.has_more !== 'boolean') {
      throw new Error('The calendar service needs an update before it can show the full month.')
    }
    result.appointments.forEach((appointment) => {
      if (!seen.has(appointment.id)) {
        seen.add(appointment.id)
        appointments.push(appointment)
      }
    })
    if (!result.has_more) return appointments
  }

  throw new Error('This month has too many appointments to display. Contact the clinic administrator.')
}

export async function collectCalendarSchedules(fetchPage, { maxPages = 100 } = {}) {
  const schedules = []
  const seen = new Set()

  for (let page = 1; page <= maxPages; page += 1) {
    const result = await fetchPage(page)
    if (!Array.isArray(result?.schedules) || typeof result.has_more !== 'boolean') {
      throw new Error('The calendar service needs an update before it can show all shifts.')
    }
    result.schedules.forEach((schedule) => {
      if (!seen.has(schedule.id)) {
        seen.add(schedule.id)
        schedules.push(schedule)
      }
    })
    if (!result.has_more) return schedules
  }

  throw new Error('This month has too many shifts to display. Contact the clinic administrator.')
}
