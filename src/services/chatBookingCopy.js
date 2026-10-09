const COPY = {
  english: {
    title: 'Review your symptom summary',
    intro: 'Correct anything the chatbot misunderstood. This is not a diagnosis, and nothing is sent to the clinic until you submit the appointment form.',
    close: 'Close review', concern: 'Chief complaint or reason for visit',
    affectedArea: 'Affected area', symptoms: 'Reported symptoms',
    severity: 'Severity', duration: 'Duration', description: 'Your description',
    patientDescription: "Patient's description", notRecorded: 'Not recorded',
    cancel: 'Cancel', continue: 'Continue to booking',
    reviewAction: 'Review and book', bookAction: 'Book a visit', clinicAction: 'View clinic',
    severityOptions: { mild: 'Mild', moderate: 'Moderate', severe: 'Severe', uncertain: 'Not sure' },
    durationOptions: { acute: 'Today or recent', days: 'A few days', chronic: 'A week or longer, or recurring', uncertain: 'Not sure' },
  },
  filipino: {
    title: 'Suriin ang buod ng iyong sintomas',
    intro: "Iwasto ang anumang hindi naintindihan ng chatbot. Hindi ito diagnosis. Walang ipapadala sa klinika hangga't hindi mo isinusumite ang appointment form.",
    close: 'Isara ang pagsusuri', concern: 'Pangunahing reklamo o dahilan ng pagbisita',
    affectedArea: 'Apektadong bahagi', symptoms: 'Mga iniulat na sintomas',
    severity: 'Tindi', duration: 'Tagal', description: 'Iyong paglalarawan',
    patientDescription: 'Paglalarawan ng pasyente', notRecorded: 'Hindi naitala',
    cancel: 'Kanselahin', continue: 'Magpatuloy sa booking',
    reviewAction: 'Suriin at magpa-appointment', bookAction: 'Magpa-appointment', clinicAction: 'Tingnan ang klinika',
    severityOptions: { mild: 'Banayad', moderate: 'Katamtaman', severe: 'Malubha', uncertain: 'Hindi sigurado' },
    durationOptions: { acute: 'Ngayon o kamakailan', days: 'Ilang araw', chronic: 'Isang linggo o higit pa, o paulit-ulit', uncertain: 'Hindi sigurado' },
  },
}

export function getChatBookingCopy(language) {
  return COPY[language === 'filipino' ? 'filipino' : 'english']
}

export function chatDestinationLabel(destination, hasDraft, language) {
  const copy = getChatBookingCopy(language)
  return destination === '/appointments'
    ? hasDraft ? copy.reviewAction : copy.bookAction
    : copy.clinicAction
}
