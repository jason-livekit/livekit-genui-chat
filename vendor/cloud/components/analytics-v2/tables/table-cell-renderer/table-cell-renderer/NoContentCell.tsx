import { EmptyValue } from '@repo/bytes-react';

/** The default component to be used if there is not data for a table cell or scalar tile */
export function NoContentCell(props: { className?: string }) {
  return <EmptyValue className={props.className} />;
}
