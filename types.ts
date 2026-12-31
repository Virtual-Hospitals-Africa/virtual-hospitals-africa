// deno-lint-ignore-file no-explicit-any
import db from './db/db.ts'
import type { Context } from 'fresh'
import type {
  ColumnType,
  ExpressionWrapper,
  Generated,
  InsertObject,
  QueryCreator,
  RawBuilder,
  SelectQueryBuilder,
  SqlBool,
  Transaction,
  ValueExpression,
} from 'kysely'
import type { ComponentChild, JSX } from 'preact'
import type {
  AgeUnit,
  DB,
  DiagnosisCertainty,
  EncounterReason,
  FamilyType,
  MaritalStatus,
  MessagePriority,
  PatientCohabitation,
  SnomedCategory,
  WarningSignPriority,
  Workflow,
} from './db.d.ts'
import type { Department } from './shared/departments.ts'
import type { Priority } from './shared/priorities.ts'
import type { MessageTargetCategory } from './shared/message_targets.ts'
import type { CommonConditionKey } from './shared/brief_history.ts'
import type { VitalAssessment, VitalMeasurement } from './shared/vitals.ts'
import type { WarningSignKey } from './shared/warning_signs.ts'
import type { Decimal } from './util/decimal.ts'
import type {
  FindingOrConditionHistory,
  Lang,
  MedicationMeasurement,
  MedicationPer,
  MedicationStrength,
  QueryableEvidenceNode,
} from './shared/s_expression_schemas.ts'
import type { MedicationInFull, MedicationLines, PrescriptionFrequency } from './shared/medications.ts'
import { SEXED_RELATION_SNOMED_CONCEPT_IDS } from './shared/family.ts'
import { TriageRoutePatientNextStep } from './shared/triage_route_patient.ts'
import { AppliedDose, Medicine, ParsedPatientCase } from './shared/recommended_doses.ts'
import type { MessageBody } from './shared/message_body.ts'
import type { LinkedRecord, MessageContents } from './shared/message_contents.ts'
export { type Department } from './shared/departments.ts'
export { type DietFrequency } from './shared/diet.ts'
export { type Priority } from './shared/priorities.ts'
export { type MessageTargetCategory } from './shared/message_targets.ts'
export { type CommonConditionKey } from './shared/brief_history.ts'
export { type WarningSignKey } from './shared/warning_signs.ts'

export type Maybe<T> = T | null | undefined

export type NonNull<T> = Exclude<T, null | undefined>

export type Falsy = false | 0 | '' | null | undefined

export type BlankRecord = Record<string, never>

export type AnyRecord = Record<string, unknown>

export type Dict<T> = Record<string, T>

export type Values<R> = R extends Record<any, infer V> ? V : never

export type NonNullableProperty<T, K extends keyof T> =
  & {
    [P in keyof T]: T[P]
  }
  & {
    [P in K]-?: NonNullable<T[P]>
  } extends infer O ? { [P in keyof O]: O[P] } : never

export type NullableProperty<T, K extends keyof T> =
  & Pick<T, Exclude<keyof T, K>>
  & {
    [P in K]?: Maybe<T[P]>
  }

export type DeepPartial<T> = T extends Record<string, unknown> ? {
    [P in keyof T]?: DeepPartial<T[P]>
  }
  : T extends Array<infer U> ? Array<DeepPartial<U>>
  : T

export type DeepMaybe<T> = T extends Record<string, unknown> ? {
    [P in keyof T]?: DeepMaybe<T[P]>
  }
  : Maybe<T>

export type NonEmptyArray<T> = [T, ...T[]]

export type DigitChar = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9'

export type UnwrappedGenerator<G> = G extends Generator<infer T, any, any> ? T : never

/** The yielded type of a generator, async generator, or a function returning one. Like `Awaited` for promises. */
export type Yielded<G> = G extends (...args: any) => infer R ? Yielded<R>
  : G extends Generator<infer T, any, any> ? T
  : G extends AsyncGenerator<infer T, any, any> ? T
  : never

export type NumberIndexable<T> = {
  [index: number]: T
  length: number
}

export type JsonSerializable =
  | string
  | number
  | boolean
  | null
  | undefined
  | JsonSerializable[]
  | { [key: string]: JsonSerializable }

export type MostlyJsonSerializable =
  | Date // eh, dates are fine
  | Decimal
  | JsonSerializable
  | MostlyJsonSerializable[]
  | { [key: string]: MostlyJsonSerializable }

export type OptionalUndefinedFields<T> =
  & {
    [K in keyof T as undefined extends T[K] ? never : K]: T[K]
  }
  & {
    [K in keyof T as undefined extends T[K] ? K : never]?: T[K]
  }

export type OptionalMaybeFields<T> =
  & {
    [
      K in keyof T as null extends T[K] ? never
        : undefined extends T[K] ? never
        : K
    ]: T[K]
  }
  & {
    [
      K in keyof T as null extends T[K] ? K : undefined extends T[K] ? K : never
    ]?: T[K]
  }

export type RequiredFields<T> = {
  [
    K in keyof T as null extends T[K] ? K
      : undefined extends T[K] ? K
      : never
  ]: NonNull<T[K]>
}

export type Success<T> = { success: true; value: T }

export type Failure = {
  success: false
  error: Error
}

export type Result<T> = Success<T> | Failure

export type VoidResult = { success: true } | Failure

export type SqlRow<T> = {
  id: Generated<number>
  created_at: ColumnType<Date, undefined, never>
  updated_at: ColumnType<Date, undefined, never>
} & T

export type SelectShape<T> = {
  [K in keyof T]: T[K] extends ColumnType<infer S, any, any> ? S
    : T[K]
}

type ExtractValueType<T> = T extends ValueExpression<any, any, infer V> ? V
  : never

export type InsertShapeLiteral<T extends InsertObject<DB, any>> = OptionalMaybeFields<
  {
    [K in keyof T]: ExtractValueType<T[K]>
  }
>

export type InsertRows<Table extends keyof DB> = InsertObject<DB, Table>[]

export type UpdateShape<T> = OptionalMaybeFields<
  {
    [K in keyof T]?: T[K] extends ColumnType<any, any, infer U> ? U
      : T[K] extends null | ColumnType<any, any, infer NullableU> ? null | NullableU
      : T[K] | RawBuilder<T[K]>
  }
>

export type IdSelection = SelectQueryBuilder<DB, any, { id: string }>

export type IdSelectable = string | string[] | ExpressionWrapper<DB, any, string> | IdSelection

export type Selecting<QB> = QB extends SelectQueryBuilder<any, any, infer S> ? S
  : never

export type HasStringId<
  T extends Record<string, unknown> = Record<string, unknown>,
> =
  & T
  & {
    id: string
  }

export type Coordinates = {
  longitude: number
  latitude: number
}

export type Sex = 'male' | 'female' | 'other' | 'prefer not to say'

export type Prefix = 'Mr' | 'Mrs' | 'Ms' | 'Dr' | 'Miss' | 'Sr'

export const PREFIXES: Prefix[] = ['Mr', 'Mrs', 'Ms', 'Dr', 'Miss', 'Sr']

export type PharmacistType =
  | 'Dispensing Medical Practitioner'
  | 'Ind Clinic Nurse'
  | 'Pharmacist'
  | 'Pharmacy Technician'

export const PHARMACIST_TYPES: PharmacistType[] = [
  'Dispensing Medical Practitioner',
  'Ind Clinic Nurse',
  'Pharmacist',
  'Pharmacy Technician',
]

export type PharmacyType =
  | 'Clinics: Class A'
  | 'Clinics: Class B'
  | 'Clinics: Class C'
  | 'Clinics: Class D'
  | 'Dispensing medical practice'
  | 'Hospital pharmacies'
  | 'Pharmacies: Research'
  | 'Pharmacies: Restricted'
  | 'Pharmacy in any other location'
  | 'Pharmacy in rural area'
  | 'Pharmacy located in the CBD'
  | 'Wholesalers'

export const PHARMACY_TYPES: PharmacyType[] = [
  'Clinics: Class A',
  'Clinics: Class B',
  'Clinics: Class C',
  'Clinics: Class D',
  'Dispensing medical practice',
  'Hospital pharmacies',
  'Pharmacies: Research',
  'Pharmacies: Restricted',
  'Pharmacy in any other location',
  'Pharmacy in rural area',
  'Pharmacy located in the CBD',
  'Wholesalers',
]

export type ChatbotUser =
  & {
    id: string
    entity_id: string | null
    data: Record<string, unknown>
  }
  & (
    {
      chatbot_name: 'patient'
      conversation_state: PatientConversationState
    } | {
      chatbot_name: 'pharmacist'
      conversation_state: PharmacistConversationState
    }
  )

export type ChatbotUserState = {
  chatbot_user: ChatbotUser
  unhandled_message: UnhandledMessage
}

export type PharmacistChatbotUserState = ChatbotUserState & {
  chatbot_user: {
    chatbot_name: 'pharmacist'
  }
  unhandled_message: {
    chatbot_name: 'pharmacist'
  }
}

export type PatientChatbotUserState = ChatbotUserState & {
  chatbot_user: {
    chatbot_name: 'patient'
  }
  unhandled_message: {
    chatbot_name: 'patient'
  }
}

export type PatientConversationState =
  | 'initial_message'
  | 'not_onboarded:welcome'
  | 'not_onboarded:make_appointment:enter_name'
  | 'not_onboarded:make_appointment:enter_sex'
  | 'not_onboarded:make_appointment:enter_date_of_birth'
  | 'not_onboarded:make_appointment:enter_national_id_number'
  | 'onboarded:make_appointment:enter_appointment_reason'
  | 'onboarded:make_appointment:initial_ask_for_media'
  | 'onboarded:make_appointment:subsequent_ask_for_media'
  | 'onboarded:make_appointment:confirm_details'
  | 'onboarded:make_appointment:first_scheduling_option'
  | 'onboarded:make_appointment:other_scheduling_options'
  | 'onboarded:appointment_scheduled'
  | 'onboarded:appointment_cancelled'
  | 'onboarded:main_menu'
  | 'find_nearest_facilities:share_location'
  | 'find_nearest_facilities:got_location'
  | 'find_nearest_facilities:send_organization_location'
  | 'end_of_demo'
  | 'error'

export type Patient = {
  primary_doctor_id: Maybe<string>
  nearest_organization_id: Maybe<string>
  completed_registration: boolean
  address_id: Maybe<string>
}

export type RenderedPatient = {
  id: string
  sex: Sex | null
  gender: string | null
  national_id_number: string | null
  completed_registration: boolean
  date_of_birth: string | null
  dob_formatted: string | null
  name: string | null
  names: null | Names
  description: string | null
  age_display: Maybe<string>
  age_years: Maybe<number>
  age_days: Maybe<number>
  avatar_url: string | null
  preferred_language_code_iso_639_2_b: string | null
  most_recent_height: null | { cm: string; taken_at: Date | string }
  most_recent_weight: null | { kg: string; taken_at: Date | string }
}

export type RenderedPatientCompletedPersonal =
  & RenderedPatient
  & RequiredFields<
    Pick<
      RenderedPatient,
      'name' | 'names' | 'date_of_birth' | 'dob_formatted' | 'sex'
    >
  >

export type RenderedPatientCompletedRegistration =
  & RenderedPatientCompletedPersonal
  & {
    completed_registration: true
  }

export type Condition = {
  id: string
  name: string
  term_icd9_code: Maybe<string>
  term_icd9_text: Maybe<string>
  consumer_name: Maybe<string>
  is_procedure: boolean
  info_link_href: Maybe<string>
  info_link_text: Maybe<string>
}

export type RenderedPatientAge = {
  age: string
  age_display: string
  age_number: number
  age_unit: AgeUnit
  age_years: number
  age_days: number
}

