import type { KundaliBala } from '@myvedicstar/contracts';

/**
 * Fixtures derived from the merged KUN-12 API contract (aprraju/myvedicstar `4217930`).
 *
 * `balaWithChestaWithheld` is the real day-one shape: the engine withholds Chesta, emits Dig as a placeholder zero
 * because the ascendant is not validated, and totals only the genuinely computed components. Dig is present in
 * `components` with the value 0 AND the state `placeholder`, which is exactly the case a naive renderer turns into a
 * computed zero.
 */

const withheldChesta = [{ path: 'shadbala.chesta', reason: 'rule-not-implemented' }];

/** The shipping shape: Chesta withheld, Dig placeholder, total partial by construction. */
export const balaWithChestaWithheld: KundaliBala = {
  rulesVersion: 'shadbala-2024.1',
  unit: 'rupas',
  complete: false,
  shadbala: [
    {
      planet: 'Sun',
      // Dig carries 0 because it is a placeholder, not because the Sun has no directional strength.
      components: { sthana: 1.42, dig: 0, kala: 1.88, naisargika: 0.42, drik: 0.15 },
      componentStates: {
        sthana: 'computed',
        dig: 'placeholder',
        kala: 'computed',
        naisargika: 'computed',
        drik: 'computed',
      },
      total: 3.87,
      requiredRupas: 5,
      ratioToThreshold: 0.774,
      componentsWithheld: ['chesta'],
      componentsInTotal: ['sthana', 'kala', 'naisargika', 'drik'],
      componentsExcludedFromTotal: ['dig', 'chesta'],
    },
  ],
  bhavaBala: [
    { house: 1, components: { adhipati: 1.1, dig: 0.4, drishti: 0 }, total: 1.5 },
    { house: 2, components: { adhipati: 0.8, dig: 0.3, drishti: 0 }, total: 1.1 },
  ],
  unsupported: withheldChesta,
};

/** A genuinely complete planet, to prove no caveat is printed when there is nothing to caveat. */
export const balaComplete: KundaliBala = {
  ...balaWithChestaWithheld,
  complete: true,
  shadbala: [
    {
      planet: 'Moon',
      components: { sthana: 1.5, dig: 0.9, kala: 1.2, chesta: 0.9, naisargika: 0.5, drik: 0.2 },
      componentStates: {
        sthana: 'computed',
        dig: 'computed',
        kala: 'computed',
        chesta: 'computed',
        naisargika: 'computed',
        drik: 'computed',
      },
      total: 5.2,
      requiredRupas: 5,
      ratioToThreshold: 1.04,
      componentsWithheld: [],
      componentsInTotal: ['sthana', 'dig', 'kala', 'chesta', 'naisargika', 'drik'],
      componentsExcludedFromTotal: [],
    },
  ],
  unsupported: [],
};

/** No required-rupas basis: no ratio is shown rather than a ratio of 1. */
const [sunWithChestaWithheld] = balaWithChestaWithheld.shadbala;
if (!sunWithChestaWithheld) throw new Error('fixture must contain the Sun row');

export const balaWithoutThreshold: KundaliBala = {
  ...balaWithChestaWithheld,
  shadbala: [{ ...sunWithChestaWithheld, requiredRupas: undefined, ratioToThreshold: undefined }],
};

/** A planet with no components at all: the section still renders, and says the breakdown is empty. */
export const balaEmptyPlanets: KundaliBala = {
  ...balaWithChestaWithheld,
  shadbala: [],
  bhavaBala: [],
  complete: false,
};

/** Every component withheld: the strongest form of \"this is not a Shadbala total\". */
export const balaAllWithheld: KundaliBala = {
  ...balaWithChestaWithheld,
  complete: false,
  shadbala: [
    {
      planet: 'Saturn',
      // Withheld components carry a shape value of 0 (never rendered): the contract requires every component that has
      // a value to have a state, which is precisely the guard that stops a shape zero being read as strength.
      components: { sthana: 0, dig: 0, kala: 0, chesta: 0, naisargika: 0, drik: 0 },
      componentStates: {
        sthana: 'withheld',
        dig: 'withheld',
        kala: 'withheld',
        chesta: 'withheld',
        naisargika: 'withheld',
        drik: 'withheld',
      },
      total: 0,
      componentsWithheld: ['sthana', 'dig', 'kala', 'chesta', 'naisargika', 'drik'],
      componentsInTotal: [],
      componentsExcludedFromTotal: ['sthana', 'dig', 'kala', 'chesta', 'naisargika', 'drik'],
    },
  ],
};

/**
 * Real Star API output (shadbala-classical-owner-confirmed-2, api#354) for V.P. Jain's published example chart
 * (13 Sep 1981 01:30 IST, Delhi), serialised by the API itself and trimmed to three planets and three houses.
 *
 * Mercury and Jupiter are within a degree of each other - a planetary war - so their Yuddha sub-part is withheld while
 * all six components are computed and counted; the houses they own (1, 4, 7, 10) are withheld and absent. The Sun is
 * complete. House 5's Drishti is negative: malefic aspects subtract.
 */
