import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import csvParser from 'csv-parser';
import { APPGR_II_2025_PART_A } from '../seeds/appgrIi2025PartA.js';
import { APPGR_II_2025_PART_B } from '../seeds/appgrIi2025PartB.js';
import { CCSE_2026_PART_AB } from '../seeds/ccse2026PartAB.js';
import { CCSE_2026_PART_C } from '../seeds/ccse2026PartC.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const EXAMS = [
  { id: 'g1', num: 'I', en: 'Group 1 Services', ta: 'குரூப் 1 தேர்வுகள்' },
  { id: 'g2', num: 'II', en: 'Group 2 & 2A', ta: 'குரூப் 2 & 2A' },
  { id: 'g4', num: 'IV', en: 'Group 4 & VAO', ta: 'குரூப் 4 & VAO' },
];

export const SUBJECTS = [
  {
    id: 'sci',
    examIds: ['g1', 'g2', 'g4'],
    en: 'General Science',
    ta: 'பொது அறிவியல்',
    path: 'M9 3h6m-5 0v5.2L5.2 17a2 2 0 0 0 1.7 3h10.2a2 2 0 0 0 1.7-3L14 8.2V3',
  },
  {
    id: 'pol',
    examIds: ['g1', 'g2', 'g4'],
    en: 'Indian Polity',
    ta: 'இந்திய ஆட்சியியல்',
    path: 'M3 10h18M5 10v8m4-8v8m6-8v8m4-8v8M2 20h20M12 3 3 8h18z',
  },
  {
    id: 'inm',
    examIds: ['g1', 'g2', 'g4'],
    en: 'Indian National Movement',
    ta: 'இந்திய தேசிய இயக்கம்',
    path: 'M5 21V4m0 0h11l-2 4 2 4H5',
  },
  {
    id: 'tn',
    examIds: ['g1', 'g2', 'g4'],
    en: 'Tamil Nadu History & Heritage',
    ta: 'தமிழ்நாடு வரலாறு மற்றும் மரபு',
    path: 'M12 3 4 9v11h16V9l-8-6Zm0 0v6m-4 11v-5a4 4 0 0 1 8 0v5',
  },
  {
    id: 'geo',
    examIds: ['g1', 'g2', 'g4'],
    en: 'Geography',
    ta: 'புவியியல்',
    path: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM3.6 9h16.8M3.6 15h16.8M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18',
  },
  {
    id: 'eco',
    examIds: ['g1', 'g2', 'g4'],
    en: 'Indian Economy',
    ta: 'இந்தியப் பொருளாதாரம்',
    path: 'M4 19h16M7 16V9m5 7V5m5 11v-4',
  },
  {
    id: 'apt',
    examIds: ['g1', 'g2', 'g4'],
    en: 'Aptitude & Mental Ability',
    ta: 'திறனறிவும் மனக்கணக்கு நுண்ணறிவும்',
    path: 'M4 5a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5Zm4 4h2m4 0h2m-8 4h2m4 0h2m-8 4h8',
  },
  {
    id: 'law',
    examIds: ['g1', 'g2', 'g4'],
    en: 'Law (Degree Standard)',
    ta: 'சட்டம் (பட்டப்படிப்புத் தரம்)',
    path: 'M12 3v18M5 7h14M5 7l-2 7a3 3 0 0 0 6 0L7 7m12 0-2 7a3 3 0 0 0 6 0l-2-7M9 21h6',
  },
  {
    id: 'eng',
    examIds: ['g1', 'g2', 'g4'],
    en: 'General English',
    ta: 'பொது ஆங்கிலம்',
    path: 'M4 19.5A2.5 2.5 0 0 1 6.5 17H20M4 19.5V5a2 2 0 0 1 2-2h14v18H6.5A2.5 2.5 0 0 1 4 19.5zM9 7h6M9 11h4',
  },
  {
    id: 'tam',
    examIds: ['g4'],
    en: 'General Tamil',
    ta: 'பொதுத் தமிழ்',
    path: 'M4 19.5A2.5 2.5 0 0 1 6.5 17H20M4 19.5V5a2 2 0 0 1 2-2h14v18H6.5A2.5 2.5 0 0 1 4 19.5zM8 8h8M8 12h6',
  },
];

