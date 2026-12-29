import { beginStateUpdateRead, bindStateUpdateRead } from "./state-update-read-fence";
import type {OperationIntegrity,IndependentOperation,OperationReceipt,IndependentResolutionCommand,IndependentResolutionReceipt,IndependentIntentRead} from "./operation-integrity";
import { classifyCreateAcknowledgement, type RecordCreateAcknowledgement } from "./record-create-evidence";
import type { AttendanceCreationCommand } from "./attendance-command-origin";
import {type OperationalCalendar,type OperationalDayCommand,type OperationalDayContract} from "./operational-calendar";
import {asCaptureCommand,type CaptureTimeConfig,type CaptureTimeCommand,type CaptureTimeRead} from "./capture-time";
import { PANEL_ACCEPT, assertPanelResponseCompatibility, type PanelCompatibility } from "./panel-compatibility";
import type {AttendanceRepetitionCommand, AttendanceRepetitionPolicy} from "./attendance-repetition";
import {attendanceRepetitionMetadata,attendanceRepetitionPolicy} from "./attendance-repetition";
import {createManifestNegotiationRequest,manifestNegotiationPath,validateManifestNegotiation,recordNegotiationDiagnostic} from "./revision-negotiation";
import { revisionReadPath, assertRevisionRequestBinding, assertRevisionResponseShape, validateRevisionDownload, validateRevisionManifest, RevisionReceiptError, type RevisionManifest, type RevisionResource, type RevisionDownload } from "./revision-receipts";
import {workflowWriteMetadata, type WorkflowWriteCommand, type WorkflowWriteContract} from "./workflow-write-contract";
import {verifyPresentationDefinition,type SubjectPresentationConfig,type SubjectPresentationDefinition,type SubjectPresentationProjection} from "./subject-presentation";
import { verifyWorkflowSearchComparison, SearchComparisonError, type WorkflowSearchComparison } from "./search-comparison";
import { stateUpdateScheduleMetadata, stateUpdateScheduleRequest, type StateUpdateScheduleMetadata } from "./state-update-schedule";
import { compositeIdentityKey } from "./state-update-identity";
import { config, trimTrailingSlash } from "./config";
import { readAccessIdentity, sameAccessIdentity } from "./session-identity";

export type ApiEnvelope<T> =
  | {
      ok: true;
      data: T;
    }
  | {
      ok: false;
      error: {
        code: string;
        details?: unknown;
        message: string;
      };
    };

export type LoginResponse = {
  accessToken: string;
  tokenType: "Bearer";
  expiresIn: number;
  refreshToken?: string;
};

export type LoginSelectionOption = {
  organization: {
    name: string;
  };
  selectionId: string;
};

export type LoginSelectionRequiredResponse = {
  challenge: string;
  challengeNonce?: string;
  expiresIn: number;
  organizations: LoginSelectionOption[];
  preferredSelectionId?: string;
  status: "selection_required";
};

export type LoginResult = LoginResponse | LoginSelectionRequiredResponse;

export type RefreshResponse = {
  accessToken: string;
  tokenType: "Bearer";
  expiresIn: number;
  refreshToken?: string;
};

export type MeResponse = {
  app: {
    id: string;
    clientId: string;
    name: string;
    slug: string;
  };
  user: {
    id: string;
    email: string;
    name: string | null;
  };
};

export type Contract = {
  id: string;
  name: string;
  role: "ADMIN" | "MEMBER";
};

export type ContextResponse = {
  organization: {
    id: string;
    name: string;
  };
  contracts: Contract[];
};

export type EntitySummary = {
  id: string;
  name: string;
  slug: string;
  icon: string | null;
  active: boolean;
};

export type AppViewType = "RECORDS" | "WORKFLOW" | "REPORT" | "BOARD" | "DASHBOARD" | "PANEL";

export type RecordsAppViewConfig = {
  entityTypeId: string;
};

export type ReportAppViewConfig =
  | {
      entityTypeId: string;
      presentationMode: "CURRENT_STATUS";
      currentStatus: {
        subjectFieldId?: string;
        relationFieldId?: string;
        stateFieldId?: string;
        requiredValueFieldId?: string;
        dateFieldId?: string;
        orderFieldId?: string;
        displayFieldIds?: string[];
      };
      timeFilter?: ReportTimeFilterConfig;
      valueDisplay?: Record<string, ReportSelectValueDisplay>;
    }
  | {
      entityTypeId: string;
      presentationMode: "LATEST_BY_RELATION";
      latestByRelation: {
        relatedEntityTypeId: string;
        relationFieldId: string;
        orderFieldId: string;
        requiredValueFieldId?: string;
        displayFieldIds: string[];
      };
      timeFilter?: ReportTimeFilterConfig;
      valueDisplay?: Record<string, ReportSelectValueDisplay>;
    }
  | ({
      entityTypeId: string;
      dateFieldId: string;
      timeFilter?: ReportTimeFilterConfig;
      valueDisplay?: Record<string, ReportSelectValueDisplay>;
    } & (
      | {
      presentationMode: "TABLE";
      table: {
        visibleFieldIds: string[];
        defaultSortFieldId?: string;
        defaultSortDirection: "asc" | "desc";
      };
    }
  | {
      presentationMode: "MATRIX";
      matrix: {
        rowFieldId: string;
        columnFieldId: string;
        valueFieldId: string;
        summaryFieldId?: string;
      };
    }
    ));

export type ReportTimeFilterConfig = {
  mode: "RANGE" | "MONTH";
  defaultPeriod: "CURRENT_MONTH";
  allowChange: boolean;
};

export type ReportSelectValueDisplay = "LABEL" | "INTERNAL_VALUE";

export type WorkflowCodeSearchField = { id: string; key: string; name: string; type: "TEXT" | "TEXTAREA" };

export type AttendanceWorkflowConfig = {
  operationIntegrity?: OperationIntegrity;
  transitionNotice?: import("./transition-notice").TransitionNotice;
  captureTime?: CaptureTimeConfig;
  operationalCalendar?: OperationalCalendar;
  repetitionPolicy?: AttendanceRepetitionPolicy;
  workflowWritePolicy?: unknown;
  subjectPresentation?: SubjectPresentationConfig;
  codeSearch?: { fieldId: string };
  contextFieldIds?: string[];
  dateFieldId: string;
  defaultCheckInOptionId?: string;
  observationFieldId?: string;
  personFieldId: string;
  sourceEntityTypeId: string;
  statusFieldId: string;
  targetEntityTypeId: string;
  workflowKey: "attendance";
};

export type StateUpdateWorkflowConfig = {
  operationIntegrity?: OperationIntegrity;
  workflowWritePolicy?: unknown;
  subjectPresentation?: SubjectPresentationConfig;
  codeSearch?: { fieldId: string };
  dateFieldId?: string;
  extraFieldIds?: string[];
  historyMode?: StateUpdateHistoryMode;
  sourceEntityTypeId: string;
  stateFields?: {
    defaultOptionId?: string;
    fieldId: string;
    required?: boolean;
  }[];
  subjectFieldId: string;
  targetEntityTypeId: string;
  uniqueness?: StateUpdateUniqueness | { mode: StateUpdateUniqueness; definitionId?: string; identityVersion?: 1; fieldIds?: string[] };
  workflowKey: "state-update";
};

export type WorkflowAppViewConfig =
  | AttendanceWorkflowConfig
  | StateUpdateWorkflowConfig
  | (Record<string, unknown> & { workflowKey?: string });
export type BoardAppViewConfig = Record<string, unknown>;
export type DashboardAppViewConfig = Record<string, unknown>;
export type PanelFilterValueType = "TEXT" | "NUMBER" | "DATE" | "BOOLEAN" | "OPTION" | "RECORD";

export type PanelFilterConfig = {
  temporal?: {modes:("DAY"|"PERIOD")[];initialMode:"DAY"|"PERIOD"};
  id: string;
  label?: string;
  required?: boolean;
  valueType: PanelFilterValueType;
  defaultValue?: { type: "TODAY"; timeZone: string } | { type:"OPERATIONAL_TODAY"; calendarAppViewId:string; calendar?:OperationalCalendar; calendarKey?:string };
};

export type PanelKpiFormat =
  | "NUMBER"
  | "INTEGER"
  | "DECIMAL"
  | "MONEY"
  | "PERCENT"
  | "DATE"
  | "DATETIME";

export type PanelPercentScale = "RATIO" | "WHOLE";

export type PanelKpiConfig = {
  metricId?: string;
  composition?: {
      metricAId: string;
      metricBId: string;
      operation: "ADD" | "SUBTRACT" | "MULTIPLY" | "DIVIDE";
    };
} & ({
  label: string;
  format: Exclude<PanelKpiFormat, "MONEY" | "PERCENT">;
  currencyCode?: never;
  percentScale?: never;
} | {
  label: string;
  format: "MONEY";
  currencyCode: string;
  percentScale?: never;
} | {
  label: string;
  format: "PERCENT";
  percentScale: PanelPercentScale;
  currencyCode?: never;
});

export type PanelRuntimeKpiConfig = {
  currencyCode?: string;
  format?: PanelKpiFormat;
  label?: string;
  metricId?: string;
  percentScale?: PanelPercentScale;
} & Record<string, unknown>;

export type PanelMetricResult = {
  calculatedAt: string;
  datasetId: string;
  id: string;
  value: number | string | null;
  valueType: "NUMBER" | "DATE" | "DATETIME";
};

export type PanelDatasetConfig = {
  groupBy?: { relationFieldId: string; primaryFieldId?: string; secondaryFieldId?: string };
  relationCounts?: {
    id: string;
    label: string;
    sourceEntityTypeId: string;
    relationFieldId: string;
    filters?: { type: "FIELD_VALUE"; fieldId: string; operator: "EQ" | "IN" | "HAS_VALUE"; value?: unknown; values?: unknown[] }[];
    difference?: { fieldId: string; label: string; emptyLabel: string };
  }[];
  id: string;
  name?: string;
  relatedFields?: { relationFieldId: string; fieldId: string }[];
  filters?: ({ type: "PANEL_FILTER"; filterId: string; fieldId: string; operator: "EQ" | "IN" } |
    { type: "FIELD_VALUE"; fieldId: string; operator: "EQ" | "IN" | "HAS_VALUE" })[];
  source: {
    entityTypeId: string;
    type: "ENTITY";
  };
  transformation: {
    fieldIds: string[];
    pagination?: {
      pageSize: number;
    };
    type: "RECORDS" | "LATEST_BY_RELATION";
  } & Record<string, unknown>;
};

export type PanelTableConfig = {
  columns: {
    fieldId: string;
    captureTime?: {timeZone:string;operationalDateFieldId?:string};
    format?: string;
    label?: string;
    valueDisplay?: ReportSelectValueDisplay;
  }[];
  paginated?: boolean;
  searchable?: boolean;
};

type PanelModuleBase = {
  datasetId: string;
  id: string;
  layout: {
    h: number;
    w: number;
    x: number;
    y: number;
  };
  title?: string;
};

export type PanelModuleConfig = PanelModuleBase & (
  | {
      visualization: {
        config: PanelTableConfig;
        type: "TABLE";
      };
    }
  | {
      visualization: {
        config: PanelKpiConfig;
        type: "KPI";
      };
    }
);

export type PanelReporting = {enabled:boolean;formats:("XLSX"|"PDF")[];timeFilterId:string;presentationTimeZone?:string;moduleIds:string[]};
export type PanelAppViewConfig = {
  reporting?:PanelReporting;
  purpose?: import("./consultation-purpose").ConsultationPurpose;
  transitionNotice?: import("./transition-notice").TransitionNotice;
  calculatedFields?: [];
  datasets?: PanelDatasetConfig[];
  filters?: PanelFilterConfig[];
  layout?: {
    columns: number;
    rowHeight?: number;
  };
  metrics?: {
    aggregation: "COUNT" | "COUNT_VALUES" | "COUNT_DISTINCT" | "SUM" | "AVG" | "MIN" | "MAX";
    datasetId: string;
    fieldId?: string | null;
    filterIds: string[];
    id: string;
    name: string;
  }[];
  modules?: PanelModuleConfig[];
  schemaVersion?: 1;
};

export type RecordsAppView = {
  config: RecordsAppViewConfig;
  icon: string | null;
  id: string;
  name: string;
  slug: string;
  sortOrder: number;
  type: "RECORDS";
};

export type WorkflowAppView = {
  config: WorkflowAppViewConfig;
  icon: string | null;
  id: string;
  name: string;
  slug: string;
  sortOrder: number;
  type: "WORKFLOW";
};

export type ReportAppView = {
  config: ReportAppViewConfig;
  icon: string | null;
  id: string;
  name: string;
  slug: string;
  sortOrder: number;
  type: "REPORT";
};

export type BoardAppView = {
  config: BoardAppViewConfig;
  icon: string | null;
  id: string;
  name: string;
  slug: string;
  sortOrder: number;
  type: "BOARD";
};

export type DashboardAppView = {
  config: DashboardAppViewConfig;
  icon: string | null;
  id: string;
  name: string;
  slug: string;
  sortOrder: number;
  type: "DASHBOARD";
};
export type PanelAppView = {
  panelCompatibility?: PanelCompatibility;
  config: PanelAppViewConfig;
  configRevision?: string;
  icon: string | null;
  id: string;
  name: string;
  slug: string;
  sortOrder: number;
  type: "PANEL";
};

export type AppView = RecordsAppView | WorkflowAppView | ReportAppView | BoardAppView | DashboardAppView | PanelAppView;

export type EntityFieldType =
  | "BOOLEAN"
  | "DATE"
  | "DATETIME"
  | "DECIMAL"
  | "EMAIL"
  | "FILE"
  | "IMAGE"
  | "INTEGER"
  | "MONEY"
  | "MULTISELECT"
  | "PHONE"
  | "RELATION"
  | "SELECT"
  | "TEXT"
  | "TEXTAREA"
  | "TIME"
  | "URL";

export type EntityField = {
  id: string;
  key: string;
  name: string;
  type: EntityFieldType;
  required: boolean;
  unique?: boolean;
  searchable?: boolean;
  multiple?: boolean;
  active?: boolean;
  order?: number;
  config?: Record<string, unknown>;
  options?: {
    id: string;
    label: string;
    value: string;
    active: boolean;
    order: number;
  }[];
};

export type EntityDefinition = EntitySummary & {
  fields: EntityField[];
};

