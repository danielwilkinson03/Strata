import { ERAS, firstTurn, LAST_START, type MatchRules, type World } from '@strata/engine';
import { plural } from '../text.ts';

/** Changes the rules of a new match. Two of them only make sense on a map of the real Earth. */
export function RulesPicker(props: {
  rules: MatchRules;
  world: World;
  turnLimit: number;
  onChange: (rules: MatchRules) => void;
}) {
  const { rules, turnLimit, onChange } = props;
  const change = (part: Partial<MatchRules>) => onChange({ ...rules, ...part });
  const row = (on: boolean, name: string, text: string, part: Partial<MatchRules>) => (
    <button type="button" className="row" aria-pressed={on} onClick={() => change(part)}>
      <strong>{name}</strong>
      <span>{text}</span>
    </button>
  );
  return (
    <>
      <fieldset>
        <legend>Start in</legend>
        <div className="civs">
          {ERAS.slice(0, LAST_START + 1).map((e, era) => (
            <button
              type="button"
              key={e.id}
              className="civ"
              aria-pressed={rules.era === era}
              onClick={() => change({ era })}
            >
              <strong>{e.name}</strong>
              <span>{plural(turnLimit - firstTurn({ era }, turnLimit) + 1, 'turn')} to play</span>
            </button>
          ))}
        </div>
        {rules.era > 0 && (
          <p className="note">
            Everyone starts with all earlier technologies, more Settlers, Workers and soldiers, gold, and
            culture for policies. New cities are larger and have some buildings already.
          </p>
        )}
      </fieldset>
      <fieldset>
        <legend>Match rules</legend>
        {row(rules.nukes, 'Nuclear weapons', 'Late in the match, anyone who learns how can make them', {
          nukes: !rules.nukes,
        })}
        {row(
          rules.crises,
          'Crises',
          'Some eras end in a plague, or with peoples on the move. Handling it well is rewarded',
          { crises: !rules.crises },
        )}
        {row(rules.raiders, 'More raiders', 'More camps, which send out raiders sooner and more often', {
          raiders: !rules.raiders,
        })}
        {row(
          rules.shuffled,
          'Shuffled technology tree',
          'Technologies trade places within their era. Everyone gets the same new tree and can see it',
          { shuffled: !rules.shuffled },
        )}
      </fieldset>
      {props.world.type === 'earth' && (
        <fieldset>
          <legend>The real Earth</legend>
          {row(
            rules.homes,
            'True starting places',
            'Japan starts in Japan and Brazil in Brazil. Less even, because Europe is crowded',
            { homes: !rules.homes },
          )}
          {row(
            rules.power,
            'Realistic power',
            'Countries are as strong in each era as in real history. Rome leads early on, and the United States and China are superpowers later',
            { power: !rules.power },
          )}
          {rules.power && (
            <p className="note warning">
              This isn’t fair, and isn’t meant to be: some countries are far stronger than others. The match
              does not count in the hall of fame.
            </p>
          )}
        </fieldset>
      )}
    </>
  );
}