export const TOPICS = [
  // General Science (sci)
  { id: 1, subjectId: 'sci', unitIndex: 1, unitEn: 'Unit 1 · Physics & Space', unitTa: 'அலகு 1 · இயற்பியல் & விண்வெளி', en: 'Nature of Universe, Mechanics & Units', ta: 'பேரண்டத்தின் இயல்பு, இயக்கவியல் & அலகுகள்' },
  { id: 2, subjectId: 'sci', unitIndex: 1, unitEn: 'Unit 1 · Physics & Space', unitTa: 'அலகு 1 · இயற்பியல் & விண்வெளி', en: 'Electricity, Magnetism & Light', ta: 'மின்னியல், காந்தவியல் & ஒளியியல்' },
  { id: 3, subjectId: 'sci', unitIndex: 1, unitEn: 'Unit 1 · Physics & Space', unitTa: 'அலகு 1 · இயற்பியல் & விண்வெளி', en: 'Human Physiology, Ecology & Health', ta: 'மனித உடலியல், சுற்றுச்சூழல் & நலம்' },

  // Indian Polity (pol)
  { id: 4, subjectId: 'pol', unitIndex: 1, unitEn: 'Unit 1 · Constitution & Rights', unitTa: 'அலகு 1 · அரசியலமைப்பு & உரிமைகள்', en: 'Constitution, Preamble & Fundamental Rights', ta: 'அரசியலமைப்பு, முகவுரை & அடிப்படை உரிமைகள்' },
  { id: 5, subjectId: 'pol', unitIndex: 1, unitEn: 'Unit 1 · Constitution & Rights', unitTa: 'அலகு 1 · அரசியலமைப்பு & உரிமைகள்', en: 'Union Executive, Elections & Federalism', ta: 'மத்திய நிர்வாகம், தேர்தல் & கூட்டாட்சி' },
  { id: 6, subjectId: 'pol', unitIndex: 1, unitEn: 'Unit 1 · Constitution & Rights', unitTa: 'அலகு 1 · அரசியலமைப்பு & உரிமைகள்', en: 'Panchayat Raj, Municipalities & Local Governance', ta: 'பஞ்சாயத்து ராஜ், நகராட்சிகள் & உள்ளாட்சி' },

  // Indian National Movement & History (inm)
  { id: 7, subjectId: 'inm', unitIndex: 1, unitEn: 'Unit 1 · Freedom Struggle', unitTa: 'அலகு 1 · விடுதலைப் போராட்டம்', en: 'Early Uprisings & Social Reformers', ta: 'தொடக்ககால எழுச்சிகள் & சீர்திருத்தவாதிகள்' },
  { id: 8, subjectId: 'inm', unitIndex: 1, unitEn: 'Unit 1 · Freedom Struggle', unitTa: 'அலகு 1 · விடுதலைப் போராட்டம்', en: 'Gandhian Era & Vedaranyam Satyagraha', ta: 'காந்திய காலகட்டம் & வேதாரண்யம் சத்தியாகிரகம்' },
  { id: 9, subjectId: 'inm', unitIndex: 1, unitEn: 'Unit 1 · Freedom Struggle', unitTa: 'அலகு 1 · விடுதலைப் போராட்டம்', en: 'Revolutionary Movements & Forward Bloc', ta: 'புரட்சிகர இயக்கங்கள் & பார்வர்டு பிளாக்' },
  { id: 17, subjectId: 'inm', unitIndex: 2, unitEn: 'Unit 2 · History & Culture of India', unitTa: 'அலகு 2 · இந்திய வரலாறு மற்றும் பண்பாடு', en: 'Indus Valley, Guptas, Mughals & Vijayanagara', ta: 'சிந்து சமவெளி, குப்தர்கள், முகலாயர்கள் & விஜயநகரம்' },

  // Tamil Nadu History & Heritage (tn)
  { id: 10, subjectId: 'tn', unitIndex: 1, unitEn: 'Unit 1 · Sangam & Cholas', unitTa: 'அலகு 1 · சங்க காலம் & சோழர்கள்', en: 'Sangam Literature & Thirukkural', ta: 'சங்க இலக்கியம் & திருக்குறள்' },
  { id: 11, subjectId: 'tn', unitIndex: 1, unitEn: 'Unit 1 · Sangam & Cholas', unitTa: 'அலகு 1 · சங்க காலம் & சோழர்கள்', en: 'Chola Architecture, Epigraphy & Tamil Heritage', ta: 'சோழர் கட்டிடக்கலை, கல்வெட்டுகள் & தமிழ் மரபு' },
  { id: 12, subjectId: 'tn', unitIndex: 1, unitEn: 'Unit 1 · Sangam & Cholas', unitTa: 'அலகு 1 · சங்க காலம் & சோழர்கள்', en: 'Justice Party & Socio-Political Movements', ta: 'நீதிக்கட்சி & சமூக-அரசியல் இயக்கங்கள்' },

  // Geography (geo)
  { id: 13, subjectId: 'geo', unitIndex: 1, unitEn: 'Unit 1 · India & Tamil Nadu', unitTa: 'அலகு 1 · இந்தியா & தமிழ்நாடு', en: 'Physical Features, Minerals & Ports', ta: 'இயற்கை அமைப்பு, கனிமங்கள் & துறைமுகங்கள்' },
  { id: 14, subjectId: 'geo', unitIndex: 1, unitEn: 'Unit 1 · India & Tamil Nadu', unitTa: 'அலகு 1 · இந்தியா & தமிழ்நாடு', en: 'Rivers, Monsoon & Atmosphere', ta: 'நதிகள், பருவமழை & வளிமண்டலம்' },

  // Indian Economy (eco)
  { id: 15, subjectId: 'eco', unitIndex: 1, unitEn: 'Unit 1 · Planning & Welfare', unitTa: 'அலகு 1 · திட்டமிடல் & நலத்திட்டங்கள்', en: 'Economic Planning, Banking & Indicators', ta: 'பொருளாதாரத் திட்டமிடல், வங்கி & குறியீடுகள்' },
  { id: 16, subjectId: 'eco', unitIndex: 1, unitEn: 'Unit 1 · Planning & Welfare', unitTa: 'அலகு 1 · திட்டமிடல் & நலத்திட்டங்கள்', en: 'Tamil Nadu & Union Welfare Schemes', ta: 'தமிழ்நாடு & மத்திய நலத்திட்டங்கள்' },

  // Aptitude & Mental Ability (apt)
  { id: 18, subjectId: 'apt', unitIndex: 1, unitEn: 'Unit 1 · Simplification & Reasoning', unitTa: 'அலகு 1 · சுருக்குதல் & காரணவியல்', en: 'Polynomials, HCF, LCM & Exponents', ta: 'பல்லுறுப்புக்கோவை, மீ.பொ.வ, மீ.பொ.ம & அடுக்குகள்' },
  { id: 19, subjectId: 'apt', unitIndex: 1, unitEn: 'Unit 1 · Simplification & Reasoning', unitTa: 'அலகு 1 · சுருக்குதல் & காரணவியல்', en: 'Number Series, Coding & Logical Reasoning', ta: 'எண் தொடர், குறியீட்டெழுத்து & தர்க்கக் காரணவியல்' },
  { id: 20, subjectId: 'apt', unitIndex: 2, unitEn: 'Unit 2 · Commercial Math & Mensuration', unitTa: 'அலகு 2 · வணிகக் கணிதம் & அளவியல்', en: 'Simple & Compound Interest, Ratio & Time-Work', ta: 'தனிவட்டி, கூட்டுவட்டி, விகிதம் & நேரம்-வேலை' },
  { id: 21, subjectId: 'apt', unitIndex: 2, unitEn: 'Unit 2 · Commercial Math & Mensuration', unitTa: 'அலகு 2 · வணிகக் கணிதம் & அளவியல்', en: 'Mensuration & Probability', ta: 'அளவியல் & நிகழ்தகவு' },

  // Law (Degree Standard) (law)
  { id: 22, subjectId: 'law', unitIndex: 1, unitEn: 'Unit 1 · Substantive & Procedural Criminal Law', unitTa: 'அலகு 1 · குற்றவியல் & நடைமுறைச் சட்டங்கள்', en: 'Bharatiya Nyaya Sanhita (BNS) & IPC', ta: 'பாரதிய நியாய சன்ஹிதா (BNS) & இ.த.ச' },
  { id: 23, subjectId: 'law', unitIndex: 1, unitEn: 'Unit 1 · Substantive & Procedural Criminal Law', unitTa: 'அலகு 1 · குற்றவியல் & நடைமுறைச் சட்டங்கள்', en: 'BNSS & Criminal Procedure Code (CrPC)', ta: 'பாரதிய நாகரிக் சுரக்ஷா சன்ஹிதா & கு.ந.ச' },
  { id: 24, subjectId: 'law', unitIndex: 1, unitEn: 'Unit 1 · Substantive & Procedural Criminal Law', unitTa: 'அலகு 1 · குற்றவியல் & நடைமுறைச் சட்டங்கள்', en: 'Bharatiya Sakshya Adhiniyam (BSA) & Evidence Act', ta: 'பாரதிய சாட்சிய அதிநியம் & இந்திய சாட்சியச் சட்டம்' },
  { id: 25, subjectId: 'law', unitIndex: 2, unitEn: 'Unit 2 · Constitutional, Civil & Legal Services', unitTa: 'அலகு 2 · அரசியலமைப்பு, உரிமையியல் & சட்ட உதவி', en: 'Constitutional & Human Rights Jurisprudence', ta: 'அரசியலமைப்பு & மனித உரிமைகள் சட்டம்' },
  { id: 26, subjectId: 'law', unitIndex: 2, unitEn: 'Unit 2 · Constitutional, Civil & Legal Services', unitTa: 'அலகு 2 · அரசியலமைப்பு, உரிமையியல் & சட்ட உதவி', en: 'Civil Procedure Code & Legal Services Authorities Act', ta: 'உரிமையியல் விசாரணை முறைச் சட்டம் & சட்டப் பணிகள் ஆணைக்குழு' },
  { id: 27, subjectId: 'law', unitIndex: 3, unitEn: 'Unit 3 · Special & Tamil Nadu State Enactments', unitTa: 'அலகு 3 · சிறப்பு & தமிழ்நாடு மாநிலச் சட்டங்கள்', en: 'Tamil Nadu State Acts & Police Standing Orders', ta: 'தமிழ்நாடு மாநிலச் சட்டங்கள் & காவல்துறை நிலையான ஆணைகள்' },
  { id: 28, subjectId: 'law', unitIndex: 3, unitEn: 'Unit 3 · Special & Tamil Nadu State Enactments', unitTa: 'அலகு 3 · சிறப்பு & தமிழ்நாடு மாநிலச் சட்டங்கள்', en: 'Central Special & Social Welfare Legislations', ta: 'மத்திய சிறப்பு & சமூக நலச் சட்டங்கள்' },

  // General English (eng)
  { id: 29, subjectId: 'eng', unitIndex: 1, unitEn: 'Unit 1 · Grammar & Vocabulary', unitTa: 'அலகு 1 · இலக்கணம் & சொற்களஞ்சியம்', en: 'Parts of Speech, Tenses, Voice & Clauses', ta: 'சொல்வகை, காலம், செய்வினை-செயப்பாட்டுவினை & வாக்கியங்கள்' },
  { id: 30, subjectId: 'eng', unitIndex: 1, unitEn: 'Unit 1 · Grammar & Vocabulary', unitTa: 'அலகு 1 · இலக்கணம் & சொற்களஞ்சியம்', en: 'Vocabulary, Synonyms, Antonyms & Idioms', ta: 'சொற்களஞ்சியம், எதிர்ச்சொல், ஒலிப்புச் சொற்கள் & மரபுத்தொடர்கள்' },
  { id: 31, subjectId: 'eng', unitIndex: 2, unitEn: 'Unit 2 · Comprehension & Literature', unitTa: 'அலகு 2 · பத்திப் புரிதல் & ஆங்கில இலக்கியம்', en: 'Reading Comprehension, Letters & Translation', ta: 'பத்திப் புரிதல், கடிதங்கள் & மொழிபெயர்ப்பு' },
  { id: 32, subjectId: 'eng', unitIndex: 2, unitEn: 'Unit 2 · Comprehension & Literature', unitTa: 'அலகு 2 · பத்திப் புரிதல் & ஆங்கில இலக்கியம்', en: 'Literature: Prose, Poetry & Literary Works', ta: 'ஆங்கில இலக்கியம்: உரைநடை, கவிதை & படைப்புகள்' },

  // General Tamil (tam)
  { id: 33, subjectId: 'tam', unitIndex: 1, unitEn: 'Unit 1 · Grammar & Literature', unitTa: 'அலகு 1 · இலக்கணம் & இலக்கியம்', en: 'Tamil Eligibility, Grammar & Literature', ta: 'தமிழ் தகுதி, இலக்கணம் & இலக்கியம்' },
];

