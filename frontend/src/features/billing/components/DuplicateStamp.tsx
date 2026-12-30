/** Printed at the top of a closed bill that is printed again, so an old paid bill cannot be passed off as a new one. */
export default function DuplicateStamp({ copy }: { copy: number | null | undefined }) {
  return (
    <div data-testid="duplicate-stamp" style={{ textAlign: 'center', fontWeight: 800, fontSize: 14, letterSpacing: '.15em', color: '#000', border: '2px solid #000', padding: '4px 0', margin: '8px 12px' }}>
      DUPLICATE{copy ? ` · COPY ${copy}` : ''}
    </div>
  );
}
