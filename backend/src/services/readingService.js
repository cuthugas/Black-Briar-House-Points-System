import { Notification } from '../models/Notification.js';
import { User } from '../models/User.js';
import { convertAudiobookMinutesToPages, getEarnedReadingTiers } from '../domain/readingRules.js';

function expiryDateForTier(tier) {
  if (!tier.expiryDays) return undefined;
  const date = new Date();
  date.setDate(date.getDate() + tier.expiryDays);
  return date;
}

export async function logReading({ studentId, pages = 0, audiobookMinutes = 0, notes = '' }) {
  const student = await User.findById(studentId);
  if (!student) throw new Error('Student not found.');

  const equivalentPages = pages + convertAudiobookMinutesToPages(audiobookMinutes);
  student.readingPages += equivalentPages;

  const earned = getEarnedReadingTiers(student.readingPages);
  const previousTiers = new Set(student.earnedTiers);
  const newlyEarned = earned.filter((tier) => !previousTiers.has(tier.tier));

  for (const tier of newlyEarned) {
    student.earnedTiers.push(tier.tier);
    student.rewards.push({
      tier: tier.tier,
      reward: tier.rewards[0],
      expiresAt: expiryDateForTier(tier)
    });
  }

  await student.save();

  const notifications = await Promise.all(
    newlyEarned.map((tier) =>
      Notification.create({
        user: student._id,
        type: 'reward_earned',
        title: `Tier ${tier.tier} reward earned`,
        message: `${student.name} reached ${tier.pages} reading pages. ${notes ? `Log note: ${notes}` : ''}`.trim()
      })
    )
  );

  return { student, equivalentPages, newlyEarned, notifications };
}
