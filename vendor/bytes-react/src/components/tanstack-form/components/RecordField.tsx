import { useEffect, useRef, useState } from 'react';
import dotenv from 'dotenv';

import { PlusLargeIcon } from '../../../../gen/icons';
import { cn } from '../../../lib';
import { Button } from '../../Button';
import { ConfirmDeleteIconButton } from '../../ConfirmDeleteIconButton';
import { Input } from '../../Input';
import { Label } from '../../Label';
import { useFieldContext, useStore } from '../hooks/form-context';
import { useStableKeyMapping } from '../hooks/form-helpers';
import { FieldErrors } from './shared/FieldErrors';

type RecordFieldProps = {
  entryLabel?: string;
  keyLabel?: string;
  keyPlaceholder?: string;
  valueLabel?: string;
  valuePlaceholder?: string;
  type?: 'text' | 'password';
  variant?: 'default' | 'borderless';
  disabled?: boolean;
  readOnly?: boolean;
  forbidAdd?: boolean;
  forbidRemove?: boolean;
  forbidModifyKeys?: boolean;
  forbidModifyKeysList?: string[];
};

export default function RecordField(props: RecordFieldProps) {
  const field = useFieldContext<Record<string, string>>();
  // Subscribe to the value: with the React Compiler on, reading fieldValue
  // inline is frozen by a memo keyed on the referentially stable `field`.
  const fieldValue = useStore(field.store, (s) => s.value);
  const isSubmitting = useStore(field.form.store, (state) => state.isSubmitting);
  const errors = useStore(field.form.store, (state) => reduceErrorRecord(field.name, state));
  const { entries, canAddEntry, updateKeyMapping } = useStableKeyMapping(fieldValue);

  return (
    <div className="w-full space-y-4">
      {entries.length > 0 && (
        <div
          className={cn('w-full', {
            'divide-separator1 border-separator1 divide-y rounded border':
              props.variant !== 'borderless',
            'space-y-3': props.variant === 'borderless',
          })}
        >
          {entries.map(({ id, key, value }) => (
            <RecordItem
              key={id}
              stableId={id}
              {...props}
              value={value}
              name={key}
              nameLabel={props.keyLabel || 'Key'}
              namePlaceholder={props.keyPlaceholder}
              valueLabel={props.valueLabel || 'Value'}
              disabled={props.disabled || isSubmitting}
              onKeyChange={updateKeyMapping}
              forbidModifyKeys={props.forbidModifyKeys || props.forbidModifyKeysList?.includes(key)}
            />
          ))}
        </div>
      )}
      <FieldErrors errors={errors} />
      {!props.forbidAdd && (
        <Button
          leftIcon={<PlusLargeIcon />}
          type="button"
          variant="secondary"
          size="sm"
          disabled={props.disabled || isSubmitting || !canAddEntry}
          onClick={() => {
            field.handleChange((previous) => ({ ...previous, '': '' }));
          }}
        >
          Add {props.entryLabel || 'entry'}
        </Button>
      )}
    </div>
  );
}

type RecordItemProps = {
  stableId: string;
  name: string;
  nameLabel: string;
  namePlaceholder?: string;
  value: string;
  valueLabel: string;
  valuePlaceholder?: string;
  type?: RecordFieldProps['type'];
  variant?: RecordFieldProps['variant'];
  disabled?: boolean;
  readOnly?: boolean;
  forbidAdd?: boolean;
  forbidRemove?: boolean;
  forbidModifyKeys?: boolean;
  onKeyChange: (oldKey: string, newKey: string) => void;
};

