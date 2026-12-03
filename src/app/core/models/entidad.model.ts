/**
 * Contrato genérico para entidades serializables del dominio.
 */
export interface Entidad<TJSON> {
  readonly id: number | string;
  toJSON(): TJSON;
}
