import { z } from "zod";
import { validateProtocolText } from "@/lib/text-validation";
import { NON_VERBAL_ACTION_IDS } from "@/lib/non-verbal";

/**
 * Fuente única de verdad (Contract-First) para ConfIA.
 * Todas las APIs, mocks, clientes de IA y vistas consumen estos esquemas.
 * Ley 1581 de 2012: nunca modelar cédula, correo, teléfono ni PII real.
 */

export const MAX_SERVER_TURNS = 10;

export const CompetencyKeySchema = z.enum([
  "empathy",
  "clarity",
  "deescalation",
  "resolution",
]);
export type CompetencyKey = z.infer<typeof CompetencyKeySchema>;

export const ConversationClosureReasonSchema = z.enum([
  "resolved",
  "abandoned",
  "max_turns",
]);
export type ConversationClosureReason = z.infer<
  typeof ConversationClosureReasonSchema
>;

export const CitizenReviewSchema = z.object({
  outcome: ConversationClosureReasonSchema,
  comment: z.string().trim().min(5).max(240),
});
export type CitizenReview = z.infer<typeof CitizenReviewSchema>;

export const EmotionLevelSchema = z.enum(["low", "medium", "high"]);
export type EmotionLevel = z.infer<typeof EmotionLevelSchema>;

export const TurnQualitySchema = z.enum(["assertive", "partial", "friction"]);
export type TurnQuality = z.infer<typeof TurnQualitySchema>;

export const EvaluationEngineSchema = z.enum(["gemini", "mock"]);
export type EvaluationEngine = z.infer<typeof EvaluationEngineSchema>;

export const EntitySchema = z.object({
  id: z.string().min(1),
  slug: z.string().min(1),
  name: z.string().min(1),
  description: z.string().min(1),
  createdAt: z.string().optional(),
});
export type Entity = z.infer<typeof EntitySchema>;

export const ScenarioSchema = z.object({
  id: z.string().min(1),
  entityId: z.string().min(1),
  title: z.string().min(3),
  tramiteContext: z.string().min(10),
  citizenPersona: z.string().min(5),
  initialMessage: z.string().min(5),
  protocolPoints: z.array(z.string().min(3)).min(1).max(5),
  sourceUrl: z.string().url().nullable().optional(),
  createdAt: z.string().optional(),
});
export type Scenario = z.infer<typeof ScenarioSchema>;

export const EntitiesResponseSchema = z.object({
  entities: z.array(EntitySchema),
  scenarios: z.array(ScenarioSchema),
  source: z.enum(["database", "mock"]),
});
export type EntitiesResponse = z.infer<typeof EntitiesResponseSchema>;

export const NonVerbalActionSchema = z.enum(NON_VERBAL_ACTION_IDS);
export type NonVerbalAction = z.infer<typeof NonVerbalActionSchema>;

export const TranscriptTurnSchema = z.object({
  role: z.enum(["citizen", "server"]),
  text: z.string().min(1).max(1500),
  nonVerbalAction: NonVerbalActionSchema.optional(),
  emotionalPauseUsed: z.boolean().optional(),
  visualCue: z.string().max(220).optional(),
});
export type TranscriptTurn = z.infer<typeof TranscriptTurnSchema>;

export const ChatRequestSchema = z.object({
  entityId: z.string().min(1),
  scenarioId: z.string().min(1),
  transcript: z.array(TranscriptTurnSchema).min(1).max(26),
});
export type ChatRequest = z.infer<typeof ChatRequestSchema>;

export const ChatResponseSchema = z.object({
  reply: z.string().min(1),
  emotionLevel: EmotionLevelSchema,
  shouldWrapUp: z.boolean(),
  turnQuality: TurnQualitySchema.optional(),
  turnCue: z.string().max(100).optional(),
  closureReason: ConversationClosureReasonSchema.optional(),
  citizenReview: z.string().max(240).optional(),
});
export type ChatResponse = z.infer<typeof ChatResponseSchema>;

export const CompetencyScoresSchema = z.object({
  empathy: z.number().min(1).max(10),
  clarity: z.number().min(1).max(10),
  deescalation: z.number().min(1).max(10),
  resolution: z.number().min(1).max(10),
});
export type CompetencyScores = z.infer<typeof CompetencyScoresSchema>;

export const AlertFlagsSchema = z.object({
  defensiveToneProb: z.number().min(0).max(1),
  defensiveToneActive: z.boolean(),
  noClearRouteProb: z.number().min(0).max(1),
  noClearRouteActive: z.boolean(),
});
export type AlertFlags = z.infer<typeof AlertFlagsSchema>;