export type Address = {
  formatted: string
  country: string
  administrative_area_level_1: Maybe<string>
  administrative_area_level_2: Maybe<string>
  locality: Maybe<string>
  route: Maybe<string>
  street_number: Maybe<string>
  unit: Maybe<string>
  street: Maybe<string>
  postal_code: Maybe<string>
  google_maps_place_id: Maybe<string>
}

export type PatientFamily = {
  guardians: GuardianFamilyRelation[]
  dependents: FamilyRelation[]
  next_of_kin: Maybe<NextOfKin>
  religion: Maybe<string>
  family_type: Maybe<FamilyType>
  marital_status: Maybe<MaritalStatus>
  patient_cohabitation: Maybe<PatientCohabitation>
}

export type NextOfKin = {
  id: Maybe<string>
  patient_id: string
  patient_name: Maybe<string>
  patient_phone_number: Maybe<string>
  patient_sex: Maybe<Sex>
  relation: string
}

export type FamilyRelation = {
  relation_id: string
  family_relation: string
  guardian_relation: GuardianRelationName
  patient_id: string
  patient_name: string
  patient_phone_number: Maybe<string>
  patient_sex: Maybe<Sex>
  family_relation_sexed: Maybe<string>
}

export type GuardianFamilyRelation = FamilyRelation & {
  next_of_kin: SqlBool
}

export type FamilyRelationInsert = {
  patient_id?: Maybe<string>
  patient_name: string
  patient_phone_number?: Maybe<string>
  family_relation_sexed: string
  next_of_kin: boolean
}

export type FamilyUpsert = {
  guardians: FamilyRelationInsert[]
  dependents: FamilyRelationInsert[]
  next_of_kin?: Maybe<FamilyRelationInsert>
  religion?: Maybe<string>
  family_type?: Maybe<FamilyType>
  marital_status?: Maybe<MaritalStatus>
  patient_cohabitation?: Maybe<PatientCohabitation>
  under_18?: boolean
}

export type PatientAppointmentOfferedTime = {
  patient_appointment_request_id: string
  employee_id: string
  start: Date
  end: Date
  duration_minutes: number
  declined: boolean
}

export type SchedulingAppointmentOfferedTime = PatientAppointmentOfferedTime & {
  id: string
  health_worker_name: string
  role: string
  is_admin: boolean
}

export type PharmacistConversationState =
  | 'initial_message'
  | 'not_onboarded:enter_licence_number'
  | 'not_onboarded:reenter_licence_number'
  | 'not_onboarded:incorrect_licence_number'
  | 'not_onboarded:confirm_name'
  // | 'not_onboarded:enter_pharmacy_licence'
  // | 'not_onboarded:reenter_pharmacy_licence'
  // | 'not_onboarded:incorrect_pharmacy_licence'
  | 'not_onboarded:confirm_pharmacy'
  | 'not_onboarded:share_location'
  | 'not_onboarded:reshare_location'
  | 'not_onboarded:licence_expired'
  // | 'not_onboarded:pharmacy_licence_expired'
  // TODO: rewrite prescription-related states against new patient_prescriptions model
  // | 'onboarded:fill_prescription:enter_code'
  // | 'onboarded:fill_prescription:reenter_code'
  // | 'onboarded:fill_prescription:send_pdf'
  // | 'onboarded:fill_prescription:ask_dispense_one'
  // | 'onboarded:fill_prescription:ask_dispense_all'
  // | 'onboarded:fill_prescription:confirm_done'
  // | 'onboarded:fill_prescription:decision'
  // | 'onboarded:fill_prescription:ask_prescriber'
  // | 'onboarded:fill_prescription:ask_prescriber_continue'
  | 'onboarded:view_inventory'
  | 'end_of_demo'
  | 'error'

export type ConversationStateHandlerType<US extends ChatbotUserState, T> = T & {
  prompt: string | ((trx: TrxOrDb, userState: US) => string | Promise<string>)
  onExit?: ConversationStateHandlerNextState<US>
}

export type ConversationStateHandlerNextState<US extends ChatbotUserState> =
  | US['chatbot_user']['conversation_state']
  | ((
    trx: TrxOrDb,
    userState: US,
  ) =>
    | US['chatbot_user']['conversation_state']
    | Promise<US['chatbot_user']['conversation_state']>)

export type ConversationStateHandlerSelectOption<US extends ChatbotUserState> = {
  id: string
  title: string
  onExit: ConversationStateHandlerNextState<US>
}

export type ConversationStateHandlerListActionRow<US extends ChatbotUserState> = {
  id: string
  title: string
  description: string
  onExit: ConversationStateHandlerNextState<US>
}
export type ConversationStateHandlerListActionSection<
  US extends ChatbotUserState,
> = {
  title: string
  rows: ConversationStateHandlerListActionRow<US>[]
}

export type ConversationStateHandlerListAction<US extends ChatbotUserState> = {
  type: 'list'
  button: string
  sections: ConversationStateHandlerListActionSection<US>[]
}

export type ConversationStateHandlerList<US extends ChatbotUserState> = ConversationStateHandlerType<
  US,
  {
    type: 'action'
    headerText: string
    action: (
      trx: TrxOrDb,
      userState: US,
    ) => Promise<
      | ConversationStateHandlerSelect<US>
      | ConversationStateHandlerListAction<US>
    >
  }
>

export type ConversationStateHandlerSelect<US extends ChatbotUserState> = ConversationStateHandlerType<
  US,
  {
    type: 'select'
    options: ConversationStateHandlerSelectOption<US>[]
  }
>

export type ConversationStateHandlerString<US extends ChatbotUserState> = ConversationStateHandlerType<
  US,
  {
    type: 'string'
    validation?: (value: string) => boolean
  }
>

export type ConversationStateHandlerGetLocation<US extends ChatbotUserState> = ConversationStateHandlerType<
  US,
  {
    type: 'get_location'
  }
>

export type ConversationStateHandlerDate<US extends ChatbotUserState> = ConversationStateHandlerType<
  US,
  {
    type: 'date'
  }
>

export type ConversationStateHandlerSendLocation<US extends ChatbotUserState> = ConversationStateHandlerType<
  US,
  {
    type: 'send_location'
    getMessages: (trx: TrxOrDb, userState: US) => Promise<WhatsAppSendable>
  }
>
export type ConversationStateHandlerSendDocument<US extends ChatbotUserState> = ConversationStateHandlerType<
  US,
  {
    type: 'send_document'
    getMessages: (trx: TrxOrDb, userState: US) => Promise<WhatsAppSendable>
  }
>

export type ConversationStateHandlerExpectMedia<US extends ChatbotUserState> = ConversationStateHandlerType<
  US,
  {
    type: 'expect_media'
    options: [ConversationStateHandlerSelectOption<US>]
  }
>

export type ConversationStateHandler<US extends ChatbotUserState> =
  | ConversationStateHandlerSelect<US>
  | ConversationStateHandlerString<US>
  | ConversationStateHandlerDate<US>
  | ConversationStateHandlerList<US>
  | ConversationStateHandlerGetLocation<US>
  | ConversationStateHandlerSendLocation<US>
  | ConversationStateHandlerSendDocument<US>
  | ConversationStateHandlerExpectMedia<US>

export type ConversationStates<US extends ChatbotUserState> = {
  [state in US['chatbot_user']['conversation_state']]: ConversationStateHandler<
    US
  >
}

export type Appointment = {
  patient_id: string
  reason: string
  start: Date
  end: Date
  duration_minutes: number
  gcal_event_id: string
}

export type AppointmentWithAllPatientInfo = HasStringId<Appointment> & {
  patient: RenderedPatient
  media: {
    media_id: string
    mime_type: string
  }[]
}

export type AppointmentHealthWorkerAttendee = {
  appointment_id: string
  health_worker_id: string
  confirmed: boolean
}

export type PatientAppointmentRequest = {
  patient_id: string
  reason: string | null
}

export type Procurer = {
  id?: string
  name: string
}

export type MatchingState<US extends ChatbotUserState> = {
  onExit: ConversationStateHandlerNextState<US>
}

export type WhatsAppTextMessage = { type: 'text'; text: { body: string } }

export type WhatsAppListReplyMessage = {
  type: 'interactive'
  interactive: {
    type: 'list_reply'
    list_reply: {
      id: string
      title: string
      description: string
    }
  }
}

export type WhatsAppButtonReplyMessage = {
  type: 'interactive'
  interactive: {
    type: 'button_reply'
    button_reply: {
      id: string
      title: string
    }
  }
}

export type WhatsAppLocationMessage = {
  type: 'location' // TODO: check location message format
  location: {
    address?: string // full address
    latitude: number // floating-point number
    longitude: number
    name: string // first line of address
    url: string
  }
}

export type WhatsAppAudioMessage = {
  type: 'audio'
  audio: {
    id: string
    voice: boolean
    mime_type: 'audio/ogg; codecs=opus'
    sha256: string
  }
}

export type WhatsAppImageMessage = {
  type: 'image'
  image: {
    id: string
    mime_type: 'image/jpeg'
    sha256: string
    caption?: string
  }
}

export type WhatsAppVideoMessage = {
  type: 'video'
  video: {
    id: string
    mime_type: 'video/mp4'
    sha256: string
    caption?: string
  }
}

export type WhatsAppContactsMessage = {
  type: 'contacts'
  contacts: {
    name: {
      first_names: string
      surname: string
      formatted_name: string
    }
    phones: {
      phone: string // "+1 (203) 253-5603",
      wa_id: string // "12032535603",
      type: 'CELL'
    }[]
    emails: { email: string; type: 'HOME' }[]
  }[]
}

export type WhatsAppDocumentsMessage = {
  type: 'document'
  document: {
    id: string
    sha256: string
    filename: string
    mime_type: string
  }
}

export type WhatsAppMessage =
  & {
    from: string // phone number
    id: string
    timestamp: string // '1673943918'
  }
  & (
    | WhatsAppTextMessage
    | WhatsAppListReplyMessage
    | WhatsAppButtonReplyMessage
    | WhatsAppLocationMessage
    | WhatsAppAudioMessage
    | WhatsAppImageMessage
    | WhatsAppVideoMessage
    | WhatsAppContactsMessage
    | WhatsAppDocumentsMessage
  )

export type WhatsAppIncomingMessage = {
  object: 'whatsapp_business_account'
  entry: [
    {
      id: string
      changes: [
        {
          value: {
            messaging_product: 'whatsapp'
            metadata: {
              display_phone_number: string
              phone_number_id: string
            }
            contacts?: ReadonlyArray<{
              profile: {
                name: string
              }
              wa_id: string
            }>
            statuses?: ReadonlyArray<{
              id: string
              status: 'delivered'
              timestamp: string // '1673944826'
              recipient_id: string // '12032535603'
              conversation: {
                id: string
                origin: {
                  type: 'business_initiated'
                }
              }
              pricing: {
                billable: true
                pricing_model: 'CBP'
                category: 'business_initiated'
              }
            }>
            messages?: ReadonlyArray<WhatsAppMessage>
          }
          field: 'messages'
        },
      ]
    },
  ]
}

export type WhatsAppJSONResponseSuccess = {
  messaging_product: 'whatsapp'
  contacts: [{ input: string; wa_id: string }]
  messages: [{ id: string }]
}

export type WhatsAppJSONResponseError = {
  error: {
    message: string
    type: string
    code: number
    error_data: {
      messaging_product: 'whatsapp'
    }
    details: string
  }
  error_subcode: number
  fbtrace_id: string
}

export type WhatsAppJSONResponse =
  | WhatsAppJSONResponseSuccess
  | WhatsAppJSONResponseError

export type etag = string
export type date = string
export type datetime = string
export type integer = number

export type GoogleTokens = {
  access_token: string
  refresh_token: string
  expires_at: Date | string
  expires_in?: number
}

export type GoogleTokenInfo = {
  user_id: string
  scope: string
}

