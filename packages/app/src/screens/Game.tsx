import {
  type Action,
  type DistrictId,
  FAIRS,
  foreseeable,
  type GameEvent,
  isIdleCity,
  researchCost,
  TECHS,
  UNITS,
  type ViewCity,
} from '@strata/engine';
import type { MatchUpdate } from '@strata/match';
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useMatchSound } from '../audio/useSound.ts';
import { ChatButton, ChatSheet, Cheers, friendsIn } from '../chat/Chat.tsx';
import type { Chat } from '../chat/useChat.ts';
import { buildBook, type EntryId } from '../guide/book.ts';
import { newAge, newEra, newsSince, visit, wondersSince } from '../guide/recap.ts';
import { learned, readTips, saveTips, tipFor } from '../guide/tips.ts';
import { type LensId, lensOf, parkLens, plotLens } from '../map/lenses.ts';
import { MapView, type Selection } from '../map/MapView.ts';
import { targets } from '../map/reach.ts';
import { NightOffer, type SetNight } from '../online/Night.tsx';
import { audiences } from '../portraits/mood.ts';
import { settings, useSettings } from '../settings.ts';
import { finished } from '../story/board.ts';
import { StoryFilm } from '../story/Story.tsx';
import { shortTurn, signed, unitName, yearText } from '../text.ts';
import { feel } from '../touch.ts';
import { useBack } from '../ui/back.ts';
import { Icon, type IconName } from '../ui/Icon.tsx';
import { Amount, Progress } from '../ui/Sheet.tsx';
import { BookIndex, BookPage } from './Book.tsx';
import { CityCard, CitySheet, WonderSheet } from './CityPanel.tsx';
import { AdvisorButton, AdvisorSheet } from './game/Advisor.tsx';
import { AgeMoment } from './game/Ages.tsx';
import { AudienceMoment } from './game/Audience.tsx';
import { CampSheet } from './game/Camps.tsx';
import { ClimateSheet } from './game/Climate.tsx';
import { actionOf, ConfirmCard, type Intent, intend } from './game/Confirm.tsx';
import { Countdown } from './game/Countdown.tsx';
import { Country } from './game/Country.tsx';
import { CrisisMoment, CrisisSheet, crisisNews, homeless } from './game/Crises.tsx';
import { canPlotAt, firstPlot, PlotCard, type Plotting } from './game/Districts.tsx';
import { EndingSheet } from './game/Ending.tsx';
import { FairSheet } from './game/Fair.tsx';
import { HireSheet } from './game/Hire.tsx';
import { LeadSheet } from './game/Lead.tsx';
import { Legend, MapButton, MapViews, PinSheet, useNewPins } from './game/MapViews.tsx';
import { MomentSheet, Moments } from './game/Moments.tsx';
import { EraMoment, NewsSheet } from './game/News.tsx';
import { canParkAt, firstPark, ParkCard, type Parking } from './game/Parks.tsx';
import { PlaceSheet, Places } from './game/Places.tsx';
import { Research, studyPanel } from './game/Research.tsx';
import { Rivals } from './game/Rivals.tsx';
import { EndCheck, More, NightSheet } from './game/Small.tsx';
import { SocietySheet } from './game/Society.tsx';
import { Standing } from './game/Standing.tsx';
import {
  ageNeeds,
  aimNeeds,
  fairNeeds,
  heirNeeds,
  momentNeeds,
  needsOrders,
  type Panel,
  type Place,
  rivalNeeds,
  societyNeeds,
  studyTime,
} from './game/shared.ts';
import { Talk } from './game/Talk.tsx';
import { Pins, TileCard } from './game/TileCard.tsx';
import { GovernorsSheet, governorNeeds, RoleSheet } from './game/Towns.tsx';
import { RivalUnitCard, UnitCard } from './game/UnitCard.tsx';
import { undecided } from './game/undecided.ts';
import { WonderFilm } from './game/WonderFilm.tsx';
import { SettingsSheet } from './Settings.tsx';

interface Props {
  match: MatchUpdate;
  act: (turn: number, action: Action) => Promise<boolean>;
  onLeave: () => void;
  /** Missing in practice matches, where nobody is ever hurried. */
  onNight?: SetNight | undefined;
  /** Null in a practice match. */
  chat: Chat | null;
  openChat?: number | undefined;
}

