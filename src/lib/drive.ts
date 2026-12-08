// Public delivery URLs for allowlisted Drive files (link-shared by the owner).
// Only IDs that appear in the generated manifests are ever turned into URLs here.
export const driveImage = (id: string, width = 1600) => `https://lh3.googleusercontent.com/d/${id}=w${width}`;
export const driveOriginal = (id: string) => `https://lh3.googleusercontent.com/d/${id}=s0`;
export const driveThumb = (id: string, size = 640) => `https://drive.google.com/thumbnail?id=${id}&sz=w${size}`;
export const drivePreview = (id: string) => `https://drive.google.com/file/d/${id}/preview`;
export const driveDownload = (id: string) => `https://drive.usercontent.google.com/download?id=${id}&export=download&confirm=t`;

/** Resize a Drive image URL for its slot (cards don't need the 1600 px version). */
export const sized = (url: string, width: number) =>
  url.startsWith('https://lh3.googleusercontent.com/d/') ? url.replace(/=(w|s)\d+$/, `=w${width}`) : url;
