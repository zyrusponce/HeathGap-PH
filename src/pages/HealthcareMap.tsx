import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import * as L from 'leaflet'
import type { Map as LeafletMap } from 'leaflet'
import {
  Building2,
  Compass,
  FileSpreadsheet,
  GitCompareArrows,
  Layers,
  ListOrdered,
  LocateFixed,
  MapPin,
  Search,
  X,
} from 'lucide-react'
import {
  CircleMarker,
  MapContainer,
  Popup,
  ScaleControl,
  TileLayer,
  ZoomControl,
  useMap,
} from 'react-leaflet'
import clsx from 'clsx'
import { useBackendContext } from '../context/BackendContext'
import { useApiQuery } from '../hooks/useApiQuery'
import {
  fetchCommunities,
  fetchMapBoundaries,
  fetchMapFacilities,
  fetchPriorityRankings,
  formatOwnershipLabel,
  type MapFacilityPoint,
} from '../services/healthgapApi'
import { formatNumber } from '../utils/format'
import { PageHeader } from '../components/common/PageHeader'
import { Card, CardHeader } from '../components/common/Card'
import { Badge } from '../components/common/Badge'
import { DataNotice } from '../components/common/DataNotice'
import { PriorityBadge } from '../components/common/PriorityBadge'
import { EmptyState, PageSkeleton } from '../components/common/StateViews'
import { buttonStyles } from '../components/common/Button'
import { BackendOfflineState } from '../components/data/BackendOfflineState'

const BULACAN_CENTER: L.LatLngExpression = [14.99, 120.965]
const HOME_ZOOM = 10

const OWNERSHIP_COLORS: Record<string, string> = {
  national_government: '#0F766E',
  provincial_government: '#18505F',
  city_government: '#4E9A5A',
  municipal_government: '#B45309',
  other_public: '#475569',
}

function ownershipColor(level: string): string {
  return OWNERSHIP_COLORS[level] ?? '#64748B'
}

function formatCoordinates([lat, lng]: [number, number]): string {
  return `${lat.toFixed(4)}, ${lng.toFixed(4)}`
}

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * Leaflet caches the canvas size, so tell it when the responsive card changes.
 * The narrow-screen framing waits one tick so it wins over MapContainer's own
 * initial view effect.
 */
function MapResizeHandler() {
  const map = useMap()
  useEffect(() => {
    const observer = new ResizeObserver(() => map.invalidateSize())
    observer.observe(map.getContainer())
    const timer = window.setTimeout(() => {
      if (map.getContainer().clientWidth < 480) {
        map.setView(BULACAN_CENTER, HOME_ZOOM - 1, { animate: false })
      }
    }, 0)
    return () => {
      window.clearTimeout(timer)
      observer.disconnect()
    }
  }, [map])
  return null
}

function OwnershipLegend({ levels, className }: { levels: string[]; className?: string }) {
  return (
    <div className={className}>
      <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-body">
        <Layers className="size-3" aria-hidden="true" />
        Ownership
      </p>
      <ul className="mt-1.5 space-y-1">
        {levels.map((level) => (
          <li key={level} className="flex items-center gap-1.5 text-[10px] text-body">
            <span
              className="size-2 rounded-full ring-1 ring-white"
              style={{ backgroundColor: ownershipColor(level) }}
              aria-hidden="true"
            />
            {formatOwnershipLabel(level)}
          </li>
        ))}
      </ul>
    </div>
  )
}

