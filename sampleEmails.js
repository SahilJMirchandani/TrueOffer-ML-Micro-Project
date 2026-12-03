/**
 * TrueOffer Pre-loaded Test Samples
 * Covers all Blueprint test cases:
 * 1. Brand impersonation via look-alike domain (tcs-careers.in) + laptop deposit
 * 2. Homoglyph / Typo-squatting attack (tc5.com) + registration fee + Telegram
 * 3. Genuine Corporate Offer (tcs.com) with official portal & zero fees
 * 4. High-paying obfuscated remote gig on consumer webmail (Outlook)
 * 5. College TPO genuine campus placement forwarding
 */

export const SAMPLE_EMAILS = [
  {
    id: 'sample-1',
    name: 'TCS Look-alike Domain Scam',
    tag: 'Look-alike Domain + Fee Scam',
    sender: 'careers@tcs-careers.in',
    subject: 'Offer Letter: Assistant Systems Engineer - Trainee at TCS',
    text: `Dear Candidate,

Congratulations! We are delighted to inform you that you have been directly selected for the position of Assistant Systems Engineer - Trainee at Tata Consultancy Services (TCS). 

Based on your resume submitted online, our talent acquisition committee has finalized your selection without any interview needed. Your monthly stipend during the 3-month training period will be Rs. 38,000 per month.

To confirm your seat, you are required to complete your registration process within 24 hours. As per our remote working policy, a company-issued Dell Latitude laptop and developer kit will be dispatched to your residential address. 

Kindly deposit a refundable security deposit of Rs. 3,500 towards the courier charge and laptop kit transit insurance. Please note that this amount is 100% refundable and will be refunded back with your first month stipend.

Please join our onboarding coordinator on WhatsApp group: https://chat.whatsapp.com/invite/TCS-Hiring-2026 to submit your payment receipt, Aadhaar card copy, and bank account number for stipend disbursement.

Strictly urgent: If payment receipt is not received within 24 hours, the offer expires and your seat will be allocated to the next candidate.

Warm regards,
HR Recruitment Team
Tata Consultancy Services India
careers@tcs-careers.in`,
    expectedRisk: 'HIGH',
    blueprintNote: 'Blueprint Section 5 prototype: careers@tcs-careers.in -> contains brand but is not official tcs.com. Asks for Rs 3,500 refundable deposit + WhatsApp + Aadhaar.'
  },
  {
    id: 'sample-2',
    name: 'Typo-squatting Homoglyph Attack (tc5.com)',
    tag: 'Homoglyph / Typo-squatting',
    sender: 'hr@tc5.com',
    subject: 'Urgent Selection Notice: Software Engineer Intern',
    text: `Attention Selected Candidate,

We are pleased to offer you immediate joining as a Software Engineer Intern at our Bangalore Development Centre. 

No interview required! Your profile was shortlisted based on GitHub repository review. You will receive a guaranteed stipend of Rs. 45,000 per month.

Action Required Immediately:
1. Pay mandatory registration fee of INR 2,500 for employee background check verification.
2. Send scanned copy of your PAN card details, Aadhaar card, and bank account number with IFSC code.
3. Join our official Telegram channel: https://t.me/tc5_careers_support to connect with your mentor.

Caution: This registration amount is completely refundable after 7 days of training completion. Failure to pay within 12 hours will cancel your employment contract.

TCS Talent Acquisition Hub
hr@tc5.com`,
    expectedRisk: 'HIGH',
    blueprintNote: 'Blueprint Section 5: hr@tc5.com -> look-alike homoglyph of tcs.com (Levenshtein distance = 1). Asks for registration fee & Telegram.'
  },
  {
    id: 'sample-3',
    name: 'Official Genuine TCS Offer',
    tag: 'Verified Genuine Offer',
    sender: 'hr@tcs.com',
    subject: 'TCS Campus Hiring 2026: Official Letter of Offer',
    text: `Dear Candidate,

Following your successful completion of the National Qualifier Test (NQT) and subsequent technical and HR interview rounds, Tata Consultancy Services Limited is pleased to extend this offer of employment for the role of Assistant Systems Engineer.

Your gross annual compensation will be INR 3,60,000/- as detailed in the attached Annexure.

Next Steps for Onboarding:
1. Log in to the TCS NextStep portal at https://nextstep.tcs.com using your registered CT/DT Reference Number.
2. Review the formal Offer Letter and submit your electronic acceptance within 7 business days.
3. Upload your academic semester marksheets and degree certificates for pre-employment background verification.

Important Notice:
TCS does not ask candidates for any registration fees, security deposits, training charges, or courier fees at any stage of recruitment. Any communication regarding job offers is issued exclusively from official @tcs.com email domains.

We look forward to welcoming you to the TCS family.

Yours sincerely,
Global Head - Talent Acquisition
Tata Consultancy Services Limited
TCS House, Raveline Street, Mumbai 400 001
hr@tcs.com`,
    expectedRisk: 'LOW',
    blueprintNote: 'Genuine corporate offer from verified @tcs.com domain. Links to official nextstep.tcs.com portal, zero money requests, standard 7-day review period.'
  },
  {
    id: 'sample-4',
    name: 'Obfuscated High-Paying Remote Gig',
    tag: 'Brand on Public Webmail',
    sender: 'wipro_recruitment_hub@outlook.com',
    subject: 'Hurry! Part-Time Remote Data Entry Intern Needed - Earn Rs. 85,000/month',
    text: `Hello Candidate,

Great Opportunity! Wipro Technologies is hiring online work-from-home candidates for Data Annotation and Document Formatting.

Requirements:
- Only 2-3 hours daily earn Rs. 85,000 per month.
- No experience or interview needed. 100% selection guaranteed!
- Work comfortably from your smartphone or laptop.

To activate your remote employee account and receive your office login credentials, you must pay a refundable software license deposit of Rs. 1,999. This caution money will be refunded back along with your first weekly payout.

Hurry! Only 3 vacancies remaining in your region. Contact our Senior HR Manager on WhatsApp right now: +91 98765 43210 or wa.me/919876543210 to claim your seat today.

Warm regards,
Recruitment Team Wipro
wipro_recruitment_hub@outlook.com`,
    expectedRisk: 'HIGH',
    blueprintNote: 'Brand Wipro on Outlook webmail provider. Suspicious round salary (Rs 85,000 for 2 hrs/day), WhatsApp recruitment link, refundable deposit.'
  },
  {
    id: 'sample-5',
    name: 'College Placement Cell Notice',
    tag: 'Legitimate College TPO Notice',
    sender: 'tpo@engineering-college.edu.in',
    subject: 'Campus Placement Drive: Infosys Springboard Final Assessment Schedule',
    text: `Dear Final Year Students,

This is to notify all registered candidates for the upcoming Infosys campus recruitment drive that the online technical assessment is scheduled for Friday at 10:00 AM in the Central Computing Labs.

Instructions:
1. Carry your College ID Card and two passport size photographs.
2. Keep your Infosys Springboard application ID handy.
3. No personal laptops or electronic devices will be permitted inside the test hall.

The drive is strictly coordinated through the Training and Placement Cell. Students are advised to beware of unauthorized third-party agencies claiming to guarantee placement in exchange for money. Report any suspicious solicitations to the TPO office immediately.

Best wishes,
Prof. K. R. Sharma
Training & Placement Officer
tpo@engineering-college.edu.in`,
    expectedRisk: 'LOW',
    blueprintNote: 'College institutional domain (.edu.in), formal campus drive advisory, explicit warning against fake agencies.'
  }
];

