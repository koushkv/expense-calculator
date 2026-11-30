import { useState } from 'react';
import { useStore } from '../lib/store';
import { closeVendorEditor, useUI } from '../lib/ui';
import { VENDOR_ROLES } from '../lib/defaults';
import { Sheet } from './ui/Sheet';
import { Button } from './ui/Button';
import { Field, Input, Textarea, useFieldId } from './ui/Field';
import { toast } from './ui/Toast';

export function VendorEditor() {
  const v = useUI((s) => s.vendorEditor);
  if (!v) return null;
  return <VendorForm key={v.key} id={v.id} />;
}

function VendorForm({ id }: { id?: string }) {
  const existing = useStore((s) => (id ? s.data.vendors.find((v) => v.id === id) : undefined));
  const [name, setName] = useState(existing?.name ?? '');
  const [phone, setPhone] = useState(existing?.phone ?? '');
  const [role, setRole] = useState(existing?.role ?? '');
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [error, setError] = useState<string>();
  const ids = { name: useFieldId(), phone: useFieldId(), role: useFieldId(), notes: useFieldId() };

  const save = () => {
    const n = name.trim();
    if (!n) return setError('Enter a name.');
    const clash = useStore
      .getState()
      .data.vendors.find((v) => !v.deleted && v.id !== id && v.name.trim().toLowerCase() === n.toLowerCase());
    if (clash) return setError('A vendor with this name already exists.');
    useStore.getState().saveVendor({ id, name: n, phone: phone.trim() || undefined, role: role.trim() || undefined, notes: notes.trim() || undefined });
    toast(existing ? 'Vendor updated' : 'Vendor added');
    closeVendorEditor();
  };

  return (
    <Sheet
      open
      onClose={closeVendorEditor}
      title={existing ? 'Edit vendor' : 'Add vendor'}
      size="sm"
      footer={
        <div className="flex gap-3">
          <Button block onClick={closeVendorEditor}>
            Cancel
          </Button>
          <Button block variant="primary" onClick={save}>
            Save
          </Button>
        </div>
      }
    >
      <form
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <Field label="Name" htmlFor={ids.name} error={error}>
          <Input id={ids.name} value={name} onChange={(e) => setName(e.target.value)} placeholder="Shop or person name" autoFocus data-autofocus="" />
        </Field>
        <Field label="Phone" htmlFor={ids.phone} optional>
          <Input id={ids.phone} type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Mobile number" />
        </Field>
        <Field label="Role" htmlFor={ids.role} optional>
          <Input id={ids.role} value={role} onChange={(e) => setRole(e.target.value)} list={`${ids.role}-list`} placeholder="e.g. Plumber, Hardware shop" />
          <datalist id={`${ids.role}-list`}>
            {VENDOR_ROLES.map((r) => (
              <option key={r} value={r} />
            ))}
          </datalist>
        </Field>
        <Field label="Notes" htmlFor={ids.notes} optional>
          <Textarea id={ids.notes} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Address, bank / UPI details, agreed rates…" rows={3} />
        </Field>
        <button type="submit" className="hidden" aria-hidden tabIndex={-1} />
      </form>
    </Sheet>
  );
}
