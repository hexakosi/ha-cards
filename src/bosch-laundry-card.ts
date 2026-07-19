interface HomeAssistant {
  states: Record<string, any>;
}

type BoschLaundryCardConfig = {
  type: string;
  title?: string;
  icon?: string;
  status_entity: string;
  progress_entity?: string;
  end_time_entity?: string;
  remaining_entity?: string;
};

const parseNumber = (value: unknown): number | null => {
  if (value === null || value === undefined) return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
};

const formatMinutes = (minutes: number | null): string => {
  if (minutes === null || minutes < 0) return '—';
  const total = Math.round(minutes);
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h > 0) return `${h}h ${m}m`;
  return `${m} min`;
};

const stateValue = (hass: HomeAssistant, entityId?: string): any | null => {
  if (!entityId) return null;
  return hass.states[entityId] ?? null;
};

const ensureEditorHelpers = async () => {
  await customElements.whenDefined('ha-entity-picker');
  await customElements.whenDefined('ha-icon-picker');
};

class BoschLaundryCardEditor extends HTMLElement {
  private _config?: BoschLaundryCardConfig;
  private _hass?: HomeAssistant;
  private _ready = false;

  async setConfig(config: BoschLaundryCardConfig) {
    this._config = config;
    await ensureEditorHelpers();
    this._ready = true;
    this.render();
  }

  set hass(hass: HomeAssistant) {
    this._hass = hass;
    this.render();
  }

  private updateField(key: keyof BoschLaundryCardConfig, value: string) {
    const config = { ...this._config, [key]: value } as BoschLaundryCardConfig;
    this.dispatchEvent(new CustomEvent('config-changed', {
      detail: { config },
      bubbles: true,
      composed: true,
    }));
  }

  private bindInputHandlers() {
    this.querySelectorAll('[data-field]').forEach((element) => {
      element.addEventListener('value-changed', (ev: Event) => {
        const target = ev.currentTarget as any;
        const value = target?.value ?? '';
        this.updateField(target.dataset.field as keyof BoschLaundryCardConfig, value);
      });
      element.addEventListener('change', (ev: Event) => {
        const target = ev.currentTarget as any;
        const value = target?.value ?? '';
        this.updateField(target.dataset.field as keyof BoschLaundryCardConfig, value);
      });
    });
  }

  private render() {
    const cfg = this._config ?? ({ type: 'custom:bosch-laundry-card', status_entity: '' } as BoschLaundryCardConfig);
    if (!this._ready || !this._hass) {
      this.innerHTML = '<div style="padding:12px;color:var(--secondary-text-color)">Editor wird geladen…</div>';
      return;
    }

    this.innerHTML = `
      <style>
        .wrap { display:grid; gap:16px; }
        .field { display:grid; gap:6px; }
        .label { font-size:14px; font-weight:500; }
        input { padding:8px; }
        .hint { color: var(--secondary-text-color); font-size: 12px; }
      </style>
      <div class="wrap">
        <div class="field">
          <div class="label">Titel</div>
          <input data-field="title" value="${cfg.title ?? ''}" />
        </div>
        <div class="field">
          <div class="label">Icon</div>
          <ha-icon-picker data-field="icon" .hass=${''}></ha-icon-picker>
        </div>
        <div class="field">
          <div class="label">Status-Entität</div>
          <ha-entity-picker data-field="status_entity" .hass=${''} .value="${cfg.status_entity ?? ''}"></ha-entity-picker>
        </div>
        <div class="field">
          <div class="label">Fortschritt-Entität</div>
          <ha-entity-picker data-field="progress_entity" .hass=${''} .value="${cfg.progress_entity ?? ''}"></ha-entity-picker>
        </div>
        <div class="field">
          <div class="label">Endzeit-Entität</div>
          <ha-entity-picker data-field="end_time_entity" .hass=${''} .value="${cfg.end_time_entity ?? ''}"></ha-entity-picker>
        </div>
        <div class="field">
          <div class="label">Restzeit-Entität</div>
          <ha-entity-picker data-field="remaining_entity" .hass=${''} .value="${cfg.remaining_entity ?? ''}"></ha-entity-picker>
        </div>
        <div class="hint">Am besten Status, Fortschritt und Endzeit oder Restzeit setzen.</div>
      </div>
    `;

    const iconPicker = this.querySelector('ha-icon-picker') as any;
    if (iconPicker) {
      iconPicker.hass = this._hass;
      iconPicker.value = cfg.icon ?? 'mdi:washing-machine';
    }

    this.querySelectorAll('ha-entity-picker').forEach((picker: any) => {
      picker.hass = this._hass;
      picker.includeDomains = ['sensor', 'number'];
      picker.value = cfg[picker.dataset.field as keyof BoschLaundryCardConfig] ?? '';
    });

    this.bindInputHandlers();
  }
}

