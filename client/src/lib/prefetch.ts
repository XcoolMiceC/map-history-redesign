let mapPagePromise: Promise<typeof import('@/pages/MapPage')> | null = null;

export function loadMapPage() {
  if (!mapPagePromise) {
    mapPagePromise = import('@/pages/MapPage');
  }
  return mapPagePromise;
}

export function prefetchMapPage() {
  void loadMapPage();
}