export type GCalEvent = {
  kind: 'calendar#event'
  etag: etag
  id: string
  status: string
  htmlLink: string
  created: datetime
  updated: datetime
  summary: string
  description: string
  location: string
  colorId: string
  creator: {
    id: string
    email: string
    displayName: string
    self: boolean
  }
  organizer: {
    id: string
    email: string
    displayName: string
    self: boolean
  }
  start: {
    date: date
    dateTime: datetime // "2016-02-03T19:30:00-05:00"
    timeZone: string
  }
  end: {
    date: date
    dateTime: datetime // "2016-02-03T20:30:00-05:00"
    timeZone: string
  }
  endTimeUnspecified: boolean
  recurrence: [string]
  recurringEventId: string
  originalStartTime: {
    date: date
    dateTime: datetime
    timeZone: string
  }
  transparency: string
  visibility: string
  iCalUID: string
  sequence: integer
  attendees: [
    {
      id: string
      email: string
      displayName: string
      organizer: boolean
      self: boolean
      resource: boolean
      optional: boolean
      responseStatus: 'needsAction' | 'declined' | 'tentative' | 'accepted'
      comment: string
      additionalGuests: integer
    },
  ]
  attendeesOmitted: boolean
  extendedProperties: Record<string, unknown>
  hangoutLink: string
  conferenceDataVersion: number
  conferenceData: {
    createRequest: {
      requestId: string
      conferenceSolutionKey: {
        type: string
      }
      status: {
        statusCode: string
      }
    }
    entryPoints: [
      {
        entryPointType: string
        uri: string
        label: string
        pin: string
        accessCode: string
        meetingCode: string
        passcode: string
        password: string
      },
    ]
    conferenceSolution: {
      key: {
        type: string
      }
      name: string
      iconUri: string
    }
    conferenceId: string
    signature: string
    notes: string
  }
  gadget: {
    type: string
    title: string
    link: string
    iconLink: string
    width: integer
    height: integer
    display: string
    preferences: unknown
  }
  anyoneCanAddSelf: boolean
  guestsCanInviteOthers: boolean
  guestsCanModify: boolean
  guestsCanSeeOtherGuests: boolean
  privateCopy: boolean
  locked: boolean
  reminders: {
    useDefault: boolean
    overrides: [
      {
        method: string
        minutes: integer
      },
    ]
  }
  source: {
    url: string
    title: string
  }
  attachments: [
    {
      fileUrl: string
      title: string
      mimeType: string
      iconLink: string
      fileId: string
    },
  ]
  eventType: string
}

export type GCalEventsResponse = {
  kind: 'calendar#events'
  etag: string
  summary: string // user's email address
  updated: string // "2023-03-07T23:01:55.798Z"
  timeZone: string // "America/New_York"
  accessRole: string // "owner"
  defaultReminders: {
    method: 'email' | 'popup' | 'sms' | 'alert'
    minutes: number
  }[]
  nextPageToken: string
  items: GCalEvent[]
}

export type GCalCalendarListEntry = {
  kind: 'calendar#calendarListEntry'
  etag: etag
  id: string
  summary: string
  description: string
  location: string
  timeZone: string
  summaryOverride: string
  colorId: string
  backgroundColor: string
  foregroundColor: string
  hidden: boolean
  selected: boolean
  accessRole: string
  defaultReminders: [
    {
      method: string
      minutes: integer
    },
  ]
  notificationSettings: {
    notifications: [
      {
        type: string
        method: string
      },
    ]
  }
  primary: boolean
  deleted: boolean
  conferenceProperties: {
    allowedConferenceSolutionTypes: [string]
  }
}

export type GCalCalendarList = {
  kind: 'calendar#calendarList'
  etag: string
  nextSyncToken: string
  items: GCalCalendarListEntry[]
}

export type GCalFreeBusy = {
  kind: 'calendar#freeBusy'
  timeMin: string
  timeMax: string
  calendars: {
    [calendarId: string]: {
      busy: { start: string; end: string }[]
    }
  }
}

export type GoogleProfile = {
  sub: string
  name: string
  first_names: string
  surname: string
  picture: string
  email: string
  email_verified: boolean
  locale: string
}
export type OrganizationDevice = {
  device_id: string
  serial_number?: string
  organization_id: string
  created_by: string
}

export type OrganizationConsumableMedicineSpecefics = {
  medications_id?: string
  strength: string
}

export type RenderedDevice = {
  id: string
  name: string
  manufacturer: string
  diagnostic_test_capabilities: string[]
}

export type RenderedConsumable = {
  id: string
  name: string
}

export type RenderedProcurer = {
  id: string
  name: string
}

export type RenderedOrganizationDevice = {
  device_id: string
  name: string
  manufacturer: string
  serial_number: string | null
  diagnostic_test_capabilities: string[]
}

export type RenderedOrganizationConsumable = {
  name: string
  consumable_id: string
  quantity_on_hand: number
  actions: {
    add: string
    history: string
  }
}
export type RenderedInventoryHistoryProcurement = {
  interaction: 'procurement'
  created_at: Date
  created_at_formatted: string
  created_by: {
    name: string
    avatar_url: string | null
    href: string
  }
  procured_from: {
    id: string
    name: string
  }
  change: number
  expiry_date: string | null
  batch_number: string | null
  patient: null
  actions: {
    reorder: string
  }
}

export type RenderedInventoryHistoryConsumption = {
  interaction: 'consumption'
  created_at: Date
  created_at_formatted: string
  created_by: {
    name: string
    avatar_url: string | null
    href: string
  }
  procured_from: null
  change: number
  expiry_date: string | null
  batch_number: string | null
  patient?: null
  actions: null
}

export type RenderedInventoryHistoryPrescriptionFilled = {
  interaction: 'prescription filled'
  created_at: Date
  created_at_formatted: string
  created_by: {
    name: string
    avatar_url: string | null
    href: string
  }
  procured_from: null
  change: number
  expiry_date: string | null
  batch_number: string | null
  patient: {
    name: string
    description: string
    avatar_url: string | null
    href: string
  }
  actions: {
    view: string
  }
}

export type RenderedInventoryHistoryExpiry = {
  interaction: 'expiry'
  created_at: Date
  created_at_formatted: string
  created_by: {
    name: string
    avatar_url: string | null
    href: string
  }
  procured_from: null
  change: number
  expiry_date: string
  batch_number: string
  patient: null
  actions: null
}

export type RenderedInventoryHistory =
  | RenderedInventoryHistoryProcurement
  | RenderedInventoryHistoryConsumption
  | RenderedInventoryHistoryPrescriptionFilled
  | RenderedInventoryHistoryExpiry

export type MedicationProcurement = RenderedInventoryHistoryProcurement & {
  quantity: number
  container_size: number
  number_of_containers: number
}

export type NurseSpecialty =
  | 'Primary care'
  | 'triage'
  | 'registered general'
  | 'midwife'
  | 'intensive and coronary care'
  | 'renal'
  | 'neonatal intensive care and paediatric'
  | 'psychiatric mental health'
  | 'operating theatre'
  | 'community'
  | 'opthalmic'
  | 'anaesthetist'
  | 'trauma care'
  | 'clinical care'
  | 'clinical officer'
  | 'orthopaedic'
  | 'oncology and palliative care'
  | 'dental'

export const NURSE_SPECIALTIES: NurseSpecialty[] = [
  'Primary care',
  'triage',
  'registered general',
  'midwife',
  'intensive and coronary care',
  'renal',
  'neonatal intensive care and paediatric',
  'psychiatric mental health',
  'operating theatre',
  'community',
  'opthalmic',
  'anaesthetist',
  'trauma care',
  'clinical care',
  'clinical officer',
  'orthopaedic',
  'oncology and palliative care',
  'dental',
]

export const DOCTOR_SPECIALTIES = [
  'Allergy and Immunology' as const,
  'Anesthesiology' as const,
  'Cardiology' as const,
  'Dermatology' as const,
  'Emergency Medicine' as const,
  'Endocrinology' as const,
  'Family Medicine' as const,
  'Gastroenterology' as const,
  'Geriatrics' as const,
  'General Practitioner' as const,
  'Hematology' as const,
  'Infectious Disease' as const,
  'Internal Medicine' as const,
  'Nephrology' as const,
  'Neurology' as const,
  'Obstetrics and Gynecology (OB/GYN)' as const,
  'Oncology' as const,
  'Ophthalmology' as const,
  'Orthopedics' as const,
  'Otolaryngology (ENT)' as const,
  'Pediatrics' as const,
  'Psychiatry' as const,
  'Pulmonology' as const,
  'Radiology' as const,
  'Rheumatology' as const,
  'Urology' as const,
]

export type DoctorSpecialty = (typeof DOCTOR_SPECIALTIES)[number]

export type Specialties = {
  employee_id: string
  specialty: NurseSpecialty
}

export type HealthWorker = Names & {
  email: string | null
  avatar_url: string | null
  phone_number?: Maybe<string>
  settings?: any
}

export type HealthWorkerOrganization = RenderedOrganization & {
  employment_id: string
  seniority_order: number
  is_admin: boolean
  role: string
  in_departments: {
    id: string
    name: string
  }[]
  active_licences: RenderedLicence[]
}

export type RenderedHealthWorker = HealthWorker & {
  id: string
  demographics: {
    sex: Sex | null
    gender: string | null
    date_of_birth: string | Date | null
  }
  contact_details: {
    mobile_phone_number: string | null
    address: Address | null
  }
  organizations: HealthWorkerOrganization[]
  ever_licensed_as_doctor: SqlBool
}

export type RenderedCountryHealthWorker = RenderedHealthWorker & {
  licences: RenderedLicence[]
}

export type ReferralState = {
  state: 'not_seen' | 'seen' | 'busy' | 'reviewing' | 'reverted'
  as_of: Date
}

export type RenderedReferralRecipient = {
  health_worker: RenderedHealthWorker
  referral_state: ReferralState
}

export type Availability = {
  start: string
  end: string
}[]

export type TimeRange = {
  time_min: Date
  time_max: Date
}

export type WhatsAppMessageContents =
  | { has_media: false; body: string; media_id: null }
  | { has_media: true; body: null; media_id: string }

export type WhatsAppMessageReceived =
  & WhatsAppMessageContents
  & {
    whatsapp_id: string
    started_responding_at: Maybe<ColumnType<Date>>
    chatbot_name: string
    error_commit_hash: Maybe<string>
    error_message: Maybe<string>
  }
  & ({
    chatbot_name: 'patient'
    patient_id: string
  } | {
    chatbot_name: 'pharmacist'
    conversation_state: PharmacistConversationState
    pharmacist_id: string
  })

export type WhatsAppMessageSent = {
  patient_id: string
  whatsapp_id: string
  body: string
  responding_to_received_id: string
  read_status: string
}

export type WhatsApp = {
  phone_number: string
  sendMessage(opts: {
    phone_number: string
    chatbot_name: ChatbotName
    message: WhatsAppSingleSendable
  }): Promise<WhatsAppJSONResponse>
  sendMessages(opts: {
    phone_number: string
    chatbot_name: ChatbotName
    messages: WhatsAppSingleSendable | WhatsAppSendable
  }): Promise<WhatsAppJSONResponse[]>
}

export type MonthNum = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12

export type Time = {
  hour: number
  minute?: number
  am_pm: 'am' | 'pm'
}

export type TimeWindow = {
  start: Time
  end: Time
}

export type AvailabilityJSON = {
  Sunday: TimeWindow[]
  Monday: TimeWindow[]
  Tuesday: TimeWindow[]
  Wednesday: TimeWindow[]
  Thursday: TimeWindow[]
  Friday: TimeWindow[]
  Saturday: TimeWindow[]
}

export type DayOfWeek = keyof AvailabilityJSON