class BoschLaundryCard extends HTMLElement {
  private _config?: BoschLaundryCardConfig;
  public hass?: HomeAssistant;

  static getConfigElement() {
    return document.createElement('bosch-laundry-card-editor');
  }

  static getStubConfig(): BoschLaundryCardConfig {
    return {
      type: 'custom:bosch-laundry-card',
      title: 'Bosch Gerät',
      icon: 'mdi:washing-machine',
      status_entity: '',
      progress_entity: '',
      end_time_entity: '',
      remaining_entity: '',
    };
  }

  setConfig(config: BoschLaundryCardConfig) {
    if (!config.status_entity) throw new Error('status_entity ist erforderlich');
    this._config = config;
    this.render();
  }

  connectedCallback() {
    if (!this.shadowRoot) this.attachShadow({ mode: 'open' });
    this.render();
  }

  private computeRemainingMinutes(): number | null {
    if (!this.hass || !this._config) return null;

    const remainingState = stateValue(this.hass, this._config.remaining_entity);
    const remainingNumber = parseNumber(remainingState?.state);
    if (remainingNumber !== null) return remainingNumber;

    const endState = stateValue(this.hass, this._config.end_time_entity);
    const endRaw = endState?.state;
    if (!endRaw || endRaw === 'unavailable' || endRaw === 'unknown') return null;

    const endTs = new Date(endRaw).getTime();
    if (!Number.isFinite(endTs)) return null;

    const diffMs = endTs - Date.now();
    return Math.max(0, diffMs / 60000);
  }

  private computeProgress(): number | null {
    if (!this.hass || !this._config) return null;
    const progressState = stateValue(this.hass, this._config.progress_entity);
    const p = parseNumber(progressState?.state);
    if (p !== null) return Math.max(0, Math.min(100, p));

    const remaining = this.computeRemainingMinutes();
    if (remaining === null) return null;

    const total = Number((this as any)._storedTotalMinutes ?? 0);
    if (total > 0) {
      const done = Math.max(0, total - remaining);
      return Math.max(0, Math.min(100, (done / total) * 100));
    }

    if (remaining > 0) {
      (this as any)._storedTotalMinutes = remaining;
      return 0;
    }

    return null;
  }

  private render() {
    if (!this._config || !this.shadowRoot) return;
    const root = this.shadowRoot;

    if (!this.hass) {
      root.innerHTML = '<ha-card><div style="padding:16px;">Lade…</div></ha-card>';
      return;
    }

    const statusState = stateValue(this.hass, this._config.status_entity);
    const status = statusState?.state ?? 'unavailable';
    const isOff = ['off', 'unavailable', 'unknown', 'inactive'].includes(String(status).toLowerCase());
    const remaining = this.computeRemainingMinutes();
    const progress = this.computeProgress();
    const title = this._config.title || statusState?.attributes?.friendly_name || 'Bosch Gerät';
    const icon = this._config.icon || 'mdi:washing-machine';
    const barWidth = progress === null ? 0 : progress;

    root.innerHTML = `
      <style>
        ha-card { padding: 16px; }
        .head { display:flex; align-items:center; justify-content:space-between; gap:12px; }
        .title { font-weight:600; font-size:1.1rem; display:flex; align-items:center; gap:8px; }
        .status { color: var(--secondary-text-color); text-transform: capitalize; }
        .time { font-size: 1.8rem; font-weight: 700; margin: 16px 0 10px; }
        .bar { height: 12px; background: rgba(127,127,127,.2); border-radius: 999px; overflow:hidden; }
        .fill { height:100%; width:${barWidth}%; background:${isOff ? 'var(--disabled-text-color)' : 'var(--primary-color)'}; transition: width .6s ease; }
        .meta { margin-top: 10px; color: var(--secondary-text-color); font-size: .95rem; }
      </style>
      <ha-card>
        <div class="head">
          <div>
            <div class="title"><ha-icon icon="${icon}"></ha-icon>${title}</div>
            <div class="status">${isOff ? 'Aus' : status}</div>
          </div>
          <div class="meta">${progress !== null ? `${Math.round(progress)} %` : ''}</div>
        </div>
        <div class="time">${isOff ? 'Aus' : formatMinutes(remaining)}</div>
        <div class="bar"><div class="fill"></div></div>
        <div class="meta">${isOff ? 'Keine aktiven Programmdaten verfügbar' : 'Verbleibende Zeit'}</div>
      </ha-card>
    `;
  }

  getCardSize() {
    return 3;
  }
}

customElements.define('bosch-laundry-card', BoschLaundryCard);
customElements.define('bosch-laundry-card-editor', BoschLaundryCardEditor);

(window as any).customCards = (window as any).customCards || [];
(window as any).customCards.push({
  type: 'bosch-laundry-card',
  name: 'Bosch Laundry Card',
  description: 'Zeigt Restzeit und Fortschritt für Waschmaschine oder Trockner.',
});
