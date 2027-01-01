import { getDefaultSchoolCenter } from './defaults.js';

const MAX_IMPORT_BATCH = 250;
const VALID_BUS_STATUSES = new Set(['on_route', 'delayed', 'parked', 'completed']);
const STATUS_ALIAS = {
  'on route': 'on_route',
  active: 'on_route',
  running: 'on_route',
  on_route: 'on_route',
  delayed: 'delayed',
  late: 'delayed',
  parked: 'parked',
  idle: 'parked',
  completed: 'completed',
  arrived: 'completed',
};

function cleanStr(val, max = 120) {
  return String(val ?? '').trim().slice(0, max);
}

function clampNum(val, min, max, fallback = 0) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function parseStopsString(rawStops, routeName, center, seedIdx = 0) {
  const text = String(rawStops ?? '').trim();
  if (!text) {
    return [
      {
        id: `st-${Date.now()}-${seedIdx}-0`,
        name: `${routeName} Start`,
        scheduledTime: '07:40 AM',
        lat: Number((center.lat - 0.015).toFixed(6)),
        lng: Number((center.lng - 0.015).toFixed(6)),
      },
      {
        id: `st-${Date.now()}-${seedIdx}-1`,
        name: 'Campus Main Gate',
        scheduledTime: '08:15 AM',
        lat: center.lat,
        lng: center.lng,
      },
    ];
  }

  const parts = text
    .split(/[;|]+/)
    .map((p) => p.trim())
    .filter(Boolean)
    .slice(0, 20);

  const stops = parts.map((part, idx) => {
    const [namePart, timePart] = part.split('@').map((s) => s.trim());
    const name = cleanStr(namePart, 80);
    if (!name) return null;
    const progress = parts.length > 1 ? idx / (parts.length - 1) : 1;
    const lat = Number((center.lat - (1 - progress) * 0.018).toFixed(6));
    const lng = Number((center.lng - (1 - progress) * 0.018).toFixed(6));
    return {
      id: `st-${Date.now()}-${seedIdx}-${idx}`,
      name,
      scheduledTime: cleanStr(timePart, 24) || (idx === parts.length - 1 ? '08:15 AM' : '07:45 AM'),
      lat,
      lng,
    };
  }).filter(Boolean);

  if (stops.length === 1) {
    stops.push({
      id: `st-${Date.now()}-${seedIdx}-end`,
      name: 'Campus Main Gate',
      scheduledTime: '08:15 AM',
      lat: center.lat,
      lng: center.lng,
    });
  }
  return stops.length >= 2
    ? stops
    : parseStopsString('', routeName, center, seedIdx);
}

/**
 * Pure bulk import processor for Transport fleet buses & routes.
 */
export function applyTransportBulkImport(state, schoolId, entity, rows, options = {}) {
  if (entity !== 'buses') {
    throw new Error(`Unsupported transport import entity: ${entity}`);
  }
  if (!Array.isArray(rows)) {
    throw new Error('rows must be an array.');
  }
  if (rows.length > MAX_IMPORT_BATCH) {
    throw new Error(`Maximum ${MAX_IMPORT_BATCH} rows per import batch.`);
  }

  const dryRun = Boolean(options.dryRun);
  const duplicateMode = options.duplicateMode === 'update' ? 'update' : 'skip';
  const center = state.schoolCenter || getDefaultSchoolCenter(schoolId);
  state.buses = Array.isArray(state.buses) ? state.buses : [];
  const byCode = new Map(state.buses.map((b) => [String(b.busCode || '').toUpperCase(), b]));
  const seenInBatch = new Set();
  const results = [];
  let changed = false;

  rows.forEach((raw, idx) => {
    const rowNumber = idx + 1;
    const busCode = cleanStr(raw?.busCode, 20).toUpperCase();
    const routeName = cleanStr(raw?.routeName, 60);
    const regNo = cleanStr(raw?.regNo, 30).toUpperCase() || 'JK-01-NEW';
    const driverName = cleanStr(raw?.driverName, 60);
    const driverPhone = cleanStr(raw?.driverPhone, 24);
    const attendantName = cleanStr(raw?.attendantName, 60) || 'Route Attendant';
    const capacityRaw = String(raw?.capacity ?? '').trim();
    const capacity = capacityRaw ? Math.round(clampNum(capacityRaw, 8, 80, 36)) : 36;
    const statusRaw = cleanStr(raw?.status, 24).toLowerCase();
    const status = VALID_BUS_STATUSES.has(statusRaw)
      ? statusRaw
      : STATUS_ALIAS[statusRaw] || 'parked';

    if (!busCode || !routeName || !driverName) {
      results.push({
        rowNumber,
        action: 'error',
        label: busCode || routeName || `Row ${rowNumber}`,
        message: 'Bus code, route name, and driver name are required.',
      });
      return;
    }

    if (seenInBatch.has(busCode)) {
      results.push({
        rowNumber,
        action: 'skip',
        label: busCode,
        message: 'Duplicate bus code within this import batch.',
      });
      return;
    }
    seenInBatch.add(busCode);

    const stops = parseStopsString(raw?.stops, routeName, center, idx);
    const existing = byCode.get(busCode);
    if (existing) {
      if (duplicateMode === 'skip') {
        results.push({
          rowNumber,
          action: 'skip',
          label: busCode,
          message: 'Bus code already exists (skipped).',
        });
        return;
      }
      if (!dryRun) {
        existing.routeName = routeName;
        existing.regNo = regNo;
        existing.driverName = driverName;
        if (driverPhone) existing.driverPhone = driverPhone;
        existing.attendantName = attendantName;
        existing.capacity = capacity;
        existing.status = status;
        if (String(raw?.stops ?? '').trim()) {
          existing.stops = stops;
        }
        existing.lastUpdatedIso = new Date().toISOString();
        changed = true;
      }
      results.push({
        rowNumber,
        action: 'update',
        label: busCode,
        message: `Update ${routeName} · Driver ${driverName}`,
      });
      return;
    }

    const firstStop = stops[0];
    const nextStop = stops[1] || firstStop;
    const bus = {
      id: `bus-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
      busCode,
      routeName,
      regNo,
      driverName,
      driverPhone,
      attendantName,
      capacity,
      status,
      delayMinutes: 0,
      speedKmh: status === 'on_route' ? 25 : 0,
      heading: 90,
      activeStopIndex: 0,
      currentLat: firstStop.lat,
      currentLng: firstStop.lng,
      nextStop: nextStop.name,
      etaMinutes: status === 'on_route' ? 12 : 0,
      lastUpdatedIso: new Date().toISOString(),
      source: 'import',
      stops,
    };

    if (!dryRun) {
      state.buses.push(bus);
      changed = true;
    }
    byCode.set(busCode, bus);
    results.push({
      rowNumber,
      action: 'create',
      label: busCode,
      message: `${routeName} · ${stops.length} stops · ${capacity} seats`,
    });
  });

  const summary = {
    total: results.length,
    toCreate: results.filter((r) => r.action === 'create').length,
    toUpdate: results.filter((r) => r.action === 'update').length,
    toSkip: results.filter((r) => r.action === 'skip').length,
    errors: results.filter((r) => r.action === 'error').length,
    createdCount: dryRun ? 0 : results.filter((r) => r.action === 'create').length,
    updatedCount: dryRun ? 0 : results.filter((r) => r.action === 'update').length,
    skippedCount: dryRun ? 0 : results.filter((r) => r.action === 'skip').length,
    failedCount: dryRun ? 0 : results.filter((r) => r.action === 'error').length,
  };

  return { entity, dryRun, summary, results, changed };
}
