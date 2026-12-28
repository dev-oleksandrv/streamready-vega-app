// Anonymous counts 1.1.0

/** Every zone of the 50 states and Washington in the IANA list 2026f, with its older names. The territories are left out. */
const ZONES = new Set(
  [
    'America/New_York America/Detroit America/Chicago America/Menominee America/Denver America/Boise America/Phoenix',
    'America/Los_Angeles America/Anchorage America/Juneau America/Sitka America/Metlakatla America/Yakutat',
    'America/Nome America/Adak Pacific/Honolulu America/Kentucky/Louisville America/Kentucky/Monticello',
    'America/Indiana/Indianapolis America/Indiana/Vincennes America/Indiana/Winamac America/Indiana/Marengo',
    'America/Indiana/Petersburg America/Indiana/Vevay America/Indiana/Tell_City America/Indiana/Knox',
    'America/North_Dakota/Center America/North_Dakota/New_Salem America/North_Dakota/Beulah',
    // Older names of the same places.
    'America/Indianapolis America/Fort_Wayne America/Knox_IN America/Louisville America/Shiprock America/Atka Navajo',
    'US/Alaska US/Aleutian US/Arizona US/Central US/East-Indiana US/Eastern US/Hawaii US/Indiana-Starke US/Michigan',
    'US/Mountain US/Pacific',
  ].flatMap(line => line.split(' ')),
);

/** Whether the time zone of the TV is one of the 50 states or Washington. Anything unknown is not. */
export const isUsTimeZone = (zone: unknown): boolean => typeof zone === 'string' && ZONES.has(zone);
