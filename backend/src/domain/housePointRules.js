export const validBasePointValues = [5, 10, 20, 25, 50, 100];

export const positiveCategories = [
  'Leadership & Responsibility',
  'Academic Effort',
  'Character & Community',
  'Creative Achievement',
  'Going the Extra Mile',
  'House Spirit',
  "Teacher's Choice"
];

export const negativeCategories = ['Ecosystem Correction', "Teacher's Choice"];

export const houseScalingTable = {
  hickory: { 5: 5, 10: 10, 20: 20, 25: 25, 50: 50, 100: 100 },
  sycamore: { 5: 10, 10: 20, 20: 40, 25: 50, 50: 100, 100: 200 },
  oak: { 5: 9, 10: 18, 20: 35, 25: 45, 50: 90, 100: 185 },
  laurel: { 5: 15, 10: 25, 20: 50, 25: 70, 50: 135, 100: 260 }
};

export const allowedHouseSlugs = Object.keys(houseScalingTable);

export function isValidBasePointValue(value) {
  return validBasePointValues.includes(Number(value));
}

export function getScaledHousePoints(houseSlug, basePoints, isNegative = false) {
  const table = houseScalingTable[String(houseSlug || '').toLowerCase()];
  const scaled = table?.[Number(basePoints)];
  if (!scaled) {
    const error = new Error('Invalid house scaling combination.');
    error.statusCode = 400;
    throw error;
  }
  return isNegative ? -scaled : scaled;
}

export function validateLedgerCategory(category, isNegative) {
  const allowed = isNegative ? negativeCategories : positiveCategories;
  if (!allowed.includes(category)) {
    const error = new Error('Invalid category for this event type.');
    error.statusCode = 400;
    throw error;
  }
}
