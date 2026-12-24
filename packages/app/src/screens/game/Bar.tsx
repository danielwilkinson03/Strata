import { Progress } from '../../ui/Sheet.tsx';

/** One line in a set of meters. */
export const Bar = (props: { name: string; share: number; note: string }) => (
  <>
    <span>{props.name}</span>
    <Progress share={props.share} note={props.note} />
  </>
);