export type EntityRelationValue = {
  id: string;
  displayName: string;
  entityTypeId: string;
};

export type EntityRecordValue =
  | string
  | number
  | boolean
  | null
  | unknown[]
  | EntityRelationValue
  | EntityRelationValue[]
  | Record<string, unknown>;

export type EntityRecord = {
  id: string;
  displayName: string;
  updatedAt: string;
  values: Record<string, EntityRecordValue>;
};

export type EntityRecordPagination = {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
};

export type EntitiesResponse = {
  entities: EntitySummary[];
};

export type AppViewsResponse = {
  views: AppView[];
};

export type PanelQuery = {
  datasetId?: string;
  filters?: Record<string, unknown>;
  page?: number;
  pageSize?: number;
  search?: string;
};

export type PanelField = {
  captureTime?: {source:"DEVICE_CONFIRMATION"};
  emptyLabel?: string;
  id: string;
  name: string;
  options?: {
    id: string;
    label: string;
    value: string;
  }[];
  type: EntityFieldType;
};

export type PanelDataset = {
  coverage?: { source: "SERVER"; includesPending: false };
  grouping?: {
    relationFieldId: string;
    primaryFieldId?: string;
    secondaryFieldId?: string;
    totalRecords: number;
    groups: { key: string; relationRecordId: string | null; displayName: string; count: number; recordIds: string[] }[];
  };
  id: string;
  pagination: {
    unit?: "GROUP";
    hasMore: boolean;
    page: number;
    pageSize: number;
    total: number;
  };
  rows: {
    id: string;
    values: Record<string, EntityRecordValue>;
  }[];
  schema: {
    fields: PanelField[];
  };
};

export type PanelResponse = {
  reporting?:PanelReporting & {limits:{maxRows:number;maxSourceRows:number;maxPdfPages:number;maxBytes:number;maxColumns:number}};
  panelCompatibility?: PanelCompatibility;
  appView: {
    id: string;
    name: string;
    slug: string;
  };
  calculatedAt: string;
  configRevision: string;
  datasets: PanelDataset[];
  filters: PanelFilterConfig[];
  metrics?: PanelMetricResult[];
  moduleResults?: { moduleId: string; value: number | null; reason: string | null }[];
  modules: PanelModuleConfig[];
  schemaVersion: 1;
};

export type EntityDefinitionResponse = {
  entity: EntityDefinition;
};

export type EntityRecordsQuery = {
  direction?: "asc" | "desc";
  fieldIdHasValue?: string;
  page?: number;
  pageSize?: number;
  search?: string;
  sort?: "displayName" | "updatedAt" | `field:${string}` | `fieldId:${string}`;
};

export type EntityRecordsResponse = {
  records: EntityRecord[];
  pagination: EntityRecordPagination;
};

export type ReportQuery = {
  from?: string;
  search?: string;
  to?: string;
};

export type ReportResponse = {
  appView: {
    id: string;
    name: string;
    slug: string;
  };
  config: ReportAppViewConfig;
  entity: {
    id: string;
    name: string;
    slug: string;
  };
  fields: EntityField[];
  from: string;
  records: EntityRecord[];
  subjectEntity?: {
    id: string;
    name: string;
    singularName?: string;
    slug?: string;
  };
  to: string;
};

export type EntityRecordResponse = {
  createAcknowledgement?: RecordCreateAcknowledgement;
  createEvidence?: {version:1;kind:"identity-only";clientRequestId:string;recordId:string};
  createReceiptVersion?: 1;
  record: EntityRecord;
};

export type AttendanceWorkflowQuery = {
  searchFieldId?: string;
  date: string;
  personRecordId?: string;
  search?: string;
};

export type AttendanceStatusOption = {
  isDefaultCheckIn: boolean;
  label: string;
  optionId: string;
};

export type AttendanceContextField = {
  id: string;
  key?: string;
  name: string;
  required: boolean;
} & ({
  type: "SELECT";
  options: { label: string; optionId: string; order?: number; value?: string }[];
} | {
  type: "RELATION";
  multiple?: false;
  config: EntityField["config"];
});

// Read DTOs retain historical relation arrays until field metadata can interpret them.
export type AttendanceContextValues = Record<string, { label: string; optionId: string } | { id: string; displayName?: string } | string | null | unknown[]>;

export type AttendanceItem = {
  dailyRecordCount?: number;
  attendance: {
    creationCommand?: AttendanceCreationCommand;
    captureTime?: CaptureTimeRead;
  operationalDayContract?: OperationalDayContract;
    eventOccurredAt?: string;
    contextValues?: AttendanceContextValues;
    observation: string | null;
    recordId: string;
    statusLabel: string | null;
    statusOptionId: string | null;
    updatedAt: string;
  } | null;
  person: {
    presentation?:SubjectPresentationProjection;
    displayName: string;
    id: string;
  };
};

export type AttendanceLatestItem = {
  creationCommand?: AttendanceCreationCommand;
  captureTime?: CaptureTimeRead;
  operationalDayContract?: OperationalDayContract;
  eventOccurredAt?: string;
  attendanceRecordId: string;
  observation?: string | null;
  contextValues?: AttendanceContextValues;
  person: {
    presentation?:SubjectPresentationProjection;
    displayName: string;
    id: string;
  };
  statusLabel: string | null;
  statusOptionId: string | null;
  updatedAt: string;
};

export type AttendanceResponse = {
  captureTime?: CaptureTimeCommand;
  operationalDay?: OperationalDayCommand;
  operationalDayContract?: OperationalDayContract;
  repetitionPolicy?: AttendanceRepetitionPolicy;
  dailyRecords?: AttendanceItem[];
  daySnapshotCapabilities?: {version:1;maxPageSize:number};
  daySnapshot?: {version:1;page:number;pageSize:number;total:number;totalPages:number;hasMore:boolean};
  observationProjection?: {version: 1; fieldId: string};
  workflowWriteContract?: WorkflowWriteContract | null;
  searchFieldId?: string;
  codeSearchField?: WorkflowCodeSearchField;
  subjectPresentation?:SubjectPresentationDefinition;
  subjectPresentationIssue?:string;
  searchComparison?: WorkflowSearchComparison;
  appView: {
    id: string;
    name: string;
    slug: string;
  };
  contextFields?: AttendanceContextField[];
  date: string;
  items: AttendanceItem[];
  latest: AttendanceLatestItem[];
  sourceEntityType: {
    id: string;
    name: string;
  };
  stateFields?: StateUpdateField[];
  statuses: AttendanceStatusOption[];
  statusFieldId?: string;
  summary: {
    totalRegistered: number;
  };
  targetEntityType: {
    id: string;
    name: string;
  };
};

export type AttendanceBatchEntry = AttendanceRepetitionCommand & {
  targetLocalRecordId?: string;
  writeCommand?: WorkflowWriteCommand;
  contextValues?: Record<string, string | null>;
  expectedUpdatedAt?: string;
  observation?: string | null;
  overwrite?: boolean;
  personRecordId: string;
  statusOptionId: string;
};

export type AttendanceBatchRequest = {
  clientRequestId?: string;
  date: string;
  entries: AttendanceBatchEntry[];
};

export type AttendanceBatchResult =
  | {
      personRecordId: string;
      recordId: string;
      result: "CREATED" | "UNCHANGED" | "UPDATED";
    }
  | {
      existing: {
        recordId: string;
        statusLabel: string | null;
        statusOptionId: string | null;
        updatedAt: string;
      };
      personRecordId: string;
      requested: {
        statusLabel: string;
        statusOptionId: string;
      };
      result: "CONFLICT";
    }
  | {
      code: string;
      message: string;
      personRecordId: string;
      result: "ERROR";
    };

export type AttendanceBatchResponse = {
  appView: {
    id: string;
    name: string;
    slug: string;
  };
  date: string;
  results: AttendanceBatchResult[];
};

export type StateUpdateUniqueness = "none" | "subject" | "subject-date" | "subject-date-fields";
export type StateUpdateHistoryMode = "append" | "update-current";

export function normalizeStateUpdateUniqueness(input: unknown): StateUpdateUniqueness {
  const mode = input && typeof input === "object" && !Array.isArray(input)
    ? (input as { mode?: unknown }).mode : input;
  if (mode === "none" || mode === "subject" || mode === "subject-date" || mode === "subject-date-fields") return mode;
  throw new OpcoApiError("Configuracion de unicidad STATE_UPDATE invalida.", "INVALID_STATE_UPDATE_UNIQUENESS", 200);
}

export type CompositeStateIdentity = { version: 1; definitionId: string; values: Record<string, string> };

export type StateUpdateWorkflowQuery = {
  searchFieldId?: string;
  identity?: CompositeStateIdentity;
  date?: string;
  page?: number;
  pageSize?: number;
  search?: string;
  subjectRecordId?: string;
  subjectRecordIds?: string[];
  currentBatchCapabilities?: StateUpdateCurrentBatchCapabilities;
};

export type StateUpdateOption = {
  active?: boolean;
  id?: string;
  label: string;
  optionId: string;
  order?: number;
  value?: string;
};

export type StateUpdateField = {
  config?: EntityField["config"];
  defaultOptionId?: string;
  fieldType?: EntityFieldType | string | null;
  fieldId: string;
  key?: string;
  label: string;
  name?: string;
  options: StateUpdateOption[];
  required: boolean;
  type?: EntityFieldType;
};

export type StateUpdateSubject = {
  presentation?:SubjectPresentationProjection;
  displayName: string;
  id: string;
};

export type StateUpdateCurrentFieldValue = {
  fieldId: string;
  label: string | null;
  optionId: string | null;
  value?: EntityRecordValue;
};

export type StateUpdateConflictExtraValue = {
  fieldId: string;
  fieldLabel?: string | null;
  fieldType?: EntityFieldType | string | null;
  localValue?: EntityRecordValue;
  remoteValue?: EntityRecordValue;
};

export type StateUpdateCurrent = StateUpdateScheduleMetadata & {
  attendanceCreationCommand?: AttendanceCreationCommand;
  captureTime?: CaptureTimeRead;
  operationalDayContract?: OperationalDayContract;
  eventOccurredAt?:string;
  // Local read model only: an unsent scheduled intention can have no remote base.
  localExpectedUpdatedAt?: string | null;
  localScheduleReviewRequired?: boolean;
  extraValuesFormat?: "field-value";
  extraValues?: Record<string, EntityRecordValue>;
  recordId: string;
  stateValues: StateUpdateCurrentFieldValue[];
  updatedAt: string;
} | null;

export type StateUpdateItem = {
  current: StateUpdateCurrent;
  subject: StateUpdateSubject;
};

export type StateUpdateLatestItem = StateUpdateScheduleMetadata & {
  attendanceCreationCommand?: AttendanceCreationCommand;
  captureTime?: CaptureTimeRead;
  operationalDayContract?: OperationalDayContract;
  eventOccurredAt?:string;
  extraValuesFormat?: "field-value";
  date?: string | null;
  extraValues?: Record<string, EntityRecordValue>;
  fields?: {
    fieldId: string;
    label: string;
    value: EntityRecordValue;
  }[];
  recordId: string;
  stateValues?: StateUpdateCurrentFieldValue[];
  subject: StateUpdateSubject;
  updatedAt: string;
};

export type StateUpdateLatestPagination = {
  hasMore: boolean;
  page: number;
  pageSize: number;
  total: number;
};

export type StateUpdateSummary = {
  totalRegistered?: number;
  [key: string]: unknown;
};

export type StateUpdateCurrentBatchCapabilities = { version: 1; maxSubjects: number; configurationFingerprint: string };
export type StateUpdateCurrentBatch = { version: 1; requestedSubjectIds: string[];
  results: { subjectRecordId: string; status: "resolved" | "error"; code?: string }[] };

export type StateUpdateResponse = {
  captureTime?: CaptureTimeCommand;
  operationalDay?: OperationalDayCommand;
  operationalDayContract?: OperationalDayContract;
  repetitionPolicy?: AttendanceRepetitionPolicy;
  workflowWriteContract?: WorkflowWriteContract | null;
  currentBatchCapabilities?: StateUpdateCurrentBatchCapabilities;
  currentBatch?: StateUpdateCurrentBatch;
  contractId?: string;
  searchFieldId?: string;
  codeSearchField?: WorkflowCodeSearchField;
  subjectPresentation?:SubjectPresentationDefinition;
  subjectPresentationIssue?:string;
  searchComparison?: WorkflowSearchComparison;
  schedulePolicy?: import("./state-update-schedule").StateUpdateSchedulePolicy;
  scheduleResolution?: import("./state-update-schedule").StateUpdateScheduleResolution;
  identityFields?: StateUpdateField[];
  identityDefinition?: { version: 1; definitionId: string };
  identityContext?: CompositeStateIdentity | null;
  contextRequired?: boolean;
  appView: {
    id: string;
    name: string;
    slug: string;
  };
  date?: string;
  dateField?: EntityField | null;
  dateFieldId?: string;
  extraFields: EntityField[];
  historyMode: StateUpdateHistoryMode;
  items: StateUpdateItem[];
  latest?: StateUpdateLatestItem[];
  latestPagination?: StateUpdateLatestPagination;
  sourceEntityType: {
    id: string;
    name: string;
  };
  stateFields: StateUpdateField[];
  subjectFieldId: string;
  summary?: StateUpdateSummary;
  targetEntityType: {
    id: string;
    name: string;
  };
  uniqueness: StateUpdateUniqueness;
};

type StateUpdateRawCurrent = Omit<NonNullable<StateUpdateCurrent>, "stateValues"> & {
  stateValues?: StateUpdateCurrentFieldValue[];
  states?: Record<string, { label?: string | null; optionId?: string | null } | EntityRecordValue>;
};

type StateUpdateRawItem = Omit<StateUpdateItem, "current"> & {
  current: StateUpdateRawCurrent | null;
  reports?: { identity: CompositeStateIdentity; current: StateUpdateRawCurrent | null }[];
};

type StateUpdateRawLatestItem = Omit<StateUpdateLatestItem, "stateValues"> & {
  stateValues?: StateUpdateCurrentFieldValue[];
  states?: Record<string, { label?: string | null; optionId?: string | null } | EntityRecordValue>;
};

type StateUpdateRawLatest = StateUpdateRawLatestItem[] | {
  items?: StateUpdateRawLatestItem[];
  pagination?: Partial<StateUpdateLatestPagination>;
};

