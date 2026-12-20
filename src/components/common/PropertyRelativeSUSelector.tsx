import React, { useState, useEffect, useMemo } from 'react';
import { IconEdit as Edit3, IconUsers as Users } from '@tabler/icons-react';
import { useApp } from '../../context/AppContext';
import { suPropertyService } from '../../services/suPropertyService';
import { ServiceUserMaster, PropertyMaster, PropertyRoom, Placement } from '../../types/masterData';

interface PropertyRelativeSUSelectorProps {
  siteOrPropertyName?: string;
  roomNumber?: string;
  value: string;
  onChange: (
    value: string,
    extra?: {
      su?: ServiceUserMaster;
      placement?: Placement;
      property?: PropertyMaster;
      room?: PropertyRoom;
      portRef?: string;
      dob?: string;
      nationality?: string;
      language?: string;
      roomNumber?: string;
      address?: string;
    }
  ) => void;
  isMulti?: boolean;
  required?: boolean;
  disabled?: boolean;
  placeholder?: string;
  hasError?: boolean;
}

export const PropertyRelativeSUSelector: React.FC<PropertyRelativeSUSelectorProps> = ({
  siteOrPropertyName = '',
  roomNumber = '',
  value,
  onChange,
  isMulti = false,
  required = false,
  disabled = false,
  placeholder = 'Select Service User...',
  hasError = false
}) => {
  const app = useApp();
  const { sites, canAccessAllSites, allowedSites } = app;
  // Archived or departed records never offer a person: they live in the archives only.
  const vulnerableSUs = useMemo(() => (app.vulnerableSUs || []).filter(r => r.status !== 'Archived'), [app.vulnerableSUs]);
  const challengingSUs = useMemo(() => (app.challengingSUs || []).filter(r => r.status !== 'Archived'), [app.challengingSUs]);
  const spcdRecords = useMemo(() => (app.spcdRecords || []).filter(r => !r.isArchived), [app.spcdRecords]);
  const dailyRegisterRecords = useMemo(() => (app.dailyRegisterRecords || []).filter(r => r.occupied !== 'No'), [app.dailyRegisterRecords]);
  const newArrivalsRecords = useMemo(() => (app.newArrivalsRecords || []).filter(r => !/^(archived|departed)$/i.test(String(r.status || ''))), [app.newArrivalsRecords]);

  const [serviceUsers, setServiceUsers] = useState<ServiceUserMaster[]>([]);
  const [properties, setProperties] = useState<PropertyMaster[]>([]);
  const [rooms, setRooms] = useState<PropertyRoom[]>([]);
  const [placements, setPlacements] = useState<Placement[]>([]);
  const [loading, setLoading] = useState(false);
  const [isCustomMode, setIsCustomMode] = useState(false);
  const [customInput, setCustomInput] = useState(value || '');

  // Keep customInput synced with value when switching
  useEffect(() => {
    setCustomInput(value || '');
  }, [value]);

  // Fetch all master data from service
  useEffect(() => {
    let isMounted = true;
    const loadData = async () => {
      setLoading(true);
      try {
        const [suRes, propRes, plcRes] = await Promise.all([
          suPropertyService.getServiceUsers(),
          suPropertyService.getProperties(),
          suPropertyService.getPlacements({ status: 'Active' })
        ]);
        if (!isMounted) return;

        const loadedSUs = suRes.success && suRes.data ? suRes.data : [];
        const loadedProps = propRes.success && propRes.data ? propRes.data : [];
        const loadedPlcs = plcRes.success && plcRes.data ? plcRes.data : [];

        setServiceUsers(loadedSUs);
        setProperties(loadedProps);
        setPlacements(loadedPlcs);

        if (loadedProps.length > 0) {
          const roomPromises = loadedProps.map(p => suPropertyService.getRooms(p.id));
          const roomResults = await Promise.all(roomPromises);
          if (isMounted) {
            setRooms(roomResults.flatMap(r => (r.success && r.data ? r.data : [])));
          }
        }
      } catch (err) {
        console.error('Failed to load SU master data for selector:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadData();

    const handleUpdate = () => loadData();
    window.addEventListener('sdtracker:masterDataUpdated', handleUpdate);
    return () => {
      isMounted = false;
      window.removeEventListener('sdtracker:masterDataUpdated', handleUpdate);
    };
  }, []);

  // Consolidate master service users with all tracker records so no resident is missing
  const allKnownServiceUsers = useMemo<ServiceUserMaster[]>(() => {
    const map = new Map<string, ServiceUserMaster>();

    // 1. Master service users
    serviceUsers.forEach(su => {
      const normName = `${su.firstName || ''} ${su.lastName || ''}`.trim().toLowerCase();
      if (normName) {
        map.set(normName, su);
      }
    });

    // 2. Synthesize from other app collections if not already present
    const addSyntheticSU = (name: string, portRef?: string, room?: string, site?: string, dob?: string, nationality?: string, language?: string) => {
      if (!name || typeof name !== 'string') return;
      const cleanName = name.trim();
      const normName = cleanName.toLowerCase();
      if (!normName || map.has(normName)) return;

      const parts = cleanName.split(' ');
      const firstName = parts[0] || '';
      const lastName = parts.slice(1).join(' ') || '';

      map.set(normName, {
        id: `synth-${encodeURIComponent(normName)}`,
        // A person seen only in a tracker record has no Service User record, so no invented reference is given.
        suReference: portRef || '',
        externalReference: portRef || '',
        firstName,
        lastName,
        status: 'Active',
        siteId: site || '',
        gender: 'Not Specified',
        preferredLanguage: language || 'English',
        dateOfBirth: dob || undefined,
        nationality: nationality || undefined,
        interpreterRequired: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });
    };

    vulnerableSUs?.forEach(r => addSyntheticSU(r.suName, r.portOrNassRef, r.roomOrFlatNo, r.site, (r as any).dob));
    challengingSUs?.forEach(r => addSyntheticSU(r.name, r.portRef, undefined, r.site));
    spcdRecords?.forEach(r => addSyntheticSU(r.suName, r.suPortReference, r.roomNumber, r.site || r.siteName));
    dailyRegisterRecords?.forEach(r => addSyntheticSU(r.name, r.portRef, r.roomNo, r.hotel, r.dob, r.nationality, r.language));
    newArrivalsRecords?.forEach(r => addSyntheticSU(r.name, r.portReference, r.room, r.hotel, r.dob, r.country, r.language));

    return Array.from(map.values()).sort((a, b) =>
      `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`)
    );
  }, [serviceUsers, vulnerableSUs, challengingSUs, spcdRecords, dailyRegisterRecords, newArrivalsRecords]);

  // Comprehensive map of extra metadata (room, portRef, hotel, dob, nationality, language) across all sources
  const suExtraMap = useMemo(() => {
    const map = new Map<string, {
      roomNumber: string;
      portRef: string;
      hotel: string;
      dob?: string;
      nationality?: string;
      language?: string;
    }>();

    // 1. Placements (master data)
    placements.filter(p => p.status === 'Active').forEach(plc => {
      const rm = rooms.find(r => r.id === plc.roomId);
      const prop = properties.find(pr => pr.id === plc.propertyId);
      const su = serviceUsers.find(u => u.id === plc.suId);
      if (su) {
        const normName = `${su.firstName || ''} ${su.lastName || ''}`.trim().toLowerCase();
        const info = {
          roomNumber: rm?.roomNumber || '',
          portRef: su.externalReference || su.suReference || '',
          hotel: prop?.propertyName || '',
          dob: su.dateOfBirth,
          nationality: su.nationality,
          language: su.preferredLanguage
        };
        map.set(su.id, info);
        if (normName) map.set(normName, info);
      }
    });

    // 2. dailyRegisterRecords
    (dailyRegisterRecords || []).forEach(dr => {
      if (dr.name) {
        const normName = dr.name.trim().toLowerCase();
        const existing = map.get(normName) || map.get(`synth-${encodeURIComponent(normName)}`);
        const info = {
          roomNumber: dr.roomNo || existing?.roomNumber || '',
          portRef: dr.portRef || existing?.portRef || '',
          hotel: dr.hotel || existing?.hotel || '',
          dob: dr.dob || existing?.dob,
          nationality: dr.nationality || existing?.nationality,
          language: dr.language || existing?.language
        };
        map.set(`synth-${encodeURIComponent(normName)}`, info);
        map.set(normName, info);
      }
    });

    // 3. newArrivalsRecords
    (newArrivalsRecords || []).forEach(na => {
      if (na.name) {
        const normName = na.name.trim().toLowerCase();
        const existing = map.get(normName) || map.get(`synth-${encodeURIComponent(normName)}`);
        const info = {
          roomNumber: na.room || existing?.roomNumber || '',
          portRef: na.portReference || existing?.portRef || '',
          hotel: na.hotel || existing?.hotel || '',
          dob: na.dob || existing?.dob,
          nationality: na.country || existing?.nationality,
          language: na.language || existing?.language
        };
        map.set(`synth-${encodeURIComponent(normName)}`, info);
        map.set(normName, info);
      }
    });

    // 4. spcdRecords
    (spcdRecords || []).forEach(sp => {
      if (sp.suName) {
        const normName = sp.suName.trim().toLowerCase();
        const existing = map.get(normName) || map.get(`synth-${encodeURIComponent(normName)}`);
        const info = {
          roomNumber: sp.roomNumber || existing?.roomNumber || '',
          portRef: sp.suPortReference || existing?.portRef || '',
          hotel: sp.site || sp.siteName || existing?.hotel || '',
          dob: existing?.dob,
          nationality: existing?.nationality,
          language: existing?.language
        };
        map.set(`synth-${encodeURIComponent(normName)}`, info);
        map.set(normName, info);
      }
    });

    // 5. vulnerableSUs
    (vulnerableSUs || []).forEach(v => {
      if (v.suName) {
        const normName = v.suName.trim().toLowerCase();
        const existing = map.get(normName) || map.get(`synth-${encodeURIComponent(normName)}`);
        const info = {
          roomNumber: v.roomOrFlatNo || existing?.roomNumber || '',
          portRef: v.portOrNassRef || existing?.portRef || '',
          hotel: v.site || existing?.hotel || '',
          dob: (v as any).dob || existing?.dob,
          nationality: existing?.nationality,
          language: existing?.language
        };
        map.set(`synth-${encodeURIComponent(normName)}`, info);
        map.set(normName, info);
      }
    });

    return map;
  }, [placements, rooms, properties, serviceUsers, dailyRegisterRecords, newArrivalsRecords, spcdRecords, vulnerableSUs]);

  // The sites this list is limited to: the chosen site, otherwise every site the user is allowed to use.
  // Only an all-sites account with no site chosen sees everyone.
  const targetSites = useMemo<string[] | null>(() => {
    const chosen = (siteOrPropertyName || '').trim();
    if (chosen && chosen.toLowerCase() !== 'all' && chosen.toLowerCase() !== 'all sites') return [chosen];
    if (canAccessAllSites()) return null;
    return (allowedSites || []).filter(Boolean);
  }, [siteOrPropertyName, canAccessAllSites, allowedSites]);

  // Resolve matching property (kept for the address shown on the record)
  const resolvedProperty = useMemo(() => {
    if (!targetSites || targetSites.length !== 1) return null;
    const cleanTarget = targetSites[0].trim().toLowerCase();
    return properties.find(
      p =>
        p.id.toLowerCase() === cleanTarget ||
        p.propertyName.toLowerCase() === cleanTarget ||
        (p.siteId && p.siteId.toLowerCase() === cleanTarget) ||
        cleanTarget.includes(p.propertyName.toLowerCase()) ||
        p.propertyName.toLowerCase().includes(cleanTarget) ||
        (p.addressLine1 && (cleanTarget.includes(p.addressLine1.toLowerCase()) || p.addressLine1.toLowerCase().includes(cleanTarget))) ||
        (p.postcode && cleanTarget.includes(p.postcode.toLowerCase()))
    ) || null;
  }, [targetSites, properties]);

  // Residents of the target sites only (profile site, or an active placement at a property of that site)
  const { relativeSUs, otherSUs } = useMemo(() => {
    if (!targetSites) return { relativeSUs: allKnownServiceUsers, otherSUs: [] as ServiceUserMaster[] };

    const keys = new Set<string>();
    targetSites.forEach(t => {
      const lt = t.trim().toLowerCase();
      keys.add(lt);
      (sites || []).forEach(s => {
        if (String(s.name).toLowerCase() === lt || String(s.id).toLowerCase() === lt) { keys.add(String(s.name).toLowerCase()); keys.add(String(s.id).toLowerCase()); }
      });
    });
    const propIds = new Set<string>();
    properties.forEach(p => {
      const name = p.propertyName.toLowerCase();
      if ((p.siteId && keys.has(String(p.siteId).toLowerCase())) || keys.has(name) || keys.has(p.id.toLowerCase())) propIds.add(p.id);
    });
    const placedIds = new Set(
      placements
        .filter(p => p.status === 'Active' && (propIds.has(p.propertyId) || (p.siteId && keys.has(String(p.siteId).toLowerCase()))))
        .map(p => p.suId)
    );
    // current site = site of the active placement, otherwise the profile's site
    const activeBySu = new Map(placements.filter(p => p.status === 'Active').map(p => [p.suId, p] as const));
    const rel = allKnownServiceUsers.filter(su => {
      const normName = `${su.firstName || ''} ${su.lastName || ''}`.trim().toLowerCase();
      const extra = suExtraMap.get(su.id) || suExtraMap.get(normName);
      const plc = activeBySu.get(su.id);
      if (plc) return placedIds.has(su.id);
      if (su.siteId && keys.has(String(su.siteId).toLowerCase())) return true;
      if (extra?.hotel) {
        const eh = extra.hotel.toLowerCase();
        if (keys.has(eh)) return true;
        for (const k of keys) {
          if (eh.includes(k) || k.includes(eh)) return true;
        }
      }
      return false;
    });
    return { relativeSUs: rel, otherSUs: [] as ServiceUserMaster[] };
  }, [targetSites, sites, properties, placements, allKnownServiceUsers, suExtraMap]);

  const normTargetRoom = (roomNumber || '').trim().toLowerCase();

  const { roomOccupants, otherPropertySUs } = useMemo(() => {
    if (!normTargetRoom) {
      return { roomOccupants: [] as ServiceUserMaster[], otherPropertySUs: relativeSUs };
    }
    const matching: ServiceUserMaster[] = [];
    const others: ServiceUserMaster[] = [];

    relativeSUs.forEach(su => {
      const normName = `${su.firstName || ''} ${su.lastName || ''}`.trim().toLowerCase();
      const extra = suExtraMap.get(su.id) || suExtraMap.get(normName);
      const suRoom = String(extra?.roomNumber || '').trim().toLowerCase();
      if (suRoom && suRoom === normTargetRoom) {
        matching.push(su);
      } else {
        others.push(su);
      }
    });

    return { roomOccupants: matching, otherPropertySUs: others };
  }, [normTargetRoom, relativeSUs, suExtraMap]);

  // Handle single selection
  const handleSelectOne = (suId: string) => {
    if (!suId) {
      onChange('');
      return;
    }

    const su = allKnownServiceUsers.find(u => u.id === suId);
    if (!su) return;

    const normName = `${su.firstName || ''} ${su.lastName || ''}`.trim().toLowerCase();
    const extra = suExtraMap.get(su.id) || suExtraMap.get(normName);
    const plc = placements.find(p => p.suId === su.id && p.status === 'Active');
    const rm = plc ? rooms.find(r => r.id === plc.roomId) : null;
    const fullName = `${su.firstName} ${su.lastName}`.trim();
    const address = resolvedProperty
      ? [resolvedProperty.addressLine1, resolvedProperty.city, resolvedProperty.postcode].filter(Boolean).join(', ')
      : '';

    onChange(fullName, {
      su,
      placement: plc,
      property: resolvedProperty || undefined,
      room: rm || undefined,
      portRef: extra?.portRef || su.externalReference || su.suReference || '',
      dob: extra?.dob || su.dateOfBirth || '',
      nationality: extra?.nationality || su.nationality || '',
      language: extra?.language || su.preferredLanguage || '',
      roomNumber: extra?.roomNumber || rm?.roomNumber || roomNumber || '',
      address
    });
  };

  // Handle multi selection (for suNames)
  const selectedNames = useMemo(() => {
    if (!value) return [];
    return value.split(',').map(s => s.trim()).filter(Boolean);
  }, [value]);

  const toggleMultiSU = (su: ServiceUserMaster) => {
    const fullName = `${su.firstName} ${su.lastName}`.trim();
    let newNames: string[];
    if (selectedNames.includes(fullName)) {
      newNames = selectedNames.filter(n => n !== fullName);
    } else {
      newNames = [...selectedNames, fullName];
    }
    const normName = `${su.firstName || ''} ${su.lastName || ''}`.trim().toLowerCase();
    const extra = suExtraMap.get(su.id) || suExtraMap.get(normName);
    const plc = placements.find(p => p.suId === su.id && p.status === 'Active');
    const rm = plc ? rooms.find(r => r.id === plc.roomId) : null;
    const address = resolvedProperty
      ? [resolvedProperty.addressLine1, resolvedProperty.city, resolvedProperty.postcode].filter(Boolean).join(', ')
      : '';

    onChange(newNames.join(', '), {
      su,
      placement: plc,
      property: resolvedProperty || undefined,
      room: rm || undefined,
      portRef: extra?.portRef || su.externalReference || su.suReference || '',
      dob: extra?.dob || su.dateOfBirth || '',
      nationality: extra?.nationality || su.nationality || '',
      language: extra?.language || su.preferredLanguage || '',
      roomNumber: extra?.roomNumber || rm?.roomNumber || roomNumber || '',
      address
    });
  };

  // Custom text entry mode
  if (isCustomMode) {
    return (
      <div className="space-y-1">
        <div className="relative flex items-center">
          <input
            type="text"
            value={customInput}
            onChange={e => {
              setCustomInput(e.target.value);
              onChange(e.target.value);
            }}
            placeholder="Type resident / service user name..."
            disabled={disabled}
            className={`w-full p-2 pr-20 border rounded-xs bg-white text-[#323130] focus:ring-1 focus:ring-[#0d9488] focus:border-[#0d9488] text-xs ${
              hasError ? 'border-red-500 bg-red-50/20' : 'border-[#8a8886]'
            }`}
          />
          <div className="absolute right-1 flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                setIsCustomMode(false);
              }}
              className="px-2 py-1 text-[10px] font-semibold bg-teal-50 text-teal-700 hover:bg-teal-100 border border-teal-200 rounded-xs cursor-pointer flex items-center gap-1"
              title="Return to dropdown list"
            >
              <Users className="w-3 h-3" />
              <span>List</span>
            </button>
          </div>
        </div>
        <p className="text-[10px] text-neutral-500">
          Manual resident entry mode. Click <strong>List</strong> to switch back to the dropdown selector.
        </p>
      </div>
    );
  }

  // Multi-select view for suNames
  if (isMulti) {
    const listToShow = relativeSUs;
    return (
      <div className="space-y-2 border border-[#8a8886] rounded-xs p-2.5 bg-white">
        <div className="flex items-center justify-between text-[11px] text-neutral-600 pb-1 border-b border-neutral-100">
          <span className="font-medium">
            {siteOrPropertyName && siteOrPropertyName !== 'All Sites'
              ? `Residents at ${resolvedProperty?.propertyName || siteOrPropertyName}:`
              : 'All Active Service Users:'}
          </span>
          <span className="text-teal-700 font-semibold">{listToShow.length} available</span>
        </div>

        {listToShow.length === 0 ? (
          <div className="py-2 text-center text-neutral-400 text-xs">
            No Service Users found for this site.
          </div>
        ) : (
          <div className="max-h-40 overflow-y-auto space-y-1">
            {listToShow.map(su => {
              const fullName = `${su.firstName} ${su.lastName}`.trim();
              const isChecked = selectedNames.includes(fullName);
              const normName = fullName.toLowerCase();
              const extra = suExtraMap.get(su.id) || suExtraMap.get(normName);
              const plc = placements.find(p => p.suId === su.id && p.status === 'Active');
              const rm = plc ? rooms.find(r => r.id === plc.roomId) : null;
              const displayRoom = extra?.roomNumber || rm?.roomNumber;
              const ref = extra?.portRef || su.externalReference || su.suReference;
              return (
                <label
                  key={su.id}
                  className={`flex items-center justify-between p-1.5 rounded-xs text-xs cursor-pointer transition-colors ${
                    isChecked ? 'bg-teal-50 text-teal-900 font-medium' : 'hover:bg-neutral-50 text-neutral-700'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => toggleMultiSU(su)}
                      className="rounded-xs text-[#0d9488] focus:ring-0"
                    />
                    <span>{fullName}</span>
                    {ref && (
                      <span className="text-[10px] font-mono text-neutral-400">({ref})</span>
                    )}
                  </div>
                  {displayRoom && (
                    <span className="text-[10px] px-1.5 py-0.5 bg-neutral-100 rounded text-neutral-600 font-mono">
                      Room {displayRoom}
                    </span>
                  )}
                </label>
              );
            })}
          </div>
        )}

        <div className="flex items-center justify-between pt-1 border-t border-neutral-100 text-[11px]">
          <span className="text-neutral-500">
            Selected: <strong className="text-neutral-800">{selectedNames.length}</strong> resident(s)
          </span>
        </div>
      </div>
    );
  }

  // Single select dropdown
  const matchedSU = allKnownServiceUsers.find(
    u => `${u.firstName} ${u.lastName}`.trim().toLowerCase() === String(value || '').trim().toLowerCase()
  );

  return (
    <div className="space-y-1">
      <select
        value={matchedSU?.id || (value ? '__EXISTING_VAL__' : '')}
        disabled={disabled || loading}
        onChange={e => {
          if (e.target.value === '__EXISTING_VAL__') return;
          handleSelectOne(e.target.value);
        }}
        className={`w-full p-2 border rounded-xs bg-white text-[#323130] focus:ring-1 focus:ring-[#0d9488] focus:border-[#0d9488] transition-colors text-xs ${
          hasError ? 'border-red-500 bg-red-50/20' : 'border-[#8a8886]'
        }`}
      >
        <option value="">
          {loading
            ? 'Loading residents...'
            : relativeSUs.length === 0
            ? '-- No Service Users at this site --'
            : placeholder}
        </option>

        {value && !matchedSU && (
          <option value="__EXISTING_VAL__">
            {value} (Current Value)
          </option>
        )}

        {roomOccupants.length > 0 && (
          <optgroup label={`Occupants in Room ${roomNumber} (${roomOccupants.length})`}>
            {roomOccupants.map(su => {
              const normName = `${su.firstName || ''} ${su.lastName || ''}`.trim().toLowerCase();
              const extra = suExtraMap.get(su.id) || suExtraMap.get(normName);
              const ref = extra?.portRef || su.externalReference || su.suReference;
              return (
                <option key={su.id} value={su.id}>
                  {su.firstName} {su.lastName} {ref ? `(${ref})` : ''} [Room {roomNumber}]
                </option>
              );
            })}
          </optgroup>
        )}

        {otherPropertySUs.length > 0 && (
          <optgroup label={roomOccupants.length > 0 ? "Other Residents at this Property" : undefined}>
            {otherPropertySUs.map(su => {
              const normName = `${su.firstName || ''} ${su.lastName || ''}`.trim().toLowerCase();
              const extra = suExtraMap.get(su.id) || suExtraMap.get(normName);
              const plc = placements.find(p => p.suId === su.id && p.status === 'Active');
              const rm = plc ? rooms.find(r => r.id === plc.roomId) : null;
              const displayRoom = extra?.roomNumber || rm?.roomNumber;
              const roomLabel = displayRoom ? ` [Room ${displayRoom}]` : '';
              const ref = extra?.portRef || su.externalReference || su.suReference;
              return (
                <option key={su.id} value={su.id}>
                  {su.firstName} {su.lastName} {ref ? `(${ref})` : ''}{roomLabel}
                </option>
              );
            })}
          </optgroup>
        )}

      </select>

    </div>
  );
};