const SEED_QUESTIONS = [
  {
    topicId: 3,
    subjectId: 'sci',
    difficulty: 'EASY',
    en: 'Which vitamin is primarily synthesized in the human skin upon exposure to sunlight?',
    ta: 'சூரிய ஒளி படும்போது மனிதத் தோலில் முதன்மையாக உற்பத்தியாகும் வைட்டமின் எது?',
    options: [
      { en: 'Vitamin A', ta: 'வைட்டமின் A', isCorrect: false },
      { en: 'Vitamin C', ta: 'வைட்டமின் C', isCorrect: false },
      { en: 'Vitamin D', ta: 'வைட்டமின் D', isCorrect: true },
      { en: 'Vitamin K', ta: 'வைட்டமின் K', isCorrect: false },
    ],
    expEn: 'UVB rays trigger Vitamin D synthesis in the skin, essential for calcium absorption.',
    expTa: 'சூரிய ஒளியின் புற ஊதா B கதிர்கள் தோலில் கால்சியம் உறிஞ்சுதலுக்கு அவசியமான வைட்டமின் D-ஐ உருவாக்குகின்றன.',
    samacheerRef: 'Samacheer Class 10 Science · Unit 20',
    pyqYear: 2020,
  },
  {
    topicId: 2,
    subjectId: 'sci',
    difficulty: 'EASY',
    en: 'What is the SI unit of electric current?',
    ta: 'மின்னோட்டத்தின் SI அலகு என்ன?',
    options: [
      { en: 'Volt', ta: 'வோல்ட்', isCorrect: false },
      { en: 'Ampere', ta: 'ஆம்பியர்', isCorrect: true },
      { en: 'Ohm', ta: 'ஓம்', isCorrect: false },
      { en: 'Watt', ta: 'வாட்', isCorrect: false },
    ],
    expEn: 'Ampere (A) is the SI base unit used to measure electric current.',
    expTa: 'மின்னோட்டத்தை அளவிடப் பயன்படும் SI அடிப்படை அலகு ஆம்பியர் (A) ஆகும்.',
    samacheerRef: 'Samacheer Class 10 Science · Unit 4',
    pyqYear: 2022,
  },
  {
    topicId: 1,
    subjectId: 'sci',
    difficulty: 'MEDIUM',
    en: 'Which layer of the Earth’s atmosphere contains the ozone layer that absorbs harmful UV radiation?',
    ta: 'தீங்கு விளைவிக்கும் புற ஊதா கதிர்களை உறிஞ்சும் ஓசோன் படலம் பூமியின் வளிமண்டலத்தின் எந்த அடுக்கில் உள்ளது?',
    options: [
      { en: 'Troposphere', ta: 'அடிவளிமண்டலம்', isCorrect: false },
      { en: 'Stratosphere', ta: 'படைவளிமண்டலம்', isCorrect: true },
      { en: 'Mesosphere', ta: 'இடைவளிமண்டலம்', isCorrect: false },
      { en: 'Thermosphere', ta: 'வெப்பவளிமண்டலம்', isCorrect: false },
    ],
    expEn: 'The ozone layer is concentrated in the lower portion of the Stratosphere (15–35 km above Earth).',
    expTa: 'ஓசோன் படலம் பூமியிலிருந்து 15–35 கி.மீ உயரத்தில் உள்ள படைவளிமண்டலத்தில் அமைந்துள்ளது.',
    samacheerRef: 'Samacheer Class 9 Science · Environmental Science',
    pyqYear: 2024,
  },
  {
    topicId: 4,
    subjectId: 'pol',
    difficulty: 'EASY',
    en: 'Which Article of the Indian Constitution guarantees the Right to Constitutional Remedies?',
    ta: 'இந்திய அரசியலமைப்பில் அரசியலமைப்புக்குட்பட்டுத் தீர்வு காணும் உரிமையை வழங்கும் சரத்து எது?',
    options: [
      { en: 'Article 19', ta: 'சரத்து 19', isCorrect: false },
      { en: 'Article 21', ta: 'சரத்து 21', isCorrect: false },
      { en: 'Article 32', ta: 'சரத்து 32', isCorrect: true },
      { en: 'Article 226', ta: 'சரத்து 226', isCorrect: false },
    ],
    expEn: 'Dr. B.R. Ambedkar described Article 32 as the heart and soul of the Indian Constitution.',
    expTa: 'சரத்து 32-ஐ இந்திய அரசியலமைப்பின் இதயம் மற்றும் ஆன்மா என டாக்டர் அம்பேத்கர் குறிப்பிட்டார்.',
    samacheerRef: 'Samacheer Class 10 Civics · Unit 1',
    pyqYear: 2022,
  },
  {
    topicId: 5,
    subjectId: 'pol',
    difficulty: 'HARD',
    en: 'Under which Article of the Indian Constitution can the President proclaim a Financial Emergency?',
    ta: 'இந்திய அரசியலமைப்பின் எந்த சரத்தின் கீழ் குடியரசுத் தலைவர் நிதி நெருக்கடி நிலையைப் பிரகடனப்படுத்தலாம்?',
    options: [
      { en: 'Article 352', ta: 'சரத்து 352', isCorrect: false },
      { en: 'Article 356', ta: 'சரத்து 356', isCorrect: false },
      { en: 'Article 360', ta: 'சரத்து 360', isCorrect: true },
      { en: 'Article 368', ta: 'சரத்து 368', isCorrect: false },
    ],
    expEn: 'Article 360 empowers the President to proclaim a Financial Emergency if financial stability is threatened.',
    expTa: 'நாட்டின் நிதி நிலைத்தன்மைக்கு அச்சுறுத்தல் ஏற்படும்போது சரத்து 360-ன் கீழ் நிதி நெருக்கடி நிலை அறிவிக்கப்படலாம்.',
    samacheerRef: 'Samacheer Class 10 Civics · Unit 2',
    pyqYear: 2024,
  },
  {
    topicId: 6,
    subjectId: 'pol',
    difficulty: 'MEDIUM',
    en: 'Which Constitutional Amendment Act gave constitutional status to Panchayati Raj Institutions?',
    ta: 'பஞ்சாயத்து ராஜ் அமைப்புகளுக்கு அரசியலமைப்பு அந்தஸ்து வழங்கிய அரசியலமைப்புத் திருத்தச் சட்டம் எது?',
    options: [
      { en: '42nd Amendment Act', ta: '42-வது திருத்தச் சட்டம்', isCorrect: false },
      { en: '44th Amendment Act', ta: '44-வது திருத்தச் சட்டம்', isCorrect: false },
      { en: '73rd Amendment Act', ta: '73-வது திருத்தச் சட்டம்', isCorrect: true },
      { en: '86th Amendment Act', ta: '86-வது திருத்தச் சட்டம்', isCorrect: false },
    ],
    expEn: 'The 73rd Constitutional Amendment Act of 1992 added Part IX and the 11th Schedule to the Constitution.',
    expTa: '1992-ஆம் ஆண்டின் 73-வது அரசியலமைப்புத் திருத்தச் சட்டம் பகுதி IX மற்றும் 11-வது அட்டவணையைச் சேர்த்தது.',
    samacheerRef: 'Samacheer Class 11 Political Science · Local Governments',
    pyqYear: 2023,
  },
  {
    topicId: 8,
    subjectId: 'inm',
    difficulty: 'MEDIUM',
    en: 'Who led the Vedaranyam Salt Satyagraha march in Tamil Nadu in April 1930?',
    ta: '1930 ஏப்ரல் மாதம் தமிழ்நாட்டில் நடைபெற்ற வேதாரண்யம் உப்பு சத்தியாகிரகப் பேரணியைத் தலைமையேற்று நடத்தியவர் யார்?',
    options: [
      { en: 'V.O. Chidambaram Pillai', ta: 'வ.உ. சிதம்பரம் பிள்ளை', isCorrect: false },
      { en: 'C. Rajagopalachari', ta: 'சி. ராஜகோபாலாச்சாரி', isCorrect: true },
      { en: 'K. Kamaraj', ta: 'க. காமராஜர்', isCorrect: false },
      { en: 'Subramania Bharati', ta: 'சுப்பிரமணிய பாரதியார்', isCorrect: false },
    ],
    expEn: 'C. Rajagopalachari led the march from Tiruchirappalli to Vedaranyam in parallel with the Dandi March.',
    expTa: 'காந்தியடிகளின் தண்டி யாத்திரைக்கு இணையாக திருச்சியிலிருந்து வேதாரண்யம் வரை ராஜாஜி பேரணியை வழிநடத்தினார்.',
    samacheerRef: 'Samacheer Class 10 History · Unit 9',
    pyqYear: 2021,
  },
  {
    topicId: 7,
    subjectId: 'inm',
    difficulty: 'MEDIUM',
    en: 'Who was the first woman ruler to fight against British colonial rule in South India?',
    ta: 'தென்னிந்தியாவில் பிரிட்டிஷ் காலனி ஆதிக்கத்தை எதிர்த்துப் போரிட்ட முதல் பெண் ஆட்சியாளர் யார்?',
    options: [
      { en: 'Rani Mangammal', ta: 'ராணி மங்கம்மாள்', isCorrect: false },
      { en: 'Velu Nachiyar', ta: 'வேலு நாச்சியார்', isCorrect: true },
      { en: 'Rani Lakshmibai', ta: 'ராணி லட்சுமிபாய்', isCorrect: false },
      { en: 'Kuyili', ta: 'குயிலி', isCorrect: false },
    ],
    expEn: 'Rani Velu Nachiyar of Sivaganga waged war against the East India Company in the 1780s.',
    expTa: 'சிவகங்கை ராணி வேலு நாச்சியார் 1780களில் கிழக்கிந்தியக் கம்பெனியை எதிர்த்துப் போரிட்டு வென்றார்.',
    samacheerRef: 'Samacheer Class 10 History · Unit 6',
    pyqYear: 2023,
  },
  {
    topicId: 11,
    subjectId: 'tn',
    difficulty: 'MEDIUM',
    en: 'Who among the Chola kings built the Brihadeeswarar Temple at Thanjavur?',
    ta: 'தஞ்சாவூர் பிரகதீஸ்வரர் கோயிலைக் கட்டிய சோழ மன்னர் யார்?',
    options: [
      { en: 'Rajaraja Chola I', ta: 'முதலாம் ராஜராஜ சோழன்', isCorrect: true },
      { en: 'Rajendra Chola I', ta: 'முதலாம் ராஜேந்திர சோழன்', isCorrect: false },
      { en: 'Kulothunga Chola I', ta: 'முதலாம் குலோத்துங்க சோழன்', isCorrect: false },
      { en: 'Karikala Chola', ta: 'கரிகால சோழன்', isCorrect: false },
    ],
    expEn: 'Rajaraja Chola I completed the Brihadeeswarar Temple (Peruvudaiyar Kovil) in 1010 CE.',
    expTa: 'முதலாம் ராஜராஜ சோழன் கி.பி. 1010-இல் தஞ்சை பெரிய கோயிலைக் கட்டி முடித்தார்.',
    samacheerRef: 'Samacheer Class 11 History · Later Cholas',
    pyqYear: 2023,
  },
  {
    topicId: 10,
    subjectId: 'tn',
    difficulty: 'MEDIUM',
    en: 'Which Sangam text is celebrated as Pattuppattu’s opening poem composed by Nakkirar?',
    ta: 'பத்துப்பாட்டில் நக்கீரரால் இயற்றப்பட்ட முதல் நூலாகப் போற்றப்படும் சங்க இலக்கிய நூல் எது?',
    options: [
      { en: 'Kurinjippattu', ta: 'குறிஞ்சிப்பாட்டு', isCorrect: false },
      { en: 'Tirumurugatruppadai', ta: 'திருமுருகாற்றுப்படை', isCorrect: true },
      { en: 'Maduraikkanchi', ta: 'மதுரைக்காஞ்சி', isCorrect: false },
      { en: 'Pattinappalai', ta: 'பட்டினப்பாலை', isCorrect: false },
    ],
    expEn: 'Tirumurugatruppadai, composed by Nakkirar, is the first poem in the Pattuppattu anthology.',
    expTa: 'நக்கீரர் இயற்றிய திருமுருகாற்றுப்படை பத்துப்பாட்டுத் தொகுப்பில் முதலாவது நூலாகும்.',
    samacheerRef: 'Samacheer Class 11 Tamil · Sangam Literature',
    pyqYear: 2023,
  },
  {
    topicId: 13,
    subjectId: 'geo',
    difficulty: 'EASY',
    en: 'Which is the highest peak in Tamil Nadu?',
    ta: 'தமிழ்நாட்டின் மிக உயரமான சிகரம் எது?',
    options: [
      { en: 'Anamudi', ta: 'ஆனைமுடி', isCorrect: false },
      { en: 'Doddabetta', ta: 'தொட்டபெட்டா', isCorrect: true },
      { en: 'Mahendragiri', ta: 'மகேந்திரகிரி', isCorrect: false },
      { en: 'Velliangiri', ta: 'வெள்ளியங்கிரி', isCorrect: false },
    ],
    expEn: 'Doddabetta in the Nilgiri Hills is the highest peak in Tamil Nadu at 2,637 metres.',
    expTa: 'நீலகிரி மலையில் உள்ள தொட்டபெட்டா (2,637 மீ) தமிழ்நாட்டின் மிக உயரமான சிகரமாகும்.',
    samacheerRef: 'Samacheer Class 10 Geography · Unit 6',
    pyqYear: 2024,
  },
  {
    topicId: 14,
    subjectId: 'geo',
    difficulty: 'MEDIUM',
    en: 'Which river is known as the "Dakshin Ganga" (Ganga of the South)?',
    ta: '"தட்சிண கங்கை" (தென்னிந்தியாவின் கங்கை) என அழைக்கப்படும் நதி எது?',
    options: [
      { en: 'Krishna', ta: 'கிருஷ்ணா', isCorrect: false },
      { en: 'Kaveri', ta: 'காவிரி', isCorrect: false },
      { en: 'Godavari', ta: 'கோதாவரி', isCorrect: true },
      { en: 'Mahanadi', ta: 'மகாநதி', isCorrect: false },
    ],
    expEn: 'The Godavari is the largest peninsular river in India and is widely referred to as Dakshin Ganga.',
    expTa: 'இந்தியாவின் தீபகற்ப நதிகளில் மிகப்பெரியதான கோதாவரி "தட்சிண கங்கை" என அழைக்கப்படுகிறது.',
    samacheerRef: 'Samacheer Class 10 Geography · Unit 1',
    pyqYear: 2023,
  },
  {
    topicId: 15,
    subjectId: 'eco',
    difficulty: 'EASY',
    en: 'Which body replaced the Planning Commission of India on 1 January 2015?',
    ta: '2015 ஜனவரி 1 அன்று இந்தியத் திட்டக் குழுவிற்குப் பதிலாக அமைக்கப்பட்ட அமைப்பு எது?',
    options: [
      { en: 'Finance Commission', ta: 'நிதி ஆணையம்', isCorrect: false },
      { en: 'NITI Aayog', ta: 'நிதி ஆயோக்', isCorrect: true },
      { en: 'National Development Council', ta: 'தேசிய வளர்ச்சிக் குழு', isCorrect: false },
      { en: 'Monetary Policy Committee', ta: 'பணவியல் கொள்கைக் குழு', isCorrect: false },
    ],
    expEn: 'NITI Aayog (National Institution for Transforming India) replaced the Planning Commission in 2015.',
    expTa: '2015-இல் திட்டக் குழுவிற்குப் பதிலாக நிதி ஆயோக் (NITI Aayog) தொடங்கப்பட்டது.',
    samacheerRef: 'Samacheer Class 11 Economics · Indian Economy',
    pyqYear: 2022,
  },
  {
    topicId: 16,
    subjectId: 'eco',
    difficulty: 'MEDIUM',
    en: 'Which Tamil Nadu scheme provides free breakfast to primary school students in government schools?',
    ta: 'அரசுப் பள்ளிகளில் பயிலும் தொடக்கப் பள்ளி மாணவர்களுக்கு இலவச காலை உணவு வழங்கும் தமிழ்நாடு திட்டம் எது?',
    options: [
      { en: 'Pudhumai Penn Scheme', ta: 'புதுமைப் பெண் திட்டம்', isCorrect: false },
      { en: 'Chief Minister’s Breakfast Scheme', ta: 'முதலமைச்சரின் காலை உணவுத் திட்டம்', isCorrect: true },
      { en: 'Naan Mudhalvan Scheme', ta: 'நான் முதல்வன் திட்டம்', isCorrect: false },
      { en: 'Illam Thedi Kalvi', ta: 'இல்லம் தேடிக் கல்வி', isCorrect: false },
    ],
    expEn: 'The Chief Minister’s Breakfast Scheme was launched in 2022 to improve nutrition and attendance.',
    expTa: 'மாணவர்களின் ஊட்டச்சத்து மற்றும் வருகையை மேம்படுத்த 2022-இல் முதலமைச்சரின் காலை உணவுத் திட்டம் தொடங்கப்பட்டது.',
    samacheerRef: 'TN Development Administration · Welfare Schemes',
    pyqYear: 2024,
  },
];