type StateUpdateRawField = StateUpdateField | {
  defaultOptionId?: string | null;
  field?: EntityField;
  fieldType?: EntityFieldType | string | null;
  options?: StateUpdateOption[];
  required?: boolean;
  type?: EntityFieldType | string | null;
};

type StateUpdateRawResponse = Omit<StateUpdateResponse, "items" | "latest" | "latestPagination" | "sourceEntityType" | "stateFields" | "uniqueness"> & {
  uniqueness?: StateUpdateUniqueness | { mode: StateUpdateUniqueness };
  workflow?: {
    repetitionPolicy?: AttendanceRepetitionPolicy;
    dateFieldId?: string | null;
    historyMode?: StateUpdateHistoryMode;
    subjectFieldId?: string;
    uniqueness?: StateUpdateUniqueness | { mode: StateUpdateUniqueness };
  };
  items?: StateUpdateRawItem[];
  latest?: StateUpdateRawLatest;
  sourceEntityType?: StateUpdateResponse["sourceEntityType"];
  stateFields?: StateUpdateRawField[];
  subjectEntityType?: StateUpdateResponse["sourceEntityType"];
  subjects?: StateUpdateRawItem[];
};

export type StateUpdateEntry = {independentOperation?:IndependentOperation} & AttendanceRepetitionCommand & StateUpdateScheduleMetadata & {
  writeCommand?: WorkflowWriteCommand;
  identity?: CompositeStateIdentity;
  expectedUpdatedAt?: string;
  extraValues?: Record<string, EntityRecordValue>;
  overwrite?: boolean;
  stateValues: {
    fieldId: string;
    label?: string | null;
    optionId?: string | null;
    value?: EntityRecordValue;
  }[];
  subjectRecordId: string;
};

export type StateUpdateRequest = StateUpdateEntry & {
  clientRequestId?: string;
  date?: string;
};

export type StateUpdateBatchResult = (
  | {
      scheduleApplication?: StateUpdateScheduleMetadata["scheduleApplication"];
      schedule?: StateUpdateScheduleMetadata["schedule"];
      recordId: string;
      result: "CREATED" | "UNCHANGED" | "UPDATED";
      subjectRecordId: string;
      updatedAt: string;
    }
  | {
      existing: StateUpdateScheduleMetadata & {
        captureTime?:CaptureTimeRead;
        eventOccurredAt?:string;
        extraValuesFormat?: "field-value";
        extraValues?: Record<string, EntityRecordValue>;
        recordId: string;
        stateValues: StateUpdateCurrentFieldValue[];
        updatedAt: string;
      };
      requested: StateUpdateScheduleMetadata & {
        writeCommand?:WorkflowWriteCommand;
        extraValuesFormat?: "field-value";
        extraValues?: Record<string, EntityRecordValue>;
        stateValues: StateUpdateCurrentFieldValue[];
      };
      extraValues?: StateUpdateConflictExtraValue[];
      resolutionReviewRequired?: boolean;
      independentResolutionDisagreement?:IndependentResolutionReceipt;
      conflictReason?: "CURRENT_VALUE_DIFFERS" | "EXPECTED_UPDATED_AT_MISMATCH" | "INDEPENDENT_OPERATION";
      result: "CONFLICT";
      subjectRecordId: string;
    }
  | {
      code: string;
      message: string;
      result: "ERROR";
      subjectRecordId: string;
    }) & {operationReceipt?:OperationReceipt;writeCommand?:WorkflowWriteCommand;captureTime?:CaptureTimeRead};

export type StateUpdateBatchResponse = {
  identity?: CompositeStateIdentity;
  appView: {
    id: string;
    name: string;
    slug: string;
  };
  date?: string;
  results: StateUpdateBatchResult[];
};

type StateUpdateApiConflictResult = {
  conflictReason?: "CURRENT_VALUE_DIFFERS" | "EXPECTED_UPDATED_AT_MISMATCH" | "INDEPENDENT_OPERATION";
  operationReceipt?:OperationReceipt;
  differences: {
    currentValue?: EntityRecordValue;
    existingValue?: EntityRecordValue;
    existingLabel?: string | null;
    existingOptionId?: string | null;
    fieldId: string;
    fieldLabel?: string | null;
    fieldType?: EntityFieldType | string | null;
    kind?: "extra" | "state" | string | null;
    localValue?: EntityRecordValue;
    remoteValue?: EntityRecordValue;
    requestedLabel?: string | null;
    requestedOptionId?: string | null;
    requestedValue?: EntityRecordValue;
    source?: "extra" | "state" | string | null;
  }[];
  existing: StateUpdateScheduleMetadata & {
    captureTime?:CaptureTimeRead;
    eventOccurredAt?:string;
    stateValues?: StateUpdateCurrentFieldValue[];
    extraValuesFormat?: "field-value";
    extraValues?: Record<string,EntityRecordValue>;
    recordId: string;
    updatedAt: string;
  };
  requested: StateUpdateScheduleMetadata & {
    states: Record<string, EntityRecordValue>;
  };
  result: "CONFLICT";
  subjectRecordId: string;
};

type StateUpdateApiResult =
  | Extract<StateUpdateBatchResult, { result: "CREATED" | "ERROR" | "UNCHANGED" | "UPDATED" }>
  | StateUpdateApiConflictResult;

type StateUpdateApiResponse = Omit<StateUpdateBatchResponse, "results"> & {
  result?: StateUpdateApiResult;
  results?: StateUpdateApiResult[];
};

export type CreateEntityRecordInput = {
  clientRequestId: string;
  values: Record<string, EntityRecordValue>;
};

export type UpdateEntityRecordInput = {
  clientRequestId?: string;
  expectedUpdatedAt?: string;
  values: Record<string, EntityRecordValue>;
};

export type ValidateUniqueEntityRecordInput = {
  fields: {
    fieldId: string;
    value: EntityRecordValue | undefined;
  }[];
  recordId?: string | null;
};

export type UniqueEntityRecordConflict = {
  conflictingRecordId: string | null;
  fieldId: string;
  fieldName: string;
  message: string;
  rejectedValue: string | number | boolean | null | (string | number | boolean | null)[];
};

export type UniqueEntityRecordValidationResponse = {
  available: boolean;
  conflicts: UniqueEntityRecordConflict[];
};

export class OpcoApiError extends Error {
  retryAfterMs?: number;
  constructor(
    message: string,
    public readonly code: string,
    public readonly status: number,
    public readonly details?: unknown,
    public readonly diagnosticRequestId?: string | null,
  ) {
    super(message);
    this.name = "OpcoApiError";
  }
}

export type OpcoNetworkDiagnostics = {
  abortControllerTriggered: boolean;
  attemptNumber?: number | null;
  diagnosticOperation?: OpcoDiagnosticRequestOperation;
  diagnosticRequestId?: string;
  diagnosticSyncRunId?: string | null;
  errorCode?: string | null;
  fetchResolvedAt: string | null;
  httpStatus: number | null;
  method: string;
  operationResult?: OpcoDiagnosticOperationResult;
  pathTemplate: string;
  requestCompletedAt: string;
  requestDurationMs: number;
  requestStartedAt: string;
  responseBodyStartedAt: string | null;
  responseParsedAt: string | null;
  responseRequestId?: string | null;
  responseStarted: boolean;
  serverTiming?: OpcoServerTimingMetric[];
  timeoutMs: number;
};

export type OpcoDiagnosticOperationResult =
  | "diagnostics_error"
  | "http_error"
  | "network_error"
  | "response_parse_error"
  | "response_validation_error"
  | "success"
  | "transport_timeout"
  | "unknown";

export type OpcoDiagnosticRequestOperation =
  | "SAVE"
  | "DAY_LOAD"
  | "REFRESH_AFTER_SYNC"
  | "SEARCH"
  | "PERSON_LOAD"
  | "RECONCILE"
  | "READY_CHECK"
  | "AUTH_REFRESH"
  | "HEALTH"
  | "OTHER";

export type OpcoSessionTerminationDiagnostics = {
  errorCode: string;
  reason: "refresh_invalid" | "token_invalid" | "user_sign_out";
  requestId: string | null;
  source: "AUTH_REFRESH" | "AUTHENTICATED_REQUEST" | "USER";
  timestamp: string;
};

export type OpcoServerTimingMetric = {
  description: string | null;
  durationMs: number | null;
  name: string;
};

type OpcoRequestInit = RequestInit & {
  diagnosticAttemptNumber?: number | null;
  diagnosticOperation?: OpcoDiagnosticRequestOperation;
  diagnosticSyncRunId?: string | null;
  timeoutMs?: number;
};

type OpcoResponseParser<T> = (body: unknown, status: number, diagnosticRequestId?: string | null) => T;

export class OpcoNetworkError extends Error {
  constructor(
    message = "No fue posible conectar con Opco.",
    public readonly diagnostics?: OpcoNetworkDiagnostics,
  ) {
    super(message);
    this.name = "OpcoNetworkError";
  }
}

/** Authentication from a retired login; not a business rejection or a missing ACK. */
export class OpcoAuthSessionChangedError extends Error {
  readonly code = "AUTH_SESSION_CHANGED";
  constructor() {
    super("La sesión cambió. El cambio local se conserva para su usuario.");
    this.name = "OpcoAuthSessionChangedError";
  }
}

type FetchLike = typeof fetch;

type ApiClientOptions = {
  selectiveReuse?: boolean;
  genericReuse?: boolean;
  apiUrl?: string;
  fetcher?: FetchLike;
  onSessionInvalid?: (diagnostics: OpcoSessionTerminationDiagnostics) => void;
  onRequestDiagnostics?: (diagnostics: OpcoNetworkDiagnostics) => void;
  onSessionRefreshed?: (tokens: RefreshResponse) => void;
  platformOS?: PlatformOS;
  tokenStore?: SessionTokenStore;
  timeoutMs?: number;
};

type PlatformOS = "web" | "ios" | "android" | "macos" | "windows" | string;

export const DEFAULT_REQUEST_TIMEOUT_MS = 12_000;
export const AUTH_REFRESH_TIMEOUT_MS = 30_000;
const NATIVE_CLIENT_PLATFORM_HEADER = "native";
const OPCO_REQUEST_ID_HEADER = "X-Opco-Request-Id";
const TOKEN_EXPIRED_CODE = "TOKEN_EXPIRED";
const TOKEN_INVALID_CODE = "TOKEN_INVALID";
const INVALID_REFRESH_CODES = new Set([
  "REFRESH_TOKEN_EXPIRED",
  "REFRESH_TOKEN_REVOKED",
  "REFRESH_TOKEN_REUSED",
  "REFRESH_USER_INACTIVE",
  "REFRESH_APP_INACTIVE",
]);

type SessionTokenStore = {
  clearSession(): Promise<void>;
  getAccessToken?(): Promise<string | null>;
  getRefreshToken(): Promise<string | null>;
  setSession(tokens: { accessToken: string; refreshToken?: string | null }): Promise<void>;
};

export function parseApiEnvelope<T>(body: unknown, status = 200, diagnosticRequestId?: string | null): T {
  if (!isApiEnvelope<T>(body)) {
    throw new OpcoApiError("Respuesta inesperada de Opco.", "INVALID_API_ENVELOPE", status, undefined, diagnosticRequestId);
  }

  if (!body.ok) {
    throw new OpcoApiError(body.error.message, body.error.code, status, body.error.details, diagnosticRequestId);
  }

  return body.data;
}

function parseReadyResponse(body: unknown, status = 200, diagnosticRequestId?: string | null) {
  if (body && typeof body === "object" && !Array.isArray(body)) {
    const readyBody = body as { reason?: unknown; status?: unknown };

    if (readyBody.status === "ready") {
      return readyBody;
    }

    if (readyBody.status === "not_ready") {
      throw new OpcoApiError(
        "Operational Core no esta listo.",
        readyBody.reason === "database" ? "DB_UNAVAILABLE" : "NOT_READY",
        status,
        undefined,
        diagnosticRequestId,
      );
    }
  }

  throw new OpcoApiError("Respuesta inesperada de Opco.", "INVALID_READY_RESPONSE", status, undefined, diagnosticRequestId);
}

