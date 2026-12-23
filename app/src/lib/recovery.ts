export const SECURITY_QUESTIONS = [
  { id: 'school', icon: 'school-outline', text: 'What was the name of your first school?' },
  { id: 'pet', icon: 'paw', text: 'What was the name of your first pet?' },
  { id: 'city', icon: 'city-variant-outline', text: 'In which city were your parents married?' },
  { id: 'friend', icon: 'account-heart-outline', text: 'What is the name of your childhood best friend?' },
  { id: 'vehicle', icon: 'car-side', text: 'What was the model of your family’s first vehicle?' },
] as const;

export const REQUIRED_QUESTIONS = 3;

export type Answer = { id: string; answer: string };

/** Capitals and stray spaces should not stop someone getting back in. */
export const normalizeAnswer = (answer: string) => answer.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();

/**
 * All the answers become one secret, so a guess cannot be checked one question at a time.
 * JSON keeps the boundaries between answers unambiguous.
 */
export const recoverySecret = (answers: Answer[]) =>
  JSON.stringify([...answers].sort((a, b) => a.id.localeCompare(b.id)).map((a) => [a.id, normalizeAnswer(a.answer)]));
