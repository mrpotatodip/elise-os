export type Locks = { readonly request: <Value>(name: string, work: () => Promise<Value>) => Promise<Value> };