export function createOpcoApi(options: ApiClientOptions = {}) {
  const apiUrl = trimTrailingSlash(options.apiUrl ?? config.apiUrl);
  const fetcher = options.fetcher ?? fetch;
  const platformOS = options.platformOS ?? getDefaultPlatformOS();
  const tokenStore = options.tokenStore;
  const timeoutMs = options.timeoutMs ?? DEFAULT_REQUEST_TIMEOUT_MS;
  let generation = 0;
  let pendingWorkRetryAfterUntil = 0;
  let sessionTokens = new Set<string>();
  let refreshFlight: { generation: number; promise: Promise<RefreshResponse> } | null = null;
  // Serialize only credential mutations (including async native storage). No business queue,
  // retries, durable state or second session store; a newer login commits after older writes.
  let credentialWrite: Promise<unknown> | null = null;
  const authRequests = new Map<AbortController, () => void>();
  const isAuthSessionCurrent = (expected: number) => expected === generation;
  function assertAuthSessionCurrent(expected: number) {
    if (!isAuthSessionCurrent(expected)) throw new OpcoAuthSessionChangedError();
  }
  function beginAuthSession() {
    generation += 1;
    pendingWorkRetryAfterUntil = 0;
    sessionTokens = new Set();
    refreshFlight = null;
    for (const [controller, reject] of authRequests) { controller.abort(); reject(); }
    authRequests.clear();
    return generation;
  }
  async function commitAuthSession<T>(expected: number, write: () => Promise<T>): Promise<T> {
    const previous = credentialWrite;
    const current = (async () => {
      await previous?.catch(() => undefined);
      assertAuthSessionCurrent(expected);
      const result = await write();
      assertAuthSessionCurrent(expected);
      return result;
    })();
    credentialWrite = current;
    try { return await current; }
    finally { if (credentialWrite === current) credentialWrite = null; }
  }
  async function loginRequest(init: OpcoRequestInit) {
    const previousTokens = sessionTokens;
    const expected = beginAuthSession();
    try {
      const result = await request<LoginResult>("/api/v1/auth/login", init, parseApiEnvelope, { generation: expected, authentication: true });
      assertAuthSessionCurrent(expected);
      if ("accessToken" in result) sessionTokens.add(result.accessToken);
      return result;
    } catch (error) {
      if (isAuthSessionCurrent(expected)) sessionTokens = previousTokens;
      throw error;
    }
  }

  async function request<T>(path: string, init: OpcoRequestInit = {}, parser: OpcoResponseParser<T> = parseApiEnvelope<T>, scope?: { generation: number; authentication?: boolean }) {
    const requestGeneration = generation;
    let response: Response;
    let abortControllerTriggered = false;
    let fetchResolvedAt: Date | null = null;
    let responseStarted = false;
    let responseBodyStartedAt: Date | null = null;
    let responseParsedAt: Date | null = null;
    let responseRequestId: string | null = null;
    let serverTiming: OpcoServerTimingMetric[] = [];
    const requestStartedAt = new Date();
    const requestStartedMs = Date.now();
    const diagnosticAttemptNumber = normalizeDiagnosticAttemptNumber(init.diagnosticAttemptNumber);
    const diagnosticRequestId = getDiagnosticRequestId(init);
    const diagnosticOperation = init.diagnosticOperation ?? "OTHER";
    const diagnosticSyncRunId = init.diagnosticSyncRunId ?? null;
    const requestTimeoutMs = init.timeoutMs ?? timeoutMs;
    const controller = new AbortController();
    let rejectRetired!: (reason: unknown) => void;
    const retired = new Promise<never>((_resolve, reject) => { rejectRetired = reject; });
    if (scope?.authentication) {
      assertAuthSessionCurrent(scope.generation);
      authRequests.set(controller, () => rejectRetired(new OpcoAuthSessionChangedError()));
    }
    const emitDiagnostics = (diagnostics: OpcoNetworkDiagnostics) => {
      if (!scope || isAuthSessionCurrent(scope.generation)) safeRequestDiagnostics(options.onRequestDiagnostics, diagnostics);
    };
    let timeoutId: ReturnType<typeof setTimeout>;
    const deadline = new Promise<never>((_resolve, reject) => {
      timeoutId = setTimeout(() => {
        abortControllerTriggered = true;
        controller.abort();
        reject(Object.assign(new Error("Request timed out"), { name: "AbortError" }));
      }, requestTimeoutMs);
    });
    const {
      diagnosticAttemptNumber: _diagnosticAttemptNumber,
      diagnosticOperation: _diagnosticOperation,
      diagnosticSyncRunId: _diagnosticSyncRunId,
      timeoutMs: _timeoutMs,
      ...fetchInit
    } = init;

    function networkFailure(error: unknown) {
      const timedOut = abortControllerTriggered || isAbortError(error);
      const diagnostics = requestDiagnostics({
        abortControllerTriggered,
        attemptNumber: diagnosticAttemptNumber,
        diagnosticOperation,
        diagnosticRequestId,
        diagnosticSyncRunId,
        errorCode: null,
        fetchResolvedAt,
        httpStatus: responseStarted ? response.status : null,
        init,
        operationResult: timedOut ? "transport_timeout" : "network_error",
        path,
        requestStartedAt,
        requestStartedMs,
        responseBodyStartedAt,
        responseParsedAt,
        responseRequestId,
        responseStarted,
        serverTiming,
        timeoutMs: requestTimeoutMs,
      });
      emitDiagnostics(diagnostics);

      return new OpcoNetworkError(timedOut
        ? "La solicitud a Opco agoto el tiempo de espera."
        : "No fue posible conectar con Opco.", diagnostics);
    }

    try {
      response = await Promise.race([fetcher(`${apiUrl}${path}`, {
        ...fetchInit,
        signal: controller.signal,
        headers: {
          Accept: /\/workflow\/(?:attendance|state-update)(?:[/?]|$)/.test(path) ? "application/json;opco-panel=1;features=operational-day-v1.capture-time-v1;independent=1" : /\/(?:views(?:\/[^/?]+\/workflow\/attendance)?|panels\/[^/?]+|offline\/manifest)(?:\?|$)/.test(path) ? PANEL_ACCEPT : "application/json",
          "Content-Type": "application/json",
          ...fetchInit.headers,
          [OPCO_REQUEST_ID_HEADER]: diagnosticRequestId,
        },
      }), deadline, retired]);
      responseStarted = true;
      fetchResolvedAt = new Date();
      responseRequestId = sanitizeDiagnosticRequestId(response.headers.get(OPCO_REQUEST_ID_HEADER));
      serverTiming = parseServerTimingHeader(response.headers.get("Server-Timing"));
    } catch (error) {
      clearTimeout(timeoutId!);
      authRequests.delete(controller);
      if (scope?.authentication && !isAuthSessionCurrent(scope.generation)) throw new OpcoAuthSessionChangedError();
      throw networkFailure(error);
    }

    responseBodyStartedAt = new Date();
    let body: unknown = null;
    let responseParseFailed = false;

    try {
      body = await Promise.race([response.json(), deadline, retired]);
    } catch (error) {
      if (scope?.authentication && !isAuthSessionCurrent(scope.generation)) throw new OpcoAuthSessionChangedError();
      if (abortControllerTriggered || isAbortError(error)) throw networkFailure(error);
      responseParseFailed = true;
    } finally {
      clearTimeout(timeoutId!);
      authRequests.delete(controller);
    }
    if (scope?.authentication) assertAuthSessionCurrent(scope.generation);

    if (requestGeneration === generation && (response.status === 429 || response.status === 503)) {
      const header = response.headers.get("Retry-After");
      if (header) {
        const until = /^\d+$/.test(header.trim())
          ? Date.now() + Number(header.trim()) * 1000 : Date.parse(header);
        if (Number.isFinite(until)) pendingWorkRetryAfterUntil = Math.max(pendingWorkRetryAfterUntil, until);
      }
    }

    responseParsedAt = new Date();
    const errorCode = apiEnvelopeErrorCode(body);

    try {
      const parsed = responseParseFailed
        ? parseApiEnvelope<T>(body, response.status, diagnosticRequestId)
        : parser(body, response.status, diagnosticRequestId);
      emitDiagnostics(requestDiagnostics({
        abortControllerTriggered,
        attemptNumber: diagnosticAttemptNumber,
        diagnosticOperation,
        diagnosticRequestId,
        diagnosticSyncRunId,
        errorCode,
        fetchResolvedAt,
        httpStatus: response.status,
        init,
        operationResult: response.status >= 400 ? "http_error" : "success",
        path,
        requestStartedAt,
        requestStartedMs,
        responseBodyStartedAt,
        responseParsedAt,
        responseRequestId,
        responseStarted,
        serverTiming,
        timeoutMs: requestTimeoutMs,
      }));

      return parsed;
    } catch (error) {
      if (error instanceof OpcoApiError && (response.status === 429 || response.status === 503)) {
        error.retryAfterMs = Math.max(0, pendingWorkRetryAfterUntil - Date.now());
      }
      emitDiagnostics(requestDiagnostics({
        abortControllerTriggered,
        attemptNumber: diagnosticAttemptNumber,
        diagnosticOperation,
        diagnosticRequestId,
        diagnosticSyncRunId,
        errorCode: error instanceof OpcoApiError ? error.code : errorCode,
        fetchResolvedAt,
        httpStatus: response.status,
        init,
        operationResult: classifyResponseOperationResult({ error, responseParseFailed, status: response.status }),
        path,
        requestStartedAt,
        requestStartedMs,
        responseBodyStartedAt,
        responseParsedAt,
        responseRequestId,
        responseStarted,
        serverTiming,
        timeoutMs: requestTimeoutMs,
      }));

      throw error;
    }
  }

  async function authenticatedRequest<T>(path: string, token: string, init: OpcoRequestInit = {}, parser: OpcoResponseParser<T> = parseApiEnvelope<T>) {
    const expected = generation;
    // Runtime bootstrap (generation zero) restores its existing opaque/JWT token normally.
    // Once a login/logout happened, tokens from a retired login cannot start new requests.
    if (expected !== 0 && !sessionTokens.has(token)) throw new OpcoAuthSessionChangedError();
    sessionTokens.add(token);
    const scope = { generation: expected };
    try {
      // A valid business response/ACK belongs to this command even after a session change.
      return await request<T>(path, withAuthHeaders(init, token), parser, scope);
    } catch (error) {
      if (error instanceof OpcoApiError && (error.status === 401 || error.status === 403)) assertAuthSessionCurrent(expected);
      if (!shouldRefresh(error)) {
        await clearInvalidSession(error, expected);
        throw error;
      }
    }
    const refreshed = await recoverSession(expected, { diagnosticSyncRunId: init.diagnosticSyncRunId });
    assertAuthSessionCurrent(expected);
    try {
      return await request<T>(path, withAuthHeaders(init, refreshed.accessToken), parser, scope);
    } catch (error) {
      if (error instanceof OpcoApiError && (error.status === 401 || error.status === 403)) assertAuthSessionCurrent(expected);
      await clearInvalidSession(error, expected);
      throw error;
    }
  }

  function refreshSession(refreshOptions: { diagnosticSyncRunId?: string | null; timeoutMs?: number } = {}) {
    return recoverSession(generation, refreshOptions);
  }
  function recoverSession(expected: number, refreshOptions: { diagnosticSyncRunId?: string | null; timeoutMs?: number }) {
    assertAuthSessionCurrent(expected);
    if (expected !== 0 && sessionTokens.size === 0) throw new OpcoAuthSessionChangedError();
    if (!refreshFlight || refreshFlight.generation !== expected) {
      const promise = performIdentityBoundRefresh(expected, refreshOptions)
        .then(async tokens => {
          await commitAuthSession(expected, async () => { await tokenStore?.setSession(tokens); });
          assertAuthSessionCurrent(expected);
          sessionTokens.add(tokens.accessToken);
          options.onSessionRefreshed?.(tokens);
          return tokens;
        })
        .catch(async error => {
          assertAuthSessionCurrent(expected);
          if (isInvalidRefreshError(error)) {
            await commitAuthSession(expected, async () => { await tokenStore?.clearSession(); });
            assertAuthSessionCurrent(expected);
            beginAuthSession();
            options.onSessionInvalid?.(sessionTerminationDiagnostics({ error, requestId: null, reason: "refresh_invalid", source: "AUTH_REFRESH" }));
          }
          throw error;
        })
        .finally(() => { if (refreshFlight?.promise === promise) refreshFlight = null; });
      refreshFlight = { generation: expected, promise };
    }
    return refreshFlight.promise;
  }

  async function performIdentityBoundRefresh(expected: number, refreshOptions: { diagnosticSyncRunId?: string | null; timeoutMs?: number }) {
    const identities = [...sessionTokens].filter(token => readAccessIdentity(token));
    if (!identities.length && tokenStore?.getAccessToken) {
      const stored = await tokenStore.getAccessToken();
      assertAuthSessionCurrent(expected);
      if (stored && readAccessIdentity(stored)) identities.push(stored);
    }
    const refreshed = await performRefresh(expected, refreshOptions);
    assertAuthSessionCurrent(expected);
    if (identities.some(token => !sameAccessIdentity(token, refreshed.accessToken))) {
      // A cookie for another login must never replay the original owner's command.
      // This is a local auth boundary, not an HTTP conflict or a business rejection.
      await commitAuthSession(expected, async () => { await tokenStore?.clearSession(); });
      assertAuthSessionCurrent(expected);
      beginAuthSession();
      options.onSessionInvalid?.({ errorCode: "AUTH_SESSION_CHANGED", reason: "refresh_invalid",
        requestId: null, source: "AUTH_REFRESH", timestamp: new Date().toISOString() });
      throw new OpcoAuthSessionChangedError();
    }
    return refreshed;
  }

  async function performRefresh(expected: number, refreshOptions: { diagnosticSyncRunId?: string | null; timeoutMs?: number } = {}) {
    const scope = { generation: expected, authentication: true };
    if (platformOS === "web") {
      return request<RefreshResponse>("/api/v1/auth/refresh", {
        credentials: "include", diagnosticOperation: "AUTH_REFRESH",
        diagnosticSyncRunId: refreshOptions.diagnosticSyncRunId, method: "POST",
        timeoutMs: refreshOptions.timeoutMs ?? AUTH_REFRESH_TIMEOUT_MS,
      }, parseApiEnvelope, scope);
    }
    const refreshToken = await tokenStore?.getRefreshToken();
    assertAuthSessionCurrent(expected);
    if (!refreshToken) throw new OpcoApiError("La sesion local no tiene refresh token.", "REFRESH_TOKEN_MISSING", 401);
    return request<RefreshResponse>("/api/v1/auth/refresh", {
      body: JSON.stringify({ refreshToken }), diagnosticOperation: "AUTH_REFRESH",
      diagnosticSyncRunId: refreshOptions.diagnosticSyncRunId, headers: nativePlatformHeaders(),
      method: "POST", timeoutMs: refreshOptions.timeoutMs ?? AUTH_REFRESH_TIMEOUT_MS,
    }, parseApiEnvelope, scope);
  }

  function authHeaders(token: string) {
    return {
      Authorization: `Bearer ${token}`,
    };
  }

  function withAuthHeaders(init: OpcoRequestInit, token: string): OpcoRequestInit {
    return {
      ...init,
      headers: {
        ...authHeaders(token),
        ...init.headers,
      },
    };
  }

  function nativePlatformHeaders(): Record<string, string> {
    if (platformOS === "web") {
      return {};
    }

    return {
      "X-Opco-Client-Platform": NATIVE_CLIENT_PLATFORM_HEADER,
    };
  }

  async function clearInvalidSession(error: unknown, expected: number) {
    if (error instanceof OpcoApiError && error.status === 401 && error.code === TOKEN_INVALID_CODE) {
      await commitAuthSession(expected, async () => { await tokenStore?.clearSession(); });
      assertAuthSessionCurrent(expected);
      beginAuthSession();
      options.onSessionInvalid?.(sessionTerminationDiagnostics({
        error,
        requestId: null,
        reason: "token_invalid",
        source: "AUTHENTICATED_REQUEST",
      }));
    }
  }

  return {
    getAuthSessionGeneration: () => generation,
    getPendingWorkRetryAfterMs: () => Math.max(0, pendingWorkRetryAfterUntil - Date.now()),
    isAuthSessionCurrent,
    assertAuthSessionCurrent,
    commitAuthSession,
    selectiveReuseEnabled: options.selectiveReuse ?? config.offlineReusePolicy,
    genericReuseEnabled: options.genericReuse ?? config.offlineGenericReusePolicy,
    async getOfflineRevisionManifest(token:string,contractId:string,input:{ownerKey?:string;expected?:RevisionManifest;isCurrent?:()=>boolean;date?:string;month?:string;appViewIds?:string[];selectiveReuse?:boolean;genericReuse?:boolean}={}):Promise<RevisionManifest> {
      const current=input.isCurrent??(()=>true);
      const legacyManifest=(raw:unknown)=>{
        const manifest=validateRevisionManifest(raw);
        if(!current())throw new RevisionReceiptError("REVISION_SCOPE_RETIRED");
        if(manifest.scope.contractId!==contractId||input.ownerKey&&input.ownerKey!==`${manifest.scope.organizationId}:${manifest.scope.userId}`||input.expected&&(input.expected.scope.applicationId!==manifest.scope.applicationId||input.expected.scope.authorizationFingerprint!==manifest.scope.authorizationFingerprint))throw new RevisionReceiptError("REVISION_SCOPE_MISMATCH");
        return manifest;
      };
      const query=await createManifestNegotiationRequest({...input,selectiveReuse:input.selectiveReuse===true && (options.selectiveReuse ?? config.offlineReusePolicy),genericReuse:(input.genericReuse??true)&&(options.genericReuse??config.offlineGenericReusePolicy)});
      try {
        const raw=await authenticatedRequest<unknown>(manifestNegotiationPath(contractId,query),token);
        // Some historical servers ignore query parameters. This is v1 only, never a v2 attestation.
        if((raw as {version?:unknown})?.version===1){
          if(!current())throw new RevisionReceiptError("REVISION_SCOPE_RETIRED");
          recordNegotiationDiagnostic("transport","REVISION_NEGOTIATION_V1_ONLY");return legacyManifest(raw);
        }
        const unsupported=raw as {version?:number;negotiation?:{nonce?:string;issues?:string[]}};
        if(query.negotiation.storagePolicyVersion===3&&unsupported.version===2&&unsupported.negotiation?.nonce===query.nonce&&unsupported.negotiation.issues?.includes("STORAGE_POLICY_UNSUPPORTED")) {
          recordNegotiationDiagnostic("transport","REVISION_GENERIC_REUSE_UNSUPPORTED");
          return await this.getOfflineRevisionManifest(token,contractId,{...input,genericReuse:false});
        }
        return await validateManifestNegotiation(raw,query,{contractId,ownerKey:input.ownerKey,...(input.expected?{applicationId:input.expected.scope.applicationId,authorizationFingerprint:input.expected.scope.authorizationFingerprint}:{})},token,current);
      }catch(error){
        if(!current())throw new RevisionReceiptError("REVISION_SCOPE_RETIRED");
        const reason=error&&typeof error==="object"&&"code"in error&&typeof error.code==="string"?error.code:"REVISION_NEGOTIATION_UNAVAILABLE";
        recordNegotiationDiagnostic("transport",reason);
        // Only explicit unsupported-v2 errors negotiate legacy; malformed/retired/denied v2 never does.
        if(error instanceof OpcoApiError&&error.status===400&&["INVALID_OFFLINE_MANIFEST_QUERY","INVALID_OFFLINE_MANIFEST_VERSION"].includes(error.code)){
          const params=new URLSearchParams({version:"1"});if(input.date)params.set("date",input.date);if(input.month)params.set("month",input.month);for(const id of query.appViewIds)params.append("appViewId",id);
          const legacy=legacyManifest(await authenticatedRequest<unknown>(`/api/v1/contracts/${encodeURIComponent(contractId)}/offline/manifest?${params}`,token));
          if(!current())throw new RevisionReceiptError("REVISION_SCOPE_RETIRED");
          recordNegotiationDiagnostic("transport","REVISION_NEGOTIATION_V1_ONLY");return legacy;
        }
        throw error;
      }
    },
    async getRevisionRead(token:string,contractId:string,resource:RevisionResource,expectedReadRevision?:string,diagnostics:Pick<OpcoRequestInit,"diagnosticOperation"|"diagnosticSyncRunId">={}):Promise<RevisionDownload> {
      const raw=await authenticatedRequest<unknown>(revisionReadPath(contractId,resource,expectedReadRevision),token,diagnostics,(body,status,id)=>{
        parseApiEnvelope<unknown>(body,status,id);return body;
      });
      const verified=await validateRevisionDownload(raw);await assertRevisionRequestBinding(contractId,resource,verified);const value=verified.data;assertRevisionResponseShape(resource,value);
      if(resource.kind==="state-update"&&(resource.query?.currentBatchVersion||resource.query?.subjectRecordIds)){
        const raw=value as StateUpdateRawResponse,ids=resource.query.subjectRecordIds;const capability={version:1 as const,maxSubjects:raw.currentBatchCapabilities?.maxSubjects??0,configurationFingerprint:String(resource.query.currentBatchFingerprint??"")};
        verifyRawCurrentBatch(raw,Array.isArray(ids)?ids:ids?[ids]:[],capability,contractId,resource.appViewId!);
      }
      if(resource.kind==="panel")assertPanelResponseCompatibility(value as PanelResponse,"online");
      const normalized=resource.kind==="records"?normalizeEntityRecordsResponse(value as EntityRecordsResponse)
        :resource.kind==="record"?normalizeEntityRecordResponse(value as EntityRecordResponse)
        :resource.kind==="attendance"?sanitizeSubjectPresentationResponse(normalizeAttendanceResponse(value as AttendanceResponse))
        :resource.kind==="state-update"?sanitizeSubjectPresentationResponse(normalizeStateUpdateResponse(value as StateUpdateRawResponse)):value;
      return {...verified,normalized,resource};
    },
    refreshSession,
    login(email: string, password: string, options: { preferredOrganizationId?: string | null } = {}) {
      return loginRequest({
        body: JSON.stringify({
          email,
          password,
          ...(options.preferredOrganizationId
            ? { preferredOrganizationId: options.preferredOrganizationId }
            : {}),
        }),
        credentials: platformOS === "web" ? "include" : undefined,
        headers: nativePlatformHeaders(),
        method: "POST",
      });
    },
    completeLoginSelection(input: {
      challenge: string;
      challengeNonce?: string;
      selectionId: string;
    }) {
      return loginRequest({
        body: JSON.stringify(input),
        credentials: platformOS === "web" ? "include" : undefined,
        headers: nativePlatformHeaders(),
        method: "POST",
      }) as Promise<LoginResponse>;
    },
    logout(refreshToken?: string | null) {
      const expected = beginAuthSession();
      return (async () => {
        const nativeRefresh = platformOS === "web" ? null : refreshToken ?? await tokenStore?.getRefreshToken();
        assertAuthSessionCurrent(expected);
        return request<void>("/api/v1/auth/logout", {
          body: nativeRefresh ? JSON.stringify({ refreshToken: nativeRefresh }) : undefined,
          credentials: platformOS === "web" ? "include" : undefined,
          headers: nativePlatformHeaders(), method: "POST",
        }, parseApiEnvelope, { generation: expected, authentication: true });
      })();
    },
    getMe(token: string) {
      return authenticatedRequest<MeResponse>("/api/v1/me", token);
    },
    getContext(token: string) {
      return authenticatedRequest<ContextResponse>("/api/v1/context", token);
    },
    getEntities(token: string, contractId: string) {
      return authenticatedRequest<EntitiesResponse>(
        `/api/v1/contracts/${encodeURIComponent(contractId)}/entities`,
        token,
      );
    },
    getAppViews(token: string, contractId: string, diagnostics?: { diagnosticRequestId: string }) {
      return authenticatedRequest<AppViewsResponse>(
        `/api/v1/contracts/${encodeURIComponent(contractId)}/views`,
        token,
        diagnostics ? { headers: { "X-Opco-Request-Id": diagnostics.diagnosticRequestId } } : undefined,
      );
    },
    getAttendanceCatalog(token:string,contractId:string,appViewId:string,query:{since?:string;expected?:string;page:number}) {
      const params=new URLSearchParams({page:String(query.page)});
      if(query.since)params.set("since",query.since);
      if(query.expected)params.set("expected",query.expected);
      return authenticatedRequest<import("./attendance-catalog").AttendanceCatalogPage>(`/api/v1/contracts/${encodeURIComponent(contractId)}/views/${encodeURIComponent(appViewId)}/workflow/attendance/catalog?${params}`,token);
    },
    getEntityDefinition(token: string, contractId: string, entityTypeId: string) {
      return authenticatedRequest<EntityDefinitionResponse>(
        `/api/v1/contracts/${encodeURIComponent(contractId)}/entities/${encodeURIComponent(entityTypeId)}`,
        token,
      );
    },
    getEntityRecords(
      token: string,
      contractId: string,
      entityTypeId: string,
      query: EntityRecordsQuery = {},
    ) {
      const searchParams = new URLSearchParams();

      if (query.page !== undefined) {
        searchParams.set("page", String(query.page));
      }

      if (query.pageSize !== undefined) {
        searchParams.set("pageSize", String(query.pageSize));
      }

      if (query.search?.trim()) {
        searchParams.set("search", query.search.trim());
      }

      if (query.fieldIdHasValue?.trim()) {
        searchParams.set("fieldIdHasValue", query.fieldIdHasValue.trim());
      }

      if (query.sort) {
        searchParams.set("sort", query.sort);
      }

      if (query.direction) {
        searchParams.set("direction", query.direction);
      }

      const serializedQuery = searchParams.toString();

      return authenticatedRequest<EntityRecordsResponse>(
        `/api/v1/contracts/${encodeURIComponent(contractId)}/entities/${encodeURIComponent(entityTypeId)}/records${
          serializedQuery ? `?${serializedQuery}` : ""
        }`,
        token,
      ).then(normalizeEntityRecordsResponse);
    },
    getEntityRecord(token: string, contractId: string, entityTypeId: string, recordId: string) {
      return authenticatedRequest<EntityRecordResponse>(
        `/api/v1/contracts/${encodeURIComponent(contractId)}/entities/${encodeURIComponent(
          entityTypeId,
        )}/records/${encodeURIComponent(recordId)}`,
      token,
      ).then(normalizeEntityRecordResponse);
    },
    getReport(token: string, contractId: string, appViewId: string, query: ReportQuery = {}) {
      const searchParams = new URLSearchParams();

      if (query.from) {
        searchParams.set("from", query.from);
      }

      if (query.to) {
        searchParams.set("to", query.to);
      }

      if (query.search?.trim()) {
        searchParams.set("search", query.search.trim());
      }

      const serializedQuery = searchParams.toString();

      return authenticatedRequest<ReportResponse>(
        `/api/v1/contracts/${encodeURIComponent(contractId)}/reports/${encodeURIComponent(appViewId)}${
          serializedQuery ? `?${serializedQuery}` : ""
        }`,
        token,
      );
    },
    getPanelReport(token:string,contractId:string,appViewId:string,input:{filters:Record<string,unknown>;searchByDataset?:Record<string,string>;expectedRevision:string}) {
      return authenticatedRequest<import("./panel-report").PanelReportPacket>(`/api/v1/contracts/${encodeURIComponent(contractId)}/panels/${encodeURIComponent(appViewId)}/export`,token,{method:"POST",body:JSON.stringify(input),timeoutMs:60000});
    },
    getPanel(token: string, contractId: string, appViewId: string, query: PanelQuery = {}, diagnostics?: { diagnosticRequestId: string }) {
      const searchParams = new URLSearchParams();

      if (query.datasetId?.trim()) {
        searchParams.set("datasetId", query.datasetId.trim());
      }

      if (query.page !== undefined) {
        searchParams.set("page", String(query.page));
      }

      if (query.pageSize !== undefined) {
        searchParams.set("pageSize", String(query.pageSize));
      }

      if (query.search?.trim()) {
        searchParams.set("search", query.search.trim());
      }

      if (query.filters && Object.keys(query.filters).length > 0) {
        searchParams.set("filters", JSON.stringify(query.filters));
      }

      const serializedQuery = searchParams.toString();

      return authenticatedRequest<PanelResponse>(
        `/api/v1/contracts/${encodeURIComponent(contractId)}/panels/${encodeURIComponent(appViewId)}${
          serializedQuery ? `?${serializedQuery}` : ""
        }`,
        token,
        diagnostics ? { headers: { "X-Opco-Request-Id": diagnostics.diagnosticRequestId } } : undefined,
      ).then(panel => { assertPanelResponseCompatibility(panel, "online"); return panel; });
    },
    async getSyncCapabilities(token:string,contractId:string,entityTypeId:string) {
      try {
        const value=await authenticatedRequest<unknown>(`/api/v1/contracts/${encodeURIComponent(contractId)}/sync-capabilities`,token);
        const c=value as {version?:number;scope?:{contractId?:string};records?:{create?:string;legacyReplay?:string;patch?:string;reconciliation?:string};stateUpdate?:{atomicReceipt?:boolean;independentOperations?:{version?:number;ownReceipts?:boolean;durableConflicts?:boolean;resolutions?:boolean}}};
        if(c?.version!==1 || c.scope?.contractId!==contractId || !c.records || !["original-receipt-v1","identity-v1"].includes(c.records?.create??"") ||
           c.records.legacyReplay!=="identity-v1" || c.records.patch!=="original-receipt-v1" ||
           !["revision-bound-v1","hydrate-only"].includes(c.records.reconciliation??"") || typeof c.stateUpdate?.atomicReceipt!=="boolean") {
          throw new OpcoApiError("Capacidades de sincronización no reconocidas. Se conservan los pendientes.","SYNC_CAPABILITIES_INCOMPATIBLE",409);
        }
        if(c.stateUpdate.independentOperations&&(c.stateUpdate.independentOperations.version!==1||c.stateUpdate.independentOperations.ownReceipts!==true||c.stateUpdate.independentOperations.durableConflicts!==true||c.stateUpdate.independentOperations.resolutions!==true))throw new OpcoApiError("Contrato de operaciones independientes no reconocido.","OPERATION_CAPABILITIES_INCOMPATIBLE",409);
        return {...(c.stateUpdate.independentOperations?{independentOperations:true as const}:{}),profile:"receipt-v1" as const,originalCreateReceipt:c.records.create==="original-receipt-v1",atomicStateUpdateReceipt:c.stateUpdate.atomicReceipt};
      } catch(error) {
        if(!(error instanceof OpcoApiError) || error.status!==404)throw error;
        // A missing route alone does not authenticate or identify a usable legacy API.
        const definition=await authenticatedRequest<EntityDefinitionResponse>(`/api/v1/contracts/${encodeURIComponent(contractId)}/entities/${encodeURIComponent(entityTypeId)}`,token);
        if(definition?.entity?.id!==entityTypeId || !Array.isArray(definition.entity.fields))throw new OpcoApiError("Contrato API anterior no verificable.","SYNC_CAPABILITIES_INCOMPATIBLE",409);
        return {profile:"legacy-v1" as const,originalCreateReceipt:false,atomicStateUpdateReceipt:false};
      }
    },
    createEntityRecord(token: string, contractId: string, entityTypeId: string, input: CreateEntityRecordInput) {
      return authenticatedRequest<EntityRecordResponse>(
        `/api/v1/contracts/${encodeURIComponent(contractId)}/entities/${encodeURIComponent(entityTypeId)}/records`,
        token,
        {
          body: JSON.stringify({...input,createEvidenceAcceptance:["original-v1","identity-v1"]}),
          method: "POST",
        },
        (body,status,requestId)=>{
          const response=parseApiEnvelope<EntityRecordResponse>(body,status,requestId);
          const createAcknowledgement=classifyCreateAcknowledgement(response,status,input.clientRequestId);
          return {...normalizeEntityRecordResponse(response),createAcknowledgement};
        },
      );
    },
    updateEntityRecord(
      token: string,
      contractId: string,
      entityTypeId: string,
      recordId: string,
      input: UpdateEntityRecordInput,
    ) {
      return authenticatedRequest<EntityRecordResponse>(
        `/api/v1/contracts/${encodeURIComponent(contractId)}/entities/${encodeURIComponent(
          entityTypeId,
        )}/records/${encodeURIComponent(recordId)}`,
        token,
        {
          body: JSON.stringify(input),
          method: "PATCH",
        },
      ).then(normalizeEntityRecordResponse);
    },
    validateUniqueEntityRecord(
      token: string,
      contractId: string,
      entityTypeId: string,
      input: ValidateUniqueEntityRecordInput,
    ) {
      return authenticatedRequest<UniqueEntityRecordValidationResponse>(
        `/api/v1/contracts/${encodeURIComponent(contractId)}/entities/${encodeURIComponent(entityTypeId)}/records/validate-unique`,
        token,
        {
          body: JSON.stringify(input),
          method: "POST",
        },
      );
    },
    getAttendanceWorkflow(
      token: string,
      contractId: string,
      appViewId: string,
      query: string | AttendanceWorkflowQuery,
      diagnosticOperation?: OpcoDiagnosticRequestOperation,
      diagnosticSyncRunId?: string | null,
    ) {
      const normalizedQuery = typeof query === "string" ? { date: query } : query;
      const localReadFence = beginStateUpdateRead(contractId,appViewId,normalizedQuery.date.trim());
      const searchParams = new URLSearchParams({ date: normalizedQuery.date });

      if (normalizedQuery.search?.trim()) {
        searchParams.set("search", normalizedQuery.search.trim());
      }

      if (normalizedQuery.search?.trim()) searchParams.set("searchComparisonVersion", "1");
      if (normalizedQuery.searchFieldId !== undefined) searchParams.set("searchFieldId", normalizedQuery.searchFieldId);

      if (normalizedQuery.personRecordId?.trim()) {
        searchParams.set("personRecordId", normalizedQuery.personRecordId.trim());
      }

      return authenticatedRequest<AttendanceResponse>(
        `/api/v1/contracts/${encodeURIComponent(contractId)}/views/${encodeURIComponent(
          appViewId,
        )}/workflow/attendance?${searchParams.toString()}`,
        token,
        {
          diagnosticOperation: diagnosticOperation ?? attendanceDiagnosticOperation(normalizedQuery),
          diagnosticSyncRunId,
        },
      ).then(normalizeAttendanceResponse).then(sanitizeSubjectPresentationResponse).then(response => verifyCodeSearchResponse(response, normalizedQuery.searchFieldId)).then(response => verifyWorkflowComparisonResponse(response, normalizedQuery.search, normalizedQuery.searchFieldId, normalizedQuery.personRecordId)).then(response=>bindStateUpdateRead(response,localReadFence));
    },
    getStateUpdateWorkflow(
      token: string,
      contractId: string,
      appViewId: string,
      query: StateUpdateWorkflowQuery = {},
      options: { diagnosticSyncRunId?: string | null } = {},
    ) {
      const searchParams = new URLSearchParams();

      if (query.date?.trim()) {
        searchParams.set("date", query.date.trim());
      }

      if (query.page !== undefined) {
        searchParams.set("page", String(query.page));
      }

      if (query.pageSize !== undefined) {
        searchParams.set("pageSize", String(query.pageSize));
      }

      if (query.search?.trim()) {
        searchParams.set("search", query.search.trim());
      }

      if (query.search?.trim()) searchParams.set("searchComparisonVersion", "1");
      if (query.searchFieldId !== undefined) searchParams.set("searchFieldId", query.searchFieldId);

      if (query.subjectRecordId?.trim()) {
        searchParams.set("subjectRecordId", query.subjectRecordId.trim());
      }

      if (query.identity) searchParams.set("identity", JSON.stringify(query.identity));
      if (query.subjectRecordIds) {
        if (!query.currentBatchCapabilities || query.subjectRecordIds.length < 1 || query.subjectRecordIds.length > Math.min(100,query.currentBatchCapabilities.maxSubjects)) throw new Error("INVALID_CURRENT_BATCH");
        searchParams.set("currentBatchVersion", "1");
        searchParams.set("currentBatchFingerprint", query.currentBatchCapabilities.configurationFingerprint);
        for (const id of query.subjectRecordIds) searchParams.append("subjectRecordIds", id);
      }
      const serializedQuery = searchParams.toString();

      return authenticatedRequest<StateUpdateRawResponse>(
        `/api/v1/contracts/${encodeURIComponent(contractId)}/views/${encodeURIComponent(
          appViewId,
        )}/workflow/state-update${serializedQuery ? `?${serializedQuery}` : ""}`,
        token,
        {
          diagnosticOperation: query.subjectRecordIds || query.subjectRecordId?.trim() ? "RECONCILE" : stateUpdateReadDiagnosticOperation(query),
          diagnosticSyncRunId: options.diagnosticSyncRunId,
        },
      ).then(raw => { if (query.subjectRecordIds) verifyRawCurrentBatch(raw,query.subjectRecordIds,query.currentBatchCapabilities!,contractId,appViewId); return normalizeStateUpdateResponse(raw); }).then(sanitizeSubjectPresentationResponse).then(response => verifyCodeSearchResponse(response, query.searchFieldId)).then(response => verifyWorkflowComparisonResponse(response, query.search, query.searchFieldId, query.subjectRecordId));
    },
    saveAttendanceWorkflow(
      token: string,
      contractId: string,
      appViewId: string,
      input: AttendanceBatchRequest,
      options: { diagnosticSyncRunId?: string | null } = {},
    ) {
      return authenticatedRequest<AttendanceBatchResponse>(
        `/api/v1/contracts/${encodeURIComponent(contractId)}/views/${encodeURIComponent(appViewId)}/workflow/attendance`,
        token,
        {
          body: JSON.stringify(input),
          diagnosticOperation: "SAVE",
          diagnosticSyncRunId: options.diagnosticSyncRunId,
          method: "POST",
        },
      ).then(normalizeAttendanceBatchResponse);
    },
    async saveStateUpdateWorkflow(
      token: string,
      contractId: string,
      appViewId: string,
      input: StateUpdateRequest,
      options: { diagnosticSyncRunId?: string | null } = {},
    ) {
      const submitted = JSON.parse(JSON.stringify(input)) as StateUpdateRequest;
      let policy;
      try { policy=attendanceRepetitionPolicy({repetitionPolicy:submitted.repetitionPolicy}); }
      catch { throw new OpcoApiError("La política del comando no es compatible. La intención se conserva.","ATTENDANCE_POLICY_UNVERIFIED",409); }
      if(!submitted.independentOperation && policy==="ONE_PER_DAY" && (submitted.targetRecordId!==undefined || (submitted.eventOccurredAt!==undefined && !submitted.captureTime && !submitted.operationalDay) || submitted.repetitionAcknowledged!==undefined)) {
        throw new OpcoApiError("El comando conserva metadata de repetición sin una política compatible. Revisa la intención.","ATTENDANCE_POLICY_UNVERIFIED",409);
      }
      // Old Core has no handler for this path: even a rollback after the compatibility GET cannot run its update-current engine.
      const commandPath=submitted.independentOperation ? "/independent" : submitted.operationalDay ? "/operational-day" : submitted.captureTime ? "/capture" : policy==="ONE_PER_DAY" ? "" : "/repetition";
      return authenticatedRequest<StateUpdateApiResponse>(
        `/api/v1/contracts/${encodeURIComponent(contractId)}/views/${encodeURIComponent(appViewId)}/workflow/state-update${commandPath}`,
        token,
        {
          body: JSON.stringify(serializeStateUpdateRequest(submitted)),
          diagnosticOperation: "SAVE",
          diagnosticSyncRunId: options.diagnosticSyncRunId,
          method: "POST",
        },
      ).then(response => normalizeStateUpdateBatchResponse(response, submitted)).catch(error=>{
        if(submitted.independentOperation && error instanceof OpcoApiError && (error.status===404||error.status===405))throw new OpcoApiError("El servidor no admite estas garantías. La intención se conserva para reintentar con un servidor compatible.","OPERATION_PROTOCOL_UNAVAILABLE",error.status);
        if(submitted.operationalDay && error instanceof OpcoApiError && (error.status===404||error.status===405)) throw new OpcoApiError("Este servidor no admite el calendario operativo. La intención conserva su fecha e instante; no se reenvió por otra ruta.","OPERATIONAL_DAY_UNSUPPORTED",error.status);
        if(submitted.captureTime && error instanceof OpcoApiError && (error.status===404||error.status===405)) throw new OpcoApiError("Este servidor no admite la captura automática. La intención se conserva sin reenviarla a un endpoint antiguo.","CAPTURE_TIME_UNSUPPORTED",error.status);
        if(commandPath && error instanceof OpcoApiError && (error.status===404||error.status===405)) {
          throw new OpcoApiError("El servidor o la experiencia no admiten este comando de repetición. Actualiza y revisa la intención conservada.","ATTENDANCE_POLICY_UNVERIFIED",error.status);
        }
        throw error;
      });
    },
    async resolveIndependentOperation(token:string,contractId:string,appViewId:string,command:IndependentResolutionCommand){
      const response=await authenticatedRequest<IndependentResolutionReceipt>(`/api/v1/contracts/${encodeURIComponent(contractId)}/views/${encodeURIComponent(appViewId)}/workflow/state-update/independent/resolution`,token,{method:"POST",body:JSON.stringify(command),diagnosticOperation:"SAVE"}).catch(error=>{
        const details=error instanceof OpcoApiError?error.details as {independentConflict?:StateUpdateApiResult;resolution?:IndependentResolutionReceipt}|undefined:undefined;
        if(error instanceof OpcoApiError&&["OPERATION_BASE_CHANGED","OPERATION_RESOLUTION_ALREADY_RECORDED"].includes(error.code)&&details?.independentConflict?.result==="CONFLICT")throw new OpcoApiError(error.message,error.code,error.status,{...details,independentConflict:{...normalizeStateUpdateBatchResult(details.independentConflict),...(error.code==="OPERATION_BASE_CHANGED"?{resolutionReviewRequired:true}:{}),...(details.resolution?{independentResolutionDisagreement:details.resolution}: {})}},error.diagnosticRequestId);
        throw error;
      });
      if(response.version!==1||response.intentRequestId!==command.clientRequestId||response.action!==command.action||response.appView?.id!==appViewId||!response.resolverUserId||!Number.isFinite(Date.parse(response.resolvedAt))||!["CREATED","DISCARDED"].includes(response.result?.result))throw new OpcoApiError("La resolución no acredita tu intención. Se conserva el pendiente.","OPERATION_RESOLUTION_UNVERIFIED",409);
      return response;
    },
    async getIndependentOperations(token:string,contractId:string,appViewId:string,cursor?:string){
      const response=await authenticatedRequest<{version:1;items:IndependentIntentRead[];nextCursor:string|null}>(`/api/v1/contracts/${encodeURIComponent(contractId)}/views/${encodeURIComponent(appViewId)}/workflow/state-update/independent${cursor?"?cursor="+encodeURIComponent(cursor):""}`,token);
      if(response.version!==1||!Array.isArray(response.items)||response.nextCursor!==null&&typeof response.nextCursor!=="string")throw new OpcoApiError("La lectura de intenciones no es verificable. Se conserva tu copia local.","OPERATION_LEDGER_UNVERIFIED",409);
      return {...response,items:response.items.map(item=>({...item,result:normalizeStateUpdateBatchResult(item.result as StateUpdateApiResult)}))};
    },
    getHealth() {
      return request<unknown>("/api/v1/health", {
        diagnosticOperation: "HEALTH",
      });
    },
    getReady(options: { diagnosticAttemptNumber?: number | null; diagnosticOperation?: OpcoDiagnosticRequestOperation; diagnosticSyncRunId?: string | null; timeoutMs?: number } = {}) {
      return request<unknown>("/api/v1/ready", {
        diagnosticAttemptNumber: options.diagnosticAttemptNumber,
        diagnosticOperation: options.diagnosticOperation ?? "READY_CHECK",
        diagnosticSyncRunId: options.diagnosticSyncRunId,
        timeoutMs: options.timeoutMs,
      }, parseReadyResponse);
    },
  };
}

