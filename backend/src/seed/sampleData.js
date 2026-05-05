export const houses = [
  {
    name: 'Hollow House',
    slug: 'hollow',
    motto: 'They listen to wind and walk quiet paths.',
    crestIcon: 'branch',
    membersCount: 12,
    colorScheme: { primary: '#1f382d', secondary: '#667267', accent: '#c9a35a' },
    totalPoints: 146
  },
  {
    name: 'Hickory House',
    slug: 'hickory',
    motto: 'Rooted, resilient, difficult to break.',
    crestIcon: 'shield',
    membersCount: 15,
    colorScheme: { primary: '#202734', secondary: '#6d3928', accent: '#c56f43' },
    totalPoints: 121
  },
  {
    name: 'Sycamore House',
    slug: 'sycamore',
    motto: 'Pale bark, bright nerve, hidden strength.',
    crestIcon: 'moon',
    membersCount: 8,
    colorScheme: { primary: '#3f4842', secondary: '#a7aaa3', accent: '#d7d6cc' },
    totalPoints: 139
  },
  {
    name: 'Oak House',
    slug: 'oak',
    motto: 'Hold fast through thunder.',
    crestIcon: 'crown',
    membersCount: 9,
    colorScheme: { primary: '#3b2f23', secondary: '#71806a', accent: '#e4d9be' },
    totalPoints: 98
  },
  {
    name: 'Laurel House',
    slug: 'laurel',
    motto: 'Evergreen, sharp, and watchful.',
    crestIcon: 'key',
    membersCount: 5,
    colorScheme: { primary: '#151313', secondary: '#6b1821', accent: '#d3a64f' },
    totalPoints: 116
  }
];

export const users = [
  { name: 'Ada Blackwood', email: 'admin@blackbriar.local', role: 'admin' },
  { name: 'Elias Thorne', email: 'teacher@blackbriar.local', role: 'teacher' },
  { name: 'Mara Vale', email: 'mara@blackbriar.local', role: 'student', houseSlug: 'hollow', individualPoints: 32, readingPages: 110, earnedTiers: [1, 2, 3, 4, 5] },
  { name: 'Jonas Pike', email: 'jonas@blackbriar.local', role: 'student', houseSlug: 'hickory', individualPoints: 24, readingPages: 55, earnedTiers: [1, 2, 3, 4] },
  { name: 'Willa Crowe', email: 'willa@blackbriar.local', role: 'student', houseSlug: 'sycamore', individualPoints: 41, readingPages: 151, earnedTiers: [1, 2, 3, 4, 5, 6] },
  { name: 'Nell Briar', email: 'nell@blackbriar.local', role: 'student', houseSlug: 'laurel', individualPoints: 18, readingPages: 25, earnedTiers: [1, 2, 3] }
];