export const CoachComparisonSchema = z.object({
  said: z.string().min(1),
  better: z.string().min(1),
  why: z.string().min(1),
});
export type CoachComparison = z.infer<typeof CoachComparisonSchema>;

export const CoachFeedbackSchema = z.object({
  summary: z.string().min(1),
  comparisons: z.array(CoachComparisonSchema).max(3),
  microHabit: z.string().min(1),
  degraded: z.boolean().optional(),
});
export type CoachFeedback = z.infer<typeof CoachFeedbackSchema>;

export const CameraSummaryInputSchema = z.object({
  enabled: z.boolean(),
  samplesCount: z.number().int().nonnegative().max(50),
  averagePresenceRaw: z.number().min(0).max(4).nullable(),
  dominantExpression: z.string().max(80).nullable(),
  highlights: z.array(z.string().max(180)).max(5),
});
export type CameraSummaryInput = z.infer<typeof CameraSummaryInputSchema>;

export const NonVerbalAssessmentSchema = z.object({
  cameraUsed: z.boolean(),
  score: z.number().min(1).max(10).nullable(),
  expressionLabel: z.string().max(80),
  summary: z.string().max(320),
  signals: z.array(z.string().max(180)).max(4),
});
export type NonVerbalAssessment = z.infer<typeof NonVerbalAssessmentSchema>;

export const EvaluateRequestSchema = z.object({
  entityId: z.string().min(1),
  scenarioId: z.string().min(1),
  serverName: z
    .string()
    .trim()
    .min(2)
    .max(80)
    // Normaliza antes de buscar: una cédula escrita "1.020.304.050" o
    // "1 020 304 050" también es PII y evade un regex sobre el texto crudo.
    .refine((value) => !/\d{6,}/.test(value.replace(/\D/g, "")), {
      message:
        "Usa un alias demo: no incluyas números de documento (aunque los separes con puntos o espacios).",
    })
    .refine((value) => !/[\w.+-]+@[\w-]+\.[\w.-]+/.test(value), {
      message: "Usa un alias demo: no incluyas correos electrónicos.",
    }),
  transcript: z.array(TranscriptTurnSchema).min(2).max(28),
  cameraSummary: CameraSummaryInputSchema.optional(),
  citizenReview: CitizenReviewSchema.optional(),
});
export type EvaluateRequest = z.infer<typeof EvaluateRequestSchema>;

export const EvaluateResponseSchema = z.object({
  sessionId: z.string().min(1),
  entityId: z.string().min(1),
  entityName: z.string().min(1),
  scenarioId: z.string().min(1),
  scenarioTitle: z.string().min(1),
  serverName: z.string().min(1),
  overallScore: z.number().min(1).max(10),
  scores: CompetencyScoresSchema,
  flags: AlertFlagsSchema,
  evaluationEngine: EvaluationEngineSchema,
  feedback: CoachFeedbackSchema,
  nonVerbalAssessment: NonVerbalAssessmentSchema.optional(),
  citizenReview: CitizenReviewSchema.optional(),
  createdAt: z.string(),
  persistedIn: z.enum(["database", "mock"]),
});
export type EvaluateResponse = z.infer<typeof EvaluateResponseSchema>;

export const GenerateScenarioRequestSchema = z
  .object({
    entityId: z.string().min(1),
    sourceType: z.enum(["url", "text"]),
    sourceUrl: z.string().url().optional(),
    rawText: z.string().trim().optional(),
  })
  .superRefine((val, ctx) => {
    if (val.sourceType === "url" && !val.sourceUrl) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Debes proporcionar una URL oficial válida cuando sourceType es 'url'.",
        path: ["sourceUrl"],
      });
    }
    if (val.sourceType === "text") {
      if (!val.rawText || val.rawText.length < 30) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Pega al menos 30 caracteres del protocolo cuando sourceType es 'text'.",
          path: ["rawText"],
        });
        return;
      }
      const check = validateProtocolText(val.rawText);
      if (!check.valid) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: check.reason,
          path: ["rawText"],
        });
      }
    }
  });
export type GenerateScenarioRequest = z.infer<typeof GenerateScenarioRequestSchema>;

export const ScenarioDraftSchema = z.object({
  title: z.string().min(3).max(120),
  tramiteContext: z.string().min(10).max(1000),
  citizenPersona: z.string().min(5).max(500),
  initialMessage: z.string().min(5).max(500),
  protocolPoints: z.array(z.string().min(3)).length(3),
  sourceUrl: z.string().url().nullable().optional(),
  sourceMode: z.enum(["firecrawl", "text", "mock"]),
});
export type ScenarioDraft = z.infer<typeof ScenarioDraftSchema>;

