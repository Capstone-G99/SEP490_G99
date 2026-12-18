import { maplibreGL } from '@maplibre/maplibre-gl-leaflet';
import { setWorkerUrl } from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import 'maplibre-gl/dist/maplibre-gl.css';

const STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';

export function addVectorBasemap(map, onUnavailable) {
  setWorkerUrl(workerUrl);
  const layer = maplibreGL({ style: STYLE_URL, padding: 0 });
  const removeLayer = layer.onRemove;
  // Leaflet registers the layer before MapLibre creates its WebGL context.
  layer.onRemove = function (leafletMap) {
    if (this.getMaplibreMap()) {
      removeLayer.call(this, leafletMap);
    } else {
      this.getContainer()?.remove();
    }
  };

  try {
    layer.addTo(map);
  } catch (error) {
    layer.remove();
    throw error;
  }

  const vectorMap = layer.getMaplibreMap();
  let failed = false;
  const timer = setTimeout(onUnavailable, 10000);

  vectorMap.on('error', () => {
    failed = true;
  });
  vectorMap.on('idle', () => {
    clearTimeout(timer);
    if (failed && !vectorMap.queryRenderedFeatures().length) {
      onUnavailable();
    }
    failed = false;
  });
  vectorMap.on('webglcontextlost', onUnavailable);

  return () => {
    clearTimeout(timer);
    layer.remove();
  };
}
