import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Edit3,
  MapPin,
  Plus,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import type {
  BinCategory6,
  BinVerificationStatus,
  CampusBin,
  WasteCategory,
} from '../types.ts';
import {
  BIN_CATEGORIES_6,
  getBinPinColor,
  GLA_CAMPUS_BOUNDS,
  GLA_CAMPUS_FACILITIES,
  GLA_CENTER,
  isAdminVerifiedBin,
  isInsideGlaCampus,
  matchesBinCategoryFilter,
  THIRTEEN_CATEGORIES,
} from '../utils/waste.ts';

interface DustbinMapViewProps {
  bins: CampusBin[];
  onBinUpdated: () => void;
  onNotify: (message: string, tone?: 'success' | 'warning' | 'info') => void;
}

type AdminFormMode = 'none' | 'add' | 'edit';

interface AdminBinFormState {
  location_name: string;
  campus_area: string;
  bin_category: BinCategory6;
  bin_type: string;
  accepted_waste_types: WasteCategory[];
  accepted_materials: string;
  disposal_instructions: string;
  latitude: string;
  longitude: string;
  verified: boolean;
}

const EMPTY_FORM: AdminBinFormState = {
  location_name: '',
  campus_area: '',
  bin_category: 'Wet Waste',
  bin_type: 'Green Compostable Wet Bin',
  accepted_waste_types: ['Organic'],
  accepted_materials: '',
  disposal_instructions: '',
  latitude: '',
  longitude: '',
  verified: false,
};

