import type { LoadedConcept, LoadedAutopsy, LoadedDeepDive } from './content-loader';
import type { LoadedSymptom } from './symptoms/loader';
import { extractVsPairs, type VsPair } from './vs-pairs';
import {
  publishedAutopsies,
  publishedConcepts,
  publishedDeepDives,
  publishedSymptoms,
  publishedVsPairs,
} from './publication';

/**
 * Everything machine-facing exports may publish. `extractVsPairs` receives ALL concepts
 * (it needs both sides of a pair to compute its status), then the result is filtered.
 */
export function selectPublishableContent(input: {
  concepts: LoadedConcept[];
  autopsies: LoadedAutopsy[];
  symptoms: LoadedSymptom[];
  deepDives?: LoadedDeepDive[];
}): {
  concepts: LoadedConcept[];
  autopsies: LoadedAutopsy[];
  symptoms: LoadedSymptom[];
  vsPairs: VsPair[];
  deepDives: LoadedDeepDive[];
} {
  return {
    concepts: publishedConcepts(input.concepts),
    autopsies: publishedAutopsies(input.autopsies),
    symptoms: publishedSymptoms(input.symptoms),
    vsPairs: publishedVsPairs(extractVsPairs(input.concepts, input.autopsies)),
    deepDives: publishedDeepDives(input.deepDives ?? []),
  };
}
