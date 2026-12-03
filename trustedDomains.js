/**
 * TrueOffer Trusted Domains Database
 * Curated list of official domains for top recruiters and IT/tech companies.
 * Blueprint Section 2 & 5: Sender-domain check against 50-100 official companies.
 */

export const TRUSTED_COMPANIES = [
  {
    name: 'Tata Consultancy Services (TCS)',
    brand: 'tcs',
    officialDomains: ['tcs.com'],
    careersUrl: 'https://www.tcs.com/careers',
    verifiedPortal: 'NextStep (nextstep.tcs.com)',
    notes: 'TCS never asks for money, deposits or fees for recruitment.'
  },
  {
    name: 'Wipro Technologies',
    brand: 'wipro',
    officialDomains: ['wipro.com'],
    careersUrl: 'https://careers.wipro.com',
    verifiedPortal: 'iPrecipitate / Elite NTH',
    notes: 'Wipro does not charge any registration or training fees.'
  },
  {
    name: 'Infosys',
    brand: 'infosys',
    officialDomains: ['infosys.com'],
    careersUrl: 'https://www.infosys.com/careers',
    verifiedPortal: 'InfyTQ / Springboard',
    notes: 'Official emails strictly originate from @infosys.com.'
  },
  {
    name: 'Cognizant',
    brand: 'cognizant',
    officialDomains: ['cognizant.com'],
    careersUrl: 'https://careers.cognizant.com',
    verifiedPortal: 'Cognizant GenC Portal',
    notes: 'No security fees or laptop deposits.'
  },
  {
    name: 'HCL Technologies',
    brand: 'hcl',
    officialDomains: ['hcltech.com', 'hcl.com'],
    careersUrl: 'https://www.hcltech.com/careers',
    verifiedPortal: 'HCL First Careers',
    notes: 'Legitimate offers never require Telegram communication.'
  },
  {
    name: 'Tech Mahindra',
    brand: 'techmahindra',
    officialDomains: ['techmahindra.com'],
    careersUrl: 'https://careers.techmahindra.com',
    verifiedPortal: 'TechM Careers Portal',
    notes: 'Check offer authenticity via recruitment helpline.'
  },
  {
    name: 'Accenture',
    brand: 'accenture',
    officialDomains: ['accenture.com'],
    careersUrl: 'https://www.accenture.com/in-en/careers',
    verifiedPortal: 'Accenture Candidate Portal',
    notes: 'Accenture does not charge fees at any hiring stage.'
  },
  {
    name: 'Capgemini',
    brand: 'capgemini',
    officialDomains: ['capgemini.com'],
    careersUrl: 'https://www.capgemini.com/careers',
    verifiedPortal: 'Capgemini Candidate Portal',
    notes: 'All communications come from @capgemini.com.'
  },
  {
    name: 'Google',
    brand: 'google',
    officialDomains: ['google.com'],
    careersUrl: 'https://careers.google.com',
    verifiedPortal: 'Google Careers',
    notes: 'Google recruiters use @google.com exclusively.'
  },
  {
    name: 'Microsoft',
    brand: 'microsoft',
    officialDomains: ['microsoft.com'],
    careersUrl: 'https://careers.microsoft.com',
    verifiedPortal: 'Microsoft Action Center',
    notes: 'Official interview invitations via Teams / @microsoft.com.'
  },
  {
    name: 'Amazon',
    brand: 'amazon',
    officialDomains: ['amazon.com', 'amazon.jobs'],
    careersUrl: 'https://www.amazon.jobs',
    verifiedPortal: 'Amazon.jobs Portal',
    notes: 'Amazon does not conduct job interviews via WhatsApp.'
  },
  {
    name: 'IBM',
    brand: 'ibm',
    officialDomains: ['ibm.com'],
    careersUrl: 'https://www.ibm.com/careers',
    verifiedPortal: 'IBM Talent Acquisition',
    notes: 'Official communications from @ibm.com.'
  },
  {
    name: 'Deloitte',
    brand: 'deloitte',
    officialDomains: ['deloitte.com'],
    careersUrl: 'https://www2.deloitte.com/careers',
    verifiedPortal: 'Deloitte Talent Portal',
    notes: 'Deloitte never requests personal banking PINs or OTPs.'
  },
  {
    name: 'PwC (PricewaterhouseCoopers)',
    brand: 'pwc',
    officialDomains: ['pwc.com', 'pwc.in'],
    careersUrl: 'https://www.pwc.in/careers',
    verifiedPortal: 'PwC Workday Portal',
    notes: 'Recruitment is strictly on official domains.'
  },
  {
    name: 'Ernst & Young (EY)',
    brand: 'ey',
    officialDomains: ['ey.com'],
    careersUrl: 'https://www.ey.com/en_gl/careers',
    verifiedPortal: 'EY Careers Hub',
    notes: 'No application or processing fees are ever demanded.'
  },
  {
    name: 'KPMG',
    brand: 'kpmg',
    officialDomains: ['kpmg.com', 'kpmg.in'],
    careersUrl: 'https://home.kpmg/in/en/home/careers.html',
    verifiedPortal: 'KPMG Candidate Experience',
    notes: 'Official domain verification required.'
  },
  {
    name: 'Flipkart',
    brand: 'flipkart',
    officialDomains: ['flipkart.com'],
    careersUrl: 'https://www.flipkartcareers.com',
    verifiedPortal: 'Flipkart Careers',
    notes: 'All genuine campus offers are routed via TPO or official portal.'
  },
  {
    name: 'Zomato',
    brand: 'zomato',
    officialDomains: ['zomato.com'],
    careersUrl: 'https://www.zomato.com/careers',
    verifiedPortal: 'Zomato Careers',
    notes: 'Beware of fake delivery/manager hiring emails.'
  },
  {
    name: 'Swiggy',
    brand: 'swiggy',
    officialDomains: ['swiggy.in', 'swiggy.com'],
    careersUrl: 'https://careers.swiggy.com',
    verifiedPortal: 'Swiggy Careers',
    notes: 'All corporate hiring is from @swiggy.in or @swiggy.com.'
  },
  {
    name: 'Reliance Jio',
    brand: 'jio',
    officialDomains: ['jio.com', 'ril.com'],
    careersUrl: 'https://careers.jio.com',
    verifiedPortal: 'Jio Careers',
    notes: 'Jio never charges for tower or corporate job recruitment.'
  }
];

export const FREE_EMAIL_PROVIDERS = [
  'gmail.com',
  'yahoo.com',
  'yahoo.co.in',
  'outlook.com',
  'hotmail.com',
  'rediffmail.com',
  'protonmail.com',
  'icloud.com',
  'mail.com',
  'zoho.com'
];

export const SUSPICIOUS_TLDS = [
  '.xyz',
  '.top',
  '.work',
  '.site',
  '.online',
  '.click',
  '.club',
  '.info',
  '.gq',
  '.tk',
  '.ml',
  '.cf',
  '.ga',
  '.careers', // frequently abused as lookalike e.g. tcs.careers
  '.support'
];

