import { describe, expect, it } from 'vitest';
import { detectLanguage } from '@/lib/title-generator';

// Chat titles are generated "in <detected language>". The detector had no Italian, so an Italian question scored
// highest on the Lithuanian list ("per", ...) and the sidebar title came back in Lithuanian (live verification of
// the Italian legal site). Invented neutral questions only.
describe('title language detection', () => {
  it.each([
    'Qual è il termine per presentare la domanda e quali documenti servono per la richiesta?',
    'Come si calcola la scadenza quando il giorno finale cade di domenica?',
    'Che cosa succede se la richiesta viene presentata dopo la scadenza prevista?',
  ])('Italian question -> it: %s', (q) => {
    expect(detectLanguage(q)).toBe('it');
  });

  it('keeps English, Spanish and Lithuanian detection', () => {
    expect(detectLanguage('What is the deadline to file the request and which documents are needed?')).toBe('en');
    expect(detectLanguage('¿Cuál es el plazo para presentar la solicitud y qué documentos son necesarios?')).toBe('es');
    expect(detectLanguage('Kada yra terminas ir kokie dokumentai reikalingi prašymui pateikti?')).toBe('lt');
  });
});