function RecordItem(props: RecordItemProps) {
  const field = useFieldContext<Record<string, string>>();
  const formKeyName = `${field.name}-${props.stableId}-key`;
  const formValueName = `${field.name}-${props.stableId}-value`;
  const [keyError, setKeyError] = useState<string | undefined>(undefined);

  const nameRef = useRef(props.name);

  // Update ref when name prop changes (e.g., from external updates)
  useEffect(() => {
    nameRef.current = props.name;
  }, [props.name]);

  const handleKeyChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const newName = event.target.value;
    field.handleChange((previous) => {
      if (newName === nameRef.current) {
        return previous;
      }
      if (newName && newName in previous) {
        setKeyError('Key already exists.');
        return previous;
      }
      if (newName && !/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(newName)) {
        setKeyError('Only letters, numbers, and underscores allowed.');
        return previous;
      }
      setKeyError(undefined);
      const previousValue = previous[nameRef.current];
      if (previousValue === undefined) {
        return previous;
      }
      const newRecord = {
        ...previous,
      };

      // prevents backspace from dissapearing the field
      newRecord[newName] = previousValue;
      if (newName !== nameRef.current) {
        delete newRecord[nameRef.current];
      }
      props.onKeyChange(nameRef.current, newName);
      nameRef.current = newName;
      return newRecord;
    });
  };

  const handlePasete = props.forbidAdd
    ? undefined
    : (event: React.ClipboardEvent<HTMLInputElement>) => {
        const pasteData = event.clipboardData.getData('text');
        const record = parseRecord(pasteData);
        if (record && Object.keys(record).length > 0) {
          event.preventDefault();
          field.handleChange((previous) => {
            delete previous[''];
            return {
              ...previous,
              ...record,
            };
          });
        }
      };

  return (
    <div
      className={cn('flex items-start gap-4 p-4', {
        'px-0 py-0': props.variant === 'borderless',
      })}
    >
      <div className="flex grow flex-col gap-2">
        <Label htmlFor={formKeyName}>{props.nameLabel}</Label>
        <Input
          id={formKeyName}
          name={formKeyName}
          type="text"
          value={props.name}
          onChange={handleKeyChange}
          onPaste={handlePasete}
          placeholder={props.namePlaceholder}
          disabled={props.disabled}
          readOnly={props.readOnly || props.forbidModifyKeys}
          tabIndex={props.forbidModifyKeys ? -1 : 0}
          autoComplete="off"
          className="text-xs"
        />
        <FieldErrors errors={keyError ? [keyError] : []} />
      </div>
      <div className="flex grow flex-col gap-2">
        <Label htmlFor={formValueName}>{props.valueLabel}</Label>
        <div
          className={cn('flex items-center gap-4', {
            'grid grid-cols-[1fr_28px]': !props.forbidRemove,
          })}
        >
          <Input
            id={formValueName}
            name={formValueName}
            type={props.type || 'text'}
            value={props.value}
            onChange={(event) =>
              field.handleChange((previous) => ({
                ...previous,
                [props.name]: event.target.value,
              }))
            }
            placeholder={props.valuePlaceholder}
            disabled={props.disabled}
            readOnly={props.readOnly}
            autoComplete="new-password nosave"
            className="text-xs"
          />
          {!props.forbidRemove && (
            <ConfirmDeleteIconButton
              label="Delete entry…"
              disabled={props.disabled}
              onDelete={() => {
                field.handleChange((previous) => {
                  const newRecord = { ...previous };
                  delete newRecord[props.name];
                  return newRecord;
                });
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
}

function parseRecord(text: string): Record<string, string> | null {
  try {
    const parsed = dotenv.parse(text);
    return parsed;
  } catch {
    return null;
  }
}

function reduceErrorRecord(fieldName: string, state: { errors: unknown[] }) {
  const errSet = new Set<string>();
  for (const errMap of state.errors) {
    if (typeof errMap !== 'object' || errMap === null) continue;
    if (!Object.keys(errMap).some((key) => key.startsWith(`${fieldName}.`))) continue;
    for (const value of Object.values(errMap)) {
      if (typeof value === 'string') {
        errSet.add(value);
      } else if (Array.isArray(value)) {
        for (const v of value) {
          if (typeof v === 'string') {
            errSet.add(v);
          } else if (
            typeof v === 'object' &&
            v !== null &&
            'message' in v &&
            typeof v.message === 'string'
          ) {
            errSet.add(v.message);
          }
        }
      }
    }
  }
  return Array.from(errSet);
}