function normalizeEntityRecordsResponse(response: EntityRecordsResponse): EntityRecordsResponse {
  return {
    ...response,
    records: response.records.map(normalizeEntityRecord),
  };
}

function normalizeEntityRecordResponse(response: EntityRecordResponse): EntityRecordResponse {
  return {
    ...response,
    record: normalizeEntityRecord(response.record),
  };
}

function normalizeAttendanceResponse(response: AttendanceResponse): AttendanceResponse {
  const normalizedStatuses = normalizeAttendanceStatuses(response);

  response.latest.forEach((item) => {
    assertIsoDateTime(item.updatedAt, "Opco devolvio un updatedAt invalido para el ultimo registro de asistencia.");
  });

  return {
    ...response,
    contextFields: response.contextFields ?? [],
    statuses: normalizedStatuses,
    items: response.items.map((item) => {
      if (item.attendance) {
        assertIsoDateTime(item.attendance.updatedAt, "Opco devolvio un updatedAt invalido para la asistencia.");
      }

      return item;
    }),
  };
}

function normalizeAttendanceStatuses(response: AttendanceResponse): AttendanceStatusOption[] {
  if (Array.isArray(response.statuses) && response.statuses.length > 0) {
    return response.statuses;
  }

  const stateFields = (response as AttendanceResponse & { stateFields?: StateUpdateField[] }).stateFields;
  const statusField = response.statusFieldId
    ? stateFields?.find((field) => field.fieldId === response.statusFieldId)
    : stateFields?.[0];
  const legacyStatusField = statusField ?? stateFields?.[0];

  if (!legacyStatusField) {
    return [];
  }

  return legacyStatusField.options.map((option) => ({
    isDefaultCheckIn: legacyStatusField.defaultOptionId ? option.optionId === legacyStatusField.defaultOptionId : false,
    label: option.label,
    optionId: option.optionId,
  }));
}

