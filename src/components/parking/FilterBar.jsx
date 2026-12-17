import { AVAILABILITY_OPTIONS, FEE_TYPE_OPTIONS, VEHICLE_TYPE_OPTIONS } from '../../config/parkingConfig';
import Select from '../ui/Select';

export default function FilterBar({ filters, onChange, onReset = null }) {
  const update = (key, value) => onChange({ ...filters, [key]: value });
  const hasActiveFilters =
    filters.vehicleType !== 'all' ||
    filters.feeType !== 'all' ||
    filters.availability !== 'all' ||
    !filters.recommendedOnly;

  return (
    <div className="space-y-3 rounded-2xl border border-charcoal-200 bg-white p-3.5 shadow-sm">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Select
          id="filter-vehicle"
          label="Vehicle Type"
          value={filters.vehicleType}
          onChange={(e) => update('vehicleType', e.target.value)}
          options={[{ value: 'all', label: 'All Vehicles' }, ...VEHICLE_TYPE_OPTIONS]}
        />
        <Select
          id="filter-fee"
          label="Fee Type"
          value={filters.feeType}
          onChange={(e) => update('feeType', e.target.value)}
          options={[{ value: 'all', label: 'Any Fee' }, ...FEE_TYPE_OPTIONS]}
        />
        <Select
          id="filter-availability"
          label="Reported Availability"
          value={filters.availability}
          onChange={(e) => update('availability', e.target.value)}
          options={[{ value: 'all', label: 'Any Status' }, ...AVAILABILITY_OPTIONS]}
        />
        <div className="flex items-end">
          <label className="flex w-full cursor-pointer items-center justify-between rounded-xl border border-charcoal-200 bg-charcoal-50 px-3.5 py-2.5 text-xs font-semibold text-charcoal-800">
            <span>Recommended Eligible Only</span>
            <input
              type="checkbox"
              checked={filters.recommendedOnly}
              onChange={(e) => update('recommendedOnly', e.target.checked)}
              className="h-4 w-4 rounded border-charcoal-300 text-brand-600 focus:ring-brand-500"
            />
          </label>
        </div>
      </div>
      {hasActiveFilters && onReset && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={onReset}
            className="text-xs font-semibold text-brand-700 hover:text-brand-800"
          >
            Reset Filters
          </button>
        </div>
      )}
    </div>
  );
}