export const balaFromStarEngine: KundaliBala = {
  rulesVersion: 'shadbala-classical-owner-confirmed-2',
  unit: 'rupas',
  complete: false,
  shadbala: [
    {
      planet: 'Sun',
      components: {
        sthana: 2.6175111396492188,
        dig: 0.16705901097320258,
        kala: 0.7793509727056279,
        chesta: 0.5847444476884528,
        naisargika: 1,
        drik: 0.1879963219662164,
      },
      componentStates: {
        sthana: 'computed',
        dig: 'computed',
        kala: 'computed',
        chesta: 'computed',
        naisargika: 'computed',
        drik: 'computed',
      },
      total: 5.336661892982718,
      requiredRupas: 5,
      ratioToThreshold: 1.0673323785965436,
      componentsWithheld: [],
      componentsInTotal: ['sthana', 'dig', 'kala', 'chesta', 'naisargika', 'drik'],
      componentsExcludedFromTotal: [],
    },
    {
      planet: 'Mercury',
      components: {
        sthana: 3.717996488824478,
        dig: 0.5314332490373509,
        kala: 3.527100136044291,
        chesta: 0.40567191668355224,
        naisargika: 0.4285714285714285,
        drik: 0.07100973684938001,
      },
      componentStates: {
        sthana: 'computed',
        dig: 'computed',
        kala: 'computed',
        chesta: 'computed',
        naisargika: 'computed',
        drik: 'computed',
      },
      total: 8.68178295601048,
      requiredRupas: 7,
      ratioToThreshold: 1.2402547080014972,
      componentsWithheld: ['yuddha'],
      componentsInTotal: ['sthana', 'dig', 'kala', 'chesta', 'naisargika', 'drik'],
      componentsExcludedFromTotal: [],
    },
    {
      planet: 'Jupiter',
      components: {
        sthana: 2.548401626334301,
        dig: 0.5319772754360621,
        kala: 2.387545889537078,
        chesta: 0.13734393559097066,
        naisargika: 0.5714285714285714,
        drik: 0.07162176654793022,
      },
      componentStates: {
        sthana: 'computed',
        dig: 'computed',
        kala: 'computed',
        chesta: 'computed',
        naisargika: 'computed',
        drik: 'computed',
      },
      total: 6.248319064874913,
      requiredRupas: 6.5,
      ratioToThreshold: 0.961279856134602,
      componentsWithheld: ['yuddha'],
      componentsInTotal: ['sthana', 'dig', 'kala', 'chesta', 'naisargika', 'drik'],
      componentsExcludedFromTotal: [],
    },
  ],
  bhavaBala: [
    {
      house: 2,
      components: { adhipati: 5.832376292423538, dig: 0.16666666666666666, drishti: 0.16199136071367745 },
      total: 6.161034319803883,
    },
    {
      house: 3,
      components: { adhipati: 5.336661892982718, dig: 0.16666666666666666, drishti: 0.18770206373631446 },
      total: 5.691030623385699,
    },
    {
      house: 5,
      components: { adhipati: 7.625070720330993, dig: 0.3333333333333333, drishti: -0.12120181143775148 },
      total: 7.837202242226575,
    },
  ],
  unsupported: [
    { path: 'Yuddha', reason: 'requires-planetary-latitude' },
    { path: 'BhavaBala/1', reason: 'requires-planetary-latitude' },
    { path: 'BhavaBala/4', reason: 'requires-planetary-latitude' },
    { path: 'BhavaBala/7', reason: 'requires-planetary-latitude' },
    { path: 'BhavaBala/10', reason: 'requires-planetary-latitude' },
  ],
};

/** A complete planet with the full breakdown: sub-parts in virupas, rank and Ishta / Kashta Phala (synthetic). */
const [moonComplete] = balaComplete.shadbala;
if (!moonComplete) throw new Error('fixture must contain the Moon row');

export const balaWithBreakdown: KundaliBala = {
  ...balaComplete,
  shadbala: [
    {
      ...moonComplete,
      componentParts: {
        sthana: [
          { name: 'uchcha', virupas: 30 },
          { name: 'saptavargaja', virupas: 30 },
          { name: 'ojayugma', virupas: 15 },
          { name: 'kendradi', virupas: 15 },
          { name: 'drekkana', virupas: 0 },
        ],
        kala: [
          { name: 'natonnata', virupas: 12 },
          { name: 'paksha', virupas: 40 },
          { name: 'tribhaga', virupas: 0 },
          { name: 'abda', virupas: 0 },
          { name: 'masa', virupas: 0 },
          { name: 'vara', virupas: 0 },
          { name: 'hora', virupas: 0 },
          { name: 'ayana', virupas: 20 },
        ],
      },
      rank: 1,
      ishtaPhala: 31.62,
      kashtaPhala: 24.49,
    },
  ],
  bhavaBala: [
    { house: 1, components: { adhipati: 5.2, dig: 0.4, drishti: 0.1 }, total: 5.7, rank: 1 },
    { house: 2, components: { adhipati: 4.8, dig: 0.3, drishti: 0 }, total: 5.1, rank: 2 },
  ],
};