function normalizeAttendanceBatchResponse(response: AttendanceBatchResponse): AttendanceBatchResponse {
  response.results.forEach((result) => {
    if (result.result === "CONFLICT") {
      assertIsoDateTime(result.existing.updatedAt, "Opco devolvio un updatedAt invalido para el conflicto de asistencia.");
    }
  });

  return response;
}

function verifyRawCurrentBatch(raw: StateUpdateRawResponse, ids: string[], capability: StateUpdateCurrentBatchCapabilities, contractId: string, appViewId: string) {
  const batch = raw.currentBatch;
  if (raw.appView?.id !== appViewId || raw.contractId !== contractId || raw.currentBatchCapabilities?.version !== 1 ||
    raw.currentBatchCapabilities.configurationFingerprint !== capability.configurationFingerprint || batch?.version !== 1 ||
    !Array.isArray(batch.results) || JSON.stringify(batch.requestedSubjectIds) !== JSON.stringify(ids) || batch.results.length !== ids.length ||
    new Set(batch.results.map(item=>item.subjectRecordId)).size !== ids.length ||
    batch.results.some(item=>!ids.includes(item.subjectRecordId) || !["resolved","error"].includes(item.status))) throw new Error("CURRENT_BATCH_RESPONSE_INCOMPATIBLE");
  const items=raw.subjects ?? raw.items;
  const resolved=batch.results.filter(item=>item.status==="resolved").map(item=>item.subjectRecordId);
  if (!Array.isArray(items) || items.length!==resolved.length || new Set(items.map(item=>item.subject.id)).size!==resolved.length ||
    items.some(item=>!resolved.includes(item.subject.id) || !Object.prototype.hasOwnProperty.call(item,"current") || item.current===undefined)) throw new Error("CURRENT_BATCH_RESPONSE_INCOMPLETE");
}

