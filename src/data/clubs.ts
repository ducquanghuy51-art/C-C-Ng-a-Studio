export type ClubId =
  | 'none'
  | 'man-utd'
  | 'liverpool'
  | 'arsenal'
  | 'man-city'
  | 'chelsea'
  | 'tottenham'
  | 'real-madrid'
  | 'barcelona'
  | 'atletico'
  | 'psg'
  | 'bayern'
  | 'ac-milan'
  | 'inter'
  | 'juventus'
  | 'dortmund';

export type ClubLeague = 'all' | 'premier-league' | 'la-liga' | 'europe';

export interface FootballClub {
  id: ClubId;
  name: string;
  shortName: string;
  league: Exclude<ClubLeague, 'all'> | 'classic';
  leagueLabel: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
}

export const FOOTBALL_CLUBS: FootballClub[] = [
  {
    id: 'none',
    name: 'Ngựa Cổ Điển',
    shortName: 'Cổ điển',
    league: 'classic',
    leagueLabel: 'Mặc định',
    primaryColor: '#C81E32',
    secondaryColor: '#FDE68A',
    accentColor: '#F59E0B',
  },
  // Ngoại Hạng Anh (Premier League)
  {
    id: 'man-utd',
    name: 'Manchester United',
    shortName: 'Man Utd',
    league: 'premier-league',
    leagueLabel: 'Ngoại Hạng Anh',
    primaryColor: '#C81E32',
    secondaryColor: '#FBE122',
    accentColor: '#111827',
  },
  {
    id: 'liverpool',
    name: 'Liverpool FC',
    shortName: 'Liverpool',
    league: 'premier-league',
    leagueLabel: 'Ngoại Hạng Anh',
    primaryColor: '#C8102E',
    secondaryColor: '#00B2A9',
    accentColor: '#F6EB61',
  },
  {
    id: 'arsenal',
    name: 'Arsenal FC',
    shortName: 'Arsenal',
    league: 'premier-league',
    leagueLabel: 'Ngoại Hạng Anh',
    primaryColor: '#EF0107',
    secondaryColor: '#FFFFFF',
    accentColor: '#D4AF37',
  },
  {
    id: 'man-city',
    name: 'Manchester City',
    shortName: 'Man City',
    league: 'premier-league',
    leagueLabel: 'Ngoại Hạng Anh',
    primaryColor: '#0E82A8',
    secondaryColor: '#6CABDD',
    accentColor: '#D4AF37',
  },
  {
    id: 'chelsea',
    name: 'Chelsea FC',
    shortName: 'Chelsea',
    league: 'premier-league',
    leagueLabel: 'Ngoại Hạng Anh',
    primaryColor: '#034694',
    secondaryColor: '#FFFFFF',
    accentColor: '#DBA111',
  },
  {
    id: 'tottenham',
    name: 'Tottenham Hotspur',
    shortName: 'Tottenham',
    league: 'premier-league',
    leagueLabel: 'Ngoại Hạng Anh',
    primaryColor: '#1E2D5F',
    secondaryColor: '#FFFFFF',
    accentColor: '#94A3B8',
  },
  // La Liga
  {
    id: 'real-madrid',
    name: 'Real Madrid',
    shortName: 'Real Madrid',
    league: 'la-liga',
    leagueLabel: 'La Liga',
    primaryColor: '#D49A1A',
    secondaryColor: '#FFFFFF',
    accentColor: '#1D4ED8',
  },
  {
    id: 'barcelona',
    name: 'FC Barcelona',
    shortName: 'Barcelona',
    league: 'la-liga',
    leagueLabel: 'La Liga',
    primaryColor: '#7B1E6B',
    secondaryColor: '#A50044',
    accentColor: '#004D98',
  },
  {
    id: 'atletico',
    name: 'Atlético Madrid',
    shortName: 'Atlético',
    league: 'la-liga',
    leagueLabel: 'La Liga',
    primaryColor: '#CB3524',
    secondaryColor: '#FFFFFF',
    accentColor: '#1B2D6B',
  },
  // Các ông lớn Châu Âu khác
  {
    id: 'psg',
    name: 'Paris Saint-Germain',
    shortName: 'PSG',
    league: 'europe',
    leagueLabel: 'Ligue 1',
    primaryColor: '#1D56B8',
    secondaryColor: '#DA291C',
    accentColor: '#FFFFFF',
  },
  {
    id: 'bayern',
    name: 'Bayern Munich',
    shortName: 'Bayern',
    league: 'europe',
    leagueLabel: 'Bundesliga',
    primaryColor: '#DC052D',
    secondaryColor: '#0066B2',
    accentColor: '#FFFFFF',
  },
  {
    id: 'ac-milan',
    name: 'AC Milan',
    shortName: 'AC Milan',
    league: 'europe',
    leagueLabel: 'Serie A',
    primaryColor: '#991B1B',
    secondaryColor: '#111827',
    accentColor: '#D4AF37',
  },
  {
    id: 'inter',
    name: 'Inter Milan',
    shortName: 'Inter',
    league: 'europe',
    leagueLabel: 'Serie A',
    primaryColor: '#0F3490',
    secondaryColor: '#111827',
    accentColor: '#D4AF37',
  },
  {
    id: 'juventus',
    name: 'Juventus',
    shortName: 'Juventus',
    league: 'europe',
    leagueLabel: 'Serie A',
    primaryColor: '#272B36',
    secondaryColor: '#FFFFFF',
    accentColor: '#D4AF37',
  },
  {
    id: 'dortmund',
    name: 'Borussia Dortmund',
    shortName: 'Dortmund',
    league: 'europe',
    leagueLabel: 'Bundesliga',
    primaryColor: '#CA8A04',
    secondaryColor: '#FDE047',
    accentColor: '#111827',
  },
];

export const CLUB_MAP: Record<ClubId, FootballClub> = FOOTBALL_CLUBS.reduce(
  (acc, club) => {
    acc[club.id] = club;
    return acc;
  },
  {} as Record<ClubId, FootballClub>
);

export function getClubById(clubId?: ClubId): FootballClub | null {
  if (!clubId || clubId === 'none') return null;
  return CLUB_MAP[clubId] ?? null;
}

/** Local same-origin official transparent PNG crest URL for every European club */
export function getClubLogoUrl(clubId?: ClubId): string | null {
  if (!clubId || clubId === 'none') return null;
  if (!CLUB_MAP[clubId]) return null;
  return `/assets/clubs/${clubId}.png`;
}

export const DEFAULT_STARTER_CLUBS: ClubId[] = [
  'man-utd',
  'psg',
  'real-madrid',
  'barcelona',
];