export type Device = {
  id?: string
  name: string
  manufacturer: string
  test_availability: DeviceTestsAvailablity[]
}

export type DeviceTestsAvailablity = {
  test_id: string
  name: string
}

export type WhatsAppMessageOption = {
  id: string
  title: string
}

export type TrxOrDb = Transaction<DatabaseSchema> | typeof db

export type TrxOrDbOrQueryCreator = TrxOrDb | QueryCreator<DB>

export type WhatsAppSingleSendable =
  | WhatsAppSendableString
  | WhatsAppSendableButtons
  | WhatsAppSendableList
  | WhatsAppSendableLocation
  | WhatsAppSendableDocument

export type WhatsAppSendable = [WhatsAppSingleSendable, WhatsAppSingleSendable]

export type EmployeeAppointmentSlot = {
  type: 'employee_appointment_slot'
  id: string
  patient?: RenderedPatient
  duration_minutes: number
  start: ParsedDateTime
  end: ParsedDateTime
  employees: RenderedAppointmentEmployee[]
  physical_location?: undefined
  virtual_location?: undefined
}

export type EmployeeAppointment = {
  type: 'employee_appointment'
  id: string
  patient: RenderedPatient
  duration_minutes: number
  start: ParsedDateTime
  end: ParsedDateTime
  employees?: RenderedAppointmentEmployee[]
  physical_location?: {
    organization: HasStringId<Organization>
  }
  virtual_location?: {
    href: string
  }
}

export type PatientAppointment = {
  type: 'patient_appointment'
  id: string
  patient: RenderedPatient
  duration_minutes: number
  start: ParsedDateTime
  end: ParsedDateTime
  employees: RenderedAppointmentEmployee[]
  physical_location?: {
    organization: HasStringId<Organization>
  }
  virtual_location?: {
    href: string
  }
}

export type RenderableAppointment =
  | EmployeeAppointment
  | EmployeeAppointmentSlot
  | PatientAppointment

export type ParsedDate = {
  day: string
  month: string
  year: string
  timezone: string
}

export type ParsedDateTime = {
  weekday: string
  day: string
  month: string
  year: string
  hour: string
  minute: string
  second: string
  timezone: string
  format: 'numeric'
}

export type ISODateString = string & {
  __ISODateString__: true
}
export type WhatsAppSendableString = {
  type: 'string'
  message_body: string
}

export type WhatsAppSendableList = {
  type: 'list'
  headerText: string
  message_body: string
  action: WhatsAppMessageAction
}

export type WhatsAppSendableLocation = {
  type: 'location'
  message_body: string
  location: WhatsAppLocation
}

export type WhatsAppSendableDocument = {
  type: 'document'
  message_body: string
  file_path: string
}

export type WhatsAppLocation = Coordinates & {
  name: string
  address?: string
  url?: string
}

export type WhatsAppMessageAction = {
  button: string
  sections: {
    title: string
    rows: {
      id: string
      title: string
      description: string
    }[]
  }[]
}

export type WhatsAppSendableButtons = {
  type: 'buttons'
  message_body: string
  buttonText: string
  options: WhatsAppMessageOption[]
}

export type LoggedInHealthWorker = {
  session_id: string
  health_worker: RenderedHealthWorker
  health_worker_id: string
  present_encounter_id: null | string
}

export type LoggedInHealthWorkerContext<T = Record<string, never>> = Context<
  LoggedInHealthWorker & { trx: TrxOrDb } & T
>

export type Organization = {
  name: string
  category: string | null
  is_test: boolean
  country: string
  formatted_address: string | null
  ownership: string | null
  inactive_reason: string | null
  location: Coordinates | null
  most_common_language_code: string | null
}

export type OrganizationWithAddress =
  & Coordinates
  & Organization
  & {
    address: string
  }

export type PatientNearestOrganization = {
  id: string
  name: string
  location: Coordinates
  locality: string | null
  formatted_address: string
  distance_meters: number
  walking_distance: null | string
  using_vha: SqlBool
}

export type GoogleAddressComponent = {
  formatted_address: string
  address_components: {
    long_name?: string
    slug?: string
    types?: string[]
  }[]
  types: string[]
}

export type GoogleAddressComponentType =
  | 'locality'
  | 'administrative_area_level_2'
  | 'administrative_area_level_1'
  | 'country'

// Unread messages, and the highest priority of the conversations they're in
export type UnreadSummary = { unread_count: number; highest_priority: Priority | null }

// The Messaging link's bubble, and the newest message when the page was rendered, which its live updates pick up after
export type UnreadMessages = UnreadSummary & { after: string | null }

export type LinkProps = {
  href: string
  title: string
  active: boolean
  count?: number
  notification_priority?: Priority | null
  unread_messages?: UnreadMessages
  Icon?: (
    props: Omit<JSX.SVGAttributes<SVGSVGElement>, 'className'> & {
      active: boolean
      className?: string
    },
  ) => JSX.Element
}

export type LinkDef = {
  route: string
  active_routes?: string[]
  title: string
  count?: number
  notification_priority?: Priority | null
  unread_messages?: UnreadMessages
  Icon?: (
    props: Omit<JSX.SVGAttributes<SVGSVGElement>, 'className'> & {
      active: boolean
      className?: string
    },
  ) => JSX.Element
}

export type LocationDistance = {
  origin: Coordinates
  destination: Coordinates
}

export type Media = {
  mime_type: string
  binary_data: ArrayBuffer | ArrayBufferView
}

export type PatientMedia = Media & {
  id: string
}

export type AppointmentMedia = {
  appointment_id: string
  media_id: string
}

export type PatientAppointmentRequestMedia = {
  patient_appointment_request_id: string
  media_id: string
}

// export type PatientMedication = {
//   patient_condition_id: string
//   strength: string
//   start_date: string
//   schedules: MedicationSchedule[]
//   route: string
//   special_instructions: string | null
//   medication_id: string
// }

export type RenderedMedicationIngredient = {
  value: string
  units: string
  snomed_concept: RenderedSnomedConcept
}

// export type PrescriptionMedication = {
//   form: string
//   route: string
//   ingredients: RenderedMedicationIngredient[]
//   strength_denominator: string
//   strength_denominator_unit: string
//   description_is_units: boolean
//   prescription_id: string
//   patient_condition_id: string
//   medication_id: string
//   drug_generic_name: string
//   drug_id: string
//   special_instructions: string | null
//   condition_id: string
//   condition_name: string
//   schedules: MedicationSchedule[]
//   filled_at: Date | null
// }

export type DurationUnit =
  | 'seconds'
  | 'minutes'
  | 'hours'
  | 'days'
  | 'weeks'
  | 'months'
  | 'years'
  | 'indefinitely'

export type Duration = {
  duration: number
  duration_unit: DurationUnit
}

export type DefiniteDuration = {
  duration: number
  duration_unit: Exclude<DurationUnit, 'indefinitely'>
}

export type MedicationSchedule = Duration & {
  dosage: string
  frequency: PrescriptionFrequency
}

export type GuardianRelationName =
  | 'biological parent'
  | 'grandparent'
  | 'sibling'
  | 'sibling of parent'
  | 'other guardian'
  | 'foster parent'
  | 'adopted parent'

export type GuardianRelation = {
  guardian: GuardianRelationName
  dependent: string
  female_guardian?: Maybe<string>
  male_guardian?: Maybe<string>
  female_dependent?: Maybe<string>
  male_dependent?: Maybe<string>
}

export type PatientGuardian = {
  guardian_relation: GuardianRelationName
  guardian_patient_id: string
  dependent_patient_id: string
}

export type PatientAllergies = {
  patient_id: string
  allergy_id: string
}

export type RenderedOrganization = HasStringId<Organization> & {
  waiting_room_id: string | null
  reception_id: string | null
  using_vha: SqlBool
  hrefs: {
    regulator_view: string
    health_worker_view: string
  }
}

export type RenderedOrganizationWithDepartments = RenderedOrganization & {
  departments: {
    id: string
    name: string
  }[]
}

export type RenderedPatientPresenceWaitingRoom = {
  department_name: 'Waiting room'
  current_workflow: null
  next_workflow: Workflow
  present_with_patient_encounter_employee_ids: []
  room: {
    id: string
    name: string
  }
}

export type RenderedPatientPresenceActiveDepartment = {
  department_name: Exclude<Department, 'Waiting room'>
  current_workflow: Workflow
  next_workflow: null | Workflow
  present_with_patient_encounter_employee_ids: string[]
  room: {
    id: string
    name: string
  }
}

export type RenderedPatientPresence =
  | RenderedPatientPresenceWaitingRoom
  | RenderedPatientPresenceActiveDepartment

export type RenderedPatientEncounterStatusOpen = {
  open: true
  closed_at?: never
  patient_presence: RenderedPatientPresence
}

export type RenderedPatientEncounterStatusClosed = {
  open: false
  closed_at: Date
  patient_presence?: never
}

export type RenderedPatientEncounterStatus =
  | RenderedPatientEncounterStatusOpen
  | RenderedPatientEncounterStatusClosed

export type RenderedPatientEncounterEmployee = RenderedEmployee & {
  patient_encounter_employee_id: string
  // seen_at: Date
}

export type RenderedPatientEncounter = {
  patient_encounter_id: string
  reason: EncounterReason | null
  notes: null | string
  patient: RenderedPatient
  organization_id: string
  appointment_id: string | null
  workflows: Partial<
    {
      [w in Workflow]: WorkflowStatus
    }
  >
  priority: null | {
    name: Priority
    value_snomed_concept_id: string
    target_treatment_time: Date | null
    records: {
      id: string
      associated_finding_ids: string[]
    }[]
    created_at: Date | string
    based_on_system_priority_evaluation_description: string | null
  }
  arrived_timestamp: Date
  wait_time: PostgresInterval
  status: RenderedPatientEncounterStatus
  all_employees_seen: {
    health_worker_id: string
    employee_id: string
    organization_id: string
    patient_encounter_employee_id: string
  }[]
}

export type RenderedPatientOpenEncounter = RenderedPatientEncounter & {
  status: RenderedPatientEncounterStatusOpen
}

type EmptyArrayOf<T> = Array<T> & { length: 0 }

export type WorkflowStatusNotStarted = {
  patient_workflow_id: string
  workflow: Workflow
  status: 'not started'
  steps_completed: EmptyArrayOf<string>
  seen_patient_encounter_employee_ids: []
  completed_at?: never
}

export type WorkflowStatusIncomplete = {
  patient_workflow_id: string
  workflow: Workflow
  status: 'incomplete'
  steps_completed: string[]
  seen_patient_encounter_employee_ids: NonEmptyArray<string>
  completed_at?: never
}

export type WorkflowStatusInProgress = {
  patient_workflow_id: string
  workflow: Workflow
  status: 'in progress'
  steps_completed: string[]
  seen_patient_encounter_employee_ids: NonEmptyArray<string>
  completed_at?: never
}

export type WorkflowStatusCompleted = {
  patient_workflow_id: string
  workflow: Workflow
  status: 'completed'
  steps_completed: string[]
  seen_patient_encounter_employee_ids: NonEmptyArray<string>
  completed_at: Date
}

export type WorkflowStatus =
  | WorkflowStatusNotStarted
  | WorkflowStatusIncomplete
  | WorkflowStatusInProgress
  | WorkflowStatusCompleted

export type ExtendedActionData = {
  text: string
  href?: string
  method?: 'GET' | 'POST'
  disabled?: boolean
  target?: '_blank'
}

export type RenderedWaitingRoom = {
  patient_encounter_id: string
  patient: {
    id: string
    name: string
    avatar_url: string | null
    description: string | null
  }
  room: {
    id: string
    name: string
  }
  actions: [ExtendedActionData]
  reason: EncounterReason | null
  workflow_status_display: string
  arrived_timestamp: Date
  arrived_ago_display: string
  target_treatment_time: Date | null
  department_name: Department
  priority: RenderedPatientOpenEncounter['priority']
  present_employees: RenderedPatientEncounterEmployee[]
  // appointment: null | {
  //   id: string
  //   start: Date
  //   employees: {
  //     health_worker_id: string
  //     employee_id: string
  //     name: string
  //   }[]
  // }
  // reviewers: RenderedProvider[]
}