function normalizeStateUpdateResponse(response: StateUpdateRawResponse): StateUpdateResponse {
  const capability=response.currentBatchCapabilities;
  if(capability && (capability.version!==1 || !Number.isInteger(capability.maxSubjects) || capability.maxSubjects<1 || !/^[a-f0-9]{64}$/.test(capability.configurationFingerprint))) throw new Error("CURRENT_BATCH_CAPABILITY_INCOMPATIBLE");
  const stateFields = (response.stateFields ?? []).map(normalizeStateUpdateField);
  const rawItems = response.subjects ?? response.items ?? [];
  const items = rawItems.map((item) => ({
    ...item,
    current: normalizeStateUpdateCurrent(item.reports ? (() => {
      if (item.reports.length !== 1 || compositeIdentityKey(item.reports[0].identity) !== compositeIdentityKey(response.identityContext)) throw new Error("STATE_UPDATE_CONTEXT_RESPONSE_MISMATCH");
      return item.reports[0].current;
    })() : item.current, stateFields),
  }));
  const rawLatest = normalizeRawStateUpdateLatest(response.latest);
  const latest = rawLatest.items.map((item) => ({
    ...item,
    stateValues: normalizeStateUpdateFieldValues(item.stateValues, item.states, stateFields),
  }));
  const extraFields = response.extraFields ?? [];
  const sourceEntityType = normalizeStateUpdateSourceEntityType(response);
  const dateFieldId = response.dateFieldId ?? response.workflow?.dateFieldId ?? undefined;

  latest.forEach((item) => {
    assertIsoDateTime(item.updatedAt, "Opco devolvio un updatedAt invalido para el ultimo cambio de estado.");
  });

  items.forEach((item) => {
    if (item.current) {
      assertIsoDateTime(item.current.updatedAt, "Opco devolvio un updatedAt invalido para el estado actual.");
    }
  });

  return {
    ...response,
    ...(response.workflow?.repetitionPolicy?{repetitionPolicy:response.workflow.repetitionPolicy}:{}),
    dateFieldId: dateFieldId ?? undefined,
    historyMode: response.historyMode ?? response.workflow?.historyMode,
    extraFields,
    items,
    latest,
    latestPagination: rawLatest.pagination,
    sourceEntityType,
    stateFields,
    subjectFieldId: response.subjectFieldId ?? response.workflow?.subjectFieldId,
    uniqueness: normalizeStateUpdateUniqueness(response.uniqueness ?? response.workflow?.uniqueness),
  };
}

function normalizeRawStateUpdateLatest(rawLatest: StateUpdateRawLatest | undefined) {
  if (Array.isArray(rawLatest)) {
    return {
      items: rawLatest,
      pagination: {
        hasMore: false,
        page: 1,
        pageSize: rawLatest.length,
        total: rawLatest.length,
      },
    };
  }

  const items = rawLatest?.items ?? [];
  const pagination = rawLatest?.pagination ?? {};

  return {
    items,
    pagination: {
      hasMore: pagination.hasMore === true,
      page: typeof pagination.page === "number" ? pagination.page : 1,
      pageSize: typeof pagination.pageSize === "number" ? pagination.pageSize : items.length,
      total: typeof pagination.total === "number" ? pagination.total : items.length,
    },
  };
}

function normalizeStateUpdateCurrent(current: StateUpdateRawCurrent | null, stateFields: StateUpdateField[]): StateUpdateCurrent {
  if (!current) {
    return null;
  }

  return {
    ...current,
    stateValues: normalizeStateUpdateFieldValues(current.stateValues, current.states, stateFields),
  };
}

function normalizeStateUpdateFieldValues(
  stateValues?: StateUpdateCurrentFieldValue[],
  states?: Record<string, { label?: string | null; optionId?: string | null } | EntityRecordValue>,
  stateFields: StateUpdateField[] = [],
): StateUpdateCurrentFieldValue[] {
  if (Array.isArray(stateValues)) {
    return stateValues.map((value) => normalizeStateUpdateFieldValue(value, stateFields));
  }

  if (!states) {
    return [];
  }

  return Object.entries(states).map(([fieldId, value]) =>
    normalizeStateUpdateFieldValue({ fieldId, value }, stateFields));
}

function normalizeStateUpdateField(field: StateUpdateRawField): StateUpdateField {
  if ("fieldId" in field && typeof field.fieldId === "string") {
    return {
      ...field,
      options: field.options ?? [],
      type: normalizeStateUpdateFieldType(field.type ?? field.fieldType),
    };
  }

  const coreField = "field" in field ? field.field : undefined;

  return {
    defaultOptionId: field.defaultOptionId ?? undefined,
    fieldId: coreField?.id ?? "",
    config: coreField?.config,
    key: coreField?.key,
    label: coreField?.name ?? "",
    name: coreField?.name,
    options: field.options ?? [],
    required: Boolean(coreField?.required || field.required),
    type: normalizeStateUpdateFieldType(coreField?.type ?? field.type ?? field.fieldType),
  };
}

function normalizeStateUpdateFieldValue(
  value: StateUpdateCurrentFieldValue | { fieldId: string; value?: EntityRecordValue },
  stateFields: StateUpdateField[],
): StateUpdateCurrentFieldValue {
  const field = stateFields.find((item) => item.fieldId === value.fieldId);
  const rawValue = "value" in value ? value.value : undefined;
  const optionId = "optionId" in value
    ? value.optionId
    : readStateUpdateOptionId(rawValue, field);
  const option = field?.options.find((item) => item.optionId === optionId);

  if (field?.type === "SELECT") {
    return {
      fieldId: value.fieldId,
      label: ("label" in value ? value.label : undefined) ?? option?.label ?? null,
      optionId: optionId ?? null,
    };
  }

  const scalarValue = "value" in value ? rawValue : undefined;

  return {
    fieldId: value.fieldId,
    label: ("label" in value ? value.label : undefined) ?? formatStateUpdateScalarValue(field, scalarValue),
    optionId: optionId ?? null,
    value: scalarValue,
  };
}

function readStateUpdateOptionId(value: EntityRecordValue | undefined, field?: StateUpdateField) {
  if (field?.type === "SELECT" && typeof value === "string") {
    return value;
  }

  if (value && typeof value === "object" && !Array.isArray(value) && "optionId" in value) {
    const optionId = (value as { optionId?: unknown }).optionId;

    return typeof optionId === "string" ? optionId : null;
  }

  return null;
}

function formatStateUpdateScalarValue(field: StateUpdateField | undefined, value: EntityRecordValue | undefined) {
  if (value === null || value === undefined) {
    return null;
  }

  if (field?.type === "BOOLEAN") {
    return value === true ? "Si" : "No";
  }

  if (Array.isArray(value) || typeof value === "object") {
    return null;
  }

  return String(value);
}

function normalizeStateUpdateFieldType(value: unknown): EntityFieldType {
  const knownTypes: EntityFieldType[] = [
    "BOOLEAN",
    "DATE",
    "DATETIME",
    "DECIMAL",
    "EMAIL",
    "FILE",
    "IMAGE",
    "INTEGER",
    "MONEY",
    "MULTISELECT",
    "PHONE",
    "RELATION",
    "SELECT",
    "TEXT",
    "TEXTAREA",
    "TIME",
    "URL",
  ];

  return typeof value === "string" && knownTypes.includes(value as EntityFieldType)
    ? value as EntityFieldType
    : "SELECT";
}

function normalizeStateUpdateSourceEntityType(response: StateUpdateRawResponse): StateUpdateResponse["sourceEntityType"] {
  const sourceEntityType = response.sourceEntityType ?? response.subjectEntityType;

  if (!sourceEntityType) {
    throw new Error("Opco no devolvio la entidad fuente del workflow de estado.");
  }

  return sourceEntityType;
}

function normalizeStateUpdateBatchResponse(response: StateUpdateApiResponse, submitted?: StateUpdateRequest): StateUpdateBatchResponse {
  const results = (response.results ?? ("result" in response && response.result ? [response.result] : []))
    .map(result => normalizeStateUpdateBatchResult(result, submitted));

  results.forEach((result) => {
    if (result.result === "CONFLICT") {
      assertIsoDateTime(result.existing.updatedAt, "Opco devolvio un updatedAt invalido para el conflicto de estado.");
      return;
    }

    if (result.result !== "ERROR") {
      assertIsoDateTime(result.updatedAt, "Opco devolvio un updatedAt invalido para el cambio de estado.");
    }
  });

  return {
    ...response,
    results,
  };
}

function serializeStateUpdateRequest(input: StateUpdateRequest) {
  return {
    ...(input.independentOperation?{independentOperation:input.independentOperation}:{}),
    ...attendanceRepetitionMetadata({...input,repetitionPolicy:input.repetitionPolicy==="ONE_PER_DAY"?undefined:input.repetitionPolicy}),
    ...workflowWriteMetadata(input),
    ...stateUpdateScheduleRequest(input),
    ...(input.identity ? { identity: input.identity } : {}),
    ...(input.captureTime ? {captureTime:asCaptureCommand(input.captureTime)} : {}),
    clientRequestId: input.clientRequestId,
    date: input.date,
    expectedUpdatedAt: input.expectedUpdatedAt,
    extraValues: input.extraValues,
    overwrite: input.overwrite,
    states: stateValuesToStates(input.stateValues),
    subjectRecordId: input.subjectRecordId,
  };
}

function normalizeStateUpdateBatchResult(result: StateUpdateApiResult, submitted?: StateUpdateRequest): StateUpdateBatchResult {
  if (result.result !== "CONFLICT") {
    return result;
  }

  // A difference list is not a complete command: unchanged states/extras must survive confirmation.
  const requestedCommand = submitted?.subjectRecordId === result.subjectRecordId ? submitted : undefined;
  const stateDifferences = result.differences.filter((difference) => !isStateUpdateExtraDifference(difference));
  const extraDifferences = result.differences
    .filter(isStateUpdateExtraDifference)
    .map((difference) => ({
      fieldId: difference.fieldId,
      fieldLabel: difference.fieldLabel,
      fieldType: difference.fieldType,
      localValue: readConflictLocalValue(difference),
      remoteValue: readConflictRemoteValue(difference),
    }));

  return {
    ...(result.operationReceipt?{operationReceipt:result.operationReceipt}:{}),
    ...(result.conflictReason?{conflictReason:result.conflictReason}:{}),
    existing: {
      ...stateUpdateScheduleMetadata(result.existing),
      ...(result.existing.captureTime?{captureTime:result.existing.captureTime}:{}),
      ...(result.existing.eventOccurredAt?{eventOccurredAt:result.existing.eventOccurredAt}:{}),
      extraValuesFormat: result.existing.extraValuesFormat,
      extraValues: result.existing.extraValues ?? objectFromConflictExtraValues(extraDifferences, "remoteValue"),
      recordId: result.existing.recordId,
      stateValues: result.existing.stateValues ?? stateDifferences.map((difference) => ({
        fieldId: difference.fieldId,
        label: difference.existingLabel ?? null,
        optionId: difference.existingOptionId ?? null,
        value: readConflictRemoteValue(difference),
      })),
      updatedAt: result.existing.updatedAt,
    },
    extraValues: extraDifferences.length > 0 ? extraDifferences : undefined,
    requested: {
      ...workflowWriteMetadata(requestedCommand),
      ...stateUpdateScheduleMetadata(result.requested),
      extraValuesFormat: result.existing.extraValuesFormat,
      extraValues: requestedCommand ? requestedCommand.extraValues : objectFromConflictExtraValues(extraDifferences, "localValue"),
      stateValues: requestedCommand ? requestedCommand.stateValues.map(value => ({ ...value, optionId: value.optionId ?? null,
        label: value.label ?? stateDifferences.find(difference => difference.fieldId === value.fieldId)?.requestedLabel ??
          result.existing.stateValues?.find(existing => existing.fieldId === value.fieldId && existing.optionId === value.optionId)?.label ?? null,
      })) : stateDifferences.map((difference) => ({
        fieldId: difference.fieldId,
        label: difference.requestedLabel ?? null,
        optionId: difference.requestedOptionId ?? null,
        value: readConflictLocalValue(difference),
      })),
    },
    result: "CONFLICT",
    subjectRecordId: result.subjectRecordId,
  };
}

