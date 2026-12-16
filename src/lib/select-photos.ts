// Resolve published photographs by stable filename, independent of gallery order.
export function selectPhotos<T extends { filename: string }>(gallery: T[], names: string[]): T[] {
  return names.map((name) => {
    const photo = gallery.find(({ filename }) => filename === name);
    if (!photo) throw new Error(`Missing published photograph: ${name}`);
    return photo;
  });
}
