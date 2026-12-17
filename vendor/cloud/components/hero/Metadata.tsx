import type { ReactNode } from 'react';
import { CopyToClipboard, ToggleTip } from '@repo/bytes-react';

/** A labeled row of fields. Column count follows the number of children at `@4xl`. */
export function Metadata(props: { children: ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-3 @xl:grid-cols-2 @4xl:auto-cols-fr @4xl:grid-flow-col">
      {props.children}
    </div>
  );
}

export function MetadataField(props: {
  label: string;
  description?: string;
  children: ReactNode;
  copyText?: string;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <FieldHeader label={props.label} description={props.description} />
      <div className="flex min-w-0 items-center gap-1.5">
        {typeof props.children === 'string' ? (
          <span className="ph-no-capture text-fg1 truncate text-sm">{props.children}</span>
        ) : (
          props.children
        )}
        {props.copyText ? (
          <CopyToClipboard className="text-fg4 shrink-0" textToCopy={props.copyText} />
        ) : null}
      </div>
    </div>
  );
}

function FieldHeader(props: { label: string; description?: string }) {
  return (
    <div className="text-group-heading ph-unmask flex items-center gap-1 font-semibold">
      {props.label}
      {props.description ? (
        <ToggleTip label={`About ${props.label.toLowerCase()}`}>{props.description}</ToggleTip>
      ) : null}
    </div>
  );
}