export type RenderedPatientEncounterExamination = {
  examination_identifier: string
  completed: SqlBool | null
  skipped: SqlBool | null
  ordered: SqlBool | null
}

export type PatientMedicationUpsert = {
  id?: Maybe<string>
  dosage: string
  strength: string
  medication_frequency: string
  route: string
  start_date?: Maybe<string>
  end_date?: Maybe<string>
  medication_id: string
  special_instructions?: Maybe<string>
}

export type PatientSymptomInsertShared = {
  severity: number
  start_date: string
  end_date?: Maybe<string>
  notes?: Maybe<string>
}

export type PatientSymptomUpsert = PatientSymptomInsertShared & {
  snomed_concept_id: string
  altered_patient_symptom_id?: string
  media?: {
    id: string
    mime_type?: string
    url?: string
  }[]
}

export type RenderedPatientSymptom =
  & PatientSymptomInsertShared
  & {
    id: string
    name: string
    snomed_concept_id: string
    media: {
      mime_type: string
      url: string
    }[]
  }

export type RenderedICD10DiagnosisTree = {
  id: string
  code: string
  description: string
  name: string
  sub_diagnoses?: {
    code: string
    general: boolean
    description: string
    name: string
    sub_diagnoses?: {
      code: string
      general: boolean
      description: string
      name: string
      sub_diagnoses?: {
        code: string
        general: boolean
        description: string
        name: string
        sub_diagnoses?: {
          code: string
          general: boolean
          description: string
          name: string
        }[]
      }[]
    }[]
  }[]
}

export type RenderedICD10DiagnosisTreeWithIncludes =
  & RenderedICD10DiagnosisTree
  & {
    includes: {
      note: string
      similarity?: number
    }[]
  }

export type RenderedICD10DiagnosisTreeWithOptionalIncludes =
  & Omit<
    RenderedICD10DiagnosisTreeWithIncludes,
    'includes'
  >
  & Partial<RenderedICD10DiagnosisTreeWithIncludes>

export type RenderedAppointmentEmployee = RenderedEmployee & {
  calendars: {
    availability_set: boolean
    gcal_appointments_calendar_id: string
    gcal_availability_calendar_id: string
  } | null
}
export type RenderedPatientExamination = {
  patient_examination_id: string | null
  examination_identifier: string
  consultation_step: string
  slug: string
  display: string
  completed: SqlBool | null
  skipped: SqlBool | null
  ordered: SqlBool | null
  href: string
}

export type DatabaseSchema = DB
export type RenderedRequestFormValues = {
  id: string | null
  organization: null | {
    id: string
    name: string
    address: string | null
  }
  doctor: null | {
    id: string
    name: string
  }
  requester_notes: null | string
}

export type NotificationType = string
// export type NotificationType = 'doctor_review_request'

export type RenderedNotification = {
  health_worker_id: string
  notification_id: string
  notification_type: NotificationType
  avatar_url: string | null
  title: string
  description: string
  time_display: string
  created_at: Date
  action: {
    title: string
    href: string
  }
}

export type NewNotificationMessage = RenderedNotification & {
  type: 'new_notification'
}

export type NotificationSummaryMessage = {
  type: 'notification_summary'
  unread_count: number
  highest_priority: Priority | null
}

export type NotificationWebSocketMessage =
  | NewNotificationMessage
  | NotificationSummaryMessage

export type ChatbotName = 'patient' | 'pharmacist'

export type UnhandledMessage = {
  chatbot_name: ChatbotName
  message_received_id: string
  whatsapp_id: string
  body: string | null
  trimmed_body: string | null
  has_media: boolean
  media_id: string | null
  sent_by_phone_number: string
  created_at: Date
}

export type PatientSchedulingAppointmentRequest = {
  patient_appointment_request_id: string
  reason: string
  offered_times: SchedulingAppointmentOfferedTime[]
}

export type Actions = Record<string, string | null>

export type RenderedMedication = {
  id: string
  snomed_concept: RenderedSnomedConcept
  name: string
  applicant_name: string
  form: string
  routes: string[]
  doses: {
    medication_dose_id: string
    value: string
    units: string | null
    description: string
    ingredients: RenderedMedicationIngredient[]
  }[]
}

export type RenderedMedicationAvailbility = RenderedMedication & {
  recalled_at: string | null
  actions: {
    recall: string | null
  }
}

export type RenderedOrganizationMedication = RenderedMedicationAvailbility & {
  organization_id: string
  organization_doses: {
    medication_dose_id: string
    quantity_on_hand: number
    actions: {
      add: string
      history: string
    }
  }[]
}

export type Regulator = {
  name: string
  email: string
  avatar_url?: Maybe<string>
  country: string
}

export type RenderedPrescription = {
  id: string
  created_at: Date
  updated_at: Date
  prescriber_id: string
  patient_id: string
  alphanumeric_code: string | null
  prescriber_name: string
  prescriber_email: string | null
  prescriber_mobile_number: string | null
}

export type RenderedPatientExaminationFinding = {
  patient_examination_id: string
  patient_id: string
  patient_encounter_id: string
  patient_encounter_employee_id: string
  examination_identifier: string
  encounter_open: SqlBool
  edit_href: string
  snomed_concept_id: string
  text: string
  additional_notes: string | null
  body_sites: {
    snomed_concept_id: string
    snomed_english_term: string
  }[]
}

export type ExaminationChecklistDefinition = {
  label: string
  snomed_concept_id: string
  snomed_english_term: string

  body_sites: {
    snomed_concept_id: string
    snomed_english_term: string
  }[]
}

export type RenderedMessageThreadParticipant = {
  participant_type: 'employee' | 'pharmacist'
  participant_id: string
  avatar_url?: Maybe<string>
  href: string
  display: string
  description: string | string[]
  is_me: SqlBool
  is_system?: false
}
export type RenderedMessageSender = RenderedMessageThreadParticipant | {
  is_system: true
  participant_type: 'system'
  display: 'System'
  participant_id?: never
  avatar_url?: never
  href?: never
  description?: never
  is_me?: never
}

export type RenderedMessageThreadBase = {
  created_at: Date
  id: string
  updated_at: Date
  participant_id: string
  participants: RenderedMessageThreadParticipant[]
  patient_id: string | null
  manual_priority: MessagePriority | null
  // Live for patient threads; null when the patient has no open encounter
  priority: Priority | null
}

export type RenderedMessage = {
  read_by_me_at: Date | null
  created_at: Date
  id: string
  updated_at: Date
  thread_id: string
  body: MessageContents
  body_text: string
  sender: RenderedMessageSender
  read_by_others: {
    participant_id: string
    read_at: Date
  }[]
}

export type RenderedMessageThreadWithMostRecentMessage =
  & RenderedMessageThreadBase
  & {
    most_recent_message: RenderedMessage
    // Who a patient thread is about. Their name is null until registration records it.
    patient: { id: string; name: string | null } | null
  }

// What a page hears live about the viewer's messages
export type MessagingEvent =
  // What the viewer hasn't read, for the Messaging link's bubble
  | { type: 'unread' } & UnreadSummary
  | {
    type: 'message'
    // The thread as the inbox lists it, with this or a later message as its most recent
    thread: RenderedMessageThreadWithMostRecentMessage
    // When the page is the thread's own: the message, and the records it links to as this reader sees them
    in_open_thread?: { message: RenderedMessage; linked_records: Record<string, LinkedRecord> }
  } & UnreadSummary
  // A thread to show afresh where it's listed, without moving it, as when its patient's priority changes
  | { type: 'thread_changed'; thread: RenderedMessageThreadWithMostRecentMessage }

export type RenderedMessageThreadWithAllMessages = RenderedMessageThreadBase & {
  // The viewer's employment taking part in the thread, which decides the organization they see the patient from
  my_employment_id: string
  messages: RenderedMessage[]
}

export type HealthWorkerDisplay = {
  display: string
  description: string
  avatar_url: string | null
}

export type RenderedLicence = {
  id: string
  created_at: string | Date
  updated_at: string | Date
  licence_number: string
  regulatory_agency: {
    name: string
    acronym: string
    country: string
  }
  profession: string
  specialty: string | null
  subspecialty: string | null
  start_date: string | Date
  expiry_date: string | Date
  status: 'active' | 'revoked' | 'expired'
  revoked: null | {
    at: string | Date
    by: string
    reason: string
  }
}

export type RenderedEmployee = RenderedHealthWorker & {
  organization_id: string
  seniority_order: number
  employee_id: string
  is_admin: boolean
  role: string
  href: string
}

export type RenderedEmployeeWithPresence = RenderedEmployee & {
  at_work: boolean
  open_encounter: null | RenderedPatientOpenEncounter
  next_appointment_within_hour: Date | null
}

export type RenderedEmployeeWithPresenceAndSeniority = RenderedEmployeeWithPresence & {
  senior_on_staff: boolean
  senior_on_duty: boolean
}

export type MessageTargetEntities = {
  organization: RenderedOrganization
  organization_category: string
  employee: RenderedEmployee
  role: string
  locality: string
  administrative_area_level_1: string
  administrative_area_level_2: string
}

export type RenderedMessageTargets = {
  [TargetType in keyof MessageTargetEntities]:
    & {
      // The target's uuid (employee, organization) or value (region, role, category)
      id: string
      target_type: TargetType
      target_category: MessageTargetCategory
      display: string
      description: string
      avatar_url?: Maybe<string>
    }
    & {
      [K in TargetType]: MessageTargetEntities[K]
    }
}

export type RenderedMessageTarget = RenderedMessageTargets[keyof RenderedMessageTargets]

export type RenderedMessageDraft = {
  id: string
  employment_id: string
  body: MessageBody
  // The patient the message is about, whose priority is the thread's. Without one the sender picks a priority.
  patient_id: string | null
  priority: MessagePriority | null
  targets: RenderedMessageTarget[]
  created_at: Date
  updated_at: Date
}

export enum OrganizationSortOptions {
  closest = 'Closest',
  shortest_wait = 'Shortest Wait',
}

export type OrganizationLike = {
  id: string
  name: string
  formatted_address?: Maybe<string>
  description?: Maybe<string>
  distance_meters?: Maybe<number>
  google_maps_link?: Maybe<string>
  business_hours?: Maybe<string>
  location?: Maybe<{ latitude: number; longitude: number }>
  departments: {
    id: string
    name: string
  }[]
}

export type PostgresInterval = {
  years?: number
  months?: number
  weeks?: number
  days?: number
  hours?: number
  minutes?: number
  seconds?: number
  milliseconds?: number
}

export type VitalMeasurementFormInputDefition = {
  vital: VitalMeasurement
  snomed_concept_id: string
  required: boolean
  units: string
  value?: string
}

export type VitalAssessmentFormInputDefition = {
  vital: VitalAssessment
  evaluation_snomed_concept_id: string
  required: boolean
  options: {
    s_expression: string
    label: string
  }[]
  value?: string
}

/*
  The option of an assessment this encounter already answered, and the record that answered it,
  which may be narrower than the option: a bite answers "Trauma presence: Yes". The page submits
  the record's s-expression as that option's value.
*/
export type VitalAssessmentPreset = {
  option_s_expression: string
  s_expression: string
  record: RenderedFindingRelativeToHealthWorker
}

export type Evaluation = {
  priority: Priority
  note?: string | undefined
}
export type Measurement = {
  record_id: string
  snomed_concept_id: string
  value: number
  units: string
}

export type ExtantPatientOrCreationIntent = {
  patient_id: string
  create?: never
} | {
  patient_id?: never
  create: true
}

