import "leaflet/dist/leaflet.css";

import { useEffect } from "react";
import { CircleMarker, MapContainer, TileLayer, useMap, useMapEvents } from "react-leaflet";

export interface MapPickerProps {
  latitude: number | null;
  longitude: number | null;
  onPick: (latitude: number, longitude: number) => void;
  label: string;
}

const WORLD: [number, number] = [20, 0];

/**
 * A map to pick a site's location by tapping it. Tiles come from OpenStreetMap, so the browser
 * contacts tile.openstreetmap.org while this map is shown.
 */
export default function MapPicker({ latitude, longitude, onPick, label }: MapPickerProps) {
  const position: [number, number] | null =
    latitude !== null && longitude !== null ? [latitude, longitude] : null;
  return (
    <MapContainer
      center={position ?? WORLD}
      zoom={position ? 14 : 2}
      style={{
        height: 260,
        borderRadius: "var(--mantine-radius-md)",
        // Leaflet's buttons and credits have a z-index of their own, over the form's Save bar.
        isolation: "isolate",
      }}
      aria-label={label}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        // OpenStreetMap blocks tile requests that don't say which site they come from. The
        // server tells browsers to send no referrer to other sites ("same-origin"); for the
        // tiles, send just this site's address (not the page path).
        referrerPolicy="strict-origin-when-cross-origin"
      />
      {position && (
        <CircleMarker
          center={position}
          radius={9}
          pathOptions={{ color: "#2a8540", fillColor: "#40c057", fillOpacity: 0.9 }}
        />
      )}
      <ClickToPick onPick={onPick} />
      <FollowPosition position={position} />
      <FitContainer />
    </MapContainer>
  );
}

function ClickToPick({ onPick }: { onPick: MapPickerProps["onPick"] }) {
  useMapEvents({
    click(event) {
      onPick(event.latlng.lat, event.latlng.lng);
    },
  });
  return null;
}

/**
 * Keeps the chosen spot in view: when the position changes (a tap, typed coordinates, or "use
 * my location"), zoom in on it if the map shows too large an area, or move to it if it's off
 * screen.
 */
function FollowPosition({ position }: { position: [number, number] | null }) {
  const map = useMap();
  const lat = position ? position[0] : null;
  const lng = position ? position[1] : null;
  useEffect(() => {
    if (lat === null || lng === null) {
      return;
    }
    const zoomedOut = map.getZoom() < 10;
    if (zoomedOut || !map.getBounds().contains([lat, lng])) {
      map.setView([lat, lng], Math.max(map.getZoom(), 14));
    }
  }, [map, lat, lng]);
  return null;
}

/**
 * Redraws the map when its box changes size, as when a dialog opens with an animation: the
 * map measures its box once, and would otherwise show grey gaps.
 */
function FitContainer() {
  const map = useMap();
  useEffect(() => {
    if (typeof ResizeObserver === "undefined") {
      return;
    }
    const observer = new ResizeObserver(() => {
      map.invalidateSize();
    });
    observer.observe(map.getContainer());
    return () => {
      observer.disconnect();
    };
  }, [map]);
  return null;
}
