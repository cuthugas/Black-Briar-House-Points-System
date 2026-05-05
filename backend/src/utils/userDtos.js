export function publicStudentDto(student) {
  return {
    name: student.name,
    house: student.house ? publicHouseDto(student.house) : null,
    individualPoints: student.individualPoints,
    readingPages: student.readingPages,
    earnedTiers: student.earnedTiers
  };
}

export function privateUserListDto(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    house: user.house ? publicHouseDto(user.house) : null,
    individualPoints: user.individualPoints,
    readingPages: user.readingPages,
    earnedTiers: user.earnedTiers
  };
}

export function publicHouseDto(house) {
  return {
    name: house.name,
    slug: house.slug,
    colorScheme: house.colorScheme
  };
}
