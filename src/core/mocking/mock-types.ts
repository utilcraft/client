export interface MockRegistration<THandler> {
  id: string;
  handler: THandler;
  /** Per-registration enable flag; ignored when the registry is globally disabled. */
  enabled: boolean;
}

export interface MockRegistry<THandler> {
  readonly enabled: boolean;
  setEnabled(enabled: boolean): void;

  register(handler: THandler, id?: string): string;
  remove(id: string): boolean;
  get(id: string): THandler | undefined;
  getRegistration(id: string): MockRegistration<THandler> | undefined;
  enable(id: string): boolean;
  disable(id: string): boolean;
  listIds(): string[];
  reset(): void;
}