export type ExtantProcedureOrCreationIntent = {
  procedure_id: string
  create_with_specific_snomed_concept_id?: never
  if_not_already_exists?: never
} | {
  procedure_id?: never
  create_with_specific_snomed_concept_id: string
  if_not_already_exists?: never
} | {
  procedure_id: IdSelection
  create_with_specific_snomed_concept_id: string
  if_not_already_exists: true
}
export type PatientFamilyHistoryShared = {
  snomed_concept_id: string
  family_members: Array<{
    relation_sexed: keyof typeof SEXED_RELATION_SNOMED_CONCEPT_IDS
  }>
}

export type PatientFamilyHistoryUpsert = PatientFamilyHistoryShared & {
  altered_patient_family_history_id?: string
}

export type RenderedPatientFamilyHistory = PatientFamilyHistoryShared & {
  id: string
  name: string
}

export type RenderedChiefComplaint = {
  id: string
  note: string
  media_speech: {
    id: string
    language_code: string
  }
}

export type RenderedPatientHistory = {
  pre_existing_conditions: RenderedFindingRelativeToHealthWorker[]
  allergies: RenderedFindingRelativeToHealthWorker[]
  family_history: RenderedFindingRelativeToHealthWorker[]
  major_surgeries: RenderedFindingRelativeToHealthWorker[]
  medications: RenderedPatientMedication[]
  lifestyle: RenderedFindingRelativeToHealthWorker[]
  documents?: RenderedFindingRelativeToHealthWorker[]
  lab_results?: RenderedFindingRelativeToHealthWorker[]
}

export type CurrentWorkflowState = {
  workflow: Workflow
  step: string
  workflow_snomed_concept: SnomedConcept
  workflow_step_snomed_concept: SnomedConcept | null
  workflow_status: WorkflowStatus
}

export type PatientDrawerV4Props = {
  patient: RenderedPatient
  priority: RenderedPatientEncounter['priority']
  priority_evaluation: RenderedEvaluationRelativeToHealthWorker | null
  organization_id: string
  // None outside of a workflow, e.g. on a message about the patient, so every workflow is rolled up
  current_workflow: Workflow | null
  this_visit_findings: RenderedSidebarWorkflow[]
  this_visit_diagnoses: RenderedEvaluationRelativeToHealthWorker[]
  patient_history: RenderedPatientHistory
  care_team: RenderedCareTeamHealthWorker[]
  escalation_candidates: RenderedEmployeeWithPresenceAndSeniority[]
  nearest_hospital: RenderedOrganization | null
  refer_route: string
}

export type RenderedSidebarWorkflowStep = {
  workflow_step: string
  title: string
  status: 'not started' | 'in progress' | 'completed'
  records: RenderedRecordRelativeToHealthWorker[]
}

export type RenderedSidebarWorkflow = {
  workflow: Workflow
  status: 'not started' | 'incomplete' | 'in progress' | 'completed'
  steps: RenderedSidebarWorkflowStep[]
}

export type RenderedCareTeamHealthWorker = {
  employment_id: string
  health_worker_id: string
  name: string
  role: 'doctor' | 'nurse'
  specialty: string | null
  avatar_url: string | null
  last_visit_relative_to_now: string | null
  organization: {
    id: string
    name: string
  }
}

export type RenderedPatientInsurance = {
  id: string
  insurance_provider: string
  plan_name: string | null
  membership_number: string
  valid_from: string
  expire_date: string
  is_dependent: boolean
}

export type Names = {
  name: string
  first_names: string
  surname: string
  preferred_name: string
}

export type BriefHistoryKey =
  | 'diabetes'
  | 'hypertension'
  | 'pregnancy'
  | 'tuberculosis'
  | 'hiv'
  | 'asthma'
  | 'copd'
  | 'heart_disease'
  | 'mental_disorder'
  | 'epilepsy'
  | 'arthritis'
  | 'cancer'

export type BriefHistory =
  & {
    key: BriefHistoryKey
  }
  & (
    | { presence: 'No' | 'Unknown' }
    | { presence: 'Yes' }
  )

export type PreviouslyCompletedProcedures = {
  workflow_record_id: string | null
  workflow_step_record_id: string | null
}

export type RenderedRecordProvider = RenderedEmployee & {
  is_me: SqlBool
}

export type AsPartOfProcedure = {
  id: string
  root_snomed_concept_id: string
  root_snomed_concept_name: string
  root_snomed_concept_category: SnomedCategory
  specific_snomed_concept_id: string
  specific_snomed_concept_name: string
  specific_snomed_concept_category: SnomedCategory
  workflow_step_name: string | null
}

export type RecordDisplays = {
  finding: string
  value: string | null | RecordValueLink
  full: string
}

export type SnomedConceptShort<Category extends SnomedCategory = SnomedCategory> = {
  name: string
  category: Category
}

export type FindingSiteSnomedConcept = SnomedConceptShort<'body structure'>

export type RenderedSnomedConcept = {
  snomed_concept_id: string
  name: string
  category: SnomedCategory
}

export type MedicinalProductOptionIngredient = {
  // Null when it is only known by what its strength is of, as registered
  snomed_concept_id: string | null
  name: string
  category: SnomedCategory
  // The substance the strength is of, as "Clavulanic acid" for "Clavulanate potassium"
  strength_of: { name: string; category: SnomedCategory }
  strength: { value: number; units: string }
}

// One precise form of a medicinal product: a clinical drug descended from it, or a strength only brands of it are registered in
export type MedicinalProductOption = {
  // Null for a strength only brands are registered in. Its form is then null and its routes empty when they are not known.
  clinical_drug: RenderedSnomedConcept | null
  // The medicinal product form the clinical drug is one of, as in "Product containing only amoxicillin in oral dose form"
  medicinal_product_form: RenderedSnomedConcept | null
  // Its form in full, as in "Conventional release oral suspension"
  manufactured_dose_form: { name: string; category: SnomedCategory } | null
  // The basic form that is, as in "Suspension"
  form: { name: string; category: SnomedCategory } | null
  // Those its form is for: usually one, but both Ocular and Otic for ear and eye drops
  routes: { name: string; category: SnomedCategory }[]
  // The active ingredients, ordered by name, each with its own strength in this clinical drug
  ingredients: MedicinalProductOptionIngredient[]
  // What a single dose is counted in, e.g. "tablet" or "mL"
  dosage_units: string | null
  // What the ingredients' strengths are per (1 mL, 24 hour), or null when per unit of presentation (a tablet)
  per: MedicationPer
}

export type ClinicalDrugOption = MedicinalProductOption & { clinical_drug: RenderedSnomedConcept }

// A manufactured (brand) medication of a medicinal product, in one form and strength, or a pack of several strengths
export type MedicinalProductBrand = {
  medication_id: string
  // The trade name
  name: string
  // What it is, with each ingredient's strength, and its form, as in "Amoxicillin 50 mg + clavulanic acid 12.5 mg per mL suspension"
  detail: string
  // The clinical drug it was found to be, when it was found to be one
  clinical_drug_id: string | null
  // The form it is registered in, as in "suspension"
  form: string
  // The strength it is registered in of each ingredient, or of each ingredient of each dose of a pack
  doses: ScheduleDoseWithDetail
  // What a dose is counted in, as its strengths say: "tablet" or "mL". Null when they are a rate, per an amount of time.
  dosage_units: string | null
  // What it is supplied in, when that is known to hold a certain volume: a 5 mL vial
  container: MedicationContainer | null
}

// A container a dose may be counted in, as well as measured out of
export type MedicationContainer = {
  // As a dose is counted in: "vial"
  units: string
  // What one of them holds: 5 "mL"
  volume: MedicationMeasurement
}

// What a medication may be, going by its concept, and the brand it is sold as when one was picked
export type MedicinalProductDetails = {
  // The one clinical drug the brand was found to be, when it was found to be one
  options: MedicinalProductOption[]
  brand: MedicinalProductBrand | null
}

/*
  One thing a health worker may pick when searching for a medication: a medicinal product, or,
  when the search was for a brand, that brand of it.
*/
export type MedicinalProductSearchResult =
  & MedicinalProductDetails
  & {
    // The medicinal product, even for a brand, with its full name as in "Product containing only cetirizine"
    snomed_concept: RenderedSnomedConcept
    // "Cetirizine", or for a brand "Cetirizine sold as ZYRTEC"
    name: string
    // The medicinal product's SNOMED id, or the brand's medication_id
    id: string
  }
  & (
    | { type: 'medicinal product'; brand: null }
    | { type: 'brand'; brand: MedicinalProductBrand }
  )

// A medication on record as it can be chosen again: the medicinal product it is of, and what it is of that
export type MedicinalProductOfMedication = {
  product: MedicinalProductSearchResult
  details: MedicinalProductDetails
}

export type RenderedFullSnomedConcept = {
  id: string
  name: string
  category: SnomedCategory
  active: boolean
  descriptions: {
    id: string
    term: string
    language_code: string
    type_id: string
  }[]
  text_definitions: {
    id: string
    term: string
    language_code: string
  }[]
  relationships: {
    id: string
    relationship_group: string
    type_id: string
    type_name: string
    destination_id: string
    destination_name: string
    destination_category: SnomedCategory
  }[]
  stated_relationships: {
    id: string
    relationship_group: string
    type_id: string
    type_name: string
    destination_id: string
    destination_name: string
    destination_category: SnomedCategory
  }[]
  concrete_values: {
    id: string
    relationship_group: string
    type_id: string
    type_name: string
    value: string
  }[]
}

export type RenderedAttribute = IntermediateBaseRecord & {
  displays: RecordDisplays
  value: RecordValueSnomedConcept | RecordValueEvent | RecordValueMeasurement
}

export type RecordValueEvent = { type: 'event'; datetime: Date | string }
export type RecordValueSnomedConcept = RenderedSnomedConcept & {
  type: 'snomed_concept'
}
export type RecordValueMeasurement = {
  type: 'measurement'
  value: string
  units: string
}

export type RecordValueScore = {
  type: 'score'
  score: string
}

// export type RecordValueSExpression = {
//   type: 's_expression'
//   s_expression: string
// }

export type RecordValueTask = {
  type: 'task'
  task_id: string
}

export type RecordValueLink = {
  type: 'link'
  title: string
  href: string
  thumbnail_href: string | null
}

export type RenderedMedicationSchedule = MedicationSchedule & {
  medication_dose_id: string
}

export type RecordValue =
  | RecordValueEvent
  | RecordValueSnomedConcept
  | RecordValueMeasurement
  | RecordValueScore
  | RecordValueTask
  | RecordValueLink

export type IntermediateBaseRecord = {
  id: string
  created_at: Date | string
  patient_encounter_id: string
  root_snomed_concept_id: string
  root_snomed_concept_name: string
  root_snomed_concept_category: SnomedCategory
  specific_snomed_concept_id: string
  specific_snomed_concept_name: string
  specific_snomed_concept_category: SnomedCategory
  value: any
}

export type RenderedEvaluation = IntermediateBaseRecord & {
  displays: RecordDisplays
}

export type RenderedRecordRelativeToHealthWorkerDef<Type extends string, Rest> =
  & Rest
  & Omit<IntermediateBaseRecord, 'value'>
  & {
    type: Type
    modifiers: IntermediateBaseRecord[]
    attributes: RenderedAttribute[]
    displays: RecordDisplays
    evaluations: Array<
      IntermediateBaseRecord & {
        displays: RecordDisplays
      }
    >
    destination_relations: Array<
      IntermediateBaseRecord & {
        relation_name: string
        displays: RecordDisplays
        // patient_id: string
        // relation_snomed_concept_id: string
        // existence: Existence
        // attributes: RenderedAttribute[]
        // modifiers: IntermediateBaseRecord[]
      }
    >
    created_at: string | Date
    value: null | RecordValue
    priority: Priority | null
  }

