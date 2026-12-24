import { MAP_SIZES, MAP_TYPES, type MapSizeId, type MapTypeId, type World } from '@strata/engine';

/** Chooses the kind of world a new match is played on. */
export function WorldPicker({ world, onChange }: { world: World; onChange: (w: World) => void }) {
  return (
    <>
      <fieldset>
        <legend>Map</legend>
        {(Object.keys(MAP_TYPES) as MapTypeId[]).map((type) => (
          <button
            type="button"
            key={type}
            className="row"
            aria-pressed={world.type === type}
            onClick={() => onChange({ ...world, type })}
          >
            <strong>{MAP_TYPES[type].name}</strong>
            <span>{MAP_TYPES[type].blurb}</span>
          </button>
        ))}
      </fieldset>
      <fieldset>
        <legend>Map size</legend>
        {(Object.keys(MAP_SIZES) as MapSizeId[]).map((size) => (
          <button
            type="button"
            key={size}
            className="row"
            aria-pressed={world.size === size}
            onClick={() => onChange({ ...world, size })}
          >
            <strong>{MAP_SIZES[size].name}</strong>
            <span>{MAP_SIZES[size].blurb}</span>
          </button>
        ))}
      </fieldset>
    </>
  );
}
