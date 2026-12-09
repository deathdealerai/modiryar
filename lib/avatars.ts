// مجموعه آواتارهای فلت (پرتره چندضلعی): سه آقا و سه بانو با حالت‌های شاد، جدی و متفکر
export type AvatarId =
  | 'male-happy' | 'male-serious' | 'male-thoughtful'
  | 'female-happy' | 'female-serious' | 'female-thoughtful';

export const AVATARS: { id: AvatarId; gender: 'male' | 'female'; mood: string; source: any }[] = [
  { id: 'male-happy', gender: 'male', mood: 'شاد', source: require('../assets/avatar-male-happy.png') },
  { id: 'male-serious', gender: 'male', mood: 'جدی', source: require('../assets/avatar-male-serious.png') },
  { id: 'male-thoughtful', gender: 'male', mood: 'متفکر', source: require('../assets/avatar-male-thoughtful.png') },
  { id: 'female-happy', gender: 'female', mood: 'شاد', source: require('../assets/avatar-female-happy.png') },
  { id: 'female-serious', gender: 'female', mood: 'جدی', source: require('../assets/avatar-female-serious.png') },
  { id: 'female-thoughtful', gender: 'female', mood: 'متفکر', source: require('../assets/avatar-female-thoughtful.png') },
];

export function avatarSource(id: AvatarId | undefined, gender: 'male' | 'female' | undefined) {
  const found = AVATARS.find((a) => a.id === id);
  if (found) return found.source;
  // پیش‌فرض بر اساس جنسیت
  return gender === 'female' ? AVATARS[3].source : AVATARS[0].source;
}
