/* The Go button: a submit button holding the wording and the placed Caret icon. */
import { CaretIcon } from './CaretIcon';

type Props = { children: string; weight?: 'strong' | 'calm'; scale?: 's' | 'm' | 'l'; caret?: boolean; disabled?: boolean; onAdvance?: () => void };
export function GoButton({ children, weight = 'strong', scale = 'm', caret = true, disabled = false, onAdvance }: Props) {
  return (
    <button type="submit" className="go-button" data-weight={weight} data-scale={scale} data-caret={String(caret)} disabled={disabled} onClick={onAdvance}>
      <span>{children}</span>
      <CaretIcon />
    </button>
  );
}
