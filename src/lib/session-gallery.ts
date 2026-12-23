interface PhotoEnquiry {
  gallery: URL;
  label: string;
  source: string;
  message: (id: string | number) => string;
  whatsapp: (message: string) => string;
}

// The link must refer to the same reviewed export after the editor changes its position.
export function withPhotoEnquiries<T extends { id: string | number }>(photos: T[], options?: PhotoEnquiry) {
  if (!options) return photos;
  const ids = new Set<string>();
  return photos.map((photo) => {
    const anchor = `photo-${photo.id}`;
    if (!/^photo-[a-zA-Z0-9_-]+$/.test(anchor) || ids.has(anchor))
      throw new Error(`Invalid or duplicate gallery reference: ${anchor}`);
    ids.add(anchor);
    return {
      ...photo,
      enquiry: {
        anchor,
        source: options.source,
        label: options.label,
        href: options.whatsapp(`${options.message(photo.id)}\n${new URL('#' + anchor, options.gallery).href}`),
      },
    };
  });
}
