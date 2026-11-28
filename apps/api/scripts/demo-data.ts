import type { Announcement } from '@campusgo/shared';
import { AnnouncementModel } from '../src/models/Announcement.js';

/**
 * DEMONSTRATION DATA.
 * Every item is prefixed with "[DEMO]" and flagged `demo: true`.
 * These are NOT official university communications.
 */
export function buildDemoAnnouncements(): Array<
  Omit<Announcement, 'id' | 'publishedAt'> & { id: string; publishedAt: Date }
> {
  const now = Date.now();
  const daysAgo = (days: number): Date => new Date(now - days * 24 * 60 * 60 * 1000);

  return [
    {
      id: '0b8f1f6e-1c2a-4a4a-9a1a-000000000001',
      title: '[DEMO] Welcome to CampusGo Advanced',
      body: 'This is demonstration data for the CampusGo Advanced sample application. It is not an official university communication. Explore announcements, try the offline mode, and submit a test incident report.',
      category: 'campus',
      author: 'CampusGo Demo Data',
      publishedAt: daysAgo(0),
      tags: ['demo', 'welcome'],
      demo: true,
    },
    {
      id: '0b8f1f6e-1c2a-4a4a-9a1a-000000000002',
      title: '[DEMO] Library extended hours during exam period',
      body: 'Sample announcement: the main library would extend its opening hours until midnight during the exam period. Study rooms can be reserved at the information desk. (Demonstration data only.)',
      category: 'academic',
      author: 'CampusGo Demo Data',
      publishedAt: daysAgo(1),
      tags: ['library', 'exams'],
      demo: true,
    },
    {
      id: '0b8f1f6e-1c2a-4a4a-9a1a-000000000003',
      title: '[DEMO] Scheduled network maintenance this weekend',
      body: 'Sample announcement: campus Wi-Fi and the student portal may be unavailable on Saturday between 02:00 and 06:00 due to planned maintenance. (Demonstration data only.)',
      category: 'maintenance',
      author: 'CampusGo Demo Data',
      publishedAt: daysAgo(2),
      tags: ['it', 'wifi'],
      demo: true,
    },
    {
      id: '0b8f1f6e-1c2a-4a4a-9a1a-000000000004',
      title: '[DEMO] Spring clubs fair in the main quad',
      body: 'Sample announcement: student organizations will present their activities at the clubs fair. Food stalls and live music included. (Demonstration data only.)',
      category: 'events',
      author: 'CampusGo Demo Data',
      publishedAt: daysAgo(3),
      tags: ['clubs', 'fair'],
      demo: true,
    },
    {
      id: '0b8f1f6e-1c2a-4a4a-9a1a-000000000005',
      title: '[DEMO] Severe weather drill on Thursday',
      body: 'Sample announcement: a severe weather preparedness drill will take place on Thursday at 11:00. Sirens will sound briefly; no action is required. (Demonstration data only.)',
      category: 'emergency',
      author: 'CampusGo Demo Data',
      publishedAt: daysAgo(4),
      tags: ['safety', 'drill'],
      demo: true,
    },
    {
      id: '0b8f1f6e-1c2a-4a4a-9a1a-000000000006',
      title: '[DEMO] Course registration deadline reminder',
      body: 'Sample announcement: the add/drop period for the current semester closes on Friday. Check with your academic advisor before making changes. (Demonstration data only.)',
      category: 'academic',
      author: 'CampusGo Demo Data',
      publishedAt: daysAgo(5),
      tags: ['registration', 'deadline'],
      demo: true,
    },
    {
      id: '0b8f1f6e-1c2a-4a4a-9a1a-000000000007',
      title: '[DEMO] New bike parking near the science building',
      body: 'Sample announcement: additional covered bike parking spots are now available near the science building entrance. Remember to lock your bike. (Demonstration data only.)',
      category: 'campus',
      author: 'CampusGo Demo Data',
      publishedAt: daysAgo(6),
      tags: ['parking', 'bikes'],
      demo: true,
    },
    {
      id: '0b8f1f6e-1c2a-4a4a-9a1a-000000000008',
      title: '[DEMO] Health center flu shot clinic',
      body: 'Sample announcement: free flu shots will be offered at the campus health center all week, walk-ins welcome between 09:00 and 16:00. (Demonstration data only.)',
      category: 'events',
      author: 'CampusGo Demo Data',
      publishedAt: daysAgo(7),
      tags: ['health', 'clinic'],
      demo: true,
    },
  ];
}

/** Idempotent seeding: inserts the demo set, updating existing ids in place. */
export async function seedDemoAnnouncements(): Promise<{ insertedOrUpdated: number }> {
  const items = buildDemoAnnouncements();
  for (const item of items) {
    await AnnouncementModel.updateOne(
      { _id: item.id },
      { $set: { ...item } },
      { upsert: true },
    ).exec();
  }
  return { insertedOrUpdated: items.length };
}