function isStateUpdateExtraDifference(difference: StateUpdateApiConflictResult["differences"][number]) {
  if (difference.kind === "state" || difference.source === "state") {
    return false;
  }

  if (difference.kind === "extra" || difference.source === "extra") {
    return true;
  }

  return difference.source === "extra" ||
    "existingValue" in difference ||
    "requestedValue" in difference ||
    "remoteValue" in difference ||
    "localValue" in difference;
}

function readConflictRemoteValue(difference: StateUpdateApiConflictResult["differences"][number]) {
  if ("remoteValue" in difference) {
    return difference.remoteValue;
  }

  if ("currentValue" in difference) {
    return difference.currentValue;
  }

  return difference.existingValue;
}

function readConflictLocalValue(difference: StateUpdateApiConflictResult["differences"][number]) {
  if ("localValue" in difference) {
    return difference.localValue;
  }

  return difference.requestedValue;
}

function objectFromConflictExtraValues(
  differences: StateUpdateConflictExtraValue[],
  key: "localValue" | "remoteValue",
) {
  const entries = differences
    .filter((difference): difference is StateUpdateConflictExtraValue & Record<typeof key, EntityRecordValue> =>
      key in difference && difference[key] !== undefined)
    .map((difference) => [difference.fieldId, difference[key]] as const);

  return entries.length > 0 ? Object.fromEntries(entries) : undefined;
}

function stateValuesToStates(stateValues: StateUpdateEntry["stateValues"]) {
  return Object.fromEntries(
    stateValues
      .filter((value) => value.value !== undefined || (typeof value.optionId === "string" && value.optionId.trim().length > 0))
      .map((value) => [value.fieldId, value.value !== undefined ? value.value : value.optionId]),
  );
}

function requestDiagnostics({
  abortControllerTriggered,
  attemptNumber,
  diagnosticOperation,
  diagnosticRequestId,
  diagnosticSyncRunId,
  errorCode,
  fetchResolvedAt,
  httpStatus,
  init,
  operationResult,
  path,
  requestStartedAt,
  requestStartedMs,
  responseBodyStartedAt,
  responseParsedAt,
  responseRequestId,
  responseStarted,
  serverTiming,
  timeoutMs,
}: {
  abortControllerTriggered: boolean;
  attemptNumber: number | null;
  diagnosticOperation: OpcoDiagnosticRequestOperation;
  diagnosticRequestId: string;
  diagnosticSyncRunId: string | null;
  errorCode: string | null;
  fetchResolvedAt: Date | null;
  httpStatus: number | null;
  init: OpcoRequestInit;
  operationResult: OpcoDiagnosticOperationResult;
  path: string;
  requestStartedAt: Date;
  requestStartedMs: number;
  responseBodyStartedAt: Date | null;
  responseParsedAt: Date | null;
  responseRequestId: string | null;
  responseStarted: boolean;
  serverTiming: OpcoServerTimingMetric[];
  timeoutMs: number;
}): OpcoNetworkDiagnostics {
  return {
    abortControllerTriggered,
    attemptNumber,
    diagnosticOperation,
    diagnosticRequestId,
    diagnosticSyncRunId,
    errorCode,
    fetchResolvedAt: fetchResolvedAt?.toISOString() ?? null,
    httpStatus,
    method: String(init.method ?? "GET").toUpperCase(),
    operationResult,
    pathTemplate: templateApiPath(path),
    requestCompletedAt: new Date().toISOString(),
    requestDurationMs: Date.now() - requestStartedMs,
    requestStartedAt: requestStartedAt.toISOString(),
    responseBodyStartedAt: responseBodyStartedAt?.toISOString() ?? null,
    responseParsedAt: responseParsedAt?.toISOString() ?? null,
    responseRequestId,
    responseStarted,
    serverTiming,
    timeoutMs,
  };
}

function safeRequestDiagnostics(
  recorder: ApiClientOptions["onRequestDiagnostics"],
  diagnostics: OpcoNetworkDiagnostics,
) {
  try {
    recorder?.(diagnostics);
  } catch {
    // Request diagnostics are observational and must never reject API calls.
  }
}

function classifyResponseOperationResult({
  error,
  responseParseFailed,
  status,
}: {
  error: unknown;
  responseParseFailed: boolean;
  status: number;
}): OpcoDiagnosticOperationResult {
  if (responseParseFailed) {
    return "response_parse_error";
  }

  if (status >= 400) {
    return "http_error";
  }

  if (error instanceof OpcoApiError) {
    return "response_validation_error";
  }

  return "unknown";
}

function normalizeDiagnosticAttemptNumber(value: unknown) {
  return typeof value === "number" && Number.isInteger(value) && value > 0 && value <= 99 ? value : null;
}

function apiEnvelopeErrorCode(body: unknown) {
  if (!body || typeof body !== "object") {
    return null;
  }

  const envelope = body as Partial<ApiEnvelope<unknown>>;

  return envelope.ok === false && envelope.error && typeof envelope.error.code === "string"
    ? envelope.error.code
    : null;
}

function sessionTerminationDiagnostics({
  error,
  reason,
  requestId,
  source,
}: {
  error: OpcoApiError;
  reason: OpcoSessionTerminationDiagnostics["reason"];
  requestId: string | null;
  source: OpcoSessionTerminationDiagnostics["source"];
}): OpcoSessionTerminationDiagnostics {
  return {
    errorCode: error.code,
    reason,
    requestId: error.diagnosticRequestId ?? requestId,
    source,
    timestamp: new Date().toISOString(),
  };
}

function getDiagnosticRequestId(init: OpcoRequestInit) {
  const existing = headersGet(init.headers, OPCO_REQUEST_ID_HEADER);

  return sanitizeDiagnosticRequestId(existing) ?? createDiagnosticRequestId();
}

function headersGet(headers: HeadersInit | undefined, key: string) {
  if (!headers) {
    return null;
  }

  if (headers instanceof Headers) {
    return headers.get(key);
  }

  if (Array.isArray(headers)) {
    const found = headers.find(([name]) => name.toLowerCase() === key.toLowerCase());

    return found?.[1] ?? null;
  }

  return Object.entries(headers).find(([name]) => name.toLowerCase() === key.toLowerCase())?.[1] ?? null;
}

function createDiagnosticRequestId() {
  return `opco_diag_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

function sanitizeDiagnosticRequestId(value: string | null | undefined) {
  if (!value || !/^[A-Za-z0-9._:-]{1,96}$/.test(value)) {
    return null;
  }

  return value;
}

export function parseServerTimingHeader(value: string | null | undefined): OpcoServerTimingMetric[] {
  if (!value) {
    return [];
  }

  return value
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => {
      const [rawName, ...params] = entry.split(";").map((part) => part.trim());
      const name = /^[A-Za-z0-9_-]{1,40}$/.test(rawName) ? rawName : null;

      if (!name) {
        return null;
      }

      let durationMs: number | null = null;
      let description: string | null = null;

      for (const param of params) {
        const [paramName, rawValue = ""] = param.split("=");

        if (paramName === "dur") {
          const parsed = Number(rawValue);

          durationMs = Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
        }

        if (paramName === "desc") {
          const unquoted = rawValue.replace(/^"|"$/g, "");
          description = /^[ A-Za-z0-9._:/-]{1,80}$/.test(unquoted) ? unquoted : null;
        }
      }

      return { description, durationMs, name };
    })
    .filter((metric): metric is OpcoServerTimingMetric => Boolean(metric));
}

export function attendanceDiagnosticOperation(query: AttendanceWorkflowQuery): OpcoDiagnosticRequestOperation {
  if (query.personRecordId?.trim()) {
    return "PERSON_LOAD";
  }

  if (query.search?.trim()) {
    return "SEARCH";
  }

  return "DAY_LOAD";
}

export function stateUpdateReadDiagnosticOperation(query: StateUpdateWorkflowQuery): OpcoDiagnosticRequestOperation {
  if (query.search?.trim()) {
    return "SEARCH";
  }

  return "DAY_LOAD";
}

function templateApiPath(path: string) {
  return path
    .split("?")[0]
    .replace(
      /^\/api\/v1\/contracts\/[^/]+\/panels\/[^/]+\/export$/,
      "/api/v1/contracts/:contractId/panels/:appViewId/export",
    )
    .replace(
      /^\/api\/v1\/contracts\/[^/]+\/views\/[^/]+\/workflow\/state-update\/repetition$/,
      "/api/v1/contracts/:contractId/views/:appViewId/workflow/state-update/repetition",
    )
    .replace(
      /^\/api\/v1\/contracts\/[^/]+\/views\/[^/]+\/workflow\/state-update$/,
      "/api/v1/contracts/:contractId/views/:appViewId/workflow/state-update",
    )
    .replace(
      /^\/api\/v1\/contracts\/[^/]+\/views\/[^/]+\/workflow\/attendance$/,
      "/api/v1/contracts/:contractId/views/:appViewId/workflow/attendance",
    )
    .replace(
      /^\/api\/v1\/contracts\/[^/]+\/entities\/[^/]+\/records\/[^/]+$/,
      "/api/v1/contracts/:contractId/entities/:entityTypeId/records/:recordId",
    )
    .replace(
      /^\/api\/v1\/contracts\/[^/]+\/entities\/[^/]+\/records$/,
      "/api/v1/contracts/:contractId/entities/:entityTypeId/records",
    )
    .replace(
      /^\/api\/v1\/contracts\/[^/]+\/entities\/[^/]+$/,
      "/api/v1/contracts/:contractId/entities/:entityTypeId",
    )
    .replace(
      /^\/api\/v1\/contracts\/[^/]+\/views$/,
      "/api/v1/contracts/:contractId/views",
    )
    .replace(
      /^\/api\/v1\/contracts\/[^/]+\/entities$/,
      "/api/v1/contracts/:contractId/entities",
    );
}

function normalizeEntityRecord(record: EntityRecord): EntityRecord {
  assertIsoDateTime(record.updatedAt, "Opco devolvio un updatedAt invalido para el registro.");

  return record;
}

function assertIsoDateTime(value: unknown, message: string) {
  if (!isIsoDateTime(value)) {
    throw new OpcoApiError(message, "INVALID_RECORD_UPDATED_AT", 200);
  }
}

function isAbortError(error: unknown) {
  return error instanceof Error && error.name === "AbortError";
}

export type OpcoApi = ReturnType<typeof createOpcoApi>;

function getDefaultPlatformOS(): PlatformOS {
  return typeof window === "undefined" ? "ios" : "web";
}

function shouldRefresh(error: unknown) {
  return error instanceof OpcoApiError && error.status === 401 && error.code === TOKEN_EXPIRED_CODE;
}

function isInvalidRefreshError(error: unknown) {
  return (
    error instanceof OpcoApiError &&
    error.status === 401 &&
    (INVALID_REFRESH_CODES.has(error.code) || error.code === TOKEN_INVALID_CODE || error.code === "REFRESH_TOKEN_MISSING")
  );
}

function isIsoDateTime(value: unknown) {
  if (typeof value !== "string") {
    return false;
  }

  const timestamp = Date.parse(value);

  return Number.isFinite(timestamp) && new Date(timestamp).toISOString() === value;
}

function isApiEnvelope<T>(body: unknown): body is ApiEnvelope<T> {
  if (!body || typeof body !== "object" || !("ok" in body)) {
    return false;
  }

  const envelope = body as ApiEnvelope<T>;

  if (envelope.ok === true) {
    return "data" in envelope;
  }

  return (
    envelope.ok === false &&
    Boolean(envelope.error) &&
    typeof envelope.error.code === "string" &&
    typeof envelope.error.message === "string"
  );
}

function verifyCodeSearchResponse<T extends { searchFieldId?: string; codeSearchField?: WorkflowCodeSearchField }>(response: T, fieldId?: string): T {
  if (fieldId !== undefined && (response.searchFieldId !== fieldId || response.codeSearchField?.id !== fieldId)) {
    throw new OpcoApiError("Opco no confirmó la búsqueda en el campo configurado. Usa la búsqueda manual o actualiza la experiencia.", "CODE_SEARCH_NOT_CONFIRMED", 400);
  }
  return response;
}

function verifyWorkflowComparisonResponse<T extends {sourceEntityType:{id:string};searchComparison?:WorkflowSearchComparison}>(response:T,query?:string,fieldId?:string,recordId?:string):T {
  try {
    const policy=response.searchComparison?verifyWorkflowSearchComparison(response.searchComparison,response.sourceEntityType.id):undefined;
    if(query?.trim()&&(!policy||policy.applied.mode!==(recordId?.trim()?"record":fieldId?"field":"global")||(fieldId&&policy.applied.fieldId!==fieldId)))throw new SearchComparisonError("Opco no confirmó la comparación ejecutada; actualiza la experiencia con un servidor compatible.","SEARCH_COMPARISON_NOT_CONFIRMED");
    return policy?{...response,searchComparison:policy}:response;
  } catch(error){if(error instanceof SearchComparisonError)throw new OpcoApiError(error.message,error.code,400);throw error;}
}

function sanitizeSubjectPresentationResponse<T extends {sourceEntityType:{id:string};subjectPresentation?:SubjectPresentationDefinition}>(response:T):T {
 if(response.subjectPresentation===undefined)return response;
 try{verifyPresentationDefinition(response.subjectPresentation,response.sourceEntityType.id);return response;}
 catch{return {...response,subjectPresentation:undefined,subjectPresentationIssue:"La presentación recibida no es compatible; las operaciones siguen disponibles."};}
}
