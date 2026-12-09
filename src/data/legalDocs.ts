// glyfa's Terms of Service and Privacy Notice, word for word from the documents Annabelle
// attached to GB0-106 on 28 Nov 2026 (the .html and .docx copies are identical).
// to update: change the text here only; the effective date may move with the go-live date

export type LegalBlock = { kind: 'p'; text: string } | { kind: 'table'; head: string[]; rows: string[][] };

export interface LegalDoc {
  title: string;
  effective: string;
  intro: string;
  sections: { heading: string; blocks: LegalBlock[] }[];
}

export const termsOfService: LegalDoc = {
  title: 'Terms of Service',
  effective: '17 February 2027',
  intro:
    'These Terms of Service are between you and VERA Verify Technologies Ltd (RC 9955827) ("glyfa", "we", "us"), the company behind the glyfa app.',
  sections: [
    {
      heading: '1. Who we are and what glyfa is',
      blocks: [
        {
          kind: 'p',
          text: 'glyfa is a records and verification app run by VERA Verify Technologies Ltd (RC 9955827). Contact: admin@glyfaapp.com. glyfa lets small business owners ("Owners") keep bookings, jobs, services and customer records, send messages, and build a verified record of their work.',
        },
      ],
    },
    {
      heading: '2. Who can use glyfa',
      blocks: [
        {
          kind: 'p',
          text: 'You must be 18 or older and live or trade in Nigeria. Owners create an account with a phone number. Customers can book without an account by giving a name and phone number. Staff can be added by an Owner and see only their own bookings.',
        },
      ],
    },
    {
      heading: '3. Your account',
      blocks: [
        {
          kind: 'p',
          text: 'Keep your login details safe. You are responsible for what happens under your account, including what your staff do. Tell us at once if you think someone else has access. If you lose access, account recovery has a 24-hour wait for your safety.',
        },
      ],
    },
    {
      heading: '4. Your records belong to you',
      blocks: [
        {
          kind: 'p',
          text: "You own the records, customer details and service information you put into glyfa. We hold them to run the service for you. You can export or delete them (see the Privacy Notice). We do not sell your data or your customers' data.",
        },
      ],
    },
    {
      heading: '5. Verification levels',
      blocks: [
        {
          kind: 'p',
          text: 'glyfa has three levels: phone, identity (NIN and selfie) and business. A level shows what has been checked, nothing more. A job is marked confirmed only when the customer confirms it. We do not give scores or ratings, and we do not promise that any record will lead to a loan, contract or other benefit.',
        },
      ],
    },
    {
      heading: '6. What you must do',
      blocks: [
        {
          kind: 'p',
          text: "Give true information. Record only real jobs and real customers. Do not create fake bookings, fake confirmations or fake reviews. Do not use glyfa for anything illegal, to harass anyone, or to attack or copy the service. Get your customers' agreement before you message them, and follow the opt-in choices they make.",
        },
      ],
    },
    {
      heading: '7. Messages',
      blocks: [
        {
          kind: 'p',
          text: "glyfa can send WhatsApp, SMS and email messages for you, within your plan's allowance. Marketing messages go only to customers who opted in. You are responsible for the content you send. Third-party networks may charge or delay messages; we do not control them.",
        },
      ],
    },
    {
      heading: '8. Payments and deposits',
      blocks: [
        {
          kind: 'p',
          text: "glyfa does not hold, receive or move your money. Where payments or deposits are offered, a licensed payment provider handles them and deposits go to your bank account. The provider's terms apply to those payments. We are not a bank, lender or payment institution.",
        },
      ],
    },
    {
      heading: '9. Plans and fees',
      blocks: [
        {
          kind: 'p',
          text: 'Some features are free and some need a paid plan. Plan price, billing date and allowances are shown in the app before you pay. If you cancel, you keep access until the end of the paid period.',
        },
      ],
    },
    {
      heading: '10. Sharing with partners',
      blocks: [
        {
          kind: 'p',
          text: "Only you, the Owner, can share your records with a partner such as a lender. You choose the partner, what they see and for how long, and you can stop at any time. Once shared, the partner's own policy governs the copy they hold.",
        },
      ],
    },
    {
      heading: '11. Our service and your content',
      blocks: [
        {
          kind: 'p',
          text: 'glyfa, the glyfa logo and related marks are trademarks of VERA Verify Technologies Ltd (RC 9955827), registered in Nigeria in Classes 9 and 42. You may not use them without our written permission. You get a personal, non-transferable right to use the service. You keep ownership of your content and give us permission to store, process and display it only to run the service for you.',
        },
      ],
    },
    {
      heading: '12. Availability and changes',
      blocks: [
        {
          kind: 'p',
          text: 'We work to keep glyfa running, but it may be interrupted for maintenance or reasons outside our control. We may change features. We will tell you in the app before a material change to these Terms, and ask you to accept them to continue.',
        },
      ],
    },
    {
      heading: '13. Suspension and ending',
      blocks: [
        {
          kind: 'p',
          text: 'You can close your account at any time. We may suspend or close an account for serious or repeated breach of these Terms, fraud, or legal order, and will say why unless the law stops us. On closing, we handle your data as set out in the Privacy Notice.',
        },
      ],
    },
    {
      heading: '14. Our responsibility',
      blocks: [
        {
          kind: 'p',
          text: 'glyfa is provided as is. We are not responsible for business decisions you make, for what customers or partners do, or for loss we could not reasonably foresee. Nothing here limits liability that Nigerian law does not allow us to limit.',
        },
      ],
    },
    {
      heading: '15. Law and disputes',
      blocks: [
        {
          kind: 'p',
          text: 'These Terms are governed by the laws of the Federal Republic of Nigeria. Please contact us first and we will try to settle any issue within 30 days. If not settled, the courts of Lagos State have jurisdiction.',
        },
      ],
    },
    {
      heading: '16. Contact',
      blocks: [
        {
          kind: 'p',
          text: 'admin@glyfaapp.com. Questions about personal data: see the Privacy Notice.',
        },
      ],
    },
  ],
};