let nextQId = 1;
let nextOptId = 1;

function nextOptionId() {
  return nextOptId++;
}

export const memoryStore = {
  exams: EXAMS,
  subjects: SUBJECTS,
  topics: TOPICS,
  questions: [],
  users: [],
  sessions: [],
  preferencesByUser: new Map(),
  resetCodes: new Map(),
  resetTokens: new Map(),
};

let initialized = false;

export async function initMemoryStore() {
  if (initialized) return;
  initialized = true;

  // 1. Load seed questions
  for (const q of SEED_QUESTIONS) {
    const id = nextQId++;
    memoryStore.questions.push({
      id,
      code: `TNPSC-${String(id).padStart(3, '0')}`,
      topicId: q.topicId,
      subjectId: q.subjectId,
      difficulty: q.difficulty,
      en: q.en,
      ta: q.ta,
      options: q.options.map((o) => ({
        id: nextOptionId(),
        en: o.en,
        ta: o.ta,
        isCorrect: o.isCorrect,
      })),
      expEn: q.expEn || null,
      expTa: q.expTa || null,
      memoryTipEn: null,
      memoryTipTa: null,
      samacheerRef: q.samacheerRef || null,
      pyqYear: q.pyqYear || null,
      examIds: q.examIds || ['g1', 'g2', 'g4'],
      isActive: true,
      flagCount: 0,
    });
  }

  // 2. Load full APPGR-II/2025 (200 questions) & CCSE2-2AE/2026 (200 questions)
  const normalizePrompt = (text) =>
    String(text || '')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '');

  const seenPrompts = new Set(memoryStore.questions.map((q) => normalizePrompt(q.en)));

  const appendPaper = (items, codePrefix, paperLabel, pyqYear, examIds = ['g1', 'g2', 'g4']) => {
    for (const item of items) {
      const sig = `${pyqYear}:${normalizePrompt(item.en)}`;
      if (seenPrompts.has(sig)) continue;
      seenPrompts.add(sig);

      const id = nextQId++;
      memoryStore.questions.push({
        id,
        code: `${codePrefix}-${String(item.qNo).padStart(3, '0')}`,
        topicId: item.topicId,
        subjectId: item.subjectId,
        difficulty: item.difficulty || 'MEDIUM',
        en: item.en,
        ta: item.ta,
        options: item.options.map((o) => ({
          id: nextOptionId(),
          en: o.en,
          ta: o.ta,
          isCorrect: o.key === item.correct,
        })),
        expEn: item.expEn || null,
        expTa: item.expTa || null,
        memoryTipEn: null,
        memoryTipTa: null,
        samacheerRef: `TNPSC ${paperLabel} · Q${item.qNo}`,
        pyqYear,
        examIds,
        isActive: true,
        flagCount: 0,
      });
    }
  };

  appendPaper([...APPGR_II_2025_PART_A, ...APPGR_II_2025_PART_B], 'APPGR25', 'APPGR-II/2025', 2025, ['g2']);
  appendPaper([...CCSE_2026_PART_AB, ...CCSE_2026_PART_C], 'CCSE26', 'CCSE2-2AE/2026', 2026, ['g2']);

  // Load Group 4 CSVs from repo seeds/group4_csvs (or local B:\tnpsc questions\TNPSC Group 4 CSVs)
  const repoCsvDir = path.resolve(__dirname, '../seeds/group4_csvs');
  const group4CsvDir = process.env.GROUP4_CSV_DIR || (fs.existsSync(repoCsvDir) ? repoCsvDir : 'B:\\tnpsc questions\\TNPSC Group 4 CSVs');
  if (fs.existsSync(group4CsvDir)) {
    const mapCsvSubject = (row) => {
      const sub = String(row.subject_en || '').toLowerCase();
      const tid = String(row.topicId || '').toLowerCase();
      if (tid.includes('ge') || sub.includes('english')) return { subjectId: 'eng', topicId: 29 };
      if (tid.includes('gt') || sub.includes('tamil')) return { subjectId: 'tam', topicId: 33 };
      if (sub.includes('aptitude') || sub.includes('math') || tid.includes('apt')) return { subjectId: 'apt', topicId: 18 };
      if (sub.includes('polity') || tid.includes('pol')) return { subjectId: 'pol', topicId: 4 };
      if (sub.includes('economy') || tid.includes('eco')) return { subjectId: 'eco', topicId: 15 };
      if (sub.includes('history') || sub.includes('movement') || tid.includes('inm')) return { subjectId: 'inm', topicId: 7 };
      if (sub.includes('science') || tid.includes('sci')) return { subjectId: 'sci', topicId: 1 };
      return { subjectId: 'geo', topicId: 13 };
    };

    const csvFiles = fs.readdirSync(group4CsvDir).filter((f) => f.toLowerCase().endsWith('.csv')).sort();
    for (const file of csvFiles) {
      const rows = await new Promise((resolve, reject) => {
        const out = [];
        fs.createReadStream(path.join(group4CsvDir, file))
          .pipe(csvParser())
          .on('data', (r) => out.push(r))
          .on('end', () => resolve(out))
          .on('error', reject);
      });
      const prefix = file.replace(/\.csv$/i, '').replace(/[^a-zA-Z0-9]/g, '').slice(0, 10).toUpperCase();
      const items = rows.map((row, idx) => {
        const mapped = mapCsvSubject(row);
        const diff = String(row.difficulty || 'MEDIUM').toUpperCase();
        return {
          qNo: idx + 1,
          topicId: mapped.topicId,
          subjectId: mapped.subjectId,
          difficulty: ['EASY', 'MEDIUM', 'HARD'].includes(diff) ? diff : 'MEDIUM',
          en: row.question_en || row.question_ta || '',
          ta: row.question_ta || row.question_en || '',
          options: [
            { key: 'A', en: row.optionA_en || row.optionA_ta || '', ta: row.optionA_ta || row.optionA_en || '' },
            { key: 'B', en: row.optionB_en || row.optionB_ta || '', ta: row.optionB_ta || row.optionB_en || '' },
            { key: 'C', en: row.optionC_en || row.optionC_ta || '', ta: row.optionC_ta || row.optionC_en || '' },
            { key: 'D', en: row.optionD_en || row.optionD_ta || '', ta: row.optionD_ta || row.optionD_en || '' },
          ],
          correct: String(row.correctOption || 'A').trim().toUpperCase(),
          expEn: row.explanation_en || null,
          expTa: row.explanation_ta || null,
          year: Number(row.yearTag) || 2024,
        };
      });
      const year = items[0]?.year || 2024;
      appendPaper(items, `G4_${prefix}`, file.replace(/\.csv$/i, ''), year, ['g4']);
    }
  }

  // 3. Seed default admin & demo learner so Admin login and quick testing work immediately
  const adminPassword = await bcrypt.hash('Admin@123', 10);
  const palaniPassword = await bcrypt.hash('palani#@2026', 10);
  const learnerPassword = await bcrypt.hash('user1234', 10);

  memoryStore.users.push(
    {
      id: 'usr-admin-1',
      fullName: 'TNPSC Admin',
      email: 'admin@tnpscmaster.in',
      mobile: '9000000001',
      password: adminPassword,
      role: 'ADMIN',
      status: 'ACTIVE',
      targetExamId: 'g2',
      createdAt: new Date().toISOString(),
      streakDays: 0,
      lastActiveDate: null,
      missedQuestionIds: new Set(),
    },
    {
      id: 'usr-admin-2',
      fullName: 'Palani Admin',
      email: 'palani3378@gmail.com',
      mobile: '9000000002',
      password: palaniPassword,
      role: 'ADMIN',
      status: 'ACTIVE',
      targetExamId: 'g4',
      createdAt: new Date().toISOString(),
      streakDays: 0,
      lastActiveDate: null,
      missedQuestionIds: new Set(),
    },
    {
      id: 'usr-learner-1',
      fullName: 'Kaviya Arasan',
      email: 'user@.in',
      mobile: '9876543210',
      password: learnerPassword,
      role: 'LEARNER',
      status: 'ACTIVE',
      targetExamId: 'g4',
      createdAt: new Date().toISOString(),
      streakDays: 1,
      lastActiveDate: new Date().toISOString(),
      missedQuestionIds: new Set(),
    }
  );

  // 4. Load persisted user preferences if present
  try {
    const prefsPath = path.resolve(__dirname, '../../.data/prefs.json');
    if (fs.existsSync(prefsPath)) {
      const raw = JSON.parse(fs.readFileSync(prefsPath, 'utf-8'));
      for (const [uid, prefs] of Object.entries(raw)) {
        memoryStore.preferencesByUser.set(uid, { ...defaultPreferences(), ...prefs });
      }
    }
  } catch (err) {
    console.warn(`[AI Studio] Failed to load persisted preferences: ${err.message}`);
  }
}

export function saveUserPreferences() {
  try {
    const dataDir = path.resolve(__dirname, '../../.data');
    fs.mkdirSync(dataDir, { recursive: true });
    const obj = Object.fromEntries(memoryStore.preferencesByUser.entries());
    fs.writeFileSync(path.join(dataDir, 'prefs.json'), JSON.stringify(obj, null, 2));
  } catch (err) {
    console.warn(`[AI Studio] Failed to save preferences: ${err.message}`);
  }
}

export function allocateQuestionId() {
  return nextQId++;
}

export function allocateOptionId() {
  return nextOptId++;
}

export function generateId(prefix = 'id') {
  return `${prefix}-${crypto.randomUUID()}`;
}

export function defaultPreferences() {
  return {
    languageMode: 'EN',
    timerDefault: true,
    defaultQuestionCount: 10,
    revealAfterAnswer: true,
    darkMode: false,
  };
}

export function getUserPreferences(userId) {
  if (!memoryStore.preferencesByUser.has(userId)) {
    memoryStore.preferencesByUser.set(userId, defaultPreferences());
  }
  return memoryStore.preferencesByUser.get(userId);
}
