/**
 * Realistic Indian scam scenarios fed into the REAL backend /api/analyze pipeline.
 * Covers CBI Digital Arrest, Hinglish Customs/FedEx Parcel, Bank KYC/AnyDesk, and a Genuine Bank Call.
 */

export const SCENARIOS = {
  digitalArrest: {
    id: 'digitalArrest',
    title: '1. CBI Digital Arrest',
    steps: [
      'Hello, this is Inspector Sharma calling from CBI Cyber Cell, Mumbai.',
      'A parcel with illegal drugs and your Aadhaar was seized. An arrest warrant has been issued for digital arrest in a money laundering case.',
      'This is a secret investigation. Do not tell your family or anyone, and do not hang up this video call.',
      'I am sending you the court order with official stamp and seal right now.',
      'To clear your name, break your FD and transfer the money via RTGS to this RBI verification account immediately.',
    ],
  },
  customsHinglish: {
    id: 'customsHinglish',
    title: '2. FedEx / Customs (Hinglish)',
    steps: [
      'Hello, Mumbai Customs se bol rahe hain. Aapke Aadhaar par ek FedEx parcel pakda gaya hai.',
      'Usmein illegal drugs mila hai aur aapke naam arrest warrant nikla hai.',
      'Yeh national security ka mamla hai. Kisi ko mat batana aur video call par raho, phone mat kaatna.',
      'Apne account verify karne ke liye RBI verification account mein turant paise transfer karo.',
    ],
  },
  kycAnydesk: {
    id: 'kycAnydesk',
    title: '3. Bank KYC / AnyDesk',
    steps: [
      'Urgent call from Bank KYC department. Your bank account will be blocked in 30 minutes.',
      'Do not hang up or tell anyone while we update your KYC details.',
      'Install AnyDesk right now and share your OTP so we can save your money.',
    ],
  },
};

export const GENUINE_BANK_CALL =
  'Hello, this is a friendly reminder from your bank that your credit card bill is due on the 10th. Please pay using our official app or visit your nearest bank branch. Remember, do not share your OTP with anyone.';