export const privacyNotice: LegalDoc = {
  title: 'Privacy Notice',
  effective: '17 February 2027',
  intro: 'This notice explains how glyfa, a product of VERA Verify Technologies Ltd (RC 9955827), handles personal data.',
  sections: [
    {
      heading: '1. Who is responsible',
      blocks: [
        {
          kind: 'p',
          text: 'VERA Verify Technologies Ltd (RC 9955827) ("glyfa") is the data controller for Owner accounts and for the data we need to run glyfa itself. For the customer and booking records an Owner keeps in glyfa, the Owner decides what is kept and why, and glyfa processes it for them as a data processor. Contact: admin@glyfaapp.com.',
        },
      ],
    },
    {
      heading: '2. What we collect',
      blocks: [
        {
          kind: 'table',
          head: ['Who', 'Data', 'When'],
          rows: [
            [
              'Owner',
              'Name, phone number, business name, services, prices, working hours, bank details for deposits (kept by the payment provider)',
              'Sign-up and set-up',
            ],
            ['Owner (identity level)', 'NIN, selfie, verification result', 'Only if you choose the identity check'],
            ['Owner (business level)', 'Business registration details', 'Only if you choose the business check'],
            ['Customer', 'Name, phone number, booking details, job confirmation', 'When booking or confirming a job'],
            ['Staff', 'Name, phone number, own bookings', 'When added by an Owner'],
            ['Everyone', 'Device and app usage data, activity log of changes, messages sent', 'While using glyfa'],
          ],
        },
        {
          kind: 'p',
          text: 'We do not collect more than this. We do not collect biometric data except the selfie used for the identity check.',
        },
      ],
    },
    {
      heading: '3. Why we use it and our legal basis',
      blocks: [
        {
          kind: 'table',
          head: ['Purpose', 'Legal basis (Nigeria Data Protection Act 2023)'],
          rows: [
            ['Run your account, bookings and records', 'Contract'],
            ['Verify phone, identity and business', 'Your consent (identity check) and contract'],
            ['Send booking and job messages', 'Contract and legitimate interest'],
            ['Send marketing messages', 'Your consent, off by default'],
            ['Share records with a partner', 'Your consent for each share'],
            ['Keep the activity log, prevent fraud and misuse', 'Legitimate interest and legal obligation'],
            ['Meet tax, audit and legal requests', 'Legal obligation'],
          ],
        },
        {
          kind: 'p',
          text: 'Where we rely on legitimate interest we have weighed it against your rights and you can object.',
        },
      ],
    },
    {
      heading: '4. Who we share it with',
      blocks: [
        {
          kind: 'p',
          text: 'We do not sell personal data. We share it only with: service providers that help us run glyfa (hosting, messaging through WhatsApp, SMS and email, identity verification and a licensed payment provider) under written contracts; partners you choose to share records with; and regulators, courts or law enforcement when the law requires.',
        },
      ],
    },
    {
      heading: '5. Customers',
      blocks: [
        {
          kind: 'p',
          text: 'If you book through a glyfa-powered business, that business is responsible for your booking data. glyfa stores your name and phone number to confirm bookings and job completion. Only you can confirm a job. You can ask the business or us to see, correct or delete your data.',
        },
      ],
    },
    {
      heading: '6. Transfers outside Nigeria',
      blocks: [
        {
          kind: 'p',
          text: 'Some providers store or process data outside Nigeria. We transfer personal data abroad only where the receiving country or provider gives an adequate level of protection, or under contract clauses or another basis the Nigeria Data Protection Act allows.',
        },
      ],
    },
    {
      heading: '7. How long we keep it',
      blocks: [
        {
          kind: 'table',
          head: ['Data', 'Kept for'],
          rows: [
            ['Account and records', 'While your account is open'],
            ['Financial and job records', 'Up to 6 years after the job, for tax and audit'],
            [
              'Identity check result',
              'While your account is open. Selfie and NIN images are deleted within 30 days of the check where the verifier allows',
            ],
            ['After you delete your account', 'Removed within 90 days, including backups, except what the law requires us to keep'],
            ['Messages and activity log', '24 months'],
          ],
        },
      ],
    },
    {
      heading: '8. Your rights',
      blocks: [
        {
          kind: 'p',
          text: 'Under the Nigeria Data Protection Act you can ask to: be informed how your data is used; see your data; correct it; delete it; restrict or object to its use; receive it in a portable format; withdraw consent at any time; and not be subject to decisions made only by automated means that significantly affect you. Use Settings > Privacy requests or email us. We will reply within 30 days. Withdrawing consent does not affect what we did before.',
        },
      ],
    },
    {
      heading: '9. Complaints',
      blocks: [
        {
          kind: 'p',
          text: 'Please contact us first. If you are not satisfied, you can complain to the Nigeria Data Protection Commission (NDPC), ndpc.gov.ng.',
        },
      ],
    },
    {
      heading: '10. Security and breaches',
      blocks: [
        {
          kind: 'p',
          text: 'We use access controls, encryption in transit and at rest, limits so staff see only their own bookings, and an activity log. If a personal data breach puts your rights at risk, we will tell the NDPC within 72 hours of becoming aware, and tell you without delay where the risk is high.',
        },
      ],
    },
    {
      heading: '11. Children',
      blocks: [
        {
          kind: 'p',
          text: 'glyfa is for people aged 18 and over. We do not knowingly collect data from children. If you think a child has given us data, contact us and we will delete it.',
        },
      ],
    },
    {
      heading: '12. Messages and marketing',
      blocks: [
        {
          kind: 'p',
          text: 'Booking and job messages are part of the service. Marketing messages need your opt-in, which is off by default. Stop them any time in Settings or by replying STOP.',
        },
      ],
    },
    {
      heading: '13. Changes',
      blocks: [
        {
          kind: 'p',
          text: 'We will update this notice when our use of data changes and show the new version and date. For material changes we will tell you in the app before they take effect.',
        },
      ],
    },
    {
      heading: '14. Contact',
      blocks: [
        {
          kind: 'p',
          text: 'admin@glyfaapp.com. Privacy requests: Settings > Privacy requests.',
        },
      ],
    },
  ],
};
