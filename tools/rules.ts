import { DEFAULT_RULES, LAST_START, type MatchRules } from '@strata/engine';

/** Match rules written as words, such as `era=3,nukes=off,homes,power`. */
export function readRules(words = ''): MatchRules {
  const rules: MatchRules = { ...DEFAULT_RULES };
  for (const word of words.split(',').filter(Boolean)) {
    const [name, value = 'on'] = word.split('=') as [keyof MatchRules, string?];
    if (!(name in rules)) throw new Error(`No such match rule: ${name}`);
    if (name === 'era') {
      rules.era = Number(value);
      if (!(rules.era >= 0 && rules.era <= LAST_START)) throw new Error(`No match starts in era ${value}`);
    } else rules[name] = value === 'on';
  }
  return rules;
}