export const CreateScenarioRequestSchema = z.object({
  entityId: z.string().min(1),
  title: z.string().trim().min(3).max(120),
  tramiteContext: z.string().trim().min(10).max(1000),
  citizenPersona: z.string().trim().min(5).max(500),
  initialMessage: z.string().trim().min(5).max(500),
  protocolPoints: z.array(z.string().trim().min(3)).min(1).max(5),
  sourceUrl: z.string().url().nullable().optional(),
});
export type CreateScenarioRequest = z.infer<typeof CreateScenarioRequestSchema>;

export const CreateScenarioResponseSchema = z.object({
  scenario: ScenarioSchema,
  persistedIn: z.enum(["database", "mock"]),
});
export type CreateScenarioResponse = z.infer<typeof CreateScenarioResponseSchema>;

export const WeeklyPointSchema = z.object({
  week: z.string(),
  sessions: z.number().int().nonnegative(),
  empathy: z.number().min(0).max(10),
  clarity: z.number().min(0).max(10),
  deescalation: z.number().min(0).max(10),
  resolution: z.number().min(0).max(10),
  average: z.number().min(0).max(10),
});
export type WeeklyPoint = z.infer<typeof WeeklyPointSchema>;

export const EntityComparisonSchema = z.object({
  entityId: z.string(),
  slug: z.string(),
  entityName: z.string(),
  sessions: z.number().int().nonnegative(),
  empathy: z.number().min(0).max(10),
  clarity: z.number().min(0).max(10),
  deescalation: z.number().min(0).max(10),
  resolution: z.number().min(0).max(10),
  average: z.number().min(0).max(10),
  alertRatePercent: z.number().min(0).max(100),
});
export type EntityComparison = z.infer<typeof EntityComparisonSchema>;

export const LatestPracticeSchema = z.object({
  sessionId: z.string(),
  serverName: z.string(),
  entityName: z.string(),
  scenarioTitle: z.string(),
  overallScore: z.number().min(1).max(10),
  evaluationEngine: EvaluationEngineSchema,
  hasActiveAlert: z.boolean(),
  createdAt: z.string(),
});
export type LatestPractice = z.infer<typeof LatestPracticeSchema>;

export const PriorityGapSchema = z.object({
  competency: CompetencyKeySchema,
  label: z.string(),
  axis: z.string(),
  averageScore: z.number().min(0).max(10),
  entityName: z.string(),
  recommendation: z.string(),
});
export type PriorityGap = z.infer<typeof PriorityGapSchema>;

export const DashboardResponseSchema = z.object({
  generatedAt: z.string(),
  source: z.enum(["database", "mock"]),
  latestPractice: LatestPracticeSchema.nullable(),
  kpis: z.object({
    totalSessions: z.number().int().nonnegative(),
    overallAverage: z.number().min(0).max(10),
    activeEntities: z.number().int().nonnegative(),
    alertRatePercent: z.number().min(0).max(100),
    /** Sesiones semilla de demostración incluidas en el total (opcional, retrocompatible). */
    demoSessions: z.number().int().nonnegative().optional(),
    /** Participantes anónimos con al menos una práctica registrada (issue #34). */
    participants: z.number().int().nonnegative(),
    /** % de participantes con 3+ prácticas: umbral de certificación del programa. */
    repeatRatePercent: z.number().min(0).max(100),
    /** Distribución de participantes por cantidad de prácticas. */
    sessionsDistribution: z.object({
      one: z.number().int().nonnegative(),
      two: z.number().int().nonnegative(),
      threePlus: z.number().int().nonnegative(),
    }),
  }),
  weeklyEvolution: z.array(WeeklyPointSchema),
  entityComparison: z.array(EntityComparisonSchema),
  priorityGap: PriorityGapSchema,
});
export type DashboardResponse = z.infer<typeof DashboardResponseSchema>;

export const ScenarioProgressEntrySchema = z.object({
  scenarioId: z.string().min(1),
  bestScore: z.number().min(0).max(10),
  lastScore: z.number().min(0).max(10),
  attempts: z.number().int().nonnegative(),
  passed: z.boolean(),
});
export type ScenarioProgressEntry = z.infer<typeof ScenarioProgressEntrySchema>;

export const RoadmapSummarySchema = z.object({
  entries: z.array(ScenarioProgressEntrySchema),
  totalPoints: z.number().int().nonnegative(),
  totalSessions: z.number().int().nonnegative(),
  passedCount: z.number().int().nonnegative(),
  passingScore: z.number().min(1).max(10),
  maxScore: z.number().min(1).max(10),
});
export type RoadmapSummary = z.infer<typeof RoadmapSummarySchema>;