export type RenderedEvaluationRelativeToHealthWorker = RenderedRecordRelativeToHealthWorkerDef<'evaluation', {
  employment_id: null | string
  provider: null | RenderedRecordProvider
  as_part_of_procedure: null | AsPartOfProcedure
  source_relations?: Array<
    IntermediateBaseRecord & {
      relation_name: string
      displays: RecordDisplays
      // patient_id: string
      // relation_snomed_concept_id: string
      // existence: Existence
      // attributes: RenderedAttribute[]
      // modifiers: IntermediateBaseRecord[]
    }
  >
  score?: never
}>

export type RenderedFindingRelativeToHealthWorker = RenderedRecordRelativeToHealthWorkerDef<'finding', {
  score: number | null
  existence: Existence
  provider: RenderedRecordProvider
  as_part_of_procedure: AsPartOfProcedure
}>

export type RenderedProcedureRelativeToHealthWorker = RenderedRecordRelativeToHealthWorkerDef<'procedure', {
  provider: RenderedRecordProvider
  as_part_of_procedure: null | AsPartOfProcedure
}>

export type RenderedRecordRelativeToHealthWorker =
  | RenderedFindingRelativeToHealthWorker
  | RenderedEvaluationRelativeToHealthWorker
  | RenderedProcedureRelativeToHealthWorker

export type RenderedPositiveRecordRelativeToHealthWorker =
  | RenderedFindingRelativeToHealthWorker
  | RenderedEvaluationRelativeToHealthWorker

export type RenderedMeasurementRelativeToHealthWorker =
  & RenderedFindingRelativeToHealthWorker
  & {
    value: RecordValueMeasurement
  }

// A medication on the patient's record, read back as the (taking_medication ...) it was inserted as
export type RenderedPatientMedication =
  & RenderedFindingRelativeToHealthWorker
  & {
    patient_encounter_employee_id: string
    taking_medication: Lang['taking_medication']
    // The node in normal form
    s_expression: string
    // The manufactured medication, when one was picked
    brand: MedicinalProductBrand | null
    // The record of the condition the patient takes it for, when they said and it still stands
    taken_for_record_id: string | null
    // With what its concept and brand say of it filled in
    in_full: MedicationInFull
    // As shown in a list of medications: its title, then its strength and form, then how it is taken
    lines: MedicationLines
  }

export type RenderedBriefHistoryRelativeToHealthWorker =
  & RenderedFindingRelativeToHealthWorker
  & {
    pertaining_to_key: CommonConditionKey
  }

export type AppUser = string | 'admin'

export type Alert = {
  message: string
  level: 'error' | 'warning' | 'success'
  actions?: {
    text: string
    href: string
    method?: 'GET' | 'POST'
    target?: '_blank'
  }[]
}

export type Existence = 'Yes' | 'No' | 'Unknown'

// The brief history page's answers as they stand, whether or not yet submitted
export type CommonConditionAnswers = {
  [c in CommonConditionKey]?: Maybe<Existence>
}

export type MostRecentBriefHistoryFindings = {
  [c in CommonConditionKey]?: RenderedBriefHistoryRelativeToHealthWorker
}

/*
  A record keeping a condition active (a finding, status or diagnosis), with its s_expression: what
  the page sends to findings/[id]/resolved to resolve it
*/
export type ActiveConditionRecord = (RenderedFindingRelativeToHealthWorker | RenderedEvaluationRelativeToHealthWorker) & {
  s_expression: string
}

export type ActiveBriefHistoryRecords = {
  [c in CommonConditionKey]: ActiveConditionRecord[]
}

type SignShared<Category> = FindingRelatedModifiers & {
  clinical_finding_s_expression: string
  name: string
  description: string | null
  category: Category
  key?: string
  priority?: Maybe<Priority>
}

export type WarningSignDef<Priority extends 'Urgent' | 'Very urgent' | 'Emergency'> = SignShared<Priority> & {
  key: WarningSignKey
  priority: Priority
  excluding_s_expressions?: string[]
  prompt_when_s_expression?: string
  prompt_when_not_s_expression?: string
}

export type WarningSign = Omit<WarningSignDef<'Urgent' | 'Very urgent' | 'Emergency'>, 'category'> & {
  category: string
  subcategory?: string
}

export type CommonSymptom = SignShared<'Common Symptoms'> & { key: string }

/*
  A finding the adult guide lists on a page gated on a body site, such as the ear page's
  "Pain of ear". Its category is the site's label, which heads its table on the warning signs page.
*/
export type FindingSiteSign = SignShared<string> & { key: string }

export type FindingSite = {
  label: string
  snomed_concept: { name: string; category: 'body structure' }
  // The sites a patient presenting with this one does not mean, sent along with a search so findings sited there are dropped
  excluding_structures: string[]
  signs: FindingSiteSign[]
}

export type EnteredFinding = {
  s_expression: string
  display: string
  priority?: Maybe<Priority>
}

export type WarningSignWithMaybeRecord = (WarningSign | CommonSymptom | FindingSiteSign | SignShared<'Search Results' | 'Prior record' | 'Follow up'>) & {
  existing_record?: {
    id: string
    existence: Existence
    augmented?: EnteredFinding
  }
}

// A finding site as the warning signs page receives it, its signs matched with the encounter's prior records
export type FindingSiteWithMaybeRecords = Omit<FindingSite, 'signs'> & { signs: WarningSignWithMaybeRecord[] }

export type IntermediateProcedureRecord = {
  created_at: Date
  id: string
  snomed_concept_id: string
  name: string
  patient_encounter_id: string
  value_snomed_concept_id: null | string
}

export type RenderedRoom = {
  id: string
  name: string
  departments: string[]
  occupied_by_patient: null | {
    id: string
    name: string | null
  }
}

export type RenderedTaskToBeDone =
  | Lang['link'] & {
    existing_record?: never
  }
  | Lang['procedure'] & {
    description: string
    displays: RecordDisplays
    s_expression: string
    existing_record: null | RenderedProcedureRelativeToHealthWorker
  }
  | Lang['finding'] & {
    description: string
    displays: RecordDisplays
    s_expression: string
    existing_record: null | RenderedFindingRelativeToHealthWorker
  }
  | Lang['measurement'] & {
    description: string
    displays: RecordDisplays
    s_expression: string
    existing_record: null | (RenderedFindingRelativeToHealthWorker & { value: RecordValueMeasurement })
  }

export type RenderedManageTaskToBeDone = RenderedTaskToBeDone & { atom: 'procedure' }

export type TaskGroup = {
  completed: boolean
  due_to: Array<RenderedFindingRelativeToHealthWorker | RenderedEvaluationRelativeToHealthWorker>
  tasks: RenderedTaskToBeDone[]
  // description?: string
}

export type AgeDetermination =
  | 'adult'
  | 'older child'
  | 'younger child'

export type ReferenceRange = {
  measurement_snomed_concept_id: string
  condition_codes?: readonly string[]
  normal_min: number
  normal_max: number
  critical_min?: number
  critical_max?: number
  units: string
  reference_source: string
  evidence_level?: string
  clinical_context: string
}

export type ReferenceRangeX = {
  low: number
  high: number
  color: 'green' | 'yellow' | 'orange' | 'red'
}

export type TriageAssignPriorityTableRow = {
  type: 'chief complaint/warning sign' | 'measurement' | 'assessment'
  organization_id: string
  finding: RenderedFindingRelativeToHealthWorker | RenderedEvaluationRelativeToHealthWorker
  previous: RenderedFindingRelativeToHealthWorker | null
  reference_ranges?: Maybe<ReferenceRangeX[]>
}

type OrganizationWait = {
  status: 'open (short wait)'
  minutes: number
  display: string
} | {
  status: 'open (long wait)'
  minutes: number
  display: string
} | {
  status: 'closing soon'
  minutes: number
  display: string
} | {
  status: 'closed'
}

type NearestOrganizationEmployee = {
  id: string
  name: string
  role: string
}

type OrganizationDepartment = {
  id: string
  name: string
  requires_triage: boolean
}

export type NearestOrganizationSearchResult = {
  id: string
  name: string
  category: string | null
  address: string | null
  locality: string | null
  location: Coordinates
  distance_meters: number
  google_maps_link: string
  status: string
  admins: NearestOrganizationEmployee[]
  doctors: NearestOrganizationEmployee[]
  departments: OrganizationDepartment[]
  business_hours: string
  wait: OrganizationWait
  re_opens: {
    display: string
  }
}

export type PatientProfileSummary = {
  id: string
  personal: {
    name: string
    first_names: string
    preferred_name: string | null
    surname: string | null
    phone_number: string | null
    sex: string | null
    gender: string | null
    ethnicity: string | null
    date_of_birth: string | null
    national_id_number: string | null
    preferred_language_code_iso_639_2_b: string | null
    description: string | null
  }
  nearest_health_care: {
    primary_doctor_name: string | null
    nearest_organization_id: string | null
    nearest_organization_name: string | null
  }
  address: {
    street: string | null
    locality: string | null
    administrative_area_level_1: string | null
    administrative_area_level_2: string | null
  }
  age: RenderedPatientAge | null
  completed_registration: boolean | null
  family_history: RenderedRecordRelativeToHealthWorker[]
  occupation: RenderedRecordRelativeToHealthWorker[]
  allergies: RenderedRecordRelativeToHealthWorker[]
  pre_existing_conditions: RenderedRecordRelativeToHealthWorker[]
  past_medical_conditions: RenderedRecordRelativeToHealthWorker[]
  major_surgeries: RenderedRecordRelativeToHealthWorker[]
}

export type SearchResults<SearchTerms, RenderedResult> = {
  page: number
  rows_per_page: number
  results: RenderedResult[]
  has_next_page: boolean
  search_terms: SearchTerms
}

export type RenderedEmploymentRow = {
  id: string
  health_worker_id: string
  health_worker_name: string
  organization_id: string
  organization_name: string
  role: string
  is_admin: boolean
  seniority_order: number
  created_at: string
}

export type RenderedEventListenerStatus = {
  listener_name: string
  status: 'processed' | 'error' | 'processing' | 'pending'
  error_message: string | null
}

export type RenderedEventRow = {
  id: string
  type: string
  created_at: string
  all_processed_at: string | null
  error_message: string | null
  listener_names: string[]
  listeners: RenderedEventListenerStatus[]
}

export type EvaluatedRecord = DeepMaybe<{
  score: number
  priority: Priority
}>

export type SnomedConcept = { id: string; name: string; category: SnomedCategory; s_expression: string; snomed_concept_id: string }

export type NavLinks = {
  step: string
  route: string
}[]

export type SnomedWarningSignSearchResult = FindingRelatedModifiers & {
  clinical_finding_s_expression: string
  snomed_concept_id: string
  name: string
  description: SnomedCategory
  priority: Maybe<'Urgent' | 'Very urgent' | 'Emergency'>
  priority_by_virtue_of_matching_warning_sign: Maybe<string>
  // Set when the search was filtered by a finding site: the more specific of that and the concept's own
  chosen_finding_site: Maybe<FindingSiteSnomedConcept>
  best_similarity: number
  category: 'Search Results'
}

export type AsyncSearchHookResult<T> = {
  loading: boolean
  search: {
    query: string
    page: number
    delay: null | number
    active_request: null | XMLHttpRequest
    pages: {
      results: OptionalUndefinedFields<T>[]
      page: number
    }[]
    has_next_page: boolean
  }
  search_route: string
  results: OptionalUndefinedFields<T>[]
  loadMore?(): void
  setQuery: (query: string) => void
}

export type MailingListRecipient = {
  name: string
  email: string
  entrypoint: 'mailing_list_signup' | 'general_inquiry' | 'book_a_demo' | 'book_an_intro_call' | 'request_investor_deck'
  interest?: string | undefined
  message?: string | undefined
  support?: string | undefined
}