export function Game({ match, act, onLeave, onNight, openChat, ...props }: Props) {
  const { view } = match;
  const chat = friendsIn(view).length ? props.chat : null;
  const { you } = view;
  useMatchSound(match.id, view, () => ({
    battles: map.current?.motion ?? false,
    wonders: map.current?.canFilm(wondersSince(view, view.turn - 1), view) ?? false,
  }));
  const here = match.here.includes(view.seat);
  /** Alone against bots there is nobody to hurry. */
  const nights = !!onNight && here && !view.ending && match.here.length > 1;
  const host = useRef<HTMLDivElement>(null);
  const map = useRef<MapView | null>(null);
  const seenTurn = useRef(0);
  const [selection, setSelection] = useState<Selection>({});
  /** An empty tile the player tapped to read about. */
  const [spot, setSpot] = useState<number | null>(null);
  const [panels, setPanels] = useState<Panel[]>([]);
  const [lens, setLens] = useState<LensId | null>(null);
  /** The next tap on the map says where a new mark goes. */
  const [placing, setPlacing] = useState(false);
  /** The district or national park the player is choosing a place for. */
  const [plotting, setPlotting] = useState<Plotting | Parking | null>(null);
  /** An order the player has pointed at. Nothing is sent before they confirm it. */
  const [intent, setIntent] = useState<Intent | null>(null);
  const [busy, setBusy] = useState(false);
  const prefs = useSettings();
  const warming = !!view.climate;
  const book = useMemo(() => buildBook(view.speed, warming, view.tree), [view.speed, warming, view.tree]);
  const { alive } = view.players[view.seat]!;
  /** Their country has just fallen, and everyone waits for them to choose a town to lead. */
  const choosing = !alive && !!you.lead && !you.confirmed;
  const locked = you.confirmed || !!view.ending || busy || !alive;

  const open = useCallback((panel: Panel) => setPanels((p) => [...p, panel]), []);
  const only = useCallback((panel: Panel) => setPanels([panel]), []);
  const close = useCallback(() => setPanels([]), []);
  const explain = useCallback((id: EntryId) => open({ at: 'entry', id }), [open]);

  const send = useCallback((action: Action) => act(view.turn, action), [act, view.turn]);

  const unit = view.units.find((u) => u.id === selection.unit);
  const city = view.cities.find((c) => c.id === selection.city);
  const mine = unit?.owner === view.seat ? unit : undefined;
  const asked =
    intent && mine?.id === intent.unit && mine.at === intent.at && view.turn === intent.turn && !locked
      ? intent
      : null;
  /** Where a selected unit or city stands. The card of an empty tile shows its marks itself. */
  const pinned = (unit ?? city)?.at;

  /** The unit that was selected before tapping a friendly tile, so it can still be sent there. */
  const [previous, setPrevious] = useState<string | null>(null);
  const deselect = useCallback(() => {
    setSelection({});
    setSpot(null);
    setPrevious(null);
  }, []);
  // Back first puts away what is selected, then leaves the match.
  useBack(() =>
    plotting
      ? setPlotting(null)
      : placing
        ? setPlacing(false)
        : asked
          ? setIntent(null)
          : unit || city || spot !== null
            ? deselect()
            : onLeave(),
  );

  // The map keeps one tap handler for its whole life, so it reads the latest state through this.
  const tap = useRef<(tile: number) => void>(() => {});
  tap.current = (tile) => {
    if (plotting) {
      if ('park' in plotting ? canParkAt(view, plotting, tile) : canPlotAt(view, plotting, tile)) {
        feel('pick');
        setPlotting({ ...plotting, at: tile });
      }
      return;
    }
    if (placing) {
      setPlacing(false);
      if (!locked) only({ at: 'pin', tile });
      return;
    }
    if (mine && !locked && tile !== mine.at) {
      const own =
        view.units.some((u) => u.owner === view.seat && u.at === tile) ||
        view.cities.some((c) => c.own && c.at === tile);
      if (!own) {
        const shoot = targets(view, mine).includes(tile);
        const how = !shoot ? 'move' : UNITS[mine.type].nuke ? 'nuke' : 'shoot';
        feel('pick');
        setIntent(intend(view, mine, { do: how, to: tile }));
        return;
      }
    }
    // Tapping the same place again steps through everything standing there.
    const here: Selection[] = [
      ...view.units.filter((u) => u.at === tile).map((u) => ({ unit: u.id })),
      ...view.cities.filter((c) => c.at === tile).map((c) => ({ city: c.id })),
    ];
    if (here.length > 1 && view.cities.some((c) => c.at === tile)) here.unshift(here.pop()!);
    // A district or park has a card of its own, which comes after everyone who stands there.
    const land = view.tiles[tile];
    const last = here.length > 0 && !!(land?.q || land?.pk) && !view.cities.some((c) => c.at === tile);
    const now = here.findIndex((s) => (s.unit ?? s.city) === (selection.unit ?? selection.city));
    feel('pick');
    if (last && now === here.length - 1) {
      deselect();
      setSpot(tile);
      return;
    }
    setIntent(null);
    setPrevious(mine && here.length ? mine.id : null);
    setSelection(here[(now + 1) % here.length] ?? {});
    // A second tap on empty land puts its card away again.
    setSpot(here.length || tile === spot ? null : tile);
  };

  const place = useRef<{ x: number; y: number; zoom: number; match: string } | null>(null);
  const [mapless, setMapless] = useState(false);
  const top = useRef<HTMLButtonElement>(null);
  const bottom = useRef<HTMLElement>(null);
  const speed = useRef<HTMLParagraphElement>(null);
  const params = useMemo(() => new URLSearchParams(location.search), []);
  const testing = params.has('test');
  /** Automatic checks want a map that stands still, except when they look at the films. */
  const frozen = testing && !params.has('film');
  useEffect(() => {
    let m: MapView;
    try {
      m = new MapView(
        host.current!,
        (tile) => tap.current(tile),
        match.id,
        testing ? 'test' : prefs.light ? 'light' : 'best',
      );
      setMapless(false);
    } catch (error) {
      // Without a map a player can still read the news, choose what to build and end the turn.
      console.warn('The map could not start', error);
      host.current?.replaceChildren();
      setMapless(true);
      return;
    }
    m.motion = !settings().calm && !frozen;
    // Automatic checks run on computers without a graphics chip, which need far longer than a phone.
    if (testing) m.filmWait = 60_000;
    m.onBeat = feel;
    m.setSky(settings().weather, settings().night);
    m.onSpeed = (text) => {
      if (speed.current) speed.current.textContent = text;
    };
    map.current = m;
    // A map that replaces another keeps looking at the same place. A fresh one has not been pointed anywhere.
    if (place.current?.match === match.id) m.place = place.current;
    else seenTurn.current = 0;
    if (testing)
      Object.assign(window, {
        strataTest: {
          screenOf: (t: number) => m.screenOf(t),
          view: () => latest.current,
          open: (id: string) => setSelection({ city: id }),
          look: (t: number) => m.centreOn(t),
          send: (a: Action) => sender.current(a),
        },
      });
    // The map is told how much the panels hide, so that it centres on the part in view.
    const watcher = new ResizeObserver(() => {
      const above = top.current;
      m.setInset(above ? above.offsetTop + above.offsetHeight : 0, bottom.current?.offsetHeight ?? 0);
    });
    watcher.observe(top.current!);
    watcher.observe(bottom.current!);
    return () => {
      watcher.disconnect();
      place.current = { ...m.place, match: match.id };
      m.destroy();
      map.current = null;
    };
  }, [match.id, prefs.light, testing, frozen]);
  useEffect(() => {
    if (map.current) map.current.motion = !prefs.calm && !frozen;
  }, [prefs.calm, frozen]);
  useEffect(() => map.current?.setSky(prefs.weather, prefs.night), [prefs.weather, prefs.night]);
  const sender = useRef(send);
  sender.current = send;
  const latest = useRef(view);
  latest.current = view;
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new map has to be shown the match again
  useEffect(
    () =>
      map.current?.show(view, {
        ...selection,
        ...(spot === null ? {} : { tile: spot }),
        ...(asked ? { plan: asked.order } : {}),
      }),
    [view, selection, spot, asked, prefs.light],
  );

  // A muted player's words stay hidden, wherever they write them.
  const pins = useMemo(
    () => view.pins.filter((p) => !props.chat?.muted.includes(p.by)),
    [view.pins, props.chat?.muted],
  );
  const freshPins = useNewPins(match.id, view.seat, pins, panels.at(-1)?.at === 'map');
  const drawn = useMemo(() => (lens ? lensOf(view, lens) : null), [view, lens]);
  const plots = useMemo(() => {
    const c = plotting && view.cities.find((o) => o.id === plotting.city);
    if (!plotting || !c?.own) return null;
    return 'park' in plotting
      ? parkLens(view, c, plotting.at)
      : plotLens(view, c, plotting.district, plotting.at);
  }, [view, plotting]);
  const shown = plots ?? drawn;
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new map has to be told again
  useEffect(() => map.current?.setLens(shown), [shown, match.id, prefs.light]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new map has to be told again
  useEffect(() => map.current?.setPins(pins), [pins, match.id, prefs.light]);

  const focus = useCallback((s: Selection, at: number) => {
    setPlotting(null);
    setIntent(null);
    setSelection(s);
    setSpot(null);
    setPrevious(null);
    map.current?.centreOn(at);
  }, []);
  const goTo = useCallback(
    (s: Selection, at: number) => {
      close();
      focus(s, at);
    },
    [close, focus],
  );

  /** Where Settlers were just told to found a city, to show that city once it is there. */
  const settling = useRef<number | null>(null);
  useEffect(() => {
    const born = settling.current !== null && view.cities.find((c) => c.own && c.at === settling.current);
    if (!born) return;
    settling.current = null;
    setSelection({ city: born.id });
  }, [view]);
  const confirm = (wanted: Intent) => {
    settling.current = wanted.order.do === 'found' ? wanted.at : null;
    setIntent(null);
    void send(actionOf(wanted));
  };

  const plot = useCallback(
    (c: ViewCity, district: DistrictId, start: boolean) => {
      close();
      focus({ city: c.id }, c.at);
      setPlotting({ city: c.id, district, start, at: firstPlot(view, c, district) });
    },
    [close, focus, view],
  );

  const park = useCallback(
    (c: ViewCity) => {
      close();
      focus({ city: c.id }, c.at);
      setPlotting(firstPark(view, c));
    },
    [close, focus, view],
  );

  // A new turn opens on whatever needs attention, with the news of what happened.
  useEffect(() => {
    if (seenTurn.current === view.turn) return;
    const first = seenTurn.current === 0;
    seenTurn.current = view.turn;
    setPlotting(null);
    const next = needsOrders(view)[0];
    const home = view.cities.find((c) => c.own) ?? view.units.find((u) => u.owner === view.seat);
    if (next) focus({ unit: next.id }, next.at);
    else if (first && home) focus({}, home.at);
    else deselect();
    const since = visit(match.id, view.turn);
    const era = newEra(view, since);
    const opening: Panel[] = [];
    if (view.ending) opening.push({ at: 'ending' });
    else if (!view.players[view.seat]!.alive) {
      const asks = (e: GameEvent) =>
        e.turn >= since && ((e.type === 'eliminated' && e.seat === view.seat) || e.type === 'lead-failed');
      if (first || view.you.events.some(asks)) opening.push({ at: 'lead' });
    } else {
      if (view.you.events.some((e) => e.turn >= since && e.type === 'town-lead' && e.seat === view.seat))
        opening.push({ at: 'lead' });
      // Being away for one turn is normal play. More than that deserves a proper catch-up.
      if (view.turn - since > 1) opening.push({ at: 'news', since, away: true });
      if (view.you.events.some((e) => e.type === 'dilemma' && e.turn >= since) && momentNeeds(view))
        opening.push({ at: 'moment' });
      const crisis = crisisNews(view, since);
      if (crisis) opening.push(crisis.type === 'crisis' ? { at: 'crises', opened: true } : { at: 'crisis' });
      const finished = wondersSince(view, since);
      if (finished.length) opening.push({ at: 'wonder', ids: finished });
      const rulers = audiences(view, since);
      if (rulers.length) opening.push({ at: 'audience', all: rulers });
      if (newAge(view, since)) opening.push({ at: 'age' });
      // Last, because the era screen covers everything else until it is closed.
      if (era !== null) opening.push({ at: 'era', era });
    }
    setPanels(opening);
  }, [view, focus, deselect, match.id]);
  // The last turn of a match ends it without starting a new one.
  const over = !!view.ending;
  useEffect(() => {
    if (over) setPanels([{ at: 'ending' }]);
  }, [over]);
  // After the panels a turn opens with, so that it lies on top of them.
  useEffect(() => {
    if (openChat) setPanels((p) => [...p.filter((o) => o.at !== 'chat'), { at: 'chat' }]);
  }, [openChat]);

  // What the player does now is on the map already, so only the turn that ended is news.
  const news = useMemo(
    () => newsSince(view, view.turn - 1).flatMap((t) => (t.turn < view.turn ? t.items : [])),
    [view],
  );
  const [read, setRead] = useState(0);
  const showNews = news.length > 0 && read !== view.turn && !panels.length && !plotting && !view.ending;

  const idle = needsOrders(view);
  const idleCity = view.cities.find((c) => isIdleCity(view, c));
  const others = idle.filter((u) => u.id !== mine?.id);
  /** Offers, votes and idle spies the player has been shown this turn. */
  const [looked, setLooked] = useState<{ turn: number; at: string[] }>({ turn: 0, at: [] });
  const waiting = match.waitingFor.filter((s) => s !== view.seat).map((s) => view.players[s]!.name);

  const end = async () => {
    close();
    setPlotting(null);
    setBusy(true);
    await send({ type: 'confirm' });
    setBusy(false);
  };
  const calling = societyNeeds(view);
  const talks = rivalNeeds(view, looked.turn === view.turn ? looked.at : []);
  const seen = (key: string) =>
    setLooked((l) => ({ turn: view.turn, at: [...(l.turn === view.turn ? l.at : []), key] }));
  const answer = () => {
    if (!talks) return;
    seen(talks.key);
    only(talks.panel);
  };
  const aims = aimNeeds(view) && !(looked.turn === view.turn && looked.at.includes('aims'));
  const heirs = heirNeeds(view) && !(looked.turn === view.turn && looked.at.includes('heir'));
  const age = ageNeeds(view) && !(looked.turn === view.turn && looked.at.includes('age'));
  const moment = momentNeeds(view) && !(looked.turn === view.turn && looked.at.includes('moment'));
  const offices = governorNeeds(view) && !(looked.turn === view.turn && looked.at.includes('governors'));
  const fair = fairNeeds(view) && !(looked.turn === view.turn && looked.at.includes('fair'));
  const homes = homeless(view).length > 0 && !(looked.turn === view.turn && looked.at.includes('homes'));
  /** A town is chosen, and that can still be changed. */
  const rethink = !alive && !!you.lead?.open && you.plan.lead !== null;
  const next = ((): { text: string; primary?: boolean; go?: () => void } => {
    if (view.ending) return { text: 'Final scores', go: () => only({ at: 'ending' }) };
    if (!alive) {
      if (!you.lead) return { text: 'Leave match', go: onLeave };
      const town = { text: 'Lead a town', go: () => only({ at: 'lead' }) };
      if (choosing) return you.plan.lead === null ? town : { text: 'End turn', primary: true, go: end };
      if (you.lead.open && you.plan.lead === null) return town;
    }
    if (you.confirmed) return { text: waiting.length ? `Waiting for ${waiting.join(', ')}` : 'Ending turn…' };
    if (!you.research && you.choices.length)
      return { text: 'Choose research', go: () => only({ at: 'research' }) };
    if (idleCity)
      return {
        text: 'Choose production',
        go: () => {
          focus({ city: idleCity.id }, idleCity.at);
          only({ at: 'production', city: idleCity.id });
        },
      };
    // Before anything that may be left waiting, because this has a last turn.
    if (heirs)
      return {
        text: 'Choose a successor',
        go: () => {
          seen('heir');
          only({ at: 'country', tab: 'strengths' });
        },
      };
    if (age)
      return {
        text: 'Choose a focus',
        go: () => {
          seen('age');
          only({ at: 'country', tab: 'age' });
        },
      };
    if (moment)
      return {
        text: 'Answer an event',
        go: () => {
          seen('moment');
          only({ at: 'moment' });
        },
      };
    if (homes)
      return {
        text: 'Offer a home',
        go: () => {
          seen('homes');
          only({ at: 'crises' });
        },
      };
    if (calling) return { text: calling.text, go: () => only({ at: 'society', tab: calling.tab }) };
    if (talks) return { text: talks.text, go: answer };
    if (aims)
      return {
        text: 'Choose a goal',
        go: () => {
          seen('aims');
          only({ at: 'country', tab: 'goals' });
        },
      };
    if (offices)
      return {
        text: 'Send a governor',
        go: () => {
          seen('governors');
          only({ at: 'governors' });
        },
      };
    if (fair)
      return {
        text: FAIRS[view.fairs.now!.fair].kind === 'games' ? 'Join the Games' : 'Join the fair',
        go: () => {
          seen('fair');
          only({ at: 'fair' });
        },
      };
    const unitNext = others[0] ?? idle[0];
    if (unitNext) return { text: 'Next unit', go: () => focus({ unit: unitNext.id }, unitNext.at) };
    return { text: 'End turn', primary: true, go: end };
  })();
  const canEnd = (choosing ? !busy : !locked) && !asked && next.text !== 'End turn';

  const [tipsRead, setTipsRead] = useState(readTips);
  const now = { view, unit: mine, city, ready: next.text === 'End turn' };
  const known = prefs.tips ? learned(now, tipsRead) : [];
  useEffect(() => {
    if (!known.length) return;
    const all = [...tipsRead, ...known];
    saveTips(all);
    setTipsRead(all);
  });
  const tip = prefs.tips && !panels.length ? tipFor(now, [...tipsRead, ...known]) : undefined;
  const gotIt = (id: string) => {
    saveTips([...tipsRead, id]);
    setTipsRead([...tipsRead, id]);
  };

  /** A film needs the map, so without one, or without movement, a finished wonder only gets its page. */
  const newest = panels.at(-1);
  const [unfilmed, setUnfilmed] = useState<Panel | null>(null);
  const film =
    newest?.at === 'wonder' && newest !== unfilmed && map.current?.canFilm(newest.ids) ? newest : null;

  const ended = useMemo(() => finished(view), [view]);
  const telling = newest?.at === 'story' && !!ended;

  const show = (panel: Panel, i: number): ReactNode => {
    const place: Place & { key: number } = {
      key: i,
      onClose: close,
      onBack: i > 0 ? () => setPanels((p) => p.slice(0, i)) : undefined,
      covered: i < panels.length - 1,
      open,
    };
    const { key, ...rest } = place;
    switch (panel.at) {
      case 'research':
        return <Research key={key} {...rest} {...{ view, book, locked, send }} />;
      case 'production': {
        const c = view.cities.find((o) => o.id === panel.city);
        return c?.own ? (
          <CitySheet
            key={key}
            {...rest}
            {...{ view, locked, send }}
            city={{ ...c, own: c.own }}
            first={panel.tab ?? 'build'}
            canFilm={(id) => map.current?.canFilm([id]) ?? false}
            onPlot={(district, start) => plot(c, district, start)}
            onPark={() => park(c)}
          />
        ) : null;
      }
      case 'wonder':
        return (
          <WonderSheet
            key={key}
            {...rest}
            ids={panel.ids}
            // Closing the story leaves the news of the turns the player missed.
            onClose={() => setPanels((p) => p.slice(0, i))}
            onBack={undefined}
          />
        );
      case 'country':
        return (
          <Country key={key} {...rest} {...{ view, locked, send }} go={goTo} first={panel.tab ?? 'cities'} />
        );
      case 'rivals':
        return (
          <Rivals
            key={key}
            {...rest}
            {...{ view, locked, send }}
            first={panel.tab ?? 'countries'}
            go={(at) => {
              close();
              map.current?.centreOn(at);
            }}
          />
        );
      case 'talk':
        return (
          <Talk
            key={key}
            {...rest}
            {...{ view, locked, send }}
            seat={panel.seat}
            onClose={panel.extra ? () => setPanels((p) => p.slice(0, i)) : close}
          />
        );
      case 'standing':
        return <Standing key={key} {...rest} {...{ view, locked, send }} seat={panel.seat} />;
      case 'chat':
        return chat ? (
          <ChatSheet
            key={key}
            {...rest}
            {...{ view, chat }}
            {...(panel.to === undefined ? {} : { first: panel.to })}
          />
        ) : null;
      case 'society':
        return <SocietySheet key={key} {...rest} {...{ view, locked, send }} first={panel.tab ?? 'rule'} />;
      case 'more':
        return <More key={key} {...rest} {...{ match, onLeave }} nights={nights} />;
      case 'advisor':
        return (
          <AdvisorSheet
            key={key}
            {...rest}
            {...{ view, locked, send }}
            about={panel.about}
            show={goTo}
            ask={(id, order) => {
              const u = view.units.find((o) => o.id === id);
              if (u) setIntent(intend(view, u, order));
            }}
            onPlot={(c, district) => plot(c, district, true)}
          />
        );
      case 'map':
        return (
          <MapViews
            key={key}
            {...rest}
            {...{ view, pins, lens, locked }}
            onLens={(id) => {
              setLens(id);
              close();
            }}
            onPlace={() => {
              close();
              deselect();
              setPlacing(true);
            }}
            go={(at) => {
              goTo({}, at);
              setSpot(at);
            }}
          />
        );
      case 'pin':
        return <PinSheet key={key} {...rest} {...{ view, locked, send }} at={panel.tile} />;
      case 'night':
        return onNight ? <NightSheet key={key} {...rest} {...{ match, onNight }} /> : null;
      case 'moment':
        return (
          <MomentSheet
            key={key}
            {...rest}
            {...{ view, locked, send }}
            // The news of the turns the player missed may lie underneath.
            onClose={() => setPanels((p) => p.slice(0, i))}
          />
        );
      case 'moments':
        return <Moments key={key} {...rest} view={view} />;
      case 'fair':
        return <FairSheet key={key} {...rest} {...{ view, locked, send }} />;
      case 'crises':
        return (
          <CrisisSheet
            key={key}
            {...rest}
            {...{ view, locked, send }}
            // The news of the turns the player missed may lie underneath.
            onClose={panel.opened ? () => setPanels((p) => p.slice(0, i)) : close}
            show={(what, at) => {
              close();
              focus(what, at);
            }}
          />
        );
      case 'crisis':
        return (
          <CrisisMoment
            key={key}
            view={view}
            onClose={() => setPanels((p) => p.slice(0, i))}
            onMore={() => setPanels((p) => [...p.slice(0, i), { at: 'crises' }])}
          />
        );
      case 'climate':
        return (
          <ClimateSheet
            key={key}
            {...rest}
            view={view}
            onMap={() => {
              setLens('sea');
              close();
            }}
          />
        );
      case 'places':
        return <Places key={key} {...rest} view={view} />;
      case 'place':
        return (
          <PlaceSheet
            key={key}
            {...rest}
            {...{ view, locked, send }}
            id={panel.id}
            go={(at) => {
              close();
              map.current?.centreOn(at);
            }}
          />
        );
      case 'camp':
        return <CampSheet key={key} {...rest} {...{ view, locked, send }} at={panel.tile} />;
      case 'hire': {
        const c = view.cities.find((o) => o.id === panel.city);
        return c?.own ? <HireSheet key={key} {...rest} {...{ view, locked, send }} city={c} /> : null;
      }
      case 'role': {
        const c = view.cities.find((o) => o.id === panel.city);
        return c?.own ? (
          <RoleSheet key={key} {...rest} {...{ view, locked, send }} city={{ ...c, own: c.own }} />
        ) : null;
      }
      case 'governors':
        return (
          <GovernorsSheet
            key={key}
            {...rest}
            {...{ view, locked, send }}
            city={view.cities.find((c) => c.own && c.id === panel.city)}
          />
        );
      case 'news':
        return (
          <NewsSheet
            key={key}
            {...rest}
            view={view}
            since={panel.since}
            away={panel.away ?? false}
            go={(at) => goTo({}, at)}
            chat={chat}
          />
        );
      case 'era':
        return (
          <EraMoment key={key} era={panel.era} book={book} onClose={() => setPanels((p) => p.slice(0, i))} />
        );
      case 'audience':
        return (
          <AudienceMoment
            key={key}
            view={view}
            all={panel.all}
            covered={rest.covered}
            onNext={(talk) =>
              setPanels((p) => [
                ...p.slice(0, i),
                ...(panel.all.length > 1 ? [{ at: 'audience' as const, all: panel.all.slice(1) }] : []),
                ...(talk ? [{ at: 'talk' as const, seat: panel.all[0]!.seat, extra: true }] : []),
              ])
            }
          />
        );
      case 'age':
        return (
          <AgeMoment
            key={key}
            view={view}
            onClose={() => setPanels((p) => p.slice(0, i))}
            onChoose={() => setPanels((p) => [...p.slice(0, i), { at: 'country', tab: 'age' }])}
          />
        );
      case 'book':
        return <BookIndex key={key} {...rest} book={book} open={explain} />;
      case 'entry': {
        const [kind, id] = panel.id.split(':');
        const study =
          kind === 'tech' && id && Object.hasOwn(TECHS, id)
            ? studyPanel(view, id as keyof typeof TECHS, locked, send, close)
            : {};
        return <BookPage key={key} {...rest} {...study} book={book} id={panel.id} open={explain} />;
      }
      case 'settings':
        return <SettingsSheet key={key} {...rest} onTipsReset={() => setTipsRead([])} />;
      case 'end':
        return <EndCheck key={key} {...rest} view={view} onEnd={end} />;
      case 'ending':
        return view.ending ? <EndingSheet key={key} {...rest} view={view} onLeave={onLeave} /> : null;
      case 'story':
        // Drawn below, over everything else.
        return null;
      case 'lead':
        return <LeadSheet key={key} {...rest} {...{ view, busy, send, onLeave }} onEnd={end} />;
    }
  };

  const dock = (icon: IconName, name: string, panel: Panel, alert = false) => (
    <button type="button" data-hint={panel.at} data-alert={alert || undefined} onClick={() => only(panel)}>
      <Icon name={icon} size={22} />
      {name}
    </button>
  );
  const offers =
    !!talks ||
    view.players.some(
      (p) =>
        (p.offersPeace && p.atWar && !you.plan.peace.includes(p.seat)) ||
        (p.proposal && p.alive && you.plan.accept[p.seat] === undefined),
    );

  return (
    <div className="game">
      {tip?.hint && !panels.length && (
        <style>{`[data-hint="${tip.hint}"]{outline:3px solid var(--gold);outline-offset:2px;animation:hint 1.4s infinite}`}</style>
      )}
      <div className="map" ref={host} />
      <div className="over">
        <header className="top">
          <div className="when">
            <strong>{yearText(view.year)}</strong>
            <span>
              {shortTurn(view.turn, foreseeable(view.wins) ? view.turnLimit : 0)}
              {match.deadline !== null && !view.ending && (
                <>
                  {' · '}
                  <Countdown deadline={match.deadline} /> left
                </>
              )}
            </span>
          </div>
          <Amount
            icon="gold"
            label="gold, and the change each turn"
            value={
              <>
                {Math.floor(you.gold)}
                <small data-bad={you.income.gold < 0 || undefined}>
                  {signed(Math.round(you.income.gold))}
                </small>
              </>
            }
          />
          <Amount icon="science" label="science a turn" value={signed(Math.round(you.income.science))} />
          <Amount icon="culture" label="culture a turn" value={signed(Math.round(you.income.culture))} />
        </header>
        <div className="tops">
          <button
            type="button"
            ref={top}
            className="research"
            data-hint="research"
            onClick={() => only({ at: 'research' })}
          >
            {you.research ? (
              <>
                <span>
                  {TECHS[you.research].name}
                  {you.goal && you.goal !== you.research && <small> towards {TECHS[you.goal].name}</small>}
                </span>
                <Progress
                  share={(you.progress[you.research] ?? 0) / researchCost(you.research, view.speed)}
                  note={studyTime(
                    view,
                    researchCost(you.research, view.speed),
                    you.progress[you.research] ?? 0,
                  )}
                />
              </>
            ) : (
              <span>{you.choices.length ? 'No research chosen' : 'All research complete'}</span>
            )}
          </button>
          {alive && !view.ending && <AdvisorButton onOpen={() => only({ at: 'advisor' })} />}
          <MapButton on={!!lens} fresh={freshPins} onOpen={() => only({ at: 'map' })} />
          {chat && <ChatButton {...{ chat, view }} onOpen={() => only({ at: 'chat' })} />}
        </div>
        {drawn && !plots && <Legend lens={drawn} onOff={() => setLens(null)} />}

        {nights && match.night?.asked.includes(view.seat) && (
          <section className="news offer" role="status">
            <NightOffer night={match.night} names={view.players.map((p) => p.name)} onNight={onNight} />
          </section>
        )}
        {mapless && (
          <p className="speed">
            This phone could not start the 3D map. You can still play your turn. Reopening the app may help.
          </p>
        )}
        {prefs.speed && (
          <p className="speed" ref={speed}>
            Move the map to measure
          </p>
        )}
        {showNews && (
          <section className="news">
            <header>
              <h3>Since last turn</h3>
              <button
                type="button"
                className="icon"
                aria-label="Close news"
                onClick={() => setRead(view.turn)}
              >
                ×
              </button>
            </header>
            <ul>
              {news.slice(0, 3).map((n, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: news never reorders within a turn
                <li key={i} data-tone={n.tone}>
                  <button
                    type="button"
                    disabled={n.at === undefined}
                    onClick={() =>
                      n.place ? only({ at: 'place', id: n.place }) : map.current?.centreOn(n.at!)
                    }
                  >
                    {n.text}
                  </button>
                  {chat && n.topic && <Cheers topic={n.topic} chat={chat} view={view} />}
                </li>
              ))}
            </ul>
            <footer>
              {news.length > 3 && (
                <button
                  type="button"
                  className="more"
                  onClick={() => only({ at: 'news', since: view.turn - 1 })}
                >
                  {news.length - 3} more
                </button>
              )}
              {map.current?.canReplay && (
                <button type="button" className="more" onClick={() => map.current?.replay()}>
                  Watch again
                </button>
              )}
            </footer>
          </section>
        )}
      </div>

      <footer className="bottom" ref={bottom}>
        {plotting &&
          ('park' in plotting ? (
            <ParkCard
              {...{ view, locked, send, explain }}
              parking={plotting}
              onClose={() => setPlotting(null)}
            />
          ) : (
            <PlotCard {...{ view, plotting, locked, send, explain }} onClose={() => setPlotting(null)} />
          ))}
        {placing && (
          <section className="card placing" role="status">
            <p>Tap the place on the map for your mark.</p>
            <button type="button" onClick={() => setPlacing(false)}>
              Cancel
            </button>
          </section>
        )}
        {tip && !plotting && (
          <aside className="tip" aria-live="polite">
            <p>{typeof tip.text === 'string' ? tip.text : tip.text(now)}</p>
            <button type="button" onClick={() => gotIt(tip.id)}>
              Got it
            </button>
          </aside>
        )}
        {pinned !== undefined && pins.some((p) => p.at === pinned) && (
          <section className="card">
            <Pins {...{ view, pins, locked }} at={pinned} open={only} />
          </section>
        )}
        {mine && asked && (
          <ConfirmCard
            {...{ view, locked, send, explain }}
            unit={mine}
            intent={asked}
            onConfirm={() => confirm(asked)}
            onClose={() => setIntent(null)}
          />
        )}
        {mine && !asked && !view.ending && (
          <UnitCard
            key={mine.id}
            {...{ view, locked, send, explain }}
            unit={mine}
            select={(u) => focus({ unit: u.id }, u.at)}
            ask={(order) => setIntent(intend(view, mine, order))}
            onClose={deselect}
          />
        )}
        {unit && !mine && (
          <RivalUnitCard {...{ view, unit, locked, send, explain }} open={only} onClose={deselect} />
        )}
        {city && !plotting && (
          <CityCard
            {...{ view, city, locked, send, explain }}
            onOpen={(tab) => only({ at: 'production', city: city.id, tab })}
            onHire={() => only({ at: 'hire', city: city.id })}
            onRole={() => only({ at: 'role', city: city.id })}
            onPlot={(district) => plot(city, district, false)}
            onPark={() => park(city)}
            onClose={deselect}
          />
        )}
        {spot !== null && !unit && !city && (
          <TileCard {...{ view, pins, locked, explain }} at={spot} open={only} onClose={deselect} />
        )}
        {((previous && previous !== unit?.id && (unit || city) && !locked) || canEnd || rethink) && (
          <div className="end">
            {previous && previous !== unit?.id && (unit || city) && !locked && (
              <button
                type="button"
                className="chip"
                onClick={() => {
                  const to = (unit ?? city)!.at;
                  const u = view.units.find((o) => o.id === previous);
                  if (!u) return;
                  focus({ unit: u.id }, u.at);
                  setIntent(intend(view, u, { do: 'move', to }));
                }}
              >
                Send {unitName(view.units.find((u) => u.id === previous) ?? { type: 'warrior' })} here
              </button>
            )}
            {rethink && (
              <button type="button" className="chip last" onClick={() => only({ at: 'lead' })}>
                Choose another town
              </button>
            )}
            {canEnd && (
              <button
                type="button"
                className="chip last"
                onClick={() => (prefs.askEnd && undecided(view).length ? only({ at: 'end' }) : void end())}
              >
                End turn now
              </button>
            )}
          </div>
        )}
        <nav className="dock" aria-label="Match">
          {dock(
            'country',
            'Country',
            { at: 'country' },
            (aimNeeds(view) || heirNeeds(view) || ageNeeds(view)) && !locked,
          )}
          {dock('culture', 'Culture', { at: 'society' }, !!calling && !locked)}
          {dock('rivals', 'Rivals', { at: 'rivals' }, offers)}
          {dock(
            'more',
            'More',
            { at: 'more' },
            (momentNeeds(view) || fairNeeds(view) || homeless(view).length > 0) && !locked,
          )}
          <button
            type="button"
            className={next.primary ? 'next primary' : 'next'}
            data-hint="next"
            disabled={!next.go || busy || (!!asked && next.primary)}
            onClick={next.go}
          >
            {next.text}
          </button>
        </nav>
      </footer>

      {/* Sheets under a film stay as they are, to come back to. */}
      <div hidden={!!film || telling}>{panels.map((p, i) => (p === film ? null : show(p, i)))}</div>
      {telling && ended && <StoryFilm film={ended} onDone={() => setPanels((p) => p.slice(0, -1))} />}
      {film && map.current && (
        <WonderFilm
          key={film.ids.join()}
          map={map.current}
          view={view}
          ids={film.ids}
          onDone={() => setPanels((p) => p.slice(0, -1))}
          onFail={() => setUnfilmed(film)}
        />
      )}
    </div>
  );
}
