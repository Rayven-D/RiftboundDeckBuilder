/** SPEC-005 OWN-170 (a) / Brief No Middle Dot B1 (H-1212): tab titles and the breadcrumb parser. */
import { APP_NAME, TITLE_SEP, pageTitle, titleParts } from './page-title';

describe('SPEC-005 OWN-170 (a) page titles (H-1212)', () => {
  it('OWN-170 (a): "<page> | Rift Builder", more parts joined by the same pipe, never a "·"', () => {
    expect(TITLE_SEP).toBe(' | ');
    expect(pageTitle('Kennen Tempo')).toBe('Kennen Tempo | Rift Builder');
    expect(pageTitle('Zoë', 'Collection')).toBe('Zoë | Collection | Rift Builder');
    expect(pageTitle()).toBe(APP_NAME);
    expect(pageTitle('', 'Decks')).toBe('Decks | Rift Builder');
    expect(pageTitle('Kennen Tempo')).not.toContain('·');
  });

  it('OWN-170 (a): titleParts drops the app name, so breadcrumbs still read "Home › Decks › Kennen Tempo"', () => {
    expect(titleParts('Kennen Tempo | Rift Builder')).toEqual(['Kennen Tempo']);
    expect(titleParts('Zoë | Collection | Rift Builder')).toEqual(['Zoë', 'Collection']);
    expect(titleParts('Rift Builder')).toEqual([]);
    expect(titleParts(pageTitle('A | B'))).toEqual(['A', 'B']);
  });
});
