import type { BlockUpdate, ButtonAppearance, EditorBlock } from '../types/template';

interface ButtonSettingsProps {
  block: EditorBlock;
  onUpdate: (patch: BlockUpdate) => void;
}

const FONT_SIZES = [12, 14, 16, 18, 20, 24, 28, 32];
const CORNERS = [
  { value: 0, label: 'Square' },
  { value: 6, label: 'Rounded' },
  { value: 999, label: 'Pill' },
];

function ColorSetting({
  label,
  value,
  fallback,
  onChange,
}: {
  label: string;
  value: string | undefined;
  fallback: string;
  onChange: (value: string | undefined) => void;
}) {
  return (
    <div className="button-color-setting">
      <label className="form-field">
        <span className="form-label">{label}</span>
        <input
          type="color"
          className="form-input text-formatting__color"
          value={value ?? fallback}
          onChange={(event) => onChange(event.currentTarget.value)}
        />
      </label>
      {value ? (
        <button
          type="button"
          className="btn btn--ghost btn--xs"
          aria-label={`Reset ${label.toLowerCase()} to template default`}
          onClick={() => onChange(undefined)}
        >
          Reset
        </button>
      ) : <span className="pane__subtitle">Template default</span>}
    </div>
  );
}

export function ButtonSettings({ block, onUpdate }: ButtonSettingsProps) {
  const pipe = block.text.indexOf('|');
  const label = pipe === -1 ? block.text : block.text.slice(0, pipe);
  const url = pipe === -1 ? '' : block.text.slice(pipe + 1);
  const appearance = block.buttonAppearance;
  const fontSize = appearance?.fontSize;
  const borderRadius = appearance?.borderRadius;
  const sizes = fontSize !== undefined && !FONT_SIZES.includes(fontSize)
    ? [...FONT_SIZES, fontSize].sort((a, b) => a - b)
    : FONT_SIZES;

  function updateAppearance(patch: ButtonAppearance) {
    onUpdate({ buttonAppearance: { ...appearance, ...patch } });
  }

  return (
    <>
      <div className="inspector-fields">
        <label className="form-field">
          <span className="form-label">Button label</span>
          <input
            type="text"
            className="form-input"
            value={label}
            placeholder="e.g. Shop Now"
            onChange={(event) => onUpdate({ text: `${event.currentTarget.value.replace(/\|/g, '')}|${url}` })}
          />
        </label>
        <label className="form-field">
          <span className="form-label">Destination URL</span>
          <input
            type="url"
            className="form-input"
            value={url}
            placeholder="https://example.com"
            onChange={(event) => onUpdate({ text: `${label}|${event.currentTarget.value}` })}
          />
        </label>
      </div>

      <fieldset className="text-formatting">
        <legend>Button appearance</legend>
        <div className="button-appearance-fields">
          <ColorSetting
            label="Text color"
            value={appearance?.color}
            fallback="#ffffff"
            onChange={(color) => updateAppearance({ color })}
          />
          <ColorSetting
            label="Fill color"
            value={appearance?.backgroundColor}
            fallback="#2563eb"
            onChange={(backgroundColor) => updateAppearance({ backgroundColor })}
          />
          <label className="form-field">
            <span className="form-label">Font size</span>
            <select
              className="form-input"
              value={fontSize ?? ''}
              onChange={(event) => {
                const value = event.currentTarget.value;
                updateAppearance({ fontSize: value ? Number(value) : undefined });
              }}
            >
              <option value="">Template default</option>
              {sizes.map((size) => <option key={size} value={size}>{size} px</option>)}
            </select>
          </label>
          <label className="form-field">
            <span className="form-label">Padding</span>
            <select
              className="form-input"
              value={appearance?.padding ?? ''}
              onChange={(event) => {
                const value = event.currentTarget.value as ButtonAppearance['padding'] | '';
                updateAppearance({ padding: value || undefined });
              }}
            >
              <option value="">Template default</option>
              <option value="compact">Compact</option>
              <option value="regular">Regular</option>
              <option value="large">Large</option>
            </select>
          </label>
          <label className="form-field">
            <span className="form-label">Corners</span>
            <select
              className="form-input"
              value={borderRadius ?? ''}
              onChange={(event) => {
                const value = event.currentTarget.value;
                updateAppearance({ borderRadius: value ? Number(value) : undefined });
              }}
            >
              <option value="">Template default</option>
              {CORNERS.map(({ value, label: name }) => <option key={value} value={value}>{name}</option>)}
              {borderRadius !== undefined && !CORNERS.some(({ value }) => value === borderRadius) && (
                <option value={borderRadius}>{borderRadius} px</option>
              )}
            </select>
          </label>
        </div>
        {appearance && (
          <button
            type="button"
            className="btn btn--ghost btn--xs"
            onClick={() => onUpdate({ buttonAppearance: undefined })}
          >
            Reset appearance
          </button>
        )}
      </fieldset>

      <details className="button-stored-value">
        <summary>Stored Label|URL value</summary>
        <code>{block.text}</code>
      </details>
    </>
  );
}
