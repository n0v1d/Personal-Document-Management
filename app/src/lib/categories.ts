export const CATEGORIES = [
  { id: 'aadhaar', color: '#E8590C', label: 'Aadhaar', icon: 'card-account-details-outline', dates: [] },
  { id: 'pan', color: '#1C7ED6', label: 'PAN', icon: 'card-text-outline', dates: [] },
  { id: 'passport', color: '#163A5F', label: 'Passport', icon: 'passport', dates: ['Passport expiry'] },
  { id: 'property', color: '#0CA678', label: 'Property', icon: 'home-city-outline', dates: ['Property tax due', 'Lease ends'] },
  { id: 'insurance', color: '#D6336C', label: 'Insurance', icon: 'shield-check-outline', dates: ['Policy renewal', 'Premium due'] },
  { id: 'vehicle', color: '#0B7285', label: 'Vehicle', icon: 'car-outline', dates: ['Insurance', 'Pollution (PUC)', 'Registration'] },
  { id: 'electricity', color: '#F08C00', label: 'Electricity bill', icon: 'flash-outline', dates: ['Payment due'] },
  { id: 'warranty', color: '#C92A2A', label: 'Warranty', icon: 'certificate-outline', dates: ['Warranty ends'] },
  { id: 'education', color: '#2B8A3E', label: 'Education', icon: 'school-outline', dates: [] },
  { id: 'other', color: '#667085', label: 'Other', icon: 'file-document-outline', dates: ['Expires'] },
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
