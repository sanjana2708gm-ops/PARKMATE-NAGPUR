import { useEffect } from 'react';
import { MapContainer, TileLayer, CircleMarker, Popup, useMapEvents, useMap } from 'react-leaflet';
import { Link } from 'react-router-dom';
import { NAGPUR_CENTER } from '../../config/parkingConfig';

function MapRecenter({ center, zoom }) {
  const map = useMap();
  useEffect(() => {
    if (center) {
      map.setView([center.lat, center.lng], zoom || map.getZoom());
    }
  }, [center, zoom, map]);
  return null;
}

function PinPickerHandler({ onPick }) {
  useMapEvents({
    click(e) {
      if (onPick) {
        onPick({ lat: Number(e.latlng.lat.toFixed(6)), lng: Number(e.latlng.lng.toFixed(6)) });
      }
    },
  });
  return null;
}

function getMarkerStyle(zone) {
  if (zone.is_temporarily_closed || zone.availability_status === 'full') {
    return { color: '#991B1B', fillColor: '#EF4444' }; // Full / Closed: Red
  }
  if (zone.availability_status === 'few') {
    return { color: '#92400E', fillColor: '#F59E0B' }; // Few: Amber
  }
  if (zone.availability_status === 'plenty') {
    return { color: '#065F46', fillColor: '#10B981' }; // Plenty: Emerald Green
  }
  return { color: '#1E293B', fillColor: '#64748B' }; // Unknown: Slate/Charcoal
}

export default function ParkingMapView({
  zones = [],
  center = NAGPUR_CENTER,
  zoom = NAGPUR_CENTER.zoom,
  heightClass = 'h-[420px] sm:h-[540px]',
  pickerPosition = null,
  onPickPosition = null,
  onSelectZone = null,
  allowUnapprovedMarkers = false,
}) {
  const visibleZones = allowUnapprovedMarkers
    ? zones
    : zones.filter((z) => z.legal_status === 'approved');
  return (
    <div className={`overflow-hidden rounded-2xl border border-charcoal-200 bg-white shadow-sm ${heightClass}`}>
      <MapContainer
        center={[center.lat, center.lng]}
        zoom={zoom}
        className="h-full w-full"
        scrollWheelZoom={true}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <MapRecenter center={center} zoom={zoom} />
        {onPickPosition && <PinPickerHandler onPick={onPickPosition} />}

        {visibleZones.map((zone) => {
          const style = getMarkerStyle(zone);
          return (
            <CircleMarker
              key={zone.id}
              center={[zone.latitude, zone.longitude]}
              radius={10}
              pathOptions={{
                color: style.color,
                fillColor: style.fillColor,
                fillOpacity: 0.88,
                weight: 2.5,
              }}
              eventHandlers={{
                click: () => onSelectZone && onSelectZone(zone),
              }}
            >
              <Popup>
                <div className="min-w-[180px] space-y-1.5 text-xs">
                  <p className="font-bold text-charcoal-900">{zone.name}</p>
                  <p className="text-charcoal-600">{zone.area_landmark}</p>
                  <p className="capitalize text-charcoal-700">
                    Availability: <strong>{zone.availability_status}</strong>
                  </p>
                  <Link
                    to={`/parking/${zone.id}`}
                    className="inline-block font-bold text-brand-700 underline"
                  >
                    Open Zone Details
                  </Link>
                </div>
              </Popup>
            </CircleMarker>
          );
        })}

        {pickerPosition && (
          <CircleMarker
            center={[pickerPosition.lat, pickerPosition.lng]}
            radius={11}
            pathOptions={{
              color: '#111827',
              fillColor: '#10B981',
              fillOpacity: 0.95,
              weight: 3,
            }}
          >
            <Popup>
              Selected Location ({pickerPosition.lat.toFixed(5)}, {pickerPosition.lng.toFixed(5)})
            </Popup>
          </CircleMarker>
        )}
      </MapContainer>
    </div>
  );
}
