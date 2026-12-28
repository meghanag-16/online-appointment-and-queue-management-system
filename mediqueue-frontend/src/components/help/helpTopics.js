import { SITE } from '../../config/site'

/**
 * What the help assistant knows. To teach it something, add a topic:
 *   roles     who it is for: a role, or VISITOR for people who are not signed in
 *   question  shown as a suggestion, and searched
 *   phrases   other ways people ask it
 *   answer    one or two sentences; `steps` adds a numbered list
 *   links     pages to open, [path, label]
 * The first four topics of a role are its opening suggestions. Keep answers true to what the pages do.
 * After a change run `npm run export-help`, which gives the backend's AI the same text.
 */
const EVERYONE = ['PATIENT', 'DOCTOR', 'LAB_TECHNICIAN', 'RECEPTIONIST', 'ADMINISTRATOR']
const STAFF = EVERYONE.filter(role => role !== 'PATIENT')
const DESK = ['RECEPTIONIST', 'ADMINISTRATOR']

export const TOPICS = [
  // ── visitors ──────────────────────────────────────────────────────────────
  {
    id: 'register',
    roles: ['VISITOR'],
    question: 'How do I create an account?',
    phrases: ['sign up', 'register', 'new patient', 'join', 'open account'],
    answer:
      'Patients can sign up themselves: open Register, fill in your details and choose a username and password. Staff accounts are made by the hospital administrator.',
    links: [['/register', 'Register']],
  },
  {
    id: 'login',
    roles: ['VISITOR'],
    question: 'How do I sign in?',
    phrases: ['log in', 'login', 'staff login', 'doctor login', 'cannot log in', 'invalid username or password'],
    answer:
      'Open Sign in and enter your username and password. Doctors and staff use the username and password given by the hospital administrator.',
    links: [['/login', 'Sign in']],
  },
  // ── patients (visitors may ask these too) ─────────────────────────────────
  {
    id: 'book',
    roles: ['PATIENT', 'VISITOR'],
    question: 'How do I book an appointment?',
    phrases: ['make appointment', 'schedule a visit', 'see a doctor', 'book slot', 'reserve time', 'consultation'],
    answer: 'You can book any open time with any doctor:',
    steps: [
      'Open Book Slot in the menu.',
      'Search for a doctor and select them.',
      'Pick a day and an open time.',
      'Add the reason for your visit if you like, then press Book Appointment.',
    ],
    links: [['/patient/book', 'Book Slot']],
  },
  {
    id: 'change',
    roles: ['PATIENT', 'VISITOR'],
    question: 'How do I cancel or reschedule?',
    phrases: [
      'cancel appointment',
      'cancel booking',
      'reschedule appointment',
      'change time',
      'move my visit',
      'postpone',
      'too late to change online',
      'cannot cancel',
    ],
    answer:
      'Open Appointments and use Reschedule or Cancel next to the visit. This closes shortly before the visit (normally 2 hours); after that, please contact the front desk.',
    links: [['/patient/appointments', 'My Appointments']],
  },
  {
    id: 'reports',
    roles: ['PATIENT', 'VISITOR'],
    question: 'Where are my lab reports?',
    phrases: ['test results', 'blood test', 'download report', 'lab results', 'scan'],
    answer: 'They are under Lab Reports, where you can download them. You get a notification when a new one is ready.',
    links: [['/patient/reports', 'Lab Reports']],
  },
  {
    id: 'pay',
    roles: ['PATIENT', 'VISITOR'],
    question: 'How do I pay my bill?',
    phrases: ['payment', 'pay online', 'pending bill', 'upi', 'card', 'cash', 'insurance', 'invoice'],
    answer:
      'Bills are paid at the front desk, by cash, card, UPI, net banking or insurance. Online payment is not available. The Billing page shows what is due and what is paid.',
    links: [['/patient/billing', 'Billing']],
  },
  {
    id: 'fees',
    roles: ['PATIENT', 'VISITOR', 'RECEPTIONIST', 'ADMINISTRATOR'],
    question: 'How much does a visit cost?',
    phrases: [
      'consultation fee',
      'charges',
      'price',
      'emergency rate',
      'follow-up charge',
      'why is my bill higher',
      'charged more',
      'extra charge',
      'is it free',
    ],
    answer:
      'Each doctor has a consultation fee. A standard visit costs the full fee, a follow-up half of it, and a high-priority (emergency) visit one and a half times. The bill shows which rule was used.',
  },
  {
    id: 'refund',
    roles: ['PATIENT', 'VISITOR'],
    question: 'Do I get a refund if I cancel?',
    phrases: ['money back', 'refund', 'charged for cancelled visit'],
    answer:
      'If you cancel before paying, the bill becomes void and nothing is owed. If you had already paid, ask the front desk about the refund.',
    links: [['/patient/billing', 'Billing']],
  },
  {
    id: 'turn',
    roles: ['PATIENT', 'VISITOR'],
    question: 'When will it be my turn?',
    phrases: ['queue', 'my place in line', 'waiting time', 'how long wait', 'token number', 'position in queue'],
    answer:
      'Patients are normally seen in order of their booked time, with urgent cases first, so please arrive about 10 minutes early. The front desk can tell you your current place in the queue.',
    links: [['/patient/appointments', 'My Appointments']],
  },
  {
    id: 'missed',
    roles: ['PATIENT', 'VISITOR'],
    question: 'What if I am late or miss my visit?',
    phrases: [
      'what can i do if i miss my appointment',
      'missed my appointment',
      'running late',
      'late',
      'no-show',
      'did not go',
    ],
    answer:
      'If you are running late, call the front desk. If you miss the visit it may be marked as a no-show; you can then book a new time.',
    links: [['/patient/book', 'Book Slot']],
  },
  {
    id: 'family',
    roles: ['PATIENT', 'VISITOR'],
    question: 'Can I book for a family member?',
    phrases: ['book for my mother', 'book for my child', 'someone else', 'husband wife father son daughter parent'],
    answer:
      'Your account books visits for you only, so records stay with the right person. A family member can create their own account, or the front desk can book for them.',
  },
  {
    id: 'close-account',
    roles: ['PATIENT'],
    question: 'How do I close my account?',
    phrases: ['delete my account', 'remove account', 'deactivate account'],
    answer: 'Please contact the hospital: an administrator can deactivate it for you.',
  },
  {
    id: 'prescriptions',
    roles: ['PATIENT', 'VISITOR'],
    question: 'Where are my prescriptions?',
    phrases: ['medicines prescribed', 'medication list', 'doctor advice', 'follow-up date'],
    answer: 'Open Prescriptions for the diagnosis, medications, advice and follow-up date from each visit.',
    links: [['/patient/prescriptions', 'Prescriptions']],
  },
  {
    id: 'record',
    roles: ['PATIENT', 'VISITOR'],
    question: 'Where is my medical record?',
    phrases: ['medical history', 'my records', 'past diagnoses', 'treatment notes', 'health record'],
    answer: 'My Records brings together the diagnoses and treatment notes from your visits.',
    links: [['/patient/records', 'My Records']],
  },
  {
    id: 'complain',
    roles: ['PATIENT', 'VISITOR'],
    question: 'How do I raise a complaint?',
    phrases: [
      'complain',
      'complain about staff',
      'report a problem',
      'feedback',
      'not happy',
      'issue with staff',
      'complaint status',
      'grievance',
    ],
    answer:
      'Open Complaints, choose the issue type and describe what happened. You can attach it to an appointment or a bill, and follow it there from open to resolved.',
    links: [['/patient/complaints', 'Complaints']],
  },
  {
    id: 'slots',
    roles: ['PATIENT', 'VISITOR', 'RECEPTIONIST'],
    question: 'Why can I not find a free time?',
    phrases: ['no slots available', 'slot taken', 'fully booked', 'how far ahead can i book', 'next available'],
    answer:
      'Only open times in the coming days are shown (normally a week ahead), and a time disappears once someone books it. Try another day or another doctor in the same department.',
  },
  {
    id: 'departments',
    roles: ['PATIENT', 'VISITOR'],
    question: 'Which doctor or department should I choose?',
    phrases: [
      'find a doctor',
      'specialist',
      'cardiologist heart',
      'orthopedics bone joint',
      'pediatrics child baby',
      'dermatology skin hair rash',
      'general medicine',
    ],
    answer:
      'Cardiology looks after the heart, Orthopedics bones and joints, Pediatrics children, and Dermatology skin and hair. If you are not sure, start with General Medicine. You can search by name or specialisation when you book.',
    links: [['/patient/book', 'Find a doctor']],
  },
  {
    id: 'bring',
    roles: ['PATIENT', 'VISITOR'],
    question: 'What should I bring to my visit?',
    phrases: ['documents needed', 'before my visit', 'prepare', 'photo id', 'arrive early'],
    answer:
      'A photo ID, any earlier prescriptions, and recent test results or scans if you have them. Please arrive about 10 minutes before your time.',
  },
  {
    id: 'what-is',
    overview: true,
    roles: ['VISITOR', 'PATIENT'],
    question: 'What can I do on MediQueue?',
    phrases: [
      'what is mediqueue',
      'how to use this website',
      'about this website',
      'features',
      'what does this site do',
      'services',
      'platform',
      'how does this platform work',
    ],
    answer:
      'Find a doctor and book, move or cancel a visit online. Your prescriptions, lab reports, bills and medical record are kept together in your account.',
  },

  // ── doctors ───────────────────────────────────────────────────────────────
  {
    id: 'what-is-doctor',
    overview: true,
    roles: ['DOCTOR'],
    question: 'What can I do on MediQueue?',
    phrases: ['what is mediqueue', 'features', 'platform', 'how does this platform work'],
    answer: 'See your queue and appointments, call patients in, write prescriptions and look up a patient’s history.',
  },
  {
    id: 'what-is-lab',
    overview: true,
    roles: ['LAB_TECHNICIAN'],
    question: 'What can I do on MediQueue?',
    phrases: ['what is mediqueue', 'features', 'platform', 'how does this platform work'],
    answer: 'Upload lab reports for patients and see the reports already uploaded.',
  },
  {
    id: 'what-is-desk',
    overview: true,
    roles: ['RECEPTIONIST'],
    question: 'What can I do on MediQueue?',
    phrases: ['what is mediqueue', 'features', 'platform', 'how does this platform work'],
    answer: 'Book, move or cancel visits for patients, manage the queue and record payments.',
  },
  {
    id: 'what-is-admin',
    overview: true,
    roles: ['ADMINISTRATOR'],
    question: 'What can I do on MediQueue?',
    phrases: ['what is mediqueue', 'features', 'platform', 'how does this platform work'],
    answer:
      'Manage staff accounts, doctors, departments, working hours, queues, complaints and messages to everyone, and see bills and the audit log.',
  },
  {
    id: 'doctor-queue',
    roles: ['DOCTOR'],
    question: 'How do I see my next patient?',
    phrases: [
      'call next patient',
      'queue',
      'start consultation',
      'finish visit',
      'no-show',
      'patient absent',
      'patient did not come',
      'missed',
    ],
    answer: 'Everything happens on the Queue page:',
    steps: [
      'Press Call next patient.',
      'Press Start when they arrive, or No-show if they do not.',
      'Write the prescription, then press Finish.',
    ],
    links: [['/doctor/queue', 'Queue']],
  },
  {
    id: 'doctor-prescribe',
    roles: ['DOCTOR'],
    question: 'How do I write a prescription?',
    phrases: ['prescribe medicine', 'issue prescription', 'diagnosis', 'follow-up date', 'pending prescriptions'],
    answer:
      'Press Write prescription next to the patient in your queue, or open Prescriptions and choose the appointment. Add the diagnosis and medications; advice and a follow-up date are optional.',
    links: [['/doctor/prescriptions', 'Prescriptions']],
  },
  {
    id: 'doctor-history',
    roles: ['DOCTOR'],
    question: "Where is a patient's history?",
    phrases: ['medical record', 'past visits', 'previous reports', 'lab reports of patient'],
    answer: 'Press History next to the patient in your queue.',
    links: [['/doctor/queue', 'Queue']],
  },
  {
    id: 'doctor-appointments',
    roles: ['DOCTOR'],
    question: 'Where are my appointments?',
    phrases: ['my schedule', 'upcoming patients', 'todays appointments', 'calendar'],
    answer: 'Appointments lists your visits; the Dashboard shows today at a glance.',
    links: [['/doctor/appointments', 'Appointments']],
  },
  {
    id: 'doctor-order',
    roles: ['DOCTOR', ...DESK],
    question: 'How is the queue ordered?',
    phrases: ['queue order', 'high priority first', 'who is next', 'queue refresh', 'position'],
    answer:
      'The patient already called comes first, then high-priority patients, then everyone else by booked time. The page updates by itself every few seconds.',
  },

  // ── lab ───────────────────────────────────────────────────────────────────
  {
    id: 'lab-upload',
    roles: ['LAB_TECHNICIAN'],
    question: 'How do I upload a report?',
    phrases: ['attach file', 'add lab report', 'send results to patient', 'upload pdf'],
    answer: 'On Upload Reports:',
    steps: [
      'Find the appointment and select it.',
      'Enter the test name and choose the file.',
      'Add remarks if needed, then upload. The patient is notified.',
    ],
    links: [['/lab/dashboard', 'Upload Reports']],
  },
  {
    id: 'lab-files',
    roles: ['LAB_TECHNICIAN'],
    question: 'Which files can I upload?',
    phrases: ['file type', 'file size', 'pdf png jpeg', 'upload failed', 'file too large', 'format'],
    answer: 'PDF, PNG or JPEG files, up to 10 MB each.',
    links: [['/lab/dashboard', 'Upload Reports']],
  },
  {
    id: 'lab-all',
    roles: ['LAB_TECHNICIAN'],
    question: 'Where are the reports already uploaded?',
    phrases: ['old reports', 'all reports', 'find report', 'uploaded earlier'],
    answer: 'All Reports lists every report, newest first, with a filter to find one.',
    links: [['/lab/reports', 'All Reports']],
  },

  // ── front desk and administrator ──────────────────────────────────────────
  {
    id: 'desk-book',
    roles: ['RECEPTIONIST'],
    question: 'How do I book for a patient?',
    phrases: ['walk-in', 'book appointment', 'new booking', 'emergency patient', 'phone booking'],
    answer: 'On the Appointments page:',
    steps: [
      'Press Book for Patient.',
      'Choose the patient, the doctor and a time.',
      'Set High priority if it is urgent, then press Book Appointment.',
    ],
    links: [['/receptionist/appointments', 'Appointments']],
  },
  {
    id: 'desk-new-patient',
    roles: ['RECEPTIONIST'],
    question: 'How does a new patient get an account?',
    phrases: ['register patient', 'add patient', 'new patient', 'patient not found', 'sign up a patient'],
    answer:
      'Patients create their own account from the Register page, on their phone for example. After that you can find them by name and book for them.',
  },
  {
    id: 'desk-payment',
    roles: ['RECEPTIONIST'],
    question: 'How do I record a payment?',
    phrases: ['mark paid', 'collect payment', 'refund a bill', 'payment failed', 'cash card upi', 'billing'],
    answer:
      'Open Billing, find the bill by patient or number, choose the payment method and press Mark paid. A paid bill can be refunded from the same place.',
    links: [['/receptionist/billing', 'Billing']],
  },
  {
    id: 'desk-change',
    roles: ['RECEPTIONIST'],
    question: 'How do I change or cancel an appointment?',
    phrases: ['reschedule', 'cancel', 'move visit', 'change status', 'confirm appointment', 'find old appointment'],
    answer:
      'On Appointments, find it by date, status or name. The row has Reschedule, Cancel and the status list. Patients are notified.',
    links: [['/receptionist/appointments', 'Appointments']],
  },
  {
    id: 'desk-priority',
    roles: ['RECEPTIONIST'],
    question: 'How do I move an urgent patient up?',
    phrases: ['high priority', 'emergency', 'queue', 'mark priority', 'skip the queue'],
    answer:
      'Press Mark high priority next to the patient on Queues or Appointments. They move ahead of everyone still waiting, and the emergency rate applies.',
    links: [['/receptionist/queue', 'Queues']],
  },
  {
    id: 'admin-staff',
    roles: ['ADMINISTRATOR'],
    question: 'How do I add a staff member?',
    phrases: ['create user', 'new receptionist', 'lab technician account', 'staff account', 'add employee'],
    answer:
      'Open Users and press Create User. A temporary password is generated, which they must change when they first sign in. Doctors are added on the Doctors page.',
    links: [
      ['/admin/users', 'Users'],
      ['/admin/doctors', 'Doctors'],
    ],
  },
  {
    id: 'admin-slots',
    roles: ['ADMINISTRATOR'],
    question: 'How do I change working hours and slots?',
    phrases: [
      'slot length',
      'opening hours',
      'lunch break',
      'working days',
      'booking window',
      'cancel cutoff',
      'cancel deadline',
      'holiday',
    ],
    answer:
      'Slot Settings holds the slot length, opening hours, break, working days, how far ahead people can book, and how late patients can cancel.',
    links: [['/admin/settings', 'Slot Settings']],
  },
  {
    id: 'admin-reset',
    roles: ['ADMINISTRATOR'],
    question: "How do I reset someone's password?",
    phrases: ['forgot password user', 'locked out', 'temporary password', 'new password for staff'],
    answer: 'Open Users, find the person and press Reset password. Give them the temporary password it shows.',
    links: [['/admin/users', 'Users']],
  },
  {
    id: 'admin-suspend',
    roles: ['ADMINISTRATOR'],
    question: 'How do I suspend an account?',
    phrases: ['deactivate user', 'block user', 'activate account', 'remove staff', 'disable doctor'],
    answer:
      'Open Users and choose Suspend, Deactivate or Activate. It takes effect at once. If it is a doctor, their upcoming appointments are cancelled and the patients notified.',
    links: [['/admin/users', 'Users']],
  },
  {
    id: 'admin-doctors',
    roles: ['ADMINISTRATOR'],
    question: 'How do I add or edit a doctor?',
    phrases: [
      'onboard doctor',
      'consultation fee',
      'change specialization',
      'qualification',
      'new doctor',
      'change doctor fee',
    ],
    answer: 'On Doctors you can onboard a doctor and edit their department, specialization, qualification and fee.',
    links: [['/admin/doctors', 'Doctors']],
  },
  {
    id: 'admin-departments',
    roles: ['ADMINISTRATOR'],
    question: 'How do I add a department?',
    phrases: ['new department', 'create department', 'list departments'],
    answer: 'Open Departments, enter the name and add it.',
    links: [['/admin/departments', 'Departments']],
  },
  {
    id: 'admin-complaints',
    roles: ['ADMINISTRATOR'],
    question: 'How do I handle complaints?',
    phrases: ['resolve complaint', 'patient feedback', 'under review', 'resolution note'],
    answer: 'Open Complaints, take one into review, and add a resolution note when you resolve it.',
    links: [['/admin/complaints', 'Complaints']],
  },
  {
    id: 'admin-queue',
    roles: ['ADMINISTRATOR'],
    question: 'How do I change the order of a queue?',
    phrases: ['move patient up', 'queue position', 'override queue', 'high priority', 'clear override'],
    answer:
      'On Queues, choose the doctor, then use the up and down arrows, or Mark high priority. Clear override returns a patient to the normal order.',
    links: [['/admin/queue', 'Queues']],
  },
  {
    id: 'admin-alert',
    roles: ['ADMINISTRATOR'],
    question: 'How do I send a message to everyone?',
    phrases: ['general alert', 'announcement', 'notify all patients', 'broadcast', 'send reminders'],
    answer: 'On the Dashboard, use Send a general alert and choose who gets it. Due reminders can be sent there too.',
    links: [['/admin/dashboard', 'Dashboard']],
  },
  {
    id: 'admin-audit',
    roles: ['ADMINISTRATOR'],
    question: 'Where can I see who did what?',
    phrases: ['audit log', 'activity history', 'who cancelled', 'track changes'],
    answer: 'The Audit Log lists key actions, newest first, with filters for action, date and text.',
    links: [['/admin/audit', 'Audit Log']],
  },
  {
    id: 'admin-billing',
    roles: ['ADMINISTRATOR'],
    question: 'Where are the bills?',
    phrases: ['billing', 'payments', 'refund', 'mark paid', 'record a payment'],
    answer: 'Billing shows every bill. Choose a payment method and press Mark paid, or refund a paid one.',
    links: [['/admin/billing', 'Billing']],
  },

  // ── everyone ──────────────────────────────────────────────────────────────
  {
    id: 'forgot',
    roles: ['VISITOR', 'PATIENT', ...STAFF.filter(role => role !== 'ADMINISTRATOR')],
    question: 'I forgot my password',
    phrases: ['reset password', 'lost password', 'cannot remember password', 'locked out', 'forgot username'],
    answer:
      'Please contact the hospital. The administrator can reset it and give you a temporary password, which you change when you next sign in.',
  },
  {
    id: 'password',
    roles: EVERYONE,
    question: 'How do I change my password?',
    phrases: ['new password', 'update password', 'change my login'],
    answer: 'Open My Profile and use Change password. The new one needs at least 8 characters.',
    links: [['/profile', 'My Profile']],
  },
  {
    id: 'profile',
    roles: EVERYONE,
    question: 'How do I update my details?',
    phrases: [
      'change phone number',
      'update phone number',
      'change email',
      'edit profile',
      'update address',
      'emergency contact',
      'my name',
    ],
    answer: 'Open My Profile to see and edit your personal details.',
    links: [['/profile', 'My Profile']],
  },
  {
    id: 'notifications',
    roles: EVERYONE,
    question: 'Where are my notifications?',
    phrases: ['bell', 'reminders', 'alerts', 'email or sms', 'did not get message', 'unread'],
    answer:
      'Press the bell at the top of the page. Messages appear here in the app only, not by email or SMS. Patients also get a reminder about a day before each visit.',
  },
  {
    id: 'logout',
    roles: EVERYONE,
    question: 'How do I sign out?',
    phrases: ['log out', 'logout', 'leave', 'shared computer'],
    answer: 'Press Logout at the top right of the page. Always do this on a shared computer.',
  },
  {
    id: 'trouble',
    roles: ['VISITOR', ...EVERYONE],
    question: 'The page is not loading',
    phrases: ['cannot reach server', 'error', 'slow', 'website not working', 'stuck', 'server busy', 'try again'],
    answer:
      'Wait about a minute and try again: after a quiet spell the server needs a moment to start. If it still fails, check your internet connection or contact the front desk.',
  },
  {
    id: 'privacy',
    roles: ['VISITOR', 'PATIENT'],
    question: 'Who can see my information?',
    phrases: ['privacy', 'is my data safe', 'secure', 'confidential'],
    answer:
      'You, and the hospital staff who need it for your care. Other patients cannot see it. MediQueue does not store what you type in this chat. If AI answers are switched on, a question the built-in help cannot answer is sent to an outside AI service, without your name or account details. When you ask about your own visits, they are looked up with your account, as on the other pages.',
  },
  {
    id: 'contact',
    roles: ['VISITOR', ...EVERYONE],
    question: 'How do I contact the hospital?',
    phrases: [
      'phone number',
      'call the front desk',
      'email address',
      'opening hours',
      'where are you',
      'talk to a person',
    ],
    answer: `Call ${SITE.phone} or write to ${SITE.email}. ${SITE.address}. Open ${SITE.hours}.`,
  },
]
