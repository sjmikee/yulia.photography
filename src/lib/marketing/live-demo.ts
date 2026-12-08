export type LiveTable = { name: string; count: number }[] | null;
export interface LiveReport {
  at: string;
  five: number;
  thirty: number;
  pages: LiveTable;
  actions: LiveTable;
  devices: { name: string; users: number }[] | null;
}

export function liveDemo(now = new Date()): LiveReport {
  const minute = Math.floor(now.getTime() / 60000);
  const mobile = 5 + (minute % 6);
  const desktop = 2 + (minute % 3);
  return {
    at: new Date(minute * 60000).toISOString(),
    five: 1 + (minute % 4),
    thirty: mobile + desktop,
    pages: [
      { name: 'גלריית צילומי זוגיות בטבע ובים', count: mobile + desktop },
      { name: 'מחירון וחבילות צילום', count: mobile },
    ],
    actions: [
      { name: 'צפייה בעמוד', count: mobile * 2 + desktop },
      { name: 'לחיצה ליצירת קשר', count: desktop },
    ],
    devices: [
      { name: 'נייד', users: mobile },
      { name: 'מחשב', users: desktop },
    ],
  };
}
