export const readingTiers = [
  { tier: 1, pages: 5, rewards: ['Draw on board', 'Change desk sign', 'Candy jar: spend 5 points for 2 Jolly Ranchers'], expiryDays: 14 },
  { tier: 2, pages: 10, rewards: ['Eat/drink in class', 'Pick ambiance for the day', 'Use anxiety bookshelf fidget', 'Make up a discussion assignment'], expiryDays: 14 },
  { tier: 3, pages: 25, rewards: ['Fast pass (1d%)', 'Educational game for 10 minutes'], expiryDays: 14 },
  { tier: 4, pages: 50, rewards: ['Keurig pass', 'Artist in residence', 'Change door sign'], expiryDays: 14 },
  { tier: 5, pages: 100, rewards: ['Fast pass (1d8 x 10)', 'Remove one question', 'Computer pass for 15 minutes'], expiryDays: 14 },
  { tier: 6, pages: 150, rewards: ['Homework resubmission', 'Computer pass for 45 minutes', 'Reduce writing minimum by 1d4', 'Fast pass (1d6 x 10)'], expiryDays: 63 },
  { tier: 7, pages: 300, rewards: ['Homework pass', 'Drop lowest grade', 'Test/quiz retake'], expiryDays: 63 },
  { tier: 8, pages: 1000, rewards: ['No midterm if requirements are met', 'No final if requirements are met'], expiryDays: 0 }
];

export const readingExchangeTiers = [
  { pages: 200, housePoints: 30 },
  { pages: 100, housePoints: 12 },
  { pages: 50, housePoints: 5 },
  { pages: 25, housePoints: 2 }
];

export function getEarnedReadingTiers(totalPages) {
  return readingTiers.filter((tier) => totalPages >= tier.pages);
}

export function convertAudiobookMinutesToPages(minutes) {
  return Math.floor(minutes / 10) * 5;
}

export function getReadingExchangeBasePoints(pages) {
  const tier = readingExchangeTiers.find((item) => pages >= item.pages);
  if (!tier) return 0;
  return tier.housePoints;
}

export function calculatePooledReadingExchangePoints(baseHousePoints, membersCount = 1) {
  const safeMembers = Math.max(membersCount, 1);
  return Math.round(baseHousePoints / safeMembers);
}

export function getCurrentWeekKey(date = new Date()) {
  const value = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const day = value.getUTCDay() || 7;
  value.setUTCDate(value.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(value.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((value - yearStart) / 86400000 + 1) / 7);
  return `${value.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}