export type SidebarProps = {
  top: ComponentChild
  bottom?: ComponentChild
  route: string
  params: Record<string, string>
  urlSearchParams: URLSearchParams
  nav_links: LinkDef[]
  tutorial?: boolean
}

export type NewRecordsToConsider = {
  // workflow: Workflow
  // step: string
  procedure_id?: string
  patient_id: string
  patient_encounter_id: string
  patient_age_determination: AgeDetermination
  records: {
    id: string
    existence: 'Yes' | 'No' | 'Unknown'
  }[]
  // The task the health worker said they were done with when these records were made, as when
  // none of a check_for task's findings apply. EvaluationAdded never carries one.
  task_description_completed?: string
}

export type NewRecordsToConsiderWithSatisfyingDueToIds = NewRecordsToConsider
export type ApplicableRuleEffectTask = {
  type: 'task'
}

export type ApplicableRuleEffectSystemPriorityEvaluation = {
  type: 'system_priority_evaluation'
  priority: WarningSignPriority
}

export type ApplicableRuleEffectSystemDiagnosisRule = {
  type: 'system_diagnosis_rule'
  snomed_concept: {
    id: string
    name: string
    category: SnomedCategory
  }
  certainty: DiagnosisCertainty
}

export type ApplicableRuleEffect =
  | ApplicableRuleEffectTask
  | ApplicableRuleEffectSystemPriorityEvaluation
  | ApplicableRuleEffectSystemDiagnosisRule

export type ApplicableRule = {
  id: string
  description: string
  matching_finding_ids: string[]
  due_to: QueryableEvidenceNode
  rule_effect: ApplicableRuleEffect
}

export type RuleRunnerInput = NewRecordsToConsiderWithSatisfyingDueToIds & {
  listener_id: string
  listener_name: string
}

export type EncounterEmployeePresence = {
  health_worker_id: string
  employee_id: string
  patient_encounter_employee_id: string
}

export type OrganizationState = {
  organization: RenderedOrganization
  /**
   * /app/organizations/${organization_id}
   */
  organization_pathname: string
  organization_id: string
  organization_employment: HealthWorkerOrganization
  employee: RenderedEmployee
  employment_id: string
  is_admin_at_organization: boolean
}

export type OrganizationContext<T = Record<never, never>> = LoggedInHealthWorkerContext<OrganizationState & T>

export type OpenEncounterState = OrganizationState & {
  patient: RenderedPatient
  patient_age_determination: AgeDetermination | null
  patient_id: string
  encounter: RenderedPatientOpenEncounter
  patient_encounter_id: string
  encounter_employee_presence: EncounterEmployeePresence | null
  encounter_expected_to_not_exist_after_post?: true
  open_encounter_pathname: string
}

/**
 * What the workflow middleware attaches for every request, GET or POST.
 */
export type WorkflowPostState = {
  workflow: Workflow
  step: string
  workflow_snomed_concept: SnomedConcept
  workflow_step_snomed_concept: SnomedConcept | null
  workflow_status: WorkflowStatus
  previously_completed_step: boolean
  previously_completed_procedures_promise: Promise<Result<PreviouslyCompletedProcedures>>
  encounter_employee_presence: EncounterEmployeePresence
  patient_encounter_employee_id: string
}

/**
 * What the patient drawer needs. Fetched by OpenEncounterWorkflowPage only,
 * so POST handlers do not pay for it.
 */
export type WorkflowGetState = WorkflowPostState & {
  this_visit_findings: RenderedSidebarWorkflow[]
  this_visit_diagnoses: RenderedEvaluationRelativeToHealthWorker[]
  priority_evaluation: null | RenderedEvaluationRelativeToHealthWorker
  patient_history: RenderedPatientHistory
  escalation_candidates: RenderedEmployeeWithPresenceAndSeniority[]
  nearest_hospital: RenderedOrganization | null
}

export type OpenEncounterWorkflowPostState = OpenEncounterState & WorkflowPostState
export type OpenEncounterWorkflowGetState = OpenEncounterState & WorkflowGetState

export type OpenEncounterContext<T = Record<never, never>> = LoggedInHealthWorkerContext<
  OpenEncounterState & T
>

export type OpenEncounterWorkflowPostContext<T = Record<never, never>> = LoggedInHealthWorkerContext<
  OpenEncounterWorkflowPostState & T
>

// Fresh's Context is invariant in its state, so this does not extend OpenEncounterWorkflowPostContext
// even though its state extends the post state.
export type OpenEncounterWorkflowGetContext<T = Record<never, never>> = LoggedInHealthWorkerContext<
  OpenEncounterWorkflowGetState & T
>

export type TriageState<T = Record<never, never>> = OpenEncounterWorkflowPostState & T & {
  patient_age_determination: AgeDetermination
}

export type TriageGetState<T = Record<never, never>> = OpenEncounterWorkflowGetState & T & {
  patient_age_determination: AgeDetermination
}

export type TriageContext<T = Record<never, never>> = LoggedInHealthWorkerContext<TriageState<T>>

export type TriageGetContext<T = Record<never, never>> = LoggedInHealthWorkerContext<TriageGetState<T>>

export type FindingRelatedModifiers = {
  predefined_attributes: {
    s_expression: string
  }[]
  relevant_qualifiers: {
    s_expression: string
  }[]
  onset_required: boolean
}

/*
  A finding the health worker is prompted to check for, carrying what the warning signs
  page needs to treat it like a sign: the modifiers for the finding modal and the tasks it
  belongs to, so that saying none of them apply can mark those tasks done.
*/
export type FindingToCheckFor = FindingRelatedModifiers & {
  s_expression: string
  name: string
  task_ids: string[]
  existing_record: null | {
    id: string
    s_expression: string
    existence: Existence
  }
}

export type RulesDryRun = {
  findings_to_check_for: FindingToCheckFor[]
  would_indicate_diagnoses: {
    diagnosis: ApplicableRuleEffectSystemDiagnosisRule[]
    would_indicate_priority: null | Priority
    findings_to_check_for: FindingToCheckFor[]
  }[]
  would_indicate_priority: null | Priority
}

export type TasksDividedByPermission = {
  tasks_i_can_do_without_approval_needed: RenderedManageTaskToBeDone[]
  tasks_i_can_do_with_approval: RenderedManageTaskToBeDone[]
  tasks_i_cant_ever_do: RenderedManageTaskToBeDone[]
  tasks_can_be_approved_by: Map<RenderedEmployeeWithPresenceAndSeniority, RenderedManageTaskToBeDone[]>
  tasks_can_be_done_by: Map<RenderedEmployeeWithPresenceAndSeniority, RenderedManageTaskToBeDone[]>
}

export type TaskPermissions = {
  type: 'no_approval_needed'
} | {
  type: 'approval_needed'
  permitted: string
  employees_who_can_approve: {
    on_duty: RenderedEmployeeWithPresenceAndSeniority[]
    off_duty: RenderedEmployeeWithPresenceAndSeniority[]
  }
} | {
  type: 'cant_do'
  permitted: string
  employees_who_can_do: {
    on_duty: RenderedEmployeeWithPresenceAndSeniority[]
    off_duty: RenderedEmployeeWithPresenceAndSeniority[]
  }
}

export type TaskWithPermissions = {
  task: RenderedManageTaskToBeDone
  permissions: TaskPermissions
}

export type TaskGroupWithPermissions = {
  due_to: TaskGroup['due_to']
  tasks: TaskWithPermissions[]
}

export type TriageNextStepRecommendations = {
  next_step: TriageRoutePatientNextStep
  employees_with_tasks: {
    employee: RenderedEmployeeWithPresenceAndSeniority
    tasks_they_can_do_that_i_cant: TaskWithPermissions[]
    tasks_they_can_approve_i_cant: TaskWithPermissions[]
  }[]
  to_be_notified: RenderedEmployeeWithPresenceAndSeniority[]
  tasks_identified_requiring_staff_not_on_duty_at_this_facility: boolean
}
export type RecommendedMedicineWithPatientCase = Omit<Medicine, 'schedules'> & {
  patient_case: ParsedPatientCase
  schedules: AppliedDose[]
}

// One EML row (form/route/dose spec) recommended for this patient, along with
// the positive records whose ICD-10 codes contributed to the match. The
// patient case is omitted (its Decimal measurements can't serialize as island
// props): the schedules already have it applied.
export type RecommendedMedicineOption = Omit<RecommendedMedicineWithPatientCase, 'patient_case'> & {
  due_to: RenderedPositiveRecordRelativeToHealthWorker[]
}

// All the recommended options for a single medicine name, with due_to unioned
// across the options.
export type RecommendedMedicineGroup = {
  medicine_name: string
  due_to: RenderedPositiveRecordRelativeToHealthWorker[]
  forms: {
    form: string
    route: string
    form_route: string
    options: RecommendedMedicineOption[]
  }[]
}

export type PerSize = 'kg' | 'm2' | { kg: number }

export type TimeUnit = 'second' | 'minute' | 'hour' | 'day' | 'week' | 'month' | 'year'

export type TimeSpecification = {
  value: number | [min: number, max: number]
  units: TimeUnit
}

export type ExactTimeSpecification = TimeSpecification & {
  value: number
}

export type RecommendedMedicineOptionWithPermissions = {
  option: RecommendedMedicineOption
  permissions: TaskPermissions
}

export type MedicineGroupWithPermissions = {
  name: string
  due_to: RenderedPositiveRecordRelativeToHealthWorker[]
  facility_availabilities: {
    facility: {
      id: string
      name: string
    }
    stock_level: 'out' | 'low' | 'in_stock'
  }[]
  aware: null | 'Watch' | 'Access' | 'Reserve'
  guidelines: null | {
    document_name: string // Paediatric STGs and EML 2023
    href: string
  }
  forms: {
    form_route: string
    options: RecommendedMedicineOptionWithPermissions[]
  }[]
}

// A card in the recommended care plan: everything due to one set of positive
// records — tasks to be done plus medicines that could be prescribed.
export type CarePlanGroup = TaskGroupWithPermissions & {
  medicines: MedicineGroupWithPermissions[]
}

export type FindingModalMetadata = {
  display: string
  predefined_attributes: {
    s_expression: string
  }[]
  inherent_qualifiers: Lang['qualifier'][]
  optional_relevant_qualifiers: {
    s_expression: string
  }[]
  priority?: Maybe<Priority>
  onset_required: boolean
}

export type HypotheticalDueToMatch = {
  due_to_id: string
  s_expression: string
  history: FindingOrConditionHistory
}
// Every dose is the same, as of most medications
export type SingleScheduleDose = {
  type: 'single'
  // What every strength is per, or null when per unit of presentation (a tablet)
  per: MedicationPer
  // One per active ingredient, in the order the product names them
  strengths: MedicationStrength[]
}

// A brand sold as a pack of several kinds of dose, as of pink and yellow tablets, each taken on a schedule of its own
export type MultiScheduleDose = {
  type: 'multi'
  // What every strength of every dose is per, or null when per unit of presentation (a tablet)
  per: MedicationPer
  doses: {
    // Tells the doses of the pack apart, "Pink tablet" or "125 mg capsule"
    description: string
    // One per active ingredient of this dose
    strengths: MedicationStrength[]
  }[]
}

export type ScheduleDose = SingleScheduleDose | MultiScheduleDose

// One of the doses of a pack, with what it is in full: "Pink tablet (drospirenone 3 mg + ethinylestradiol 0.02 mg)"
export type PackDoseWithDetail = MultiScheduleDose['doses'][number] & { detail: string }

// As a brand is registered in. That of a single dose is the brand's own detail.
export type ScheduleDoseWithDetail =
  | SingleScheduleDose
  | (Omit<MultiScheduleDose, 'doses'> & { doses: PackDoseWithDetail[] })
