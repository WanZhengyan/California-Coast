// An explicitly empty tag keeps the API on the current origin.
export function configuredApiOrigin(doc=document) {
  const tag=doc.querySelector?.('meta[name="california-coast-api-origin"]') ??
    doc.querySelector?.('meta[name="civitas-api-origin"]');
  return tag?.content.trim() || '';
}
