// Stand-in for the Cloud app's LinkTo, which links into dashboard pages (Next.js
// routing, project paths). Generated UI has no dashboard to link into, so a
// link renders as its label.
export function LinkTo(props: { linkInfo?: { label?: string; text?: string }; variant?: string }) {
  const info = props.linkInfo ?? {};
  return <span>{info.label ?? info.text ?? ''}</span>;
}
