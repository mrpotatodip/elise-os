// -----
// A module may refuse payment of an order with a message. The server and the
// terminal both ask its check, so both give the same answer (ADR 0024).
// -----
export type PaymentRefusal = { readonly code: string; readonly message: string };

export type PaymentCheck<Subject> = (subject: Subject) => PaymentRefusal | null;