export default function HealthcareMap() {
  const { reloadTick } = useBackendContext()
  const mapRef = useRef<LeafletMap | null>(null)

  const [selectedMunicipality, setSelectedMunicipality] = useState<string>('all')
  const [ownershipFilter, setOwnershipFilter] = useState<string>('all')
  const [only24_7, setOnly24_7] = useState<boolean>(false)
  const [search, setSearch] = useState<string>('')
  const [selectedLguId, setSelectedLguId] = useState<string | null>(null)
  const [selectedFacilityId, setSelectedFacilityId] = useState<string | null>(null)

  const boundariesQuery = useApiQuery((signal) => fetchMapBoundaries(signal), [reloadTick])
  const mapFacilitiesQuery = useApiQuery((signal) => fetchMapFacilities(signal), [reloadTick])
  const communitiesQuery = useApiQuery((signal) => fetchCommunities({}, signal), [reloadTick])
  const priorityQuery = useApiQuery((signal) => fetchPriorityRankings({}, signal), [reloadTick])

  const isLoading =
    (boundariesQuery.isLoading && !boundariesQuery.data) ||
    (mapFacilitiesQuery.isLoading && !mapFacilitiesQuery.data)

  const lgus = communitiesQuery.data?.rows ?? []
  const priorityById = useMemo(() => {
    const map = new Map<string, NonNullable<typeof priorityQuery.data>['rows'][number]>()
    for (const row of priorityQuery.data?.rows ?? []) {
      map.set(row.lgu_id, row)
    }
    return map
  }, [priorityQuery.data])

  const points = mapFacilitiesQuery.data?.points ?? []

  const ownershipOptions = useMemo(() => {
    return Array.from(new Set(points.map((item) => item.facility.ownership_level))).sort()
  }, [points])

  const filteredPoints = useMemo(() => {
    const term = search.trim().toLowerCase()
    return points.filter(({ facility }) => {
      if (selectedMunicipality !== 'all' && facility.lgu_id !== selectedMunicipality) {
        return false
      }
      if (ownershipFilter !== 'all' && facility.ownership_level !== ownershipFilter) {
        return false
      }
      if (only24_7 && !facility.is_24_7) {
        return false
      }
      if (!term) return true
      return (
        facility.name.toLowerCase().includes(term) ||
        facility.municipality.toLowerCase().includes(term) ||
        facility.classification.toLowerCase().includes(term) ||
        (facility.address ?? '').toLowerCase().includes(term)
      )
    })
  }, [points, selectedMunicipality, ownershipFilter, only24_7, search])

  const mappablePoints = filteredPoints.filter(
    (item): item is MapFacilityPoint & { coordinates: [number, number] } =>
      item.mappable && Array.isArray(item.coordinates),
  )

  if (isLoading) {
    return <PageSkeleton />
  }

  if (
    boundariesQuery.status === 'error' ||
    mapFacilitiesQuery.status === 'error' ||
    !boundariesQuery.data ||
    !mapFacilitiesQuery.data
  ) {
    return (
      <div className="space-y-5">
        <PageHeader
          eyebrow="Spatial & directory view"
          title="Bulacan healthcare map"
          description="Explore Bulacan LGUs and public hospitals from the workbook."
        />
        <BackendOfflineState
          message={boundariesQuery.error ?? mapFacilitiesQuery.error}
          onRetry={() => {
            boundariesQuery.refetch()
            mapFacilitiesQuery.refetch()
          }}
        />
      </div>
    )
  }

  const boundaries = boundariesQuery.data
  const facilitiesMeta = mapFacilitiesQuery.data
  const boundaryFeatures = boundaries.feature_collection.features
  const boundsByLguId = new Map<string, L.LatLngBounds>()
  for (const feature of boundaryFeatures) {
    const lguId = feature.properties.lgu_id
    if (!lguId) continue
    boundsByLguId.set(lguId, L.latLngBounds(feature.geometry.coordinates[0].map(([lng, lat]) => [lat, lng])))
  }

  const activeLguId = selectedLguId ?? (selectedMunicipality === 'all' ? null : selectedMunicipality)
  const activeLgu = activeLguId ? lgus.find((item) => item.id === activeLguId) : undefined
  const activeLguPriority = activeLgu ? priorityById.get(activeLgu.id) : undefined
  const selectedFacility =
    points.find((item) => item.facility.id === selectedFacilityId) ?? null
  const selectedFacilityPriority = selectedFacility?.facility.lgu_id
    ? priorityById.get(selectedFacility.facility.lgu_id)
    : undefined

  const mappableCount = points.filter((item) => item.mappable).length
  const hasFilters =
    selectedMunicipality !== 'all' ||
    ownershipFilter !== 'all' ||
    only24_7 ||
    search.trim() !== ''

  function resetFilters() {
    setSelectedMunicipality('all')
    setOwnershipFilter('all')
    setOnly24_7(false)
    setSearch('')
  }

  function focusCoordinates(coordinates: [number, number], zoom = 13) {
    const map = mapRef.current
    if (!map) return
    if (prefersReducedMotion()) {
      map.setView(coordinates, zoom)
    } else {
      map.flyTo(coordinates, zoom, { duration: 0.6 })
    }
  }

  function selectFacility(point: MapFacilityPoint) {
    setSelectedFacilityId(point.facility.id)
    if (point.coordinates) focusCoordinates(point.coordinates)
  }

  function selectLgu(lguId: string | null) {
    if (!lguId) return
    setSelectedLguId(lguId)
    setSelectedMunicipality(lguId)
    const bounds = boundsByLguId.get(lguId)
    if (bounds) {
      const map = mapRef.current
      if (!map) return
      if (prefersReducedMotion()) {
        map.fitBounds(bounds, { padding: [24, 24] })
      } else {
        map.flyToBounds(bounds, { padding: [24, 24], duration: 0.6 })
      }
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Spatial & directory view"
        title="Bulacan healthcare map"
        description="Every workbook hospital that has a WGS84 coordinate, plotted as a circle pin. Select an LGU to frame its area."
        actions={
          <>
            <Link to="/gap-analysis" className={buttonStyles({ variant: 'secondary' })}>
              <ListOrdered className="size-4" aria-hidden="true" />
              Gap analysis
            </Link>
            <Link to="/data-sources" className={buttonStyles({ variant: 'primary' })}>
              <FileSpreadsheet className="size-4" aria-hidden="true" />
              Data validation
            </Link>
          </>
        }
      />

      <DataNotice tone="info" title="What this map knows — and what it does not">
        Hospital points use the WGS84 coordinates in the supplemental Bulacan spatial dataset, not
        the workbook. No road network is loaded, so the map shows where a hospital is, not how long
        it takes to reach one.
      </DataNotice>

      <div className="grid gap-4 xl:grid-cols-12">
        <Card className="flex flex-col overflow-hidden xl:col-span-8">
          <CardHeader
            title="Bulacan spatial canvas"
            description={
              boundaries.available
                ? `${boundaryFeatures.length} LGUs in scope · ${mappableCount} of ${facilitiesMeta.total} hospitals plotted.`
                : 'No LGU framing data was returned by the backend.'
            }
            action={
              <div className="flex items-center gap-2">
                <Badge tone={mappableCount > 0 ? 'teal' : 'warning'} dot>
                  {mappableCount > 0 ? `${mappablePoints.length} shown` : 'No markers'}
                </Badge>
                <button
                  type="button"
                  onClick={() => {
                    const map = mapRef.current
                    if (!map) return
                    if (prefersReducedMotion()) {
                      map.setView(BULACAN_CENTER, HOME_ZOOM)
                    } else {
                      map.flyTo(BULACAN_CENTER, HOME_ZOOM, { duration: 0.6 })
                    }
                  }}
                  className="inline-flex items-center gap-1 rounded-md border border-line bg-surface px-2 py-1 text-[11px] font-medium text-ink transition hover:bg-soft"
                  title="Reset map view to Bulacan"
                >
                  <LocateFixed className="size-3.5" aria-hidden="true" />
                  Reset view
                </button>
              </div>
            }
          />

          <div className="relative min-h-[360px] w-full flex-1 bg-soft sm:min-h-[460px]">
            <MapContainer
              center={BULACAN_CENTER}
              zoom={HOME_ZOOM}
              zoomControl={false}
              ref={mapRef}
              className="h-full w-full"
            >
              <MapResizeHandler />
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              <ZoomControl position="bottomright" />
              <ScaleControl position="bottomleft" imperial={false} />
              {mappablePoints.map((point) => {
                const { facility } = point
                const isSelected = facility.id === selectedFacilityId
                return (
                  <CircleMarker
                    key={facility.id}
                    center={point.coordinates}
                    radius={isSelected ? 9 : 7}
                    pathOptions={{
                      color: '#FFFFFF',
                      weight: isSelected ? 3 : 2,
                      fillColor: ownershipColor(facility.ownership_level),
                      fillOpacity: 1,
                    }}
                    eventHandlers={{ click: () => setSelectedFacilityId(facility.id) }}
                  >
                    <Popup>
                      <div className="min-w-[190px] text-xs">
                        <p className="text-[13px] font-semibold leading-5 text-ink">{facility.name}</p>
                        <p className="mt-0.5 text-[11px] text-body">{facility.classification}</p>
                        <p className="mt-1.5 text-[11px] text-body">
                          {facility.municipality}
                          {facility.address ? ` · ${facility.address}` : ''}
                        </p>
                        <p className="mt-1.5 font-mono text-[10px] text-body">
                          {formatCoordinates(point.coordinates)}
                        </p>
                        <Link
                          to={`/scenario-planning?lgu=${facility.lgu_id ?? ''}`}
                          className="mt-2 inline-flex items-center gap-1 font-semibold text-brand hover:underline"
                        >
                          <GitCompareArrows className="size-3" aria-hidden="true" />
                          Simulate this LGU
                        </Link>
                      </div>
                    </Popup>
                  </CircleMarker>
                )
              })}
            </MapContainer>

            <OwnershipLegend
              levels={ownershipOptions}
              className="pointer-events-none absolute right-3 top-3 z-[400] hidden rounded-lg border border-line-soft bg-surface/95 px-3 py-2 shadow-card sm:block"
            />

            {mappablePoints.length === 0 ? (
              <div className="pointer-events-none absolute inset-0 z-[390] flex items-center justify-center bg-canvas/60">
                <div className="pointer-events-auto max-w-xs rounded-lg border border-line-soft bg-surface px-4 py-3 text-center shadow-card">
                  <p className="text-xs font-semibold text-ink">No hospitals match the filters</p>
                  <p className="mt-1 text-[11px] text-body">
                    Reset the LGU, ownership, or search filters to plot markers again.
                  </p>
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="mt-2 text-[11px] font-semibold text-brand hover:underline"
                  >
                    Reset filters
                  </button>
                </div>
              </div>
            ) : null}
          </div>

          <div className="flex flex-wrap gap-x-4 gap-y-1 border-t border-line-soft px-4 py-2 sm:hidden">
            {ownershipOptions.map((level) => (
              <span key={level} className="flex items-center gap-1.5 text-[10px] text-body">
                <span
                  className="size-2 rounded-full"
                  style={{ backgroundColor: ownershipColor(level) }}
                  aria-hidden="true"
                />
                {formatOwnershipLabel(level)}
              </span>
            ))}
          </div>

          <div className="border-t border-line-soft px-4 py-2.5 text-[10px] leading-4 text-body">
            Coordinates: {facilitiesMeta.source}. Selecting an LGU frames the supplied bounding box,
            not an official PSA/NAMRIA boundary. Travel-time and catchment analysis stay disabled
            until a road network is loaded.
          </div>
        </Card>

        <div className="space-y-4 xl:col-span-4">
          <Card>
            <CardHeader
              title="Selected hospital"
              description={
                selectedFacility
                  ? 'Marker detail from the workbook plus the supplied coordinate reference.'
                  : 'Pick a marker or a directory row.'
              }
              action={<Badge tone="neutral">{mappableCount} mappable</Badge>}
            />
            {selectedFacility ? (
              <div className="space-y-3 px-5 py-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-semibold leading-5 text-ink">
                      {selectedFacility.facility.name}
                    </h3>
                    {selectedFacility.facility.is_24_7 ? <Badge tone="teal">24/7</Badge> : null}
                  </div>
                  <p className="mt-1 text-xs text-body">{selectedFacility.facility.classification}</p>
                </div>

                <dl className="divide-y divide-line-soft border-y border-line-soft text-xs">
                  <div className="flex items-start justify-between gap-3 py-2">
                    <dt className="text-body">City / Municipality</dt>
                    <dd className="text-right font-medium text-ink">
                      {selectedFacility.facility.municipality}
                    </dd>
                  </div>
                  <div className="flex items-start justify-between gap-3 py-2">
                    <dt className="text-body">Ownership</dt>
                    <dd className="flex items-center gap-1.5 text-right font-medium text-ink">
                      <span
                        className="size-2 rounded-full"
                        style={{
                          backgroundColor: ownershipColor(
                            selectedFacility.facility.ownership_level,
                          ),
                        }}
                        aria-hidden="true"
                      />
                      {formatOwnershipLabel(selectedFacility.facility.ownership_level)}
                    </dd>
                  </div>
                  <div className="flex items-start justify-between gap-3 py-2">
                    <dt className="text-body">Address</dt>
                    <dd className="max-w-[62%] text-right text-ink">
                      {selectedFacility.facility.address ?? 'Not specified'}
                    </dd>
                  </div>
                  <div className="flex items-start justify-between gap-3 py-2">
                    <dt className="text-body">Coordinates</dt>
                    <dd className="text-right font-mono text-[11px] text-ink">
                      {selectedFacility.coordinates
                        ? formatCoordinates(selectedFacility.coordinates)
                        : 'Unavailable'}
                    </dd>
                  </div>
                  <div className="flex items-start justify-between gap-3 py-2">
                    <dt className="text-body">LGU priority</dt>
                    <dd className="text-right">
                      {selectedFacilityPriority ? (
                        <span className="inline-flex items-center gap-1.5">
                          <PriorityBadge classification={selectedFacilityPriority.classification} />
                          <span className="text-[11px] text-body">
                            #{selectedFacilityPriority.rank}
                          </span>
                        </span>
                      ) : (
                        <span className="text-[11px] text-body">—</span>
                      )}
                    </dd>
                  </div>
                </dl>

                <p className="text-[10px] leading-4 text-body">
                  Workbook source: {selectedFacility.facility.source.sheet} row{' '}
                  {selectedFacility.facility.source.row}.{' '}
                  {selectedFacility.facility.coordinate_source ??
                    'No coordinate reference matched this hospital.'}
                </p>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      selectedFacility.coordinates
                        ? focusCoordinates(selectedFacility.coordinates)
                        : undefined
                    }
                    className={buttonStyles({ variant: 'secondary', size: 'sm' })}
                  >
                    <MapPin className="size-3.5" aria-hidden="true" />
                    Center marker
                  </button>
                  {selectedFacility.facility.lgu_id ? (
                    <Link
                      to={`/scenario-planning?lgu=${selectedFacility.facility.lgu_id}`}
                      className={buttonStyles({ variant: 'primary', size: 'sm' })}
                    >
                      <GitCompareArrows className="size-3.5" aria-hidden="true" />
                      Simulate
                    </Link>
                  ) : null}
                </div>
              </div>
            ) : (
              <div className="px-5 py-8 text-center">
                <MapPin className="mx-auto size-5 text-slate-400" aria-hidden="true" />
                <p className="mt-2 text-xs font-semibold text-ink">No hospital selected</p>
                <p className="mt-1 text-[11px] leading-4 text-body">
                  Click a marker on the map, or use “Show” in the directory table below.
                </p>
              </div>
            )}
          </Card>

          <Card className="flex flex-col">
            <CardHeader
              title="LGU coverage inspector"
              description="Select an LGU to frame it on the map."
              action={<Badge tone="neutral">{lgus.length} LGUs</Badge>}
            />
            <div className="max-h-[320px] flex-1 divide-y divide-line-soft overflow-y-auto">
              {lgus.map((lgu) => {
                const priority = priorityById.get(lgu.id)
                const selected = activeLgu?.id === lgu.id
                return (
                  <button
                    key={lgu.id}
                    type="button"
                    onClick={() => selectLgu(lgu.id)}
                    className={clsx(
                      'flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-soft/70',
                      selected && 'bg-brand-soft/60',
                    )}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-xs font-semibold text-ink">
                          {lgu.name.replace(/^(City|Municipality) of /, '')}
                        </p>
                        {priority ? <PriorityBadge classification={priority.classification} /> : null}
                      </div>
                      <p className="mt-0.5 text-[11px] text-body">
                        {formatNumber(lgu.population)} residents · {lgu.public_hospital_count} public
                        hospital(s)
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-xs font-semibold tabular-nums text-ink">
                        {lgu.population_per_public_hospital
                          ? formatNumber(lgu.population_per_public_hospital)
                          : '—'}
                      </p>
                      <p className="text-[10px] text-body">res. / hosp.</p>
                    </div>
                  </button>
                )
              })}
            </div>
            {activeLgu ? (
              <div className="flex items-center justify-between border-t border-line-soft bg-soft/40 px-4 py-3 text-xs">
                <div>
                  <span className="font-semibold text-ink">
                    {activeLgu.name.replace(/^(City|Municipality) of /, '')}
                  </span>
                  {activeLguPriority ? (
                    <span className="ml-2 text-[11px] text-body">
                      Rank #{activeLguPriority.rank} · gap {activeLguPriority.facility_gap}
                    </span>
                  ) : null}
                </div>
                <Link
                  to={`/scenario-planning?lgu=${activeLgu.id}`}
                  className="inline-flex items-center gap-1 font-semibold text-brand hover:underline"
                >
                  <GitCompareArrows className="size-3.5" aria-hidden="true" />
                  Simulate
                </Link>
              </div>
            ) : null}
          </Card>
        </div>
      </div>

      <Card>
        <CardHeader
          title="Public hospital directory"
          description={`${facilitiesMeta.reason ?? ''} ${facilitiesMeta.total} workbook rows joined to the coordinate reference.`}
          icon={<Building2 className="size-4" aria-hidden="true" />}
          action={
            <div className="flex items-center gap-2">
              <Badge tone="neutral">
                {filteredPoints.length} of {facilitiesMeta.total} hospitals
              </Badge>
              {hasFilters ? (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="text-[11px] font-semibold text-brand hover:underline"
                >
                  Reset
                </button>
              ) : null}
            </div>
          }
        />

        <div className="grid gap-3 border-b border-line-soft px-4 py-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search hospital, address, class…"
              aria-label="Search public hospitals"
              className="field-control h-9 pl-8 pr-8 text-xs"
            />
            {search ? (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-2 top-1/2 grid size-5 -translate-y-1/2 place-items-center rounded text-slate-400 hover:bg-soft hover:text-ink"
                aria-label="Clear search"
              >
                <X className="size-3" />
              </button>
            ) : null}
          </div>

          <select
            value={selectedMunicipality}
            onChange={(event) => {
              setSelectedMunicipality(event.target.value)
              setSelectedLguId(event.target.value === 'all' ? null : event.target.value)
            }}
            aria-label="Filter by city or municipality"
            className="field-control h-9 text-xs"
          >
            <option value="all">All 14 LGUs</option>
            {lgus.map((lgu) => (
              <option key={lgu.id} value={lgu.id}>
                {lgu.name.replace(/^(City|Municipality) of /, '')}
              </option>
            ))}
          </select>

          <select
            value={ownershipFilter}
            onChange={(event) => setOwnershipFilter(event.target.value)}
            aria-label="Filter by ownership level"
            className="field-control h-9 text-xs"
          >
            <option value="all">All ownership levels</option>
            {ownershipOptions.map((level) => (
              <option key={level} value={level}>
                {formatOwnershipLabel(level)}
              </option>
            ))}
          </select>

          <label className="flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-line bg-surface px-3 text-xs font-medium text-ink">
            <input
              type="checkbox"
              checked={only24_7}
              onChange={(event) => setOnly24_7(event.target.checked)}
              className="size-3.5 accent-brand"
            />
            24/7 hospitals only
          </label>
        </div>

        {filteredPoints.length === 0 ? (
          <EmptyState
            icon={Compass}
            title="No public hospitals match"
            description="Adjust the LGU, ownership level, or search filters to view workbook facilities."
            action={{ label: 'Reset filters', onClick: resetFilters }}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table min-w-[900px]">
              <thead>
                <tr>
                  <th scope="col">Hospital name</th>
                  <th scope="col">City / Municipality</th>
                  <th scope="col">Classification</th>
                  <th scope="col">Address (workbook)</th>
                  <th scope="col">Coordinates (lat, lng)</th>
                  <th scope="col">Map</th>
                </tr>
              </thead>
              <tbody>
                {filteredPoints.map((point) => {
                  const { facility } = point
                  const isSelected = facility.id === selectedFacilityId
                  return (
                    <tr key={facility.id} className={clsx(isSelected && 'bg-brand-soft/40')}>
                      <td>
                        <div className="flex items-center gap-2">
                          <span className="text-[13px] font-semibold text-ink">{facility.name}</span>
                          {facility.is_24_7 ? <Badge tone="teal">24/7</Badge> : null}
                        </div>
                        <p className="text-[10px] text-body">
                          {formatOwnershipLabel(facility.ownership_level)}
                        </p>
                      </td>
                      <td className="text-xs text-ink">
                        {facility.municipality.replace(/^(City|Municipality) of /, '')}
                      </td>
                      <td className="text-xs text-body">{facility.classification}</td>
                      <td className="max-w-xs text-xs text-body">
                        {facility.address ?? 'Not specified'}
                      </td>
                      <td className="whitespace-nowrap font-mono text-[11px] text-ink">
                        {point.coordinates ? formatCoordinates(point.coordinates) : 'Unavailable'}
                      </td>
                      <td>
                        <button
                          type="button"
                          onClick={() => selectFacility(point)}
                          disabled={!point.mappable}
                          className={clsx(
                            'inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold transition',
                            point.mappable
                              ? 'border-line bg-surface text-brand hover:bg-brand-soft'
                              : 'cursor-not-allowed border-line-soft bg-soft text-slate-400',
                          )}
                        >
                          <MapPin className="size-3" aria-hidden="true" />
                          Show
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  )
}
