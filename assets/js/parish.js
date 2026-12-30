/* Parish desk content: notices, Mass times, programmes, church ads and auditorium booking.
 * EDIT THIS FILE to update the website. Every item has English (en) and Malayalam (ml) text.
 * Dates use YYYY-MM-DD. Programmes in the past hide automatically; the first upcoming one is marked "Next".
 * The sample content below is placeholder text — replace it with your parish's real details.
 */
window.PARISH = {
  name: 'Calvary Hill Church',
  nameMl: 'കാൽവരി ഹിൽ പള്ളി',
  sample: true, // set to false once the details below are your real ones (removes the "sample" labels)

  // Booking requests are sent here. Use full international format without spaces, e.g. '+919876543210'.
  // Leave empty and the form shows a "Copy request" button instead.
  contact: {
    whatsapp: '',
    phone: '',
    email: ''
  },

  notices: [
    { date: '2026-12-31', tag: 'important', en: 'Year-end thanksgiving (Te Deum) and Holy Qurbana at 11:00 PM, followed by New Year prayers.', ml: 'വർഷാവസാന നന്ദിപ്രകാശനവും (തേ ദേവും) വിശുദ്ധ കുർബാനയും രാത്രി 11:00-ന്; തുടർന്ന് പുതുവത്സര പ്രാർത്ഥന.' },
    { date: '2027-01-03', en: 'Parish family census forms are available at the parish office. Please return them by 31 January.', ml: 'ഇടവക കുടുംബ സർവേ ഫോമുകൾ പള്ളി ഓഫീസിൽ ലഭ്യമാണ്. ജനുവരി 31-നകം തിരികെ നൽകുക.' },
    { date: '2027-01-10', en: 'Blood donation camp in the parish hall after the 9:30 AM Qurbana.', ml: 'രാവിലെ 9:30-ലെ കുർബാനയ്ക്കു ശേഷം പാരിഷ് ഹാളിൽ രക്തദാന ക്യാമ്പ്.' },
    { date: '2027-01-17', en: 'Catechism classes restart. Parents’ meeting at 11:00 AM.', ml: 'വേദപാഠ ക്ലാസുകൾ പുനരാരംഭിക്കുന്നു. രക്ഷിതാക്കളുടെ യോഗം രാവിലെ 11:00-ന്.' }
  ],

  mass: [
    { en: 'Sunday', ml: 'ഞായർ', items: [
      { time: '6:00 AM', en: 'Holy Qurbana (Malayalam)', ml: 'വിശുദ്ധ കുർബാന (മലയാളം)' },
      { time: '7:30 AM', en: 'Holy Qurbana (Malayalam)', ml: 'വിശുദ്ധ കുർബാന (മലയാളം)' },
      { time: '9:30 AM', en: 'Holy Qurbana for children', ml: 'കുട്ടികൾക്കുള്ള വിശുദ്ധ കുർബാന' },
      { time: '5:00 PM', en: 'Holy Qurbana (English)', ml: 'വിശുദ്ധ കുർബാന (ഇംഗ്ലീഷ്)' }
    ] },
    { en: 'Monday – Saturday', ml: 'തിങ്കൾ – ശനി', items: [
      { time: '6:15 AM', en: 'Holy Qurbana', ml: 'വിശുദ്ധ കുർബാന' },
      { time: '6:30 PM', en: 'Rosary & evening prayer', ml: 'ജപമാലയും സന്ധ്യാപ്രാർത്ഥനയും' }
    ] },
    { en: 'Tuesday', ml: 'ചൊവ്വ', items: [
      { time: '5:30 PM', en: 'Novena to St. Antony & Holy Qurbana', ml: 'വി. അന്തോണീസിന്റെ നൊവേനയും വിശുദ്ധ കുർബാനയും' }
    ] },
    { en: 'Saturday', ml: 'ശനി', items: [
      { time: '5:00 PM', en: 'Novena to Our Lady (Marth Mariam)', ml: 'മർത്ത് മറിയത്തിന്റെ നൊവേന' }
    ] },
    { en: 'First Friday', ml: 'ആദ്യ വെള്ളി', items: [
      { time: '10:00 AM', en: 'Adoration, confession & healing prayer', ml: 'ആരാധന, കുമ്പസാരം, രോഗശാന്തി പ്രാർത്ഥന' }
    ] }
  ],

  programmes: [
    { date: '2026-12-31', time: '11:00 PM', en: 'Year-end Thanksgiving & New Year Qurbana', ml: 'വർഷാവസാന നന്ദിപ്രകാശനവും പുതുവത്സര കുർബാനയും', placeEn: 'Church', placeMl: 'പള്ളി' },
    { date: '2027-01-06', time: '6:00 PM', en: 'Denha (Epiphany) feast & Pindikuthi', ml: 'ദനഹാ തിരുനാളും പിണ്ടികുത്തിയും', placeEn: 'Church courtyard', placeMl: 'പള്ളിമുറ്റം' },
    { date: '2027-01-17', time: '11:00 AM', en: 'Catechism parents’ meeting', ml: 'വേദപാഠ രക്ഷിതാക്കളുടെ യോഗം', placeEn: 'Parish hall', placeMl: 'പാരിഷ് ഹാൾ' },
    { date: '2027-01-24', time: '4:00 PM', en: 'Family units (Kudumba Koottayma) annual day', ml: 'കുടുംബക്കൂട്ടായ്മ വാർഷികം', placeEn: 'Auditorium', placeMl: 'ഓഡിറ്റോറിയം' },
    { date: '2027-02-02', time: '6:30 AM', en: 'Feast of the Presentation of the Lord', ml: 'കർത്താവിന്റെ സമർപ്പണ തിരുനാൾ', placeEn: 'Church', placeMl: 'പള്ളി' }
  ],

  ads: [
    { icon: '🏛', tab: 'booking', en: 'Parish Auditorium for weddings & events', ml: 'വിവാഹങ്ങൾക്കും ചടങ്ങുകൾക്കും പാരിഷ് ഓഡിറ്റോറിയം',
      textEn: '600 seats, air-conditioned dining hall, stage, sound system and parking. Book online.', textMl: '600 ഇരിപ്പിടങ്ങൾ, എസി ഭക്ഷണഹാൾ, സ്റ്റേജ്, സൗണ്ട് സിസ്റ്റം, പാർക്കിംഗ്. ഓൺലൈനായി ബുക്ക് ചെയ്യാം.',
      ctaEn: 'Book now', ctaMl: 'ബുക്ക് ചെയ്യാം' },
    { icon: '🎶', en: 'Join the parish choir', ml: 'ഇടവക ഗായകസംഘത്തിൽ ചേരൂ',
      textEn: 'Practice every Saturday at 4:00 PM. All ages welcome.', textMl: 'എല്ലാ ശനിയാഴ്ചയും വൈകിട്ട് 4:00-ന് പരിശീലനം. എല്ലാ പ്രായക്കാർക്കും സ്വാഗതം.' },
    { icon: '📖', en: 'Catechism admissions open', ml: 'വേദപാഠ പ്രവേശനം ആരംഭിച്ചു',
      textEn: 'Register children for classes 1–12 at the parish office.', textMl: '1 മുതൽ 12 വരെ ക്ലാസുകളിലേക്ക് കുട്ടികളെ പള്ളി ഓഫീസിൽ രജിസ്റ്റർ ചെയ്യാം.' },
    { icon: '🏠', en: 'A home for every family', ml: 'എല്ലാ കുടുംബത്തിനും ഒരു വീട്',
      textEn: 'Support the parish housing project for families in need.', textMl: 'ആവശ്യക്കാരായ കുടുംബങ്ങൾക്കുള്ള ഇടവക ഭവനപദ്ധതിയെ പിന്തുണയ്ക്കൂ.' }
  ],

  auditorium: {
    en: 'Calvary Hill Parish Auditorium', ml: 'കാൽവരി ഹിൽ പാരിഷ് ഓഡിറ്റോറിയം',
    features: [
      { en: 'Main hall: 600 seats', ml: 'പ്രധാന ഹാൾ: 600 ഇരിപ്പിടങ്ങൾ' },
      { en: 'AC dining hall: 250 seats', ml: 'എസി ഭക്ഷണഹാൾ: 250 ഇരിപ്പിടങ്ങൾ' },
      { en: 'Stage, lights & sound system', ml: 'സ്റ്റേജ്, ലൈറ്റ്, സൗണ്ട് സിസ്റ്റം' },
      { en: 'Parking for 120 cars', ml: '120 കാറുകൾക്ക് പാർക്കിംഗ്' }
    ],
    rates: [
      { en: 'Half day (morning or evening)', ml: 'അര ദിവസം (രാവിലെ / വൈകിട്ട്)', price: '₹15,000' },
      { en: 'Full day', ml: 'മുഴുവൻ ദിവസം', price: '₹25,000' },
      { en: 'Parishioners', ml: 'ഇടവകാംഗങ്ങൾക്ക്', price: '20% off' }
    ],
    // Dates that are already taken (YYYY-MM-DD). The form warns if someone picks one.
    bookedDates: ['2027-01-09', '2027-01-16', '2027-01-23', '2027-01-30']
  }
};
