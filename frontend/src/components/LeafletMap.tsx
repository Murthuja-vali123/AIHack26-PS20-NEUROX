import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { HotspotLocation } from '../types';

interface LeafletMapProps {
  center: { latitude: number; longitude: number };
  markers: HotspotLocation[];
  heightClass?: string;
  onSelectMarker?: (marker: HotspotLocation) => void;
}

export const LeafletMap: React.FC<LeafletMapProps> = ({
  center,
  markers,
  heightClass = 'h-72',
  onSelectMarker,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [center.latitude, center.longitude],
      zoom: 12,
      zoomControl: false,
    });

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(map);

    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    map.setView([center.latitude, center.longitude], 12, { animate: true });
    group.clearLayers();

    markers.forEach((m) => {
      const icon = L.divIcon({
        className: 'custom-aqi-pin',
        html: `<div class="aqi-marker-badge ${
          m.data_type === 'simulated' ? 'aqi-marker-simulated' : ''
        }" style="background:${m.color_hex};color:${
          m.cpcb_aqi <= 100 ? '#090a0c' : '#ffffff'
        };">${m.cpcb_aqi}</div>`,
        iconSize: [34, 24],
        iconAnchor: [17, 12],
      });

      const marker = L.marker([m.latitude, m.longitude], { icon });

      const badgeLabel =
        m.data_type === 'modelled'
          ? 'MODELLED (Open-Meteo Grid)'
          : m.data_type === 'simulated'
          ? 'SIMULATED CORRIDOR'
          : 'REFERENCE';

      marker.bindPopup(`
        <div style="min-width:210px;font-size:12px;line-height:1.45;">
          <div style="font-weight:700;margin-bottom:4px;">${m.name}</div>
          <div style="display:inline-block;padding:1px 6px;border-radius:999px;font-size:10px;background:rgba(201,247,59,0.16);color:#c9f73b;margin-bottom:6px;">
            ${badgeLabel}
          </div>
          <div><b>CPCB AQI:</b> ${m.cpcb_aqi} (${m.category})</div>
          <div><b>PM2.5:</b> ${m.pm2_5 ?? 'N/A'} µg/m³ &nbsp;|&nbsp; <b>PM10:</b> ${m.pm10 ?? 'N/A'} µg/m³</div>
          <div><b>NO₂:</b> ${m.no2 ?? 'N/A'} µg/m³</div>
          <div style="margin-top:6px;color:#9ca3af;font-size:11px;">${m.description}</div>
        </div>
      `);

      marker.on('click', () => {
        onSelectMarker?.(m);
      });

      marker.addTo(group);
    });
  }, [center.latitude, center.longitude, markers, onSelectMarker]);

  return (
    <div
      ref={containerRef}
      className={`w-full ${heightClass} rounded-xl overflow-hidden border border-border-subtle`}
    />
  );
};
