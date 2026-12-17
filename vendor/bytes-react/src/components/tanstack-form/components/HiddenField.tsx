import * as React from 'react';

import { useFieldContext, useStore } from '../hooks/form-context';

export default function HiddenField(props: React.InputHTMLAttributes<HTMLInputElement>) {
  const field = useFieldContext<string>();

  // Subscribe to the value. With the React Compiler on, reading it off the
  // field during render is frozen by a memo keyed on the stable `field`.
  const fieldValue = useStore(field.store, (s) => s.value);
  return (
    <input
      id={field.name}
      name={field.name}
      className="hidden"
      readOnly
      value={fieldValue === undefined ? '' : fieldValue}
      //   onChange={(event) => field.handleChange(event.target.value)}
      {...props}
    />
  );
}
