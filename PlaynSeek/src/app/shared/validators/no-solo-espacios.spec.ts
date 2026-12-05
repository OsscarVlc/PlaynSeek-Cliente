import { FormControl } from '@angular/forms';
import { noSoloEspacios } from './no-solo-espacios';

describe('noSoloEspacios', () => {
  const validar = (valor: unknown) => noSoloEspacios()(new FormControl(valor));

  it('marca un texto que solo tiene espacios', () => {
    expect(validar('   ')).toEqual({ soloEspacios: true });
  });

  it('acepta texto con contenido aunque tenga espacios alrededor', () => {
    expect(validar('  Equipo  ')).toBeNull();
  });

  it('deja que required se encargue del valor vacio o nulo', () => {
    expect(validar('')).toBeNull();
    expect(validar(null)).toBeNull();
  });
});