export const DustbinMapView: React.FC<DustbinMapViewProps> = ({
  bins,
  onBinUpdated,
  onNotify,
}) => {
  // Search & 6-Category Filter State (works immediately without GPS permission)
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'All' | BinCategory6>('All');
  const [selectedBinId, setSelectedBinId] = useState<string>(bins[0]?.id || '');
  const [showFacilitiesLayer, setShowFacilitiesLayer] = useState(true);

  // Admin Mode (Add / Edit / Verify Locations)
  const [adminMode, setAdminMode] = useState(false);
  const [adminFormMode, setAdminFormMode] = useState<AdminFormMode>('none');
  const [editingBinId, setEditingBinId] = useState<string | null>(null);
  const [pickCoordsOnMap, setPickCoordsOnMap] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formState, setFormState] = useState<AdminBinFormState>(EMPTY_FORM);

  // Leaflet Map & Layer Refs (Zero navigator.geolocation usage)
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const centerLayerRef = useRef<L.LayerGroup | null>(null);
  const pinsLayerRef = useRef<L.FeatureGroup | null>(null);
  const draftLayerRef = useRef<L.LayerGroup | null>(null);
  const markerByIdRef = useRef<Map<string, L.Marker>>(new Map());
  const selectedBinIdRef = useRef<string>(selectedBinId);
  const lastFitSignatureRef = useRef<string>('');

  const pickCoordsOnMapRef = useRef(false);
  const adminFormModeRef = useRef<AdminFormMode>('none');

  useEffect(() => {
    pickCoordsOnMapRef.current = pickCoordsOnMap;
  }, [pickCoordsOnMap]);

  useEffect(() => {
    adminFormModeRef.current = adminFormMode;
  }, [adminFormMode]);

  useEffect(() => {
    selectedBinIdRef.current = selectedBinId;
  }, [selectedBinId]);

  // Keep selectedBinId synced if bins load asynchronously
  useEffect(() => {
    if (!selectedBinId && bins.length > 0) {
      setSelectedBinId(bins[0].id);
    }
  }, [bins, selectedBinId]);

  const filteredBins = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return bins.filter((bin) => {
      if (!matchesBinCategoryFilter(bin, selectedCategory)) {
        return false;
      }
      if (!q) return true;
      return (
        bin.location_name.toLowerCase().includes(q) ||
        bin.campus_area.toLowerCase().includes(q) ||
        bin.bin_category.toLowerCase().includes(q) ||
        bin.bin_type.toLowerCase().includes(q) ||
        bin.accepted_materials.toLowerCase().includes(q) ||
        bin.disposal_instructions.toLowerCase().includes(q) ||
        bin.accepted_waste_types.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [bins, searchQuery, selectedCategory]);

  const validPinnedFilteredBins = useMemo(() => {
    const valid: Array<{ bin: CampusBin; lat: number; lng: number }> = [];
    for (const bin of filteredBins) {
      if (bin.latitude === null || bin.longitude === null) continue;
      const lat = typeof bin.latitude === 'number' ? bin.latitude : parseFloat(String(bin.latitude));
      const lng = typeof bin.longitude === 'number' ? bin.longitude : parseFloat(String(bin.longitude));
      if (Number.isNaN(lat) || Number.isNaN(lng)) continue;
      if (!isInsideGlaCampus(lat, lng)) continue;
      valid.push({ bin, lat, lng });
    }
    return valid;
  }, [filteredBins]);

  const verifiedCount = useMemo(
    () => bins.filter((b) => isAdminVerifiedBin(b)).length,
    [bins]
  );

  const testBinsCount = useMemo(
    () =>
      bins.filter(
        (b) => b.is_test_data || b.verification_status === 'Test Data – Unverified'
      ).length,
    [bins]
  );

  const pinnedTotalCount = useMemo(
    () =>
      bins.filter((b) => {
        if (b.latitude === null || b.longitude === null) return false;
        const lat = typeof b.latitude === 'number' ? b.latitude : parseFloat(String(b.latitude));
        const lng = typeof b.longitude === 'number' ? b.longitude : parseFloat(String(b.longitude));
        return !Number.isNaN(lat) && !Number.isNaN(lng) && isInsideGlaCampus(lat, lng);
      }).length,
    [bins]
  );

  const selectedBin = useMemo(
    () => bins.find((b) => b.id === selectedBinId) || filteredBins[0] || bins[0] || null,
    [bins, filteredBins, selectedBinId]
  );

  // Initialize Leaflet Dark Map strictly locked to GLA University, Mathura bounds
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const campusBounds = L.latLngBounds(
      [GLA_CAMPUS_BOUNDS.minLat, GLA_CAMPUS_BOUNDS.minLng],
      [GLA_CAMPUS_BOUNDS.maxLat, GLA_CAMPUS_BOUNDS.maxLng]
    );

    const map = L.map(mapContainerRef.current, {
      center: [GLA_CENTER.latitude, GLA_CENTER.longitude],
      zoom: 17,
      minZoom: 16,
      maxZoom: 19,
      maxBounds: campusBounds,
      maxBoundsViscosity: 1.0,
      zoomControl: true,
    });

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(map);

    // Mask outside GLA University campus so unrelated surrounding city/villages are de-emphasized
    const outerWorldRing: L.LatLngExpression[] = [
      [-90, -180],
      [-90, 180],
      [90, 180],
      [90, -180],
    ];
    const campusHoleRing: L.LatLngExpression[] = [
      [GLA_CAMPUS_BOUNDS.minLat, GLA_CAMPUS_BOUNDS.minLng],
      [GLA_CAMPUS_BOUNDS.minLat, GLA_CAMPUS_BOUNDS.maxLng],
      [GLA_CAMPUS_BOUNDS.maxLat, GLA_CAMPUS_BOUNDS.maxLng],
      [GLA_CAMPUS_BOUNDS.maxLat, GLA_CAMPUS_BOUNDS.minLng],
    ];
    L.polygon([outerWorldRing, campusHoleRing], {
      color: 'transparent',
      fillColor: '#080B10',
      fillOpacity: 0.78,
      interactive: false,
    }).addTo(map);

    // Neon cyan campus perimeter rectangle
    L.rectangle(campusBounds, {
      color: '#00D9FF',
      weight: 2,
      dashArray: '6 6',
      fillOpacity: 0,
      interactive: false,
    }).addTo(map);

    centerLayerRef.current = L.layerGroup().addTo(map);
    pinsLayerRef.current = L.featureGroup().addTo(map);
    draftLayerRef.current = L.layerGroup().addTo(map);

    map.on('click', (e: L.LeafletMouseEvent) => {
      if (!pickCoordsOnMapRef.current || adminFormModeRef.current === 'none') return;
      const latNum = Number(e.latlng.lat.toFixed(6));
      const lngNum = Number(e.latlng.lng.toFixed(6));

      if (!isInsideGlaCampus(latNum, lngNum)) {
        onNotify(
          'Coordinates must be inside the GLA University Mathura campus boundary.',
          'warning'
        );
        return;
      }

      const lat = latNum.toFixed(6);
      const lng = lngNum.toFixed(6);
      setFormState((prev) => ({
        ...prev,
        latitude: lat,
        longitude: lng,
      }));
      setPickCoordsOnMap(false);
      onNotify(`Captured campus coordinates (${lat}, ${lng}) into Admin form.`, 'info');
    });

    mapRef.current = map;
    const resizeTimer = window.setTimeout(() => {
      map.invalidateSize();
    }, 150);

    const resizeObserver =
      typeof ResizeObserver !== 'undefined' && mapContainerRef.current
        ? new ResizeObserver(() => {
            map.invalidateSize();
          })
        : null;
    if (resizeObserver && mapContainerRef.current) {
      resizeObserver.observe(mapContainerRef.current);
    }

    return () => {
      window.clearTimeout(resizeTimer);
      resizeObserver?.disconnect();
      map.remove();
      mapRef.current = null;
    };
  }, [onNotify]);

  // Toggleable GLA Campus Facilities Layer (verified campus landmark pin + directory summary)
  useEffect(() => {
    const layer = centerLayerRef.current;
    if (!layer) return;
    layer.clearLayers();
    if (!showFacilitiesLayer) return;

    const campusPopup = document.createElement('div');
    campusPopup.style.minWidth = '210px';
    const campusTitle = document.createElement('strong');
    campusTitle.textContent = 'GLA University, Mathura (Campus Center)';
    const campusSub = document.createElement('div');
    campusSub.style.fontSize = '11px';
    campusSub.style.color = '#00D9FF';
    campusSub.style.marginTop = '2px';
    campusSub.textContent = `${GLA_CENTER.latitude}, ${GLA_CENTER.longitude} · Bounded Campus Zone`;
    const campusDetails = document.createElement('div');
    campusDetails.style.fontSize = '11px';
    campusDetails.style.color = '#9BA7B4';
    campusDetails.style.marginTop = '5px';
    campusDetails.textContent =
      'Campus Facilities: Main Gate, Admin Block, AB-I, Central Library, Boys & Girls Hostels, Sports Complex, Cafeteria / GD Subway.';
    campusPopup.appendChild(campusTitle);
    campusPopup.appendChild(campusSub);
    campusPopup.appendChild(campusDetails);

    const landmarkIcon = L.divIcon({
      className: '',
      iconSize: [26, 26],
      iconAnchor: [13, 13],
      html: `<div style="width:20px;height:20px;margin:3px;border-radius:6px;background:#00D9FF;border:2px solid #080B10;box-shadow:0 0 12px rgba(0,217,255,0.85);"></div>`,
    });

    L.marker([GLA_CENTER.latitude, GLA_CENTER.longitude], { icon: landmarkIcon })
      .bindPopup(campusPopup)
      .addTo(layer);
  }, [showFacilitiesLayer]);

  // Render color-coded Campus Bin Markers in L.featureGroup() for all valid campus pins matching filters
  useEffect(() => {
    const layer = pinsLayerRef.current;
    const map = mapRef.current;
    if (!layer || !map) return;

    layer.clearLayers();
    markerByIdRef.current.clear();

    validPinnedFilteredBins.forEach(({ bin, lat, lng }) => {
      const pinColor = getBinPinColor(bin.bin_category);
      const isSelected = selectedBinIdRef.current === bin.id;
      const verified = isAdminVerifiedBin(bin);

      const icon = L.divIcon({
        className: 'ecoguide-bin-pin-wrapper',
        iconSize: [30, 30],
        iconAnchor: [15, 15],
        popupAnchor: [0, -14],
        html: `
          <div style="
            width:${isSelected ? 24 : 20}px;
            height:${isSelected ? 24 : 20}px;
            margin:${isSelected ? 3 : 5}px;
            border-radius:9999px;
            background:${pinColor.fill};
            border:${isSelected ? '3px solid #ffffff' : verified ? '2px solid #ffffff' : '2px dashed #fde68a'};
            box-shadow:0 0 ${isSelected ? '18px' : '12px'} ${pinColor.fill}, 0 2px 6px rgba(0,0,0,0.8);
          "></div>
        `,
      });

      const marker = L.marker([lat, lng], {
        icon,
        zIndexOffset: isSelected ? 400 : 100,
      });

      marker.on('click', () => {
        setSelectedBinId(bin.id);
      });

      // Safe DOM popup displaying all 5 required details + verification badge
      const popupEl = document.createElement('div');
      popupEl.style.minWidth = '225px';
      popupEl.style.maxWidth = '270px';
      popupEl.style.lineHeight = '1.45';

      // 1. Location Name + Test Data / Admin Verified Badge
      const headerRow = document.createElement('div');
      headerRow.style.display = 'flex';
      headerRow.style.flexWrap = 'wrap';
      headerRow.style.alignItems = 'center';
      headerRow.style.justifyContent = 'space-between';
      headerRow.style.gap = '6px';

      const nameEl = document.createElement('strong');
      nameEl.style.fontSize = '13px';
      nameEl.style.color = '#E6EDF3';
      nameEl.textContent = bin.location_name;

      const badgeEl = document.createElement('span');
      badgeEl.style.fontSize = '10px';
      badgeEl.style.fontWeight = '700';
      badgeEl.style.padding = '2px 6px';
      badgeEl.style.borderRadius = '6px';
      badgeEl.style.border = verified
        ? '1px solid rgba(57,255,136,0.45)'
        : '1px solid rgba(251,191,36,0.45)';
      badgeEl.style.backgroundColor = verified
        ? 'rgba(57,255,136,0.16)'
        : 'rgba(251,191,36,0.16)';
      badgeEl.style.color = verified ? '#39FF88' : '#fcd34d';
      badgeEl.textContent = verified
        ? 'Verified by Admin'
        : bin.verification_status || 'Test Data – Unverified';

      headerRow.appendChild(nameEl);
      headerRow.appendChild(badgeEl);
      popupEl.appendChild(headerRow);

      // 2. Color-Coded Waste Category
      const catEl = document.createElement('div');
      catEl.style.fontSize = '11px';
      catEl.style.fontWeight = '700';
      catEl.style.color = pinColor.fill;
      catEl.style.marginTop = '6px';
      catEl.textContent = `Category: ${bin.bin_category} (${pinColor.colorName} Pin)`;
      popupEl.appendChild(catEl);

      // 3. Bin Type
      const typeEl = document.createElement('div');
      typeEl.style.fontSize = '11px';
      typeEl.style.color = '#00D9FF';
      typeEl.style.marginTop = '3px';
      typeEl.textContent = `Bin Type: ${bin.bin_type}`;
      popupEl.appendChild(typeEl);

      // 4. Accepted Waste Materials
      const matEl = document.createElement('div');
      matEl.style.fontSize = '11px';
      matEl.style.color = '#E6EDF3';
      matEl.style.marginTop = '4px';
      matEl.textContent = `Accepted: ${bin.accepted_materials || bin.accepted_waste_types.join(', ')}`;
      popupEl.appendChild(matEl);

      // 5. Location Details (Area + Disposal Instructions)
      const areaEl = document.createElement('div');
      areaEl.style.fontSize = '11px';
      areaEl.style.color = '#9BA7B4';
      areaEl.style.marginTop = '4px';
      areaEl.textContent = `Area: ${bin.campus_area}`;
      popupEl.appendChild(areaEl);

      const instrEl = document.createElement('div');
      instrEl.style.fontSize = '11px';
      instrEl.style.color = '#CBD5E1';
      instrEl.style.marginTop = '3px';
      instrEl.textContent = bin.disposal_instructions;
      popupEl.appendChild(instrEl);

      marker.bindPopup(popupEl);
      marker.addTo(layer);
      markerByIdRef.current.set(bin.id, marker);
    });

    // Auto-fit campus view whenever filtered pins or coordinates change (not on single-marker click)
    const signature = validPinnedFilteredBins
      .map(({ bin, lat, lng }) => `${bin.id}:${lat.toFixed(6)},${lng.toFixed(6)}`)
      .join('|');
    if (signature !== lastFitSignatureRef.current) {
      lastFitSignatureRef.current = signature;
      if (validPinnedFilteredBins.length > 0 && layer.getLayers().length > 0) {
        const bounds = layer.getBounds();
        if (bounds.isValid()) {
          map.fitBounds(bounds, { padding: [44, 44], maxZoom: 18 });
        }
      } else {
        map.setView([GLA_CENTER.latitude, GLA_CENTER.longitude], 17);
      }
    }
  }, [validPinnedFilteredBins]);

  // Update visual highlight on markers when selectedBinId changes without calling fitBounds
  useEffect(() => {
    validPinnedFilteredBins.forEach(({ bin }) => {
      const marker = markerByIdRef.current.get(bin.id);
      if (!marker) return;
      const pinColor = getBinPinColor(bin.bin_category);
      const isSelected = selectedBinId === bin.id;
      const verified = isAdminVerifiedBin(bin);
      marker.setZIndexOffset(isSelected ? 400 : 100);
      marker.setIcon(
        L.divIcon({
          className: 'ecoguide-bin-pin-wrapper',
          iconSize: [30, 30],
          iconAnchor: [15, 15],
          popupAnchor: [0, -14],
          html: `
            <div style="
              width:${isSelected ? 24 : 20}px;
              height:${isSelected ? 24 : 20}px;
              margin:${isSelected ? 3 : 5}px;
              border-radius:9999px;
              background:${pinColor.fill};
              border:${isSelected ? '3px solid #ffffff' : verified ? '2px solid #ffffff' : '2px dashed #fde68a'};
              box-shadow:0 0 ${isSelected ? '18px' : '12px'} ${pinColor.fill}, 0 2px 6px rgba(0,0,0,0.8);
            "></div>
          `,
        })
      );
    });
  }, [selectedBinId, validPinnedFilteredBins]);

  // Render preview pin while Admin is drafting coordinates
  useEffect(() => {
    const layer = draftLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    if (!adminMode || adminFormMode === 'none') return;
    const lat = Number(formState.latitude);
    const lng = Number(formState.longitude);
    if (!formState.latitude.trim() || !formState.longitude.trim()) return;
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

    const pinColor = getBinPinColor(formState.bin_category);
    L.circleMarker([lat, lng], {
      radius: 11,
      color: '#ffffff',
      fillColor: pinColor.fill,
      fillOpacity: 0.7,
      weight: 2,
      dashArray: '4 4',
    }).addTo(layer);
  }, [adminMode, adminFormMode, formState.latitude, formState.longitude, formState.bin_category]);

  const openAddForm = () => {
    setAdminMode(true);
    setAdminFormMode('add');
    setEditingBinId(null);
    setPickCoordsOnMap(false);
    setFormState(EMPTY_FORM);
  };

  const openEditForm = (bin: CampusBin) => {
    setAdminMode(true);
    setAdminFormMode('edit');
    setEditingBinId(bin.id);
    setPickCoordsOnMap(false);
    setFormState({
      location_name: bin.location_name,
      campus_area: bin.campus_area,
      bin_category: bin.bin_category,
      bin_type: bin.bin_type,
      accepted_waste_types: bin.accepted_waste_types,
      accepted_materials: bin.accepted_materials,
      disposal_instructions: bin.disposal_instructions,
      latitude: bin.latitude !== null ? String(bin.latitude) : '',
      longitude: bin.longitude !== null ? String(bin.longitude) : '',
      verified: isAdminVerifiedBin(bin),
    });
  };

  const toggleWasteTypeInForm = (cat: WasteCategory) => {
    setFormState((prev) => ({
      ...prev,
      accepted_waste_types: prev.accepted_waste_types.includes(cat)
        ? prev.accepted_waste_types.filter((c) => c !== cat)
        : [...prev.accepted_waste_types, cat],
    }));
  };

  const handleSaveAdminForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState.location_name.trim() || !formState.campus_area.trim()) {
      onNotify('Location Name and Campus Area are required.', 'warning');
      return;
    }

    const latTrim = formState.latitude.trim();
    const lngTrim = formState.longitude.trim();
    const hasLat = latTrim.length > 0;
    const hasLng = lngTrim.length > 0;
    if (hasLat !== hasLng) {
      onNotify('Enter both latitude and longitude, or leave both blank.', 'warning');
      return;
    }

    const parsedLat = hasLat ? Number(latTrim) : null;
    const parsedLng = hasLng ? Number(lngTrim) : null;
    if (
      (parsedLat !== null && (!Number.isFinite(parsedLat) || parsedLat < -90 || parsedLat > 90)) ||
      (parsedLng !== null && (!Number.isFinite(parsedLng) || parsedLng < -180 || parsedLng > 180))
    ) {
      onNotify('Enter valid numeric coordinates (Lat -90..90, Lng -180..180).', 'warning');
      return;
    }

    if (parsedLat !== null && parsedLng !== null && !isInsideGlaCampus(parsedLat, parsedLng)) {
      onNotify(
        'Coordinates must be inside the GLA University Mathura campus boundary.',
        'warning'
      );
      return;
    }

    const verification_status: BinVerificationStatus = formState.verified
      ? 'Verified by Admin'
      : 'Unverified – Pending Admin Confirmation';

    setSaving(true);
    try {
      const payload = {
        location_name: formState.location_name.trim(),
        campus_area: formState.campus_area.trim(),
        bin_category: formState.bin_category,
        bin_type: formState.bin_type.trim() || `${formState.bin_category} Bin`,
        accepted_waste_types: formState.accepted_waste_types,
        accepted_materials: formState.accepted_materials.trim(),
        disposal_instructions: formState.disposal_instructions.trim(),
        latitude: parsedLat,
        longitude: parsedLng,
        verification_status,
        is_test_data: !formState.verified,
      };

      const isEdit = adminFormMode === 'edit' && editingBinId;
      const res = await fetch(
        isEdit ? `/api/bins/${encodeURIComponent(editingBinId)}` : '/api/bins',
        {
          method: isEdit ? 'PUT' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }
      );

      if (!res.ok) {
        const err = await res.json();
        onNotify(err.error || 'Could not save campus bin location.', 'warning');
        return;
      }

      const saved: CampusBin = await res.json();
      setSelectedBinId(saved.id);
      setAdminFormMode('none');
      setEditingBinId(null);
      setPickCoordsOnMap(false);
      onNotify(
        isEdit
          ? `Updated "${saved.location_name}" (${saved.verification_status})`
          : `Added new campus collection point "${saved.location_name}"`,
        'success'
      );
      if (saved.latitude !== null && saved.longitude !== null) {
        mapRef.current?.setView([saved.latitude, saved.longitude], 18, { animate: true });
      }
      onBinUpdated();
    } catch {
      onNotify('Network error while saving bin location.', 'warning');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleVerifyBin = async (bin: CampusBin) => {
    const nextStatus: BinVerificationStatus = isAdminVerifiedBin(bin)
      ? 'Test Data – Unverified'
      : 'Verified by Admin';

    try {
      const res = await fetch(`/api/bins/${encodeURIComponent(bin.id)}/verify`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ verification_status: nextStatus }),
      });

      if (!res.ok) {
        onNotify('Could not update verification status.', 'warning');
        return;
      }

      const updated: CampusBin = await res.json();
      onNotify(
        `${updated.location_name}: ${updated.verification_status}`,
        isAdminVerifiedBin(updated) ? 'success' : 'info'
      );
      onBinUpdated();
    } catch {
      onNotify('Network error while updating verification status.', 'warning');
    }
  };

  const handleSelectBinCard = (bin: CampusBin) => {
    setSelectedBinId(bin.id);
    if (bin.latitude !== null && bin.longitude !== null && mapRef.current) {
      const lat = typeof bin.latitude === 'number' ? bin.latitude : parseFloat(String(bin.latitude));
      const lng = typeof bin.longitude === 'number' ? bin.longitude : parseFloat(String(bin.longitude));
      if (!Number.isNaN(lat) && !Number.isNaN(lng) && isInsideGlaCampus(lat, lng)) {
        mapRef.current.setView([lat, lng], Math.max(mapRef.current.getZoom(), 17), {
          animate: true,
        });
        markerByIdRef.current.get(bin.id)?.openPopup();
      }
    }
  };

  return (
    <div className="space-y-6 view-transition">
      {/* Header + Search & Category Filter Controls */}
      <section className="tech-card rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-[#00D9FF]">
              <MapPin className="w-4 h-4" aria-hidden="true" />
              GLA University, Mathura · Campus-Only Bounded Map (No Live GPS Required)
            </div>
            <h1 className="mt-1 text-2xl font-bold text-[#E6EDF3]">
              Campus Bin Map (GLA Campus Only)
            </h1>
            <p className="mt-1 text-sm text-[#9BA7B4]">
              Locked strictly to the GLA University campus perimeter (27.6015–27.6105, 77.5895–77.6005) using keyless dark OpenStreetMap tiles. Seeded pins display as <span className="text-amber-300 font-semibold">Test Data – Unverified</span> until confirmed by an Admin.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setShowFacilitiesLayer((v) => !v)}
              className={`inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 ${
                showFacilitiesLayer
                  ? 'border-[#00D9FF]/55 bg-[#00D9FF]/15 text-[#00D9FF]'
                  : 'border-white/15 bg-[#080B10] text-[#9BA7B4] hover:text-[#E6EDF3]'
              }`}
            >
              <Building2 className="w-4 h-4" aria-hidden="true" />
              {showFacilitiesLayer ? 'Campus Facilities On' : 'Show Facilities'}
            </button>

            <button
              type="button"
              onClick={() => {
                const next = !adminMode;
                setAdminMode(next);
                if (!next) {
                  setAdminFormMode('none');
                  setPickCoordsOnMap(false);
                }
              }}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold border transition-colors whitespace-nowrap shrink-0 ${
                adminMode
                  ? 'bg-[#39FF88] text-[#080B10] border-[#39FF88]'
                  : 'bg-[#080B10] text-[#E6EDF3] border-[#39FF88]/40 hover:border-[#39FF88]'
              }`}
            >
              <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
              Admin Mode (Add / Edit)
            </button>

            <button
              type="button"
              onClick={() => {
                const map = mapRef.current;
                const layer = pinsLayerRef.current;
                if (!map) return;
                if (layer && validPinnedFilteredBins.length > 0 && layer.getLayers().length > 0) {
                  const bounds = layer.getBounds();
                  if (bounds.isValid()) {
                    map.fitBounds(bounds, { padding: [44, 44], maxZoom: 18, animate: true });
                    return;
                  }
                }
                map.setView([GLA_CENTER.latitude, GLA_CENTER.longitude], 17, { animate: true });
              }}
              className="px-3.5 py-2.5 rounded-xl border border-[#00D9FF]/35 bg-[#080B10] text-xs font-semibold text-[#00D9FF] hover:border-[#00D9FF] transition-colors whitespace-nowrap shrink-0"
            >
              Fit Campus Pins
            </button>
          </div>
        </div>

        {/* Search Bar + 6 Color-Coded Category Filter Pills */}
        <div className="space-y-3 pt-1">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
            <div className="md:col-span-6 relative">
              <Search
                className="w-4 h-4 text-[#9BA7B4] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by campus building, hostel, canteen, or accepted material..."
                aria-label="Search campus bin locations"
                className="w-full pl-10 pr-9 py-2.5 rounded-xl border border-white/15 bg-[#080B10] text-xs text-[#E6EDF3] placeholder-[#9BA7B4]/60 focus:outline-none focus:border-[#39FF88]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear bin search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9BA7B4] hover:text-[#E6EDF3]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="md:col-span-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#080B10]/85 px-4 py-2.5 text-xs font-mono-tabular">
              <span className="text-[#E6EDF3]">
                Showing {filteredBins.length} of {bins.length} zones
              </span>
              <span className="text-[#00D9FF]">
                {pinnedTotalCount} Map-Pinned
              </span>
              <span className="text-[#39FF88]">
                {verifiedCount} Verified
              </span>
              {testBinsCount > 0 && (
                <span className="text-amber-300">
                  {testBinsCount} Test Pins
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Filter bins by category">
            <button
              type="button"
              role="tab"
              aria-selected={selectedCategory === 'All'}
              onClick={() => setSelectedCategory('All')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-colors whitespace-nowrap shrink-0 ${
                selectedCategory === 'All'
                  ? 'bg-[#E6EDF3] text-[#080B10] border-[#E6EDF3]'
                  : 'bg-[#080B10] text-[#9BA7B4] border-white/15 hover:text-[#E6EDF3]'
              }`}
            >
              All ({bins.length})
            </button>

            {BIN_CATEGORIES_6.map((cat) => {
              const style = getBinPinColor(cat);
              const active = selectedCategory === cat;
              const count = bins.filter((b) => matchesBinCategoryFilter(b, cat)).length;
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedCategory(cat)}
                  className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? style.badgeClass
                      : 'bg-[#080B10] text-[#9BA7B4] border-white/15 hover:text-[#E6EDF3]'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: style.fill }}
                    aria-hidden="true"
                  />
                  {cat} ({count})
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Main Split: Interactive Map + Legend on Left, Bin Directory & Admin Controls on Right */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Leaflet Dark Map + 6-Color Legend + Selected Location Detail */}
        <section className="xl:col-span-7 space-y-5">
          <div className="tech-card rounded-2xl overflow-hidden flex flex-col">
            {pickCoordsOnMap && (
              <div className="px-4 py-2.5 border-b border-[#39FF88]/40 bg-[#39FF88]/10 text-xs font-semibold text-[#39FF88] flex items-center justify-between gap-2">
                <span>Click anywhere on the campus map to capture real coordinates into the Admin form.</span>
                <button
                  type="button"
                  onClick={() => setPickCoordsOnMap(false)}
                  className="text-[#E6EDF3] hover:underline shrink-0"
                >
                  Cancel
                </button>
              </div>
            )}

            <div
              ref={mapContainerRef}
              className={`ecoguide-leaflet-container w-full h-[440px] lg:h-[520px] ${
                pickCoordsOnMap ? 'cursor-crosshair' : ''
              }`}
            />

            {/* Exact 6-Color Map Legend */}
            <div className="px-4 py-3 border-t border-white/10 bg-[#171D26]/95 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[#E6EDF3]">Map Pin Legend</span>
                <span className="font-mono-tabular text-[#9BA7B4]">
                  {validPinnedFilteredBins.length} clickable pin(s) shown on map
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
                {BIN_CATEGORIES_6.map((cat) => {
                  const style = getBinPinColor(cat);
                  return (
                    <span
                      key={cat}
                      className={`inline-flex items-center gap-1.5 font-medium ${style.textClass}`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full border border-white/80"
                        style={{ backgroundColor: style.fill }}
                        aria-hidden="true"
                      />
                      {cat} ({style.colorName})
                    </span>
                  );
                })}
                <span className="inline-flex items-center gap-1.5 text-amber-300 font-medium">
                  <span className="w-2.5 h-2.5 rounded-full border-2 border-dashed border-amber-200 bg-transparent" aria-hidden="true" />
                  Dashed Ring = Test Data – Unverified
                </span>
              </div>
            </div>
          </div>

          {/* Transparent Notice for Demo Test Pins vs Admin-Verified Pins */}
          {testBinsCount > 0 && (
            <div className="rounded-2xl border border-amber-400/35 bg-amber-950/25 p-4 flex items-start gap-3 text-xs text-amber-100">
              <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                <p className="font-bold text-amber-200">
                  Demo Test Pins Active ({testBinsCount} Unverified Campus Locations)
                </p>
                <p className="text-[#9BA7B4] leading-relaxed">
                  Click any marker on the map to inspect its bin type, accepted materials, and disposal instructions. Unverified pins show an explicit{' '}
                  <span className="text-amber-300 font-semibold">Test Data – Unverified</span> badge until confirmed via <span className="text-[#39FF88] font-semibold">Admin Mode</span>.
                </p>
              </div>
            </div>
          )}

          {/* Selected Bin Location Detail Card */}
          {selectedBin && (
            <div className="tech-card rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-white/10">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span
                      className={`px-2.5 py-0.5 rounded-md border font-semibold ${
                        getBinPinColor(selectedBin.bin_category).badgeClass
                      }`}
                    >
                      {selectedBin.bin_category}
                    </span>
                    {isAdminVerifiedBin(selectedBin) ? (
                      <span className="inline-flex items-center gap-1 text-[#39FF88] font-semibold">
                        <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                        {selectedBin.verification_status}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-amber-300 font-semibold">
                        <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                        {selectedBin.verification_status}
                      </span>
                    )}
                  </div>
                  <h2 className="text-lg font-bold text-[#E6EDF3]">{selectedBin.location_name}</h2>
                  <p className="text-xs text-[#9BA7B4]">{selectedBin.campus_area}</p>
                </div>

                {adminMode && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditForm(selectedBin)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#00D9FF]/40 bg-[#080B10] text-xs font-semibold text-[#00D9FF] hover:border-[#00D9FF]"
                    >
                      <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                      Edit Pin
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleVerifyBin(selectedBin)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                        isAdminVerifiedBin(selectedBin)
                          ? 'border border-amber-400/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                          : 'bg-[#39FF88] text-[#080B10] hover:bg-[#6dffaa]'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      {isAdminVerifiedBin(selectedBin) ? 'Mark Unverified' : 'Verify Location'}
                    </button>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl border border-white/10 bg-[#080B10]/80 p-3.5 space-y-1">
                  <p className="font-semibold text-[#00D9FF]">Bin Type &amp; Accepted Materials</p>
                  <p className="text-[#E6EDF3] font-semibold">{selectedBin.bin_type}</p>
                  <p className="text-[#9BA7B4] leading-relaxed">
                    {selectedBin.accepted_materials || selectedBin.accepted_waste_types.join(', ')}
                  </p>
                </div>

                <div className="rounded-xl border border-white/10 bg-[#080B10]/80 p-3.5 space-y-1">
                  <p className="font-semibold text-[#39FF88]">Coordinates &amp; Source</p>
                  <p className="font-mono-tabular text-[#E6EDF3]">
                    {selectedBin.latitude !== null && selectedBin.longitude !== null
                      ? `${selectedBin.latitude.toFixed(6)}, ${selectedBin.longitude.toFixed(6)}`
                      : 'Coordinates: NULL (Not pinned yet)'}
                  </p>
                  <p className="text-[#9BA7B4]">{selectedBin.source}</p>
                </div>

                <div className="sm:col-span-2 rounded-xl border border-white/10 bg-[#080B10]/80 p-3.5 space-y-1">
                  <p className="font-semibold text-[#E6EDF3]">Campus Disposal Instructions</p>
                  <p className="text-[#9BA7B4] leading-relaxed">{selectedBin.disposal_instructions}</p>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Right: Admin Add/Edit Form + Campus Waste Collection Points List */}
        <aside className="xl:col-span-5 space-y-5">
          {adminMode && (
            <div className="tech-card rounded-2xl p-5 space-y-4 border-[#39FF88]/30">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-[#39FF88]">
                    Admin Panel · Manage Campus Bins
                  </h2>
                  <p className="text-xs text-[#9BA7B4]">
                    Add collection points, pin map coordinates, or confirm verification status.
                  </p>
                </div>
                {adminFormMode === 'none' && (
                  <button
                    type="button"
                    onClick={openAddForm}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#39FF88] text-[#080B10] text-xs font-bold hover:bg-[#6dffaa] transition-colors whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    Add New Bin
                  </button>
                )}
              </div>

              {adminFormMode !== 'none' && (
                <form onSubmit={handleSaveAdminForm} className="space-y-3 pt-2 border-t border-white/10">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#00D9FF]">
                      {adminFormMode === 'edit' ? 'Edit Campus Location' : 'Add New Campus Location'}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setAdminFormMode('none');
                        setPickCoordsOnMap(false);
                      }}
                      className="text-xs text-[#9BA7B4] hover:text-[#E6EDF3]"
                    >
                      Cancel
                    </button>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-[#9BA7B4]">
                      Location Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={formState.location_name}
                      onChange={(e) =>
                        setFormState((p) => ({ ...p, location_name: e.target.value }))
                      }
                      placeholder="e.g., KC Block Courtyard"
                      className="w-full px-3 py-2 rounded-xl border border-white/15 bg-[#080B10] text-xs text-[#E6EDF3] focus:outline-none focus:border-[#39FF88]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-[#9BA7B4]">
                      Campus Area / Landmark *
                    </label>
                    <input
                      type="text"
                      required
                      value={formState.campus_area}
                      onChange={(e) =>
                        setFormState((p) => ({ ...p, campus_area: e.target.value }))
                      }
                      placeholder="e.g., Near AB3 Ground Floor Entrance"
                      className="w-full px-3 py-2 rounded-xl border border-white/15 bg-[#080B10] text-xs text-[#E6EDF3] focus:outline-none focus:border-[#39FF88]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-[#9BA7B4]">
                      Primary Bin Category (Map Pin Color)
                    </label>
                    <select
                      value={formState.bin_category}
                      onChange={(e) =>
                        setFormState((p) => ({
                          ...p,
                          bin_category: e.target.value as BinCategory6,
                        }))
                      }
                      className="w-full px-3 py-2 rounded-xl border border-white/15 bg-[#080B10] text-xs text-[#E6EDF3]"
                    >
                      {BIN_CATEGORIES_6.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat} ({getBinPinColor(cat).colorName})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-[#9BA7B4]">
                      Bin Type
                    </label>
                    <input
                      type="text"
                      value={formState.bin_type}
                      onChange={(e) =>
                        setFormState((p) => ({ ...p, bin_type: e.target.value }))
                      }
                      placeholder="e.g., Green Compostable Wet Bin"
                      className="w-full px-3 py-2 rounded-xl border border-white/15 bg-[#080B10] text-xs text-[#E6EDF3] focus:outline-none focus:border-[#39FF88]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[11px] font-semibold text-[#9BA7B4]">
                      Accepted Waste Types
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {THIRTEEN_CATEGORIES.map((cat) => {
                        const selected = formState.accepted_waste_types.includes(cat);
                        return (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => toggleWasteTypeInForm(cat)}
                            className={`px-2 py-1 rounded-md text-[11px] font-medium border transition-colors ${
                              selected
                                ? 'border-[#00D9FF] bg-[#00D9FF]/20 text-[#00D9FF]'
                                : 'border-white/10 bg-[#080B10] text-[#9BA7B4]'
                            }`}
                          >
                            {cat}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-[#9BA7B4]">
                      Accepted Waste Materials (Popup Summary)
                    </label>
                    <input
                      type="text"
                      value={formState.accepted_materials}
                      onChange={(e) =>
                        setFormState((p) => ({ ...p, accepted_materials: e.target.value }))
                      }
                      placeholder="e.g., Crushed PET bottles, food peels, dry paper"
                      className="w-full px-3 py-2 rounded-xl border border-white/15 bg-[#080B10] text-xs text-[#E6EDF3] focus:outline-none focus:border-[#39FF88]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-[#9BA7B4]">
                      Disposal Instructions
                    </label>
                    <textarea
                      rows={2}
                      value={formState.disposal_instructions}
                      onChange={(e) =>
                        setFormState((p) => ({ ...p, disposal_instructions: e.target.value }))
                      }
                      placeholder="Short verified sorting guidance for this campus bin..."
                      className="w-full px-3 py-2 rounded-xl border border-white/15 bg-[#080B10] text-xs text-[#E6EDF3] focus:outline-none focus:border-[#39FF88]"
                    />
                  </div>

                  <div className="space-y-2 rounded-xl border border-white/10 bg-[#080B10]/70 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-[#E6EDF3]">
                        Optional Map Pin Coordinates
                      </span>
                      <button
                        type="button"
                        onClick={() => setPickCoordsOnMap((v) => !v)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                          pickCoordsOnMap
                            ? 'bg-[#39FF88] text-[#080B10] border-[#39FF88]'
                            : 'border-[#00D9FF]/40 text-[#00D9FF] hover:border-[#00D9FF]'
                        }`}
                      >
                        {pickCoordsOnMap ? 'Click Map Now...' : 'Click Map to Fill'}
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={formState.latitude}
                        onChange={(e) =>
                          setFormState((p) => ({ ...p, latitude: e.target.value }))
                        }
                        placeholder="Latitude (optional)"
                        className="px-2.5 py-1.5 rounded-lg border border-white/15 bg-[#080B10] text-xs font-mono-tabular text-[#E6EDF3]"
                      />
                      <input
                        type="text"
                        value={formState.longitude}
                        onChange={(e) =>
                          setFormState((p) => ({ ...p, longitude: e.target.value }))
                        }
                        placeholder="Longitude (optional)"
                        className="px-2.5 py-1.5 rounded-lg border border-white/15 bg-[#080B10] text-xs font-mono-tabular text-[#E6EDF3]"
                      />
                    </div>
                  </div>

                  <label className="flex items-center gap-2 text-xs text-[#E6EDF3] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formState.verified}
                      onChange={(e) =>
                        setFormState((p) => ({ ...p, verified: e.target.checked }))
                      }
                      className="rounded border-white/20 bg-[#080B10]"
                    />
                    Confirm as <span className="text-[#39FF88] font-semibold">Verified by Admin</span>
                  </label>

                  <button
                    type="submit"
                    disabled={saving}
                    className="w-full py-2.5 rounded-xl bg-[#39FF88] text-[#080B10] text-xs font-bold hover:bg-[#6dffaa] disabled:opacity-50 transition-colors"
                  >
                    {saving
                      ? 'Saving to SQLite...'
                      : adminFormMode === 'edit'
                      ? 'Save Location Changes'
                      : 'Create Campus Collection Point'}
                  </button>
                </form>
              )}
            </div>
          )}

          {/* Campus Waste Collection Points Directory */}
          <div className="tech-card rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-[#E6EDF3] flex items-center gap-2">
                <Trash2 className="w-4 h-4 text-[#00D9FF]" aria-hidden="true" />
                Campus Collection Points ({filteredBins.length})
              </h2>
              <span className="text-[11px] font-mono-tabular text-[#9BA7B4]">
                Click card to inspect
              </span>
            </div>

            {filteredBins.length === 0 ? (
              <div className="rounded-xl border border-white/10 bg-[#080B10]/70 p-6 text-center space-y-2">
                <p className="text-xs font-semibold text-[#E6EDF3]">
                  No campus bins match your filter.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedCategory('All');
                  }}
                  className="text-xs font-semibold text-[#00D9FF] hover:underline"
                >
                  Reset Search &amp; Filters
                </button>
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
                {filteredBins.map((bin) => {
                  const pinStyle = getBinPinColor(bin.bin_category);
                  const isSelected = selectedBin?.id === bin.id;
                  const verified = isAdminVerifiedBin(bin);

                  return (
                    <div
                      key={bin.id}
                      className={`rounded-xl border p-3.5 transition-colors ${
                        isSelected
                          ? 'border-[#39FF88]/60 bg-[#080B10]'
                          : 'border-white/10 bg-[#080B10]/75 hover:border-white/25'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleSelectBinCard(bin)}
                        className="w-full text-left space-y-1.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: pinStyle.fill }}
                              aria-hidden="true"
                            />
                            <span className="text-xs font-bold text-[#E6EDF3] truncate">
                              {bin.location_name}
                            </span>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded-md border text-[10px] font-semibold shrink-0 ${pinStyle.badgeClass}`}
                          >
                            {bin.bin_category}
                          </span>
                        </div>

                        <p className="text-[11px] text-[#9BA7B4] truncate">
                          {bin.bin_type} · {bin.campus_area}
                        </p>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
                          <span className={verified ? 'text-[#39FF88] font-medium' : 'text-amber-300 font-medium'}>
                            {bin.verification_status}
                          </span>
                          <span className="font-mono-tabular text-[#00D9FF]">
                            {bin.latitude !== null && bin.longitude !== null
                              ? `${bin.latitude.toFixed(4)}, ${bin.longitude.toFixed(4)}`
                              : 'Coords: NULL'}
                          </span>
                        </div>
                      </button>

                      {adminMode && (
                        <div className="mt-2.5 pt-2.5 border-t border-white/10 flex flex-wrap items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => openEditForm(bin)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#00D9FF]/35 text-[11px] font-semibold text-[#00D9FF] hover:border-[#00D9FF]"
                          >
                            <Edit3 className="w-3 h-3" aria-hidden="true" />
                            Edit / Pin
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleVerifyBin(bin)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                              verified
                                ? 'border border-amber-400/35 text-amber-200 hover:bg-amber-500/15'
                                : 'bg-[#39FF88] text-[#080B10] hover:bg-[#6dffaa]'
                            }`}
                          >
                            <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                            {verified ? 'Unverify' : 'Confirm'}
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* GLA University Campus Facilities Directory */}
          <div className="tech-card rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[#E6EDF3] flex items-center gap-2">
                <Building2 className="w-4 h-4 text-[#00D9FF]" aria-hidden="true" />
                GLA Campus Facilities Reference ({GLA_CAMPUS_FACILITIES.length})
              </h2>
              <span className="text-[11px] text-[#9BA7B4]">Campus-only bounds</span>
            </div>
            <div className="grid grid-cols-1 gap-2 max-h-[240px] overflow-y-auto pr-1">
              {GLA_CAMPUS_FACILITIES.map((fac) => (
                <div
                  key={fac.id}
                  className="rounded-xl border border-white/10 bg-[#080B10]/70 px-3.5 py-2.5 text-xs space-y-0.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#E6EDF3]">{fac.name}</span>
                    <span className="text-[10px] font-medium text-[#00D9FF] shrink-0">
                      {fac.zoneType}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#9BA7B4] leading-snug">{fac.details}</p>
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
