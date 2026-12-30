import { z } from "zod";

export const PARTY_PAGE_SIZE = 50;

const TextSchema = z.string().trim().min(1);
export const PartyKindSchema = z.enum(["person", "organisation"]);
const RelationshipKindSchema = z.enum(["contact_for", "works_for"]);

export const ContactBodySchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("phone"), value: z.string().trim().regex(/\d/u, "A phone number has digits") }),
  z.object({ kind: z.literal("email"), value: z.email() }),
]);

export const AddressBodySchema = z.object({
  line1: TextSchema,
  line2: TextSchema.nullable().default(null),
  city: TextSchema.nullable().default(null),
  province: TextSchema.nullable().default(null),
  postalCode: TextSchema.nullable().default(null),
  country: TextSchema.nullable().default(null),
});

export const TaxIdBodySchema = z.object({
  kind: z.enum(["tin", "senior", "pwd"]),
  number: z
    .string()
    .trim()
    .regex(/[\da-z]/iu, "An ID number has letters or digits"),
});

const newPartyFields = {
  name: TextSchema,
  contacts: z.array(ContactBodySchema).default([]),
  addresses: z.array(AddressBodySchema).default([]),
  taxIds: z.array(TaxIdBodySchema).default([]),
  customer: z.boolean().default(false),
};

export const CreatePartyBodySchema = z.discriminatedUnion("kind", [
  z.strictObject({
    kind: z.literal("person"),
    ...newPartyFields,
    givenName: TextSchema.nullable().default(null),
    familyName: TextSchema.nullable().default(null),
    birthDate: z.iso.date().nullable().default(null),
  }),
  z.strictObject({
    kind: z.literal("organisation"),
    ...newPartyFields,
    legalName: TextSchema.nullable().default(null),
    tradeName: TextSchema.nullable().default(null),
  }),
]);

export const UpdatePartyBodySchema = z
  .strictObject({
    name: TextSchema.optional(),
    archived: z.boolean().optional(),
    givenName: TextSchema.nullable().optional(),
    familyName: TextSchema.nullable().optional(),
    birthDate: z.iso.date().nullable().optional(),
    legalName: TextSchema.nullable().optional(),
    tradeName: TextSchema.nullable().optional(),
  })
  .refine((body) => Object.keys(body).length > 0, "Change at least one field");

export const PartyParamSchema = z.object({ partyId: z.uuid() });
export const PartyQuerySchema = z.object({ q: TextSchema.optional() });
export const PartyListQuerySchema = PartyQuerySchema.extend({
  role: z.literal("customer").optional(),
  page: z.coerce.number().int().min(1).default(1),
});

export const SetCustomerBodySchema = z.object({ customerGroupId: z.uuid().nullable() });

export const AddRelationshipBodySchema = z.object({
  kind: RelationshipKindSchema,
  toPartyId: z.uuid(),
  startsOn: z.iso.date(),
  endsOn: z.iso.date().nullable().default(null),
});

export const RelationshipParamSchema = z.object({ partyId: z.uuid(), relationshipId: z.uuid() });
export const EndRelationshipBodySchema = z.object({ endsOn: z.iso.date() });

export const RelationshipSchema = z.object({
  id: z.uuid(),
  kind: RelationshipKindSchema,
  fromPartyId: z.uuid(),
  toPartyId: z.uuid(),
  startsOn: z.iso.date(),
  endsOn: z.iso.date().nullable(),
});

export const PartyListItemSchema = z.object({ id: z.uuid(), kind: PartyKindSchema, name: z.string() });

export const PartyPageSchema = z.object({ items: z.array(PartyListItemSchema), total: z.number().int() });

export const PartySchema = PartyListItemSchema.extend({
  archived: z.boolean(),
  person: z
    .object({
      givenName: z.string().nullable(),
      familyName: z.string().nullable(),
      birthDate: z.iso.date().nullable(),
    })
    .nullable(),
  organisation: z.object({ legalName: z.string().nullable(), tradeName: z.string().nullable() }).nullable(),
  contacts: z.array(z.object({ id: z.uuid(), kind: z.enum(["phone", "email"]), value: z.string() })),
  addresses: z.array(AddressBodySchema.extend({ id: z.uuid() })),
  taxIds: z.array(TaxIdBodySchema.extend({ id: z.uuid() })).optional(),
  relationships: z.array(RelationshipSchema),
  customer: z.object({ groupId: z.uuid().nullable(), resolvedGroupId: z.uuid().nullable() }).nullable(),
});

export const DuplicatePartySchema = z.object({
  partyId: z.uuid(),
  name: z.string(),
  matched: z.array(z.enum(["phone", "email", "taxId"])),
});

export const CreatedPartySchema = PartySchema.extend({ duplicates: z.array(DuplicatePartySchema) });

export type ContactBody = z.infer<typeof ContactBodySchema>;
export type AddressBody = z.infer<typeof AddressBodySchema>;
export type TaxIdBody = z.infer<typeof TaxIdBodySchema>;
export type CreatePartyBody = z.infer<typeof CreatePartyBodySchema>;
export type UpdatePartyBody = z.infer<typeof UpdatePartyBodySchema>;
export type PartyParam = z.infer<typeof PartyParamSchema>;
export type PartyQuery = z.infer<typeof PartyQuerySchema>;
export type PartyListQuery = z.infer<typeof PartyListQuerySchema>;
export type SetCustomerBody = z.infer<typeof SetCustomerBodySchema>;
export type AddRelationshipBody = z.infer<typeof AddRelationshipBodySchema>;
export type RelationshipParam = z.infer<typeof RelationshipParamSchema>;
export type EndRelationshipBody = z.infer<typeof EndRelationshipBodySchema>;
export type Relationship = z.infer<typeof RelationshipSchema>;
export type PartyListItem = z.infer<typeof PartyListItemSchema>;
export type Party = z.infer<typeof PartySchema>;
export type PartyPage = z.infer<typeof PartyPageSchema>;
export type DuplicateParty = z.infer<typeof DuplicatePartySchema>;
export type CreatedParty = z.infer<typeof CreatedPartySchema>;
