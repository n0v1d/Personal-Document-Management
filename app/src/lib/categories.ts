export const CATEGORIES = [
  { id: 'aadhaar', label: 'Aadhaar', icon: 'card-account-details-outline', dates: [] },
  { id: 'pan', label: 'PAN', icon: 'card-text-outline', dates: [] },
  { id: 'passport', label: 'Passport', icon: 'passport', dates: ['Passport expiry'] },
  { id: 'property', label: 'Property', icon: 'home-city-outline', dates: ['Property tax due', 'Lease ends'] },
  { id: 'insurance', label: 'Insurance', icon: 'shield-check-outline', dates: ['Policy renewal', 'Premium due'] },
  { id: 'vehicle', label: 'Vehicle', icon: 'car-outline', dates: ['Insurance', 'Pollution (PUC)', 'Registration'] },
  { id: 'electricity', label: 'Electricity bill', icon: 'flash-outline', dates: ['Payment due'] },
  { id: 'warranty', label: 'Warranty', icon: 'certificate-outline', dates: ['Warranty ends'] },
  { id: 'education', label: 'Education', icon: 'school-outline', dates: [] },
  { id: 'other', label: 'Other', icon: 'file-document-outline', dates: ['Expires'] },
] as const;

export type CategoryId = (typeof CATEGORIES)[number]['id'];

export const category = (id: string) => CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[CATEGORIES.length - 1];

export const VEHICLE_DATES = [
  'Insurance',
  'Pollution (PUC)',
  'Registration / fitness',
  'Road tax',
  'Service due',
  'Permit',
  'Driving licence',
  'Extended warranty',
];
