/** A long address goes on from its @ on a new line, so all of it can be read. */
export function Name({ text }: { text: string }) {
  const [start, end] = text.split(/(?=@)/);
  return (
    <span title={text} className="line-clamp-3 min-w-0 leading-5.5 wrap-anywhere md:leading-5">
      {start}
      <wbr />
      {end}
    </span>
  );
}
