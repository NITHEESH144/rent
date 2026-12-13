import type { ReactNode } from 'react';
import { PartyDetails } from '../../types/agreements';

export function Field({
  label,
  children
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="field">
      <span className="label">{label}</span>
      {children}
    </label>
  );
}

export function TextInput({
  value,
  onChange,
  placeholder,
  type = 'text',
  disabled
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
  disabled?: boolean;
}) {
  return (
    <input
      type={type}
      value={value}
      onChange={e => onChange(e.target.value)}
      placeholder={placeholder}
      disabled={disabled}
    />
  );
}

export function TextArea({
  value,
  onChange,
  rows = 3,
  placeholder,
  disabled
}: {
  value: string;
  onChange: (v: string) => void;
  rows?: number;
  placeholder?: string;
  disabled?: boolean;
}) {
  return (
    <textarea
      className="textarea"
      rows={rows}
      value={value}
      onChange={e => onChange(e.target.value)}
      placeholder={placeholder}
      disabled={disabled}
    />
  );
}

export function PartyFields({
  title,
  party,
  onChange,
  disabled
}: {
  title: string;
  party: PartyDetails;
  onChange: (p: PartyDetails) => void;
  disabled?: boolean;
}) {
  const set = (key: keyof PartyDetails, val: string) => onChange({ ...party, [key]: val });
  return (
    <div className="stack small-gap" style={{ background: '#f8fafc', padding: '1rem', borderRadius: '12px', border: '1px solid var(--border-color)' }}>
      <div className="item-title">{title}</div>
      <div className="field-row">
        <Field label="Full name">
          <TextInput value={party.name} onChange={v => set('name', v)} disabled={disabled} placeholder="Full legal name" />
        </Field>
        <Field label="Contact (phone / email)">
          <TextInput value={party.contact} onChange={v => set('contact', v)} disabled={disabled} placeholder="+91 …" />
        </Field>
      </div>
      <div className="field-row">
        <Field label="ID proof type">
          <select value={party.idType} onChange={e => set('idType', e.target.value)} disabled={disabled}>
            <option>Aadhaar</option>
            <option>PAN</option>
            <option>Passport</option>
            <option>Voter ID</option>
            <option>Driving Licence</option>
          </select>
        </Field>
        <Field label="ID number">
          <TextInput value={party.idNumber} onChange={v => set('idNumber', v)} disabled={disabled} />
        </Field>
      </div>
      <Field label="Address">
        <TextArea value={party.address} onChange={v => set('address', v)} disabled={disabled} placeholder="Complete postal address" />
      </Field>
    </div>
  );
}

export function StepProgress({ steps, current }: { steps: string[]; current: number }) {
  return (
    <div className="agreement-steps">
      {steps.map((s, i) => (
        <div key={s} className={`agreement-step ${i === current ? 'active' : ''} ${i < current ? 'done' : ''}`}>
          <span className="agreement-step-num">{i + 1}</span>
          <span className="agreement-step-label">{s}</span>
        </div>
      ))}
    </div>
  );
}
